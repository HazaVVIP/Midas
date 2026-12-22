#!/usr/bin/env node
// bootstrap.mjs — one-time setup for a Mudhaxk team member.
//
// Run this ONCE from your hacking repo root. It pulls the two client tools and
// the /sync-plumbing command off the team skills server so that, from then on,
// a single `/sync-plumbing` keeps skills + tools + commands + CLAUDE.md current.
//
//   sync-plumbing.mjs  → ./.claude/tools/sync-plumbing.mjs   (chmod +x)  [GET /plumbing/tools/]
//   console-cli.mjs    → ./.claude/tools/console-cli.mjs     (chmod +x)  [GET /plumbing/tools/]
//   sync-plumbing.md   → ./.claude/commands/sync-plumbing.md (command)   [GET /commands/]
//
// All fetches are bearer-authed.
//
// Pure Node ESM. Zero external deps. Runs on macOS / Linux / Windows (Node 16+).
//
// Env:
//   MUDHAXK_SKILLS_TOKEN  team bearer token                       [required]
//   MUDHAXK_SKILLS_URL    default https://mudhaxk-skills-mcp.fly.dev
//
// Usage:
//   MUDHAXK_SKILLS_TOKEN=<token> node bootstrap.mjs
//   node bootstrap.mjs --help

import http from 'node:http';
import https from 'node:https';
import { writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { URL } from 'node:url';

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) { usage(); process.exit(0); }

function usage() {
  process.stdout.write(
`bootstrap — one-time Mudhaxk team-member setup (cross-platform, no deps)

  MUDHAXK_SKILLS_TOKEN=<token> node bootstrap.mjs

  Pulls sync-plumbing.mjs + console-cli.mjs into ./.claude/tools/ and the
  /sync-plumbing command into ./.claude/commands/, then you run /sync-plumbing.

  env  MUDHAXK_SKILLS_TOKEN  team bearer token                       [required]
       MUDHAXK_SKILLS_URL    default https://mudhaxk-skills-mcp.fly.dev
`);
}

const SERVER = (process.env.MUDHAXK_SKILLS_URL || 'https://mudhaxk-skills-mcp.fly.dev').replace(/\/+$/, '');
const TOKEN  = process.env.MUDHAXK_SKILLS_TOKEN || '';
const CWD    = process.cwd();

// files to fetch (bearer auth). Tools come from /plumbing/tools/; the
// /sync-plumbing command travels the commands rail and comes from /commands/.
const DOWNLOADS = [
  { path: '/plumbing/tools/sync-plumbing.mjs', dest: '.claude/tools/sync-plumbing.mjs',    exec: true  },
  { path: '/plumbing/tools/console-cli.mjs',   dest: '.claude/tools/console-cli.mjs',      exec: true  },
  { path: '/commands/sync-plumbing.md',        dest: '.claude/commands/sync-plumbing.md',  exec: false },
];

function die(msg) { console.error(`Error: ${msg}`); process.exit(1); }

if (!TOKEN) {
  die('MUDHAXK_SKILLS_TOKEN is not set (team bearer token).\n' +
      '  MUDHAXK_SKILLS_TOKEN=<token> node bootstrap.mjs');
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

async function main() {
  console.log(`Server: ${SERVER}`);
  console.log('');

  const failed = [];
  let ok = 0;
  for (const f of DOWNLOADS) {
    const localPath = resolve(CWD, f.dest);
    try {
      const r = await httpRequest(`${SERVER}${f.path}`, {
        headers: { Authorization: `Bearer ${TOKEN}` },
      });
      if (r.status === 401 || r.status === 403) { failed.push({ f, why: `HTTP ${r.status} (bad or missing token)` }); continue; }
      if (r.status === 404) { failed.push({ f, why: `HTTP 404 (${f.path} — is the server deployed with this file?)` }); continue; }
      if (r.status !== 200) { failed.push({ f, why: `HTTP ${r.status}` }); continue; }
      if (!r.body || r.body.length === 0) { failed.push({ f, why: 'empty response body' }); continue; }
      atomicWrite(localPath, r.body);
      if (f.exec && process.platform !== 'win32') {
        try { chmodSync(localPath, 0o755); }
        catch (e) { console.error(`  (warning: chmod failed for ${f.dest}: ${e.message})`); }
      }
      console.log(`  ✓ ${f.dest}`);
      ok++;
    } catch (e) {
      failed.push({ f, why: e.message });
    }
  }

  console.log('');
  if (failed.length) {
    for (const x of failed) console.error(`  ✗ ${x.f.dest}: ${x.why}`);
    console.error(`\nbootstrap: ${ok} written, ${failed.length} failed.`);
    process.exit(1);
  }

  console.log('bootstrapped — set MHC_AGENT_KEY, then run /sync-plumbing.');
  process.exit(0);
}

main().catch((e) => { console.error(`bootstrap: ${e?.message || e}`); process.exit(1); });
