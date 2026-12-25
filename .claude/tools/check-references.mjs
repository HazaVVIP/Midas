#!/usr/bin/env node
// check-references.mjs — validate internal paths, skill references, and skill frontmatter.
//
// Usage: node .claude/tools/check-references.mjs [--verbose]
// Exit 0 if clean, 1 if problems found.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.MIDAS_ROOT ? resolve(process.env.MIDAS_ROOT) : resolve(SCRIPT_DIR, '../..');
const VERBOSE = process.argv.includes('--verbose');

const TEXT_EXT = new Set(['.md', '.mjs', '.js', '.sh', '.json', '.txt']);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'targets', '_tmp', 'state', 'logs']);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (SKIP_DIRS.has(entry)) continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (TEXT_EXT.has(entry.slice(entry.lastIndexOf('.')))) out.push(full);
  }
  return out;
}

// Paths that are runtime-only or user-supplied by design; missing in a fresh clone is fine.
const RUNTIME_ALLOW = [
  /^\.claude\/(state|logs|local|techniques)\//,
  /^\.claude\/cache\//,
  /^\.claude\/projects(\/|$)/, // Claude Code session logs (~/.claude/projects)
  /^\.claude\/env\.sh$/,
  /^\.claude\/playwright-caido\.json$/,
  /^\.claude\/settings\.local\.json$/,
  /^\.claude\/references\/test-accounts\.md$/,
  /^targets\//,
  /^_tmp\//,
  /^sessions\//,
];
const isRuntimeAllowed = (p) => RUNTIME_ALLOW.some((re) => re.test(p));

const problems = [];
const files = walk(join(ROOT, '.claude'));
for (const abs of files) {
  const rel = relative(ROOT, abs).replaceAll('\\', '/');
  const text = readFileSync(abs, 'utf8');
  const lines = text.split('\n');

  // 1. .claude/... path references
  lines.forEach((line, i) => {
    const re = /\.claude\/[A-Za-z0-9_.*/-]+/g;
    let m;
    while ((m = re.exec(line)) !== null) {
      let token = m[0].replace(/[.,);:`'"]+$/, '');
      if (token.includes('*') || token.includes('<') || token.includes('$')) continue;
      if (isRuntimeAllowed(token)) continue;
      const full = join(ROOT, token);
      if (!existsSync(full)) {
        problems.push(`${rel}:${i + 1}: missing path ${token}`);
      }
    }
  });

  // 2. skill frontmatter
  if (/^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(rel)) {
    const dirName = rel.split('/')[2];
    if (lines[0].trim() !== '---') {
      problems.push(`${rel}:1: missing YAML frontmatter opening '---'`);
    } else {
      const end = lines.findIndex((l, idx) => idx > 0 && l.trim() === '---');
      if (end === -1) problems.push(`${rel}:1: unterminated frontmatter`);
      else {
        const fm = lines.slice(1, end);
        const nameLine = fm.find((l) => l.startsWith('name:'));
        if (!nameLine) problems.push(`${rel}: missing frontmatter 'name:'`);
        else {
          const name = nameLine.slice(5).trim();
          if (name !== dirName) problems.push(`${rel}: frontmatter name '${name}' != directory '${dirName}'`);
        }
        if (!fm.some((l) => l.startsWith('description:'))) {
          problems.push(`${rel}: missing frontmatter 'description:'`);
        }
      }
    }
  }
}

// 3. Every skill directory has SKILL.md
const skillsDir = join(ROOT, '.claude', 'skills');
if (existsSync(skillsDir)) {
  for (const entry of readdirSync(skillsDir)) {
    const full = join(skillsDir, entry);
    if (!statSync(full).isDirectory()) {
      problems.push(`.claude/skills/${entry}: stray file (skills must be directories with SKILL.md)`);
      continue;
    }
    if (!existsSync(join(full, 'SKILL.md'))) {
      problems.push(`.claude/skills/${entry}: missing SKILL.md`);
    }
  }
}

if (problems.length === 0) {
  console.log(`check-references: OK (${files.length} files scanned)`);
  process.exit(0);
}

const unique = [...new Set(problems)];
if (VERBOSE) {
  for (const p of unique) console.log(p);
} else {
  for (const p of unique.slice(0, 80)) console.log(p);
  if (unique.length > 80) console.log(`... and ${unique.length - 80} more (run with --verbose)`);
}
console.log(`\ncheck-references: ${unique.length} problem(s) found`);
process.exit(1);
