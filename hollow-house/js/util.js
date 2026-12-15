'use strict';
// ── The Hollow House · shared utilities, palette and the pixel font ──────────────

const TAU = Math.PI * 2;
const TILE = 16;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const ease = t => t * t * (3 - 2 * t);
const sign = v => (v < 0 ? -1 : 1);

function RNG(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.range = (a, b) => a + r() * (b - a);
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}
const rnd = RNG((Date.now() ^ 0x5bd1e995) >>> 0);
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// deterministic per-pixel noise for textures
function hash2(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// Calm flame flicker: slow layered sines, never erratic.
function flick(t, seed) { return Math.sin(t * 1.9 + seed) * 0.5 + Math.sin(t * 3.1 + seed * 1.7) * 0.3 + Math.sin(t * 5.3 + seed * 2.3) * 0.2; }

// ── Palette: navy, midnight purple, dark teal, warm amber, burnt orange, muted reds, turquoise, magical green
const P = {
  ink: '#07070d', night: '#0c0e1c', navy: '#152040', navy2: '#1e2c55', navy3: '#2b3d6e',
  plum: '#2a1838', plum2: '#3d2450', plum3: '#563468',
  teal: '#123a3e', teal2: '#1b5455', teal3: '#2a7570', teal4: '#3f9a8c',
  amber: '#f0a84a', amber2: '#ffd08a', amber3: '#ffe9bf', orange: '#c8622a', orange2: '#e07d34',
  red: '#7a2228', red2: '#9b3434', red3: '#c04a3f', blood: '#5a1418',
  turq: '#5fe0c8', turq2: '#a6fff0', green: '#7fd06a', green2: '#3c8a4a',
  wood: '#5a3520', wood2: '#74472a', wood3: '#93603a', wood4: '#b07c4c', woodD: '#3a2014',
  brass: '#b08a3e', brass2: '#d8b25a', brass3: '#f3dc8e', brassD: '#6e5222',
  iron: '#3a3c46', iron2: '#555866', iron3: '#7b7f8e',
  stone: '#4a4a55', stone2: '#62626e', stone3: '#83838f',
  bone: '#d9cfb5', bone2: '#efe6cf', paper: '#e8dcbc', paperD: '#b9a983',
  cloth: '#6b2a36', clothD: '#4a1a24', skin: '#e0a985', skinD: '#b97b5e',
  ash: '#2b2826', char: '#1a1614', white: '#ffffff', black: '#000000'
};

// ── 5×7 pixel font (rows as 5-bit masks) ─────────────────────────────────────────
const FONT = {
  A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], C: [14,17,16,16,16,17,14], D: [30,17,17,17,17,17,30],
  E: [31,16,16,30,16,16,31], F: [31,16,16,30,16,16,16], G: [14,17,16,23,17,17,15], H: [17,17,17,31,17,17,17],
  I: [14,4,4,4,4,4,14], J: [7,2,2,2,2,18,12], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  M: [17,27,21,21,17,17,17], N: [17,17,25,21,19,17,17], O: [14,17,17,17,17,17,14], P: [30,17,17,30,16,16,16],
  Q: [14,17,17,17,21,18,13], R: [30,17,17,30,20,18,17], S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4],
  U: [17,17,17,17,17,17,14], V: [17,17,17,17,17,10,4], W: [17,17,17,21,21,21,10], X: [17,17,10,4,10,17,17],
  Y: [17,17,10,4,4,4,4], Z: [31,1,2,4,8,16,31],
  0: [14,17,19,21,25,17,14], 1: [4,12,4,4,4,4,14], 2: [14,17,1,2,4,8,31], 3: [31,2,4,2,1,17,14],
  4: [2,6,10,18,31,2,2], 5: [31,16,30,1,1,17,14], 6: [6,8,16,30,17,17,14], 7: [31,1,2,4,8,8,8],
  8: [14,17,17,14,17,17,14], 9: [14,17,17,15,1,2,12],
  ' ': [0,0,0,0,0,0,0], '.': [0,0,0,0,0,12,12], ',': [0,0,0,0,12,4,8], '!': [4,4,4,4,4,0,4],
  '?': [14,17,1,2,4,0,4], ':': [0,12,12,0,12,12,0], '-': [0,0,0,31,0,0,0], '+': [0,4,4,31,4,4,0],
  '/': [1,1,2,4,8,16,16], "'": [4,4,8,0,0,0,0], 'x': [0,0,17,10,4,10,17], '(': [2,4,8,8,8,4,2], '[': [14,8,8,8,8,8,14], ']': [14,2,2,2,2,2,14], '%': [24,25,2,4,8,19,3], ')': [8,4,2,2,2,4,8]
};
function textWidth(str, scale = 1) { return str.length * 6 * scale - scale; }
function drawText(ctx, str, x, y, color, scale = 1, shadow = null) {
  str = String(str);
  if (shadow) drawText(ctx, str, x + scale, y + scale, shadow, scale);
  ctx.fillStyle = color;
  let cx = Math.round(x);
  y = Math.round(y);
  for (const chRaw of str) {
    const ch = FONT[chRaw] ? chRaw : chRaw.toUpperCase();
    const g = FONT[ch] || FONT['?'];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      if (!row) continue;
      for (let c = 0; c < 5; c++) if (row & (16 >> c)) ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
    }
    cx += 6 * scale;
  }
}

// ── Small canvas helpers ────────────────────────────────────────────────────────
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function px(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
}
function mix(a, b, t) {
  const na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16);
  const r = lerp((na >> 16) & 255, (nb >> 16) & 255, t), g = lerp((na >> 8) & 255, (nb >> 8) & 255, t), bl = lerp(na & 255, nb & 255, t);
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl)).toString(16).slice(1);
}
// filled pixel ellipse
function ellipse(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.0001))));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
