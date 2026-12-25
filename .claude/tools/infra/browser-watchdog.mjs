#!/usr/bin/env node
// browser-watchdog.mjs — reap leaked/orphaned headless browser trees on the local host.
// Zero dependencies. Node ESM. Safe by construction: only ever targets trees that are
// either leaking (over the RSS ceiling) or whose owning MCP launcher has died.
// Optional: not required by the core framework; run manually or from your own scheduler.
//
// BROWSER-AGNOSTIC: covers chromium, chrome (google-chrome), webkit AND firefox equally —
// not just chromium. The env runs playwright-chromium / playwright-chromium-b (chromium),
// playwright-webkit (webkit), plus chrome-devtools-mcp (google-chrome) and firefox.
//
// A browser PROCESS = a process whose args OR comm match any BROWSER_MARKER, EXCLUDING:
//   - helper/child procs: args contain --type= (renderer/gpu/utility/zygote) OR crashpad
//   - the node MCP launcher itself (@playwright/mcp | playwright-mcp | chrome-devtools-mcp) —
//     its argv carries "chromium"/"webkit"/"google-chrome" but it is NOT a browser.
//
// A browser INSTANCE = a browser process whose PARENT is NOT itself a browser process,
//   i.e. the ROOT of a browser process tree. (This replaces the old --user-data-dir gate,
//   which webkit/firefox don't satisfy the same way.) Tree = root + all ppid-descendants;
//   tree RSS is summed over the whole tree (KB -> MB), tree %CPU is summed likewise.
//
// Reap rule A (leak):   instance tree RSS > CEIL_MB (env CEIL_MB, default 2500) -> kill tree.
// Reap rule B (orphan): the instance's nearest MCP-launcher ancestor is dead/missing
//                       (no live ancestor whose args match an MCP_MARKER) -> kill tree.
//
// CPU is REPORTED (aggregate tree %CPU on every log/summary line) but NEVER a kill trigger
// on its own — a loading page legitimately spikes CPU, so RAM-ceiling + orphan stay the
// only reap rules (too many false positives otherwise).
//
// Kill = SIGTERM the whole tree, wait ~3s, SIGKILL survivors.
//
// Flags:
//   --dry-run   report what WOULD be reaped, kill nothing.
//   (default)   reap.
//
// Env:
//   CEIL_MB     per-instance tree RSS ceiling in MB (default 2500).

import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DRY_RUN = process.argv.includes('--dry-run');

const CEIL_MB = (() => {
  const v = parseInt(process.env.CEIL_MB ?? '', 10);
  return Number.isFinite(v) && v > 0 ? v : 2500;
})();

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.MIDAS_ROOT ? resolve(process.env.MIDAS_ROOT) : resolve(SCRIPT_DIR, '../../..');
const LOG_DIR = process.env.MIDAS_LOG_DIR ? resolve(process.env.MIDAS_LOG_DIR) : join(ROOT, '.claude', 'logs');
const LOG_FILE = join(LOG_DIR, 'browser-watchdog.log');
const NOTIFY = join(ROOT, '.claude', 'tools', 'local', 'notify.mjs');
const ENV_SH = existsSync(join(ROOT, '.claude', 'local', 'env.sh'))
  ? join(ROOT, '.claude', 'local', 'env.sh')
  : join(ROOT, '.claude', 'env.sh');

// Any browser engine, main or helper. Lowercased; matched case-insensitively against
// args AND comm. `webkit` already covers WebKitWebProcess/WebKitNetworkProcess; the
// explicit entries are kept for readability and to catch bare-argv0 spawns.
const BROWSER_MARKERS = [
  'chromium',
  'chrome-for-testing',
  'chrome-headless-shell',
  'google-chrome',
  'webkit',
  'webkitwebprocess',
  'minibrowser',
  'firefox',
];

// Node MCP launchers that own a browser tree. Used for BOTH: (1) excluding the launcher
// itself from browser detection (its argv contains "chromium"/"webkit"/"google-chrome"),
// and (2) orphan detection (a live launcher ancestor means the instance is still owned).
const MCP_MARKERS = ['@playwright/mcp', 'playwright-mcp', 'chrome-devtools-mcp'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isoNow = () => new Date().toISOString();

function hasAny(haystackLower, markers) {
  return markers.some((m) => haystackLower.includes(m));
}

// A process is a browser process iff it matches a browser marker (in args or comm) and is
// not a helper/child (--type=/crashpad) and is not an MCP launcher (which carries browser
// words in argv but is really the node server that spawned the browser).
function isBrowserProc(p) {
  const args = p.args.toLowerCase();
  const comm = (p.comm || '').toLowerCase();
  if (args.includes('--type=')) return false; // renderer/gpu/utility/zygote child
  if (args.includes('crashpad') || comm.includes('crashpad')) return false; // crash handler
  if (hasAny(args, MCP_MARKERS) || hasAny(comm, MCP_MARKERS)) return false; // MCP launcher, not a browser
  return hasAny(args, BROWSER_MARKERS) || hasAny(comm, BROWSER_MARKERS);
}

// Human-friendly browser engine label for the log/summary line.
function browserKind(p) {
  const s = (p.args + ' ' + (p.comm || '')).toLowerCase();
  if (s.includes('webkit') || s.includes('minibrowser')) return 'webkit';
  if (s.includes('firefox')) return 'firefox';
  if (s.includes('chrome-headless-shell')) return 'chrome-headless-shell';
  if (s.includes('chrome-for-testing')) return 'chrome-for-testing';
  if (s.includes('google-chrome')) return 'chrome';
  if (s.includes('chromium')) return 'chromium';
  return 'browser';
}

// Optional profile dir, purely metadata for the log line (chromium/chrome have one; webkit/
// firefox usually don't).
function extractUserDataDir(args) {
  const m = args.match(/--user-data-dir=(?:"([^"]*)"|(\S+))/);
  if (!m) return null;
  return m[1] != null ? m[1] : m[2];
}

// Enumerate processes via ps. RSS is KB on Linux, pcpu is a float percent.
// Columns: pid ppid rss pcpu comm args   (args LAST = free-form remainder).
function readProcs() {
  let out;
  try {
    out = execFileSync('ps', ['-eo', 'pid=,ppid=,rss=,pcpu=,comm=,args='], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (e) {
    process.stderr.write(`browser-watchdog: ps failed: ${e && e.message}\n`);
    return null;
  }
  const byPid = new Map();
  const children = new Map(); // ppid -> [pid]
  for (const line of out.split('\n')) {
    // pid, ppid, rss right-justified ints; pcpu a float; comm a single token; args free-form.
    const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+([\d.]+)\s+(\S+)\s+(.*)$/);
    if (!m) continue;
    const pid = Number(m[1]);
    const ppid = Number(m[2]);
    const rss = Number(m[3]); // KB
    const cpu = Number(m[4]); // percent (float)
    const comm = m[5];
    const args = m[6];
    byPid.set(pid, { pid, ppid, rss, cpu, comm, args });
    if (!children.has(ppid)) children.set(ppid, []);
    children.get(ppid).push(pid);
  }
  return { byPid, children };
}

// Collect a process and all its descendants (cycle-safe).
function collectTree(rootPid, children) {
  const tree = [];
  const seen = new Set();
  const stack = [rootPid];
  while (stack.length) {
    const pid = stack.pop();
    if (seen.has(pid)) continue;
    seen.add(pid);
    tree.push(pid);
    const kids = children.get(pid);
    if (kids) for (const k of kids) if (!seen.has(k)) stack.push(k);
  }
  return tree;
}

// Walk up the ppid chain; true if a live MCP-launcher ancestor exists (owning MCP alive).
// If the launcher died, the browser is reparented (to init/subreaper) and no MCP marker is
// found walking up -> orphan.
function hasLiveMcpAncestor(inst, byPid) {
  const seen = new Set([inst.pid]);
  let cur = byPid.get(inst.ppid);
  while (cur && cur.pid > 1 && !seen.has(cur.pid)) {
    seen.add(cur.pid);
    const a = cur.args.toLowerCase();
    const c = (cur.comm || '').toLowerCase();
    if (hasAny(a, MCP_MARKERS) || hasAny(c, MCP_MARKERS)) return true;
    cur = byPid.get(cur.ppid);
  }
  return false;
}

function killTree(pids, signal) {
  for (const pid of pids) {
    try { process.kill(pid, signal); } catch { /* already gone */ }
  }
}

function sigkillSurvivors(pids) {
  for (const pid of pids) {
    let alive = true;
    try { process.kill(pid, 0); } catch { alive = false; }
    if (alive) { try { process.kill(pid, 'SIGKILL'); } catch { /* raced away */ } }
  }
}

function logReap(entry) {
  try {
    mkdirSync(LOG_DIR, { recursive: true });
    appendFileSync(LOG_FILE, entry + '\n');
  } catch (e) {
    process.stderr.write(`browser-watchdog: log write failed: ${e && e.message}\n`);
  }
}

function notifyReap(n, reasons) {
  try {
    if (!existsSync(NOTIFY)) return; // guard: missing adapter -> skip, never fail
    const msg = `watchdog reaped ${n} browser instance(s): ${reasons}`;
    const q = (s) => JSON.stringify(String(s)); // shell-safe double-quoted for our controlled strings
    const sourceEnv = existsSync(ENV_SH) ? `[ -f ${q(ENV_SH)} ] && . ${q(ENV_SH)}; ` : '';
    const cmd = `${sourceEnv}exec ${q(process.execPath)} ${q(NOTIFY)} -Type notification -Target infra -Message ${q(msg)}`;
    spawnSync('bash', ['-c', cmd], { stdio: 'ignore', timeout: 15000 });
  } catch { /* never fail on notification */ }
}

// ---------------------------------------------------------------------------
const procs = readProcs();
if (!procs) process.exit(0);
const { byPid, children } = procs;

// Classify every pid as browser-or-not once, then keep the roots of browser trees.
const isBrowser = new Map();
for (const p of byPid.values()) isBrowser.set(p.pid, isBrowserProc(p));

const instances = [];
for (const p of byPid.values()) {
  if (!isBrowser.get(p.pid)) continue;               // not a browser process
  const parent = byPid.get(p.ppid);                  // instance = root of a browser tree:
  if (parent && isBrowser.get(parent.pid)) continue; //   parent must NOT be a browser process
  instances.push({ pid: p.pid, ppid: p.ppid, args: p.args, comm: p.comm, kind: browserKind(p), udd: extractUserDataDir(p.args) });
}

if (instances.length === 0) {
  process.stdout.write(`browser-watchdog${DRY_RUN ? ' [dry-run]' : ''} ${isoNow()}: no browser instances running.\n`);
  process.exit(0);
}

// Evaluate each instance: sum tree RSS + tree %CPU, decide leak/orphan.
const summaries = [];
for (const inst of instances) {
  const tree = collectTree(inst.pid, children);
  let rssKB = 0;
  let cpu = 0;
  for (const pid of tree) { const p = byPid.get(pid); if (p) { rssKB += p.rss; cpu += p.cpu; } }
  const rssMB = Math.round(rssKB / 1024);
  const cpuPct = Math.round(cpu * 10) / 10;
  const orphan = !hasLiveMcpAncestor(inst, byPid);
  const overCeil = rssMB > CEIL_MB;
  const reasons = [];
  if (overCeil) reasons.push(`leak(${rssMB}MB>${CEIL_MB}MB)`);
  if (orphan) reasons.push('orphan(mcp-dead)');
  // NB: cpuPct is reported only — never a reap reason (loading pages spike CPU legitimately).
  summaries.push({ inst, tree, rssMB, cpuPct, orphan, overCeil, reason: reasons.join('+'), reap: reasons.length > 0 });
}

const reaps = summaries.filter((s) => s.reap);

// Perform reaps (default mode only).
if (reaps.length && !DRY_RUN) {
  for (const s of reaps) killTree(s.tree, 'SIGTERM');
  await sleep(3000);
  for (const s of reaps) {
    sigkillSurvivors(s.tree);
    logReap(`${isoNow()} REAP pid=${s.inst.pid} kind=${s.inst.kind} reason="${s.reason}" rssMB=${s.rssMB} cpu=${s.cpuPct}% tree=${s.tree.length} profile="${s.inst.udd || 'n/a'}"`);
  }
  notifyReap(reaps.length, reaps.map((s) => `${s.inst.kind} pid ${s.inst.pid} ${s.reason} (${s.rssMB}MB, cpu ${s.cpuPct}%)`).join('; '));
}

// Report.
for (const s of summaries) {
  const tag = s.reap ? (DRY_RUN ? 'WOULD-REAP' : 'REAPED') : 'keep';
  const why = s.reason ? ` reason=${s.reason}` : '';
  process.stdout.write(
    `  [${tag}] pid=${s.inst.pid} kind=${s.inst.kind} rss=${s.rssMB}MB cpu=${s.cpuPct}% tree=${s.tree.length}p orphan=${s.orphan ? 'yes' : 'no'}${why} profile=${s.inst.udd || 'n/a'}\n`
  );
}
process.stdout.write(
  `browser-watchdog${DRY_RUN ? ' [dry-run]' : ''} ${isoNow()}: ` +
  `${instances.length} instance(s) seen, ${reaps.length} ${DRY_RUN ? 'would be ' : ''}reaped (ceil=${CEIL_MB}MB; cpu reported, not a kill trigger).\n`
);
process.exit(0);
