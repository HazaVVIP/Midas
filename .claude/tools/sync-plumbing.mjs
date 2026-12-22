#!/usr/bin/env node
// sync-plumbing.mjs — cross-platform PULL of team plumbing updates (ONE RAIL).
//
// Fetches GET /plumbing-manifest from the team skills server and, for every
// section it carries, diffs each file's sha256 against the local copy and
// downloads only the changed ones — writing atomically (temp file + rename).
// It NEVER deletes local files; server-side removals are reported but kept.
//
// Sections handled (one command pulls all of them):
//   files    (skills)   → .claude/skills/on-demand/<dest>   via GET /plumbing/<file>
//   tools               → .claude/tools/<file>              via GET /plumbing/tools/<file>   (chmod 0755)
//   commands            → .claude/commands/<file>           via GET /commands/<file>
//   config   (CLAUDE.md)→ <repo>/<dest> e.g. .claude/CLAUDE.md via GET /config/<file>
//
// Pure Node ESM. Zero external deps. Runs on macOS / Linux / Windows (Node 16+).
//
// Env:
//   MUDHAXK_SKILLS_URL    default https://mudhaxk-skills-mcp.fly.dev
//   MUDHAXK_SKILLS_TOKEN  bearer token (only needed when files must be downloaded)
//
// Usage:
//   node .claude/tools/sync-plumbing.mjs            # print diff, then download
//   node .claude/tools/sync-plumbing.mjs --dry-run  # print diff, download nothing
//   node .claude/tools/sync-plumbing.mjs --yes      # download, skip the confirm prompt
//   node .claude/tools/sync-plumbing.mjs --help

import http from 'node:http';
import https from 'node:https';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import {
  readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync, chmodSync,
} from 'node:fs';
import { join, dirname, resolve, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

// ── paths (resolved from THIS file, never cwd) ──────────────────────────────
const __dir        = dirname(fileURLToPath(import.meta.url));       // <root>/.claude/tools
const REPO_ROOT    = resolve(__dir, '..', '..');                    // <root>
const CLAUDE_DIR   = join(REPO_ROOT, '.claude');
const ONDEMAND     = join(CLAUDE_DIR, 'skills', 'on-demand');
const TOOLS_DIR    = join(CLAUDE_DIR, 'tools');
const COMMANDS_DIR = join(CLAUDE_DIR, 'commands');
const STATE_FILE   = join(ONDEMAND, '.sync-plumbing.state.json');

// ── manifest sections → where files land + how they are fetched ─────────────
//   mkey:     key of the section inside the manifest JSON
//   base:     directory the section's files live under (path-traversal boundary)
//   url(key): server download path for a given manifest key (a bare filename)
//   exec:     chmod 0755 after write (non-Windows) — client tools must run
//   destAt:   what entry.dest resolves against ('base' dir, or repo 'root')
const SECTIONS = [
  { name: 'skills',   mkey: 'files',    base: ONDEMAND,     url: (k) => `/plumbing/${k}`,       exec: false, destAt: 'base' },
  { name: 'tools',    mkey: 'tools',    base: TOOLS_DIR,    url: (k) => `/plumbing/tools/${k}`, exec: true,  destAt: 'base' },
  { name: 'commands', mkey: 'commands', base: COMMANDS_DIR, url: (k) => `/commands/${k}`,       exec: false, destAt: 'base' },
  { name: 'config',   mkey: 'config',   base: REPO_ROOT,    url: (k) => `/config/${k}`,         exec: false, destAt: 'root' },
];

const SAFE_NAME = /^[a-zA-Z0-9_\-.]+\.(?:md|mjs)$/;               // server filename guard
const entryHash = (entry) => entry.hash || entry.sha256 || '';   // skills use `hash`, tools use `sha256`

// ── env ─────────────────────────────────────────────────────────────────────
const SERVER = (process.env.MUDHAXK_SKILLS_URL || 'https://mudhaxk-skills-mcp.fly.dev').replace(/\/+$/, '');
const TOKEN  = (process.env.MUDHAXK_SKILLS_TOKEN || '').trim(); // trim: a trailing newline breaks the exact-match auth

// ── args ──────────────────────────────────────────────────────────────────────
const argv    = process.argv.slice(2);
const DRY_RUN = argv.includes('--dry-run') || argv.includes('-n');
const YES     = argv.includes('--yes') || argv.includes('-y');
if (argv.includes('--help') || argv.includes('-h')) { usage(); process.exit(0); }

function usage() {
  process.stdout.write(
`sync-plumbing — pull team plumbing updates: skills + tools + commands + CLAUDE.md (cross-platform, no deps)

  node .claude/tools/sync-plumbing.mjs [--dry-run] [--yes]

    --dry-run, -n   show the diff and download nothing
    --yes, -y       download changed files without the confirm prompt
    --help, -h      this help

  env  MUDHAXK_SKILLS_URL    (default https://mudhaxk-skills-mcp.fly.dev)
       MUDHAXK_SKILLS_TOKEN  bearer token — required only when downloading
`);
}

// ── tiny http helper (node:http/https, follows redirects) ─────────────────────
function httpRequest(urlStr, { method = 'GET', headers = {}, timeoutMs = 30000, maxRedirects = 5 } = {}) {
  return new Promise((res, rej) => {
    let url;
    try { url = new URL(urlStr); } catch { rej(new Error(`invalid URL: ${urlStr}`)); return; }
    const mod = url.protocol === 'http:' ? http : https;
    const req = mod.request(url, { method, headers }, (r) => {
      const status = r.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && r.headers.location && maxRedirects > 0) {
        r.resume();
        const next = new URL(r.headers.location, url).toString();
        httpRequest(next, { method, headers, timeoutMs, maxRedirects: maxRedirects - 1 }).then(res, rej);
        return;
      }
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => res({ status, headers: r.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', rej);
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`request timed out after ${timeoutMs}ms`)));
    req.end();
  });
}

const sha256 = (str) => 'sha256:' + createHash('sha256').update(str).digest('hex');

// ── state (last-synced version + per-section file map, for removed detection) ─
function loadState() {
  try {
    const s = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
    // migrate the old flat schema { version, files: {...} } → { sections: { skills } }
    if (s && !s.sections) return { version: s.version || null, sections: { skills: s.files || {} } };
    return { version: s.version || null, sections: s.sections || {} };
  } catch { return { version: null, sections: {} }; }
}
function saveState(version, sectionMaps) {
  const data = { version, syncedAt: new Date().toISOString(), sections: sectionMaps };
  try { atomicWrite(STATE_FILE, Buffer.from(JSON.stringify(data, null, 2))); }
  catch (e) { console.error(`  (warning: could not write sync state: ${e.message})`); }
}
function buildSectionMaps(manifest) {
  const out = {};
  for (const s of SECTIONS) {
    const m = {};
    for (const [key, entry] of Object.entries(manifest[s.mkey] || {})) m[key] = entry.dest || key;
    out[s.name] = m;
  }
  return out;
}

// ── atomic write: temp file in same dir, then rename ─────────────────────────
function atomicWrite(destPath, buf) {
  mkdirSync(dirname(destPath), { recursive: true });
  const tmp = `${destPath}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    writeFileSync(tmp, buf);
    renameSync(tmp, destPath);
  } catch (e) {
    try { if (existsSync(tmp)) unlinkSync(tmp); } catch { /* ignore */ }
    throw e;
  }
}

// keep a server-provided dest inside its section's base dir (path-traversal guard)
function safeLocalPath(baseDir, rel) {
  const full = resolve(baseDir, rel);
  if (full !== baseDir && !full.startsWith(baseDir + sep)) return null;
  return full;
}

async function main() {
  // 1. manifest -------------------------------------------------------------
  let manifest;
  try {
    const r = await httpRequest(`${SERVER}/plumbing-manifest`);
    if (r.status !== 200) {
      console.error(`Error: server returned HTTP ${r.status} for ${SERVER}/plumbing-manifest`);
      if (r.body?.length) console.error(`  ${r.body.toString('utf8').slice(0, 300)}`);
      process.exit(1);
    }
    manifest = JSON.parse(r.body.toString('utf8'));
  } catch (e) {
    console.error(`Error: could not reach ${SERVER}/plumbing-manifest — ${e.message}`);
    console.error('  Check MUDHAXK_SKILLS_URL and your network connection.');
    process.exit(1);
  }

  const state = loadState();
  const oldVersion = state.version || '(no prior sync)';
  const newVersion = manifest.version || '(unversioned)';

  console.log(`Server:   ${SERVER}`);
  console.log(`Plumbing: ${oldVersion} → ${newVersion}`);
  console.log('');

  // 2. diff (per section) ---------------------------------------------------
  const groups  = [];    // { section, added:[], updated:[] }
  const changed = [];    // flat list of all items to download
  const skipped = [];
  let unchanged = 0;

  for (const section of SECTIONS) {
    const entries = manifest[section.mkey] || {};
    const added = [], updated = [];
    for (const [key, entry] of Object.entries(entries)) {
      const rel = entry.dest || key;
      const localPath = safeLocalPath(section.base, rel);
      if (!localPath) { skipped.push({ key, rel, reason: 'unsafe dest path' }); continue; }
      const item = { section, key, rel, entry, localPath, hash: entryHash(entry) };
      if (!existsSync(localPath)) { item.kind = 'added'; added.push(item); changed.push(item); continue; }
      const localHash = sha256(readFileSync(localPath, 'utf8'));
      if (localHash !== item.hash) { item.kind = 'updated'; updated.push(item); changed.push(item); }
      else unchanged++;
    }
    groups.push({ section, added, updated });
  }

  // server-side removals: in last-synced map but no longer in current manifest
  const removed = [];
  for (const section of SECTIONS) {
    const prevMap = state.sections?.[section.name] || {};
    const curr    = manifest[section.mkey] || {};
    for (const [key, rel] of Object.entries(prevMap)) {
      if (!curr[key]) {
        const lp = safeLocalPath(section.base, rel);
        removed.push({ section, key, rel, present: lp ? existsSync(lp) : false });
      }
    }
  }

  // 3. print diff -----------------------------------------------------------
  if (changed.length === 0) {
    console.log('Everything is up to date. Nothing to download.');
  } else {
    for (const g of groups) {
      if (g.added.length === 0 && g.updated.length === 0) continue;
      console.log(`${g.section.name}:`);
      for (const f of g.added)   console.log(`  ✓ added    ${f.rel}`);
      for (const f of g.updated) console.log(`  ✓ updated  ${f.rel}`);
    }
  }
  for (const f of removed) {
    console.log(`  - removed on server (kept local): [${f.section.name}] ${f.rel}${f.present ? '' : ' (not present locally)'}`);
  }
  for (const s of skipped) console.log(`  ! skipped ${s.key}: ${s.reason}`);
  console.log('');
  const addedN   = groups.reduce((n, g) => n + g.added.length, 0);
  const updatedN = groups.reduce((n, g) => n + g.updated.length, 0);
  console.log(`Diff: ${addedN} added, ${updatedN} updated, ${unchanged} unchanged, ${removed.length} removed-on-server.`);

  // 4. dry-run stops here (no writes, no state update) ----------------------
  if (DRY_RUN) {
    console.log('\n[dry-run] No files written.');
    process.exit(0);
  }

  // 5. nothing to do → refresh state, done ----------------------------------
  if (changed.length === 0) {
    saveState(newVersion, buildSectionMaps(manifest));
    process.exit(0);
  }

  // 6. token gate (only now that we know we must download) ------------------
  if (!TOKEN) {
    console.error(`\nError: ${changed.length} file(s) need downloading but MUDHAXK_SKILLS_TOKEN is not set.`);
    console.error('  export MUDHAXK_SKILLS_TOKEN=<your team token>   # then re-run');
    process.exit(1);
  }

  // 7. confirm (TTY only; --yes or non-interactive auto-proceeds) -----------
  const autoYes = YES || !process.stdin.isTTY;
  if (!autoYes) {
    const ans = await confirm(`Download ${changed.length} file(s)? [Y/n] `);
    if (ans === 'n' || ans === 'no') { console.log('Aborted. No files downloaded.'); process.exit(0); }
  }

  // 8. download changed files -----------------------------------------------
  console.log('');
  let ok = 0;
  const failed = [];
  for (const f of changed) {
    if (!SAFE_NAME.test(f.key)) { failed.push({ f, why: 'unsafe server filename' }); continue; }
    try {
      const r = await httpRequest(`${SERVER}${f.section.url(f.key)}`, { headers: { Authorization: `Bearer ${TOKEN}` } });
      if (r.status === 401 || r.status === 403) {
        // The manifest is public and already loaded, so the server is up — this
        // is a token that isn't in AUTH_TOKENS. Fail fast + self-diagnose rather
        // than hammer every file and let it read like a server outage.
        console.error(`\n✗ HTTP ${r.status}: the server rejected your token — this is a TOKEN MISMATCH, not a server outage.`);
        console.error(`  MUDHAXK_SKILLS_TOKEN (${TOKEN.slice(0, 6)}…) is not in the server's AUTH_TOKENS.`);
        console.error(`  Fix: re-run your one-time bootstrap with your CURRENT team token, or set the correct`);
        console.error(`       MUDHAXK_SKILLS_TOKEN (your personal mst_… token — ask the admin) and re-run.`);
        console.error(`  (The same token must be the one your mudhaxk_skills MCP bridge uses — keep them identical.)`);
        process.exit(1);
      }
      if (r.status !== 200) { failed.push({ f, why: `HTTP ${r.status}` }); continue; }
      // integrity: downloaded content must match the manifest hash we showed
      if (sha256(r.body.toString('utf8')) !== f.hash) {
        failed.push({ f, why: 'sha256 mismatch vs manifest (stale/corrupt) — kept local' });
        continue;
      }
      atomicWrite(f.localPath, r.body);
      if (f.section.exec && process.platform !== 'win32') {
        try { chmodSync(f.localPath, 0o755); }
        catch (e) { console.error(`  (warning: chmod failed for ${f.rel}: ${e.message})`); }
      }
      console.log(`  ✓ ${f.kind === 'added' ? 'added   ' : 'updated '} [${f.section.name}] ${f.rel}`);
      ok++;
    } catch (e) {
      failed.push({ f, why: e.message });
    }
  }

  // 9. summary + state ------------------------------------------------------
  console.log('');
  if (failed.length) {
    for (const x of failed) console.error(`  ✗ [${x.f.section.name}] ${x.f.rel}: ${x.why}`);
    console.error(`\nSummary: ${ok} written, ${failed.length} failed. Now on ${newVersion} (partial).`);
    // still record what we DID successfully align to on next run's baseline
    saveState(newVersion, buildSectionMaps(manifest));
    process.exit(1);
  }
  saveState(newVersion, buildSectionMaps(manifest));
  console.log(`Summary: ${ok} written, ${unchanged} already current. Now on ${newVersion}.`);
  process.exit(0);
}

function confirm(question) {
  return new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (ans) => { rl.close(); res(String(ans).trim().toLowerCase()); });
  });
}

main().catch((e) => { console.error(`sync-plumbing: ${e?.message || e}`); process.exit(1); });
