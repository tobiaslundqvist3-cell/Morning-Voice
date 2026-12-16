// ── Camp: a close view of Elias by his fire, under an old tree, the house far off ─
// Drawn on its own canvas at an integer pixel scale. Everything solid is painted in
// night colours, then lit per pixel (dithered) by the fire and the lamps; flames,
// embers, stars and fireflies are added on top as light.
const Camp = (() => {
  let cv = null, cx2 = null, W = 0, H = 0, SC = 1, CX = 0, BY = 0;
  let skyCv, skyX, staticCv, staticX, frameCv, frameX, outImg = null;
  let fireF, lampF, lanF, bay;
  const parts = [], flies = [];
  let shoot = null, lastT = 0, sparkT = 0;

  // ── pixel helpers on any ctx
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const Px = (c, x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const H2 = (x, y) => Math.floor(hash2(x, y) * 1000);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bayerAt = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  // dithered blend of two colours: k in 0..1
  const D = (c, x, y, k, a, b) => Px(c, x, y, bayerAt(x, y) < k ? b : a);
  function ellFill(c, ex, ey, rx, ry, col) { for (let y = Math.ceil(-ry); y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); R(c, ex - w, ey + y, w * 2 + 1, 1, col); } }
  function polyFill(c, pts, col) {
    let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    c.fillStyle = col;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) xs.push(a[0] + (y + 0.5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) c.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
    }
  }
  function lineThick(c, x1, y1, x2, y2, r1, r2, col) {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) + 1;
    for (let i = 0; i <= n; i++) { const f = i / n; ellFill(c, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, r1 + (r2 - r1) * f, r1 + (r2 - r1) * f, col); }
  }

  // ── a tiny sprite composer: shapes become parts, parts are outlined and shaded
  //    as cylinders lit from the fire's side (+x), then hand-placed details go on top.
  function Sprite(w, h) {
    const id = new Int16Array(w * h).fill(-1), pals = [], det = [];
    const set = (x, y, k) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) id[y * w + x] = k; };
    const api = {
      part(pal) { pals.push(pal); return pals.length - 1; },
      ell(k, ex, ey, rx, ry) { for (let y = Math.floor(ey - ry); y <= Math.ceil(ey + ry); y++) for (let x = Math.floor(ex - rx); x <= Math.ceil(ex + rx); x++) { const dx = (x - ex) / rx, dy = (y - ey) / ry; if (dx * dx + dy * dy <= 1.02) set(x, y, k); } },
      poly(k, pts) {
        let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
          const xs = [];
          for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) xs.push(a[0] + (y + 0.5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
          xs.sort((p, q) => p - q);
          for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) set(x, y, k);
        }
      },
      cap(k, x1, y1, x2, y2, r1, r2) { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2) + 1; for (let i = 0; i <= n; i++) { const f = i / n; api.ell(k, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, r1 + (r2 - r1) * f, r1 + (r2 - r1) * f); } },
      px(x, y, c) { det.push([Math.round(x), Math.round(y), c]); },
      draw(c, ox, oy) {
        // row extents per part, for cylinder shading
        const ext = new Map();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = id[y * w + x]; if (k < 0) continue; const key = k * 4096 + y; const e = ext.get(key); if (!e) ext.set(key, [x, x]); else { e[1] = x; } }
        const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? -1 : id[y * w + x];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const k = id[y * w + x]; if (k < 0) continue;
          const p = pals[k], e = ext.get(k * 4096 + y), span = Math.max(1, e[1] - e[0]), u = (x - e[0]) / span;
          let col = u > 0.72 ? p[3] : u < 0.28 ? p[1] : p[2];
          if (span < 3) col = p[2];
          const up = at(x, y - 1), dn = at(x, y + 1), lf = at(x - 1, y), rt = at(x + 1, y);
          if (up !== k && up >= 0 && up < k) col = p[1];           // tucked under a part in front
          if (dn !== k && dn > k) col = p[1];                       // a part in front, below
          if (lf !== k && lf > k) col = p[1];
          if (rt !== k && rt > k) col = p[1];
          if (up === -1 && u > 0.45) col = p[4];                    // top edge catches light
          if (rt === -1 && u > 0.5) col = p[4];                     // firelit rim
          if (lf === -1 || dn === -1) col = p[0];                   // outline on the dark sides
          if (up === -1 && u <= 0.45) col = p[1];
          c.fillStyle = col; c.fillRect(ox + x, oy + y, 1, 1);
        }
        for (const [x, y, col] of det) { c.fillStyle = col; c.fillRect(ox + x, oy + y, 1, 1); }
      }
    };
    return api;
  }

  // palettes: deep, shade, base, light, highlight
  const PL = {
    coat: ['#081c1f', '#123a3e', '#1b4f52', '#2a6e6a', '#46958a'], coatF: ['#06161a', '#0c2c30', '#143e42', '#1d5654', '#2a6e6a'],
    scarf: ['#4a1c0c', '#b8582a', '#e07d34', '#f4a060', '#ffd2a2'], skin: ['#4a2618', '#b97b5e', '#e0a985', '#f0c4a0', '#ffe2ca'],
    hair: ['#140a06', '#2e1a10', '#4a2c1e', '#62402c', '#7a5238'], hat: ['#1e1008', '#44291a', '#6a4428', '#8c5f38', '#b0804e'],
    band: ['#0e0704', '#1e120a', '#2a1810', '#3a2416', '#4a3020'], trou: ['#0a0908', '#1c1916', '#2b2622', '#3a332c', '#4c443a'],
    trouF: ['#070605', '#141210', '#201c19', '#2b2622', '#3a332c'], boot: ['#180606', '#341010', '#5a1e1e', '#7a2e28', '#a04838'],
    bootF: ['#120404', '#280c0c', '#461616', '#5a1e1e', '#7a2e28'], leather: ['#1e1008', '#4a2c18', '#6a4126', '#87573a', '#a87650'],
    steel: ['#2a3038', '#6c7688', '#b4bccb', '#dfe6f2', '#ffffff'], tin: ['#1e2228', '#525a64', '#848c96', '#b4bcc6', '#e2e8ee'],
    stone: ['#16161a', '#3a3a42', '#55555f', '#71717c', '#8c8c96']
  };

  // ── Elias, seated on the log, facing the fire. Joint positions per activity.
  const ACTS = [
    { id: 'sharpen', dur: 11 }, { id: 'eat', dur: 9 }, { id: 'warm', dur: 7 }, { id: 'gaze', dur: 5 }
  ];
  const CYCLE = ACTS.reduce((s, a) => s + a.dur, 0);
  const bladeY = x => 50.5 - (x - 26) * 0.09; // the sabre lies across his thighs
  function poseOf(act, lt, t) {
    if (act === 'sharpen') {
      const ph = lt * 1.15, s = 0.5 - 0.5 * Math.cos(ph * TAU); // stroke 0..1 along the edge
      const hx = 35 + s * 24;
      return { far: [[20, 33], [16, 43], [23, 50]], near: [[28, 33], [30 + s * 8, 44], [hx, bladeY(hx) - 2.5]], head: 'down', stone: true, sabre: 'lap', stroke: s, strokeV: Math.sin(ph * TAU) };
    }
    if (act === 'eat') {
      const ph = (lt * 0.55) % 1, up = ph < 0.35 ? ease(ph / 0.35) : ph < 0.55 ? 1 : ph < 0.85 ? 1 - ease((ph - 0.55) / 0.3) : 0;
      return { far: [[20, 33], [27, 44], [33, 42]], near: [[28, 33], [36, 41 - up * 3], [34 + up * 1, 40 - up * 15]], head: 'level', tin: [33, 42], spoon: up, chew: up > 0.9 || (ph > 0.55 && ph < 0.75 && Math.floor(t * 8) % 2 === 0) };
    }
    if (act === 'warm') {
      const br = Math.sin(t * 1.3) * 0.6;
      return { far: [[20, 33], [30, 41], [44, 39 + br]], near: [[28, 33], [37, 43], [46, 41 + br]], head: 'level', mug: [46, 41 + br] };
    }
    return { far: [[20, 33], [30, 45], [40, 49]], near: [[28, 33], [35, 46], [44, 50]], head: 'up' };
  }
  function mixPose(a, b, k) {
    const L = (p, q) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    const m = Object.assign({}, k < 0.5 ? a : b);
    m.far = a.far.map((p, i) => L(p, b.far[i])); m.near = a.near.map((p, i) => L(p, b.near[i]));
    return m;
  }
  function eliasPose(t) {
    let tt = t % CYCLE, i = 0;
    while (tt >= ACTS[i].dur) { tt -= ACTS[i].dur; i++; }
    const cur = ACTS[i], nxt = ACTS[(i + 1) % ACTS.length];
    const p = poseOf(cur.id, tt, t);
    const TR = 0.9; // blend into the next activity
    if (tt > cur.dur - TR) return Object.assign(mixPose(p, poseOf(nxt.id, 0, t), ease((tt - (cur.dur - TR)) / TR)), { act: cur.id, tr: true });
    return Object.assign(p, { act: cur.id });
  }
  const Z = 1.3, ST = 1 / Z;
  function drawElias(c, ox, oy, t) {
    const P0 = eliasPose(t), S0 = Sprite(Math.ceil(80 * Z), Math.ceil(72 * Z));
    const S = {
      part: S0.part,
      ell: (k, x, y, rx, ry) => S0.ell(k, x * Z, y * Z, rx * Z, ry * Z),
      poly: (k, pts) => S0.poly(k, pts.map(p => [p[0] * Z, p[1] * Z])),
      cap: (k, x1, y1, x2, y2, r1, r2) => S0.cap(k, x1 * Z, y1 * Z, x2 * Z, y2 * Z, r1 * Z, r2 * Z),
      px: (x, y, col) => S0.px(x * Z, y * Z, col)
    };
    const F = (ax, ay, dx, dy, col) => S0.px(Math.round(ax * Z) + dx, Math.round(ay * Z) + dy, col); // exact pixels at an anchor
    // coat skirt over the log, far leg
    const kSk = S.part(PL.coatF); S.poly(kSk, [[13, 44], [27, 46], [26, 56], [10, 57]]);
    const kFT = S.part(PL.trouF); S.cap(kFT, 24, 50, 40, 46, 4, 3.6);
    const kFS = S.part(PL.trouF); S.cap(kFS, 40, 46, 40, 59, 3.3, 2.8);
    const kFB = S.part(PL.bootF); S.poly(kFB, [[36, 58], [43, 58], [47, 62], [47, 64], [36, 64]]);
    const kT = S.part(PL.coat); S.poly(kT, [[16, 28], [29, 26], [33, 36], [33, 50], [18, 53], [14, 40]]);
    const kNT = S.part(PL.trou); S.cap(kNT, 24, 52, 43, 48, 4.4, 4);
    const kNS = S.part(PL.trou); S.cap(kNS, 43, 48, 44, 61, 3.6, 3);
    const kNB = S.part(PL.boot); S.poly(kNB, [[40, 60], [48, 60], [52, 64], [52, 66], [40, 66]]);
    if (P0.sabre === 'lap') { const k = S.part(PL.steel); S.poly(k, [[26, 49.6], [66, bladeY(66) - 1.2], [69.5, bladeY(69) - 0.4], [66, bladeY(66) + 0.5], [26, 51.2]]); }
    else { const k = S.part(PL.steel); S.poly(k, [[6, 66], [8, 66], [11, 40], [10, 40]]); } // sabre leaning on the log beside him
    const kFA = S.part(PL.coatF); S.cap(kFA, P0.far[0][0], P0.far[0][1], P0.far[1][0], P0.far[1][1], 2.9, 2.5); S.cap(kFA, P0.far[1][0], P0.far[1][1], P0.far[2][0], P0.far[2][1], 2.5, 2.1);
    const kFH = S.part(PL.skin); S.ell(kFH, P0.far[2][0], P0.far[2][1], 2, 1.8);
    if (P0.tin) { const k = S.part(PL.tin); S.poly(k, [[P0.tin[0] - 3, P0.tin[1] - 4], [P0.tin[0] + 3, P0.tin[1] - 4], [P0.tin[0] + 3, P0.tin[1] + 1], [P0.tin[0] - 3, P0.tin[1] + 1]]); }
    if (P0.mug) { const k = S.part(PL.tin); S.poly(k, [[P0.mug[0] - 2, P0.mug[1] - 5], [P0.mug[0] + 2.5, P0.mug[1] - 5], [P0.mug[0] + 2.5, P0.mug[1]], [P0.mug[0] - 2, P0.mug[1]]]); S.cap(k, P0.mug[0] + 3.4, P0.mug[1] - 4, P0.mug[0] + 3.4, P0.mug[1] - 1.5, 0.9, 0.9); }
    const breath = Math.sin(t * 1.4) > 0.3 ? 0.3 : 0;
    const kSc = S.part(PL.scarf); S.ell(kSc, 25, 27 - breath, 7.5, 3.2); S.ell(kSc, 32, 29, 2.4, 2); S.poly(kSc, [[31, 30], [34, 30], [35.5, 39], [32, 40]]);
    const up = P0.head === 'up' ? -1 : 0, dn = P0.head === 'down' ? 1 : 0;
    const hy = 19 + up + dn * 0.5;
    const kHr = S.part(PL.hair); S.poly(kHr, [[20, hy - 6], [26, hy - 7], [25, hy + 5], [21, hy + 4], [19, hy - 1]]);
    const kHd = S.part(PL.skin); S.ell(kHd, 27.5, hy, 6.4, 6.9);
        const kNo = S.part(PL.skin); S.poly(kNo, [[32.6, hy - 2 + dn], [35.6, hy + 1.2 + dn], [32.6, hy + 2 + dn]]);
    const tilt = up ? -1 : dn;
    // the hat sits low: crown snug over the head, the back pulled down over ear and nape
    const HL = 3.2; // how far down it sits
    const kFl = S.part(PL.hat); S.poly(kFl, [[18.6, hy - 6], [25.4, hy - 5.4], [25.6, hy + 2.6], [22, hy + 3.6], [19.2, hy + 2], [18.4, hy - 2]]);
    const kBr = S.part(PL.hat); S.ell(kBr, 27.5, hy - 7.5 + HL + tilt * 0.5, 12.5, 2.3);
    const kCr = S.part(PL.hat); S.poly(kCr, [[19.6, hy - 8 + HL], [33.4, hy - 8 + HL + tilt], [32.4, hy - 14 + HL + tilt], [28.5, hy - 13 + HL + tilt], [26.5, hy - 14.5 + HL + tilt], [20.6, hy - 13.5 + HL]]);
    const kBd = S.part(PL.band); S.poly(kBd, [[19.8, hy - 10.6 + HL], [33.2, hy - 10.6 + HL + tilt], [33.2, hy - 8.6 + HL + tilt], [19.8, hy - 8.6 + HL]]);
    const kNA = S.part(PL.coat); S.cap(kNA, P0.near[0][0], P0.near[0][1], P0.near[1][0], P0.near[1][1], 3, 2.6); S.cap(kNA, P0.near[1][0], P0.near[1][1], P0.near[2][0], P0.near[2][1], 2.6, 2.2);
    const kNH = S.part(PL.skin); S.ell(kNH, P0.near[2][0], P0.near[2][1], 2.1, 1.9);
    // ── details, placed as exact pixels
    const nh = P0.near[2];
    const lx = 31.2, ly = hy - 1 + dn + up * 0.5;
    // round spectacles: brass rim, turquoise lens with a glint, temple arm to the ear
    for (const [dx, dy] of [[-1, -1], [0, -2], [1, -2], [2, -1], [2, 0], [1, 1], [0, 1], [-1, 0]]) F(lx, ly, dx, dy, '#c09a48');
    F(lx, ly, 0, -1, '#5fe0c8'); F(lx, ly, 1, -1, '#3fb8a4'); F(lx, ly, 0, 0, '#3fb8a4'); F(lx, ly, 1, 0, '#2a8a7c'); F(lx, ly, 0, -1, '#c8fff6');
    if ((t % 4.3) < 0.13) { F(lx, ly, 0, -1, '#1d5654'); F(lx, ly, 1, -1, '#1d5654'); F(lx, ly, 0, 0, '#1d5654'); F(lx, ly, 1, 0, '#1d5654'); }
    for (let i = 2; i < 7; i++) F(lx, ly, -i, -1 + (i > 4 ? 0 : 0), i % 2 ? '#8a6a30' : '#b08a3e');
    // eyebrow under the brim, cheek, stubble, mouth
    F(lx, ly, -3, 2, '#c88e6e'); F(lx, ly, -2, 3, '#c88e6e');
    for (const [dx, dy] of [[-5, 6], [-3, 7], [-1, 7], [1, 6], [-4, 5], [0, 7], [2, 6], [-2, 6]]) F(lx, ly, dx, dy + dn, '#9a6a52');
    F(lx, ly, 1, 5 + dn, P0.chew ? '#5a2c22' : '#8a4a3a'); F(lx, ly, 2, 5 + dn, P0.chew ? '#e0a985' : '#7a3a2e'); F(lx, ly, 3, 4 + dn, '#b97b5e');
    F(lx, ly, 4, 2 + dn, '#ffe2ca'); // nose tip catches the fire
    // jaw and chin: a soft shadow line under the cheek, the chin catching the fire
    for (const [dx, dy] of [[-6, 4], [-6, 5], [-5, 6], [-4, 7], [-3, 8], [-2, 8], [-1, 8], [0, 8]]) F(lx, ly, dx, dy + dn, '#a8705a');
    F(lx, ly, 1, 7 + dn, '#f0b898'); F(lx, ly, 2, 7 + dn, '#d89a7c');
    for (const [dx, dy] of [[-5, 3], [-5, 4]]) F(lx, ly, dx, dy, '#6a3a26'); // sideburn under the hat
    // hat: dent, buckle, stitching round the brim, shadow on the brow
    F(27, hy - 14 + HL + tilt * 0.5, 0, 0, '#44291a'); F(27, hy - 14 + HL + tilt * 0.5, 1, 1, '#44291a');
    F(30.5, hy - 10 + HL + tilt * 0.5, 0, 0, '#d8b25a'); F(30.5, hy - 10 + HL + tilt * 0.5, 1, 0, '#f3dc8e'); F(30.5, hy - 10 + HL + tilt * 0.5, 0, 1, '#8a6a30'); F(30.5, hy - 10 + HL + tilt * 0.5, 1, 1, '#b08a3e');
    for (let x = 16; x < 40; x += 2.3) S.px(x, hy - 7.2 + HL + tilt * 0.5, '#7a5032');
    for (let y = hy - 4; y < hy + 3; y += 1.6) S.px(24.6, y, '#7a5032'); // stitching down the back flap
    for (let x = 26; x < 34; x += ST) S.px(x, hy - 5.4 + HL + tilt * 0.5, x < 28 ? '#8a5440' : '#b07454'); // brim shadow on the brow
    // scarf folds
    for (const [x, y, col] of [[31, 28, '#b8582a'], [33, 30, '#ffd2a2'], [32, 33, '#b8582a'], [34, 36, '#b8582a'], [33, 39, '#e07d34'], [22, 28, '#b8582a'], [27, 26, '#f4a060']]) S.px(x, y, col);
    // coat: lapel edge, buttons, belt and buckle, pocket flap
    for (let y = 31; y < 47; y += ST) S.px(30 + (y - 31) * 0.12, y, y < 34 ? '#46958a' : '#0c2c30');
    S.px(31.2, 37, '#d8b25a'); S.px(31.4, 42, '#d8b25a');
    for (let x = 16; x < 33.4; x += ST) S.px(x, 47 + (x < 20 ? 0.8 : 0), '#3a2214');
    F(29, 47, 0, -1, '#f3dc8e'); F(29, 47, 1, -1, '#d8b25a'); F(29, 47, 0, 0, '#b08a3e'); F(29, 47, 1, 0, '#6e5222'); F(29, 47, 2, -1, '#b08a3e'); F(29, 47, 2, 0, '#6e5222');
    for (let x = 22; x < 27; x += ST) S.px(x, 44, '#0c2c30');
    // knee crease, laces, soles
    S.px(41, 47, '#4c443a'); S.px(42, 48, '#3a332c');
    for (const y of [61, 63]) { F(45, y, 0, 0, '#a04838'); F(45, y, 1, 0, '#d8c0a0'); F(45, y, 2, 0, '#a04838'); }
    for (let x = 40; x < 52.5; x += ST) S.px(x, 66, '#140404');
    for (let x = 36; x < 47.5; x += ST) S.px(x, 64, '#0e0404');
    // cuffs
    S.px(P0.near[1][0] + (nh[0] - P0.near[1][0]) * 0.75, P0.near[1][1] + (nh[1] - P0.near[1][1]) * 0.75, '#46958a');
    // sabre: grip, knuckle-bow, a bright edge where the stone has been, the whetstone
    if (P0.sabre === 'lap') {
      for (let x = 20; x < 26; x += ST) S.px(x, 50.8 - (x - 20) * 0.06, Math.floor(x * 1.5) % 2 ? '#4a2a18' : '#7a4a2a');
      S.px(19.3, 50.8, '#d8b25a'); for (let y = 48.6; y < 52.5; y += ST) S.px(26, y, '#d8b25a'); F(26, 49, 0, 0, '#f3dc8e');
      for (let x = 22; x < 26; x += ST) S.px(x, 53 + Math.sin((x - 22) / 4 * Math.PI) * 0.6, '#b08a3e');
      const sx0 = 35 + P0.stroke * 24;
      for (let x = 28; x < 66.5; x += ST) S.px(x, bladeY(x) - 0.7, x > sx0 - 6 && x < sx0 + 1 ? '#ffffff' : '#eef2fa');
      for (let x = 28; x < 66; x += ST) S.px(x, bladeY(x) + 0.35, '#7c8698');
      const sx = nh[0], sy = nh[1] + 1.6;
      for (let x = -2.4; x <= 2.4; x += ST) { S.px(sx + x, sy, '#6a6a74'); S.px(sx + x, sy + 0.8, '#3a3a42'); }
      S.px(sx - 1.5, sy, '#9c9ca6');
    } else {
      S.px(10.6, 40, '#d8b25a'); S.px(10.3, 39, '#d8b25a'); S.px(11.2, 38.4, '#4a2a18'); S.px(11.6, 37.6, '#6a4126');
    }
    if (P0.tin) { const [tx, ty] = P0.tin; for (let x = -3; x < 3; x += ST) { S.px(tx + x, ty - 4, '#e2e8ee'); S.px(tx + x, ty - 2.2, '#c84a30'); S.px(tx + x, ty - 1.4, '#e8c060'); } F(tx, ty - 4, -1, -1, '#8a5a2a'); F(tx, ty - 4, 1, -1, '#a8642e'); F(tx, ty - 4, 2, -1, '#8a5a2a'); }
    if (P0.spoon != null) { F(nh[0], nh[1], 2, -2, '#b4bcc6'); F(nh[0], nh[1], 3, -3, '#e2e8ee'); F(nh[0], nh[1], 4, -4, '#e2e8ee'); if (P0.spoon > 0.4) F(nh[0], nh[1], 4, -5, '#a8642e'); }
    if (P0.mug) { const [mx, my] = P0.mug; for (let x = -1.6; x < 2.4; x += ST) S.px(mx + x, my - 4.6, '#4a2a14'); F(mx, my - 3, -2, 0, '#e2e8ee'); }
    S0.draw(c, ox, oy);
    return P0;
  }

  // ── the tree: roots, gnarled trunk, limbs, leaf clumps lit by moon from above
  function drawTree(c) {
    const tx = CX - 172, ty = BY - 30;
    const bark = ['#0e0a08', '#1c1410', '#2a1e16', '#3a2a1e', '#4a3626'];
    // roots
    for (const [dx, dy, l] of [[-10, 2, 14], [9, 3, 16], [-3, 4, 8]]) lineThick(c, tx, ty, tx + dx * 1.6, ty + dy + 2, 3, 1, bark[1]);
    // trunk: a leaning, twisted column
    const trunk = [];
    for (let i = 0; i <= 60; i++) { const f = i / 60; trunk.push([tx + Math.sin(f * 2.6) * 6 + f * 16, ty - f * 120, 12 - f * 6]); }
    for (const [x, y, r] of trunk) R(c, x - r, y, r * 2, 2, bark[2]);
    for (const [x, y, r] of trunk) { R(c, x + r * 0.35, y, r * 0.55, 2, bark[3]); R(c, x - r, y, r * 0.5, 2, bark[1]); Px(c, x + r - 1, y, bark[4]); }
    // bark furrows
    const rr = RNG(5);
    for (let i = 0; i < 70; i++) { const k = rr.int(4, 58), [x, y, r] = trunk[k]; const fx = x + rr.range(-r, r) * 0.8; R(c, fx, y, 1, rr.int(3, 7), bark[0]); }
    // a knot hole
    ellFill(c, trunk[30][0] - 1, trunk[30][1], 2, 3, bark[0]); Px(c, trunk[30][0] - 2, trunk[30][1] - 2, bark[3]);
    // limbs
    const top = trunk[60];
    const limbs = [];
    const limb = (x, y, a, len, r, depth) => {
      let cxl = x, cyl = y;
      for (let i = 0; i < len; i++) {
        const nx = cxl + Math.cos(a), ny = cyl + Math.sin(a);
        ellFill(c, nx, ny, r, r, bark[2]); Px(c, nx, ny - r, bark[3]);
        cxl = nx; cyl = ny; a += Math.sin(i * 0.25 + depth) * 0.04; r = Math.max(0.6, r - 0.035);
        if (depth < 3 && i > 10 && i % 13 === 0) limb(cxl, cyl, a + (i % 26 ? -0.7 : 0.6), len * 0.45, r * 0.7, depth + 1);
      }
      limbs.push([cxl, cyl, depth]);
    };
    limb(top[0], top[1] + 26, -0.26, 150, 5.4, 0);            // the great limb over Elias, toward the fire
    limb(top[0] - 2, top[1] + 8, -1.9, 50, 4, 1);           // up and back
    limb(top[0] - 3, top[1] + 36, -2.8, 50, 3.4, 2);          // to the left
    limb(top[0] + 1, top[1] + 2, -1.05, 70, 3.6, 1);           // up
    return { limbs, top };
  }
  function drawLeaves(c, limbs) {
    const g = ['#071009', '#0e1c12', '#16291a', '#1f3a24', '#2a4c2e', '#3a6040'];
    const rim = '#4a7a70';
    const rr = RNG(9);
    const clump = (x, y, r) => {
      const n = Math.round(r * r * 1.1);
      for (let i = 0; i < n; i++) {
        const a = rr() * TAU, d = Math.sqrt(rr()) * r, bx = x + Math.cos(a) * d * 1.35, by = y + Math.sin(a) * d;
        const top = (y - by) / r; // -1 bottom .. 1 top
        const k = clamp(Math.floor(2.2 + top * 2 + rr() * 1.6), 0, 5);
        const w = 2 + (rr() < 0.5 ? 1 : 0), h = 2;
        R(c, bx, by, w, h, g[k]);
        if (k >= 4 && rr() < 0.5) Px(c, bx, by - 1, rim);        // moonlit leaf edges
        if (top < -0.5 && rr() < 0.3) Px(c, bx + 1, by + 2, g[0]); // shadow under the clump
      }
    };
    // a broad canopy along the great limb and the upper boughs
    for (const [x, y, d] of limbs) { clump(x, y, 11 + rr.int(0, 5)); clump(x + rr.range(-14, 14), y + rr.range(-10, 4), 7 + rr.int(0, 4)); }
    for (let i = 0; i < 30; i++) { const f = i / 29; clump(CX - 200 + f * 215 + rr.range(-6, 6), BY - 128 - Math.sin(f * 3) * 14 + rr.range(-6, 6) - (1 - f) * 6, 10 + rr.int(0, 6)); }
    for (let i = 0; i < 14; i++) clump(CX - 230 + rr.range(0, 110), BY - 170 + rr.range(-10, 30), 12 + rr.int(0, 6));
    // drooping twigs with a few leaves, hanging toward the firelight
    for (let i = 0; i < 12; i++) {
      const x0 = CX - 150 + i * 16 + rr.range(-4, 4), y0 = BY - 122 + rr.range(-4, 8), len = rr.int(10, 24);
      for (let j = 0; j < len; j++) { const x = x0 + Math.sin(j * 0.3 + i) * 1.6, y = y0 + j; Px(c, x, y, '#1c1410'); if (j % 3 === 1) { R(c, x + 1, y, 2, 1, g[3]); Px(c, x - 1, y + 1, g[2]); } }
    }
  }

  // ── the sky: dithered bands, the Milky Way, stars, moon, far hills and the house
  function buildSky() {
    const c = skyX;
    const bands = ['#070918', '#0a0e22', '#0e132c', '#131a38', '#182042', '#1e244c', '#272854', '#322c5a', '#3e305c', '#4a345a', '#56385a'];
    const hz = BY - 58;
    for (let y = 0; y < H; y++) {
      const f = clamp(y / Math.max(1, hz), 0, 1) * (bands.length - 1), i = Math.floor(f), k = f - i;
      for (let x = 0; x < W; x++) D(c, x, y, k, bands[i], bands[Math.min(bands.length - 1, i + 1)]);
    }
    // the Milky Way: a hazy diagonal of faint dust and dense small stars
    const r = RNG(31);
    for (let i = 0; i < W * 3; i++) {
      const u = r(), x = u * W, y = hz * 0.9 - u * hz * 0.8 + (r() - 0.5) * 26 * (1 - Math.abs(u - 0.5));
      if (y < 0 || y > hz - 6) continue;
      Px(c, x, y, r.chance(0.7) ? 'rgba(120,110,170,0.25)' : 'rgba(170,160,210,0.45)');
    }
    for (let i = 0; i < W * 0.25; i++) { const x = r.int(0, W), y = r.int(0, hz - 10); Px(c, x, y, r.chance(0.6) ? '#3a3e5e' : '#5a5e80'); }
    // the moon, a waxing crescent, with a faint halo
    const mx = CX + 122, my = Math.max(18, BY - 122);
    for (let rr = 18; rr > 9; rr--) ellFill(c, mx, my, rr, rr, `rgba(140,150,200,${0.012 * (18 - rr)})`);
    ellFill(c, mx, my, 8, 8, '#e6e2cc'); ellFill(c, mx + 3, my - 2, 7, 7, '#2a2a48');
    for (const [x, y] of [[-5, 1], [-4, 4], [-6, -2], [-3, -5]]) Px(c, mx + x, my + y, '#c8c2a6');
    Px(c, mx - 7, my, '#fffbe8'); Px(c, mx - 6, my + 3, '#fffbe8');
    // far hills: three ranges of fading blue
    const hill = (base, amp, fr, col, seed) => { for (let x = 0; x < W; x++) { const h = base - amp * (0.5 + 0.5 * Math.sin(x * fr + seed) * Math.cos(x * fr * 0.37 + seed * 2)); R(c, x, h, 1, H - h, col); } };
    hill(hz - 4, 14, 0.018, '#1c1c40', 1); hill(hz + 2, 10, 0.03, '#141533', 4);
    // the Hollow House on its rise: too many towers, one leaning the wrong way
    const hx = CX + 74, hb = hz + 4;
    const sil = '#07070f';
    hill(hz + 8, 6, 0.05, '#0e0f24', 7);
    R(c, hx, hb - 26, 64, 26, sil);
    for (const [x, w, hh] of [[4, 10, 40], [24, 8, 50], [44, 12, 36]]) { R(c, hx + x, hb - hh, w, hh, sil); for (let i = 0; i < w / 2 + 2; i++) R(c, hx + x - 1 + i, hb - hh - i, w + 2 - i * 2, 1, sil); }
    for (let i = 0; i < 22; i++) R(c, hx + 58 + i * 0.45, hb - 26 - i, 7, 1, sil);
    R(c, hx + 27, hb - 60, 1, 6, sil); R(c, hx + 9, hb - 47, 1, 4, sil);
    for (let i = 0; i < 6; i++) R(c, hx + 6 + i * 10, hb - 18, 2, 3, '#0e1020');
    hill(hz + 14, 4, 0.07, '#090a18', 9);
  }

  // ── solid things, painted in night colours (the light pass warms them)
  function buildStatic() {
    const c = staticX;
    c.clearRect(0, 0, W, H);
    const hz = BY - 58;
    // ground: a meadow falling away to the hills, bare earth round the fire
    for (let y = hz + 10; y < H; y++) for (let x = 0; x < W; x++) {
      const f = clamp((y - hz - 10) / (BY - hz), 0, 1);
      const n = (H2(x, y) % 100) / 100;
      let col = f < 0.3 ? (n < 0.5 ? '#141e1c' : '#18241f') : f < 0.7 ? (n < 0.4 ? '#1a2a22' : n < 0.8 ? '#1e3026' : '#24382a') : (n < 0.35 ? '#20342a' : n < 0.75 ? '#264030' : '#2c4834');
      const dx = (x - (CX + 30)) / 66, dy = (y - (BY - 2)) / 18;
      const e = dx * dx + dy * dy;
      if (e < 1 + n * 0.25) col = n < 0.33 ? '#2a2018' : n < 0.66 ? '#33281e' : '#3c3024';
      Px(c, x, y, col);
    }
    // grass tufts, thicker toward us
    const r = RNG(12);
    for (let i = 0; i < W * 1.6; i++) {
      const x = r.int(0, W), y = r.int(hz + 14, H), f = (y - hz) / (H - hz);
      const dx = (x - (CX + 30)) / 66, dy = (y - (BY - 2)) / 18; if (dx * dx + dy * dy < 1.1) continue;
      const hgt = 1 + Math.round(f * 4 * r());
      for (let j = 0; j < hgt; j++) Px(c, x + (j > 1 ? (i % 2 ? 1 : -1) : 0), y - j, j === hgt - 1 ? '#3c5a3c' : '#2e4a32');
      if (f > 0.6 && r.chance(0.05)) { Px(c, x, y - hgt - 1, r.chance(0.5) ? '#c8b8e0' : '#e0d8a8'); } // night flowers
    }
    // pebbles in the earth
    for (let i = 0; i < 40; i++) { const x = CX + 30 + r.range(-60, 60), y = BY - 2 + r.range(-14, 14); if (r.chance(0.5)) { Px(c, x, y, '#4a4440'); Px(c, x + 1, y, '#5a544e'); } }
    const tree = drawTree(c);
    drawTent(c);
    drawLeaves(c, tree.limbs);
    // the lantern hangs from the great limb on a cord
    const lx = CX - 104, ly0 = BY - 124, ly = BY - 96;
    for (let y = ly0; y < ly - 6; y++) Px(c, lx, y, '#2a1e14');
    R(c, lx - 3, ly - 6, 7, 2, '#2a2a30'); R(c, lx - 2, ly - 8, 5, 2, '#3a3a40'); Px(c, lx, ly - 9, '#4a4a52');
    R(c, lx - 3, ly - 4, 1, 7, '#2a2a30'); R(c, lx + 3, ly - 4, 1, 7, '#2a2a30'); R(c, lx - 3, ly + 3, 7, 2, '#2a2a30');
    drawMap(c);
    drawBackpack(c);
    drawLog(c);
    drawJournal(c);
    drawFirePit(c);
    drawCrates(c);
    drawChest(c);
    // shadows thrown away from the fire
    c.fillStyle = 'rgba(0,0,0,0.35)';
    polyFill(c, [[CX - 96, BY - 9], [CX - 26, BY - 9], [CX - 40, BY + 2], [CX - 130, BY + 3]], 'rgba(0,0,0,0.34)');
    polyFill(c, [[CX + 62, BY + 2], [CX + 138, BY + 2], [CX + 150, BY + 8], [CX + 70, BY + 9]], 'rgba(0,0,0,0.3)');
  }

  function drawTent(c) {
    const x0 = CX - 214, base = BY - 12, apexX = CX - 146, apexY = BY - 92;
    const canvasC = ['#2a2418', '#4a4030', '#6a5c44', '#86765a', '#a29070'];
    // the side panel, receding to the left
    polyFill(c, [[apexX, apexY], [apexX - 36, apexY + 6], [x0, base + 2], [x0 + 22, base]], canvasC[1]);
    for (let i = 0; i < 5; i++) { const f = i / 5; lineThick(c, apexX - 36 * f, apexY + 6 * f, x0 + 22 - 22 * f + 0, base, 0.3, 0.3, canvasC[0]); }
    // the front: an A of canvas with the flaps tied back
    const L = [x0 + 26, base], Rt = [CX - 92, base + 1];
    polyFill(c, [[apexX, apexY], Rt, L], canvasC[2]);
    // panel seams and shading toward the edges
    for (let y = apexY; y < base; y++) {
      const f = (y - apexY) / (base - apexY), xl = apexX + (L[0] - apexX) * f, xr = apexX + (Rt[0] - apexX) * f;
      Px(c, xl, y, canvasC[0]); Px(c, xl + 1, y, canvasC[1]); Px(c, xr - 1, y, canvasC[3]); Px(c, xr - 2, y, canvasC[3]);
      if (y % 9 === 0) for (let x = xl + 3; x < xr - 3; x += 2) Px(c, x, y, canvasC[1]);
    }
    // the open doorway, a darker triangle; its glow is added in the light pass
    const dw = 18;
    polyFill(c, [[apexX, apexY + 14], [apexX + dw, base], [apexX - dw, base]], '#120c08');
    // flaps tied back, folded
    polyFill(c, [[apexX - 1, apexY + 14], [apexX - dw - 1, base], [apexX - dw - 8, base], [apexX - 7, apexY + 26]], canvasC[3]);
    polyFill(c, [[apexX + 1, apexY + 14], [apexX + dw + 1, base], [apexX + dw + 8, base], [apexX + 7, apexY + 26]], canvasC[1]);
    for (let y = apexY + 20; y < base; y += 3) { Px(c, apexX - dw - 4 + (y - apexY - 20) * 0.3, y, canvasC[2]); Px(c, apexX + dw + 3 - (y - apexY - 20) * 0.3, y, canvasC[0]); }
    R(c, apexX - dw - 6, base - 22, 6, 2, '#6a4126'); R(c, apexX + dw + 1, base - 22, 6, 2, '#4a2c18'); // ties
    // a patch, with stitches
    R(c, apexX + 18, base - 30, 7, 6, '#7a6a4c'); for (let i = 0; i < 7; i += 2) { Px(c, apexX + 18 + i, base - 31, canvasC[0]); Px(c, apexX + 18 + i, base - 24, canvasC[0]); }
    // ridge pole and the Society pennant
    R(c, apexX - 1, apexY - 6, 2, 8, '#3a2a1a');
    // guy ropes and pegs
    for (const [ax, ay, gx, gy] of [[apexX, apexY + 2, CX - 84, base + 6], [L[0] + 2, base - 4, x0 - 4, base + 6]]) {
      const n = Math.hypot(gx - ax, gy - ay); for (let i = 0; i < n; i += 1) Px(c, ax + (gx - ax) * i / n, ay + (gy - ay) * i / n + Math.sin(i / n * Math.PI) * 3, '#5a4a36');
      R(c, gx - 1, gy - 2, 2, 4, '#4a3626'); Px(c, gx - 1, gy - 3, '#6a5040');
    }
    // dirt at the hem
    for (let x = L[0]; x < Rt[0]; x++) if (H2(x, 3) % 3) Px(c, x, base - 1 + (H2(x, 9) % 2), '#3a3022');
  }
  function drawTentInterior(c, t) {
    // emissive: the lamp-lit inside of the tent, bedroll and a hanging lamp
    const apexX = CX - 146, base = BY - 12, top = BY - 78, dw = 18;
    for (let y = top; y < base; y++) {
      const f = (y - top) / (base - top), hw = Math.floor(dw * f);
      for (let x = -hw; x <= hw; x++) { const k = 1 - Math.abs(x) / (hw + 2); const b = 0.35 + 0.4 * k * (0.6 + 0.4 * f); D(c, apexX + x, y, b + flick(t, 3) * 0.04, '#3a2012', '#7a4a22'); }
    }
    R(c, apexX - 11, base - 5, 22, 4, '#5a1e1e'); R(c, apexX - 11, base - 5, 22, 1, '#8a3a2c'); R(c, apexX - 13, base - 4, 3, 3, '#6a2a22'); // bedroll
    R(c, apexX + 4, base - 9, 4, 4, '#4a3020'); Px(c, apexX + 5, base - 10, '#c8b8a0'); // a book on a crate
    R(c, apexX, top + 8, 1, 4, '#1a1008'); R(c, apexX - 1, top + 12, 3, 4, '#c8a060'); Px(c, apexX, top + 13, '#fff0c8');
  }
  function drawLog(c) {
    const x0 = CX - 100, x1 = CX - 26, y = BY - 23;
    const b = ['#120c08', '#24180e', '#3a2816', '#4e3820', '#5e462a'];
    for (let yy = 0; yy < 14; yy++) {
      const f = yy / 13;
      const col = f < 0.15 ? b[4] : f < 0.4 ? b[3] : f < 0.75 ? b[2] : b[1];
      R(c, x0, y + yy, x1 - x0, 1, col);
    }
    R(c, x0, y + 14, x1 - x0, 1, b[0]);
    // bark plates and moss
    const r = RNG(4);
    for (let i = 0; i < 40; i++) { const x = r.int(x0 + 2, x1 - 2), yy = r.int(2, 10); R(c, x, y + yy, r.int(2, 5), 1, b[1]); }
    for (let x = x0; x < x1 - 14; x++) if (H2(x, 1) % 3 === 0) Px(c, x, y - (H2(x, 2) % 2), '#2e4a2a');
    // the cut end facing the fire: rings
    ellFill(c, x1, y + 7, 4, 7, '#6a5236'); ellFill(c, x1, y + 7, 3, 5.5, '#8a6e48'); ellFill(c, x1, y + 7, 2, 3.8, '#6a5236'); ellFill(c, x1, y + 7, 1, 2, '#7e6442'); Px(c, x1, y + 7, '#4a3820');
    for (let i = 0; i < 3; i++) Px(c, x1 + 1 + i, y + 2 + i * 3, '#4a3820');
  }
  function drawFirePit(c) {
    const fx = CX + 30, fy = BY - 2;
    // ash bed
    ellFill(c, fx, fy, 16, 5, '#1a1614'); ellFill(c, fx, fy, 11, 3.5, '#2a2420');
    // ring of stones: back row then front row
    const st = PL.stone;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, x = fx + Math.cos(a) * 18, y = fy + Math.sin(a) * 6.2;
      const back = Math.sin(a) < 0;
      ellFill(c, x, y - 1, 3.4, 2.5, back ? st[1] : st[2]);
      Px(c, x - 1, y - 3, back ? st[2] : st[4]); Px(c, x + 1, y - 2, st[3]); Px(c, x - 2, y, st[0]);
    }
    // logs, burning in a small teepee
    lineThick(c, fx - 9, fy + 1, fx + 1, fy - 7, 1.6, 1.2, '#2a1a10');
    lineThick(c, fx + 9, fy + 1, fx - 1, fy - 7, 1.6, 1.2, '#24160e');
    lineThick(c, fx - 6, fy + 3, fx + 7, fy + 2, 1.7, 1.7, '#30200f');
    // the tripod and the kettle above the flames
    lineThick(c, fx - 18, fy + 4, fx, fy - 40, 0.7, 0.6, '#3a2816');
    lineThick(c, fx + 17, fy + 5, fx, fy - 40, 0.7, 0.6, '#2e2012');
    lineThick(c, fx + 3, fy - 5, fx, fy - 40, 0.6, 0.5, '#24180e');
    for (let y = fy - 39; y < fy - 30; y++) Px(c, fx, y, y % 2 ? '#4a4a52' : '#2a2a30');
    const kx = fx, ky = fy - 25;
    ellFill(c, kx, ky, 6, 4.5, '#2e2a2a'); ellFill(c, kx + 1, ky - 1, 4, 3, '#3e3838'); Px(c, kx + 2, ky - 3, '#5a5454');
    R(c, kx - 3, ky - 5, 6, 1, '#3e3838'); R(c, kx - 1, ky - 7, 2, 2, '#2a2626');
    lineThick(c, kx + 5, ky - 1, kx + 9, ky - 4, 0.8, 0.5, '#2e2a2a');
    ctx2arc(c, kx, ky - 6, 5);
    // a bean tin keeping warm on a flat stone
    ellFill(c, fx + 24, fy + 1, 4, 2, st[2]); R(c, fx + 22, fy - 5, 5, 5, '#848c96'); R(c, fx + 22, fy - 5, 5, 1, '#b4bcc6'); R(c, fx + 22, fy - 3, 5, 1, '#c84a30'); R(c, fx + 22, fy - 2, 5, 1, '#e8c060'); Px(c, fx + 26, fy - 4, '#525a64');
    // firewood pile beside the pit
    for (let i = 0; i < 4; i++) { const y = fy + 8 - i * 2.4, x = fx - 44 + (i % 2) * 3; R(c, x, y, 14 - i * 2, 2, i % 2 ? '#3a2816' : '#4a3420'); Px(c, x + 13 - i * 2, y, '#7e6442'); Px(c, x + 13 - i * 2, y + 1, '#6a5236'); }
  }
  function ctx2arc(c, x, y, r) { for (let a = Math.PI; a <= TAU; a += 0.15) Px(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, '#4a4a52'); } // kettle handle
  function drawBackpack(c) {
    const x = CX - 128, y = BY - 2;
    const L = PL.leather;
    R(c, x, y - 18, 16, 18, L[2]); R(c, x, y - 18, 16, 6, L[3]); R(c, x + 1, y - 18, 14, 1, L[4]); R(c, x, y - 12, 16, 1, L[1]);
    R(c, x, y - 18, 1, 18, L[1]); R(c, x + 15, y - 18, 1, 18, L[3]); R(c, x, y - 1, 16, 1, L[0]);
    for (const sx of [4, 11]) { R(c, x + sx, y - 12, 1, 9, L[1]); Px(c, x + sx, y - 8, '#d8b25a'); }
    for (let i = 1; i < 15; i += 2) Px(c, x + i, y - 13, L[1]);
    R(c, x - 2, y - 10, 2, 8, L[1]); // side pocket
    // bedroll on top
    R(c, x - 1, y - 23, 18, 5, '#7a2a22'); R(c, x - 1, y - 23, 18, 1, '#9a3e30'); R(c, x - 1, y - 19, 18, 1, '#4a1612');
    ellFill(c, x - 1, y - 21, 1, 2, '#5a1e18'); Px(c, x + 4, y - 22, L[1]); Px(c, x + 4, y - 21, L[1]); Px(c, x + 12, y - 22, L[1]); Px(c, x + 12, y - 21, L[1]);
    // map tubes leaning against it
    for (const [ox, h, col] of [[17, 26, '#d8c8a8'], [20, 22, '#bfae8c']]) { R(c, x + ox, y - h, 3, h, col); R(c, x + ox, y - h - 1, 3, 2, '#b8382a'); R(c, x + ox + 2, y - h, 1, h, '#8a7a5e'); }
  }
  function drawJournal(c) {
    const x = CX - 98, y = BY - 26;
    // an open notebook on the log, a pencil across it
    polyFill(c, [[x, y], [x + 8, y - 1], [x + 16, y], [x + 16, y + 3], [x + 8, y + 2], [x, y + 3]], '#d8c8a8');
    R(c, x + 8, y - 1, 1, 4, '#8a7a5e');
    for (let i = 0; i < 3; i++) { R(c, x + 2, y + i, 5, 1, i === 1 ? '#6a5a48' : '#a89878'); R(c, x + 10, y + i, 5, 1, '#a89878'); }
    R(c, x - 1, y + 3, 18, 1, '#4a2a18'); Px(c, x + 15, y + 3, '#7a1a1a'); Px(c, x + 15, y + 4, '#7a1a1a'); // binding, ribbon
    lineThick(c, x + 3, y - 3, x + 13, y + 2, 0.4, 0.4, '#b08a3e'); Px(c, x + 13, y + 2, '#2a2a2a');
  }
  function drawMap(c) {
    const x = CX - 166, y = BY + 3;
    polyFill(c, [[x, y], [x + 34, y - 2], [x + 38, y + 8], [x + 3, y + 10]], '#c8b890');
    for (let i = 0; i < 6; i++) Px(c, x + 6 + i * 5, y + 1 + (i % 3), '#a89870');
    // inked rooms, a red route, a question mark where the walls do not agree
    R(c, x + 8, y + 2, 6, 4, '#6a5a40'); R(c, x + 9, y + 3, 4, 2, '#c8b890'); R(c, x + 18, y + 1, 7, 5, '#6a5a40'); R(c, x + 19, y + 2, 5, 3, '#c8b890');
    for (let i = 0; i < 12; i++) Px(c, x + 12 + i, y + 6 + Math.round(Math.sin(i * 0.8)), i % 2 ? '#a83828' : '#c84a30');
    Px(c, x + 28, y + 3, '#a83828'); Px(c, x + 29, y + 2, '#a83828'); Px(c, x + 29, y + 4, '#a83828');
    // weights: two stones and a brass compass
    ellFill(c, x + 1, y + 1, 2, 1.5, '#55555f'); ellFill(c, x + 36, y + 8, 2, 1.5, '#55555f');
    ellFill(c, x + 32, y + 1, 3, 2, '#b08a3e'); ellFill(c, x + 32, y + 1, 2, 1.2, '#1e2a2a'); Px(c, x + 33, y + 1, '#c84a30');
  }
  function drawCrates(c) {
    const st = curState;
    const n = 1 + Math.min(4, st.crates || 0);
    const cr = (x, y, w, h) => {
      R(c, x, y, w, h, '#4a3420'); R(c, x, y, w, 2, '#6a4c2e'); R(c, x, y, 1, h, '#5a4028'); R(c, x + w - 1, y, 1, h, '#2e2014');
      for (let i = 3; i < h; i += 4) R(c, x + 1, y + i, w - 2, 1, '#3a2818');
      lineThick(c, x + 1, y + h - 2, x + w - 2, y + 2, 0.4, 0.4, '#3a2818');
      R(c, x + 3, y + 4, w - 6, 3, '#2e2014'); Px(c, x + w / 2, y + 5, '#6a8a80'); // stencil plate
    };
    const pos = [[CX + 132, BY - 26, 24, 20], [CX + 154, BY - 22, 20, 17], [CX + 136, BY - 44, 20, 18], [CX + 156, BY - 38, 17, 16], [CX + 143, BY - 60, 18, 16]];
    for (let i = n - 1; i >= 0; i--) cr(...pos[i]);
    // a bundle of spare torches leaning on the crates
    for (let i = 0; i < 5; i++) { const x = CX + 128 + i * 2, y = BY - 34; R(c, x, y, 1, 26, '#5a3a22'); R(c, x - 1, y - 2, 2, 3, '#2a1a10'); }
    R(c, CX + 127, BY - 18, 11, 2, '#7a5a3a');
    if (st.medic) { R(c, CX + 158, BY - 52, 10, 7, '#cfc4a8'); R(c, CX + 162, BY - 51, 2, 5, '#a83030'); R(c, CX + 160, BY - 49, 6, 1, '#a83030'); }
  }
  function drawChest(c) {
    // the expedition chest: planked, iron-banded, brass at every corner, a domed lid
    const x = CX + 62, y = BY - 34, w = 72, h = 32, lid = 13;
    const wd = ['#1c0f08', '#3a2010', '#4e2c16', '#64391e', '#7a4826'];
    // body
    R(c, x, y + lid, w, h - lid, wd[2]);
    for (let i = 0; i < 4; i++) { R(c, x, y + lid + 1 + i * 4, w, 1, wd[1]); R(c, x, y + lid + 2 + i * 4, w, 1, wd[3]); }
    for (let i = 0; i < w; i += 5) Px(c, x + i + (H2(i, 7) % 3), y + lid + 3 + (H2(i, 8) % 10), wd[1]); // grain
    // domed lid
    for (let i = 0; i < lid; i++) {
      const f = i / lid, inset = Math.round(Math.pow(1 - f, 2) * 4);
      R(c, x + inset, y + i, w - inset * 2, 1, f < 0.25 ? wd[4] : f < 0.6 ? wd[3] : wd[2]);
    }
    R(c, x, y + lid - 1, w, 2, wd[0]); R(c, x, y + lid + 1, w, 1, wd[4]);
    // iron bands over lid and body
    for (const bx of [x + 10, x + w - 14]) {
      for (let i = 0; i < h; i++) { const inset = i < lid ? Math.round(Math.pow(1 - i / lid, 2) * 4) : 0; R(c, bx, y + i, 4, 1, i < 2 ? '#3a3a40' : '#2a2a30'); Px(c, bx + 3, y + i, '#1a1a1e'); Px(c, bx, y + i, '#4a4a52'); }
      for (let i = 3; i < h; i += 6) Px(c, bx + 1, y + i, '#6a6a74'); // rivets
    }
    // brass corners
    for (const [cx0, cy0, fx, fy] of [[x, y + lid + 1, 1, 1], [x + w - 5, y + lid + 1, -1, 1], [x, y + h - 5, 1, -1], [x + w - 5, y + h - 5, -1, -1]]) {
      R(c, cx0, cy0, 5, 5, '#8a6a2a'); R(c, cx0 + (fx > 0 ? 0 : 4), cy0, 1, 5, '#d8b25a'); R(c, cx0, cy0 + (fy > 0 ? 0 : 4), 5, 1, '#f3dc8e'); Px(c, cx0 + 2, cy0 + 2, '#4a3410');
    }
    // the hasp and padlock
    const lx = x + w / 2 - 3;
    R(c, lx + 1, y + lid - 3, 4, 5, '#6e5222'); R(c, lx, y + lid + 2, 6, 7, '#b08a3e'); R(c, lx, y + lid + 2, 6, 1, '#f3dc8e'); R(c, lx + 5, y + lid + 2, 1, 7, '#6e5222');
    ellFill(c, lx + 3, y + lid + 1, 2, 2, '#4a4a52'); Px(c, lx + 2, y + lid - 1, '#7a7a84');
    Px(c, lx + 2, y + lid + 5, '#1a1208'); R(c, lx + 2, y + lid + 6, 1, 2, '#1a1208');
    // stencilled Society compass rose on the front
    const sx = x + 22, sy = y + lid + 8;
    for (let i = -3; i <= 3; i++) { Px(c, sx + i, sy, '#8a7a5e'); Px(c, sx, sy + i * 0.7, '#8a7a5e'); }
    Px(c, sx, sy - 3, '#c8b890');
    R(c, x + w - 20, y + lid + 6, 7, 1, '#8a7a5e'); R(c, x + w - 20, y + lid + 8, 5, 1, '#8a7a5e'); // "E.P." painted, worn
    // rope handle on the side, a coil of rope and a rolled map on the lid
    for (let i = 0; i < 6; i++) Px(c, x - 1 - Math.sin(i / 5 * Math.PI) * 2, y + lid + 4 + i, '#8a6a44');
    for (let i = 0; i < 3; i++) { ellFill(c, x + 46, y - 1 - i, 8 - i, 2.2, i % 2 ? '#7a5a36' : '#9a7a4e'); }
    ellFill(c, x + 46, y - 3, 3, 1, '#3a2816');
    R(c, x + 6, y - 4, 22, 4, '#d8c8a8'); R(c, x + 6, y - 4, 22, 1, '#efe2c4'); R(c, x + 6, y - 1, 22, 1, '#a89878'); ellFill(c, x + 28, y - 2, 1.5, 2, '#c8b890'); R(c, x + 14, y - 4, 2, 4, '#a83828');
    // feet
    R(c, x + 2, y + h, 6, 2, wd[0]); R(c, x + w - 8, y + h, 6, 2, wd[0]);
  }

  // ── lighting: precomputed falloff maps, a flicker scalar per frame
  const FIRE = () => [CX + 30, BY - 12], TENT = () => [CX - 146, BY - 30], LANT = () => [CX - 104, BY - 96];
  function buildLight() {
    fireF = new Float32Array(W * H); lampF = new Float32Array(W * H); lanF = new Float32Array(W * H); bay = new Float32Array(W * H);
    const [fx, fy] = FIRE(), [tx, ty] = TENT(), [lx, ly] = LANT();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const d = Math.hypot(x - fx, (y - fy) * (y > fy ? 1.7 : 1.05)) / 200; fireF[i] = d < 1 ? Math.pow(1 - d, 1.8) : 0;
      const e = Math.hypot(x - tx, (y - ty) * 1.3) / 64; lampF[i] = e < 1 ? Math.pow(1 - e, 2) : 0;
      const g = Math.hypot(x - lx, (y - ly) * 1.1) / 80; lanF[i] = g < 1 ? Math.pow(1 - g, 2.2) : 0;
      bay[i] = bayerAt(x, y);
    }
  }
  function light(t) {
    const img = frameX.getImageData(0, 0, W, H), d = img.data;
    const fl = 1 + flick(t * 1.3, 1) * 0.09 + Math.sin(t * 17) * 0.015, ll = 1 + flick(t, 6) * 0.04;
    const AR = 0.46, AG = 0.52, AB = 0.78;              // moonlight
    const FR = 1.85 * fl, FG = 1.28 * fl, FB = 0.66 * fl;  // firelight
    const LR = 1.3 * ll, LG = 0.95 * ll, LB = 0.5 * ll;  // lamps
    const lev = 14;
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      if (d[j + 3] === 0) continue;
      const f = fireF[i], l = lampF[i] * 0.8 + lanF[i] * 0.9, b = bay[i];
      let r = AR + FR * f + LR * l, g = AG + FG * f + LG * l, bl = AB + FB * f + LB * l;
      r = Math.floor(r * lev + b) / lev; g = Math.floor(g * lev + b) / lev; bl = Math.floor(bl * lev + b) / lev;
      d[j] = Math.min(255, d[j] * r); d[j + 1] = Math.min(255, d[j + 1] * g); d[j + 2] = Math.min(255, d[j + 2] * bl);
    }
    return img;
  }

  // ── emissive: the fire itself, embers, sparks, smoke, steam, stars, fireflies
  function drawFire(c, t) {
    const fx = CX + 30, fy = BY - 4;
    // glowing coals
    for (let i = -10; i <= 10; i++) { const h = flick(t * 2 + i, i) > 0 ? '#ff8a30' : '#c84a1c'; Px(c, fx + i, fy + 1 + (Math.abs(i) > 6 ? -1 : 0), Math.abs(i) < 7 ? h : '#7a2410'); if (Math.abs(i) < 5) Px(c, fx + i, fy + 2, '#a83818'); }
    for (const [x, y] of [[-6, -3], [4, -4], [-1, -6], [6, -1]]) Px(c, fx + x, fy + y, Math.sin(t * 3 + x) > 0 ? '#ffb050' : '#e06020');
    // flame tongues: layered columns, hot at the core
    const cols = ['#7a2410', '#c8401c', '#ee6a22', '#ffa040', '#ffd27a', '#fff4d0'];
    for (let x = -11; x <= 11; x++) {
      const base = 1 - Math.abs(x) / 12;
      const h = Math.max(0, base * 30 * (0.65 + 0.35 * Math.sin(t * 7 + x * 1.7) * Math.sin(t * 3.1 + x * 0.6)) + flick(t * 2, x * 3.1) * 3);
      for (let y = 0; y < h; y++) {
        const f = y / Math.max(1, h), core = base * (1 - f);
        const sway = Math.round(Math.sin(t * 4 + y * 0.35) * f * 2.2);
        const k = Math.floor(clamp(core * 6.4 + bayerAt(x, y) * 0.9 - 0.2, 0, 5.99));
        Px(c, fx + x + sway, fy - 2 - y, cols[k]);
      }
    }
    // soft glow
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(fx, fy - 10, 2, fx, fy - 10, 56);
    g.addColorStop(0, `rgba(255,170,80,${0.22 + flick(t, 2) * 0.03})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.fillRect(fx - 56, fy - 66, 112, 112);
    c.globalCompositeOperation = 'source-over';
  }
  function emit(dt, t, pose) {
    const fx = CX + 30, fy = BY - 6;
    sparkT -= dt;
    if (sparkT <= 0) { sparkT = 0.08 + rnd() * 0.25; parts.push({ k: 'spark', x: fx + (rnd() - 0.5) * 10, y: fy - 10, vx: (rnd() - 0.5) * 8, vy: -18 - rnd() * 22, life: 1.2 + rnd() * 1.4 }); }
    if (rnd() < dt * 4) parts.push({ k: 'smoke', x: fx + (rnd() - 0.5) * 6, y: fy - 30, vx: 2 + rnd() * 3, vy: -9 - rnd() * 4, life: 4 + rnd() * 3, s: 1 + rnd() });
    if (rnd() < dt * 2.5) parts.push({ k: 'steam', x: CX + 30 + 9, y: BY - 34, vx: 3 + rnd() * 2, vy: -6, life: 2.2 });
    // the sharpening stone bites: a few bright flecks on the fast part of the stroke
    if (pose && pose.act === 'sharpen' && !pose.tr && Math.abs(pose.strokeV) > 0.8 && rnd() < dt * 22) {
      const ex = CX - 80 + pose.near[2][0] * Z, ey = BY - 90 + pose.near[2][1] * Z + 2;
      parts.push({ k: 'fleck', x: ex + 2, y: ey, vx: 10 + rnd() * 20, vy: -10 - rnd() * 12, life: 0.25 + rnd() * 0.2 });
    }
    if (pose && (pose.tin || pose.mug) && rnd() < dt * 3) { const h = pose.mug || pose.tin; parts.push({ k: 'steam', x: CX - 80 + h[0] * Z, y: BY - 90 + (h[1] - 6) * Z, vx: 1 + rnd(), vy: -5, life: 1.6 }); }
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'spark') { p.vx += Math.sin(t * 2 + p.y * 0.1) * dt * 10; p.vy *= 0.995; } if (p.k === 'fleck') p.vy += 60 * dt; if (p.k === 'smoke') p.vx += dt * 1.5; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    if (parts.length > 260) parts.splice(0, parts.length - 260);
    // fireflies wander near the tree and the tall grass
    while (flies.length < 7) flies.push({ x: CX - 200 + rnd() * 220, y: BY - 80 + rnd() * 66, a: rnd() * TAU, ph: rnd() * 9 });
    for (const f of flies) { f.a += (rnd() - 0.5) * dt * 3; f.x += Math.cos(f.a) * dt * 5; f.y += Math.sin(f.a) * dt * 3; if (f.x < CX - 220 || f.x > CX + 40 || f.y < BY - 120 || f.y > BY - 4) f.a += Math.PI; }
  }
  function drawParts(c, t) {
    for (const p of parts) {
      if (p.k === 'smoke') { const a = Math.min(1, p.life / 3) * 0.13; c.fillStyle = `rgba(150,140,150,${a.toFixed(3)})`; const s = Math.round(p.s + (7 - p.life) * 0.9); c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); }
      else if (p.k === 'steam') { const a = Math.min(1, p.life) * 0.22; c.fillStyle = `rgba(230,230,240,${a.toFixed(3)})`; c.fillRect(Math.round(p.x + Math.sin(t * 3 + p.y) * 1), Math.round(p.y), 1, 2); }
    }
    c.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      if (p.k === 'spark') { const a = Math.min(1, p.life); Px(c, p.x, p.y, a > 0.6 ? '#ffd27a' : a > 0.3 ? '#ff8a30' : '#a83818'); }
      else if (p.k === 'fleck') Px(c, p.x, p.y, '#fff4d0');
    }
    for (const f of flies) {
      const on = 0.5 + 0.5 * Math.sin(t * 1.7 + f.ph);
      if (on < 0.25) continue;
      c.fillStyle = `rgba(200,255,140,${(on * 0.18).toFixed(3)})`; c.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 1, 3, 3);
      Px(c, f.x, f.y, on > 0.7 ? '#eaffb0' : '#a8d870');
    }
    c.globalCompositeOperation = 'source-over';
  }
  function drawStars(c, t) {
    const r = RNG(53), hz = BY - 60;
    for (let i = 0; i < W * 0.35; i++) {
      const x = r.int(0, W), y = r.int(0, hz), s = r(), ph = r() * 9;
      const tw = 0.5 + 0.5 * Math.sin(t * (0.6 + s) + ph);
      if (s > 0.93) { const col = tw > 0.5 ? '#f4f0ff' : '#b8c0e0'; Px(c, x, y, col); if (tw > 0.7) { Px(c, x - 1, y, '#5a6088'); Px(c, x + 1, y, '#5a6088'); Px(c, x, y - 1, '#5a6088'); Px(c, x, y + 1, '#5a6088'); } }
      else Px(c, x, y, tw > 0.75 ? '#c8d0f0' : tw > 0.35 ? '#7880a8' : '#40466a');
    }
    // now and then, a falling star
    if (!shoot && rnd() < 0.002) shoot = { x: CX + rnd() * 120, y: 10 + rnd() * 30, t: 0 };
    if (shoot) {
      shoot.t += 1 / 60; const k = shoot.t / 0.7;
      for (let i = 0; i < 10; i++) { const a = 1 - i / 10; Px(c, shoot.x + shoot.t * 160 - i * 2, shoot.y + shoot.t * 60 - i * 0.75, `rgba(240,240,255,${(a * (1 - k)).toFixed(3)})`); }
      if (k >= 1) shoot = null;
    }
  }
  function drawLamps(c, t) {
    // the hanging lantern's glass, and the house's windows on the hill
    const lx = CX - 104, ly = BY - 96, f = flick(t, 6);
    R(c, lx - 2, ly - 4, 5, 7, f > 0 ? '#ffd27a' : '#f0b860'); R(c, lx - 1, ly - 3, 3, 5, '#fff0c8');
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(lx, ly, 1, lx, ly, 16); g.addColorStop(0, 'rgba(255,200,120,0.35)'); g.addColorStop(1, 'rgba(255,160,80,0)');
    c.fillStyle = g; c.fillRect(lx - 16, ly - 16, 32, 32);
    c.globalCompositeOperation = 'source-over';
    const hx = CX + 74, hb = BY - 54;
    R(c, hx + 25, hb - 44, 2, 3, Math.sin(t * 0.4) > -0.6 ? '#f0a84a' : '#3a2010');
    R(c, hx + 47, hb - 22, 2, 3, '#3fb8a4');
    R(c, hx + 8, hb - 30, 2, 2, Math.sin(t * 0.23 + 2) > 0.3 ? '#c8803a' : '#1a1020');
  }

  // ── the hit areas for the camp's stations, in scene pixels
  function spots() {
    return {
      prepare: { x: CX + 60, y: BY - 40, w: 76, h: 44, label: 'Expedition Chest' },
      supply:  { x: CX + 128, y: BY - 62, w: 48, h: 62, label: 'Society Supplies' },
      journal: { x: CX - 102, y: BY - 32, w: 22, h: 12, label: 'Journal' },
      map:     { x: CX - 168, y: BY, w: 42, h: 14, label: 'Survey Map' },
      descend: { x: CX + 70, y: BY - 120, w: 76, h: 64, label: 'The Hollow House' }
    };
  }

  // ── public
  let curState = {}, stateKey = '';
  function ensure() {
    if (!cv) {
      cv = document.getElementById('scene');
      cx2 = cv.getContext('2d');
    }
    const dpr = window.devicePixelRatio || 1, dw = window.innerWidth * dpr, dh = window.innerHeight * dpr;
    const s = Math.max(1, Math.floor(Math.min(dh / 150, dw / 300)));
    const w = Math.ceil(dw / s), h = Math.ceil(dh / s);
    if (w === W && h === H && s === SC && cv.width === W) return false;
    W = w; H = h; SC = s;
    cv.width = W; cv.height = H;
    cv.style.width = (W * SC / dpr) + 'px'; cv.style.height = (H * SC / dpr) + 'px';
    CX = W >> 1; BY = H - 16 - Math.floor(Math.max(0, H - 170) * 0.3);
    [skyCv, skyX] = makeCanvas(W, H); [staticCv, staticX] = makeCanvas(W, H);
    frameCv = document.createElement('canvas'); frameCv.width = W; frameCv.height = H; frameX = frameCv.getContext('2d', { willReadFrequently: true });
    buildSky(); buildLight(); stateKey = '';
    flies.length = 0; parts.length = 0;
    return true;
  }
  function render(t, state) {
    ensure();
    const key = JSON.stringify(state);
    if (key !== stateKey) { stateKey = key; curState = state; buildStatic(); }
    const dt = lastT ? Math.min(0.05, t - lastT) : 0.016; lastT = t;
    // sky and stars
    cx2.drawImage(skyCv, 0, 0);
    drawStars(cx2, t);
    drawLamps(cx2, t);
    // solid scene + Elias, lit
    frameX.clearRect(0, 0, W, H);
    frameX.drawImage(staticCv, 0, 0);
    const pose = drawElias(frameX, CX - 80, BY - 90, t);
    const img = light(t);
    frameX.putImageData(img, 0, 0);
    cx2.drawImage(frameCv, 0, 0);
    // light sources and things that glow
    drawTentInterior(cx2, t);
    drawLamps(cx2, t);
    drawFire(cx2, t);
    emit(dt, t, pose);
    drawParts(cx2, t);
    // a gentle vignette so the eye settles on the fire
    if (!vig || vig.w !== W || vig.h !== H) {
      const [vc, vx] = makeCanvas(W, H); const g = vx.createRadialGradient(CX + 0, BY - 40, H * 0.35, CX, BY - 40, Math.max(W, H) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,2,8,0.55)'); vx.fillStyle = g; vx.fillRect(0, 0, W, H); vig = { c: vc, w: W, h: H };
    }
    cx2.drawImage(vig.c, 0, 0);
    if (G.fade > 0) { cx2.fillStyle = `rgba(0,0,0,${G.fade})`; cx2.fillRect(0, 0, W, H); }
  }
  let vig = null;
  // where a scene rect lands on the page, in CSS pixels
  function cssRect(sp) { const dpr = window.devicePixelRatio || 1, k = SC / dpr; return { left: sp.x * k, top: sp.y * k, width: sp.w * k, height: sp.h * k }; }
  function show(on) { ensure(); cv.style.display = on ? 'block' : 'none'; if (!on) { parts.length = 0; } }
  return { render, show, spots, cssRect, ensure };
})();
