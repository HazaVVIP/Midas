#!/usr/bin/env node
// notify.mjs — local notification adapter (no external service required).
//
// Sinks:
//   1. stdout (always)
//   2. .claude/logs/notify.log (always; best-effort)
//   3. input-required note: for -Type input, writes
//      targets/<target>/notes/input-required-<timestamp>.md
//   4. optional webhook: only if NOTIFY_WEBHOOK_URL is set (POST JSON, best-effort)
//
// Usage:
//   node .claude/tools/local/notify.mjs -Type <event> [-Target <name>] [-Message <text>] [other key/value fields]

import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.MIDAS_ROOT ? resolve(process.env.MIDAS_ROOT) : resolve(SCRIPT_DIR, '../../..');

const args = process.argv.slice(2);
const values = new Map();

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(
    'Usage: node .claude/tools/local/notify.mjs -Type <event> [-Target <name>] [-Message <text>] [other key/value fields]\n' +
    '  -Type input writes targets/<target>/notes/input-required-<timestamp>.md\n' +
    '  Optional webhook: set NOTIFY_WEBHOOK_URL in .claude/local/env.sh\n'
  );
  process.exit(0);
}

for (let i = 0; i < args.length; i += 1) {
  const key = args[i].toLowerCase();
  if (!key.startsWith('-')) {
    process.stderr.write(`notify: unexpected argument ${args[i]}\n`);
    process.exit(2);
  }
  const value = args[i + 1];
  if (value === undefined || value.startsWith('-')) {
    process.stderr.write(`notify: missing value for ${args[i]}\n`);
    process.exit(2);
  }
  values.set(key.replace(/^-+/, ''), value);
  i += 1;
}

const fields = [...values.entries()];
if (fields.length === 0) {
  process.stderr.write('notify: provide an event or message\n');
  process.exit(2);
}

const label = values.get('type') || values.get('event') || 'notification';
const target = values.get('target');
const message = values.get('message');
const details = fields
  .filter(([key]) => !['type', 'event', 'target', 'message'].includes(key))
  .map(([key, value]) => `${key}=${value}`);

const line = `[${label}]${target ? ` target=${target}` : ''}${message ? ` ${message}` : ''}${details.length ? ` (${details.join('; ')})` : ''}\n`;

// 1. stdout
process.stdout.write(line);

// 2. local log
try {
  const logDir = join(ROOT, '.claude', 'logs');
  mkdirSync(logDir, { recursive: true });
  appendFileSync(join(logDir, 'notify.log'), `${new Date().toISOString()} ${line}`, 'utf8');
} catch { /* logging is best-effort */ }

// 3. input-required note
if (label === 'input') {
  try {
    const safeTarget = (target || 'unknown').replace(/[^A-Za-z0-9._-]/g, '_');
    const notesDir = join(ROOT, 'targets', safeTarget, 'notes');
    mkdirSync(notesDir, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const notePath = join(notesDir, `input-required-${ts}.md`);
    const body = [
      '# Input Required',
      '',
      `- type: input`,
      `- target: ${target || 'unknown'}`,
      `- recorded_at: ${new Date().toISOString()}`,
      ...fields.filter(([key]) => !['type', 'target'].includes(key)).map(([key, value]) => `- ${key}: ${value}`),
      '',
      'Operator: reply in-session, then the session continues.',
      '',
    ].join('\n');
    writeFileSync(notePath, body, 'utf8');
    process.stdout.write(`INPUT_REQUIRED_FILE ${notePath}\n`);
  } catch (e) {
    process.stderr.write(`notify: failed to write input-required note: ${e?.message || e}\n`);
  }
}

// 4. optional webhook (never required, never fatal)
const webhook = process.env.NOTIFY_WEBHOOK_URL;
if (webhook) {
  try {
    const payload = JSON.stringify({
      type: label,
      target: target || null,
      message: message || null,
      fields: Object.fromEntries(fields),
      timestamp: new Date().toISOString(),
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      signal: controller.signal,
    }).catch(() => {});
    clearTimeout(timer);
  } catch { /* webhook is best-effort */ }
}
