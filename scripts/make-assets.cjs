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

function splash(dark) {
  const S = 2732, d = 470, ink = dark ? '#e9edf4' : '#2b2420', mute = dark ? '#8e9bb2' : '#8c7d70';
  const bg = dark
    ? 'linear-gradient(180deg,#0a1020 0%,#0f1830 48%,#16203a 70%,#121a30 100%)'
    : 'linear-gradient(180deg,#f6e7d6 0%,#f9eddd 40%,#fbf1e3 62%,#efdac4 100%)';
  const w = dark ? ['#1b2747', '#213052', '#172240'] : ['#f2dabf', '#eaccab', '#e2c09d'];
  return `<div class="c" style="width:${S}px;height:${S}px;--cy:${S * 0.37}px;background:${bg}">
    <div style="position:absolute;left:50%;top:${S * 0.66}px;width:1700px;height:700px;transform:translate(-50%,-50%);border-radius:50%;
      background:radial-gradient(ellipse,${dark ? 'rgba(230,120,40,.16)' : 'rgba(255,250,240,.95)'} 0%,transparent 65%)"></div>
    ${SUN(d, 14)}
    <div style="position:absolute;left:0;right:0;top:${S * 0.505}px;text-align:center;font-weight:600;font-size:138px;letter-spacing:-1px;color:${ink}">Morning Voice</div>
    <div style="position:absolute;left:0;right:0;top:${S * 0.505 + 215}px;text-align:center;font-weight:600;font-size:34px;letter-spacing:.32em;color:${mute}">YOUR MORNING VOICE ROUTINE</div>
    <svg style="position:absolute;left:0;top:0" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w[0]}" stop-opacity=".9"/><stop offset="1" stop-color="${w[2]}"/></linearGradient></defs>
      ${dune(S, .700, [[.20, .695], [.40, .650], [.58, .700], [.74, .662], [1, .690]], w[0], .8)}
      ${dune(S, .772, [[.18, .770], [.36, .742], [.52, .782], [.68, .735], [1, .770]], w[1], .85)}
      ${dune(S, .845, [[.25, .842], [.44, .812], [.62, .850], [.80, .826], [1, .838]], 'url(#g)', 1)}
    </svg></div>`;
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
