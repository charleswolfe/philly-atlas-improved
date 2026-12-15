#!/usr/bin/env node
// Regenerates docs/PRIVACY.md from src/features/privacyText.ts so the app and the published policy match.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const src = readFileSync(new URL('src/features/privacyText.ts', root), 'utf8');
const effective = /PRIVACY_EFFECTIVE = '([^']+)'/.exec(src)[1];
const contact = /PRIVACY_CONTACT_URL = '([^']+)'/.exec(src)[1];
const sections = [...src.matchAll(/title: '((?:[^'\\]|\\.)*)',\s*body: '((?:[^'\\]|\\.)*)'/g)].map(
  ([, title, body]) => `## ${title.replace(/\\'/g, "'")}\n\n${body.replace(/\\'/g, "'")}`,
);
const md = `# Privacy Policy

**Philly Atlas Improved**
Effective ${effective}

${sections.join('\n\n')}

Project page: ${contact}
`;
writeFileSync(fileURLToPath(new URL('docs/PRIVACY.md', root)), md);
console.log('Wrote docs/PRIVACY.md');
