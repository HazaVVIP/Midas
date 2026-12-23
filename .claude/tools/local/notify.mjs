#!/usr/bin/env node

const args = process.argv.slice(2);
const values = new Map();

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write('Usage: node .claude/tools/local/notify.mjs -Type <event> [-Target <name>] [-Message <text>] [other key/value fields]\n');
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

process.stdout.write(`[${label}]${target ? ` target=${target}` : ''}${message ? ` ${message}` : ''}${details.length ? ` (${details.join('; ')})` : ''}\n`);
