'use strict';
// ── Door cards, 96×128: a framed window onto the room behind the door.
// The picture is the room itself: its wallpaper and floor, the furniture its kind of room keeps,
// and what waits in it (supplies, eyes in the dark, a puzzle, a pedlar, traps).

const CARD_FRAMES = {
  resource: { a: '#5a3520', b: '#93603a', c: '#2a160c', trim: P.brass2, trimD: P.brassD, gem: P.amber2 },
  risk:     { a: '#2a2a32', b: '#4a4a56', c: '#111116', trim: '#a03030', trimD: '#5a1418', gem: P.red3 },
  puzzle:   { a: '#4a4a55', b: '#6a6a78', c: '#22222a', trim: P.teal4, trimD: P.teal, gem: P.turq },
  boss:     { a: '#141418', b: '#2a2a30', c: '#000', trim: P.bone, trimD: '#6a6050', gem: P.bone2 },
  final:    { a: '#3a2a10', b: P.brass, c: '#1a1208', trim: P.brass3, trimD: P.brassD, gem: P.turq2 },
  merchant: { a: '#4a1a1e', b: '#6e2a2c', c: '#1a0808', trim: '#f0c860', trimD: '#7a5a22', gem: '#fff0a0' },
  under:    { a: '#13262a', b: '#24414a', c: '#030809', trim: '#5e9a94', trimD: '#1f3a3e', gem: '#a8e8dc' },
  passage:  { a: '#3a3226', b: '#5c5040', c: '#14100a', trim: '#a8946a', trimD: '#4e4230', gem: P.amber },
  vault:    { a: '#173a24', b: '#2e6a40', c: '#06120a', trim: '#6ae08a', trimD: '#22603a', gem: '#c8ffd8' }
};

function drawCard(ctx, c, t) {
  const kind = c.type, W = 96, H = 128, r = RNG(c.seed), F = CARD_FRAMES[kind];
  ctx.clearRect(0, 0, W, H);
  // outer frame with bevel and a little texture
  rect(ctx, 0, 0, W, H, F.c); rect(ctx, 1, 1, W - 2, H - 2, F.a); rect(ctx, 1, 1, W - 2, 1, F.b); rect(ctx, 1, 1, 1, H - 2, F.b);
  rect(ctx, W - 2, 1, 1, H - 2, F.c); rect(ctx, 1, H - 2, W - 2, 1, F.c);
  for (let i = 0; i < 200; i++) { const x = r.int(2, W - 3), y = r.int(2, H - 3); if (x > 6 && x < W - 7 && y > 6 && y < H - 16) continue; px(ctx, x, y, r.chance(0.5) ? shade(F.a, 0.15) : shade(F.a, -0.25)); }
  // the arched window
  const ix = 7, iy = 7, iw = W - 14, ih = H - 24;
  rect(ctx, ix - 1, iy + 6, iw + 2, ih - 5, F.trimD);
  for (let y = 0; y < 9; y++) { const w = Math.round(iw / 2 * Math.sqrt(1 - Math.pow((9 - y) / 9, 2))); rect(ctx, ix + iw / 2 - w - 1, iy + y - 1, w * 2 + 2, 1, F.trimD); }
  ctx.save(); ctx.beginPath(); ctx.moveTo(ix, iy + 9); ctx.quadraticCurveTo(ix, iy, ix + iw / 2, iy); ctx.quadraticCurveTo(ix + iw, iy, ix + iw, iy + 9);
  ctx.lineTo(ix + iw, iy + ih); ctx.lineTo(ix, iy + ih); ctx.closePath(); ctx.clip();
  drawCardScene(ctx, c, ix, iy, iw, ih, r, t);
  ctx.restore();
  for (let y = iy + 9; y < iy + ih; y++) { px(ctx, ix - 1, y, F.trim); px(ctx, ix + iw, y, F.trimD); }
  rect(ctx, ix - 1, iy + ih, iw + 2, 1, F.trim);
  for (const [cx, cy] of [[2, 2], [W - 6, 2], [2, H - 6], [W - 6, H - 6]]) { rect(ctx, cx, cy, 4, 4, F.trimD); rect(ctx, cx + 1, cy + 1, 2, 2, F.trim); }
  rect(ctx, W / 2 - 4, 1, 8, 6, F.trimD); rect(ctx, W / 2 - 3, 2, 6, 4, F.trim); rect(ctx, W / 2 - 1, 3, 2, 2, F.gem);
  // small plate with the kind's emblem
  rect(ctx, W / 2 - 9, H - 15, 18, 13, F.c); rect(ctx, W / 2 - 8, H - 14, 16, 11, shade(F.a, -0.3)); rect(ctx, W / 2 - 8, H - 14, 16, 1, F.trimD);
  drawEmblem(ctx, kind, W / 2 - 4, H - 13, F);
  for (const xx of [12, 24, W - 26, W - 14]) rect(ctx, xx, H - 10, 2, 2, F.trimD);
  if (kind === 'risk') for (let i = 0; i < 3; i++) for (let j = 0; j < 11; j++) px(ctx, W - 5 + (j >> 2) - i, 34 + j * 3 + i * 2, '#0a0a0e'); // claw marks on the frame
}

// ── shared pieces ────────────────────────────────────────────────────────────────
// darkness closing in from the edges, leaving a pool of light at (lx, ly)
function cardDark(ctx, x, y, w, h, lx, ly, rad, a, tint) {
  const g = ctx.createRadialGradient(lx, ly, rad * 0.12, lx, ly, rad);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, `rgba(${tint || '0,0,0'},${a * 0.55})`); g.addColorStop(1, `rgba(${tint || '0,0,0'},${a})`);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function cardGlow(ctx, x, y, w, h, lx, ly, rad, rgb, a) {
  const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, rad);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
// the back wall of a house room: wallpaper, wainscot, skirting
function cardWall(ctx, x, y, w, wh, A, r) {
  const [w0, w1] = A.wall;
  rect(ctx, x, y, w, wh, w0);
  for (let xx = 2; xx < w; xx += 7) { rect(ctx, x + xx, y, 2, wh - 12, w1); for (let yy = 3; yy < wh - 14; yy += 7) px(ctx, x + xx + 4, y + yy, shade(w1, 0.15)); }
  rect(ctx, x, y + wh - 12, w, 1, shade(A.trim, 0.35));                        // dado rail
  rect(ctx, x, y + wh - 11, w, 11, shade(A.trim, -0.1));                       // wainscot
  for (let xx = 2; xx < w - 6; xx += 12) { rect(ctx, x + xx, y + wh - 9, 9, 6, shade(A.trim, -0.3)); rect(ctx, x + xx, y + wh - 9, 9, 1, shade(A.trim, 0.2)); }
  rect(ctx, x, y + wh - 2, w, 2, shade(A.trim, -0.45));                        // skirting
}
// the floor, laid out toward you
function cardFloor(ctx, x, y, w, h, kind, r) {
  const B = {
    parquet: ['#6a4428', '#7c5232', '#563620'], carpet: ['#4a1e2c', '#5a2838', '#3a1622'], checker: ['#c8bc9c', '#2a2420', '#8a7e64'],
    boards: ['#6e4a2c', '#7e5834', '#4e321e'], stone: ['#4a4a55', '#55555f', '#3a3a44'], tile: ['#2e5a56', '#3a6c66', '#1e3e3c'],
    flags: ['#3a3632', '#46413c', '#2a2622'], earth: ['#1a1612', '#221c16', '#100c0a']
  }[kind] || ['#4a3a2a', '#5a4632', '#3a2a1c'];
  rect(ctx, x, y, w, h, B[0]);
  if (kind === 'parquet') { for (let yy = 0; yy < h; yy += 4) for (let xx = ((yy / 4) % 2) * 4 - 4; xx < w; xx += 8) { rect(ctx, x + xx, y + yy, 4, 4, B[1]); rect(ctx, x + xx, y + yy + 3, 8, 1, B[2]); } }
  else if (kind === 'carpet') { rect(ctx, x + 4, y + 3, w - 8, h, B[1]); rect(ctx, x + 6, y + 5, w - 12, h, B[0]); for (let xx = 8; xx < w - 8; xx += 6) px(ctx, x + xx, y + 4, P.brass); }
  else if (kind === 'checker') { for (let yy = 0, i = 0; yy < h; yy += 5, i++) for (let xx = 0, j = 0; xx < w; xx += 7, j++) if ((i + j) % 2) rect(ctx, x + xx, y + yy, 7, 5, B[1]); }
  else if (kind === 'boards') { for (let yy = 0; yy < h; yy += 4) { rect(ctx, x, y + yy + 3, w, 1, B[2]); for (let xx = r.int(0, 10); xx < w; xx += 18) rect(ctx, x + xx, y + yy, 1, 3, B[2]); } }
  else if (kind === 'tile') { for (let yy = 0; yy < h; yy += 4) for (let xx = 0; xx < w; xx += 4) if (((xx + yy) / 4) % 2) rect(ctx, x + xx, y + yy, 4, 4, B[1]); }
  else { for (let yy = 0; yy < h; yy += 6) for (let xx = ((yy / 6) % 2) * 5 - 5; xx < w; xx += 10) { rect(ctx, x + xx, y + yy, 9, 5, r.chance(0.5) ? B[1] : B[0]); rect(ctx, x + xx, y + yy + 5, 10, 1, B[2]); } }
  rect(ctx, x, y, w, 1, 'rgba(0,0,0,0.5)');
}
function cardCandle(ctx, x, y, t, seed) { rect(ctx, x, y, 1, 3, P.paper); drawFlame(ctx, x + 0.5, y, 0.6, t, seed); }
function cardBook(ctx, x, y, h, r) { rect(ctx, x, y + (6 - h), 2, h, r.pick(['#7a2228', '#2a4a6a', '#3c6a3a', '#6a5a2a', '#4a2a5a', '#8a6a3a'])); }
function cardEyes(ctx, x, y, t, k, col) {
  if (Math.sin(t * 0.9 + k * 2.1) < -0.92) return; // a blink
  px(ctx, x, y, col || P.red3); px(ctx, x + 3, y, col || P.red3);
}

// the things a kind of room keeps against its back wall; floor is the wall's foot line
function cardFurnish(ctx, arch, x, y, w, floor, r, t) {
  const R = (a, b, ww, hh, c) => rect(ctx, x + a, y + b, ww, hh, c);
  const fy = floor - y; // floor line within the scene
  if (arch === 'library') {
    for (const sx of [2, w - 30]) {
      R(sx, fy - 40, 28, 40, P.woodD); R(sx + 1, fy - 39, 26, 38, '#1a0e08');
      for (let sh = 0; sh < 5; sh++) { const by = fy - 38 + sh * 8; for (let bx = 1; bx < 26; bx += 2) if (r.chance(0.85)) cardBook(ctx, x + sx + bx, y + by, r.int(4, 6), r); R(sx + 1, by + 6, 26, 1, P.wood2); }
    }
    R(31, fy - 36, 1, 36, P.wood3); R(36, fy - 36, 1, 36, P.wood3); for (let i = 0; i < 6; i++) R(31, fy - 33 + i * 6, 6, 1, P.wood3); // ladder
    R(w / 2 + 6, fy - 6, 10, 6, P.wood2); R(w / 2 + 7, fy - 9, 8, 3, P.paper); R(w / 2 + 8, fy - 9, 1, 3, P.paperD);           // a stack of loose books
  } else if (arch === 'dining') {
    R(w / 2 - 6, fy - 30, 12, 16, P.brassD); R(w / 2 - 5, fy - 29, 10, 14, '#2a1410'); R(w / 2 - 3, fy - 27, 6, 6, '#6a2a2a'); // portrait
    R(6, fy - 2, w - 12, 4, P.paper); R(6, fy + 2, w - 12, 6, P.paperD); R(8, fy + 8, 2, 8, P.woodD); R(w - 10, fy + 8, 2, 8, P.woodD); // long table
    for (const cx of [14, w / 2, w - 16]) { R(cx - 1, fy - 8, 2, 6, P.brass); R(cx - 4, fy - 8, 8, 1, P.brass); for (const dx of [-4, 0, 3]) cardCandle(ctx, x + cx + dx, y + fy - 11, t, cx + dx); }
    for (const cx of [18, 34, 50, 66]) { R(cx, fy - 10, 6, 10, P.wood); R(cx + 1, fy - 9, 4, 1, P.wood3); }          // chair backs
  } else if (arch === 'study') {
    R(6, fy - 32, 26, 18, P.paper); R(7, fy - 31, 24, 16, '#d8c8a0'); for (let i = 0; i < 5; i++) R(9 + i * 4, fy - 28 + (i % 2) * 4, 3, 1, P.red2); R(18, fy - 26, 1, 8, P.paperD); // a pinned map
    R(w - 28, fy - 12, 26, 3, P.wood3); R(w - 28, fy - 9, 26, 9, P.wood); R(w - 26, fy - 7, 8, 5, P.woodD); R(w - 12, fy - 7, 8, 5, P.woodD); // desk
    for (let i = 0; i < 4; i++) R(w - 26 + i * 3, fy - 14 - (i % 2), 5, 2, i % 2 ? P.paper : P.paperD);                       // papers
    R(w - 8, fy - 20, 1, 8, P.brass); R(w - 11, fy - 22, 6, 2, '#2e6a4a'); cardCandle(ctx, x + w - 8, y + fy - 25, t, 3);   // lamp
    ellipse(ctx, x + 40, y + fy - 8, 6, 6, '#2a5a7a'); R(37, fy - 10, 4, 3, '#4a8a4a'); R(39, fy - 2, 2, 2, P.brassD); R(36, fy, 8, 1, P.brassD); // globe
  } else if (arch === 'nursery') {
    R(6, fy - 30, 14, 16, '#0a1430'); R(6, fy - 30, 14, 1, P.paper); R(12, fy - 30, 1, 16, P.paper); R(6, fy - 23, 14, 1, P.paper); px(ctx, x + 9, y + fy - 27, '#e8e4cf'); // window
    R(w - 34, fy - 14, 30, 2, P.paper); for (let i = 0; i < 8; i++) R(w - 33 + i * 4, fy - 12, 1, 12, P.paper); R(w - 34, fy - 2, 30, 2, P.paper); // the cot
    R(26, fy - 10, 10, 5, P.wood3); R(34, fy - 14, 4, 6, P.wood3); px(ctx, x + 36, y + fy - 13, P.ink); R(25, fy - 4, 14, 2, P.wood2);  // rocking horse
    R(40, fy - 4, 4, 4, P.red3); R(44, fy - 3, 3, 3, '#2a6a9a'); R(42, fy - 7, 3, 3, P.brass2);                                  // blocks
  } else if (arch === 'gallery') {
    for (const [fx, fw, fh, col] of [[4, 18, 22, '#3a4a2a'], [w / 2 - 10, 20, 26, '#4a2a2a'], [w - 22, 18, 22, '#2a3a5a']]) {
      R(fx, fy - fh - 8, fw, fh, P.brassD); R(fx + 1, fy - fh - 7, fw - 2, fh - 2, P.brass); R(fx + 2, fy - fh - 6, fw - 4, fh - 4, col);
      R(fx + fw / 2 - 2, fy - fh - 3, 4, 5, shade(col, 0.4)); R(fx + fw / 2 - 3, fy - fh + 3, 6, 8, shade(col, 0.2));
    }
    R(w / 2 - 4, fy - 2, 8, 12, P.stone2); R(w / 2 - 3, fy - 14, 6, 12, P.stone3); R(w / 2 - 2, fy - 18, 4, 4, P.stone3);       // a bust on a plinth
  } else if (arch === 'conserv') {
    for (const wx of [4, w / 2 - 9, w - 22]) { R(wx, fy - 40, 18, 36, '#0a1a30'); for (let i = 0; i < 3; i++) R(wx, fy - 40 + i * 12, 18, 1, '#5a6a6a'); R(wx + 9, fy - 40, 1, 36, '#5a6a6a'); }
    ellipse(ctx, x + w / 2 + 3, y + fy - 33, 3, 3, '#e8e4cf');
    for (const px0 of [10, w - 14]) { R(px0 - 3, fy - 4, 8, 6, '#8a4a2a'); for (let i = 0; i < 6; i++) { R(px0 + Math.round(Math.cos(i) * (3 + i)), fy - 8 - i * 2, 4, 2, i % 2 ? '#2a6a3a' : '#3a8a4a'); } }
  } else if (arch === 'cellar') {
    R(4, fy - 34, 30, 34, P.woodD); for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) { ellipse(ctx, x + 8 + xx * 6, y + fy - 30 + yy * 6, 2, 2, '#0a0806'); px(ctx, x + 8 + xx * 6, y + fy - 30 + yy * 6, r.chance(0.6) ? '#3a6a3a' : '#6a1a2a'); }
    for (const [bx, by] of [[w - 22, 0], [w - 38, 0], [w - 30, -13]]) { R(bx, fy - 13 + by, 13, 13, P.wood2); R(bx, fy - 10 + by, 13, 1, P.iron2); R(bx, fy - 4 + by, 13, 1, P.iron2); R(bx + 1, fy - 13 + by, 2, 13, P.wood3); }
  } else if (arch === 'bedroom') {
    R(6, fy - 36, 2, 36, P.woodD); R(w - 30, fy - 36, 2, 36, P.woodD); R(6, fy - 36, w - 34, 4, P.cloth); R(8, fy - 32, 4, 20, P.clothD); R(w - 36, fy - 32, 4, 20, P.clothD); // four-poster
    R(10, fy - 14, w - 42, 8, P.paper); R(10, fy - 6, w - 42, 6, P.cloth); R(12, fy - 16, 10, 4, P.bone2);
    R(w - 24, fy - 34, 20, 34, P.wood); R(w - 23, fy - 33, 8, 32, P.wood2); R(w - 13, fy - 33, 8, 32, P.wood2); px(ctx, x + w - 15, y + fy - 18, P.brass2); px(ctx, x + w - 13, y + fy - 18, P.brass2); // wardrobe
  } else { // parlor
    R(4, fy - 38, 12, 38, P.woodD); R(5, fy - 37, 10, 10, P.wood2); ellipse(ctx, x + 10, y + fy - 32, 3, 3, P.paper); R(10, fy - 33, 1, 2, P.ink); R(7, fy - 24, 6, 14, '#1a0e08');
    R(8, fy - 18 + Math.round(Math.sin(t * 2) * 2), 1, 6, P.brass2);                                                          // the clock and its pendulum
    R(22, fy - 14, 40, 6, '#3a5a3a'); R(20, fy - 10, 44, 8, '#2e4a2e'); R(22, fy - 2, 2, 2, P.woodD); R(60, fy - 2, 2, 2, P.woodD); R(24, fy - 12, 36, 1, '#4a6a4a'); // the sofa
    R(w - 16, fy - 30, 12, 14, P.brassD); R(w - 15, fy - 29, 10, 12, '#2a2440');                                              // a small painting
  }
}
function cardRoom(ctx, c, x, y, w, h, r, t) {
  const A = ARCH[c.arch] || ARCH.parlor, wh = Math.round(h * 0.55);
  cardWall(ctx, x, y, w, wh, A, r);
  cardFloor(ctx, x, y + wh, w, h - wh, A.floor, r);
  if (c.arch !== '_none') cardFurnish(ctx, c.arch, x, y, w, y + wh, r, t);
  return y + wh;
}

// ── the scenes ───────────────────────────────────────────────────────────────────
function drawCardScene(ctx, c, x, y, w, h, r, t) {
  if (c.landmark && typeof drawLandmarkCard === 'function') return drawLandmarkCard(ctx, c, x, y, w, h, r, t);
  const kind = c.type;
  if (kind === 'resource') {
    // the room, warmly lit, with the supplies set out in front
    const fl = cardRoom(ctx, c, x, y, w, h, r, t);
    const sx = x + w / 2, sy = y + 22;
    cardDark(ctx, x, y, w, h, sx, fl, 70, 0.7);
    cardGlow(ctx, x, y, w, h, sx, sy + 10, 46, '240,168,74', 0.32);
    rect(ctx, sx - 3, sy + 4, 7, 1, P.brassD); rect(ctx, sx, sy, 1, 4, P.brassD); drawFlame(ctx, sx + 0.5, sy, 1, t, 9); // a wall sconce
    const gy = y + h - 4, flip = r.chance(0.5);
    if (flip) { ctx.save(); ctx.translate(2 * x + w, 0); ctx.scale(-1, 1); }
    // crates with a bundle of torches, a flask, flints and a camphor tin
    rect(ctx, x + 4, gy - 16, 18, 16, '#6e5234'); rect(ctx, x + 4, gy - 16, 18, 2, '#8a6a44'); rect(ctx, x + 5, gy - 9, 16, 1, '#4a3622'); rect(ctx, x + 12, gy - 14, 1, 13, '#4a3622');
    rect(ctx, x + 8, gy - 27, 13, 11, '#5e4630'); rect(ctx, x + 8, gy - 27, 13, 2, '#7a5c3a');
    for (let i = 0; i < 5; i++) { rect(ctx, x + w - 30 + i * 3, gy - 20 + (i % 2), 2, 18, P.wood3); rect(ctx, x + w - 30 + i * 3, gy - 23 + (i % 2), 2, 4, '#2a1a12'); }
    rect(ctx, x + w - 31, gy - 12, 16, 2, P.red);
    drawIcon(ctx, 'oil', x + w - 16, gy - 15, t, true);
    drawIcon(ctx, 'stone', x + 22, gy - 12, t);
    drawIcon(ctx, 'camphor', x + 9, gy - 40, t);
    drawIcon(ctx, 'torch', x + w / 2 - 4, gy - 13, t, true);
    if (flip) ctx.restore();
  } else if (kind === 'risk') {
    // the same kind of room, but dark and red, with things watching from it and treasure on the floor
    const fl = cardRoom(ctx, c, x, y, w, h, r, t);
    const cx = x + w / 2 + r.int(-8, 8), cy = y + h - 22;
    for (let i = 0; i < 4; i++) { const sx = x + 10 + i * 4; for (let j = 0; j < 10; j++) px(ctx, sx + (j >> 2), y + 20 + j * 2, '#0a0406'); } // claw marks
    cardDark(ctx, x, y, w, h, cx, cy, 52, 0.93, '20,2,4');
    cardGlow(ctx, x, y, w, h, cx, cy, 22, '192,74,63', 0.3);
    // the lure: a curio and an open chest in the only light
    rect(ctx, cx - 9, cy - 4, 18, 9, '#4a1a10'); rect(ctx, cx - 9, cy - 9, 18, 5, '#6a2a1a'); rect(ctx, cx - 8, cy - 5, 16, 2, P.brass2);
    for (let i = 0; i < 4; i++) px(ctx, cx - 6 + i * 4, cy - 6, '#ffe9bf');
    drawIcon(ctx, r.pick(['locket', 'wren', 'astrolabe']), cx + 6, cy - 2, t, true);
    // eyes in the dark, and one shape nearer than the rest
    const eyes = [[x + 8, y + 40], [x + w - 14, y + 30], [x + w - 10, y + 64], [x + 14, y + 74], [x + w / 2 - 2, y + 18]];
    eyes.forEach(([ex, ey], k) => cardEyes(ctx, ex, ey, t, k));
    const hx = x + (cx > x + w / 2 ? 14 : w - 22), hy = y + h - 34;
    rect(ctx, hx, hy, 9, 18, '#050203'); rect(ctx, hx + 1, hy - 6, 7, 7, '#050203'); rect(ctx, hx - 2, hy + 4, 2, 10, '#050203'); rect(ctx, hx + 9, hy + 4, 2, 10, '#050203');
    cardEyes(ctx, hx + 2, hy - 3, t, 7, '#ff6a50');
    if (Math.sin(t * 2) > 0.6) px(ctx, cx - 3, cy - 10, '#fff');
  } else if (kind === 'puzzle') {
    // the small kept room: green silk and gilt, a marble floor with a brass star, the mechanism on its plinth
    const wh = Math.round(h * 0.42), cx = x + w / 2;
    rect(ctx, x, y, w, wh, '#0f2e2b');
    for (let xx = 0; xx < w; xx += 8) for (let yy = 4; yy < wh - 12; yy += 8) { const o = ((yy / 8) % 2) * 4; rect(ctx, x + xx + o + 1, y + yy, 3, 4, '#17423d'); px(ctx, x + xx + o + 2, y + yy + 1, '#8a6a2e'); }
    rect(ctx, x, y + 2, w, 2, '#6e5222'); rect(ctx, x, y + 3, w, 1, '#d8b25a');
    rect(ctx, x, y + wh - 12, w, 12, '#3a1a10'); rect(ctx, x, y + wh - 12, w, 1, '#8a6a2e');
    for (let xx = 2; xx < w - 6; xx += 12) { rect(ctx, x + xx, y + wh - 9, 9, 6, '#5a2e1a'); rect(ctx, x + xx + 4, y + wh - 7, 2, 1, '#b08a3e'); }
    // floor
    const fy = y + wh, fh = h - wh, scx = cx, scy = fy + fh * 0.48;
    for (let yy = 0; yy < fh; yy++) for (let xx = 0; xx < w; xx++) {
      const sq = ((Math.floor(xx / 10) + Math.floor(yy / 8)) & 1), dx = x + xx - scx, dy = (fy + yy - scy) * 1.5, rr = Math.hypot(dx, dy), an = Math.atan2(dy, dx);
      let c = sq ? '#16231d' : '#1b2b25';
      if (xx % 10 === 9 || yy % 8 === 7) c = '#0e1714';
      const st = 26 * (0.3 + 0.7 * Math.pow(Math.abs(Math.cos(an * 4)), 6));
      if (rr < st) c = Math.cos(an * 8) > 0 ? '#a8946a' : '#86744e';
      if (Math.abs(rr - 30) < 0.7) c = '#b08a3e';
      px(ctx, x + xx, fy + yy, c);
    }
    // candelabras in the back corners, lit
    for (const lx of [x + 6, x + w - 7]) { rect(ctx, lx, fy - 12, 1, 14, P.brass); rect(ctx, lx - 3, fy - 12, 7, 1, P.brass); for (const d0 of [-3, 0, 3]) cardCandle(ctx, lx + d0, fy - 15, t, lx + d0); }
    // the sealed chest against the back wall
    rect(ctx, cx - 7, fy - 6, 14, 9, '#3a2050'); rect(ctx, cx - 7, fy - 9, 14, 4, '#5a3a7a'); rect(ctx, cx - 4, fy - 9, 1, 12, P.brass); rect(ctx, cx + 3, fy - 9, 1, 12, P.brass); rect(ctx, cx - 1, fy - 5, 2, 3, P.brass2);
    // the plinth
    const py = scy + 4;
    rect(ctx, cx - 14, py - 6, 28, 10, '#2e423a'); rect(ctx, cx - 14, py - 6, 28, 1, '#d8b25a'); rect(ctx, cx - 14, py + 4, 28, 6, '#1c2a25'); rect(ctx, cx - 14, py + 4, 28, 1, '#d8b25a');
    if (c.puzzle === 'cipher') {
      rect(ctx, cx - 10, py - 18, 20, 13, '#4a2414'); rect(ctx, cx - 10, py - 22, 20, 5, '#5a2e1a'); rect(ctx, cx - 9, py - 22, 18, 1, '#8a4a2a');
      for (const xx of [-10, 9]) rect(ctx, cx + xx, py - 22, 1, 17, '#b08a3e'); rect(ctx, cx - 10, py - 17, 20, 1, '#d8b25a');
      for (let i = 0; i < 4; i++) { rect(ctx, cx - 8 + i * 4 + (i > 1 ? 1 : 0), py - 14, 3, 5, '#1a0e08'); px(ctx, cx - 7 + i * 4 + (i > 1 ? 1 : 0), py - 12, '#f3dc8e'); }
    } else if (c.puzzle === 'board') {
      rect(ctx, cx - 1, py - 10, 2, 5, '#b08a3e');
      rect(ctx, cx - 12, py - 28, 24, 18, '#1c2422'); rect(ctx, cx - 13, py - 29, 26, 1, '#b08a3e'); rect(ctx, cx - 13, py - 10, 26, 1, '#6e5222');
      const sg = ['sun', 'moon', 'star', 'eye', 'key', 'rose'];
      for (let i = 0; i < 6; i++) { const tx = cx - 11 + (i % 3) * 8, ty = py - 27 + Math.floor(i / 3) * 8; rect(ctx, tx, ty, 7, 7, '#d8b25a'); drawSymbol(ctx, sg[(i + c.seed) % 6], tx + 1, ty + 1, '#3a2410'); }
    } else {
      rect(ctx, cx - 7, py - 34, 14, 29, '#4a2414'); rect(ctx, cx - 8, py - 36, 16, 2, '#b08a3e'); rect(ctx, cx - 3, py - 38, 6, 2, '#b08a3e');
      ellipse(ctx, cx, py - 27, 6, 6, '#b08a3e'); ellipse(ctx, cx, py - 27, 5, 5, '#efe6cf');
      rect(ctx, cx, py - 31, 1, 4, '#1a1008'); px(ctx, cx, py - 27, '#1a1008');
      rect(ctx, cx - 4, py - 19, 8, 12, '#1a0e08'); rect(ctx, cx, py - 18, 1, 8, '#b08a3e'); rect(ctx, cx - 1, py - 10, 3, 2, '#d8b25a');
    }
    // a note on the floor, and one more half-hidden at the edge of the light
    rect(ctx, x + 10, y + h - 14, 7, 5, P.paper); rect(ctx, x + 11, y + h - 13, 4, 1, '#6a5a44'); px(ctx, x + 15, y + h - 11, P.red2);
    cardDark(ctx, x, y, w, h, cx, scy - 6, 64, 0.62);
    cardGlow(ctx, x, y, w, h, cx, py - 16, 26, '110,230,205', 0.22);
    cardGlow(ctx, x, y, w, h, x + 6, fy - 14, 18, '240,168,74', 0.25); cardGlow(ctx, x, y, w, h, x + w - 7, fy - 14, 18, '240,168,74', 0.25);
    rect(ctx, x + w - 16, y + h - 9, 5, 4, '#4a443a');
    if (Math.sin(t * 1.7) > 0.7) px(ctx, cx + 9, py - 20, '#a6fff0');
  } else if (kind === 'merchant') {
    // a lantern-lit stall: the Pedlar behind his counter, his wares on show, his cart and his pack
    ctx.fillStyle = '#140a0a'; ctx.fillRect(x, y, w, h);
    const wh = Math.round(h * 0.5);
    cardWall(ctx, x, y, w, wh, ARCH.parlor, r); cardFloor(ctx, x, y + wh, w, h - wh, 'carpet', r);
    // shelves behind him, full of strange stock
    rect(ctx, x + 4, y + 10, w - 8, 30, P.woodD);
    for (let s = 0; s < 3; s++) { rect(ctx, x + 5, y + 19 + s * 10, w - 10, 1, P.wood3); for (let i = 0; i < 9; i++) { const col = r.pick(['#78d8ff', '#e06a30', P.brass2, '#a83a2a', '#e8e0cc', '#6ae08a']); rect(ctx, x + 7 + i * 8, y + 14 + s * 10 + r.int(0, 2), 4, 5 - r.int(0, 2), col); } }
    const cx = x + w / 2, base = y + h - 30;
    rect(ctx, cx - 11, base - 30, 22, 24, '#3a2a1a');                                                     // the pack
    rect(ctx, cx - 7, base - 22, 14, 20, '#3a3a26'); rect(ctx, cx - 7, base - 22, 2, 20, '#54543a');       // the coat
    rect(ctx, cx - 6, base - 32, 12, 11, '#2e2a20'); rect(ctx, cx - 4, base - 35, 8, 3, '#2e2a20'); rect(ctx, cx - 1, base - 37, 2, 2, '#2e2a20'); // the hood
    rect(ctx, cx - 4, base - 30, 8, 6, '#050302');
    if ((t % 4.2) > 0.14) { px(ctx, cx - 2, base - 28, '#f0c860'); px(ctx, cx + 2, base - 28, '#f0c860'); }
    rect(ctx, cx - 3, base - 24, 6, 7, '#b0aca2');                                                       // the beard
    rect(ctx, x, base - 4, w, 8, '#5a3a22'); rect(ctx, x, base - 4, w, 1, '#7a5634'); rect(ctx, x, base + 4, w, 16, '#3e2614'); // counter
    for (let i = 0; i < w; i += 6) { rect(ctx, x + i, base + 4, 3, 3, '#7a2a2a'); rect(ctx, x + i + 3, base + 4, 3, 3, '#c8b890'); }
    ['phoenix', 'hearthstone', 'lantern'].forEach((id, i) => drawIcon(ctx, id, x + 6 + i * 26, base - 15, t, true));
    // the cart wheel and the hanging lantern
    ellipse(ctx, x + 10, y + h - 6, 7, 7, P.woodD); ellipse(ctx, x + 10, y + h - 6, 5, 5, '#140a0a'); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; rect(ctx, x + 10 + Math.round(Math.cos(a) * 4), y + h - 6 + Math.round(Math.sin(a) * 4), 1, 1, P.wood3); }
    const lx = x + w - 14 + Math.sin(t * 1.3) * 1.2, ly = y + 16;
    cardDark(ctx, x, y, w, h, lx - 10, ly + 30, 72, 0.6);
    cardGlow(ctx, x, y, w, h, lx, ly, 52, '240,190,90', 0.35);
    rect(ctx, x + w - 11, y, 1, 13, '#3a2818'); rect(ctx, lx - 3, ly - 3, 6, 8, '#2a1a0c'); rect(ctx, lx - 2, ly - 2, 4, 6, '#f0a84a'); px(ctx, lx - 1, ly, '#fff0a0');
  } else if (kind === 'under') {
    drawUnderScene(ctx, c, x, y, w, h, r, t);
  } else if (kind === 'passage') {
    drawPassageScene(ctx, c, x, y, w, h, r, t);
  } else if (kind === 'vault') {
    // a close little strongroom in green light: three chests, red, blue and gold
    const g = ctx.createRadialGradient(x + w / 2, y + h * 0.5, 2, x + w / 2, y + h * 0.5, h * 0.75);
    g.addColorStop(0, '#2a6a40'); g.addColorStop(0.55, '#0e2a18'); g.addColorStop(1, '#040a06');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    for (let yy = 0; yy < h - 22; yy += 6) for (let xx = (yy / 6) % 2 ? 0 : 5; xx < w; xx += 10) rect(ctx, x + xx, y + yy, 9, 5, 'rgba(120,255,160,0.07)');
    rect(ctx, x, y + h - 22, w, 22, '#0c1e12'); for (let i = 0; i < w; i += 6) rect(ctx, x + i, y + h - 22, 1, 22, '#08160c');
    for (const sx of [4, w - 18]) { rect(ctx, x + sx, y + 14, 14, 40, '#0a160e'); for (let s = 0; s < 4; s++) { rect(ctx, x + sx, y + 23 + s * 10, 14, 1, '#2e6a40'); drawIcon(ctx, ['locket', 'eye', 'wren', 'astrolabe'][(s + sx) % 4], x + sx - 1, y + 9 + s * 10, t, false); } }
    const chest = (cx, cy, body, lid, lidL, band) => {
      rect(ctx, cx - 1, cy - 9, 22, 20, '#050a06'); rect(ctx, cx, cy - 8, 20, 7, lid); rect(ctx, cx + 1, cy - 8, 18, 1, lidL);
      rect(ctx, cx, cy - 1, 20, 11, body); rect(ctx, cx + 4, cy - 8, 1, 18, band); rect(ctx, cx + 15, cy - 8, 1, 18, band);
      rect(ctx, cx + 8, cy - 3, 4, 5, '#f4c840'); px(ctx, cx + 9, cy - 1, '#2a1606');
    };
    chest(x + w / 2 - 10, y + h - 36, '#5a2a7c', '#7a3aa4', '#b070e0', '#d8a838');
    chest(x + 6, y + h - 16, '#8c2a1c', '#b03a26', '#e06a48', '#3a2418');
    chest(x + w - 26, y + h - 16, '#22428c', '#2e58b0', '#6a98e8', '#a8b4c8');
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.4; px(ctx, x + w / 2 + Math.cos(a) * 26, y + h * 0.5 + Math.sin(a) * 11, i % 2 ? '#c8ffd8' : '#6ae08a'); }
  } else if (kind === 'boss' && c.boss === 'moth') {
    drawMothCard(ctx, c, x, y, w, h, r, t);
  } else if (kind === 'boss') {
    // a long gallery of sheeted frames; the tall one at the end is not a frame
    cardRoom(ctx, Object.assign({}, c, { arch: 'gallery' }), x, y, w, h, r, t);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, h);
    const g = ctx.createRadialGradient(x + w / 2, y + 16, 1, x + w / 2, y + 16, 50);
    g.addColorStop(0, 'rgba(200,200,190,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    // a tall shape under a dust sheet: a round head, sloping shoulders, folds falling to the floor
    const cx = x + w / 2, top = y + 14;
    ellipse(ctx, cx, top + 6, 6, 6, '#c8c0b0');
    for (let i = 0; i < 62; i++) {
      const k = i / 62, ww = i < 10 ? 5 + i * 0.9 : 14 + (i - 10) * 0.16 + Math.sin(i * 0.4) * 0.6;
      rect(ctx, cx - ww, top + 10 + i, ww * 2, 1, mix('#c8c0b0', '#8a8272', k * 0.6));
    }
    for (const dx of [-9, -4, 2, 7]) for (let i = 14; i < 70; i++) px(ctx, cx + dx + Math.round(Math.sin(i * 0.15 + dx) * 0.8), top + i, '#8a8272'); // folds
    rect(ctx, cx - 22, top + 71, 44, 2, '#5a5448');
    if (Math.sin(t * 0.6) > 0.4) { px(ctx, x + w / 2 - 2, y + 20, '#3a0a0a'); px(ctx, x + w / 2 + 2, y + 20, '#3a0a0a'); } // something presses against the cloth
    for (const fx of [x + 3, x + w - 17]) { rect(ctx, fx, y + 26, 14, 18, '#a8a090'); rect(ctx, fx + 1, y + 27, 12, 16, '#c8c0b0'); rect(ctx, fx + 2, y + 42, 10, 3, '#a8a090'); }
  } else {
    ctx.fillStyle = '#0a0806'; ctx.fillRect(x, y, w, h);
    const cx = x + w / 2, cy = y + h / 2;
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * 0.05; const l = i % 2 ? 14 : 30; ctx.strokeStyle = i % 4 ? 'rgba(216,178,90,0.4)' : P.brass2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke(); }
    ellipse(ctx, cx, cy, 5, 5, P.brass2); ellipse(ctx, cx, cy, 3, 3, P.turq);
    const na = Math.sin(t * 0.8) * 0.3 - Math.PI / 2; ctx.strokeStyle = P.red3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * 22, cy + Math.sin(na) * 22); ctx.stroke();
  }
}

function drawUnderScene(ctx, c, x, y, w, h, r, t) {
  // black earth and slate-teal rock, roots from above
  ctx.fillStyle = '#020506'; ctx.fillRect(x, y, w, h);
  for (let yy = 0; yy < h; yy += 4) for (let xx = (yy / 4) % 2 ? 0 : 4; xx < w; xx += 9) rect(ctx, x + xx, y + yy, 7, 3, (xx + yy) % 3 ? '#0b1518' : '#0e1a1d');
  const roots = (n) => { for (let k = 0; k < n; k++) { const rx = x + r.int(4, w - 4), rl = r.int(6, 18); for (let i = 0; i < rl; i++) px(ctx, rx + Math.round(Math.sin(i * 0.7 + k) * 0.8), y + i, '#3a3428'); } };
  if (c.form === 'tunnel') {
    // a timbered tunnel running away from you, a torch bundle propped by the first post, easy going
    const vx = x + w / 2, vy = y + h * 0.42;
    for (let i = 0; i < 7; i++) {
      const k = i / 7, ww = w * (1 - k * 0.78), hh = h * (1 - k * 0.74), lx = vx - ww / 2, ty = vy - hh * 0.45;
      const col = mix('#6a4c30', '#020506', k * 1.1 > 1 ? 1 : k * 1.1);
      rect(ctx, lx, ty, ww, 2, col); rect(ctx, lx, ty, 2, hh, col); rect(ctx, lx + ww - 2, ty, 2, hh, col);
    }
    for (let yy = 0; yy < h * 0.4; yy++) { const k = 1 - yy / (h * 0.4), ww = 6 + k * 40; rect(ctx, vx - ww / 2, y + h - 1 - yy, ww, 1, yy % 4 ? '#151614' : '#1c1c18'); }
    cardGlow(ctx, x, y, w, h, x + 16, y + h - 20, 30, '240,168,74', 0.35);
    for (let i = 0; i < 4; i++) { rect(ctx, x + 10 + i * 3, y + h - 26 + (i % 2), 2, 16, P.wood3); rect(ctx, x + 10 + i * 3, y + h - 29 + (i % 2), 2, 4, '#2a1a12'); }
    rect(ctx, x + 9, y + h - 18, 13, 2, P.red); drawFlame(ctx, x + 14, y + h - 30, 0.7, t, 2);
    drawIcon(ctx, 'stone', x + w - 24, y + h - 16, t);
    roots(4);
    // one trap, out of the way
    ctx.strokeStyle = '#6a7078'; ctx.beginPath(); ctx.ellipse(x + w - 18, y + h - 30, 5, 2, 0, 0, TAU); ctx.stroke();
  } else if (c.form === 'traps') {
    // pitch black, a field of iron jaws: only the patches a thrown torch lit can be seen, and a chest at the far end
    const traps = [];
    for (let i = 0; i < 11; i++) traps.push([x + r.int(8, w - 8), y + r.int(30, h - 8)]);
    const tx = x + w / 2 + r.int(-6, 6), ty = y + h - 18;
    cardGlow(ctx, x, y, w, h, tx, ty, 26, '240,168,74', 0.4);
    cardGlow(ctx, x, y, w, h, x + w / 2, y + 22, 18, '240,200,96', 0.2);
    for (const [jx, jy] of traps) {
      const lit = Math.hypot(jx - tx, jy - ty) < 22;
      const col = lit ? '#9aa0a8' : '#2a3036', tooth = lit ? '#d8e0e8' : '#3a4048';
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(jx, jy, 6, 2.5, 0, 0, TAU); ctx.stroke();
      for (let i = -4; i <= 4; i += 2) { px(ctx, jx + i, jy - 2, tooth); px(ctx, jx + i + 1, jy + 2, tooth); }
      rect(ctx, jx - 1, jy, 2, 1, lit ? '#a89060' : '#2a2418');
    }
    rect(ctx, tx - 4, ty + 3, 8, 1, P.wood3); drawFlame(ctx, tx - 4, ty + 2, 0.8, t, 4);       // the torch that lit them
    // the chest waiting at the far end, catching a glint
    const kx = x + w / 2 - 8, ky = y + 14;
    rect(ctx, kx, ky + 4, 16, 9, '#5a3a1a'); rect(ctx, kx, ky, 16, 5, '#7a4e26'); rect(ctx, kx + 6, ky + 3, 4, 4, P.brass2);
    if (Math.sin(t * 2) > 0.6) px(ctx, kx + 3, ky, '#fff');
    roots(3);
  } else {
    // a warren: scraped hollows, bones, hoarded glints, and many eyes
    for (const [hx, hy, rw] of [[x + 16, y + 34, 13], [x + w - 18, y + 46, 14], [x + w / 2, y + 74, 18], [x + 14, y + 86, 11]]) {
      ellipse(ctx, hx, hy, rw, Math.round(rw * 0.55), '#06090a'); ellipse(ctx, hx, hy + 1, rw - 3, Math.round(rw * 0.4), '#000');
    }
    for (let i = 0; i < 6; i++) { const bx = x + r.int(6, w - 10), by = y + r.int(40, h - 6); rect(ctx, bx, by, 5, 1, P.bone); px(ctx, bx - 1, by - 1, P.bone); px(ctx, bx + 5, by + 1, P.bone); }
    const gx = x + w / 2, gy = y + h - 22;
    cardGlow(ctx, x, y, w, h, gx, gy, 24, '240,168,74', 0.32);
    drawIcon(ctx, 'locket', gx - 14, gy - 6, t, true); drawIcon(ctx, 'astrolabe', gx + 1, gy - 4, t, true);
    rect(ctx, gx - 2, gy + 10, 8, 1, P.wood3); drawFlame(ctx, gx - 2, gy + 9, 0.7, t, 6);
    [[x + 14, y + 33], [x + w - 20, y + 45], [x + w / 2 - 2, y + 73], [x + 12, y + 85], [x + w - 12, y + 20], [x + 30, y + 58]].forEach(([ex, ey], k) => cardEyes(ctx, ex, ey, t, k, k % 2 ? '#e8d040' : P.red3));
    roots(5);
  }
}

function drawPassageScene(ctx, c, x, y, w, h, r, t) {
  const A = ARCH[c.arch] || ARCH.parlor;
  if (c.form === 'nook') {
    // a little corner: one chair under a window, a side table, a candle, a book left open
    const fl = cardRoom(ctx, Object.assign({}, c, { arch: '_none' }), x, y, w, h, r, t);
    const wy = fl - y;
    rect(ctx, x + w / 2 - 14, y + wy - 44, 28, 30, A.trim); rect(ctx, x + w / 2 - 12, y + wy - 42, 24, 26, '#0a1430'); rect(ctx, x + w / 2, y + wy - 42, 1, 26, A.trim); rect(ctx, x + w / 2 - 12, y + wy - 30, 24, 1, A.trim);
    ellipse(ctx, x + w / 2 + 6, y + wy - 36, 3, 3, '#e8e4cf');
    rect(ctx, x + w / 2 - 14, y + wy - 13, 28, 3, P.wood3);                                     // the window seat
    rect(ctx, x + 10, y + wy - 6, 16, 18, '#5a2a3a'); rect(ctx, x + 10, y + wy - 16, 16, 10, '#6a3444'); rect(ctx, x + 8, y + wy - 4, 4, 12, '#4a1a2a'); rect(ctx, x + 24, y + wy - 4, 4, 12, '#4a1a2a'); // armchair
    rect(ctx, x + w - 22, y + wy + 2, 12, 2, P.wood3); rect(ctx, x + w - 17, y + wy + 4, 2, 10, P.wood2); rect(ctx, x + w - 20, y + wy - 2, 6, 2, P.paper); cardCandle(ctx, x + w - 13, y + wy - 3, t, 1);
    cardDark(ctx, x, y, w, h, x + w - 13, y + wy, 60, 0.75);
    cardGlow(ctx, x, y, w, h, x + w - 13, y + wy - 2, 22, '240,168,74', 0.3);
  } else if (c.form === 'turn') {
    // a hall that turns: the near wall runs on, the far end cuts away to the left into the dark
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w, h);
    const wy = Math.round(h * 0.5);
    cardWall(ctx, x + 30, y, w - 30, wy, A, r);
    cardFloor(ctx, x, y + wy, w, h - wy, 'boards', r);
    rect(ctx, x, y, 30, wy, '#050403');                                                         // the corner opening
    rect(ctx, x + 28, y, 2, wy, shade(A.wall[1], 0.3));                                         // lit edge of the corner
    for (let yy = 0; yy < h - wy; yy++) { const ww = 14 + yy * 0.6; rect(ctx, x + 40 - yy * 0.9, y + wy + yy, ww, 1, yy % 5 ? '#4a1a22' : '#6a2a30'); } // the runner swings round
    rect(ctx, x + w - 22, y + 12, 12, 16, P.brassD); rect(ctx, x + w - 21, y + 13, 10, 14, '#2a2440');
    const sx = x + 46, sy = y + 18;
    rect(ctx, sx - 2, sy + 4, 5, 1, P.brassD); rect(ctx, sx, sy, 1, 4, P.paper); drawFlame(ctx, sx + 0.5, sy, 0.8, t, 7);
    cardDark(ctx, x, y, w, h, sx, sy + 20, 64, 0.8);
    cardGlow(ctx, x, y, w, h, sx, sy, 26, '240,168,74', 0.3);
  } else {
    // a long hall in one-point perspective: wallpaper, a runner, portraits, one sconce
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w, h);
    const vx = x + w / 2 + 3, vy = y + h * 0.46;
    for (let i = 0; i < 9; i++) {
      const k = i / 9, ww = w * (1 - k * 0.84), hh = h * (1 - k * 0.8), lx = vx - ww / 2 - 3 * (1 - k), ty = vy - hh * 0.5;
      const c0 = mix(A.wall[1], '#0c0a08', k);
      rect(ctx, lx, ty, ww, 1, mix('#2a2218', '#0c0a08', k)); rect(ctx, lx, ty + hh - 1, ww, 1, c0);
      rect(ctx, lx, ty, 2, hh, c0); rect(ctx, lx + ww - 2, ty, 2, hh, mix(A.wall[0], '#0c0a08', k));
    }
    for (let yy = 0; yy < h * 0.44; yy++) { const k = 1 - yy / (h * 0.44), ww = 3 + k * 18; rect(ctx, vx - ww / 2 - 2 * k, y + h - 1 - yy, ww, 1, yy % 5 ? '#4a1a22' : '#6a2a30'); }
    rect(ctx, vx - 4, vy - 7, 3, 14, '#020202'); rect(ctx, vx - 1, vy - 7, 1, 14, '#5a4a34');
    for (const [fx, fy, fw, fh] of [[x + 5, y + 24, 9, 13], [x + 17, y + 33, 6, 8]]) { rect(ctx, fx, fy, fw, fh, P.brassD); rect(ctx, fx + 1, fy + 1, fw - 2, fh - 2, '#1a1410'); rect(ctx, fx + fw / 2 - 1, fy + 3, 2, 3, '#4a3a2a'); }
    rect(ctx, x + w - 16, y + 52, 6, 12, P.wood2); rect(ctx, x + w - 17, y + 50, 8, 2, P.wood3);   // a side table against the wall
    const sx = x + w - 13, sy = y + 26;
    cardDark(ctx, x, y, w, h, sx - 10, sy + 20, 70, 0.6);
    cardGlow(ctx, x, y, w, h, sx, sy, 24, '240,168,74', 0.4);
    rect(ctx, sx - 2, sy + 4, 5, 1, P.brassD); rect(ctx, sx, sy, 1, 4, P.paper); drawFlame(ctx, sx + 0.5, sy, 0.8, t, 7);
  }
}
