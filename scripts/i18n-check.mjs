#!/usr/bin/env node
// Lists every translatable string (English keys) and reports which are missing per language.
//   node scripts/i18n-check.mjs            report
//   node scripts/i18n-check.mjs --keys     print all keys as JSON
//   node scripts/i18n-check.mjs --strict   exit 1 if any language is missing keys (CI)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) {
      if (!['__tests__', 'locales'].includes(f)) walk(p);
    } else if (/\.(ts|tsx)$/.test(f)) files.push(p);
  }
})(join(root, 'src'));

const unescape = (s) => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
const keys = new Set();
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)+)'/g)) keys.add(unescape(m[1]));
  for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)+)"/g)) keys.add(m[1]);
  // Label maps that are translated at display time with t(MAP[key]).
  for (const name of ['TOPIC_LABELS', 'ACTIVITY_LABELS', 'THEME_STYLE_LABELS', 'ACCESSIBILITY', 'PARKING']) {
    const block = new RegExp(`const ${name}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\};`).exec(src);
    if (block) for (const m of block[1].matchAll(/:\s*'((?:[^'\\]|\\.)+)'/g)) keys.add(unescape(m[1]));
  }
  for (const name of ['MAP_LAYERS', 'DAYS', 'RANGES', 'APPEARANCE']) {
    const block = new RegExp(`const ${name}[^=]*=\\s*\\[([\\s\\S]*?)\\]`).exec(src);
    if (block) for (const m of block[1].matchAll(/label: '((?:[^'\\]|\\.)+)'/g)) keys.add(unescape(m[1]));
  }
  if (file.endsWith('privacyText.ts'))
    for (const m of src.matchAll(/(?:title|body): '((?:[^'\\]|\\.)+)'/g)) keys.add(unescape(m[1]));
}

const sorted = [...keys].sort();
if (process.argv.includes('--keys')) {
  console.log(JSON.stringify(sorted, null, 1));
  process.exit(0);
}
let missingTotal = 0;
const dir = join(root, 'src/i18n/locales');
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const dict = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const missing = sorted.filter((k) => !dict[k]);
  const unused = Object.keys(dict).filter((k) => !keys.has(k));
  missingTotal += missing.length;
  console.log(`${f}: ${sorted.length - missing.length}/${sorted.length} translated${unused.length ? `, ${unused.length} unused` : ''}`);
  if (missing.length && process.argv.includes('--verbose')) missing.forEach((k) => console.log('   - ' + k));
}
if (process.argv.includes('--strict') && missingTotal) process.exit(1);
