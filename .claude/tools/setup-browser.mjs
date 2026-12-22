#!/usr/bin/env node
// setup-browser.mjs — one-time browser provisioning for a Mudhaxk member env.
//
// Installs Playwright's chromium + webkit engines and registers the portable
// @playwright/mcp browser MCP servers in the local .mcp.json (preserving any
// existing servers like caido / mudhaxk_skills). Cross-platform, idempotent,
// pure Node — no OS-specific paths.
//
//   node .claude/tools/setup-browser.mjs
//
// Run from the env root (where .mcp.json lives). After it finishes, restart
// Claude Code so the new MCP servers load.

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const MCP_PATH = join(ROOT, '.mcp.json');
const isWin = process.platform === 'win32';
const npx = isWin ? 'npx.cmd' : 'npx';

function run(cmd, args, label) {
  process.stdout.write(`\n> ${label}\n  ${cmd} ${args.join(' ')}\n`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin });
  if (r.status !== 0) {
    console.error(`\nsetup-browser: '${label}' failed (exit ${r.status ?? r.signal}). Is Node/npm on PATH?`);
    process.exit(1);
  }
}

// 1. install the browser engines the MCP drives
run(npx, ['playwright', 'install', 'chromium', 'webkit'], 'Installing Playwright engines (chromium, webkit)');

// 2. portable browser MCP servers (no Caido proxy by default — add it yourself if you run Caido on :8080)
const SERVERS = {
  'playwright-chromium': {
    command: npx,
    args: ['-y', '@playwright/mcp@latest', '--browser', 'chromium', '--headless', '--isolated'],
  },
  'playwright-chromium-b': {
    command: npx,
    args: ['-y', '@playwright/mcp@latest', '--browser', 'chromium', '--headless', '--isolated'],
  },
  'playwright-webkit': {
    command: npx,
    args: ['-y', '@playwright/mcp@latest', '--browser', 'webkit', '--headless', '--ignore-https-errors', '--isolated'],
  },
};

// 3. merge into .mcp.json (create if missing; preserve existing servers; never clobber a customized entry)
let cfg = { mcpServers: {} };
if (existsSync(MCP_PATH)) {
  try { cfg = JSON.parse(readFileSync(MCP_PATH, 'utf8')); }
  catch (e) { console.error(`setup-browser: ${MCP_PATH} is not valid JSON (${e.message}). Fix or move it, then re-run.`); process.exit(1); }
}
if (!cfg.mcpServers || typeof cfg.mcpServers !== 'object') cfg.mcpServers = {};

const added = [], kept = [];
for (const [name, def] of Object.entries(SERVERS)) {
  if (cfg.mcpServers[name]) { kept.push(name); continue; }
  cfg.mcpServers[name] = def; added.push(name);
}
const tmp = MCP_PATH + '.tmp';
writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n');
renameSync(tmp, MCP_PATH);

console.log(`\n✓ browser setup complete`);
console.log(`  engines:   chromium + webkit installed`);
console.log(`  .mcp.json: added [${added.join(', ') || 'none'}]${kept.length ? `, kept existing [${kept.join(', ')}]` : ''}`);
console.log(`  → restart Claude Code so the new MCP servers load, then approve them once.`);
console.log(`  (Running Caido on :8080? add "--proxy-server","http://127.0.0.1:8080" to playwright-webkit's args to capture its traffic.)`);
