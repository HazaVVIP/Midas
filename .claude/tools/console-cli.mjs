#!/usr/bin/env node
// console-cli.mjs — sync findings, reports and responses to the Mudhaxk Console.
//
// Sync-aware (upsert): the Console id is stashed in the source file's YAML
// frontmatter (`console_finding_id` / `console_report_id`). On the next run the
// CLI PATCHes that id instead of creating a duplicate — so the Console never
// shows stale data. This COMPLEMENTS Caido (it does not replace the mandatory
// caido_create_finding).
//
// Pure Node ESM. Zero external deps. Runs on macOS / Linux / Windows (Node 16+).
//
// Env:
//   MHC_AGENT_KEY   required — per-member Console agent key (never commit it)
//   CONSOLE_URL     default https://console.mudhaxkservices.com  (overridable via -Url)
//
// Subcommands (the default is `finding`, so the legacy form still works):
//   finding   -Target <t> -Title <t> [-Severity p1..p5] (-File f.md | -Body "…")
//   report    -Target <t> -Title <t> [-Severity p1..p5] [-Status <s>]
//             (-File f.md | -Body "…") [-FindingId <id>] [-PlatformRef "#135614"]
//   response  -ReportId <id> -Kind <k> (-File r.md | -Body "…") [-FindingId <id>]
//   share     -ReportId <id> -User <handle>   grant a teammate report visibility (master only)
//   unshare   -ReportId <id> -User <handle>   revoke it
//
//   node .claude/tools/console-cli.mjs -Target apple -Title "IDOR on /api/x" \
//     -Severity p1 -File findings/idor-api-x.md
//   node .claude/tools/console-cli.mjs report -Target apple -Title "IDOR on /api/x" \
//     -Severity p2 -Status submitted -File reports/submitted/idor.md -PlatformRef "#135614"
//   node .claude/tools/console-cli.mjs response -ReportId <id> -Kind rebuttal -File r.md
//   node .claude/tools/console-cli.mjs share -ReportId <id> -User adeoluwa
//   node .claude/tools/console-cli.mjs --help

import http from 'node:http';
import https from 'node:https';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { URL, fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';

// ── env fallback ──────────────────────────────────────────────────────────
// MHC_AGENT_KEY/CONSOLE_URL are meant to live in .claude/env.sh, but that file
// only helps if the CALLING shell already sourced it — every Bash-tool call is
// a fresh shell with no memory of prior exports, so this has silently bitten
// the VPS and a Mac session both. Fix it here instead of relying on callers to
// remember: if the vars aren't already in process.env, source env.sh ourselves
// (via bash, so real shell quoting/escaping is handled correctly, not regexed)
// and pull them out of its resulting environment.
function loadEnvFallback() {
  if (process.env.MHC_AGENT_KEY && process.env.CONSOLE_URL) return {};
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(scriptDir, '..', 'env.sh'), join(homedir(), 'hacking', '.claude', 'env.sh')];
  for (const envFile of candidates) {
    if (!existsSync(envFile)) continue;
    try {
      const out = execFileSync('bash', ['-c', `source "$1" 2>/dev/null && env`, 'bash', envFile], { encoding: 'utf8' });
      const map = {};
      for (const line of out.split('\n')) {
        const i = line.indexOf('=');
        if (i > 0) map[line.slice(0, i)] = line.slice(i + 1);
      }
      return map;
    } catch { /* try next candidate */ }
  }
  return {};
}
const envFallback = loadEnvFallback();

// ── enums (mirror db/schema.ts; kept inline so the CLI stays dependency-free) ─
const SEVERITIES = ['p1', 'p2', 'p3', 'p4', 'p5'];
const REPORT_STATUSES = [
  'pending', 'submitted', 'triaging', 'needs_info', 'responded', 'resolved', 'paid', 'closed', 'rejected', 'duplicate',
];
const RESPONSE_KINDS = ['triager_verdict', 'rebuttal', 'additional_info', 'sent_response', 'note'];
const FINDING_STATUSES = ['draft', 'submitted', 'validating', 'validated', 'confirmed', 'flagged', 'reported'];
const SORTS = ['newest', 'oldest', 'updated', 'severity'];
const SUBCOMMANDS = ['finding', 'lead', 'primitive', 'report', 'response', 'attach', 'share', 'unshare', 'list'];
const ATTACHMENT_KINDS = ['screenshot', 'har', 'video', 'file'];
// entity name (singular or plural, as typed) -> { apiBase, statuses } for `list`
const LIST_ENTITIES = {
  report: { apiBase: 'reports', statuses: REPORT_STATUSES },
  reports: { apiBase: 'reports', statuses: REPORT_STATUSES },
  finding: { apiBase: 'findings', statuses: FINDING_STATUSES },
  findings: { apiBase: 'findings', statuses: FINDING_STATUSES },
  lead: { apiBase: 'leads', statuses: FINDING_STATUSES },
  leads: { apiBase: 'leads', statuses: FINDING_STATUSES },
  primitive: { apiBase: 'primitives', statuses: FINDING_STATUSES },
  primitives: { apiBase: 'primitives', statuses: FINDING_STATUSES },
};

// ── args: optional leading subcommand, then -Flag value / --flag value ────────
const raw = process.argv.slice(2);
if (raw.includes('--help') || raw.includes('-h') || raw.length === 0) {
  usage();
  process.exit(raw.length === 0 ? 1 : 0);
}

let sub = 'finding';
let argv = raw;
if (raw[0] && !String(raw[0]).startsWith('-')) {
  const cand = String(raw[0]).toLowerCase();
  if (!SUBCOMMANDS.includes(cand)) die(`unknown subcommand '${raw[0]}' (expected: ${SUBCOMMANDS.join(', ')}).`);
  sub = cand;
  argv = raw.slice(1);
}

// `list` takes a second positional arg (the entity), e.g. `list reports -Status pending`.
let listEntity;
if (sub === 'list' && argv[0] && !String(argv[0]).startsWith('-')) {
  listEntity = argv[0];
  argv = argv.slice(1);
}

// Every flag in this CLI takes a value EXCEPT the boolean switches below, which
// don't consume the next token (matches the legacy parser otherwise; supports
// values that begin with '-').
const BOOLEAN_FLAGS = new Set(['json']);
const flags = {};
if (listEntity) flags._entity = listEntity;
for (let i = 0; i < argv.length; i++) {
  const key = String(argv[i]).replace(/^--?/, '').toLowerCase();
  if (BOOLEAN_FLAGS.has(key)) { flags[key] = true; continue; }
  const val = argv[i + 1];
  if (val === undefined) { console.error(`console-cli: flag '${argv[i]}' has no value`); break; }
  flags[key] = val;
  i++;
}

function usage() {
  process.stdout.write(
`console-cli — sync findings / reports / responses to the Mudhaxk Console

  node .claude/tools/console-cli.mjs [finding|report|response] [options]

  finding  (default)  upsert a finding by console_finding_id frontmatter
    -Target <name>     target name (found-or-created)          [required]
    -Title  <text>     finding title                           [required]
    -Severity <p1..p5> severity band (default p3)
    -File   <path.md>  markdown body (frontmatter carries the sync id)
    -Body   <text>     markdown body inline (used if no -File)
    -Delete <id>       remove a finding
    -Demote <id>       demote a finding down to a primitive

  lead | primitive    same flags as finding, upsert by console_lead_id /
                      console_primitive_id.  Tier ladder:
                      lead (>=60%)  ->  primitive (>=85% / "gadget")  ->  finding (100%)
    -Promote <id>      move up a tier   (lead->primitive, primitive->finding)
    -Demote  <id>      move down a tier (primitive->lead)
    -Delete  <id>      remove a lead / primitive

  report              upsert a report by console_report_id frontmatter
    -Target <name>     target name (found-or-created)          [required]
    -Title  <text>     report title                            [required]
    -Severity <p1..p5> severity band (default p3)
    -Status <status>   ${REPORT_STATUSES.join('|')}
    -File   <path.md>  markdown body (frontmatter carries the sync id)
    -Body   <text>     markdown body inline (used if no -File)
    -FindingId <id>    link a Console finding (advances it to 'reported')
    -PlatformRef <ref> program report number / URL (e.g. "#135614")

  response            append/upsert a report's correspondence thread
    -ReportId <id>     Console report id                       [required to append]
    -Kind <kind>       ${RESPONSE_KINDS.join('|')}   [required]
    -File   <path.md>  markdown body (upserts by console_response_id frontmatter)
    -Body   <text>     markdown body inline (used if no -File)
    -FindingId <id>    optional finding context
    -Delete <id>       remove a response by id (dedup a thread)

  list                list/search reports, findings, leads, or primitives —
                      fetches EVERY matching row across all pages by default
                      (no need to paginate yourself); pass -Page to get just
                      one page instead.
    node .claude/tools/console-cli.mjs list <reports|findings|leads|primitives> [options]
    -Target <name>     filter to one target (exact name)
    -Status <s1,s2>    comma-separated, e.g. -Status pending,needs_info
    -Severity <p1,p2>  comma-separated, e.g. -Severity p1,p2
    -Q <text>          free-text search (title, target name, platform ref)
    -Sort <sort>       ${SORTS.join('|')} (default newest)
    -Page <n>          fetch just this one page (disables auto-paginate-all)
    -PageSize <n>       rows per page (default/max 100; also disables auto-all)
    -Json               print raw JSON instead of the table (for scripting)

  share               grant a teammate visibility into a report (master only)
    -ReportId <id>     Console report id                       [required]
    -User <handle>     teammate handle to share with           [required]

  unshare             revoke a teammate's visibility into a report (master only)
    -ReportId <id>     Console report id                       [required]
    -User <handle>     teammate handle to remove                [required]

  attach              upload evidence (screenshot/har/video/file) to a finding
    -Finding <id>      Console finding id                      [required]
    -File   <path>     the file to upload                      [required]
    -Kind <kind>       ${ATTACHMENT_KINDS.join('|')} (inferred if omitted)
    -ResponseId <id>   attach to a specific response in a report thread
    -Delete <id>       remove an attachment by id

  finding|report also accept  -Delete <id>  to remove a record.

  common
    -Url    <url>      Console base URL override

  env  MHC_AGENT_KEY   per-member Console agent key            [required]
       CONSOLE_URL     default https://console.mudhaxkservices.com
`);
}

const CONSOLE_URL = (flags.url || process.env.CONSOLE_URL || envFallback.CONSOLE_URL || 'https://console.mudhaxkservices.com').replace(/\/+$/, '');
const KEY = process.env.MHC_AGENT_KEY || envFallback.MHC_AGENT_KEY || '';

function die(msg) { console.error(`Error: ${msg}`); process.exit(1); }

if (!KEY) die('MHC_AGENT_KEY is not set and no .claude/env.sh was found with it. export MHC_AGENT_KEY=<key>, or create .claude/env.sh, and re-run.');

/* ── YAML-frontmatter read/write (minimal, pure-Node) ─────────────────────────
 * Handles a leading `--- … ---` block of `key: value` scalar lines. Reading
 * returns the parsed keys + the body with the block stripped; writing sets one
 * key in place (creating the block if the file has none), preserving the body
 * and any other frontmatter lines.
 */
function parseFrontmatter(text) {
  const nl = text.indexOf('\n');
  if (nl === -1 || text.slice(0, nl).trim() !== '---') return { data: {}, body: text, hasBlock: false };
  const lines = text.slice(nl + 1).split('\n');
  let end = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === '---' || t === '...') { end = i; break; }
  }
  if (end === -1) return { data: {}, body: text, hasBlock: false }; // unterminated → treat as plain
  const data = {};
  for (const line of lines.slice(0, end)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const idx = t.indexOf(':');
    if (idx === -1) continue;
    const k = t.slice(0, idx).trim();
    let v = t.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    data[k] = v;
  }
  const body = lines.slice(end + 1).join('\n').replace(/^\n/, '');
  return { data, body, hasBlock: true };
}

function setFrontmatterKey(text, key, value) {
  const kvLine = `${key}: ${value}`;
  const nl = text.indexOf('\n');
  const hasBlock = nl !== -1 && text.slice(0, nl).trim() === '---';
  if (!hasBlock) return `---\n${kvLine}\n---\n\n${text}`;
  const lines = text.slice(nl + 1).split('\n');
  let end = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === '---' || t === '...') { end = i; break; }
  }
  if (end === -1) return `---\n${kvLine}\n---\n\n${text}`;
  const fm = lines.slice(0, end);
  const keyRe = new RegExp(`^\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`);
  let replaced = false;
  for (let i = 0; i < fm.length; i++) {
    if (keyRe.test(fm[i])) { fm[i] = kvLine; replaced = true; break; }
  }
  if (!replaced) fm.push(kvLine);
  const after = lines.slice(end); // closing '---' line + body
  return `---\n${fm.join('\n')}\n${after.join('\n')}`;
}

/** Read a -File / -Body pair into { markdownBody, filePath, fileText, front }. */
function loadBody({ file, body, required = true }) {
  if (file) {
    if (!existsSync(file)) die(`-File not found: ${file}`);
    let fileText;
    try { fileText = readFileSync(file, 'utf8'); }
    catch (e) { die(`could not read -File ${file}: ${e.message}`); }
    const front = parseFrontmatter(fileText);
    return { markdownBody: front.body, filePath: file, fileText, front };
  }
  if (body !== undefined) return { markdownBody: body, filePath: null, fileText: null, front: { data: {} } };
  if (required) die('provide the body via -File <path.md> or -Body <text>.');
  return { markdownBody: undefined, filePath: null, fileText: null, front: { data: {} } };
}

/** Persist a Console id back into a file's frontmatter (best-effort). */
function writeSyncId(filePath, fileText, key, id) {
  if (!filePath) return;
  try { writeFileSync(filePath, setFrontmatterKey(fileText, key, id), 'utf8'); }
  catch (e) { console.error(`  (warning: could not write ${key} back to ${filePath}: ${e.message})`); }
}

function normalizeSeverity(v, { def = 'p3' } = {}) {
  const s = (v || def).toLowerCase();
  if (!/^p[1-5]$/.test(s)) die(`invalid -Severity '${v}' (expected p1..p5).`);
  if (!v) console.error(`  (note: -Severity omitted, defaulting to ${def})`);
  return s;
}

// ── tiny http/json helper ─────────────────────────────────────────────────────
function request(urlStr, { method = 'GET', headers = {}, body = null, timeoutMs = 30000, maxRedirects = 5 } = {}) {
  return new Promise((res, rej) => {
    let url;
    try { url = new URL(urlStr); } catch { rej(new Error(`invalid URL: ${urlStr}`)); return; }
    const mod = url.protocol === 'http:' ? http : https;
    const req = mod.request(url, { method, headers }, (r) => {
      const status = r.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && r.headers.location && maxRedirects > 0) {
        r.resume();
        const next = new URL(r.headers.location, url).toString();
        request(next, { method, headers, body, timeoutMs, maxRedirects: maxRedirects - 1 }).then(res, rej);
        return;
      }
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => res({ status, headers: r.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', rej);
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`request timed out after ${timeoutMs}ms`)));
    if (body != null) req.write(body);
    req.end();
  });
}

async function requestJson(path, { method = 'GET', json = null } = {}) {
  const headers = { Authorization: `Bearer ${KEY}`, Accept: 'application/json' };
  let body = null;
  if (json != null) { body = JSON.stringify(json); headers['Content-Type'] = 'application/json'; }
  let r;
  try { r = await request(`${CONSOLE_URL}${path}`, { method, headers, body }); }
  catch (e) { die(`could not reach ${CONSOLE_URL}${path} — ${e.message}`); }
  const text = r.body.toString('utf8');
  if (r.status === 401 || r.status === 403) die(`Console rejected the key (HTTP ${r.status}). Check MHC_AGENT_KEY.`);
  if (r.status < 200 || r.status >= 300) die(`Console ${method} ${path} → HTTP ${r.status}: ${text.slice(0, 300)}`);
  try { return JSON.parse(text); }
  catch { die(`Console ${method} ${path} returned non-JSON: ${text.slice(0, 200)}`); }
}

/** Find-or-create a target by name; returns the target row. */
async function resolveTarget(name) {
  const list = await requestJson('/api/targets');
  const targets = Array.isArray(list?.targets) ? list.targets : [];
  let target =
    targets.find((t) => t?.name === name) ||
    targets.find((t) => String(t?.name).toLowerCase() === name.toLowerCase());
  if (!target) {
    const created = await requestJson('/api/targets', { method: 'POST', json: { name } });
    target = created?.target ?? created; // API wraps as { target: {...} }
    if (!target?.id) die(`target create returned no id: ${JSON.stringify(created).slice(0, 200)}`);
    console.error(`  (created target "${target.name || name}")`);
  }
  if (!target?.id) die(`could not resolve target id for "${name}".`);
  return target;
}

/** Look up a target by name WITHOUT creating it (list/read paths only — never
 * side-effect a new empty target just because a filter name was mistyped). */
async function lookupTargetId(name) {
  const list = await requestJson('/api/targets');
  const targets = Array.isArray(list?.targets) ? list.targets : [];
  const target =
    targets.find((t) => t?.name === name) ||
    targets.find((t) => String(t?.name).toLowerCase() === String(name).toLowerCase());
  if (!target?.id) {
    const names = targets.map((t) => t?.name).filter(Boolean).join(', ') || '(none)';
    die(`no target named "${name}" — known targets: ${names}`);
  }
  return target.id;
}

function truncate(s, n) {
  const str = String(s ?? '');
  return str.length > n ? str.slice(0, n - 1) + '…' : str;
}

// ── subcommand: list (search/list reports|findings|leads|primitives) ─────────
// Auto-paginates through EVERY matching row by default — the whole point is
// that an agent should never need to hand-roll a pagination loop just to
// answer "what reports exist?". -Page/-PageSize opt back into single-page mode.
async function cmdList() {
  const entityArg = String(flags._entity || '').toLowerCase();
  const entity = LIST_ENTITIES[entityArg];
  if (!entity) die(`list needs an entity: ${Object.keys(LIST_ENTITIES).filter((k) => !k.endsWith('s') || k === 'reports' || k === 'findings' || k === 'leads' || k === 'primitives').join('|')} — e.g. "list reports".`);

  const params = new URLSearchParams();
  if (flags.target) params.set('targetId', await lookupTargetId(flags.target));
  if (flags.status) {
    for (const s of String(flags.status).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      if (!entity.statuses.includes(s)) die(`invalid -Status '${s}' for ${entityArg} (expected: ${entity.statuses.join(', ')}).`);
    }
    params.set('status', String(flags.status).toLowerCase());
  }
  if (flags.severity) {
    for (const s of String(flags.severity).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      if (!SEVERITIES.includes(s)) die(`invalid -Severity '${s}' (expected: ${SEVERITIES.join(', ')}).`);
    }
    params.set('severity', String(flags.severity).toLowerCase());
  }
  if (flags.q) params.set('q', flags.q);
  if (flags.sort) {
    const s = String(flags.sort).toLowerCase();
    if (!SORTS.includes(s)) die(`invalid -Sort '${s}' (expected: ${SORTS.join(', ')}).`);
    params.set('sort', s);
  }

  const explicitPaging = flags.page !== undefined || flags.pagesize !== undefined;
  const pageSize = Math.min(100, Math.max(1, Number(flags.pagesize) || 100));
  params.set('pageSize', String(pageSize));

  const allRows = [];
  let total = 0;
  const MAX_AUTO_ROWS = 500; // safety cap when auto-walking every page
  let page = Math.max(1, Number(flags.page) || 1);
  for (;;) {
    params.set('page', String(page));
    const res = await requestJson(`/api/${entity.apiBase}?${params.toString()}`);
    const rows = Array.isArray(res?.rows) ? res.rows : [];
    total = Number(res?.total ?? rows.length);
    allRows.push(...rows);
    if (explicitPaging) break; // caller asked for exactly this one page
    if (rows.length < pageSize) break; // last page
    if (allRows.length >= MAX_AUTO_ROWS) break; // safety cap
    page += 1;
  }

  if (flags.json) {
    console.log(JSON.stringify({ total, fetched: allRows.length, rows: allRows }, null, 2));
    return;
  }

  const filterBits = [];
  if (flags.target) filterBits.push(`target=${flags.target}`);
  if (flags.status) filterBits.push(`status=${flags.status}`);
  if (flags.severity) filterBits.push(`severity=${flags.severity}`);
  if (flags.q) filterBits.push(`q="${flags.q}"`);
  const filterStr = filterBits.length ? ` (${filterBits.join(', ')})` : '';

  console.log(`${entity.apiBase}${filterStr} — ${total} total, showing ${allRows.length}${allRows.length < total ? ` (narrow with -Status/-Severity/-Q/-Target, or -Page ${page + 1} for more)` : ''}`);
  if (allRows.length === 0) { console.log('  (no matches)'); return; }
  console.log('');
  for (const r of allRows) {
    const sev = (r.severity || r.findingSeverity || '--').padEnd(3);
    const status = truncate(r.status || '', 11).padEnd(11);
    const target = truncate(r.targetName || '', 14).padEnd(14);
    const id = String(r.id || '').slice(0, 8);
    const ref = r.platformRef ? ` [${r.platformRef}]` : '';
    console.log(`  ${sev} ${status} ${target} ${id}  ${truncate(r.title, 70)}${ref}`);
  }
}

/** Guess a content-type from a filename extension (evidence upload). */
function guessContentType(name) {
  const ext = String(name).toLowerCase().split('.').pop();
  const map = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
    webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm',
    mov: 'video/quicktime', har: 'application/json', json: 'application/json',
    txt: 'text/plain', log: 'text/plain', pdf: 'application/pdf', zip: 'application/zip',
  };
  return map[ext] || 'application/octet-stream';
}

/** Build a multipart/form-data body (pure Node, no deps). parts: text {name,value} or file {name,filename,contentType,data}. */
function buildMultipart(parts) {
  const boundary = `----mudhaxk${randomBytes(16).toString('hex')}`;
  const chunks = [];
  for (const p of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\n`));
    if (p.filename !== undefined) {
      chunks.push(Buffer.from(
        `Content-Disposition: form-data; name="${p.name}"; filename="${p.filename}"\r\n` +
        `Content-Type: ${p.contentType || 'application/octet-stream'}\r\n\r\n`,
      ));
      chunks.push(p.data);
      chunks.push(Buffer.from('\r\n'));
    } else {
      chunks.push(Buffer.from(`Content-Disposition: form-data; name="${p.name}"\r\n\r\n${p.value}\r\n`));
    }
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(chunks), boundary };
}

// ── finding-like tiers: finding / lead / primitive ────────────────────────────
// Ladder: lead (>=60%) -> primitive (>=85%, "gadget") -> finding (100%).
// create/update (upsert by <fmKey> frontmatter) · -Delete <id> · -Promote/-Demote <id>.
function unwrap(res, entity) {
  return res?.[entity] ?? res?.record ?? res?.finding ?? res?.lead ?? res?.primitive ?? res;
}

async function cmdFindingLike(entity, apiBase, fmKey, { promoteTo, demoteTo } = {}) {
  if (flags.delete) {
    await requestJson(`/api/${apiBase}/${flags.delete}`, { method: 'DELETE' });
    console.log(`deleted -> Console ${entity} ${flags.delete}`);
    return;
  }
  if (flags.promote) {
    if (!promoteTo) die(`a ${entity} is already the top tier — nothing to promote to.`);
    const r = await requestJson(`/api/${apiBase}/${flags.promote}/promote`, { method: 'POST' });
    const rec = unwrap(r, promoteTo);
    console.log(`promoted -> ${entity} ${flags.promote} is now a ${r?.tier || promoteTo} (${rec?.id || 'ok'})`);
    return;
  }
  if (flags.demote) {
    if (!demoteTo) die(`a ${entity} is already the bottom tier — nothing to demote to.`);
    const r = await requestJson(`/api/${apiBase}/${flags.demote}/demote`, { method: 'POST' });
    const rec = unwrap(r, demoteTo);
    console.log(`demoted -> ${entity} ${flags.demote} is now a ${r?.tier || demoteTo} (${rec?.id || 'ok'})`);
    return;
  }
  if (!flags.target) die('-Target <name> is required.');
  if (!flags.title) die('-Title <text> is required.');
  const severity = normalizeSeverity(flags.severity);
  const { markdownBody, filePath, fileText, front } = loadBody({ file: flags.file, body: flags.body });

  const existingId = front.data[fmKey];
  if (existingId) {
    const updated = await requestJson(`/api/${apiBase}/${existingId}`, {
      method: 'PATCH',
      json: { title: flags.title, severity, markdownBody },
    });
    const rec = unwrap(updated, entity);
    if (!rec?.id) die(`${entity} update returned no id: ${JSON.stringify(updated).slice(0, 200)}`);
    console.log(`updated -> Console ${entity} ${rec.id}`);
    return;
  }

  const target = await resolveTarget(flags.target);
  const created = await requestJson(`/api/${apiBase}`, {
    method: 'POST',
    json: { targetId: target.id, title: flags.title, severity, markdownBody },
  });
  const rec = unwrap(created, entity);
  if (!rec?.id) die(`${entity} create returned no id: ${JSON.stringify(created).slice(0, 200)}`);
  writeSyncId(filePath, fileText, fmKey, rec.id);
  console.log(`posted -> Console ${entity} ${rec.id} (${target.name || flags.target})`);
}

const cmdFinding = () => cmdFindingLike('finding', 'findings', 'console_finding_id', { demoteTo: 'primitive' });
const cmdLead = () => cmdFindingLike('lead', 'leads', 'console_lead_id', { promoteTo: 'primitive' });
const cmdPrimitive = () =>
  cmdFindingLike('primitive', 'primitives', 'console_primitive_id', { promoteTo: 'finding', demoteTo: 'lead' });

// ── subcommand: report ────────────────────────────────────────────────────────
async function cmdReport() {
  if (flags.delete) {
    await requestJson(`/api/reports/${flags.delete}`, { method: 'DELETE' });
    console.log(`deleted -> Console report ${flags.delete}`);
    return;
  }
  if (!flags.target) die('-Target <name> is required.');
  if (!flags.title) die('-Title <text> is required.');
  const severity = normalizeSeverity(flags.severity);
  let status;
  if (flags.status) {
    status = String(flags.status).toLowerCase();
    if (!REPORT_STATUSES.includes(status)) die(`invalid -Status '${flags.status}' (expected: ${REPORT_STATUSES.join(', ')}).`);
  }
  const { markdownBody, filePath, fileText, front } = loadBody({ file: flags.file, body: flags.body });
  const findingId = flags.findingid || undefined;
  const platformRef = flags.platformref || undefined;
  const localPath = filePath || undefined;

  const existingId = front.data.console_report_id;
  if (existingId) {
    const patch = { title: flags.title, severity, markdownBody };
    if (status) patch.status = status;
    if (findingId) patch.findingId = findingId;
    if (platformRef) patch.platformRef = platformRef;
    if (localPath) patch.localPath = localPath;
    const updated = await requestJson(`/api/reports/${existingId}`, { method: 'PATCH', json: patch });
    const report = updated?.report ?? updated;
    if (!report?.id) die(`report update returned no id: ${JSON.stringify(updated).slice(0, 200)}`);
    console.log(`updated -> Console report ${report.id}`);
    return;
  }

  const target = await resolveTarget(flags.target);
  const json = { targetId: target.id, title: flags.title, severity, markdownBody };
  if (status) json.status = status;
  if (findingId) json.findingId = findingId;
  if (platformRef) json.platformRef = platformRef;
  if (localPath) json.localPath = localPath;
  const created = await requestJson('/api/reports', { method: 'POST', json });
  const report = created?.report ?? created; // API wraps as { report: {...} }
  if (!report?.id) die(`report create returned no id: ${JSON.stringify(created).slice(0, 200)}`);
  writeSyncId(filePath, fileText, 'console_report_id', report.id);
  console.log(`posted -> Console report ${report.id} (${target.name || flags.target})`);
}

// ── subcommand: response (upsert by console_response_id; -Delete <id> to remove) ─
async function cmdResponse() {
  if (flags.delete) {
    await requestJson(`/api/responses/${flags.delete}`, { method: 'DELETE' });
    console.log(`deleted -> Console response ${flags.delete}`);
    return;
  }
  const kind = String(flags.kind || '').toLowerCase();
  if (!RESPONSE_KINDS.includes(kind)) die(`-Kind must be one of: ${RESPONSE_KINDS.join(', ')}.`);
  const { markdownBody, filePath, fileText, front } = loadBody({ file: flags.file, body: flags.body });

  // Upsert: a stamped console_response_id PATCHes in place — no duplicate row on re-run.
  const existingId = front.data.console_response_id;
  if (existingId) {
    const updated = await requestJson(`/api/responses/${existingId}`, {
      method: 'PATCH',
      json: { kind, body: markdownBody },
    });
    const response = updated?.response ?? updated;
    if (!response?.id) die(`response update returned no id: ${JSON.stringify(updated).slice(0, 200)}`);
    console.log(`updated -> Console response ${response.id}`);
    return;
  }

  if (!flags.reportid) die('-ReportId <id> is required (to append a new response).');
  const json = { kind, body: markdownBody };
  if (flags.findingid) json.findingId = flags.findingid;
  const created = await requestJson(`/api/reports/${flags.reportid}/responses`, { method: 'POST', json });
  const response = created?.response ?? created; // API wraps as { response: {...} }
  if (!response?.id) die(`response create returned no id: ${JSON.stringify(created).slice(0, 200)}`);
  writeSyncId(filePath, fileText, 'console_response_id', response.id);
  console.log(`posted -> Console response ${response.id} (report ${flags.reportid})`);
}

// ── subcommand: attach (multipart evidence upload to a finding) ────────────────
async function cmdAttach() {
  if (flags.delete) {
    await requestJson(`/api/attachments/${flags.delete}`, { method: 'DELETE' });
    console.log(`deleted -> Console attachment ${flags.delete}`);
    return;
  }
  const findingId = flags.finding || flags.findingid;
  if (!findingId) die('-Finding <console finding id> is required.');
  if (!flags.file) die('-File <path> is required (the file to upload).');
  if (!existsSync(flags.file)) die(`-File not found: ${flags.file}`);
  let data;
  try { data = readFileSync(flags.file); } catch (e) { die(`could not read -File ${flags.file}: ${e.message}`); }
  const filename = String(flags.file).split(/[\\/]/).pop();
  let kind;
  if (flags.kind) {
    kind = String(flags.kind).toLowerCase();
    if (!ATTACHMENT_KINDS.includes(kind)) die(`-Kind must be one of: ${ATTACHMENT_KINDS.join(', ')}.`);
  }
  const parts = [];
  if (kind) parts.push({ name: 'kind', value: kind });
  if (flags.responseid) parts.push({ name: 'responseId', value: flags.responseid });
  parts.push({ name: 'file', filename, contentType: guessContentType(filename), data });
  const { body, boundary } = buildMultipart(parts);
  const headers = {
    Authorization: `Bearer ${KEY}`,
    Accept: 'application/json',
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
  };
  let r;
  try { r = await request(`${CONSOLE_URL}/api/findings/${findingId}/attachments`, { method: 'POST', headers, body }); }
  catch (e) { die(`could not reach Console — ${e.message}`); }
  const text = r.body.toString('utf8');
  if (r.status === 401 || r.status === 403) die(`Console rejected the key (HTTP ${r.status}). Check MHC_AGENT_KEY.`);
  if (r.status < 200 || r.status >= 300) die(`Console upload → HTTP ${r.status}: ${text.slice(0, 300)}`);
  let att;
  try { const p = JSON.parse(text); att = (Array.isArray(p.attachments) && p.attachments[0]) || p.attachment || p; }
  catch { die(`Console upload returned non-JSON: ${text.slice(0, 200)}`); }
  console.log(`uploaded -> attachment ${att?.id || '(ok)'} (${filename}) to finding ${findingId}`);
}

// ── subcommand: share / unshare (grant or revoke a teammate's report visibility) ─
async function cmdShare() {
  if (!flags.reportid) die('-ReportId <id> is required.');
  if (!flags.user) die('-User <handle> is required.');
  const created = await requestJson(`/api/reports/${flags.reportid}/shares`, {
    method: 'POST',
    json: { handle: flags.user },
  });
  const share = created?.share ?? created;
  if (!share?.id) die(`share create returned no id: ${JSON.stringify(created).slice(0, 200)}`);
  console.log(`shared -> report ${flags.reportid} with ${share.handle || flags.user} (share ${share.id})`);
}

async function cmdUnshare() {
  if (!flags.reportid) die('-ReportId <id> is required.');
  if (!flags.user) die('-User <handle> is required.');
  // Resolve handle -> userId via the master-only user list (matches the auth
  // the DELETE route itself requires — no separate lookup endpoint exists).
  const list = await requestJson('/api/users');
  const users = Array.isArray(list?.users) ? list.users : [];
  const user =
    users.find((u) => u?.handle === flags.user) ||
    users.find((u) => String(u?.handle).toLowerCase() === String(flags.user).toLowerCase());
  if (!user?.id) die(`no user found with handle "${flags.user}".`);
  await requestJson(`/api/reports/${flags.reportid}/shares/${user.id}`, { method: 'DELETE' });
  console.log(`unshared -> report ${flags.reportid} no longer shared with ${flags.user}`);
}

async function main() {
  if (sub === 'report') await cmdReport();
  else if (sub === 'response') await cmdResponse();
  else if (sub === 'attach') await cmdAttach();
  else if (sub === 'lead') await cmdLead();
  else if (sub === 'primitive') await cmdPrimitive();
  else if (sub === 'share') await cmdShare();
  else if (sub === 'unshare') await cmdUnshare();
  else if (sub === 'list') await cmdList();
  else await cmdFinding();
  process.exit(0);
}

main().catch((e) => { console.error(`console-cli: ${e?.message || e}`); process.exit(1); });
