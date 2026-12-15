#!/usr/bin/env node
// Downloads HUD Small Area Fair Market Rents (by ZIP) for the Philadelphia metro and writes
// src/data/hud-fmr.json. The token is only used here, at build time; it is never shipped in the app.
//
//   node --env-file=.env.local scripts/fetch-hud-fmr.mjs [year]
//   (CI: set HUD_API_TOKEN from a GitHub Actions secret)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const token = process.env.HUD_API_TOKEN;
if (!token) {
  console.error('HUD_API_TOKEN is not set. Put it in .env.local or the CI secret (see docs/SECRETS.md).');
  process.exit(1);
}
const ENTITY = 'METRO37980M37980'; // Philadelphia-Camden-Wilmington HUD Metro FMR Area
const year = process.argv[2];
const url = `https://www.huduser.gov/hudapi/public/fmr/data/${ENTITY}${year ? `?year=${year}` : ''}`;

const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
if (!res.ok) {
  console.error(`HUD API ${res.status}: ${await res.text()}`);
  process.exit(1);
}
const body = await res.json();
const data = body.data ?? {};
const rows = Array.isArray(data.basicdata) ? data.basicdata : [data.basicdata].filter(Boolean);
const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));

const zips = {};
for (const r of rows) {
  const zip = String(r.zip_code ?? '').trim();
  if (!/^\d{5}$/.test(zip)) continue;
  // Only Philadelphia ZIPs (191xx) to keep the app small.
  if (!zip.startsWith('191')) continue;
  zips[zip] = {
    efficiency: num(r.Efficiency),
    oneBedroom: num(r['One-Bedroom']),
    twoBedroom: num(r['Two-Bedroom']),
    threeBedroom: num(r['Three-Bedroom']),
    fourBedroom: num(r['Four-Bedroom']),
  };
}

if (!Object.keys(zips).length) {
  console.error('No ZIP-level rows in the response. Raw keys:', Object.keys(data));
  process.exit(1);
}

const out = {
  source: 'HUD Small Area Fair Market Rents',
  area: data.area_name ?? 'Philadelphia-Camden-Wilmington, PA-NJ-DE-MD HUD Metro FMR Area',
  year: num(data.year) ?? (year ? Number(year) : null),
  zips,
};
const file = fileURLToPath(new URL('../src/data/hud-fmr.json', import.meta.url));
writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote ${Object.keys(zips).length} Philadelphia ZIPs (FY${out.year}) to src/data/hud-fmr.json`);
