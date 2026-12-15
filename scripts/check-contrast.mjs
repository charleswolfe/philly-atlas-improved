#!/usr/bin/env node
// Checks WCAG AA contrast for every theme palette in src/theme/tokens.ts. Exits 1 on failure.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/theme/tokens.ts', import.meta.url), 'utf8');
let failures = 0;
const hex = (h) => { h = h.replace('#',''); const a = h.length === 8 ? parseInt(h.slice(6),16)/255 : 1; return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).concat(a); };
const lum = ([r,g,b]) => [r,g,b].map(c => c <= 0.03928 ? c/12.92 : ((c+0.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[0.2126,0.7152,0.0722][i],0);
const blend = (fg,bg) => fg[3] === 1 ? fg : [0,1,2].map(i=>fg[i]*fg[3]+bg[i]*(1-fg[3])).concat(1);
const ratio = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m); return (x+0.05)/(y+0.05); };
const re = /(\w+): \{\s*light: \{([\s\S]*?)\},\s*dark: \{([\s\S]*?)\},\s*\}/g;
const pairs = [['text','surface',4.5],['textMuted','surface',4.5],['onBackground','background',4.5],['onBackgroundMuted','background',4.5],['link','surface',4.5],['onPrimary','primary',4.5],['headerText','headerBg',4.5],['primary','surface',3]];
let m; while ((m = re.exec(src))) {
  for (const [mode, body] of [['light', m[2]], ['dark', m[3]]]) {
    const c = Object.fromEntries([...body.matchAll(/(\w+): '(#[0-9a-fA-F]{6,8})'/g)].map(x=>[x[1],hex(x[2])]));
    for (const [f,b,min] of pairs) { if(!c[f]||!c[b]) continue; const r = ratio(blend(c[f],c[b]), c[b]); if (r < min) failures++, console.log(`${m[1]}/${mode}: ${f} on ${b} = ${r.toFixed(2)} (need ${min})`); }
  }
}
if (failures) { console.error(`${failures} contrast failure(s)`); process.exit(1); } else console.log('All theme colors meet WCAG AA contrast.');
