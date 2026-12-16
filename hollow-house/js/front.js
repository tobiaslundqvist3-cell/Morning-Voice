'use strict';
// ── The front of the house: the first thing anyone sees. A side-on night scene: the Quill house with its red
// door in the middle, and to the left Elias's camp under an old tree. He sits by the fire until you tap; then he
// takes a brand from the fire and walks to the door. Drawn at the game's own pixel scale (VIEW), on the game
// canvas: everything solid is painted once into a world-wide layer in night colours and lit per pixel, dithered,
// by the moon, the fire, the lamps, the lit windows and his torch; flames and glass are added on top as light.
const Front = (() => {
  const X0 = -240, X1 = 900, WW = X1 - X0;        // the world strip, in scene pixels
  const FX = 212, SEAT = 238, DX = 380;            // the fire, where he sits, the middle of the door
  const DOORW = 34;                                // the door opening
  let W = 0, H = 0, GY = 0, HB = 0, built = '';
  let statCv, statX, frameCv, frameX, skyCv, skyX, farCv, farX, fgCv, fgX, vig = null;
  let fireF, lampF, winF, bay;
  let windows = [], lanterns = [], litKey = '';
  const parts = [], moths = [], flies = [];
  const st = { mode: 'sit', t: 0, x: SEAT, y: 0, dir: 'l', ph: 0, torch: 0, cam: 0, door: 0, onIn: null, ready: false };

  // ── pixel helpers (world coordinates on the static layer, which is translated by -X0)
  let C = null;
  const R = (x, y, w, h, col) => { C.fillStyle = col; C.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const Px = (x, y, col) => { C.fillStyle = col; C.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bayerAt = (x, y) => BAYER[((y & 3) * 4) + (x & 3)];
  const D = (x, y, k, a, b) => Px(x, y, bayerAt(x & 1023, y & 1023) < k ? b : a);
  const hh = (x, y, s = 0) => hash2(x * 1.13 + s * 7.7, y * 0.97 + s * 3.1);
  function ell(ex, ey, rx, ry, col) { for (let y = Math.ceil(-ry); y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); R(ex - w, ey + y, w * 2 + 1, 1, col); } }
  function poly(pts, col) {
    let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    C.fillStyle = col;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) xs.push(a[0] + (y + 0.5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) C.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
    }
  }
  function thick(x1, y1, x2, y2, r1, r2, col) {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) + 1;
    for (let i = 0; i <= n; i++) { const f = i / n; ell(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, r1 + (r2 - r1) * f, r1 + (r2 - r1) * f, col); }
  }

  // paint colours (night-neutral: the moon's blue and the fire's amber are applied by the lighting)
  const K = {
    st: '#56545f', stL: '#6a6873', stH: '#7e7c88', stD: '#45434d', stDD: '#33313a', mort: '#2a2830',
    cst: '#5e5a64', cstL: '#726e78', cstD: '#4a4650',
    glass: '#10141f', glassR: '#28324c', bar: '#2a2626',
    sl: '#3c4152', slD: '#262a36', slL: '#4e5466', slH: '#6a7290',
    br: '#6a4038', brD: '#4a2a24', brL: '#82504a',
    red: '#9a2420', redL: '#bc3c34', redH: '#d45a48', redD: '#66140f', redDD: '#3a0a08',
    iron: '#1c1a1e', ironL: '#3c383e', brass: '#b08a3e', brassH: '#e0c070',
    wd: '#5a3a24', wdD: '#3a2414', wdL: '#7a5234', wdH: '#94683f',
    cv: '#a09070', cvD: '#7a6a4c', cvL: '#bcac84', cvDD: '#5a4c36',
    lf: ['#16241c', '#1e3226', '#284430', '#34563a', '#446a48', '#5a805c'],
    gr: '#26361f', grD: '#1e2c1a', grL: '#2e4226', grH: '#3c5232',
    gv: '#5e5a52', gvL: '#726c62', gvD: '#46423c',
    ivy: ['#18301c', '#22402a', '#2e5234', '#3c6640'], moss: '#2e4a2a',
    bark: '#4a3a30', barkD: '#30241e', barkL: '#62503f', barkH: '#7a6650'
  };

  // ── the sky, the moon, the far trees (unlit layers, drawn behind)
  function buildSky() {
    [skyCv, skyX] = makeCanvas(W, H);
    const g = skyX.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#04050d'); g.addColorStop(0.45, '#0d1230'); g.addColorStop(0.78, '#1e1838'); g.addColorStop(1, '#2a1c3a');
    skyX.fillStyle = g; skyX.fillRect(0, 0, W, H);
    // a little dither so the gradient doesn't band
    const img = skyX.getImageData(0, 0, W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4, n = (bayerAt(x, y) - 0.5) * 3; d[j] += n; d[j + 1] += n; d[j + 2] += n * 1.4; }
    skyX.putImageData(img, 0, 0);
    // the far treeline and a low hill, a parallax layer twice the screen wide plus the strip at half speed
    const fw = Math.ceil(WW * 0.5 + W + 40);
    [farCv, farX] = makeCanvas(fw, H);
    const r = RNG(31), base = GY - 20;
    farX.fillStyle = '#0c1020';
    for (let x = 0; x < fw; x++) { const hy = base - 6 - Math.sin(x * 0.011) * 5 - Math.sin(x * 0.037 + 1) * 2; farX.fillRect(x, hy, 1, H - hy); }
    for (let i = 0; i < fw / 7; i++) {
      const x = r.int(0, fw), hgt = 8 + r() * 18, wd = 3 + r() * 5, conifer = r.chance(0.55);
      const y0 = base - 6 - Math.sin(x * 0.011) * 5;
      farX.fillStyle = r.chance(0.5) ? '#0a0e1c' : '#0e1224';
      if (conifer) for (let k = 0; k < hgt; k++) { const w = Math.round(wd * (k / hgt) + 0.5); farX.fillRect(x - w, y0 - hgt + k, w * 2 + 1, 1); }
      else { for (let k = 0; k < hgt; k++) { const f = k / hgt, w = Math.round(wd * 1.4 * Math.sqrt(Math.max(0, 1 - Math.pow(f * 2 - 1.1, 2)))); farX.fillRect(x - w, y0 - hgt + k, w * 2 + 1, 1); } }
      farX.fillStyle = '#161c34'; farX.fillRect(x - 1, y0 - hgt, 2, 1);           // moonlit tops
    }
    // the foreground grass, a strip at 1.25× speed along the bottom edge
    const gw = Math.ceil(WW * 1.25 + W + 40);
    [fgCv, fgX] = makeCanvas(gw, H);
    const rg = RNG(77);
    for (let x = 0; x < gw; x++) {
      const tall = rg.chance(0.07) ? 6 + rg.int(0, 8) : rg.chance(0.4) ? 2 + rg.int(0, 3) : 0;
      if (!tall) continue;
      fgX.fillStyle = rg.chance(0.5) ? '#05080a' : '#081009';
      for (let k = 0; k < tall; k++) fgX.fillRect(x + (k > tall * 0.6 ? (x & 1 ? 1 : -1) : 0), H - 1 - k, 1, 1);
    }
    fgX.fillStyle = '#05080a'; fgX.fillRect(0, H - 2, gw, 2);
  }
  function drawMoon(c, t) {
    const mx = Math.round(W * 0.1 - (st.cam - camHome()) * 0.04), my = Math.round(GY - 62);
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(mx, my, 6, mx, my, 70); g.addColorStop(0, 'rgba(170,190,240,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(mx - 70, my - 70, 140, 140);
    c.globalCompositeOperation = 'source-over';
    for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) {
      const d2 = x * x + y * y; if (d2 > 121) continue;
      const lim = Math.hypot(x + 4, y + 3) / 15;
      let col = lim > 0.95 ? '#d6d1b8' : lim > 0.7 ? '#e4dfc8' : '#efebd8';
      if (Math.hypot(x - 3, y + 2) < 3 || Math.hypot(x + 4, y - 4) < 2 || Math.hypot(x - 5, y - 5) < 1.6) col = '#dcd6bd';
      if (d2 > 100) col = '#c8c2a6';
      c.fillStyle = col; c.fillRect(mx + x, my + y, 1, 1);
    }
  }
  function drawStars(c, t) {
    const r = RNG(53), off = st.cam * 0.05;
    for (let i = 0; i < W * 0.4; i++) {
      const x = ((r.int(0, W + 200) - off) % (W + 200) + W + 200) % (W + 200) - 100, y = r.int(0, Math.max(10, GY - 60)), s = r(), ph = r() * 9;
      const tw = 0.5 + 0.5 * Math.sin(t * (0.5 + s) + ph);
      c.fillStyle = s > 0.94 ? (tw > 0.5 ? '#f4f0ff' : '#b8c0e0') : tw > 0.75 ? '#a8b0d8' : tw > 0.35 ? '#5a6090' : '#353a60';
      c.fillRect(Math.round(x), y, 1, 1);
    }
  }
  function drawClouds(c, t) {
    const r = RNG(12);
    for (let i = 0; i < 4; i++) {
      const w = 60 + r() * 90, y = 10 + r() * Math.max(10, GY - 120), sp = 1.5 + r() * 1.5;
      let x = (r() * (W + 300) - st.cam * 0.08 + t * sp) % (W + 300); if (x < 0) x += W + 300; x -= 150;
      for (let k = 0; k < 4; k++) {
        const ww = w * (1 - k * 0.18), xx = x + k * w * 0.07;
        c.fillStyle = k === 0 ? 'rgba(60,64,100,0.28)' : 'rgba(26,28,52,0.35)';
        c.fillRect(Math.round(xx), Math.round(y + k * 2), Math.round(ww), 2);
      }
    }
  }

  // ── the ground: lawn behind, the gravel drive before the door, the camp's grass and a trodden path
  function drawGround() {
    for (let y = GY - 30; y < H; y++) for (let x = X0; x < X1; x++) {
      const back = y < HB, drive = !back && x > 250 && x < 520 && y < GY + 6 + (x > 330 && x < 430 ? 4 : 0);
      const path = !back && !drive && x > 150 && x <= 250 && Math.abs(y - (GY + 1)) < 3 + (x - 150) * 0.03;
      const n = hh(x, y, 2);
      let col;
      if (drive || path) col = n > 0.82 ? K.gvL : n < 0.18 ? K.gvD : K.gv;
      else { const k = (y - (GY - 30)) / 40; col = n > 0.94 ? K.grH : n > 0.74 ? K.grL : n < 0.1 ? K.grD : K.gr; if (back && n < 0.45) col = K.grD; if (k < 0.15) col = '#16221a'; }
      Px(x, y, col);
    }
    // grass tufts along the camp and the verges
    const r = RNG(9);
    for (let i = 0; i < 520; i++) {
      const x = r.int(X0, X1), y = r.int(HB, H), drive = x > 250 && x < 520 && y < GY + 6;
      if (drive) continue;
      const h = 1 + r.int(0, 3); for (let k = 0; k < h; k++) Px(x + (k === h - 1 && r.chance(0.5) ? 1 : 0), y - k, k === h - 1 ? K.grH : K.grL);
    }
    // the drive's edge stones
    for (let x = 252; x < 518; x += 4) Px(x, GY + 6 + (x > 330 && x < 430 ? 4 : 0), K.stD);
  }

  // ── the house
  function ashlar(x0, x1, y0, y1, pal, seed) {
    // coursed stone: 6px courses of blocks 9–16 wide, each a slightly different tone, mortar between, a lit top edge
    for (let y = y0; y < y1; y++) {
      const course = Math.floor((y1 - y) / 6), ky = (y1 - y) % 6;
      let bx = x0 - Math.floor(hh(course, seed, 5) * 12);
      while (bx < x1) {
        const bw = 9 + Math.floor(hh(bx, course, seed) * 8), tone = hh(bx, course, seed + 1);
        const base = tone > 0.75 ? pal[1] : tone < 0.2 ? pal[2] : pal[0];
        for (let x = Math.max(x0, bx); x < Math.min(x1, bx + bw); x++) {
          let c = base;
          if (ky === 0 || x === bx) c = K.mort;
          else if (ky === 5) c = pal[1];
          else if (hh(x, y, seed) > 0.93) c = pal[2];
          Px(x, y, c);
        }
        bx += bw;
      }
    }
  }
  function damp(x, y0, len, w = 2) { for (let y = y0; y < y0 + len; y++) for (let k = 0; k < w; k++) if (hh(x + k, y, 4) > 0.35 + (y - y0) / len * 0.5) Px(x + k, y, K.stDD); }
  function ivy(x0, y0, w, h, seed) {
    for (let i = 0; i < w * h * 0.35; i++) {
      const fx = hh(i, seed, 1), fy = hh(seed, i, 2);
      const x = x0 + Math.round(fx * w), y = y0 + Math.round(Math.pow(fy, 0.7) * h);
      const off = Math.round(Math.sin((y - y0) * 0.3 + seed) * 3);
      Px(x + off, y, K.ivy[Math.floor(hh(x, y, seed) * 4)]);
    }
  }
  function glassRows(w) { const rows = []; for (let yy = 0; yy < w.h; yy++) { let a = 0, b = w.w; if (w.arch && yy < w.w / 2) { const r = w.w / 2, dy = r - yy - 0.5, half = Math.sqrt(Math.max(0, r * r - dy * dy)); a = Math.round(r - half); b = Math.round(r + half); } if (b > a) rows.push([yy, a, b]); } return rows; }
  function window_(id, x, y, w, h, o = {}) {
    const win = { id, x, y, w, h, arch: !!o.arch, round: !!o.round };
    // surround: lit stone, a keystone or a lintel, a projecting sill with a shadow under it
    if (!o.round) {
      for (const [yy, a, b] of glassRows({ w: w + 4, h: h + 2, arch: win.arch })) R(x - 2 + a, y - 2 + yy, b - a, 1, K.stL);
      R(x - 1, y - 1, 1, h + 1, K.stH); R(x + w, y, 1, h + 1, K.stD);
      if (win.arch) { R(x + w / 2 - 2, y - 3, 4, 4, K.stH); R(x + w / 2 - 1, y - 3, 2, 1, '#aeacb6'); }
      else { R(x - 3, y - 4, w + 6, 3, K.stL); R(x - 3, y - 4, w + 6, 1, K.stH); R(x - 3, y - 2, w + 6, 1, K.stD); R(x + w / 2 - 2, y - 5, 4, 4, K.stH); }
      R(x - 3, y + h + 1, w + 6, 2, K.stL); R(x - 3, y + h + 1, w + 6, 1, K.stH); R(x - 2, y + h + 3, w + 4, 1, K.stDD);
      damp(x + 1, y + h + 4, 8 + (hh(x, y, 3) * 10 | 0)); damp(x + w - 2, y + h + 4, 5 + (hh(y, x, 3) * 8 | 0), 1);
    } else { ell(x + w / 2 - 0.5, y + h / 2 - 0.5, w / 2 + 2, h / 2 + 2, K.stL); }
    // glass: near black, a cold diagonal glint of the moon
    if (o.round) { ell(x + w / 2 - 0.5, y + h / 2 - 0.5, w / 2, h / 2, K.glass); }
    else for (const [yy, a, b] of glassRows(win)) for (let xx = a; xx < b; xx++) Px(x + xx, y + yy, ((xx + yy) % 9 === 0 || (xx + yy) % 9 === 1) && yy < h * 0.6 ? K.glassR : K.glass);
    glazing(win, K.bar);
    if (o.shutters) for (const sx of [x - 7, x + w + 3]) { R(sx, y - 1, 4, h + 2, '#2c3e34'); for (let yy = y; yy < y + h; yy += 3) R(sx, yy, 4, 1, '#22322a'); R(sx, y - 1, 1, h + 2, '#3a5044'); }
    windows.push(win);
    return win;
  }
  function glazing(win, col, c = null) {
    const P2 = c ? ((x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); }) : ((x, y, w, h) => R(x, y, w, h, col));
    if (win.round) { P2(win.x + win.w / 2 - 0.5 | 0, win.y, 1, win.h); P2(win.x, win.y + win.h / 2 - 0.5 | 0, win.w, 1); return; }
    if (win.w >= 7) P2(win.x + (win.w >> 1), win.y + (win.arch ? 2 : 0), 1, win.h - (win.arch ? 2 : 0));
    for (let yy = win.arch ? Math.ceil(win.w / 2) : 6; yy < win.h - 2; yy += 6) P2(win.x, win.y + yy, win.w, 1);
  }
  function roofBand(x0, x1, yTop, yBot, inset, seed) {
    // a pitched roof seen from the front: slate courses between the eaves and the ridge, hipped at the ends
    for (let y = yTop; y < yBot; y++) {
      const f = (yBot - y) / (yBot - yTop), a = x0 + Math.round(inset * f), b = x1 - Math.round(inset * f);
      const row = Math.floor((yBot - y) / 3), ky = (yBot - y) % 3;
      for (let x = a; x < b; x++) {
        const sx = Math.floor((x + (row & 1) * 2) / 4);
        let c = ky === 0 ? K.slD : hh(sx, row, seed) > 0.8 ? K.slL : hh(sx, row, seed) < 0.15 ? K.slD : K.sl;
        if ((x + (row & 1) * 2) % 4 === 0 && ky !== 0) c = K.slD;
        if (x === a || x === b - 1) c = K.slH;
        if (hh(x, y, seed + 5) > 0.985) c = K.moss;
        Px(x, y, c);
      }
    }
    // ridge with iron cresting, lit by the moon
    const ra = x0 + inset, rb = x1 - inset;
    R(ra, yTop - 1, rb - ra, 2, K.slH); for (let x = ra + 2; x < rb - 1; x += 4) { Px(x, yTop - 3, K.iron); Px(x, yTop - 2, K.iron); Px(x - 1, yTop - 3, K.iron); Px(x + 1, yTop - 3, K.iron); }
    // eaves: a deep shadow line and a gutter
    R(x0 - 1, yBot, x1 - x0 + 2, 1, K.iron); R(x0 - 1, yBot + 1, x1 - x0 + 2, 1, '#2a2830');
  }
  function chimney(x, yTop, yBase) {
    for (let y = yTop; y < yBase; y++) for (let xx = x; xx < x + 10; xx++) { const course = Math.floor(y / 3), k = y % 3; Px(xx, y, k === 0 || (xx + (course & 1) * 2) % 5 === 0 ? K.brD : xx < x + 3 ? K.brL : K.br); }
    R(x - 1, yTop - 2, 12, 2, K.stL); R(x - 1, yTop - 2, 12, 1, K.stH);
    for (const px2 of [x + 1, x + 6]) { R(px2, yTop - 6, 3, 4, '#7a4a3a'); R(px2, yTop - 6, 1, 4, '#94604c'); R(px2 - 0, yTop - 7, 3, 1, '#2a1a14'); }
  }
  function dormer(x, yBase) {
    const w = 12;
    R(x, yBase - 12, w, 12, K.stD); R(x + 1, yBase - 12, w - 2, 12, K.st);
    poly([[x - 2, yBase - 12], [x + w / 2, yBase - 19], [x + w + 2, yBase - 12]], K.slD);
    poly([[x - 1, yBase - 12], [x + w / 2, yBase - 18], [x + w + 1, yBase - 12]], K.sl);
    R(x - 2, yBase - 12, w + 4, 1, K.slH);
    window_('dorm' + x, x + 3, yBase - 10, 6, 8, {});
  }
  function buildHouse() {
    const L0 = 236, L1 = 340, C0 = 340, C1 = 420, R0 = 420, R1 = 524;
    const wingTop = GY - 92, cTop = GY - 112;
    // wings and centre block walls
    ashlar(L0, L1, wingTop, HB, [K.st, K.stL, K.stD], 1);
    ashlar(R0, R1, wingTop, HB, [K.st, K.stL, K.stD], 2);
    ashlar(C0, C1, cTop, HB, [K.cst, K.cstL, K.cstD], 3);
    // quoins: long-and-short corner stones, lighter
    for (const qx of [L0, C0 - 1, C1 - 5, R1 - 6]) for (let y = HB - 6, i = 0; y > (qx === C0 - 1 || qx === C1 - 5 ? cTop : wingTop) + 2; y -= 6, i++) { const w = i & 1 ? 4 : 7; const x = qx === L0 || qx === C0 - 1 ? qx : qx + 6 - w; R(x, y - 5, w, 5, K.stL); R(x, y - 5, w, 1, K.stH); }
    // the centre block stands proud: a shadow down each side
    R(C0 - 1, cTop, 1, HB - cTop, K.stDD); R(C1, cTop, 1, HB - cTop, '#2e2c36');
    // plinth and string course
    R(L0 - 2, HB - 7, R1 - L0 + 4, 7, K.stD); R(L0 - 2, HB - 7, R1 - L0 + 4, 1, K.stL);
    for (let x = L0; x < R1; x++) if (hh(x, 1, 9) > 0.55) Px(x, HB - 1 - (hh(x, 2, 9) * 3 | 0), K.moss);
    R(L0 - 1, GY - 50, R1 - L0 + 2, 3, K.stL); R(L0 - 1, GY - 50, R1 - L0 + 2, 1, K.stH); R(L0 - 1, GY - 47, R1 - L0 + 2, 1, K.stDD);
    // cornices
    for (const [a, b, y] of [[L0, L1, wingTop], [R0, R1, wingTop], [C0, C1, cTop]]) { R(a - 2, y, b - a + 4, 4, K.stL); R(a - 2, y, b - a + 4, 1, K.stH); R(a - 2, y + 4, b - a + 4, 1, K.stDD); for (let x = a; x < b; x += 3) Px(x, y + 3, K.stD); }
    // roofs, chimneys, dormers
    roofBand(L0 - 3, L1 + 1, wingTop - 30, wingTop, 12, 4); roofBand(R0 - 1, R1 + 3, wingTop - 30, wingTop, 12, 5);
    chimney(L0 + 22, wingTop - 50, wingTop - 4); chimney(R1 - 34, wingTop - 46, wingTop - 4);
    dormer(L0 + 50, wingTop - 2); dormer(R0 + 42, wingTop - 2);
    // the centre gable: slates on the rakes, bargeboards, an oculus, a finial
    const pk = cTop - 38;
    poly([[C0 - 4, cTop + 1], [380, pk - 3], [C1 + 4, cTop + 1]], K.slD);
    poly([[C0 - 2, cTop + 1], [380, pk - 1], [C1 + 2, cTop + 1]], K.sl);
    poly([[C0 + 4, cTop + 1], [380, pk + 4], [C1 - 4, cTop + 1]], K.cst);
    for (let y = pk + 5; y < cTop; y++) { const f = (y - pk - 4) / (cTop - pk - 4), half = 36 * f; for (let x = Math.round(380 - half); x < 380 + half; x++) if ((cTop - y) % 6 === 0) Px(x, y, K.mort); else if (hh(x, y, 6) > 0.9) Px(x, y, K.cstD); }
    for (let i = 0; i <= 40; i++) { const x = C0 - 3 + i, y = cTop - Math.round(i * (cTop - pk + 2) / 40); Px(x, y, K.slH); Px(C1 + 3 - i, y, K.slH); }
    R(379, pk - 9, 2, 7, K.iron); Px(378, pk - 7, K.iron); Px(381, pk - 7, K.iron); Px(379, pk - 10, K.brass);
    window_('oculus', 374, cTop - 22, 12, 12, { round: true });
    // ground floor and first floor windows on the wings, a tall window over the door
    const cols = [L0 + 14, L0 + 46, L0 + 78, R0 + 14, R0 + 46, R0 + 78];
    cols.forEach((x, i) => {
      window_('g' + i, x, GY - 40, 11, 26, { arch: true, shutters: i === 1 || i === 5 });
      window_('f' + i, x, GY - 84, 11, 22, {});
    });
    window_('cf', 368, GY - 102, 24, 28, { arch: true });
    // balcony: a stone balustrade on the portico's entablature
    R(350, GY - 74, 60, 2, K.stL); R(350, GY - 74, 60, 1, K.stH);
    for (let x = 352; x < 408; x += 4) { R(x, GY - 72, 2, 5, K.stL); Px(x + 1, GY - 71, K.stD); }
    R(348, GY - 67, 64, 4, K.stL); R(348, GY - 67, 64, 1, K.stH); R(348, GY - 63, 64, 1, K.stDD);
    // the portico: two columns with capitals and bases
    for (const cx of [350, 404]) {
      for (let y = GY - 63; y < HB - 9; y++) for (let x = cx; x < cx + 6; x++) Px(x, y, x === cx ? K.stDD : x === cx + 1 ? K.stH : x === cx + 2 ? K.stL : x === cx + 5 ? K.stD : K.st);
      R(cx - 1, GY - 63, 8, 2, K.stL); R(cx - 1, GY - 63, 8, 1, K.stH); R(cx - 1, HB - 11, 8, 2, K.stL);
    }
    // the door: a deep stone arch with a keystone, the red double door, its fanlight
    const dx0 = DX - DOORW / 2, dTop = HB - 9 - 46;
    for (const [yy, a, b] of glassRows({ w: DOORW + 8, h: 50, arch: true })) R(dx0 - 4 + a, dTop - 4 + yy, b - a, 1, K.stL);
    for (const [yy, a, b] of glassRows({ w: DOORW + 4, h: 48, arch: true })) R(dx0 - 2 + a, dTop - 2 + yy, b - a, 1, K.stDD);
    R(DX - 3, dTop - 6, 6, 6, K.stH); R(DX - 2, dTop - 6, 4, 1, '#b4b2bc'); R(DX - 3, dTop - 1, 6, 1, K.stD);
    for (let k = 0; k < 9; k++) { const a = Math.PI + (k + 0.5) / 9 * Math.PI; Px(DX + Math.cos(a) * (DOORW / 2 + 2), dTop + 17 + Math.sin(a) * (DOORW / 2 + 2), K.stD); }
    drawDoor(C, 0, 0);
    // steps: three, widening down to the drive, lit on the treads
    for (let i = 0; i < 3; i++) { const y = HB - 9 + i * 3, w = 44 + i * 8; R(DX - w / 2, y, w, 3, K.st); R(DX - w / 2, y, w, 1, K.stH); R(DX - w / 2, y + 2, w, 1, K.stD); for (let x = DX - w / 2; x < DX + w / 2; x += 1) if (hh(x, y, 7) > 0.92) Px(x, y + 1, K.stDD); }
    R(DX - 32, HB, 64, GY - HB, K.stD); for (let x = DX - 32; x < DX + 32; x += 7) R(x, HB, 1, GY - HB, K.stDD); R(DX - 32, HB, 64, 1, K.stL);
    // lanterns on iron brackets, each side of the portico
    for (const lx of [342, 418]) {
      const ly = GY - 50; lanterns.push({ x: lx, y: ly + 6 });
      R(lx - 4, ly, 5, 1, K.iron); R(lx - 4, ly - 2, 1, 3, K.iron); Px(lx, ly + 1, K.iron);
      R(lx - 2, ly + 2, 5, 1, K.iron); R(lx - 2, ly + 3, 5, 6, K.ironL); R(lx - 1, ly + 4, 3, 4, '#2a2014'); R(lx - 2, ly + 9, 5, 1, K.iron); Px(lx, ly + 10, K.iron);
    }
    // the turret at the right corner: a round tower, a conical slate roof, arrow slits, a weathervane
    const T0 = 524, T1 = 558, tTop = GY - 118;
    for (let y = tTop; y < HB; y++) {
      const course = Math.floor((HB - y) / 5), ky = (HB - y) % 5;
      for (let x = T0; x < T1; x++) {
        const u = (x - T0 + 0.5) / (T1 - T0) * 2 - 1, lit = 1 - Math.abs(u + 0.25) * 0.9;   // a cylinder, lit from the left
        const jx = Math.floor((x - T0 + (course & 1) * 4) / 8);
        let c = lit > 0.75 ? K.stL : lit > 0.4 ? K.st : lit > 0.15 ? K.stD : K.stDD;
        if (ky === 0 || ((x - T0 + (course & 1) * 4) % 8 === 0 && Math.abs(u) < 0.85)) c = K.mort;
        if (hh(jx, course, 8) > 0.86 && ky !== 0) c = K.stDD;
        Px(x, y, c);
      }
    }
    R(T0 - 2, tTop - 4, T1 - T0 + 4, 4, K.stL); R(T0 - 2, tTop - 4, T1 - T0 + 4, 1, K.stH);
    for (let x = T0 - 2; x < T1 + 2; x += 4) R(x, tTop - 7, 2, 3, K.stL);         // a little crenellated ring
    const tp = tTop - 56;
    for (let y = tp; y < tTop - 4; y++) { const f = (y - tp) / (tTop - 4 - tp), half = Math.round((T1 - T0 + 6) / 2 * f); const cxm = (T0 + T1) / 2; for (let x = Math.round(cxm - half); x < cxm + half; x++) { const u = (x - cxm) / Math.max(1, half); const row = Math.floor((tTop - y) / 3); Px(x, y, (tTop - y) % 3 === 0 ? K.slD : u < -0.3 ? K.slL : u > 0.55 ? K.slD : (hh(x >> 2, row, 3) > 0.8 ? K.slL : K.sl)); } }
    const tcx = (T0 + T1) / 2;
    R(tcx - 1, tp - 12, 2, 12, K.iron); R(tcx - 6, tp - 9, 12, 1, K.iron); poly([[tcx + 6, tp - 11], [tcx + 10, tp - 9], [tcx + 6, tp - 7]], K.iron); R(tcx - 7, tp - 10, 2, 3, K.iron);
    for (const y of [GY - 40, GY - 82]) { R(tcx - 1, y, 3, 12, K.glass); R(tcx - 2, y - 1, 5, 1, K.stL); R(tcx - 2, y + 12, 5, 1, K.stL); }
    window_('t', tcx - 4, GY - 108, 8, 12, { arch: true });
    // ivy over the left corner and up the turret, moss along the plinth
    ivy(L0 - 3, GY - 86, 20, 80, 3); ivy(T0 + 18, GY - 96, 16, 90, 5); ivy(C1 - 4, GY - 46, 10, 40, 8); ivy(L1 - 16, GY - 30, 22, 24, 2);
    // a garden wall and a gate beyond the turret (the grounds, later)
    for (let x = T1; x < 700; x++) for (let y = HB - 16; y < HB; y++) Px(x, y, (HB - y) % 5 === 0 || (x + (Math.floor((HB - y) / 5) & 1) * 4) % 9 === 0 ? K.mort : hh(x, y, 11) > 0.85 ? K.stL : K.stD);
    R(T1, HB - 18, 142, 2, K.stL);
    for (const gx of [624, 646]) { R(gx, HB - 30, 6, 30, K.stL); R(gx - 1, HB - 33, 8, 3, K.stH); ell(gx + 3, HB - 35, 2, 2, K.stL); }
    for (let x = 631; x < 645; x += 2) R(x, HB - 26, 1, 26, K.iron); R(630, HB - 24, 16, 1, K.iron); R(630, HB - 6, 16, 1, K.iron);
  }
  // the red door, either painted into the static layer (open = 0) or drawn opening over it
  function drawDoor(c, ox, open) {
    const P2 = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x + ox), Math.round(y), Math.round(w), Math.round(h)); };
    const dx0 = DX - DOORW / 2, dTop = HB - 9 - 46, rows = glassRows({ w: DOORW, h: 46, arch: true });
    // the opening behind the leaves: dark, and warm when the door is open
    for (const [yy, a, b] of rows) P2(dx0 + a, dTop + yy, b - a, 1, open > 0 ? '#2a1608' : '#120808');
    if (open > 0) for (const [yy, a, b] of rows) if (yy > 16) P2(dx0 + a + 4, dTop + yy, b - a - 8, 1, yy > 40 ? '#5a3418' : '#4a2a12');
    // fanlight: the arch above the leaves, radial glazing
    for (const [yy, a, b] of rows) if (yy < 15) P2(dx0 + a, dTop + yy, b - a, 1, K.glass);
    for (let k = 1; k < 6; k++) { const ang = Math.PI + k / 6 * Math.PI; for (let r = 4; r < 16; r++) P2(DX + Math.cos(ang) * r, dTop + 16 + Math.sin(ang) * r, 1, 1, K.bar); }
    P2(dx0 + 1, dTop + 15, DOORW - 2, 2, K.wdD); ell2(c, DX + ox, dTop + 16, 4, '#2a1a10');
    // the leaves: each 17 wide, hinged at the outside; opening narrows them toward the hinge
    const lw = DOORW / 2, top = dTop + 17, hgt = 46 - 17;
    for (const side of [-1, 1]) {
      const w = Math.max(2, Math.round(lw * (1 - open * 0.82))), x0 = side < 0 ? dx0 : dx0 + DOORW - w;
      const dark = open > 0 ? 0.25 + open * 0.3 : 0;
      const col = (cc) => dark ? shade(cc, -dark) : cc;
      P2(x0, top, w, hgt, col(K.red));
      if (w > 6) {
        // two recessed panels: lit top-left bevel, dark bottom-right
        for (const [py, ph] of [[3, 12], [18, 9]]) {
          const pw = w - 6, px0 = x0 + 3;
          P2(px0, top + py, pw, ph, col(K.redD)); P2(px0 + 1, top + py + 1, pw - 2, ph - 2, col(K.red));
          P2(px0, top + py, pw, 1, col(K.redL)); P2(px0, top + py, 1, ph, col(K.redL)); P2(px0 + pw - 1, top + py, 1, ph, col(K.redDD)); P2(px0, top + py + ph - 1, pw, 1, col(K.redDD));
          P2(px0 + 2, top + py + 2, 1, ph - 4, col(K.redH));
        }
        // iron strap hinges with studs, from the outer edge
        for (const hy of [top + 6, top + hgt - 6]) { const sx = side < 0 ? x0 : x0 + w - 11; P2(sx, hy, 11, 2, K.iron); P2(sx, hy, 11, 1, K.ironL); for (let k = 1; k < 11; k += 3) P2(sx + k, hy, 1, 1, '#5a5660'); }
        // ring knocker near the seam
        const kx = side < 0 ? x0 + w - 4 : x0 + 2;
        P2(kx, top + 14, 2, 2, K.brass); P2(kx - 1, top + 16, 1, 3, K.brass); P2(kx + 2, top + 16, 1, 3, K.brass); P2(kx, top + 19, 2, 1, K.brass); P2(kx, top + 14, 1, 1, K.brassH);
      }
      P2(side < 0 ? x0 + w - 1 : x0, top, 1, hgt, col(K.redDD));             // the seam
      if (open > 0) P2(side < 0 ? x0 + w : x0 - 1, top, 1, hgt, '#120404');
    }
    P2(dx0 - 1, HB - 10, DOORW + 2, 1, K.stH);   // threshold
  }
  function ell2(c, x, y, r, col) { c.fillStyle = col; for (let yy = -r; yy <= 0; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); c.fillRect(Math.round(x - w), Math.round(y + yy), w * 2, 1); } }

  // ── the camp: the old tree, the tent, the chest, the fire with its tripod and kettle, the log he sits on
  function buildCamp() {
    const tx = 96;
    // the tree's trunk first (the tent stands in front of it): flared roots, deep furrows, a knot hole
    for (let y = GY - 100; y < GY; y++) {
      const f = (y - (GY - 100)) / 100, w = Math.round(6 + f * f * 5 + Math.sin(y * 0.21) * 0.8), xc = tx + Math.round(Math.sin(y * 0.05) * 2);
      for (let x = xc - w; x <= xc + w; x++) {
        const u = (x - xc) / w; let c = u < -0.55 ? K.barkL : u > 0.6 ? K.barkD : K.bark;
        if (((x * 3 + Math.floor(y / 5)) % 7 === 0) || hh(x, Math.floor(y / 3), 12) > 0.88) c = K.barkD;
        if (u < -0.75 && hh(x, y, 13) > 0.5) c = K.barkH;
        Px(x, y, c);
      }
    }
    for (const ex of [-16, 15, -9, 9]) thick(tx + ex * 0.5, GY - 8, tx + ex, GY, 3, 1.5, K.barkD);
    ell(tx + 3, GY - 46, 2, 3, '#1a120c'); Px(tx + 2, GY - 48, K.barkL);
    // limbs: one long and low, reaching out over the camp to above the fire
    thick(tx + 2, GY - 88, tx + 56, GY - 108, 5, 3.2, K.bark); thick(tx + 54, GY - 108, tx + 150, GY - 98, 3.2, 1.8, K.bark);
    thick(tx + 1, GY - 90, tx - 50, GY - 118, 5, 2.5, K.bark); thick(tx, GY - 96, tx + 8, GY - 150, 5, 2, K.bark);
    for (let x = tx + 54; x < tx + 150; x++) if (hh(x, 1, 14) > 0.65) Px(x, Math.round(GY - 110 + (x - tx - 54) * 0.1), K.barkL);
    // the canopy: leaf clumps lit by the moon from above, darker below and inside, lowest at the limb's end
    const clumps = [], rr = RNG(61);
    for (let i = 0; i < 54; i++) { const a = rr() * TAU, rad = rr(); clumps.push([tx + 40 + Math.cos(a) * rad * 120, GY - 122 + Math.sin(a) * rad * 26 - (1 - Math.abs(Math.cos(a))) * 8, 8 + rr() * 9]); }
    for (let i = 0; i < 7; i++) clumps.push([tx + 90 + i * 9 + rr() * 6, GY - 104 + rr() * 6 - i, 6 + rr() * 5]);
    clumps.sort((p, q) => p[1] - q[1]);
    for (const [cx, cy, r] of clumps) {
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y * 1.3) / r; if (d > 1) continue;
        if (d > 0.8 && hh(cx + x, cy + y, 21) > 0.5) continue;
        const lit = -y / r * 0.85 - x / r * 0.2 + (hh((cx + x) >> 1, (cy + y) >> 1, 22) - 0.5) * 0.8 + (cy < GY - 125 ? 0.3 : 0);
        Px(cx + x, cy + y, K.lf[clamp(Math.floor((lit + 1) * 2.4 + bayerAt(cx + x & 1023, cy + y & 1023)), 0, 5)]);
      }
    }
    for (let i = 0; i < 16; i++) { const x = tx - 50 + rr.int(0, 190), y0 = GY - 104 + rr.int(0, 10), len = 4 + rr.int(0, 9); for (let k = 0; k < len; k++) Px(x + (k > len / 2 ? 1 : 0), y0 + k, k % 3 ? '#2e3e2c' : '#3a4e36'); }
    // the tent, side-on: canvas over a ridge pole, the near flap tied back on a lamp-lit doorway
    const t0 = 110, t1 = 164, apx = 136, apy = GY - 36, tb = GY - 2;
    poly([[t0, tb], [apx, apy], [t1, tb]], K.cvD);
    poly([[t0 + 3, tb], [apx, apy + 3], [t1 - 3, tb]], K.cv);
    for (let i = 0; i < 5; i++) { const f = (i + 1) / 6; for (let y = apy + 3; y < tb; y++) { const k = (y - apy) / (tb - apy); if (hh(i, y, 30) > 0.25) Px(Math.round(apx + (t0 + 3 - apx) * k + (t1 - t0 - 6) * k * f), y, K.cvD); } }
    for (let y = apy; y < tb; y++) { const k = (y - apy) / (tb - apy); Px(Math.round(apx + (t0 - apx) * k), y, K.cvL); Px(Math.round(apx + (t0 - apx) * k) + 1, y, K.cvL); }
    for (let x = t0 + 4; x < t1 - 4; x += 3) if (hh(x, 2, 31) > 0.5) Px(x, tb - 1, K.cvDD);           // mud on the hem
    poly([[apx + 3, tb], [apx + 8, apy + 11], [apx + 18, tb]], '#1a120a');
    poly([[apx + 12, tb], [apx + 8, apy + 11], [apx + 22, tb - 2], [apx + 21, tb]], K.cvDD);
    R(apx - 1, apy - 3, 2, 4, K.wd); R(apx - 1, apy - 4, 2, 1, K.wdL);
    for (const [gx, gy] of [[t0 - 9, tb], [t1 + 7, tb]]) { for (let i = 0; i < 18; i++) { const f = i / 18; Px(Math.round(apx + (gx - apx) * f), Math.round(apy + 2 + (gy - apy - 2) * f), '#8a7a5e'); } R(gx, gy - 2, 1, 3, K.wdD); }
    // the expedition chest, brass-bound, beside the tent
    const cx0 = 168;
    R(cx0, GY - 12, 20, 12, K.wd); R(cx0, GY - 12, 20, 1, K.wdH); R(cx0, GY - 8, 20, 1, K.wdD); R(cx0 + 19, GY - 12, 1, 12, K.wdD);
    for (let x = cx0 + 1; x < cx0 + 19; x += 5) R(x, GY - 7, 1, 7, K.wdD);
    for (const bx of [cx0 + 2, cx0 + 16]) { R(bx, GY - 12, 2, 12, K.brass); Px(bx, GY - 12, K.brassH); }
    R(cx0 + 8, GY - 9, 4, 3, K.brass); Px(cx0 + 9, GY - 8, K.iron); R(cx0, GY - 1, 20, 1, '#1c120a');
    // a lamp-oil crate behind the tent, a stack of cut wood by the log
    R(84, GY - 9, 12, 9, K.wdL); R(84, GY - 9, 12, 1, K.wdH); R(84, GY - 5, 12, 1, K.wdD);
    for (let i = 0; i < 5; i++) { const y = GY - 3 - (i > 2 ? 3 : 0), x = 64 + (i % 3) * 5 + (i > 2 ? 3 : 0); ell(x, y, 2, 2, K.barkD); Px(x, y, '#8a6a48'); Px(x - 1, y, '#6a4a30'); }
    // the survey map: spread on a stump by the log, weighted with a stone, its case leaning beside
    const sx = 268;
    for (let y = GY - 9; y < GY; y++) for (let x = sx - 6; x <= sx + 6; x++) Px(x, y, x < sx - 3 ? K.barkL : x > sx + 3 ? K.barkD : K.bark);
    ell(sx, GY - 9, 7, 2, '#8a6a48'); ell(sx, GY - 9, 5, 1, '#a4845c'); Px(sx, GY - 9, '#6a4a30');
    poly([[sx - 9, GY - 10], [sx + 6, GY - 12], [sx + 9, GY - 9], [sx - 6, GY - 7]], '#d8c8a0');
    for (let i = 0; i < 6; i++) Px(sx - 6 + i * 2, GY - 9 - (i & 1), '#8a6a48');
    Px(sx - 2, GY - 10, '#9a3434'); Px(sx + 2, GY - 9, '#3a6a6a'); R(sx + 3, GY - 11, 3, 2, K.stD);
    R(sx + 8, GY - 12, 2, 12, EL.tube); R(sx + 8, GY - 13, 2, 1, EL.cap);
    // the Society's supplies, delivered to the wall: crates with the Society's stamp, a barrel, a coil of rope
    const ux = 296;
    const crate = (x, y, w, h) => { R(x, y, w, h, K.wdL); R(x, y, w, 1, K.wdH); R(x, y + h - 1, w, 1, K.wdD); R(x + w - 1, y, 1, h, K.wdD); R(x, y, 1, h, K.wdD); for (let k = 0; k < w - 2; k++) Px(x + 1 + k, y + 1 + Math.round(k * (h - 3) / (w - 2)), K.wd); };
    crate(ux, GY - 11, 13, 11); crate(ux + 13, GY - 9, 11, 9); crate(ux + 3, GY - 21, 11, 10);
    ell(ux + 8, GY - 16, 2, 2, '#2a5a58'); Px(ux + 8, GY - 16, '#6ac0b0');                      // the Society's stamp
    for (let y = GY - 14; y < GY; y++) for (let x = ux + 25; x < ux + 33; x++) Px(x, y, (y - (GY - 14)) % 5 === 0 ? K.iron : x === ux + 25 ? K.wdD : x < ux + 28 ? K.wdL : K.wd);
    ell(ux + 29, GY - 14, 4, 1, K.wdD);
    ell(ux + 18, GY - 11, 3, 2, '#8a7a5e'); ell(ux + 18, GY - 11, 1, 1, K.wdD);
    // the hanging lantern, roped from the long limb
    const lx = 190, ly = GY - 72;
    R(lx, Math.round(GY - 104), 1, ly - Math.round(GY - 104), '#6a5a44'); R(lx - 2, ly, 5, 1, K.iron); R(lx - 2, ly + 1, 5, 7, K.ironL); R(lx - 1, ly + 2, 3, 5, '#3a2a14'); R(lx - 2, ly + 8, 5, 1, K.iron);
    lanterns.push({ x: lx, y: ly + 4, hang: true });
    // the fire pit: a ring of stones, the logs, a tripod with a kettle on its chain
    const fx = FX;
    for (let i = -13; i <= 13; i += 4) { ell(fx + i, GY - 3, 2, 2, Math.abs(i) > 9 ? K.stD : K.st); Px(fx + i - 1, GY - 5, K.stL); }
    thick(fx - 8, GY - 4, fx + 7, GY - 6, 1.5, 1.5, '#2a1a10'); thick(fx - 6, GY - 7, fx + 8, GY - 3, 1.5, 1.5, '#3a2414');
    for (const [a, b] of [[-15, -1], [14, 0]]) for (let i = 0; i < 30; i++) { const f = i / 30; Px(Math.round(fx + a + (b - a) * f), Math.round(GY - 1 - 30 * f), '#3a2a1c'); }
    R(fx - 1, GY - 32, 3, 2, '#3a2a1c'); R(fx, GY - 30, 1, 10, '#4a4a52');
    R(fx - 4, GY - 20, 9, 1, '#2a2a30'); R(fx - 5, GY - 19, 11, 5, '#1e1e24'); R(fx - 4, GY - 19, 3, 3, '#3a3a44'); R(fx - 4, GY - 14, 9, 1, '#141418'); R(fx + 5, GY - 18, 3, 1, '#1e1e24');
    // the log he sits on
    for (let y = GY - 7; y < GY - 1; y++) for (let x = 224; x < 258; x++) Px(x, y, y === GY - 7 ? K.barkL : (x * 5 + y) % 11 === 0 ? K.barkD : y > GY - 3 ? K.barkD : K.bark);
    ell(258, GY - 4, 2, 3, '#8a6a48'); ell(258, GY - 4, 1, 2, '#a4845c'); Px(258, GY - 4, '#6a4a30');
    R(222, GY - 1, 40, 1, '#141008');
  }

  // ── lighting maps, in world pixels
  const FIRE_AT = () => [FX, GY - 12];
  function buildLight() {
    const N = WW * H;
    fireF = new Float32Array(N); lampF = new Float32Array(N); bay = new Float32Array(N);
    const [fx, fy] = FIRE_AT();
    const add = (arr, cx, cy, rad, pw, sy = 1.1, k = 1) => {
      for (let y = Math.max(0, Math.floor(cy - rad)); y < Math.min(H, cy + rad); y++) for (let x = Math.max(X0, Math.floor(cx - rad)); x < Math.min(X1, cx + rad); x++) {
        const d = Math.hypot(x - cx, (y - cy) * (y > cy ? 1.7 : sy)) / rad; if (d >= 1) continue;
        arr[y * WW + (x - X0)] += Math.pow(1 - d, pw) * k;
      }
    };
    add(fireF, fx, fy, 170, 1.8);
    for (const l of lanterns) add(lampF, l.x, l.y, l.hang ? 70 : 58, 2.1, 1.1, l.hang ? 0.9 : 1);
    add(lampF, 146, GY - 10, 40, 2, 1.3, 0.8);              // the lamp inside the tent, through the canvas
    for (let y = 0; y < H; y++) for (let x = 0; x < WW; x++) bay[y * WW + x] = bayerAt(x, y);
  }
  function buildWindowLight() {
    winF = new Float32Array(WW * H);
    for (const w of windows) {
      if (!w.lit) continue;
      const cx = w.x + w.w / 2, cy = w.y + w.h * 0.7, rad = 26 + w.w;
      for (let y = Math.max(0, Math.floor(cy - rad)); y < Math.min(H, cy + rad * 1.6); y++) for (let x = Math.floor(cx - rad); x < cx + rad; x++) {
        if (x < X0 || x >= X1) continue;
        const d = Math.hypot(x - cx, (y - cy) * (y > cy ? 0.75 : 1.4)) / rad; if (d >= 1) continue;
        winF[y * WW + (x - X0)] += Math.pow(1 - d, 2.2) * 0.8;
      }
    }
  }
  // which windows are lit: a few at first, three more for each boss beaten, every one once Vane is beaten
  const ajar = () => (S.vaneDown ? 0.2 : 0);
  function progress() { return { b: (S.bossDown > 0 ? 1 : 0) + (S.mothDown > 0 ? 1 : 0) + (S.vaneDown ? 1 : 0), vane: !!S.vaneDown }; }
  function applyLit() {
    const pr = progress(), key = pr.b + ':' + pr.vane;
    if (key === litKey) return false;
    litKey = key;
    const order = ['g1', 'f4', 'cf', 'g3', 'oculus', 'f0', 'g5', 't', 'f2', 'dorm286', 'f5', 'g0', 'dorm462', 'f1', 'g2', 'f3', 'g4'];
    const n = pr.vane ? order.length : Math.min(order.length, 3 + pr.b * 3);
    for (const w of windows) w.lit = order.indexOf(w.id) > -1 && order.indexOf(w.id) < n;
    buildWindowLight();
    return true;
  }

  // ── build everything for this screen size
  function ensure() {
    const key = VIEW.w + 'x' + VIEW.h;
    if (key === built) return;
    built = key; W = VIEW.w; H = VIEW.h; GY = H - 16; HB = GY - 8;
    windows = []; lanterns = []; litKey = '';
    [statCv, statX] = makeCanvas(WW, H);
    C = statX; C.save(); C.translate(-X0, 0);
    drawGround(); buildHouse(); buildCamp();
    C.restore();
    frameCv = document.createElement('canvas'); frameCv.width = W; frameCv.height = H; frameX = frameCv.getContext('2d', { willReadFrequently: true });
    buildSky(); buildLight(); applyLit(); vig = null;
    st.y = GY; if (st.mode === 'sit') st.cam = camHome();
  }
  // home: the camp and the door both in view if they fit; on narrow screens, the whole camp (the door is a button anyway)
  function camHome() { return Math.round(Math.min(258 - W / 2, 106)); }
  const camMin = () => X0 + 4, camMax = () => X1 - W - 4;

  // ── Elias seated on the log, facing the fire to his left: the in-game sprite, sitting (as at the old camp)
  function coffee(t) {
    const T = 13, lt = (t + 4) % T;
    if (lt > 5.2) return null;
    const up = lt < 0.7 ? 0 : lt < 1.5 ? ease((lt - 0.7) / 0.8) : lt < 3.9 ? 1 : lt < 4.7 ? 1 - ease((lt - 3.9) / 0.8) : 0;
    return { up, drinking: lt > 1.5 && lt < 3.9 };
  }
  function drawSitting(c, ox, oy, t) {
    const q = pen(c, ox, oy, true);
    const y0 = -10, cup = coffee(t), tip = cup && cup.drinking ? -1 : 0;
    q.r(1, -2, 5, 2, EL.trouD); q.r(5, 0, 2, 5, EL.trouD); q.r(5, 5, 4, 1, EL.bootD); q.r(5, 4, 3, 1, EL.bootD);
    q.r(-7, y0, 4, 9, EL.pack); q.r(-7, y0, 4, 3, EL.packL); q.r(-6, y0, 2, 1, EL.packH); q.r(-7, y0 + 3, 4, 1, EL.packD);
    q.p(-5, y0 + 5, EL.brassH); q.r(-7, y0 + 8, 4, 1, EL.packD); q.r(-8, y0 + 4, 1, 4, EL.packD);
    q.r(-7, y0 - 2, 4, 2, P.red); q.r(-7, y0 - 2, 4, 1, P.red2); q.p(-8, y0 - 1, '#4a1010');
    q.r(-8, y0 - 5, 2, 4, EL.tube); q.p(-7, y0 - 4, EL.tubeD); q.r(-9, y0 - 7, 2, 2, EL.tube); q.r(-10, y0 - 8, 2, 1, EL.cap);
    q.r(-3, y0 + 1, 7, 8, EL.coat); q.r(-4, y0 + 7, 7, 3, EL.coat); q.r(-4, y0 + 9, 3, 1, EL.coatD);
    q.r(3, y0 + 1, 1, 7, EL.coatL); q.p(3, y0 + 1, EL.coatH); q.r(-3, y0 + 1, 1, 6, EL.coatD);
    q.r(-3, y0 + 6, 7, 1, EL.packD); q.p(2, y0 + 6, EL.brassH); q.p(3, y0 + 3, EL.brass);
    q.r(-2, y0 + 1, 1, 5, EL.packD);
    q.r(1, -3, 6, 3, EL.trou); q.r(1, -3, 6, 1, '#3a332c'); q.p(6, -3, '#4c443a');
    q.r(5, 0, 3, 5, EL.trou); q.r(7, 0, 1, 5, EL.trouD);
    q.r(5, 4, 4, 2, EL.boot); q.r(5, 4, 4, 1, EL.bootL); q.r(8, 5, 2, 1, EL.boot); q.r(5, 6, 5, 1, '#1c120a');
    q.r(-2, y0 - 1, 5, 2, EL.scarf); q.p(2, y0 - 1, EL.scarfH); q.r(-4, y0 + 1, 3, 1, EL.scarf); q.r(-5, y0 + 2, 2, 1, EL.scarfD);
    const hy = y0 + tip;
    q.r(-1, hy - 6, 5, 5, EL.skin); q.p(4, hy - 4, EL.skin); q.p(4, hy - 3, EL.skinD); q.r(0, hy - 2, 4, 1, EL.skinD); q.p(3, hy - 6, EL.skinH);
    q.r(-1, hy - 6, 2, 4, EL.hair); q.p(-1, hy - 2, EL.hair);
    const blink = (t % 4.1) < 0.14 || (t % 9.7) < 0.12;
    if (blink) { q.r(2, hy - 4, 2, 1, EL.skinD); q.p(1, hy - 4, EL.rim); } else { q.r(2, hy - 4, 2, 1, EL.lens); q.p(3, hy - 4, EL.lensH); q.p(1, hy - 4, EL.rim); }
    q.p(2, hy - 2, '#9a5a48');
    drawHat(q, 's', hy - 4);
    q.r(2, y0 + 3, 2, 4, EL.coatD); q.r(3, y0 + 6, 3, 2, EL.coatD); q.r(6, y0 + 7, 2, 1, EL.skinD);
    const hand = cup ? [lerp(6, 4, cup.up), lerp(y0 + 7, hy - 3, cup.up)] : [6, y0 + 7];
    if (cup && cup.up > 0.15) {
      const fx2 = Math.round(hand[0]) - 1, top = Math.round(hand[1]) + 1;
      q.r(1, y0 + 1, 2, 4, EL.coat); q.p(1, y0 + 1, EL.coatL); q.r(2, y0 + 4, 2, 2, EL.coat);
      q.r(fx2, top, 2, Math.max(1, y0 + 5 - top), EL.coat); q.p(fx2 + 1, top, EL.coatL);
    } else { q.r(1, y0 + 1, 2, 5, EL.coat); q.p(1, y0 + 1, EL.coatL); q.r(2, y0 + 5, 4, 2, EL.coat); q.r(4, y0 + 6, 2, 1, EL.coatD); }
    const hx = Math.round(hand[0]), hyy = Math.round(hand[1]);
    if (cup) { const cx = hx + 1, cy = hyy - 2; q.r(cx, cy, 2, 3, '#dfe4ea'); q.r(cx, cy, 2, 1, '#5a7ab8'); q.p(cx + 1, cy + 2, '#a8b0bc'); if (!cup.drinking) q.p(cx, cy, '#3a2414'); }
    q.r(hx, hyy, 2, 2, EL.skin); q.p(hx + 1, hyy + 1, EL.skinD);
  }

  // ── the walk: a little state machine. sit → (tap) reach for a brand → turn → walk to the door → wait.
  const DOOR_STOP = DX - 30;
  function update(dt) {
    ensure();
    if (applyLit()) {}
    st.t += dt;
    const s = st;
    if (s.mode === 'reach') { if (s.t > 0.3) s.torch = 1; if (s.t > 0.55) { s.mode = 'turn'; s.t = 0; s.dir = 'r'; } }
    else if (s.mode === 'turn') { if (s.t > 0.25) { s.mode = 'walk'; s.t = 0; } }
    else if (s.mode === 'walk') {
      s.x += 62 * dt; s.ph += dt * 62 / 7;
      if (s.x >= DOOR_STOP) { s.x = DOOR_STOP; s.t = 0; if (s.entering) { s.mode = 'enter'; s.et = 0; } else { s.mode = 'wait'; s.ready = true; } }
    } else if (s.mode === 'enter') {
      // to the middle of the steps, turn to the door, it swings open, up the steps and in
      if (s.x < DX) { s.x = Math.min(DX, s.x + 56 * dt); s.ph += dt * 8; s.dir = 'r'; }
      else {
        s.dir = 'u'; s.et = (s.et || 0) + dt;
        s.door = clamp(s.et / 0.7, 0, 1);
        if (s.et > 0.45) { s.y = Math.max(HB - 10, s.y - 22 * dt); s.ph += dt * 6; }
        if (s.y <= HB - 10 + 0.01 && s.et > 1.1 && s.onIn) { const cb = s.onIn; s.onIn = null; cb(); }
      }
    }
    // the camera eases along: home while he sits, then with him, then framing the door
    const target = s.mode === 'sit' || s.mode === 'reach' || s.mode === 'turn' ? camHome() : clamp(Math.max(camHome(), s.x - W * 0.42), camMin(), camMax());
    s.cam += (target - s.cam) * (1 - Math.pow(0.04, dt));
    emit(dt);
    if (typeof Audio !== 'undefined' && Audio.update) Audio.update(dt, clamp(1 - Math.abs(s.x - FX) / 170, 0.15, 1) * 0.9);
  }
  function rise() { if (st.mode !== 'sit') return; st.mode = 'reach'; st.t = 0; st.x = SEAT - 4; st.dir = 'l'; }
  function skip() { if (st.mode === 'reach' || st.mode === 'turn' || st.mode === 'walk') { st.torch = 1; st.dir = 'r'; st.x = DOOR_STOP; st.t = 0; if (st.entering) { st.mode = 'enter'; st.et = 0; } else { st.mode = 'wait'; st.ready = true; } } }
  function enter(cb) { st.onIn = cb; st.entering = true; if (st.mode === 'sit') rise(); else if (st.mode === 'wait') { st.mode = 'enter'; st.et = 0; } }
  function reset() { Object.assign(st, { mode: 'sit', t: 0, x: SEAT, y: GY || 0, dir: 'l', ph: 0, torch: 0, door: 0, onIn: null, ready: false, et: 0, entering: false }); st.cam = W ? camHome() : 0; }

  // ── particles: sparks and smoke from the fire, smoke from a chimney, moths at the lanterns, fireflies
  function emit(dt) {
    const s = st;
    if (rnd() < dt * 9) parts.push({ k: 'spark', x: FX + (rnd() - 0.5) * 8, y: GY - 8, vx: (rnd() - 0.5) * 6, vy: -14 - rnd() * 18, life: 0.9 + rnd() * 1.2 });
    if (rnd() < dt * 3) parts.push({ k: 'smoke', x: FX + (rnd() - 0.5) * 5, y: GY - 22, vx: 2 + rnd() * 2, vy: -7 - rnd() * 3, life: 4 + rnd() * 3, s: 1 + rnd() });
    if (rnd() < dt * 1.6) parts.push({ k: 'csmoke', x: 280 + rnd() * 4, y: GY - 92 - 56, vx: 3 + rnd() * 2, vy: -4 - rnd() * 2, life: 6 + rnd() * 3, s: 2 + rnd() });
    if (s.torch && rnd() < dt * 5) parts.push({ k: 'spark', x: s.x + (s.dir === 'l' ? -7 : 7), y: s.y - 16, vx: (rnd() - 0.5) * 5, vy: -10 - rnd() * 8, life: 0.5 + rnd() * 0.5 });
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'spark') p.vx += Math.sin(G.t * 2 + p.y * 0.1) * dt * 10; if (p.k !== 'spark') p.vx += dt * 1.2; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    if (parts.length > 220) parts.splice(0, parts.length - 220);
    while (moths.length < 6) { const l = lanterns[moths.length % Math.max(1, lanterns.length)]; if (!l) break; moths.push({ l, a: rnd() * TAU, r: 4 + rnd() * 6, sp: 2 + rnd() * 3, ph: rnd() * 9 }); }
    for (const m of moths) m.a += m.sp * dt;
    while (flies.length < 8) flies.push({ x: 40 + rnd() * 220, y: GY - 60 + rnd() * 50, a: rnd() * TAU, ph: rnd() * 9 });
    for (const f of flies) { f.a += (rnd() - 0.5) * dt * 3; f.x += Math.cos(f.a) * dt * 5; f.y += Math.sin(f.a) * dt * 3; if (f.x < 20 || f.x > 300 || f.y < GY - 80 || f.y > GY - 4) f.a += Math.PI; }
  }

  // ── per-frame lighting of the visible slice
  function light(cam, t) {
    const img = frameX.getImageData(0, 0, W, H), d = img.data;
    const fl = 1 + flick(t * 1.3, 1) * 0.1 + Math.sin(t * 17) * 0.015, ll = 1 + flick(t, 6) * 0.05;
    const AR = 0.36, AG = 0.41, AB = 0.68, FR = 1.9 * fl, FG = 1.25 * fl, FB = 0.6 * fl, LR = 1.4 * ll, LG = 1.0 * ll, LB = 0.5 * ll, WR = 1.25, WG = 0.85, WB = 0.42;
    const lev = 14, off = cam - X0;
    // his torch and the open door add light that moves
    const s = st, tor = s.torch && s.mode !== 'sit' ? { x: s.x + (s.dir === 'l' ? -7 : s.dir === 'r' ? 7 : -6) - cam, y: s.y - 15, r: 62 } : null;
    const dOpen = Math.max(s.door, ajar()), door = dOpen > 0 ? { x: DX - cam, y: HB - 20, r: 70 * Math.max(dOpen, 0.45) } : null;
    for (let y = 0; y < H; y++) {
      const row = y * WW + off, vk = 0.7 + 0.3 * clamp((y - (GY - 130)) / 110, 0, 1);
      for (let x = 0; x < W; x++) {
        const j = (y * W + x) * 4;
        if (d[j + 3] === 0) continue;
        const i = row + x, f = fireF[i] || 0, l = lampF[i] || 0, w = winF[i] || 0, b = bay[i] || 0.5;
        let r = AR * vk + FR * f + LR * l + WR * w, g = AG * vk + FG * f + LG * l + WG * w, bl = AB * vk + FB * f + LB * l + WB * w;
        if (tor) { const dd = Math.hypot(x - tor.x, (y - tor.y) * 1.2) / tor.r; if (dd < 1) { const k = Math.pow(1 - dd, 1.9) * fl; r += 1.5 * k; g += 1.05 * k; bl += 0.5 * k; } }
        if (door) { const dd = Math.hypot(x - door.x, (y - door.y) * 1.4) / door.r; if (dd < 1) { const k = Math.pow(1 - dd, 2) * 0.9; r += 1.2 * k; g += 0.8 * k; bl += 0.35 * k; } }
        r = Math.floor(r * lev + b) / lev; g = Math.floor(g * lev + b) / lev; bl = Math.floor(bl * lev + b) / lev;
        d[j] = Math.min(255, d[j] * r); d[j + 1] = Math.min(255, d[j + 1] * g); d[j + 2] = Math.min(255, d[j + 2] * bl);
      }
    }
    return img;
  }

  // ── emissive things drawn after the light
  function drawWindowsLit(c, cam, t) {
    for (const w of windows) {
      if (!w.lit) continue;
      const x = Math.round(w.x - cam), y = w.y;
      if (x + w.w < -20 || x > W + 20) continue;
      const fl = 0.85 + flick(t * 0.6, w.x) * 0.1;
      const rows = w.round ? null : glassRows(w);
      if (w.round) { c.fillStyle = '#e8a050'; for (let yy = -w.h / 2; yy < w.h / 2; yy++) { const hw = Math.round(Math.sqrt(Math.max(0, (w.w / 2) ** 2 - (yy + 0.5) ** 2))); c.fillRect(x + w.w / 2 - hw, y + w.h / 2 + yy, hw * 2, 1); } }
      else for (const [yy, a, b] of rows) {
        const k = yy / w.h;
        c.fillStyle = k > 0.7 ? '#ffc070' : k > 0.35 ? '#f0a050' : '#d88440';
        c.fillRect(x + a, y + yy, b - a, 1);
        // curtains: drawn half across, darker red folds at the sides
        if (w.w > 8) { c.fillStyle = '#7a2a1a'; c.fillRect(x + a, y + yy, 2, 1); c.fillRect(x + b - 2, y + yy, 2, 1); c.fillStyle = '#5a1c12'; c.fillRect(x + a + 1, y + yy, 1, 1); }
      }
      // now and then someone crosses one particular window
      if (w.id === 'f4' || w.id === 'cf') {
        const T = w.id === 'f4' ? 17 : 23, lt = (t + (w.id === 'f4' ? 3 : 11)) % T;
        if (lt < 3.2) { const k = lt / 3.2, sx = x + Math.round(-4 + (w.w + 8) * k), sy = y + w.h - 15; c.save(); c.beginPath(); c.rect(x, y, w.w, w.h); c.clip(); c.fillStyle = '#1a0a06'; c.fillRect(sx - 2, sy, 5, 15); c.fillRect(sx - 1, sy - 4, 3, 4); c.fillRect(sx - 3, sy + 3, 7, 10); c.restore(); }
      }
      glazing({ ...w, x }, '#2a1608', c);
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x + w.w / 2, y + w.h / 2, 2, x + w.w / 2, y + w.h / 2, w.w + 12);
      g.addColorStop(0, `rgba(255,170,90,${(0.2 * fl).toFixed(3)})`); g.addColorStop(1, 'rgba(255,140,60,0)');
      c.fillStyle = g; c.fillRect(x - w.w - 12, y - 12, w.w * 3 + 24, w.h + 24);
      c.globalCompositeOperation = 'source-over';
    }
  }
  function drawLanterns(c, cam, t) {
    c.globalCompositeOperation = 'lighter';
    for (const l of lanterns) {
      const x = Math.round(l.x - cam), y = Math.round(l.y), f = flick(t * 1.4, l.x);
      c.fillStyle = f > 0 ? '#ffd27a' : '#f0b860'; c.fillRect(x - 1, y - 2, 3, 4); c.fillStyle = '#fff0c8'; c.fillRect(x, y - 1, 1, 2);
      const g = c.createRadialGradient(x, y, 1, x, y, 16); g.addColorStop(0, 'rgba(255,200,120,0.34)'); g.addColorStop(1, 'rgba(255,160,80,0)');
      c.fillStyle = g; c.fillRect(x - 16, y - 16, 32, 32);
    }
    // the tent's doorway, lit from inside
    const tx = 140 - cam, ty = GY - 2;
    c.fillStyle = 'rgba(240,150,70,0.55)';
    for (let k = 0; k < 14; k++) { const w = Math.round(k * 0.55); c.fillRect(Math.round(tx + 5 - w * 0.4 + k * 0.3), ty - 14 + k, Math.max(1, w), 1); }
    c.globalCompositeOperation = 'source-over';
    for (const m of moths) { const x = m.l.x - cam + Math.cos(m.a) * m.r, y = m.l.y + Math.sin(m.a * 1.3) * m.r * 0.6; c.fillStyle = Math.sin(m.a * 6 + m.ph) > 0 ? '#c8c0a8' : '#8a8270'; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
  }
  function drawFire(c, cam, t) {
    const fx = FX - cam, fy = GY - 5;
    for (let i = -8; i <= 8; i++) { c.fillStyle = flick(t * 2 + i, i) > 0 ? '#ff8a30' : '#c84a1c'; c.fillRect(fx + i, fy + 1, 1, 1); }
    const cols = ['#7a2410', '#c8401c', '#ee6a22', '#ffa040', '#ffd27a', '#fff4d0'];
    for (let x = -8; x <= 8; x++) {
      const base = 1 - Math.abs(x) / 9;
      const h = Math.max(0, base * 20 * (0.65 + 0.35 * Math.sin(t * 7 + x * 1.7) * Math.sin(t * 3.1 + x * 0.6)) + flick(t * 2, x * 3.1) * 2);
      for (let y = 0; y < h; y++) {
        const f = y / Math.max(1, h), core = base * (1 - f), sway = Math.round(Math.sin(t * 4 + y * 0.35) * f * 1.8);
        c.fillStyle = cols[Math.floor(clamp(core * 6.4 + bayerAt(x & 3, y & 3) * 0.9 - 0.2, 0, 5.99))];
        c.fillRect(fx + x + sway, fy - y, 1, 1);
      }
    }
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(fx, fy - 8, 2, fx, fy - 8, 44); g.addColorStop(0, `rgba(255,170,80,${(0.22 + flick(t, 2) * 0.03).toFixed(3)})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.fillRect(fx - 44, fy - 52, 88, 88);
    c.globalCompositeOperation = 'source-over';
  }
  function drawParts(c, cam, t) {
    for (const p of parts) if (p.k === 'smoke' || p.k === 'csmoke') { const a = Math.min(1, p.life / 3) * (p.k === 'csmoke' ? 0.1 : 0.13); c.fillStyle = `rgba(150,145,160,${a.toFixed(3)})`; const s = Math.round(p.s + (7 - p.life) * 0.8); c.fillRect(Math.round(p.x - cam - s / 2), Math.round(p.y - s / 2), s, s); }
    c.globalCompositeOperation = 'lighter';
    for (const p of parts) if (p.k === 'spark') { const a = Math.min(1, p.life); c.fillStyle = a > 0.6 ? '#ffd27a' : a > 0.3 ? '#ff8a30' : '#a83818'; c.fillRect(Math.round(p.x - cam), Math.round(p.y), 1, 1); }
    for (const f of flies) { const on = 0.5 + 0.5 * Math.sin(t * 1.7 + f.ph); if (on < 0.3) continue; const x = Math.round(f.x - cam), y = Math.round(f.y); c.fillStyle = `rgba(200,255,140,${(on * 0.16).toFixed(3)})`; c.fillRect(x - 1, y - 1, 3, 3); c.fillStyle = on > 0.7 ? '#eaffb0' : '#a8d870'; c.fillRect(x, y, 1, 1); }
    c.globalCompositeOperation = 'source-over';
  }
  function drawFog(c, cam, t) {
    for (let i = 0; i < 3; i++) {
      c.fillStyle = `rgba(130,140,175,${0.035 + i * 0.012})`;
      const sp = 3 + i * 2, per = 140, off = ((t * sp - cam * (0.9 + i * 0.1)) % per + per) % per;
      for (let x = -per; x < W + per; x += per) { c.beginPath(); c.ellipse(x + off, HB + 2 + i * 5, 60, 4, 0, 0, TAU); c.fill(); }
    }
  }

  // ── draw a frame
  function render(c, t) {
    ensure();
    const s = st, cam = Math.round(s.cam);
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    c.drawImage(skyCv, 0, 0);
    drawStars(c, t); drawClouds(c, t); drawMoon(c, t);
    c.drawImage(farCv, -Math.round((cam - X0) * 0.5), 0);
    // the solid world, with him and the door, lit
    frameX.clearRect(0, 0, W, H);
    frameX.drawImage(statCv, -(cam - X0), 0);
    if (Math.max(s.door, ajar()) > 0) drawDoor(frameX, -cam, Math.max(s.door, ajar()));
    const inDoor = s.mode === 'enter' && s.y < HB - 6;
    if (s.mode === 'sit') drawSitting(frameX, SEAT - cam, GY - 6, t);
    else if (!inDoor || s.door < 1) drawPlayer(frameX, Math.round(s.x - cam), Math.round(s.y), { dir: s.dir, phase: s.ph, moving: s.mode === 'walk' || (s.mode === 'enter' && (s.x < DX || s.y > HB - 10 + 0.1)), run: false, pose: null, crouch: s.mode === 'reach' }, t);
    if (inDoor && s.door >= 1) { frameX.globalAlpha = clamp((s.y - (HB - 10)) / 4, 0, 1); drawPlayer(frameX, Math.round(s.x - cam), Math.round(s.y), { dir: 'u', phase: s.ph, moving: true }, t); frameX.globalAlpha = 1; }
    frameX.putImageData(light(cam, t), 0, 0);
    c.drawImage(frameCv, 0, 0);
    // light and glass
    drawWindowsLit(c, cam, t);
    drawLanterns(c, cam, t);
    drawFire(c, cam, t);
    if (s.torch && s.mode !== 'sit' && s.y > HB - 9) drawHeldTorch(c, Math.round(s.x - cam), Math.round(s.y) + (s.mode === 'reach' ? 2 : 0), s.dir, null, t, 1, false);
    drawParts(c, cam, t);
    drawFog(c, cam, t);
    c.drawImage(fgCv, -Math.round((cam - X0) * 1.25), 0);
    if (!vig || vig.w !== W || vig.h !== H) {
      const [vc, vx] = makeCanvas(W, H), g = vx.createRadialGradient(W / 2, H * 0.6, H * 0.4, W / 2, H * 0.6, Math.max(W, H) * 0.8);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,2,8,0.6)'); vx.fillStyle = g; vx.fillRect(0, 0, W, H); vig = { c: vc, w: W, h: H };
    }
    c.drawImage(vig.c, 0, 0);
    if (G.fade > 0) { c.fillStyle = `rgba(0,0,0,${G.fade})`; c.fillRect(0, 0, W, H); }
  }

  function spots() {
    ensure();
    return {
      journal: { x: 112, y: GY - 36, w: 50, h: 34, label: 'Journal' },
      prepare: { x: 166, y: GY - 14, w: 24, h: 14, label: 'Expedition Chest' },
      map: { x: 258, y: GY - 13, w: 22, h: 13, label: 'Survey Map' },
      supply: { x: 294, y: GY - 22, w: 40, h: 22, label: 'Society Supplies' },
      descend: { x: DX - 20, y: HB - 58, w: 40, h: 58, label: 'The Hollow House' }
    };
  }
  function cssRect(sp) { const k = VIEW.scale / VIEW.dpr, cam = Math.round(st.cam); return { left: (sp.x - cam) * k, top: sp.y * k, width: sp.w * k, height: sp.h * k }; }

  return { render, update, rise, skip, enter, reset, ensure, spots, cssRect, state: () => st };
})();
