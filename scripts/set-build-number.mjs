#!/usr/bin/env node
// CI only: stamps the iOS build number and Android versionCode into app.json before prebuild.
// Not committed; each workflow run gets a higher number (GitHub run number).
import { readFileSync, writeFileSync } from 'node:fs';

const n = Number(process.argv[2]);
if (!Number.isInteger(n) || n < 1) {
  console.error('Usage: set-build-number.mjs <positive integer>');
  process.exit(1);
}
const file = new URL('../app.json', import.meta.url);
const config = JSON.parse(readFileSync(file, 'utf8'));
config.expo.ios = { ...config.expo.ios, buildNumber: String(n) };
config.expo.android = { ...config.expo.android, versionCode: n };
writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
console.log(`Build number ${n}`);
