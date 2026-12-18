#!/usr/bin/env node
// Composes store screenshots and banners from raw captures: brand background, headline, device frame.
// Renders HTML with headless Chrome at the exact pixel size, then strips alpha (App Store rejects it).
//   node scripts/store-art/compose.mjs <raw-captures-dir> [--only <target-id|art|header>]
// Raw captures: <dir>/<target.capture>/<slide.shot>.png (see scripts/store-art/README.md).
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { FOOTNOTE, SLIDES, TAGLINE, TARGETS } from './slides.mjs';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const RAW = resolve(process.argv[2] ?? '');
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!process.argv[2] || !existsSync(RAW)) {
  console.error('usage: node scripts/store-art/compose.mjs <raw-captures-dir> [--only <target-id|art|header>]');
  process.exit(1);
}

const font = (p) => pathToFileURL(join(ROOT, 'node_modules/@expo-google-fonts', p)).href;
const asset = (p) => pathToFileURL(join(ROOT, p)).href;
const NAVY = '#032C72';

// --- page pieces ------------------------------------------------------------------------------

const BASE_CSS = `
@font-face { font-family: Montserrat; font-weight: 800; src: url(${font('montserrat/800ExtraBold/Montserrat_800ExtraBold.ttf')}); }
@font-face { font-family: Montserrat; font-weight: 600; src: url(${font('montserrat/600SemiBold/Montserrat_600SemiBold.ttf')}); }
@font-face { font-family: 'Open Sans'; font-weight: 400; src: url(${font('open-sans/400Regular/OpenSans_400Regular.ttf')}); }
@font-face { font-family: 'Open Sans'; font-weight: 600; src: url(${font('open-sans/600SemiBold/OpenSans_600SemiBold.ttf')}); }
* { box-sizing: border-box; margin: 0; }
html, body { width: 100%; height: 100%; overflow: hidden; }
body {
  position: relative; color: #fff; font-family: 'Open Sans', sans-serif;
  background: radial-gradient(120% 80% at 50% 28%, #0E5AC8 0%, #0A47A8 22%, ${NAVY} 55%, #021A45 100%);
}
.ring { position: absolute; border-radius: 50%; border: solid rgba(156,200,255,var(--a)); transform: translate(-50%, -50%); }
h1 { font-family: Montserrat, sans-serif; font-weight: 800; letter-spacing: -0.01em; line-height: 1.08; }
p.sub { color: #cfe3ff; line-height: 1.35; }
`;

/** Concentric rings, the launch screen's motif, centered at (x, y) in px. */
function rings(x, y, base, stroke) {
  return [1, 1.55, 2.2, 3.0, 3.9]
    .map((k, i) => `<div class="ring" style="left:${x}px;top:${y}px;width:${base * k}px;height:${base * k}px;border-width:${stroke}px;--a:${(0.22 - i * 0.035).toFixed(3)}"></div>`)
    .join('');
}

/** A device drawn in CSS around a screenshot of size sw x sh (any scale), fitted into box bw x bh. */
function device(frame, src, sw, sh, bw, bh) {
  const spec = {
    iphone: { bezel: 0.034, radius: 0.15, island: true },
    phone: { bezel: 0.034, radius: 0.12 },
    android: { bezel: 0.03, radius: 0.1, hole: true },
    ipad: { bezel: 0.032, radius: 0.05 },
    fold: { bezel: 0.026, radius: 0.05 },
  }[frame];
  // Device width d: screen = d * (1 - 2*bezel), height follows the screenshot's aspect.
  const aspect = sh / sw;
  const hFor = (d) => d * (1 - 2 * spec.bezel) * aspect + 2 * d * spec.bezel;
  let d = bw;
  if (hFor(d) > bh) d = bh / (aspect * (1 - 2 * spec.bezel) + 2 * spec.bezel);
  const b = d * spec.bezel;
  const screenW = d - 2 * b;
  const screenH = screenW * aspect;
  const r = d * spec.radius;
  const island = spec.island
    ? `<div style="position:absolute;left:50%;top:${b + screenW * 0.024}px;width:${screenW * 0.29}px;height:${screenW * 0.085}px;transform:translateX(-50%);background:#000;border-radius:${screenW}px"></div>`
    : '';
  const hole = spec.hole
    ? `<div style="position:absolute;left:50%;top:${b + screenW * 0.025}px;width:${screenW * 0.035}px;height:${screenW * 0.035}px;transform:translateX(-50%);background:#000;border-radius:50%"></div>`
    : '';
  return {
    w: d,
    h: hFor(d),
    html: `<div style="position:relative;width:${d}px;height:${hFor(d)}px;border-radius:${r}px;background:#0b0c10;
      box-shadow:0 ${d * 0.03}px ${d * 0.12}px rgba(0,0,0,.5), inset 0 0 0 ${Math.max(2, d * 0.004)}px #3b4150, inset 0 0 0 ${Math.max(3, d * 0.007)}px #15171d;">
      <img src="${src}" style="position:absolute;left:${b}px;top:${b}px;width:${screenW}px;height:${screenH}px;border-radius:${r - b}px;display:block">
      ${island}${hole}
    </div>`,
  };
}

function slidePage(t, slide, index, src, sw, sh) {
  const s = t.w / 1320; // type scale relative to the 6.9" iPhone
  const wide = t.w / t.h > 0.62; // iPad / Duo inner / tablets
  const pad = t.w * 0.075;
  // Drawn at the largest size that could fit; the page scales it into the space under the text.
  const dev = device(t.frame, src, sw, sh, t.w - 2 * pad, t.h * 0.8);
  const h1 = (wide ? 88 : 96) * s;
  const sub = (wide ? 40 : 44) * s;
  const gap = t.h * 0.03;
  const bottom = t.h * (index === 0 ? 0.045 : 0.035);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
    <div id="rings" style="position:absolute;left:0;top:0;width:0;height:0">${rings(0, 0, dev.w * 0.55, Math.max(2, 3 * s))}</div>
    <div id="hdr" style="position:absolute;left:${pad}px;right:${pad}px;top:${t.h * 0.045}px;text-align:center">
      <h1 style="font-size:${h1}px">${slide.headline}</h1>
      <p class="sub" style="font-size:${sub}px;margin-top:${sub * 0.55}px">${slide.sub}</p>
    </div>
    <div id="dev" style="position:absolute;left:50%;top:0;transform-origin:top center">${dev.html}</div>
    ${index === 0 ? `<p style="position:absolute;left:0;right:0;bottom:${t.h * 0.012}px;text-align:center;font-size:${24 * s}px;color:#9cc8ff">${FOOTNOTE}</p>` : ''}
    <script>
      window.__laidOut = false;
      document.fonts.ready.then(() => {
        const top = document.getElementById('hdr').getBoundingClientRect().bottom + ${gap};
        const k = Math.min(1, (${t.h} - top - ${bottom}) / ${dev.h}, ${t.w - 2 * pad} / ${dev.w});
        const dev = document.getElementById('dev');
        const y = top + (${t.h} - top - ${bottom} - ${dev.h} * k) / 2;
        dev.style.top = y + 'px';
        dev.style.transform = 'translateX(-50%) scale(' + k + ')';
        const r = document.getElementById('rings');
        r.style.left = '50%'; r.style.top = (y + ${dev.h} * k * 0.3) + 'px'; r.style.transform = 'scale(' + k + ')';
        window.__laidOut = true;
      });
    </script>
  </body></html>`;
}

/** Banner with the logo tile, name and tagline, and (optionally) a framed phone screenshot. */
function bannerPage(w, h, phone) {
  const s = h / 500;
  const logo = asset('assets/images/splash-logo.png');
  const dev = phone ? device('iphone', phone.src, phone.w, phone.h, w * 0.3, h * 1.25) : null;
  const left = phone ? w * 0.07 : 0;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
    ${rings(phone ? w * 0.76 : w / 2, h * 0.5, h * 0.55, 2 * s)}
    <div style="position:absolute;left:${left}px;${phone ? `width:${w * 0.56}px` : 'right:0'};top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;${phone ? '' : 'align-items:center;text-align:center'}">
      <div style="display:flex;align-items:center;gap:${24 * s}px">
        <img src="${logo}" style="width:${120 * s}px;height:${120 * s}px">
        <h1 style="font-size:${58 * s}px;line-height:1.05">Philly Atlas<br>Improved</h1>
      </div>
      <p class="sub" style="font-size:${27 * s}px;margin-top:${24 * s}px;max-width:${w * 0.56}px">${TAGLINE}</p>
    </div>
    ${dev ? `<div style="position:absolute;left:${w * 0.76 - dev.w / 2}px;top:${h * 0.16}px">${dev.html}</div>` : ''}
  </body></html>`;
}

/**
 * Text-free key art for Apple's featuring templates: brand background, rings, and the bell-and-skyline
 * illustration as a soft vignette (Apple's featuring artwork may not show the app icon itself).
 */
function keyArtPage(w, h) {
  const art = asset('assets/images/icon.png');
  const size = h * 0.95;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
    ${rings(w * 0.68, h / 2, size * 0.75, Math.max(3, h / 400))}
    <img src="${art}" style="position:absolute;left:${w * 0.68 - size / 2}px;top:${(h - size) / 2}px;width:${size}px;height:${size}px;
      -webkit-mask-image:radial-gradient(circle at 50% 50%, #000 42%, transparent 70%);mask-image:radial-gradient(circle at 50% 50%, #000 42%, transparent 70%)">
  </body></html>`;
}

/**
 * App Store product page header (21:9, 3840x1646, PNG). Text-free: the App Store shows the icon and name
 * right below it. The bell and skyline sit inside Apple's art safe area (1646x661 at 1097,493), because
 * phones crop the sides; the street map and river are only background. The city is cut out of the app
 * icon's source art, whose white outline is complete.
 */
function headerPage(w, h) {
  const art = readFileSync(join(ROOT, 'assets/appicon.icon/Assets/Philadelphia Liberty Bell Skyline Icon.png')).toString('base64');
  const k = 1.04; // source px to page px: bell top to tree line fills the safe area's height
  const left = w / 2 - 640 * k;
  const top = h / 2 - 742 * k;
  // Street grid: blocks between Philadelphia's slightly tilted streets, with a few lit parcels.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let streets = '';
  let parcels = '';
  for (let x = -2600; x < 2600; x += 118) streets += `<path d="M${x} -1900V1900" stroke-width="${Math.round(x / 118) % 5 ? 3 : 9}"/>`;
  for (let y = -1900; y < 1900; y += 84) streets += `<path d="M-2600 ${y}H2600" stroke-width="${Math.round(y / 84) % 6 ? 3 : 9}"/>`;
  for (let x = -2596; x < 2600; x += 118) {
    for (let y = -1896; y < 1900; y += 84) {
      if (rnd() < 0.1) parcels += `<rect x="${x + 10}" y="${y + 10}" width="${rnd() < 0.5 ? 44 : 94}" height="60" rx="4" opacity="${(0.1 + rnd() * 0.28).toFixed(2)}"/>`;
    }
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
    <svg width="${w}" height="${h}" style="position:absolute;inset:0">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2f8cff" stop-opacity=".75"/><stop offset="1" stop-color="#2f8cff" stop-opacity="0"/></radialGradient>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#021A45" stop-opacity=".35"/><stop offset=".4" stop-color="#021A45" stop-opacity="0"/><stop offset="1" stop-color="#021A45" stop-opacity=".7"/></linearGradient>
      </defs>
      <g transform="translate(${w / 2} ${h / 2}) rotate(-10)">
        <g fill="#58a6ff">${parcels}</g>
        <g stroke="#6db1ff" stroke-opacity=".2" fill="none">${streets}</g>
      </g>
      <path d="M${w + 80} 180 C ${w - 330} 420, ${w - 420} 820, ${w - 900} 1050 S ${w - 1500} 1420, ${w - 1640} ${h + 120}" fill="none" stroke="#0b4fb8" stroke-width="190"/>
      <path d="M${w + 80} 180 C ${w - 330} 420, ${w - 420} 820, ${w - 900} 1050 S ${w - 1500} 1420, ${w - 1640} ${h + 120}" fill="none" stroke="#1668dc" stroke-width="160"/>
      <ellipse cx="${w / 2}" cy="${h / 2 - 60}" rx="1250" ry="900" fill="url(#glow)"/>
      <rect width="${w}" height="${h}" fill="url(#fade)"/>
    </svg>
    ${rings(w / 2, h / 2 - 60, 1180, 4)}
    <canvas id="city" style="position:absolute;left:${left}px;top:${top}px;filter:drop-shadow(0 14px 34px rgba(0,12,44,.65))"></canvas>
    <script>
      window.__laidOut = false;
      const img = new Image();
      img.onload = () => {
        const W = img.width, H = img.height;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, W, H);
        const out = new Uint8Array(W * H);
        const flood = (x, y, open) => {
          const stack = [y * W + x];
          while (stack.length) {
            const i = stack.pop();
            if (out[i] || !open(i)) continue;
            out[i] = 1;
            if (i % W) stack.push(i - 1);
            if (i % W < W - 1) stack.push(i + 1);
            if (i >= W) stack.push(i - W);
            if (i < W * (H - 1)) stack.push(i + W);
          }
        };
        // The map between the icon's frame and the white city outline, then the frame itself.
        flood(120, 620, (i) => Math.min(d.data[i * 4], d.data[i * 4 + 1], d.data[i * 4 + 2]) < 150);
        flood(0, 0, () => true);
        const m = document.createElement('canvas'); m.width = W; m.height = H;
        const md = new ImageData(W, H);
        for (let i = 0; i < W * H; i++) md.data[i * 4 + 3] = out[i] ? 0 : 255;
        m.getContext('2d').putImageData(md, 0, 0);
        const city = document.getElementById('city');
        city.width = W * ${k}; city.height = H * ${k};
        const x = city.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.filter = 'blur(0.8px)'; x.drawImage(m, 0, 0, city.width, city.height);
        x.filter = 'none'; x.globalCompositeOperation = 'source-in'; x.drawImage(img, 0, 0, city.width, city.height);
        window.__laidOut = true;
      };
      img.src = 'data:image/png;base64,${art}';
    </script>
  </body></html>`;
}

// --- rendering --------------------------------------------------------------------------------

const pngSize = (file) => {
  const b = readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

async function chrome() {
  const port = 9400 + Math.floor(Math.random() * 400);
  const profile = mkdtempSync(join(tmpdir(), 'store-art-'));
  const proc = spawn(CHROME, ['--headless=new', '--hide-scrollbars', '--allow-file-access-from-files', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) waiting.get(m.id)(m), waiting.delete(m.id);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable');
  return {
    async render(html, w, h, out) {
      const file = join(profile, `p${id}.html`);
      writeFileSync(file, html);
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: pathToFileURL(file).href });
      // Wait for fonts and images.
      for (let i = 0; i < 100; i++) {
        await sleep(100);
        const r = await send('Runtime.evaluate', { expression: `document.readyState==='complete' && [...document.images].every(i=>i.complete) && document.fonts.status==='loaded' && window.__laidOut !== false`, returnByValue: true });
        if (r.result?.result?.value) break;
      }
      await sleep(150);
      const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
      const tmp = `${out}.rgba.png`;
      writeFileSync(tmp, Buffer.from(shot.result.data, 'base64'));
      // No alpha channel (App Store rejects it). Store images are high-quality JPEG to keep the repo
      // small; .png outputs (the README banner) are opaque RGB PNG.
      const args = out.endsWith('.jpg') ? ['-q:v', '2', '-pix_fmt', 'yuvj444p'] : ['-pix_fmt', 'rgb24'];
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', tmp, ...args, out]);
      rmSync(tmp);
    },
    async close() {
      ws.close();
      const exited = new Promise((r) => proc.once('exit', r));
      proc.kill();
      await exited;
      try {
        rmSync(profile, { recursive: true, force: true });
      } catch {
        // Chrome may still be flushing its profile; it's in the temp folder either way.
      }
    },
  };
}

const browser = await chrome();
let made = 0;
try {
  for (const t of TARGETS.filter((t) => !ONLY || ONLY === t.id)) {
    const outDir = join(ROOT, t.out);
    mkdirSync(outDir, { recursive: true });
    for (const [i, slide] of SLIDES.entries()) {
      const raw = join(RAW, t.capture, `${slide.shot}.png`);
      if (!existsSync(raw)) {
        console.warn(`skip ${t.id}/${slide.shot}: no ${raw}`);
        continue;
      }
      const { w, h } = pngSize(raw);
      const out = join(outDir, t.name(i + 1));
      await browser.render(slidePage(t, slide, i, pathToFileURL(raw).href, w, h), t.w, t.h, out);
      made++;
      console.log(`${t.id}: ${out.slice(ROOT.length + 1)}`);
    }
  }
  if (!ONLY || ONLY === 'art') {
    const phoneShot = join(RAW, 'iphone', 'property.png');
    const phone = existsSync(phoneShot) ? { src: pathToFileURL(phoneShot).href, ...pngSize(phoneShot) } : null;
    const arts = [
      ['fastlane/metadata/android/en-US/images/featureGraphic.jpg', 1024, 500, bannerPage(1024, 500, phone)],
      ['docs/images/banner.png', 1600, 640, bannerPage(1600, 640, phone)],
      ['fastlane/promo/key-art-16x9.jpg', 3840, 2160, keyArtPage(3840, 2160)],
      ['fastlane/promo/key-art-4x1.jpg', 4320, 1080, keyArtPage(4320, 1080)],
    ];
    for (const [file, w, h, html] of arts) {
      mkdirSync(join(ROOT, file, '..'), { recursive: true });
      await browser.render(html, w, h, join(ROOT, file));
      made++;
      console.log(`art: ${file}`);
    }
  }
  if (!ONLY || ONLY === 'art' || ONLY === 'header') {
    const file = 'fastlane/promo/app-store-header.png';
    await browser.render(headerPage(3840, 1646), 3840, 1646, join(ROOT, file));
    made++;
    console.log(`art: ${file}`);
  }
} finally {
  await browser.close();
}
console.log(`${made} images`);
