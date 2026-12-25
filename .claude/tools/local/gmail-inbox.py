#!/usr/bin/env python3
"""gmail-inbox.py — local Gmail IMAP reader for Midas.

Purpose:
  Read Midas' two Gmail inboxes (Account A = manus05120@gmail.com,
  Account B = haza05120@gmail.com) to extract registration confirmation links,
  OTP codes, invite links, reset links, etc. without any external inbox service
  or webhook. Two accounts support tests that need attacker + victim accounts.

Credentials:
  Loaded from repo-root `.env` (or process environment, which wins):
    MIDAS_EMAIL_A_ADDRESS       Account A Gmail address (default account)
    MIDAS_EMAIL_A_APP_PASSWORD  Account A App Password (spaces tolerated)
    MIDAS_EMAIL_B_ADDRESS       Account B Gmail address (secondary/victim)
    MIDAS_EMAIL_B_APP_PASSWORD  Account B App Password (spaces tolerated)
    MIDAS_IMAP_HOST             default imap.gmail.com
    MIDAS_IMAP_PORT             default 993
    MIDAS_IMAP_MAILBOX          default INBOX
  Legacy MIDAS_EMAIL_ADDRESS / MIDAS_EMAIL_APP_PASSWORD are still accepted as
  fallbacks for Account A.

Safety:
  - Opens mailbox with EXAMINE (read-only) and fetches bodies with BODY.PEEK,
    so messages are never marked as read and flags never change.
  - Never sends mail. Never prints the password.
  - Gmail plus-addressing is supported: e.g. manus05120+attacker@gmail.com
    arrives in the same inbox; use `--to` to filter per role/run.

Examples:
  python3 .claude/tools/local/gmail-inbox.py check
  python3 .claude/tools/local/gmail-inbox.py check --account B
  python3 .claude/tools/local/gmail-inbox.py list --limit 10
  python3 .claude/tools/local/gmail-inbox.py list --account B --to haza05120+victim@gmail.com --unread
  python3 .claude/tools/local/gmail-inbox.py wait --account A --to manus05120+attacker@gmail.com --timeout 90 --json
  python3 .claude/tools/local/gmail-inbox.py read --account B 12345 --json
"""

from __future__ import annotations

import argparse
import html as html_lib
import imaplib
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from email import policy
from email.parser import BytesParser
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(os.environ.get("MIDAS_ROOT") or Path(__file__).resolve().parents[3])
ENV_PATH = ROOT / ".env"
HEADER_FIELDS = "FROM TO CC BCC SUBJECT DATE MESSAGE-ID DELIVERED-TO"
DEFAULT_SCAN = 80
DEFAULT_GRACE_SECONDS = 120


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

def load_dotenv(path: Path) -> None:
  """Load simple KEY=VALUE lines from .env without overriding real env vars."""
  if not path.is_file():
    return
  try:
    lines = path.read_text(encoding="utf-8").splitlines()
  except OSError:
    return
  for raw in lines:
    line = raw.strip()
    if not line or line.startswith("#"):
      continue
    if line.startswith("export "):
      line = line[7:].strip()
    if "=" not in line:
      continue
    key, value = line.split("=", 1)
    key = key.strip()
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
      value = value[1:-1]
    if key and key not in os.environ:
      os.environ[key] = value


def get_config(selector: str = "A") -> dict:
  load_dotenv(ENV_PATH)
  accounts: dict[str, dict] = {}
  for label in ("A", "B"):
    address = os.environ.get(f"MIDAS_EMAIL_{label}_ADDRESS", "").strip()
    password = re.sub(r"\s+", "", os.environ.get(f"MIDAS_EMAIL_{label}_APP_PASSWORD", ""))
    if label == "A":
      # Legacy single-account names remain valid for Account A.
      address = address or os.environ.get("MIDAS_EMAIL_ADDRESS", "").strip()
      password = password or re.sub(r"\s+", "", os.environ.get("MIDAS_EMAIL_APP_PASSWORD", ""))
    if address and password:
      accounts[label] = {"label": label, "address": address, "password": password}
  if not accounts:
    raise SystemExit(
      "gmail-inbox: missing Gmail credentials. Set MIDAS_EMAIL_A_ADDRESS and "
      "MIDAS_EMAIL_A_APP_PASSWORD (plus MIDAS_EMAIL_B_* for Account B) "
      f"in {ENV_PATH} or the environment."
    )
  sel = (selector or "A").strip()
  chosen: str | None = None
  if sel.upper() in accounts:
    chosen = sel.upper()
  else:
    lowered = sel.lower()
    for label, acct in accounts.items():
      local_part = acct["address"].split("@", 1)[0].lower()
      if lowered in (
        acct["address"].lower(),
        local_part,
        f"akun-{label.lower()}",
        f"account-{label.lower()}",
      ):
        chosen = label
        break
  if chosen is None:
    available = ", ".join(f"{label}={acct['address']}" for label, acct in sorted(accounts.items()))
    raise SystemExit(f"gmail-inbox: unknown account {selector!r}; available: {available}")
  host = os.environ.get("MIDAS_IMAP_HOST", "imap.gmail.com").strip() or "imap.gmail.com"
  mailbox = os.environ.get("MIDAS_IMAP_MAILBOX", "INBOX").strip() or "INBOX"
  try:
    port = int(os.environ.get("MIDAS_IMAP_PORT", "993") or 993)
  except ValueError:
    port = 993
  return {**accounts[chosen], "host": host, "port": port, "mailbox": mailbox}


# ---------------------------------------------------------------------------
# IMAP helpers
# ---------------------------------------------------------------------------

def connect(cfg: dict) -> imaplib.IMAP4_SSL:
  try:
    imap = imaplib.IMAP4_SSL(cfg["host"], cfg["port"], timeout=30)
  except OSError as exc:
    raise SystemExit(f"gmail-inbox: cannot connect to {cfg['host']}:{cfg['port']} ({exc})")
  try:
    imap.login(cfg["address"], cfg["password"])
  except imaplib.IMAP4.error as exc:
    try:
      imap.logout()
    except Exception:
      pass
    raise SystemExit(f"gmail-inbox: login failed for {cfg['address']}: {exc}")
  # Gmail recommends sending an IMAP ID after login for some clients/accounts.
  try:
    if "ID" not in imaplib.Commands:
      imaplib.Commands["ID"] = ("AUTH",)
    imap._simple_command("ID", '("name" "Midas" "version" "1.0" "vendor" "Midas")')
  except Exception:
    pass
  try:
    status, data = imap.select(cfg["mailbox"], readonly=True)
  except imaplib.IMAP4.error as exc:
    raise SystemExit(f"gmail-inbox: cannot open mailbox {cfg['mailbox']}: {exc}")
  if status != "OK":
    raise SystemExit(f"gmail-inbox: cannot open mailbox {cfg['mailbox']}: {data}")
  return imap


def quote_imap(value: str) -> str:
  return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def uid_search(imap: imaplib.IMAP4_SSL, criteria: list[str]) -> list[int]:
  args = criteria if criteria else ["ALL"]
  try:
    status, data = imap.uid("search", *args)
  except imaplib.IMAP4.error as exc:
    raise SystemExit(f"gmail-inbox: search failed: {exc}")
  if status != "OK":
    raise SystemExit(f"gmail-inbox: search failed: {data}")
  uids: list[int] = []
  for chunk in data or []:
    if isinstance(chunk, bytes):
      uids.extend(int(tok) for tok in chunk.split() if tok.isdigit())
  return sorted(set(uids), reverse=True)


def fetch_header(imap: imaplib.IMAP4_SSL, uid: int) -> dict:
  try:
    status, data = imap.uid(
      "fetch", str(uid),
      f"(UID FLAGS INTERNALDATE BODY.PEEK[HEADER.FIELDS ({HEADER_FIELDS})])",
    )
  except imaplib.IMAP4.error as exc:
    raise SystemExit(f"gmail-inbox: fetch header failed for UID {uid}: {exc}")
  if status != "OK":
    raise SystemExit(f"gmail-inbox: fetch header failed for UID {uid}: {data}")
  meta_bytes = b""
  header_bytes = b""
  for item in data or []:
    if isinstance(item, tuple) and len(item) >= 2:
      meta_bytes += item[0] if isinstance(item[0], bytes) else b""
      header_bytes += item[1] if isinstance(item[1], bytes) else b""
  msg = BytesParser(policy=policy.default).parsebytes(header_bytes)
  flags_match = re.search(rb"FLAGS \(([^)]*)\)", meta_bytes)
  flags = flags_match.group(1).decode("ascii", "replace").split() if flags_match else []
  internaldate = ""
  id_match = re.search(rb'INTERNALDATE "([^"]+)"', meta_bytes)
  if id_match:
    internaldate = id_match.group(1).decode("ascii", "replace")
  dt = parse_mail_date(msg, internaldate)
  to_values = header_values(msg, "To") + header_values(msg, "Delivered-To")
  cc_values = header_values(msg, "Cc")
  return {
    "uid": uid,
    "subject": str(msg.get("Subject", "") or "").strip(),
    "from": str(msg.get("From", "") or "").strip(),
    "to": ", ".join(header_values(msg, "To")),
    "cc": ", ".join(cc_values),
    "delivered_to": ", ".join(header_values(msg, "Delivered-To")),
    "message_id": str(msg.get("Message-ID", "") or "").strip(),
    "date": dt.isoformat(),
    "date_raw": str(msg.get("Date", "") or "").strip(),
    "internaldate": internaldate,
    "timestamp": dt.timestamp(),
    "flags": flags,
    "unread": "\\Seen" not in flags,
    "_to_match": " ".join(to_values + cc_values).lower(),
  }


def header_values(msg, name: str) -> list[str]:
  try:
    values = msg.get_all(name) or []
  except Exception:
    return []
  out = []
  for value in values:
    text = str(value or "").strip()
    if text:
      out.append(text)
  return out


def parse_mail_date(msg, internaldate: str) -> datetime:
  dt: datetime | None = None
  raw = msg.get("Date")
  if raw:
    try:
      dt = parsedate_to_datetime(str(raw))
    except Exception:
      dt = None
  if dt is None and internaldate:
    try:
      dt = datetime.strptime(internaldate, "%d-%b-%Y %H:%M:%S %z")
    except ValueError:
      dt = None
  if dt is None:
    dt = datetime.now(timezone.utc)
  if dt.tzinfo is None:
    dt = dt.replace(tzinfo=timezone.utc)
  return dt.astimezone(timezone.utc)


def fetch_body(imap: imaplib.IMAP4_SSL, uid: int) -> tuple[dict, str, str]:
  try:
    status, data = imap.uid("fetch", str(uid), "(UID RFC822)")
  except imaplib.IMAP4.error as exc:
    raise SystemExit(f"gmail-inbox: fetch message failed for UID {uid}: {exc}")
  if status != "OK":
    raise SystemExit(f"gmail-inbox: fetch message failed for UID {uid}: {data}")
  raw = b""
  for item in data or []:
    if isinstance(item, tuple) and len(item) >= 2 and isinstance(item[1], bytes):
      raw += item[1]
  if not raw:
    raise SystemExit(f"gmail-inbox: message UID {uid} returned no body")
  msg = BytesParser(policy=policy.default).parsebytes(raw)
  plain: list[str] = []
  html: list[str] = []
  if msg.is_multipart():
    for part in msg.walk():
      ctype = part.get_content_type()
      disposition = str(part.get("Content-Disposition") or "").lower()
      if "attachment" in disposition:
        continue
      if ctype == "text/plain":
        plain.append(decode_part(part))
      elif ctype == "text/html":
        html.append(decode_part(part))
  else:
    ctype = msg.get_content_type()
    if ctype == "text/html":
      html.append(decode_part(msg))
    else:
      plain.append(decode_part(msg))
  meta = fetch_header(imap, uid)
  return meta, "\n".join(p for p in plain if p), "\n".join(h for h in html if h)


def decode_part(part) -> str:
  try:
    content = part.get_content()
    if isinstance(content, bytes):
      content = content.decode(part.get_content_charset() or "utf-8", errors="replace")
    return str(content or "")
  except Exception:
    payload = part.get_payload(decode=True) or b""
    charset = part.get_content_charset() or "utf-8"
    try:
      return payload.decode(charset, errors="replace")
    except LookupError:
      return payload.decode("utf-8", errors="replace")


# ---------------------------------------------------------------------------
# Filters / extraction
# ---------------------------------------------------------------------------

def parse_since(value: str | None) -> datetime | None:
  if not value:
    return None
  text = value.strip().lower()
  now = datetime.now(timezone.utc)
  match = re.fullmatch(r"(\d+)\s*([smhdw])", text)
  if match:
    n = int(match.group(1))
    unit = match.group(2)
    delta = {
      "s": timedelta(seconds=n),
      "m": timedelta(minutes=n),
      "h": timedelta(hours=n),
      "d": timedelta(days=n),
      "w": timedelta(weeks=n),
    }[unit]
    return now - delta
  # ISO date or datetime
  try:
    normalized = text.replace("z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
      dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)
  except ValueError:
    pass
  for fmt in ("%Y-%m-%d", "%d-%b-%Y"):
    try:
      dt = datetime.strptime(text, fmt).replace(tzinfo=timezone.utc)
      return dt
    except ValueError:
      continue
  raise SystemExit(f"gmail-inbox: invalid --since value: {value!r} (use e.g. 30m, 2h, 2026-12-25)")


def build_criteria(args, since_dt: datetime | None) -> list[str]:
  criteria: list[str] = []
  if getattr(args, "unread", False):
    criteria.append("UNSEEN")
  for field, attr in (("FROM", "from_filter"), ("TO", "to_filter"), ("SUBJECT", "subject_filter")):
    value = getattr(args, attr, None)
    if value:
      try:
        value.encode("ascii")
      except UnicodeEncodeError:
        continue  # local filter still handles it
      criteria.append(f"{field} {quote_imap(value)}")
  if since_dt is not None:
    day = since_dt.astimezone(timezone.utc).date()
    criteria.append("SINCE " + day.strftime("%d-%b-%Y"))
  return criteria


def matches_filters(meta: dict, args, since_dt: datetime | None) -> bool:
  to_filter = (getattr(args, "to_filter", None) or "").strip().lower()
  from_filter = (getattr(args, "from_filter", None) or "").strip().lower()
  subject_filter = (getattr(args, "subject_filter", None) or "").strip().lower()
  if to_filter and to_filter not in meta["_to_match"]:
    return False
  if from_filter and from_filter not in meta["from"].lower():
    return False
  if subject_filter and subject_filter not in meta["subject"].lower():
    return False
  if getattr(args, "unread", False) and not meta["unread"]:
    return False
  if since_dt is not None and meta["timestamp"] < since_dt.timestamp():
    return False
  return True


def extract_links(text: str, html: str) -> list[str]:
  combined = html_lib.unescape(html or "")
  raw_links: list[str] = []
  # Prefer explicit href values first, then bare URLs from both bodies.
  raw_links.extend(re.findall(r'(?:href|action)\s*=\s*["\']([^"\']+)["\']', combined, flags=re.I))
  raw_links.extend(re.findall(r'https?://[^\s"\'<>\\]+', combined))
  raw_links.extend(re.findall(r'https?://[^\s"\'<>\\]+', text or ""))
  out: list[str] = []
  seen: set[str] = set()
  for link in raw_links:
    link = html_lib.unescape(link).strip()
    link = link.rstrip(").,;:")
    if not link.lower().startswith(("http://", "https://")):
      continue
    if link not in seen:
      seen.add(link)
      out.append(link)
  return out


def extract_otp_candidates(text: str, html: str) -> list[str]:
  html_text = re.sub(r"<script[^>]*>.*?</script>", " ", html or "", flags=re.I | re.S)
  html_text = re.sub(r"<style[^>]*>.*?</style>", " ", html_text, flags=re.I | re.S)
  html_text = re.sub(r"<[^>]+>", " ", html_text)
  combined = "\n".join([text or "", html_lib.unescape(html_text)])
  candidates: list[str] = []
  seen: set[str] = set()

  def add(code: str) -> None:
    if code and code not in seen:
      seen.add(code)
      candidates.append(code)

  keyword_re = re.compile(
    r"(?:code|kode|otp|verification|verify|confirm|pin|token|one[- ]time)[^\d]{0,40}(\d{4,8})",
    re.I,
  )
  for match in keyword_re.finditer(combined):
    add(match.group(1))
  for match in re.finditer(r"\b(\d{6})\b", combined):
    add(match.group(1))
  for match in re.finditer(r"\b(\d{4,8})\b", combined):
    code = match.group(1)
    # Avoid obvious years and long numeric IDs/phones.
    if code in ("2024", "2025", "2026", "2027"):
      continue
    add(code)
  return candidates[:10]


def build_email_payload(meta: dict, text: str, html: str) -> dict:
  links = extract_links(text, html)
  payload = {
    "uid": meta["uid"],
    "date": meta["date"],
    "date_raw": meta["date_raw"],
    "from": meta["from"],
    "to": meta["to"],
    "cc": meta["cc"],
    "delivered_to": meta["delivered_to"],
    "subject": meta["subject"],
    "message_id": meta["message_id"],
    "flags": meta["flags"],
    "unread": meta["unread"],
    "links": links,
    "otp_candidates": extract_otp_candidates(text, html),
    "text": text,
    "html": html,
  }
  return payload


# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------

def setup_filter_args(args) -> None:
  args.to_filter = getattr(args, "to", None)
  args.from_filter = getattr(args, "from_", None)
  args.subject_filter = getattr(args, "subject", None)


def print_summary(meta: dict, as_json: bool) -> None:
  if as_json:
    clean = {k: v for k, v in meta.items() if not k.startswith("_")}
    print(json.dumps(clean, ensure_ascii=False, indent=2))
    return
  status = "NEW" if meta["unread"] else "   "
  print(f"{meta['uid']:>8} | {meta['date'][:19]} | {status} | {meta['from']} | {meta['subject']}")


def cmd_check(args, cfg: dict, imap: imaplib.IMAP4_SSL) -> int:
  status, data = imap.select(cfg["mailbox"], readonly=True)
  message_count = 0
  if data and data[0] is not None:
    try:
      message_count = int(data[0])
    except (TypeError, ValueError):
      message_count = 0
  unseen = uid_search(imap, ["UNSEEN"])
  latest_line = ""
  try:
    uids = uid_search(imap, ["ALL"])
    if uids:
      meta = fetch_header(imap, uids[0])
      latest_line = f"latest_uid={meta['uid']} latest_date={meta['date'][:19]}"
  except SystemExit:
    latest_line = "latest_uid=FETCH_FAILED"
  local, _, domain = cfg["address"].partition("@")
  plus_example = f"{local}+attacker@{domain}" if domain else cfg["address"]
  if args.json:
    print(json.dumps({
      "ok": True,
      "account": cfg["address"],
      "account_label": cfg.get("label", "A"),
      "mailbox": cfg["mailbox"],
      "host": cfg["host"],
      "messages": message_count,
      "unread": len(unseen),
      "latest": latest_line,
      "plus_tag_example": plus_example,
    }, ensure_ascii=False, indent=2))
  else:
    print(
      f"OK account={cfg.get('label', 'A')}:{cfg['address']} mailbox={cfg['mailbox']} "
      f"messages={message_count} unread={len(unseen)}"
    )
    if latest_line:
      print(latest_line)
    print(f"plus_tag_example={plus_example}")
  return 0


def cmd_list(args, cfg: dict, imap: imaplib.IMAP4_SSL) -> int:
  setup_filter_args(args)
  since_dt = parse_since(args.since)
  criteria = build_criteria(args, since_dt)
  uids = uid_search(imap, criteria)
  limit = max(0, args.limit)
  scan = max(limit, args.scan) if limit else args.scan
  results: list[dict] = []
  for uid in uids[:scan]:
    meta = fetch_header(imap, uid)
    if not matches_filters(meta, args, since_dt):
      continue
    results.append(meta)
    if limit and len(results) >= limit:
      break
  if args.json:
    clean = [{k: v for k, v in m.items() if not k.startswith("_")} for m in results]
    print(json.dumps(clean, ensure_ascii=False, indent=2))
  else:
    if not results:
      print("(no matching messages)")
    for meta in results:
      print_summary(meta, False)
      print(f"         to: {meta['to']}")
  return 0


def cmd_read(args, cfg: dict, imap: imaplib.IMAP4_SSL) -> int:
  try:
    uid = int(args.uid)
  except ValueError:
    raise SystemExit("gmail-inbox: UID must be an integer")
  meta, text, html = fetch_body(imap, uid)
  payload = build_email_payload(meta, text, html)
  if args.json:
    print(json.dumps(payload, ensure_ascii=False, indent=2))
  else:
    print(f"UID: {payload['uid']}")
    print(f"Date: {payload['date_raw'] or payload['date']}")
    print(f"From: {payload['from']}")
    print(f"To: {payload['to']}")
    print(f"Subject: {payload['subject']}")
    print(f"Links: {len(payload['links'])}")
    for link in payload["links"]:
      print(f"  {link}")
    print(f"OTP candidates: {', '.join(payload['otp_candidates']) or '(none)'}")
    print("--- TEXT ---")
    print(payload["text"] or "(no text/plain part)")
    if args.html:
      print("--- HTML ---")
      print(payload["html"] or "(no text/html part)")
  return 0


def cmd_wait(args, cfg: dict, imap: imaplib.IMAP4_SSL) -> int:
  setup_filter_args(args)
  since_dt = parse_since(args.since)
  timeout = max(0.0, float(args.timeout))
  interval = max(1.0, float(args.interval))
  started_at = time.time()
  grace = max(0, args.grace_seconds)
  # Baseline: ignore messages that already existed unless they are recent
  # (grace window catches mail that landed just before this script started).
  try:
    baseline_uids = uid_search(imap, ["ALL"])
    baseline_uid = baseline_uids[0] if baseline_uids else 0
  except SystemExit:
    baseline_uid = 0
  if since_dt is None and timeout > 0:
    since_dt = datetime.fromtimestamp(started_at - grace, tz=timezone.utc)
  deadline = started_at + timeout
  announced = False
  while True:
    criteria = build_criteria(args, since_dt)
    uids = uid_search(imap, criteria)
    for uid in uids[: max(args.scan, 20)]:
      meta = fetch_header(imap, uid)
      if not matches_filters(meta, args, since_dt):
        continue
      # When waiting for new mail, require either a new UID or a message inside
      # the grace window around script start.
      if timeout > 0 and not args.include_existing:
        fresh_uid = uid > baseline_uid
        recent = meta["timestamp"] >= started_at - grace
        if not (fresh_uid or recent):
          continue
      meta, text, html = fetch_body(imap, uid)
      payload = build_email_payload(meta, text, html)
      if args.json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
      else:
        print(f"FOUND UID {payload['uid']} | {payload['date']} | {payload['from']}")
        print(f"Subject: {payload['subject']}")
        print(f"To: {payload['to']}")
        if payload["otp_candidates"]:
          print(f"OTP candidates: {', '.join(payload['otp_candidates'])}")
        for link in payload["links"][:10]:
          print(f"Link: {link}")
        print("--- TEXT ---")
        print(payload["text"] or "(no text/plain part)")
      return 0
    now = time.time()
    if now >= deadline:
      message = f"gmail-inbox: timed out after {timeout:g}s waiting for matching email"
      if args.json:
        print(json.dumps({"ok": False, "error": "timeout", "waited_seconds": timeout}))
      else:
        print(message, file=sys.stderr)
      return 1
    if not announced and not args.quiet:
      print("gmail-inbox: waiting for matching email...", file=sys.stderr)
      announced = True
    time.sleep(min(interval, max(0.0, deadline - time.time())))


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def build_parser() -> argparse.ArgumentParser:
  parser = argparse.ArgumentParser(
    prog="gmail-inbox.py",
    description="Read Midas' Gmail inbox over IMAP (read-only) for verification emails.",
  )
  sub = parser.add_subparsers(dest="command", required=True)

  def add_account_arg(p: argparse.ArgumentParser) -> None:
    p.add_argument(
      "--account", "-a", default="A", metavar="A|B|ADDRESS",
      help="Gmail account: A (default), B, or full email/local-part",
    )

  p_check = sub.add_parser("check", help="Verify credentials and IMAP access")
  add_account_arg(p_check)
  p_check.add_argument("--json", action="store_true")
  p_check.set_defaults(func=cmd_check)

  def add_filter_args(p: argparse.ArgumentParser) -> None:
    add_account_arg(p)
    p.add_argument("--to", dest="to", help="Filter by recipient substring (supports Gmail +tag address)")
    p.add_argument("--from", dest="from_", help="Filter by sender substring")
    p.add_argument("--subject", help="Filter by subject substring")
    p.add_argument("--since", help="Only messages newer than this: 30m, 2h, 1d, or ISO date")
    p.add_argument("--unread", action="store_true", help="Only unread messages")
    p.add_argument("--json", action="store_true", help="Emit JSON")
    p.add_argument("--scan", type=int, default=DEFAULT_SCAN, help=f"Max recent UIDs to scan (default {DEFAULT_SCAN})")

  p_list = sub.add_parser("list", help="List recent matching messages (headers only)")
  add_filter_args(p_list)
  p_list.add_argument("--limit", type=int, default=10, help="Max messages to return (default 10)")
  p_list.set_defaults(func=cmd_list)

  p_read = sub.add_parser("read", help="Fetch one message by UID with body, links, OTP candidates")
  add_account_arg(p_read)
  p_read.add_argument("uid", help="IMAP UID from list/wait output")
  p_read.add_argument("--json", action="store_true", help="Emit JSON")
  p_read.add_argument("--html", action="store_true", help="Include raw HTML in human output")
  p_read.set_defaults(func=cmd_read)

  p_wait = sub.add_parser("wait", help="Wait for a new matching verification message")
  add_filter_args(p_wait)
  p_wait.add_argument("--timeout", type=float, default=90.0, help="Seconds to wait (default 90; 0 = single search)")
  p_wait.add_argument("--interval", type=float, default=3.0, help="Poll interval seconds (default 3)")
  p_wait.add_argument(
    "--grace-seconds", type=int, default=DEFAULT_GRACE_SECONDS,
    help=f"Also accept messages dated this many seconds before start (default {DEFAULT_GRACE_SECONDS})",
  )
  p_wait.add_argument("--include-existing", action="store_true", help="Return latest matching message even if not new")
  p_wait.add_argument("--quiet", action="store_true", help="Suppress waiting progress message")
  p_wait.set_defaults(func=cmd_wait)

  return parser


def main(argv: list[str] | None = None) -> int:
  parser = build_parser()
  args = parser.parse_args(argv)
  cfg = get_config(getattr(args, "account", "A"))
  imap = connect(cfg)
  try:
    return int(args.func(args, cfg, imap))
  finally:
    try:
      imap.logout()
    except Exception:
      pass


if __name__ == "__main__":
  raise SystemExit(main())
