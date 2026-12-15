// Draws the app icon, splash screens and notification icon (run: node scripts/make-assets.cjs; needs Playwright).
// Outputs source images into assets/ for `npx capacitor-assets generate`, plus the web icons in the repo root.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), FONT = 'file://' + path.join(ROOT, 'fonts/nunito-latin.woff2');

const SUN = (d, blur) => `
  <div class="halo" style="width:${d * 2.1}px;height:${d * 2.1}px"></div>
  <div class="sun" style="width:${d}px;height:${d}px;filter:blur(${blur}px)"></div>`;
const CSS = `
  @font-face{font-family:N;src:url(${FONT});font-weight:200 1000}
  html,body{margin:0;padding:0;background:transparent}
  .c{position:relative;overflow:hidden;font-family:N}
  .halo,.sun{position:absolute;left:50%;top:var(--cy);transform:translate(-50%,-50%);border-radius:50%}
  .halo{background:radial-gradient(circle,rgba(242,140,50,.42) 0%,rgba(245,160,80,.22) 30%,rgba(248,190,130,.08) 52%,transparent 70%)}
  .sun{background:radial-gradient(circle at 40% 34%,#f7a14c 0%,#ef861a 26%,#e7721a 48%,#dc6218 68%,#cf5316 86%,#c04614 100%)}
`;

function icon(size, { bg = true, sun = 0.5 } = {}) {
  const d = size * sun;
  return `<div class="c" style="width:${size}px;height:${size}px;--cy:50%;
    background:${bg ? 'radial-gradient(ellipse 90% 80% at 50% 38%,#fffaf2 0%,#fbf0e1 55%,#f5e3cc 100%)' : 'transparent'}">
    ${SUN(d, d * 0.035)}</div>`;
}

// a soft dune: smooth curve through points [x, y] (fractions of the image), filled to the bottom
function dune(S, y0, pts, fill, op) {
  const P = [[0, y0], ...pts].map(([x, y]) => [x * S, y * S]);
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return `<path d="${d} V${S} H0 Z" fill="${fill}" opacity="${op}"/>`;
}

// plain: the app opens on an empty morning sky, and the sun rises in the app itself
function splash(dark) {
  const S = 2732;
  return `<div class="c" style="width:${S}px;height:${S}px;background:${dark ? '#0d1322' : '#f8efe2'}"></div>`;
}

// Android status-bar notification icon: white sun shape on transparent
function stat(size) {
  const r = size * 0.2, cx = size / 2, rays = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r1 = size * 0.31, r2 = size * 0.44;
    rays.push(`<line x1="${cx + r1 * Math.cos(a)}" y1="${cx + r1 * Math.sin(a)}" x2="${cx + r2 * Math.cos(a)}" y2="${cx + r2 * Math.sin(a)}"/>`);
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><g stroke="#fff" stroke-width="${size * 0.085}" stroke-linecap="round">${rays.join('')}</g><circle cx="${cx}" cy="${cx}" r="${r}" fill="#fff"/></svg>`;
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const shot = async (html, w, h, file, transparent) => {
    await p.setViewportSize({ width: w, height: h });
    const tmp = path.join(ROOT, 'assets', '.render.html');
    fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8"><style>${CSS}</style>${html}`);
    await p.goto('file://' + tmp, { waitUntil: 'load' });
    fs.unlinkSync(tmp);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: file, omitBackground: !!transparent, clip: { x: 0, y: 0, width: w, height: h } });
    console.log('wrote', path.relative(ROOT, file));
  };
  const A = f => path.join(ROOT, 'assets', f);
  await shot(icon(1024), 1024, 1024, A('icon-only.png'));
  await shot(icon(1024, { bg: false, sun: 0.36 }), 1024, 1024, A('icon-foreground.png'), true);
  await shot(`<div class="c" style="width:1024px;height:1024px;background:radial-gradient(ellipse 90% 80% at 50% 38%,#fffaf2 0%,#fbf0e1 55%,#f5e3cc 100%)"></div>`, 1024, 1024, A('icon-background.png'));
  await shot(splash(false), 2732, 2732, A('splash.png'));
  await shot(splash(true), 2732, 2732, A('splash-dark.png'));
  // web / home-screen icons
  await shot(icon(512), 512, 512, path.join(ROOT, 'icon-512.png'));
  await shot(icon(192), 192, 192, path.join(ROOT, 'icon-192.png'));
  await shot(icon(180), 180, 180, path.join(ROOT, 'apple-touch-icon.png'));
  // Android notification icon at each density
  for (const [dir, s] of [['mdpi', 24], ['hdpi', 36], ['xhdpi', 48], ['xxhdpi', 72], ['xxxhdpi', 96]]) {
    const d = path.join(ROOT, 'android/app/src/main/res/drawable-' + dir);
    fs.mkdirSync(d, { recursive: true });
    await shot(stat(s), s, s, path.join(d, 'ic_stat_sun.png'), true);
  }
  await b.close();
})();
