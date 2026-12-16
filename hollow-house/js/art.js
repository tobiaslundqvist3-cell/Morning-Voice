'use strict';
// ── Art I: characters, flames, furniture and world objects (procedural pixel art) ──

// A tiny drawing context: origin at the sprite's feet, optional mirror and white flash.
function pen(ctx, ox, oy, mirror = false, flash = false, alpha = 1) {
  return {
    r(x, y, w, h, c) { ctx.fillStyle = flash ? '#fff' : c; ctx.globalAlpha = alpha; ctx.fillRect(Math.round(mirror ? ox - x - w : ox + x), Math.round(oy + y), w, h); ctx.globalAlpha = 1; },
    p(x, y, c) { this.r(x, y, 1, 1, c); }
  };
}

// ── Flame: a calm, layered teardrop. Base at (x,y).
function drawFlame(ctx, x, y, s, t, seed, alpha = 1) {
  const f = flick(t * 0.9, seed);
  const h = Math.max(2, Math.round((5 + f * 0.8) * s)), w = Math.max(1, Math.round(2.2 * s));
  ctx.globalAlpha = alpha;
  for (let i = 0; i < h; i++) {
    const k = i / h;
    const sway = Math.round(Math.sin(t * 2.2 + seed + i * 0.5) * k * 1.1 * Math.min(1.5, s));
    const ww = Math.max(0, Math.round(w * Math.sin(Math.PI * Math.pow(1 - k, 0.75)) * (1 - k * 0.35)));
    const yy = Math.round(y - i - 1), xx = Math.round(x + sway);
    if (ww <= 0 && k > 0.7) { if (k < 0.95) { ctx.fillStyle = P.orange2; ctx.fillRect(xx, yy, 1, 1); } continue; }
    ctx.fillStyle = k > 0.75 ? P.orange : P.orange2; ctx.fillRect(xx - ww, yy, ww * 2 + 1, 1);
    const w2 = Math.round(ww * 0.62);
    if (w2 >= 0 && k < 0.8) { ctx.fillStyle = P.amber; ctx.fillRect(xx - w2, yy, w2 * 2 + 1, 1); }
    const w3 = Math.round(ww * 0.28);
    if (k < 0.45) { ctx.fillStyle = P.amber3; ctx.fillRect(xx - w3, yy, w3 * 2 + 1, 1); }
  }
  ctx.globalAlpha = 1;
}
// additive glow dot for flames, drawn after lighting
function glowDot(ctx, x, y, r, col, a) {
  if (!(r > 1)) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ── The explorer: Elias Penwick ────────────────────────────────────────────────
const EL = {
  hat: '#6a4428', hatL: '#8c5f38', hatH: '#a8784a', hatD: '#44291a', band: '#2a1810',
  coat: '#1b4f52', coatL: '#2a6e6a', coatH: '#3a8a80', coatD: '#123a3e', coatDD: '#0b282c',
  scarf: P.orange2, scarfD: P.orange, scarfH: '#f4a060', skin: P.skin, skinD: P.skinD, skinH: '#f0c4a0', hair: '#4a2c1e', hairL: '#6a4230',
  boot: '#5a3a22', bootL: '#7a5232', bootD: '#342214', pack: '#6a4126', packL: '#87573a', packH: '#a06c48', packD: '#4a2c18',
  tube: P.paper, tubeD: P.paperD, cap: P.red2, trou: '#2b2622', trouD: '#1c1916', brass: P.brass2, brassH: P.brass3, lens: P.turq, lensH: P.turq2, rim: '#2a1a12'
};

// player pose helper: where the held torch's flame sits relative to the feet
function torchHand(dir, pose) {
  if (pose === 'throw1') return dir === 'u' ? { x: -5, y: -23 } : dir === 'd' ? { x: 4, y: -23 } : { x: -4, y: -22 };
  if (dir === 'd') return { x: 6, y: -13 };
  if (dir === 'u') return { x: -6, y: -13 };
  return { x: 7, y: -12 }; // side (mirrored for left)
}
// where the sword arm's shoulder sits, relative to the feet (screen space, before mirroring for 'l')
function swordShoulder(dir) { return dir === 'd' ? { x: -5, y: -11 } : dir === 'u' ? { x: 5, y: -11 } : { x: dir === 'l' ? 1 : -1, y: -11 }; }

// The hat: a brown bush hat with a low, pinched crown. View 'f' front, 'b' back, 's' side.
function drawHat(q, view, y) {
  if (view === 's') {
    q.r(-3, y - 2, 11, 1, EL.hatL); q.r(-3, y - 1, 11, 1, EL.hat); q.p(-3, y - 1, EL.hatD); q.p(7, y - 1, EL.hatD); q.p(8, y - 1, EL.hatD);
    q.r(-1, y - 4, 6, 2, EL.hat); q.r(0, y - 5, 4, 1, EL.hatL); q.p(1, y - 5, EL.hatD); q.r(-1, y - 4, 2, 1, EL.hatH);
    q.r(-1, y - 3, 6, 1, EL.band); q.p(3, y - 3, EL.brass);
    // pulled low: the crown covers the ear and the back of the head
    q.r(-2, y, 3, 1, EL.hatD); q.p(-2, y + 1, EL.hatD);
    return;
  }
  // brim: lit top edge, shadowed tips
  q.r(-6, y - 2, 12, 1, EL.hatL); q.r(-6, y - 1, 12, 1, EL.hat); q.p(-6, y - 1, EL.hatD); q.p(5, y - 1, EL.hatD);
  q.r(-4, y - 2, 3, 1, EL.hatH);
  // crown, two rows, pinched front-to-back with a dent on top
  q.r(-3, y - 4, 6, 2, EL.hat); q.r(-3, y - 4, 1, 2, EL.hatL); q.r(2, y - 4, 1, 2, EL.hatD);
  q.r(-2, y - 5, 4, 1, EL.hatL); q.p(0, y - 5, EL.hatD); q.p(-1, y - 5, EL.hatH);
  q.r(-3, y - 3, 6, 1, EL.band);
  if (view === 'f') { q.p(1, y - 3, EL.brass); q.p(1, y - 3, EL.brassH); }
  // pulled low over the ears; from behind it hides the back of the head
  q.p(-4, y, EL.hatD); q.p(3, y, EL.hatD);
  if (view === 'b') { q.r(-3, y, 6, 1, EL.hat); q.r(-2, y, 4, 1, EL.hatL); q.p(-3, y, EL.hatD); q.p(2, y, EL.hatD); }
}

function drawPlayer(ctx, sx, sy, st, t) {
  const { dir, phase, moving, run, pose, crouch, flash } = st;
  const mirror = dir === 'l';
  const q = pen(ctx, sx, sy + (crouch ? 2 : 0), mirror, flash);
  const step = moving ? Math.floor(phase) % 4 : -1;
  const bob = moving ? (step % 2 === 1 ? -1 : 0) : (Math.sin(t * 1.6) > 0.6 ? -1 : 0);
  const scarfWave = Math.round(Math.sin(t * (moving ? 7 : 2)) * 1);
  const lift = s => (step === s ? -1 : 0);
  const swing = pose === 'swing', throwing = pose === 'throw1' || pose === 'throw2';
  const y0 = -13 + bob; // shoulder line
  if (dir === 'd') {
    // boots: toe cap, lit top, dark sole
    for (const [bx, s] of [[-4, 0], [1, 2]]) { const by = -3 + lift(s); q.r(bx, by, 3, 3, EL.boot); q.r(bx, by, 3, 1, EL.bootL); q.r(bx, by + 2, 3, 1, EL.bootD); }
    q.r(-3, -5, 6, 2, EL.trou); q.p(0, -5, EL.trouD); q.p(-1, -4, EL.trouD);
    // coat: lit left side, shaded right, open front over a waistcoat line
    q.r(-5, y0 + 1, 10, 8, EL.coat); q.r(-6, y0 + 6, 12, 3, EL.coat);
    q.r(-6, y0 + 9, 5, 1, EL.coatD); q.r(1, y0 + 9, 5, 1, EL.coatD);
    q.r(-5, y0 + 1, 1, 7, EL.coatL); q.p(-5, y0 + 1, EL.coatH); q.r(4, y0 + 1, 1, 8, EL.coatD); q.r(5, y0 + 6, 1, 3, EL.coatDD);
    q.r(0, y0 + 3, 1, 7, EL.coatDD); q.r(-1, y0 + 2, 1, 2, EL.coatL); q.r(1, y0 + 2, 1, 2, EL.coatL); // lapels and front opening
    q.p(-1, y0 + 4, EL.brass); q.p(-1, y0 + 8, EL.brass);
    q.r(-5, y0 + 6, 10, 1, EL.packD); q.p(-1, y0 + 6, EL.brassH); q.p(0, y0 + 6, EL.brass); // belt and buckle
    q.p(-4, y0 + 8, EL.coatD); q.p(3, y0 + 8, EL.coatDD); // pocket flaps
    q.r(-7, y0 + 5, 2, 4, EL.pack); q.p(-7, y0 + 5, EL.brass); q.p(-6, y0 + 8, EL.packD); // map case on the hip
    // arms: the left one hangs, the right holds the torch
    if (!swing) { q.r(-7, y0 + 1, 2, 5, EL.coat); q.p(-7, y0 + 1, EL.coatL); q.r(-7, y0 + 5, 2, 1, EL.coatD); q.r(-7, y0 + 6, 2, 2, EL.skin); q.p(-7, y0 + 7, EL.skinD); }
    if (!throwing) { q.r(5, y0 + 1, 2, 5, EL.coat); q.r(6, y0 + 1, 1, 5, EL.coatD); q.r(5, y0 + 5, 2, 1, EL.coatDD); q.r(5, y0 + 6, 2, 2, EL.skin); q.p(6, y0 + 7, EL.skinD); }
    q.r(-4, y0 + 1, 1, 5, EL.packD); q.r(3, y0 + 1, 1, 5, EL.packD); // pack straps
    // scarf: knotted at the throat, one tail hanging
    q.r(-3, y0 - 1, 6, 2, EL.scarf); q.r(-3, y0, 6, 1, EL.scarfD); q.p(-2, y0 - 1, EL.scarfH);
    q.r(-3, y0 + 1, 2, 3 + (scarfWave > 0 ? 1 : 0), EL.scarf); q.p(-2, y0 + 1, EL.scarfD); q.p(-3, y0 + 4, EL.scarfD);
    // head: face, cheek shade, ears, spectacles, nose
    q.r(-3, y0 - 6, 6, 5, EL.skin); q.r(2, y0 - 5, 1, 4, EL.skinD); q.r(-2, y0 - 2, 4, 1, EL.skinD); q.p(-3, y0 - 5, EL.skinH);
    q.p(-4, y0 - 4, EL.skinD); q.p(3, y0 - 4, EL.skinD);
    q.r(-3, y0 - 6, 6, 1, EL.hair); q.p(-3, y0 - 5, EL.hair); q.p(2, y0 - 5, EL.hair);
    q.r(-3, y0 - 4, 2, 1, EL.lens); q.r(0, y0 - 4, 2, 1, EL.lens); q.p(-1, y0 - 4, EL.rim); q.p(-3, y0 - 4, EL.lensH); q.p(0, y0 - 4, EL.lensH);
    q.p(-1, y0 - 3, EL.skinD);
    drawHat(q, 'f', y0 - 4);
    // map tubes over the shoulder, the silhouette's signature
    q.r(-8, y0 - 3, 2, 5, EL.tube); q.r(-8, y0 - 4, 2, 1, EL.cap); q.p(-7, y0 - 1, EL.tubeD); q.r(-9, y0 - 1, 1, 3, EL.tubeD);
  } else if (dir === 'u') {
    for (const [bx, s] of [[-4, 0], [1, 2]]) { const by = -3 + lift(s); q.r(bx, by, 3, 3, EL.boot); q.r(bx, by + 2, 3, 1, EL.bootD); q.r(bx, by, 3, 1, EL.bootD); }
    q.r(-3, -5, 6, 2, EL.trou); q.p(0, -5, EL.trouD);
    q.r(-5, y0 + 1, 10, 8, EL.coat); q.r(-6, y0 + 6, 12, 3, EL.coat); q.r(-1, y0 + 7, 2, 3, EL.coatDD);
    q.r(-6, y0 + 9, 5, 1, EL.coatD); q.r(1, y0 + 9, 5, 1, EL.coatD); q.r(4, y0 + 1, 1, 8, EL.coatL); q.r(-5, y0 + 1, 1, 8, EL.coatD);
    if (!throwing) { q.r(-7, y0 + 1, 2, 5, EL.coat); q.r(-7, y0 + 5, 2, 1, EL.coatD); q.r(-7, y0 + 6, 2, 2, EL.skin); }
    if (!swing) { q.r(5, y0 + 1, 2, 5, EL.coat); q.p(6, y0 + 1, EL.coatL); q.r(5, y0 + 5, 2, 1, EL.coatD); q.r(5, y0 + 6, 2, 2, EL.skin); }
    // backpack: leather body, stitched flap, buckled straps, side pockets
    q.r(-5, y0, 10, 9, EL.pack); q.r(-5, y0, 10, 3, EL.packL); q.r(-4, y0, 8, 1, EL.packH); q.r(-5, y0 + 3, 10, 1, EL.packD);
    for (let i = -4; i < 5; i += 2) q.p(i, y0 + 2, EL.packD);
    q.r(-3, y0 + 3, 1, 4, EL.packD); q.r(2, y0 + 3, 1, 4, EL.packD); q.p(-3, y0 + 5, EL.brassH); q.p(2, y0 + 5, EL.brassH);
    q.r(-6, y0 + 4, 1, 4, EL.packD); q.r(5, y0 + 4, 1, 4, EL.packD); q.r(-5, y0 + 8, 10, 1, EL.packD);
    // bedroll on top, strapped twice
    q.r(-5, y0 - 2, 10, 2, P.red); q.r(-5, y0 - 2, 10, 1, P.red2); q.p(-5, y0 - 1, '#4a1010'); q.p(4, y0 - 1, '#4a1010'); q.r(-2, y0 - 2, 1, 2, EL.packD); q.r(2, y0 - 2, 1, 2, EL.packD);
    // map tubes, angled up and out
    q.r(-7, y0 - 6, 2, 6, EL.tube); q.p(-6, y0 - 5, EL.tubeD); q.r(-9, y0 - 4, 2, 5, EL.tubeD); q.r(-7, y0 - 7, 2, 1, EL.cap); q.r(-9, y0 - 5, 2, 1, EL.cap);
    // scarf at the neck, tail fluttering
    q.r(-3, y0 - 3, 6, 1, EL.scarf); q.r(2, y0 - 2, 2, 2 + (scarfWave > 0 ? 1 : 0), EL.scarfD);
    // back of the head
    q.r(-3, y0 - 6, 6, 4, EL.hair); q.r(-2, y0 - 5, 2, 2, EL.hairL); q.p(-4, y0 - 4, EL.skinD); q.p(3, y0 - 4, EL.skinD);
    drawHat(q, 'b', y0 - 4);
  } else {
    // side profile (facing right; mirrored for left)
    const stride = moving ? [2, 0, -2, 0][step] : 0;
    q.r(-1 - stride, -3 + (step === 2 ? -1 : 0), 3, 3, EL.bootD); q.r(-1 - stride, -1 + 0, 4, 1, '#1c120a');
    q.r(-2 + stride, -3 + (step === 0 ? -1 : 0), 4, 3, EL.boot); q.r(-2 + stride, -3 + (step === 0 ? -1 : 0), 4, 1, EL.bootL); q.r(-2 + stride, -1 + (step === 0 ? -1 : 0), 4, 1, EL.bootD);
    q.r(-2, -5, 4, 2, EL.trou); q.p(-2, -4, EL.trouD);
    const lean = run && moving ? 1 : 0, L = lean;
    // backpack behind
    q.r(-7 + L, y0, 4, 9, EL.pack); q.r(-7 + L, y0, 4, 3, EL.packL); q.r(-6 + L, y0, 2, 1, EL.packH); q.r(-7 + L, y0 + 3, 4, 1, EL.packD);
    q.p(-5 + L, y0 + 5, EL.brassH); q.r(-7 + L, y0 + 8, 4, 1, EL.packD); q.r(-8 + L, y0 + 4, 1, 4, EL.packD);
    q.r(-7 + L, y0 - 2, 4, 2, P.red); q.r(-7 + L, y0 - 2, 4, 1, P.red2); q.p(-8 + L, y0 - 1, '#4a1010');
    q.r(-8 + L, y0 - 5, 2, 4, EL.tube); q.p(-7 + L, y0 - 4, EL.tubeD); q.r(-9 + L, y0 - 7, 2, 2, EL.tube); q.r(-10 + L, y0 - 8, 2, 1, EL.cap);
    // coat
    q.r(-3 + L, y0 + 1, 7, 8, EL.coat); q.r(-5 + L, y0 + 6, 8, 3, EL.coat); q.r(-5 + L, y0 + 9, 3, 1, EL.coatD); q.r(1 + L, y0 + 9, 3, 1, EL.coatD);
    q.r(3 + L, y0 + 1, 1, 8, EL.coatL); q.p(3 + L, y0 + 1, EL.coatH); q.r(-3 + L, y0 + 1, 1, 6, EL.coatD);
    q.r(-3 + L, y0 + 6, 7, 1, EL.packD); q.p(2 + L, y0 + 6, EL.brassH); q.p(3 + L, y0 + 3, EL.brass);
    q.r(-2 + L, y0 + 1, 1, 5, EL.packD); // pack strap
    // torch arm, forward
    if (!throwing) { q.r(1 + L, y0 + 1, 2, 4, EL.coat); q.p(1 + L, y0 + 1, EL.coatL); q.r(2 + L, y0 + 4, 3, 2, EL.coat); q.r(4 + L, y0 + 5, 2, 1, EL.coatD); q.r(5 + L, y0 + 5, 2, 2, EL.skin); q.p(6 + L, y0 + 6, EL.skinD); }
    // scarf: wraps the neck, tail streams behind
    q.r(-2 + L, y0 - 1, 5, 2, EL.scarf); q.p(2 + L, y0 - 1, EL.scarfH); q.r(-4 + L, y0 + (scarfWave > 0 ? 1 : 0), 3, 1, EL.scarf); q.r(-5 + L - (moving ? 1 : 0), y0 + 1 + scarfWave, 2, 1, EL.scarfD);
    // head: profile, nose, ear, spectacle
    q.r(-1 + L, y0 - 6, 5, 5, EL.skin); q.p(4 + L, y0 - 4, EL.skin); q.p(4 + L, y0 - 3, EL.skinD); q.r(0 + L, y0 - 2, 4, 1, EL.skinD); q.p(3 + L, y0 - 6, EL.skinH);
    q.r(-1 + L, y0 - 6, 2, 4, EL.hair); q.p(-1 + L, y0 - 2, EL.hair); q.p(1 + L, y0 - 4, EL.skinD);
    q.r(2 + L, y0 - 4, 2, 1, EL.lens); q.p(3 + L, y0 - 4, EL.lensH); q.p(1 + L, y0 - 4, EL.rim);
    q.p(2 + L, y0 - 2, '#9a5a48');
    drawHat({ r: (x, y, w, h, c) => q.r(x + L, y, w, h, c), p: (x, y, c) => q.p(x + L, y, c) }, 's', y0 - 4);
  }
  // throwing arm: raised, holding the torch back over the head
  if (pose === 'throw1') {
    if (dir === 'd') { q.r(4, y0 - 7, 2, 8, EL.coat); q.r(5, y0 - 7, 1, 8, EL.coatD); q.r(4, y0 - 9, 2, 2, EL.skin); }
    else if (dir === 'u') { q.r(-6, y0 - 7, 2, 8, EL.coat); q.r(-6, y0 - 9, 2, 2, EL.skin); }
    else { q.r(-3, y0 - 7, 2, 8, EL.coat); q.r(-4, y0 - 9, 2, 2, EL.skin); }
  } else if (pose === 'throw2') {
    if (dir === 'd') { q.r(5, y0 + 1, 2, 6, EL.coat); q.r(5, y0 + 7, 2, 2, EL.skin); }
    else if (dir === 'u') { q.r(-7, y0 - 3, 2, 5, EL.coat); }
    else { q.r(3, y0 + 1, 5, 2, EL.coat); q.r(8, y0 + 1, 2, 2, EL.skin); }
  }
}

// ── Melee weapons in hand. ang: where the blade points; the blade sweeps toward +ang (the bearer's right).
function drawWeapon(ctx, hx, hy, ang, weapon, heat, flash) {
  const c = Math.cos(ang), s = Math.sin(ang) * 0.75; // top-down 3/4: depth is foreshortened
  const nx = -Math.sin(ang), ny = Math.cos(ang) * 0.75;   // leading side of the blade
  const P2 = (x, y, col) => { ctx.fillStyle = flash ? '#fff' : col; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  if (weapon === 'torch') {
    // the stave, its pitch-wrapped head, and the flame streaming back from the swing
    for (let r = -2; r < 9; r += 0.5) P2(hx + c * r, hy + s * r, r < 7 ? (r < 2 ? '#5a3a22' : '#7a5232') : '#2a1a12');
    P2(hx + c * 8 + nx, hy + s * 8 + ny, P.red);
    const fx = hx + c * 10, fy = hy + s * 10;
    if (!flash) drawFlame(ctx, Math.round(fx), Math.round(fy) + 1, 0.85, G.t, 7);
    return;
  }
  const len = weapon === 'knife' ? 11 : weapon === 'sabre' ? 19 : 18;
  // grip behind the hand, pommel
  for (let r = -3; r < 0; r += 0.5) P2(hx + c * r, hy + s * r, weapon === 'poker' ? '#3a3a42' : '#4a2a18');
  P2(hx - c * 3.5, hy - s * 3.5, weapon === 'poker' ? '#5a5a64' : P.brass2);
  if (weapon === 'poker') {
    for (let r = 0; r < len; r += 0.5) {
      const hot = heat > 0 && r > len * 0.55, k = (r - len * 0.55) / (len * 0.45);
      P2(hx + c * r, hy + s * r, hot ? (k > 0.6 ? P.amber2 : P.orange2) : r % 3 < 1 ? '#6a6a76' : '#4e4e58');
    }
    // the hook at the tip
    for (let i = 1; i < 4; i++) P2(hx + c * (len - 1) - nx * i, hy + s * (len - 1) - ny * i, heat > 0 ? P.amber2 : '#6a6a76');
    return { x: hx + c * len, y: hy + s * len };
  }
  // guard: a short brass crossbar (the sabre's is a knuckle bow)
  for (let i = -2; i <= 2; i++) P2(hx + c * 0.5 + nx * i, hy + s * 0.5 + ny * i, i === 0 ? P.brass3 : P.brass2);
  if (weapon === 'sabre') { P2(hx - c * 1.5 + nx * 2.5, hy - s * 1.5 + ny * 2.5, P.brass2); P2(hx - c * 2.8 + nx * 2, hy - s * 2.8 + ny * 2, P.brass2); }
  // the blade: steel body, a bright leading edge, a gentle curve back toward the trailing side on the sabre
  const curve = weapon === 'sabre' ? 3 : 0;
  for (let r = 1.5; r < len; r += 0.5) {
    const f = r / len, off = -curve * f * f;
    const bx = hx + c * r + nx * off, by = hy + s * r + ny * off;
    P2(bx - nx, by - ny, '#7c8698');
    P2(bx, by, f > 0.9 ? '#ffffff' : '#c6cedc');
    if (weapon !== 'knife' || f > 0.3) P2(bx + nx * 0.8, by + ny * 0.8, '#f2f6ff');
  }
  const f = 1, off = -curve;
  return { x: hx + c * len + nx * off, y: hy + s * len + ny * off };
}
// the slash: a crescent smear over the swept arc, brightest at the blade
function drawSlash(ctx, ox, oy, a0, a1, r1, r2, alpha, rgb) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.08));
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, aa = a0 + (a1 - a0) * t0, ab = a0 + (a1 - a0) * t1;
    const k = Math.pow(t1, 1.8), w = r1 + (r2 - r1) * (1 - 0.55 * (1 - t1));
    ctx.fillStyle = `rgba(${rgb},${(alpha * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(aa) * w, oy + Math.sin(aa) * w * 0.75);
    ctx.lineTo(ox + Math.cos(ab) * r2, oy + Math.sin(ab) * r2 * 0.75);
    ctx.lineTo(ox + Math.cos(ab) * (r2 - 2.2 - (r2 - r1) * 0.5 * t1), oy + Math.sin(ab) * (r2 - 2.2 - (r2 - r1) * 0.5 * t1) * 0.75);
    ctx.lineTo(ox + Math.cos(aa) * (w - 2), oy + Math.sin(aa) * (w - 2) * 0.75);
    ctx.closePath(); ctx.fill();
  }
  // a hard white edge riding the outermost line
  ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.9).toFixed(3)})`;
  for (let i = Math.floor(n * 0.45); i <= n; i++) { const aa = a0 + (a1 - a0) * i / n; ctx.fillRect(Math.round(ox + Math.cos(aa) * r2), Math.round(oy + Math.sin(aa) * r2 * 0.75), 1, 1); }
}

// held torch: stave + flame (flame drawn in the scene, glow added later)
function drawHeldTorch(ctx, sx, sy, dir, pose, t, burnFrac, flash) {
  if (pose === 'throw2') return null;
  const h = torchHand(dir, pose);
  const mx = dir === 'l' ? -h.x : h.x;
  const x = sx + mx, y = sy + h.y;
  rect(ctx, x, y, 1, 6, flash ? '#fff' : P.wood2);
  rect(ctx, x - 1, y - 1, 3, 2, '#2a1a12');
  const s = 0.55 + 0.45 * burnFrac;
  drawFlame(ctx, x, y - 1, s, t, 3.3);
  return { x, y: y - 3 };
}

// ── Thrown torch, lying or flying
function drawTorchObj(ctx, sx, sy, z, ang, t, seed, life, spin) {
  const y = sy - z;
  if (spin != null) {
    const dx = Math.round(Math.cos(spin) * 3), dy = Math.round(Math.sin(spin) * 3);
    for (let i = -3; i <= 3; i++) px(ctx, sx + dx * i / 3, y + dy * i / 3, P.wood2);
    drawFlame(ctx, sx + dx, y + dy, 0.8, t, seed);
    return;
  }
  // lying on its side, head slightly raised
  const dir = Math.cos(ang) >= 0 ? 1 : -1;
  rect(ctx, sx - 4 * dir - (dir < 0 ? 0 : 0), y, 7, 1, P.wood2); rect(ctx, sx - 4 * dir, y + 1, 7, 1, P.woodD);
  rect(ctx, sx + 2 * dir - (dir < 0 ? 1 : 0), y - 1, 2, 2, '#2a1a12');
  if (life > 0) drawFlame(ctx, sx + 3 * dir, y - 1, 0.5 + 0.5 * Math.min(1, life), t, seed);
  else { px(ctx, sx + 3 * dir, y - 1, Math.sin(t * 3 + seed) > 0 ? P.orange : '#3a1a10'); }
}

// ── Furniture ────────────────────────────────────────────────────────────────────
function drawBox(ctx, x, y, w, d, vh, top, face, edge) {
  rect(ctx, x, y - vh, w, d, top);           // top surface
  rect(ctx, x, y - vh + d, w, vh, face);     // front face
  if (edge) { rect(ctx, x, y - vh + d, w, 1, edge); }
  rect(ctx, x, y - vh, w, 1, shade(top, 0.18));
}
function woodCols(f) { return { t: P.wood3, f: P.wood2, d: P.woodD, l: P.wood4 }; }

function drawFurn(ctx, f, sx, sy, t, L) {
  const type = f.type, w = f.w, d = f.d;
  const vh = Math.round(f.h * 0.6);
  const burnt = f.fuelMax ? 1 - f.fuel / f.fuelMax : 0;
  const shk = f.shake > 0 ? Math.round(Math.sin(t * 60) * 1) : 0;
  const x = sx + shk, y = sy;
  if (f.charred) { drawCharred(ctx, f, x, y, t); return; }
  if (type === 'stall') { drawMerchant(ctx, f, x, y, t); return; }
  if (type === 'mechanism') { drawMechanism(ctx, f, x, y, t); return; }
  if (typeof LM_DRAW !== 'undefined' && LM_DRAW[type]) { LM_DRAW[type](ctx, f, x, y, t); return; }
  const W = woodCols(f);
  switch (type) {
    case 'rug': {
      const c = f.seed % 3 === 0 ? ['#5a1a26', '#7a2a32', '#c8a050'] : f.seed % 3 === 1 ? ['#1e2c55', '#2b3d6e', '#b08a3e'] : ['#123a3e', '#1b5455', '#a07a44'];
      rect(ctx, x, y, w, d, c[0]); rect(ctx, x + 2, y + 2, w - 4, d - 4, c[1]); rect(ctx, x + 4, y + 4, w - 8, d - 8, c[0]);
      for (let i = 6; i < w - 6; i += 4) { px(ctx, x + i, y + 3, c[2]); px(ctx, x + i, y + d - 4, c[2]); }
      ellipse(ctx, x + w / 2, y + d / 2, Math.min(8, w / 5), Math.min(5, d / 5), c[1]); ellipse(ctx, x + w / 2, y + d / 2, 3, 2, c[2]);
      for (let i = 0; i < w; i += 2) { px(ctx, x + i, y - 1, c[2]); px(ctx, x + i, y + d, c[2]); } // fringe
      if (burnt > 0.05) { ctx.fillStyle = `rgba(15,8,6,${burnt * 0.8})`; ctx.fillRect(x, y, w, d); }
      return;
    }
    case 'books': { for (let i = 0; i < 3; i++) { const c = [P.red, P.teal2, P.plum3][(f.seed + i) % 3]; rect(ctx, x + i * 3, y + 2 - i, 6, 3, c); rect(ctx, x + i * 3, y + 2 - i, 6, 1, P.paper); } return; }
    case 'plate': {
      const lit = f.glow || 0;
      ellipse(ctx, x + 7, y + 7, 7, 6, '#2a2620'); ellipse(ctx, x + 7, y + 7, 6, 5, f.plate === 'sun' ? mix(P.brassD, P.brass3, lit) : mix('#4a4e60', '#c8d4f0', lit));
      if (f.plate === 'sun') { ellipse(ctx, x + 7, y + 7, 2, 2, mix(P.brass, P.amber3, lit)); for (let a = 0; a < 8; a++) px(ctx, x + 7 + Math.round(Math.cos(a * TAU / 8) * 4), y + 7 + Math.round(Math.sin(a * TAU / 8) * 3), P.brassD); }
      else { ellipse(ctx, x + 6, y + 7, 3, 3, '#20222e'); ellipse(ctx, x + 7, y + 6, 3, 3, mix('#4a4e60', '#c8d4f0', lit)); if (f.warn) { px(ctx, x + 3, y + 3, P.red3); px(ctx, x + 11, y + 11, P.red3); } }
      return;
    }
    case 'chair': {
      // seat, back rest toward the wall side
      drawBox(ctx, x + 1, y, w - 2, d - 3, vh - 2, W.t, W.f);
      rect(ctx, x + 1, y - vh - 6, w - 2, 7, W.f); rect(ctx, x + 2, y - vh - 5, w - 4, 1, W.l); rect(ctx, x + 4, y - vh - 4, 2, 4, W.d);
      rect(ctx, x + 1, y + d - 3, 1, 3, W.d); rect(ctx, x + w - 2, y + d - 3, 1, 3, W.d);
      rect(ctx, x + 2, y - vh + 1, w - 4, d - 5, P.cloth); break;
    }
    case 'wickerchair': {
      ellipse(ctx, x + w / 2, y + d / 2 - vh + 2, w / 2, d / 2, '#a07a44');
      rect(ctx, x, y - vh - 6, w, 8, '#8a6538'); for (let i = 1; i < w; i += 2) rect(ctx, x + i, y - vh - 6, 1, 8, '#b8925a');
      rect(ctx, x + 2, y + d / 2 - vh + 2, w - 4, vh, '#7a5530'); break;
    }
    case 'armchair': case 'sofa': {
      const c = type === 'sofa' ? (f.seed % 2 ? '#5a2236' : '#1b4f52') : (f.seed % 2 ? '#6b2a36' : '#2b3d6e');
      drawBox(ctx, x, y, w, d, vh, shade(c, 0.12), shade(c, -0.25));
      rect(ctx, x, y - vh - 6, w, 7, c); rect(ctx, x + 1, y - vh - 6, w - 2, 1, shade(c, 0.3));
      rect(ctx, x - 1, y - vh - 2, 3, d + 2, shade(c, -0.1)); rect(ctx, x + w - 2, y - vh - 2, 3, d + 2, shade(c, -0.1));
      for (let i = 4; i < w - 3; i += 6) px(ctx, x + i, y - vh - 3, P.brass); // buttons
      rect(ctx, x + 1, y + d - 1, 2, 2, P.woodD); rect(ctx, x + w - 3, y + d - 1, 2, 2, P.woodD); break;
    }
    case 'table': case 'longtable': case 'sidetable': case 'desk': case 'roundtable': {
      if (type === 'roundtable') {
        ellipse(ctx, x + w / 2, y + d / 2 - vh + 1, w / 2, d / 2, W.t); ellipse(ctx, x + w / 2, y + d / 2 - vh, w / 2 - 1, d / 2 - 1, shade(W.t, 0.08));
        rect(ctx, x + w / 2 - 1, y + d / 2 - vh + d / 2, 3, vh - 2, W.d); rect(ctx, x + w / 2 - 4, y + d - 2, 9, 2, W.d);
      } else {
        rect(ctx, x + 1, y - vh + d, w - 2, 2, W.f);
        drawBox(ctx, x, y, w, d, vh, W.t, W.f);
        // legs
        rect(ctx, x + 1, y - vh + d + 1, 2, vh, W.d); rect(ctx, x + w - 3, y - vh + d + 1, 2, vh, W.d);
        rect(ctx, x + 2, y - vh + d, w - 4, 3, shade(W.f, -0.2));
        // grain on top
        for (let i = 2; i < w - 2; i += 5) rect(ctx, x + i, y - vh + 1 + ((i + f.seed) % 3), 3, 1, shade(W.t, -0.08));
        if (type === 'desk') { rect(ctx, x + 3, y - vh + d + 3, 6, 4, W.t); px(ctx, x + 6, y - vh + d + 5, P.brass); rect(ctx, x + 4, y - vh + 3, 8, 6, P.paper); rect(ctx, x + 5, y - vh + 4, 5, 1, P.paperD); rect(ctx, x + w - 8, y - vh + 2, 2, 3, P.ink); }
        if (type === 'longtable') { rect(ctx, x + 4, y - vh + 4, w - 8, d - 8, '#d8ccb0'); for (let i = 8; i < w - 8; i += 12) { ellipse(ctx, x + i, y - vh + 9, 2, 1, P.stone3); } }
        if (f.mapTable) { rect(ctx, x + 2, y - vh + 2, w - 4, d - 4, P.paper); for (let i = 0; i < 6; i++) rect(ctx, x + 4 + i * 4, y - vh + 4 + (i % 3) * 3, 3, 1, P.red2); rect(ctx, x + 6, y - vh + 6, 1, 6, P.paperD); }
      }
      break;
    }
    case 'lootchest': { drawChest(ctx, f, x, y, t); return; }
    case 'crate': {
      if (f.broken) {
        // splintered planks on the floor
        const r = f.seed;
        for (let i = 0; i < 7; i++) { const a = (r * 7 + i * 53) % 100 / 100 * TAU, d = 2 + (i * 13 + r) % 6; const px0 = x + w / 2 + Math.cos(a) * d * 1.3, py0 = y + d * 0.6 + Math.sin(a) * d * 0.5 + 4; rect(ctx, px0 - 3, py0, 6 - (i % 3), 1, i % 2 ? '#a07a48' : '#7a5632'); px(ctx, px0 - 3, py0 + 1, '#3a2614'); }
        rect(ctx, x + 3, y + d - 4, 5, 2, '#5a4026'); px(ctx, x + w - 4, y + d - 3, P.iron2);
        return;
      }
      const top = '#c09458', topL = '#e0b878', face = '#946a3a', faceD = '#6a4a26', edge = '#2a1a0c';
      rect(ctx, x - 1, y - vh - 1, w + 2, d + vh + 2, edge);                            // dark outline lifts it off the floor
      drawBox(ctx, x, y, w, d, vh, top, face);
      rect(ctx, x, y - vh, w, 1, topL);
      for (let i = 3; i < d; i += 4) rect(ctx, x + 1, y - vh + i, w - 2, 1, '#9a7444'); // lid planks
      const fy = y - vh + d;
      rect(ctx, x, fy, w, 1, faceD); rect(ctx, x, fy + vh - 1, w, 1, faceD);
      for (let i = 0; i < w - 1; i++) { px(ctx, x + i, fy + 1 + Math.round(i * (vh - 3) / (w - 1)), faceD); px(ctx, x + i, fy + vh - 2 - Math.round(i * (vh - 3) / (w - 1)), faceD); } // X brace
      for (const [cx, cy] of [[0, fy], [w - 2, fy], [0, fy + vh - 2], [w - 2, fy + vh - 2]]) rect(ctx, x + cx, cy, 2, 2, '#4a4a52');
      if (f.hp === 1) { px(ctx, x + 4, fy + 2, edge); px(ctx, x + 5, fy + 3, edge); px(ctx, x + 6, fy + 3, edge); px(ctx, x + w - 5, y - vh + 4, edge); } // cracked
      break;
    }
    case 'sideboard': case 'toychest': {
      const top = type === 'toychest' ? '#5a3a5e' : W.t;
      const face = type === 'toychest' ? '#46304a' : W.f;
      drawBox(ctx, x, y, w, d, vh, top, face);
      if (type === 'toychest') { rect(ctx, x + w / 2 - 1, y - vh + d + 2, 2, 2, P.brass); rect(ctx, x + 2, y - vh + d + 1, 2, vh - 2, '#c07a4a'); }
      if (type === 'sideboard') { for (let i = 0; i < 3; i++) { rect(ctx, x + 2 + i * 9, y - vh + d + 2, 8, vh - 4, shade(W.f, -0.15)); px(ctx, x + 6 + i * 9, y - vh + d + 4, P.brass); } }
      break;
    }
    case 'bookshelf': {
      rect(ctx, x, y - vh - 4, w, d + vh + 4, P.woodD); rect(ctx, x, y - vh - 4, w, 2, P.wood3);
      const sh = 4, rows = Math.floor((vh + d) / 6);
      for (let r = 0; r < rows; r++) {
        const yy = y - vh + r * 6;
        rect(ctx, x + 1, yy + 5, w - 2, 1, P.wood2);
        for (let i = 1; i < w - 1;) {
          const bw = 1 + ((hash2(i, r, f.seed) * 3) | 0), bh = 3 + ((hash2(i, r + 9, f.seed) * 2) | 0);
          const c = [P.red, P.teal2, P.plum3, '#6a5a2a', P.navy3, '#3c5a2a', P.red2][(hash2(i, r + 3, f.seed) * 7) | 0];
          if (burnt < 0.5 || hash2(i, r, 7) > burnt) rect(ctx, x + i, yy + 5 - bh, Math.min(bw, w - 1 - i), bh, c);
          i += bw;
        }
      }
      break;
    }
    case 'cabinet': case 'wardrobe': {
      const mim = f.mimicBreath ? Math.round(Math.sin(t * 1.3) * 0.6 + 0.4) : 0;
      rect(ctx, x, y - vh - 2, w, d + vh + 2, W.f); rect(ctx, x - 1, y - vh - 3, w + 2, 2, W.l);
      rect(ctx, x + 2, y - vh + 2, (w >> 1) - 3, vh + d - 4, shade(W.f, -0.12)); rect(ctx, x + (w >> 1) + 1, y - vh + 2, (w >> 1) - 3, vh + d - 4, shade(W.f, -0.12));
      rect(ctx, x + (w >> 1), y - vh + 1, 1 + mim, vh + d - 2, P.woodD);
      px(ctx, x + (w >> 1) - 2, y - vh + (vh >> 1) + 2, P.brass2); px(ctx, x + (w >> 1) + 2, y - vh + (vh >> 1) + 2, P.brass2);
      if (f.glint) { px(ctx, x + (w >> 1), y - vh + (vh >> 1) + 4, P.red3); }
      rect(ctx, x + 1, y + d - 1, 2, 2, P.woodD); rect(ctx, x + w - 3, y + d - 1, 2, 2, P.woodD);
      break;
    }
    case 'clock': {
      rect(ctx, x, y - vh - 6, w, d + vh + 6, P.wood2); rect(ctx, x + 1, y - vh - 6, w - 2, 1, P.wood4);
      ellipse(ctx, x + w / 2, y - vh - 1, 3, 3, P.bone); px(ctx, x + w / 2, y - vh - 2, P.ink); px(ctx, x + w / 2 + (Math.floor(t) % 2), y - vh - 1, P.ink);
      rect(ctx, x + 3, y - vh + 4, w - 6, vh - 2, P.woodD);
      const sw = Math.round(Math.sin(t * Math.PI) * 1.5); rect(ctx, x + w / 2 + sw, y - vh + 5, 1, vh - 6, P.brass); ellipse(ctx, x + w / 2 + sw, y + 1, 1, 1, P.brass2);
      break;
    }
    case 'barrel': {
      rect(ctx, x + 1, y - vh, w - 2, d + vh, '#5a3a22'); rect(ctx, x, y - vh + 2, w, d + vh - 4, '#6a4428');
      ellipse(ctx, x + w / 2, y - vh + 2, w / 2 - 1, 2, '#3a2416');
      rect(ctx, x, y - vh + 4, w, 1, P.iron2); rect(ctx, x, y + d - 3, w, 1, P.iron2);
      rect(ctx, x + 3, y - vh + 7, 5, 4, '#2a1a10'); px(ctx, x + 4, y - vh + 8, P.amber); // oil mark
      break;
    }
    case 'statue': {
      rect(ctx, x, y + d - 5, w, 5, P.stone); rect(ctx, x, y + d - 5, w, 1, P.stone3);
      const bx = x + w / 2;
      rect(ctx, bx - 3, y - vh - 2, 6, vh + d - 3, P.stone2); rect(ctx, bx - 4, y - vh + 4, 8, 6, P.stone2);
      ellipse(ctx, bx, y - vh - 4, 3, 3, P.stone3); rect(ctx, bx - 3, y - vh + 4, 1, 8, P.stone3);
      rect(ctx, bx - 1, y - vh - 4, 2, 1, '#3a3a44'); // blank eyes
      if (f.seed % 2) rect(ctx, bx + 3, y - vh + 2, 2, 7, P.stone2); // raised arm
      break;
    }
    case 'planter': {
      rect(ctx, x + 1, y - 2, w - 2, d + 2, P.stone); rect(ctx, x, y - 3, w, 2, P.stone3); rect(ctx, x + 2, y - 3, w - 4, 1, '#2a2018');
      // dead or strange plant
      const pc = f.seed % 3 === 0 ? P.green2 : '#4a3a2a';
      for (let i = 0; i < 5; i++) { const lx = x + 3 + i * 2; const hh = 6 + ((f.seed * (i + 3)) % 9); rect(ctx, lx, y - 3 - hh, 1, hh, pc); px(ctx, lx + (i % 2 ? 1 : -1), y - 3 - hh, f.seed % 3 === 0 ? P.green : '#6a5a3a'); }
      if (f.seed % 5 === 0) px(ctx, x + 7, y - 14, P.turq); // a single luminous bud
      break;
    }
    case 'bench': { rect(ctx, x, y - vh, w, d - 2, P.iron2); rect(ctx, x, y - vh, w, 1, P.iron3); for (let i = 2; i < w; i += 6) rect(ctx, x + i, y - vh + d - 2, 1, vh, P.iron); rect(ctx, x, y - vh - 5, w, 2, P.iron2); for (let i = 1; i < w; i += 3) px(ctx, x + i, y - vh - 3, P.iron); break; }
    case 'crib': { drawBox(ctx, x, y, w, d, vh, '#d9cfb5', W.f); for (let i = 1; i < w; i += 3) rect(ctx, x + i, y - vh - 4, 1, vh + d + 2, W.t); rect(ctx, x, y - vh - 5, w, 2, W.t); rect(ctx, x + 4, y - vh + 2, 6, 4, '#b8a8c8'); break; }
    case 'horse': {
      const rock = Math.round(Math.sin(t * 0.8 + f.seed) * (f.rocking ? 2 : 0.4));
      rect(ctx, x, y + d - 2, w, 2, W.d); rect(ctx, x + 2, y + d - 4 + rock, w - 4, 2, W.f);
      rect(ctx, x + 3, y - vh + 2 + rock, 10, 6, '#d9cfb5'); rect(ctx, x + 11, y - vh - 3 + rock, 4, 6, '#d9cfb5'); px(ctx, x + 13, y - vh - 2 + rock, P.ink);
      rect(ctx, x + 10, y - vh - 3 + rock, 1, 6, P.red2); rect(ctx, x + 5, y - vh + 2 + rock, 5, 2, P.red); break;
    }
    case 'globe': { rect(ctx, x + 4, y + d - 3, 3, 3, P.wood2); rect(ctx, x + 5, y - vh + 6, 1, vh, P.wood2); ellipse(ctx, x + 5, y - vh + 2, 5, 5, P.teal2); rect(ctx, x + 2, y - vh, 3, 2, '#c8a050'); rect(ctx, x + 6, y - vh + 3, 3, 2, '#c8a050'); rect(ctx, x, y - vh + 2, 1, 1, P.brass); break; }
    case 'piano': { drawBox(ctx, x, y, w, d, vh, '#141018', '#0e0b12'); for (let i = 1; i < w - 1; i += 2) rect(ctx, x + i, y - vh + d - 3, 1, 3, i % 4 === 1 ? P.bone : '#141018'); rect(ctx, x, y - vh, w, 1, '#3a2a40'); break; }
    case 'bed': {
      drawBox(ctx, x, y, w, d, vh, '#4a2a3e', W.f);
      rect(ctx, x + 1, y - vh + 1, w - 2, 8, P.bone); rect(ctx, x + 3, y - vh + 2, 8, 5, '#efe6cf'); rect(ctx, x + w - 11, y - vh + 2, 8, 5, '#efe6cf');
      rect(ctx, x + 1, y - vh + 10, w - 2, d - 11, '#5a2236'); for (let i = 0; i < w - 2; i += 4) rect(ctx, x + 1 + i, y - vh + 10, 2, d - 11, '#6b2a36');
      rect(ctx, x - 1, y - vh - 6, w + 2, 7, W.f); rect(ctx, x - 1, y - vh - 6, w + 2, 1, W.l); break;
    }
    case 'candelabra': case 'brazier': {
      if (type === 'candelabra') {
        rect(ctx, x + 2, y + d - 3, 5, 2, P.brassD); rect(ctx, x + 4, y - vh + 4, 1, vh + d - 6, P.brass);
        rect(ctx, x, y - vh + 4, 9, 1, P.brass); rect(ctx, x, y - vh + 2, 1, 2, P.brass2); rect(ctx, x + 8, y - vh + 2, 1, 2, P.brass2); rect(ctx, x + 4, y - vh, 1, 4, P.brass2);
        // candles: wax stubs
        rect(ctx, x, y - vh, 1, 2, P.bone); rect(ctx, x + 8, y - vh, 1, 2, P.bone); rect(ctx, x + 4, y - vh - 2, 1, 2, P.bone);
        if (f.lit) { drawFlame(ctx, x, y - vh, 0.4, t, f.seed); drawFlame(ctx, x + 8, y - vh, 0.4, t, f.seed + 2); drawFlame(ctx, x + 4, y - vh - 2, 0.45, t, f.seed + 4); }
      } else {
        rect(ctx, x + 2, y + d - 4, w - 4, 4, P.iron); rect(ctx, x + 5, y - vh + 6, 2, vh, P.iron2);
        ellipse(ctx, x + w / 2, y - vh + 4, w / 2, 3, P.iron2); ellipse(ctx, x + w / 2, y - vh + 3, w / 2 - 1, 2, f.lit ? '#3a1a0a' : '#1a1614');
        // symbol plaque
        if (f.sym) { rect(ctx, x + 2, y + d - 3 - 7, 8, 6, '#2a2830'); drawSymbol(ctx, f.sym, x + 3, y + d - 9, f.lit ? P.amber2 : P.bone); }
        if (f.lit) { drawFlame(ctx, x + w / 2 - 2, y - vh + 3, 0.7, t, f.seed); drawFlame(ctx, x + w / 2 + 2, y - vh + 3, 0.8, t, f.seed + 1.4); }
      }
      return;
    }
    case 'curtain': {
      const top = 17, X = x - 1;
      rect(ctx, X - 1, top - 1, 18, 2, P.brass);
      const c1 = f.seed % 2 ? '#6b2a36' : '#3d2450', c2 = shade(c1, 0.2), c3 = shade(c1, -0.3);
      for (let i = 0; i < 18; i++) { const fold = i % 4; rect(ctx, X + i, top + 1, 1, 16 + (fold === 2 ? 1 : 0), fold === 0 ? c2 : fold === 3 ? c3 : c1); }
      rect(ctx, X + 6, top + 6, 6, 2, P.brass2);
      if (burnt > 0.05) { ctx.fillStyle = `rgba(15,8,6,${burnt * 0.85})`; ctx.fillRect(X, top + 1, 18, 17); }
      return;
    }
    case 'portrait': {
      const X = x, Y = 18;
      rect(ctx, X, Y, 14, 11, P.brass); rect(ctx, X + 1, Y + 1, 12, 9, P.brassD); rect(ctx, X + 1, Y, 12, 1, P.brass3);
      const bg = ['#1a2a2a', '#2a1a2a', '#1e2238', '#2a2018'][f.figure != null ? f.figure : f.seed % 4];
      rect(ctx, X + 2, Y + 2, 10, 7, bg);
      // a sitter: head and shoulders, faces scratched or blank
      const fig = f.figure != null ? f.figure : f.seed % 4;
      const skin = '#a88a70';
      rect(ctx, X + 3, Y + 7, 8, 2, ['#3a1a24', '#1a2a3a', '#4a3a5a', '#3a2a1a'][fig]);
      rect(ctx, X + 5, Y + 3, 4, 4, skin);
      if (fig === 0) { rect(ctx, X + 4, Y + 2, 6, 2, '#2a1a10'); }          // woman with dark hair
      if (fig === 1) { rect(ctx, X + 5, Y + 2, 4, 1, '#111'); rect(ctx, X + 5, Y + 6, 4, 1, '#4a3a2a'); } // man, beard
      if (fig === 2) { rect(ctx, X + 6, Y + 4, 3, 3, skin); rect(ctx, X + 5, Y + 3, 4, 1, '#c8a050'); } // child
      if (fig === 3) { rect(ctx, X + 4, Y + 2, 6, 1, P.brass2); }        // crowned figure
      if (!f.sym && f.seed % 3 === 0) rect(ctx, X + 5, Y + 4, 4, 1, '#111'); // scratched-out eyes
      if (f.sym) { rect(ctx, X + 4, Y - 4, 6, 5, P.brassD); drawSymbol(ctx, f.sym, X + 4, Y - 4, P.brass3, true); }
      if (burnt > 0.05) { ctx.fillStyle = `rgba(15,8,6,${burnt * 0.85})`; ctx.fillRect(X, Y, 14, 11); }
      return;
    }
    case 'window': {
      const X = x, Y = 17;
      rect(ctx, X, Y + 2, 14, 13, '#2a2a36'); rect(ctx, X + 1, Y, 12, 2, '#2a2a36');
      rect(ctx, X + 1, Y + 2, 12, 12, '#0e2430'); rect(ctx, X + 2, Y + 1, 10, 1, '#0e2430');
      px(ctx, X + 9, Y + 4, '#cfe8f0'); px(ctx, X + 10, Y + 4, '#9fc8d8'); px(ctx, X + 9, Y + 5, '#9fc8d8'); // moon sliver
      px(ctx, X + 3, Y + 3, '#6a8aa0'); px(ctx, X + 5, Y + 8, '#4a6a80');
      rect(ctx, X + 7, Y + 1, 1, 13, '#2a2a36'); rect(ctx, X + 1, Y + 8, 12, 1, '#2a2a36');
      rect(ctx, X, Y + 15, 14, 1, P.stone3);
      return;
    }
  }
  if (burnt > 0.05 && !f.decor) { ctx.fillStyle = `rgba(14,8,6,${Math.min(0.85, burnt * 0.9)})`; ctx.fillRect(x, y - vh - (FURN[type].wall ? 4 : 0), w, d + vh + (FURN[type].wall ? 4 : 0)); }
  if (f.oiled) { ctx.fillStyle = 'rgba(40,30,10,0.35)'; ctx.fillRect(x, y - vh, w, d); }
}

function drawCharred(ctx, f, x, y, t) {
  const w = f.w, d = f.d;
  if (f.decor) {
    // scorched wall where it hung
    ctx.fillStyle = 'rgba(10,6,4,0.75)'; ctx.fillRect(x - 1, 17, 18, 15);
    for (let i = 0; i < 3; i++) if (Math.sin(t * 2 + i + f.seed) > 0.85) px(ctx, x + 3 + i * 4, 28, P.orange);
    return;
  }
  rect(ctx, x + 1, y + d - 5, w - 2, 5, '#141010'); rect(ctx, x + 2, y + d - 7, w - 4, 3, '#1e1814');
  for (let i = 2; i < w - 2; i += 3) rect(ctx, x + i, y + d - 9 - ((i * 7 + f.seed) % 4), 1, 4 + ((i + f.seed) % 3), '#0e0b0a');
  for (let i = 0; i < w / 4; i++) if (Math.sin(t * 1.5 + i * 2.1 + f.seed) > 0.7) px(ctx, x + 2 + ((i * 5 + f.seed) % (w - 4)), y + d - 4, i % 2 ? P.orange : P.red3);
}

function drawSymbol(ctx, s, x, y, c, small) {
  ctx.fillStyle = c;
  const R = (a, b, w, h) => ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h);
  switch (s) {
    case 'sun': R(2, 0, 1, 1); R(1, 1, 3, 3); R(0, 2, 1, 1); R(4, 2, 1, 1); R(2, 4, 1, 1); break;
    case 'moon': R(1, 0, 2, 1); R(0, 1, 1, 3); R(1, 4, 2, 1); R(3, 1, 1, 1); R(3, 3, 1, 1); break;
    case 'star': R(2, 0, 1, 5); R(0, 2, 5, 1); R(1, 1, 1, 1); R(3, 3, 1, 1); R(3, 1, 1, 1); R(1, 3, 1, 1); break;
    case 'eye': R(1, 1, 3, 1); R(0, 2, 5, 1); R(1, 3, 3, 1); ctx.fillStyle = '#111'; R(2, 2, 1, 1); break;
    case 'key': R(0, 1, 2, 2); R(2, 2, 3, 1); R(4, 3, 1, 1); R(3, 3, 1, 1); break;
    case 'rose': R(1, 0, 3, 3); R(2, 3, 1, 2); R(0, 3, 1, 1); R(3, 4, 1, 1); break;
    case 'bird': R(0, 1, 1, 1); R(1, 2, 3, 1); R(4, 1, 1, 1); R(2, 3, 1, 1); break;
    case 'crown': R(0, 1, 1, 3); R(2, 0, 1, 4); R(4, 1, 1, 3); R(0, 3, 5, 1); break;
  }
}

// ── The Bell-Cage: the expedition's way home. A brass birdcage lift that descends on a chain.
function drawBellCage(ctx, b, sx, sy, t, open) {
  const cx = sx + 12, base = sy + b.d;
  // floor plate with the Society's compass rose
  ellipse(ctx, cx, base - 6, 13, 7, '#1a1814'); ellipse(ctx, cx, base - 6, 12, 6, P.brassD); ellipse(ctx, cx, base - 6, 10, 5, '#3a2e1a');
  rect(ctx, cx - 6, base - 6, 13, 1, P.brass); rect(ctx, cx, base - 10, 1, 9, P.brass); px(ctx, cx, base - 11, P.turq);
  const drop = b.state === 'up' ? 1 : b.state === 'descending' ? 1 - ease(clamp(b.t / 1.6, 0, 1)) : b.state === 'rising' ? ease(clamp(b.t / 1.8, 0, 1)) : 0;
  const oy = -Math.round(drop * 70);
  // chain into the darkness above
  for (let i = 0; i < 12; i++) px(ctx, cx, sy - 60 + oy + i * 3 - 30, i % 2 ? P.iron3 : P.iron2);
  if (drop >= 1) {
    // rope hanging down, with a tassel to pull
    for (let i = 0; i < 26; i++) px(ctx, cx + 9 + Math.round(Math.sin(t * 1.2 + i * 0.2) * 0.6), base - 50 + i, P.red2);
    rect(ctx, cx + 8, base - 25, 3, 3, P.red3); px(ctx, cx + 9, base - 22, P.brass2);
    return;
  }
  const top = base - 34 + oy;
  // dome and bell
  ellipse(ctx, cx, top + 3, 9, 4, P.brass); ellipse(ctx, cx, top + 2, 7, 3, P.brass2); rect(ctx, cx - 1, top - 3, 3, 3, P.brass3);
  ellipse(ctx, cx, top - 4, 2, 1, P.turq);
  // bars
  for (let i = -10; i <= 10; i += 3) { const h = 28 - Math.round(Math.abs(i) * 0.2); rect(ctx, cx + i, top + 4, 1, h, Math.abs(i) > 8 ? P.brassD : P.brass); }
  rect(ctx, cx - 11, top + 31, 23, 2, P.brass); rect(ctx, cx - 11, top + 6, 23, 1, P.brass2); rect(ctx, cx - 11, top + 18, 23, 1, P.brassD);
  // gate
  if (open) { rect(ctx, cx - 4, top + 7, 9, 24, 'rgba(20,16,10,0.7)'); }
  else for (let i = -4; i <= 4; i += 2) rect(ctx, cx + i, top + 7, 1, 24, P.brass2);
  // velvet seat inside
  rect(ctx, cx - 6, top + 26, 13, 4, P.red); rect(ctx, cx - 6, top + 26, 13, 1, P.red2);
  // pilot lamp
  ellipse(ctx, cx, top + 10, 1, 1, P.turq2);
}

// ── Doors
// ── Doors: lacquered blue-violet with stained-glass fanlights, so they read from across a dark room.
const DC_ = { frame: '#1a1436', frameL: '#3a3274', frameH: '#6a5cc0', leaf: '#2c3286', leafD: '#1c1e5c', leafL: '#4a56c4', panel: '#5a3fa6', panelL: '#8a6ae0', glass: '#a88cff', glass2: '#78d8ff', glass3: '#e0c8ff', void: '#07050f', mist: '#2a1d5e', sealed: '#3a3448', sealedL: '#544c66' };
// green doors lead to the house's hidden rooms
const GC = { frame: '#0c2214', frameL: '#1f5a34', frameH: '#46b06a', leaf: '#1d6a3a', leafD: '#103c20', leafL: '#3aa860', panel: '#2a8c4c', panelL: '#72e098', glass: '#8affb0', glass2: '#d0ffe0', glass3: '#52d0a0', void: '#030a05', mist: '#12301c', sealed: DC_.sealed, sealedL: DC_.sealedL };
const DC = DC_;
function doorPalette(door) { const D = door.green ? GC : DC; return door.sealed ? { leaf: DC.sealed, leafD: '#262230', leafL: DC.sealedL, panel: '#2e2a3a', panelL: '#4a4458' } : D; }
// a brass padlock on a short chain
function drawPadlock(ctx, x, y, t, door) {
  const sh = door.rattle > 0 ? Math.round(Math.sin(t * 50) * 1) : 0; x += sh;
  rect(ctx, x, y - 2, 4, 2, '#8a8a92'); rect(ctx, x + 1, y - 2, 2, 1, '#2a2a30');   // shackle
  rect(ctx, x - 1, y, 6, 5, '#120a04');                                               // outline
  rect(ctx, x, y, 4, 4, '#f0c040'); rect(ctx, x, y, 4, 1, '#fff0a0'); rect(ctx, x + 3, y + 1, 1, 3, '#b08420');
  px(ctx, x + 1, y + 2, '#3a2408'); px(ctx, x + 1, y + 3, '#3a2408');               // keyhole
  if (Math.sin(t * 2.2 + door.tx) > 0.93) px(ctx, x, y, '#ffffff');
}
// ── The Pedlar behind his cart: a tall hooded figure with a pack frame of pots and bundles, a long grey beard,
// two lamp-yellow eyes under the hood, and a lantern hung from a crooked pole. He blinks; the lantern sways.
function drawMerchant(ctx, f, x, y, t) {
  const cx = x + 20, feet = y + 2;
  const coat = '#3a3a26', coatL = '#54543a', coatD = '#24241a', hood = '#2e2a20', hoodL = '#4a4232';
  // pack frame behind him, loaded high
  rect(ctx, cx - 11, feet - 36, 22, 26, '#2a1c12');
  rect(ctx, cx - 10, feet - 35, 20, 24, '#4a3422'); rect(ctx, cx - 10, feet - 35, 20, 1, '#6a4c30');
  rect(ctx, cx - 9, feet - 41, 7, 6, '#6a5a48'); rect(ctx, cx - 8, feet - 42, 5, 1, '#8a7a60');         // a pot
  rect(ctx, cx + 2, feet - 40, 7, 5, '#5a3a5a'); rect(ctx, cx + 2, feet - 40, 7, 1, '#7a5a7a');         // a bolt of cloth
  rect(ctx, cx - 1, feet - 44, 3, 9, '#7a7a84'); px(ctx, cx, feet - 45, '#c8c8d0');                     // a rolled map case
  for (let i = 0; i < 4; i++) px(ctx, cx - 9 + i * 6, feet - 33 + (i % 2) * 3, P.brass2);             // buckles
  // the coat
  rect(ctx, cx - 7, feet - 26, 14, 26, coatD); rect(ctx, cx - 6, feet - 26, 12, 26, coat);
  rect(ctx, cx - 6, feet - 26, 2, 26, coatL); rect(ctx, cx - 1, feet - 20, 1, 20, coatD);
  for (let i = 0; i < 3; i++) rect(ctx, cx + 2 + (i % 2), feet - 18 + i * 5, 3, 2, i % 2 ? '#5a3a2a' : '#4a4a6a');  // patches
  // the hood, peaked, and the shadow inside it
  rect(ctx, cx - 6, feet - 34, 12, 9, hood); rect(ctx, cx - 5, feet - 37, 10, 3, hood); rect(ctx, cx - 3, feet - 39, 6, 2, hood); rect(ctx, cx - 1, feet - 41, 3, 2, hood);
  rect(ctx, cx - 5, feet - 37, 2, 11, hoodL);
  rect(ctx, cx - 4, feet - 33, 8, 7, '#0a0806');
  const blink = (t + (f.seed % 7)) % 4.2 < 0.14;
  if (!blink) { px(ctx, cx - 2, feet - 31, '#f0c860'); px(ctx, cx + 1, feet - 31, '#f0c860'); }
  // the beard, long and grey, spilling over the coat
  rect(ctx, cx - 3, feet - 28, 6, 3, '#a8a49a'); rect(ctx, cx - 2, feet - 25, 4, 4, '#bcb8ae'); rect(ctx, cx - 1, feet - 21, 2, 3, '#a8a49a');
  px(ctx, cx - 1, feet - 27, '#d8d4c8');
  // a hand resting on the counter, ringed
  rect(ctx, cx - 10, feet - 12, 4, 3, '#c89c78'); px(ctx, cx - 9, feet - 12, P.brass3);
  // the cart: a counter of dark wood with a striped awning edge and his wares laid out
  const vh = 10;
  rect(ctx, x - 1, y - vh - 1, 42, f.d + vh + 2, '#140c06');
  rect(ctx, x, y - vh, 40, f.d, '#5a3a22'); rect(ctx, x, y - vh, 40, 1, '#7a5634');                  // the counter top
  rect(ctx, x, y - vh + f.d, 40, vh, '#3e2614');                                                   // the front
  for (let i = 0; i < 40; i += 8) { rect(ctx, x + i, y - vh + f.d, 4, 3, '#7a2a2a'); rect(ctx, x + i + 4, y - vh + f.d, 4, 3, '#c8b890'); } // awning trim
  rect(ctx, x + 2, y + f.d - 2, 4, 3, '#2a1a10'); rect(ctx, x + 34, y + f.d - 2, 4, 3, '#2a1a10');  // wheels
  ellipse(ctx, x + 4, y + f.d, 3, 3, '#2a1a10'); ellipse(ctx, x + 36, y + f.d, 3, 3, '#2a1a10');
  ellipse(ctx, x + 4, y + f.d, 1, 1, P.brassD); ellipse(ctx, x + 36, y + f.d, 1, 1, P.brassD);
  // wares on the counter: a red-gold wick, a bone key, a warm stone, a whistle, gloves, a lantern lens
  const items = [['#e06a30', '#f0c860'], ['#e8e0cc', '#a89c80'], ['#c05a3a', '#f09a5a'], [P.brass2, P.brass3], ['#a83a2a', '#d85a3a'], ['#78d8ff', '#d0f0ff']];
  items.forEach(([a, b], i) => { const ix = x + 3 + i * 6, iy = y - vh + 3 + (i % 2) * 4; rect(ctx, ix, iy, 4, 3, a); px(ctx, ix + 1, iy, b); if (Math.sin(t * 2 + i * 1.7) > 0.93) px(ctx, ix + 3, iy, '#ffffff'); });
  // the lantern pole, and the lantern swaying on its hook
  rect(ctx, x + 38, y - 40, 2, 40, '#3a2818'); rect(ctx, x + 34, y - 40, 6, 2, '#3a2818');
  const sw = Math.round(Math.sin(t * 1.3) * 1);
  px(ctx, x + 34 + sw, y - 38, P.iron2);
  rect(ctx, x + 32 + sw, y - 37, 5, 1, P.brassD); rect(ctx, x + 32 + sw, y - 36, 5, 7, '#2a1a0c');
  rect(ctx, x + 33 + sw, y - 35, 3, 5, '#f0a84a'); px(ctx, x + 34 + sw, y - 34, '#fff0a0');
  rect(ctx, x + 32 + sw, y - 29, 5, 1, P.brassD);
}

// underground ways on: a timber-propped opening in the rock, with a ladder going up into the house
// ── The puzzle room's mechanism, on a veined marble plinth: a cipher box, a board of signs, or a stopped clock.
// It glows faintly turquoise while it waits to be examined, and warm gold once it has been opened.
function drawMechanism(ctx, f, x, y, t) {
  const w = f.w, d = f.d, done = f.solved;
  // the plinth: pale marble, a darker veined front, a brass band
  rect(ctx, x - 1, y + d - 1, w + 2, 2, 'rgba(0,0,0,0.5)');
  drawBox(ctx, x, y, w, d, 6, '#2e423a', '#1c2a25', '#d8b25a');
  rect(ctx, x, y - 6, w, 1, '#d8b25a'); rect(ctx, x, y - 6 + d + 3, w, 1, '#8a6a2e');
  for (let i = 0; i < 5; i++) px(ctx, x + 3 + i * 4, y - 6 + d + 4 + (i % 2), '#3e5a4e');
  px(ctx, x + 3, y - 6 + 3, '#4e6a5e'); px(ctx, x + w - 5, y - 6 + 7, '#4e6a5e'); px(ctx, x + 9, y - 6 + 9, '#4e6a5e');
  // the plinth's top: veined, with brass studs at the corners and a thin inlaid line
  for (let i = 0; i < 7; i++) px(ctx, x + 4 + i * 2 + (i % 3), y - 6 + 2 + (i % 4) * 2, '#3e5a4e');
  for (const [cx0, cy0] of [[1, 1], [w - 2, 1], [1, d - 2], [w - 2, d - 2]]) px(ctx, x + cx0, y - 6 + cy0, '#f3dc8e');
  rect(ctx, x + 2, y - 6 + d - 3, w - 4, 1, '#8a6a2e');
  const top = y - 6 + 3; // where things stand on the plinth
  const glow = done ? 'rgba(255,208,138,' : 'rgba(95,224,200,';
  const pulse = 0.25 + 0.15 * Math.sin(t * 2.4);
  if (f.puzzle === 'cipher') {
    // a walnut box bound in brass, its lid engraved, four dials across the front
    const bx = x + 3, by = top - 2;
    rect(ctx, bx, by - 8, 18, 10, '#4a2414'); rect(ctx, bx, by - 8, 18, 1, '#6e3a22');
    rect(ctx, bx, by - 14, 18, 6, done ? '#2a120a' : '#5a2e1a'); rect(ctx, bx + 1, by - 14, 16, 1, '#8a4a2a');
    if (done) { rect(ctx, bx, by - 20, 18, 6, '#5a2e1a'); rect(ctx, bx + 1, by - 20, 16, 1, '#8a4a2a'); rect(ctx, bx + 2, by - 13, 14, 3, '#ffd08a'); }
    for (const xx of [0, 17]) rect(ctx, bx + xx, by - 14, 1, 16, '#b08a3e');
    rect(ctx, bx, by - 9, 18, 1, '#d8b25a');
    for (let i = 0; i < 4; i++) { rect(ctx, bx + 2 + i * 4, by - 6, 3, 4, '#1a0e08'); rect(ctx, bx + 3 + i * 4, by - 5, 1, 2, '#f3dc8e'); }
    if (!done) for (let i = 0; i < 4; i++) px(ctx, bx + 3 + i * 4, by - 12, '#d8b25a');
  } else if (f.puzzle === 'board') {
    // a slab of dark stone on a brass stand, six carved signs set in it
    const bx = x + 2, by = top - 3;
    rect(ctx, x + w / 2 - 1, by - 4, 2, 5, '#b08a3e');
    rect(ctx, bx, by - 20, 20, 16, '#1c2422'); rect(ctx, bx, by - 20, 20, 1, '#3a4a44'); rect(ctx, bx, by - 5, 20, 1, '#0a0e0d');
    rect(ctx, bx - 1, by - 21, 22, 1, '#b08a3e'); rect(ctx, bx - 1, by - 4, 22, 1, '#6e5222');
    for (let i = 0; i < 6; i++) {
      const tx = bx + 2 + (i % 3) * 6, ty = by - 18 + Math.floor(i / 3) * 6;
      rect(ctx, tx, ty, 5, 5, '#8a6a2e'); rect(ctx, tx, ty, 5, 1, '#d8b25a'); px(ctx, tx + 2, ty + 2, done ? '#ffd08a' : '#2a1a10');
    }
  } else {
    // a brass-cased clock, stopped at twelve, its pendulum hanging still
    const bx = x + w / 2 - 6, by = top - 1;
    rect(ctx, bx, by - 24, 12, 24, '#4a2414'); rect(ctx, bx, by - 24, 12, 1, '#6e3a22'); rect(ctx, bx + 11, by - 24, 1, 24, '#2a120a');
    rect(ctx, bx - 1, by - 26, 14, 2, '#b08a3e'); rect(ctx, bx + 3, by - 28, 6, 2, '#b08a3e');
    ellipse(ctx, bx + 6, by - 18, 5, 5, '#b08a3e'); ellipse(ctx, bx + 6, by - 18, 4, 4, '#efe6cf');
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; px(ctx, bx + 6 + Math.round(Math.cos(a) * 3.4), by - 18 + Math.round(Math.sin(a) * 3.4), '#8a7a5a'); }
    const pz = G.room && G.room.puzzle, hh = done && pz ? pz.answer : [12, 0];
    const ha = ((hh[0] % 12) + hh[1] / 60) / 12 * TAU - Math.PI / 2, ma = hh[1] / 60 * TAU - Math.PI / 2;
    px(ctx, bx + 6 + Math.round(Math.cos(ha) * 2), by - 18 + Math.round(Math.sin(ha) * 2), '#1a1008');
    for (let k = 1; k <= 3; k++) px(ctx, bx + 6 + Math.round(Math.cos(ma) * k), by - 18 + Math.round(Math.sin(ma) * k), '#2a1a10');
    rect(ctx, bx + 2, by - 11, 8, 9, '#1a0e08'); rect(ctx, bx + 2, by - 11, 8, 1, '#b08a3e');
    const sw = done ? Math.round(Math.sin(t * 3) * 2) : 0;
    rect(ctx, bx + 6 + Math.round(sw / 2), by - 10, 1, 5, '#b08a3e'); rect(ctx, bx + 5 + sw, by - 5, 3, 2, '#d8b25a');
  }
  // a faint light over it while it waits, warm once opened
  ctx.fillStyle = glow + (done ? 0.18 : pulse * 0.4) + ')';
  ctx.fillRect(x + 2, top - 22, w - 4, 1);
  if (!done && Math.sin(t * 1.7) > 0.7) px(ctx, x + w - 5, top - 16, '#a6fff0');
}

function drawUnderDoor(ctx, door, sx, sy, t) {
  const open = door.openT || 0, wood = '#4a3422', woodL = '#6a4c30', woodD = '#2a1c12';
  if (door.side === 'N') {
    const X = sx + 1, Yb = sy + 16;
    rect(ctx, X - 1, Yb - 22, 16, 22, '#020405');                       // the black hole in the rock
    for (let i = 0; i < 16; i += 2) px(ctx, X - 1 + i, Yb - 23 + ((i * 7) % 3), '#16292d'); // ragged top edge
    rect(ctx, X - 3, Yb - 22, 3, 22, wood); rect(ctx, X - 3, Yb - 22, 1, 22, woodL);   // props
    rect(ctx, X + 14, Yb - 22, 3, 22, wood); rect(ctx, X + 16, Yb - 22, 1, 22, woodD);
    rect(ctx, X - 4, Yb - 25, 22, 3, wood); rect(ctx, X - 4, Yb - 25, 22, 1, woodL);   // lintel beam
    // a ladder rising out of sight
    for (const lx of [X + 3, X + 10]) rect(ctx, lx, Yb - 22, 1, 22, '#5a4028');
    for (let ry = Yb - 3; ry > Yb - 22; ry -= 4) rect(ctx, X + 3, ry, 8, 1, '#6a4c30');
    for (let i = 0; i < 3; i++) rect(ctx, X, Yb - 3 - i * 2 + Math.round(Math.sin(t * 1.1 + i) * 0.6), 14, 1, `rgba(120,180,170,${0.12 - i * 0.03 + open * 0.1})`);
    rect(ctx, X - 2, Yb, 18, 2, '#1c2a2c'); rect(ctx, X - 2, Yb, 18, 1, '#2c4044');   // trodden earth at the foot
  } else {
    const s = door.side === 'W' ? 1 : -1;
    rect(ctx, sx, sy + 1, 16, 14, '#020405');
    for (let i = 0; i < 3; i++) rect(ctx, s > 0 ? sx + i * 3 : sx + 13 - i * 3, sy + 1, 3, 14, `rgba(100,160,150,${0.04 + i * 0.04 + open * 0.1})`);
    for (const jy of [sy - 2, sy + 14]) { rect(ctx, sx + 1, jy, 14, 3, wood); rect(ctx, sx + 1, jy, 14, 1, woodL); }
    rect(ctx, s > 0 ? sx + 13 : sx, sy + 1, 3, 14, '#1c2a2c');
  }
}
// a trapdoor in the floor, or a crawl-hole low in the north wall
function drawHatch(ctx, h, x, y, t) {
  const o = h.openT || 0;
  if (h.kind === 'tunnel') {
    // torn paper and broken plaster around a black hole, rubble on the floor
    const top = y - 13;
    rect(ctx, x - 7, top + 1, 14, 12, '#020405'); rect(ctx, x - 6, top, 12, 1, '#020405'); rect(ctx, x - 5, top - 1, 9, 1, '#020405');
    for (let i = -7; i <= 6; i += 2) px(ctx, x + i, top + 1 + ((i * 5 + 9) % 3), '#6a5a48');   // broken plaster edge
    rect(ctx, x - 8, top + 3, 1, 9, '#3a2c22'); rect(ctx, x + 7, top + 4, 1, 8, '#3a2c22');
    for (let i = 0; i < 3; i++) rect(ctx, x - 4 + i * 4, top + 7 + (i % 2), 2, 1, `rgba(120,180,170,${0.1 + o * 0.15})`); // cold air
    for (const [a, b, c] of [[-9, 0, '#5a4c40'], [-6, 2, '#4a3e34'], [7, 1, '#5a4c40'], [3, 3, '#3a3028'], [10, 3, '#4a3e34']]) rect(ctx, x + a, y + b, 2, 1, c); // rubble
    return;
  }
  // timber trapdoor in an iron frame, an iron ring to lift it
  rect(ctx, x - 8, y - 8, 16, 16, '#0c0e10');
  if (o > 0) { rect(ctx, x - 7, y - 7, 14, 14, '#020304'); for (let i = 0; i < 3; i++) rect(ctx, x - 6, y - 5 + i * 4, 12, 1, 'rgba(110,170,160,0.14)'); }
  const lift = Math.round(o * 8);
  for (let i = 0; i < 4; i++) { const c = i % 2 ? '#4a3220' : '#563a26'; rect(ctx, x - 7 + i * 3.5, y - 7 - lift, 3, 14 - lift, c); rect(ctx, x - 7 + i * 3.5, y - 7 - lift, 3, 1, '#6e4c30'); }
  rect(ctx, x - 7, y - 5 - lift, 14, 1, '#2a2a30'); rect(ctx, x - 7, y + 4 - lift, 14, 1, '#2a2a30'); // iron straps
  if (!o) { ctx.strokeStyle = '#8a8a92'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.5, 2.5, 2, 0, 0, TAU); ctx.stroke(); px(ctx, x, y - 2, '#c8c8d0'); }
  rect(ctx, x - 8, y + 8, 16, 1, '#2a3032');
}
// iron jaws set in the dirt; sprung, they lie shut (on whatever they took)
function drawBearTrap(ctx, tr, x, y, t) {
  const ir = '#5a5e66', irL = '#9aa0aa', irD = '#2a2c32';
  // chain to a stake
  for (let i = 0; i < 4; i++) px(ctx, x + 6 + i, y + 2 + (i & 1), i % 2 ? irD : ir);
  rect(ctx, x + 10, y + 1, 2, 2, '#3a2c20');
  if (!tr.sprung) {
    ctx.strokeStyle = ir; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.5, 6.5, 3.5, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = irD; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.5, 4.5, 2.2, 0, 0, TAU); ctx.stroke();
    for (let i = -5; i <= 5; i += 2) { px(ctx, x + i, y - 2, irL); px(ctx, x + i + 1, y + 3, irL); } // teeth
    rect(ctx, x - 1, y, 3, 2, '#7a6a4a'); px(ctx, x, y, '#a89060');                                // the pan
    rect(ctx, x - 8, y, 2, 1, irD); rect(ctx, x + 7, y, 2, 1, irD);                                  // springs
    if (Math.sin(t * 1.7 + tr.x) > 0.95) px(ctx, x - 3, y - 2, '#ffffff');
  } else {
    const k = Math.min(1, (G.t - (tr.snapT || -9)) * 12);
    rect(ctx, x - 6, y - 1, 13, 3, irD);
    for (let i = -6; i <= 6; i += 2) { px(ctx, x + i, y - 2 + (k < 1 ? 1 : 0), irL); px(ctx, x + i + 1, y + 2, ir); }
    rect(ctx, x - 6, y, 13, 1, ir);
    rect(ctx, x - 8, y, 2, 1, irD); rect(ctx, x + 7, y, 2, 1, irD);
  }
}
function drawDoor(ctx, door, sx, sy, t, R) {
  if (door.under && door.kind === 'exit') return drawUnderDoor(ctx, door, sx, sy, t);
  const open = door.openT || 0, C = doorPalette(door), DC = door.green ? GC : DC_;
  if (door.side === 'N') {
    const X = sx + 1, Yb = sy + 16; // leaf spans X..X+14, from Yb-18 to Yb
    // frame with a round arch reaching up into the wall top
    rect(ctx, X - 3, Yb - 24, 20, 24, DC.frame);
    for (let k = 0; k < 3; k++) rect(ctx, X - 3 + (3 - k), Yb - 27 + k, 20 - 2 * (3 - k), 1, DC.frame);
    rect(ctx, X - 2, Yb - 23, 1, 23, DC.frameL); rect(ctx, X + 15, Yb - 23, 1, 23, DC.frameL);
    rect(ctx, X - 1, Yb - 26, 16, 1, DC.frameH);
    if (door.kind === 'final') {
      rect(ctx, X, Yb - 24, 14, 24, '#1a1218'); for (let i = 0; i < 14; i += 2) px(ctx, X + i, Yb - 22 + ((i * 5) % 20), P.bone);
      ellipse(ctx, X + 7, Yb - 11, 3, 3, P.brass2); px(ctx, X + 7, Yb - 11, P.turq); return;
    }
    // fanlight: a half-round of stained glass
    rect(ctx, X, Yb - 24, 14, 5, DC.void);
    for (let i = 0; i < 14; i++) { const d = Math.abs(i - 6.5); const hh = d < 3 ? 5 : d < 5.5 ? 4 : 3; const c = i % 4 === 1 ? DC.glass2 : i % 4 === 3 ? DC.glass3 : DC.glass; rect(ctx, X + i, Yb - 19 - hh + 1, 1, hh - 1, c); }
    rect(ctx, X + 6, Yb - 23, 2, 4, DC.frame); rect(ctx, X, Yb - 19, 14, 1, DC.frame);
    // the room beyond: violet dark with a slow mist
    rect(ctx, X, Yb - 18, 14, 18, DC.void);
    for (let i = 0; i < 4; i++) rect(ctx, X, Yb - 4 - i * 2 + Math.round(Math.sin(t * 1.3 + i) * 0.6), 14, 1, (door.green ? 'rgba(60,200,110,' : 'rgba(90,60,200,') + (0.25 - i * 0.05) + ')');
    const w = Math.round(14 * (1 - open * 0.86));
    if (w > 0) {
      rect(ctx, X, Yb - 18, w, 18, C.leaf); rect(ctx, X + w - 1, Yb - 18, 1, 18, C.leafD); rect(ctx, X, Yb - 18, w, 1, C.leafL);
      if (w > 5) {
        const pw = w - 4;
        rect(ctx, X + 2, Yb - 16, pw, 6, C.panel); rect(ctx, X + 2, Yb - 16, pw, 1, C.panelL); rect(ctx, X + 2, Yb - 16, 1, 6, C.panelL);
        rect(ctx, X + 2, Yb - 8, pw, 6, C.panel); rect(ctx, X + 2, Yb - 8, pw, 1, C.panelL); rect(ctx, X + 2, Yb - 8, 1, 6, C.panelL);
      }
      if (w > 10) { rect(ctx, X + w - 3, Yb - 10, 2, 2, P.brass2); px(ctx, X + w - 3, Yb - 10, P.amber3); }
      if (door.sealed) { for (let i = 0; i < w; i++) { px(ctx, X + i, Yb - 17 + Math.round(i * 16 / 14), P.iron3); px(ctx, X + i, Yb - 2 - Math.round(i * 16 / 14), P.iron3); } }
      if (door.locked && w > 8) { for (let i = 0; i < w; i++) px(ctx, X + i, Yb - 11 + (i % 3 === 1 ? 1 : 0), i % 2 ? '#6a6a74' : '#9a9aa4'); drawPadlock(ctx, X + 5, Yb - 10, t, door); } // a chain across the leaf
    }
    // threshold step on the floor
    rect(ctx, X - 2, Yb, 18, 2, DC.frameL); rect(ctx, X - 2, Yb, 18, 1, DC.frameH);
  } else if (door.side === 'W' || door.side === 'E') {
    // seen from above: a gap through the wall, framed jambs, and the top edge of the leaf
    const s = door.side === 'W' ? 1 : -1, xe = door.side === 'W' ? sx + 16 : sx, xin = (x, w) => s > 0 ? x - w : x; // x of a strip of width w ending at the room edge
    rect(ctx, sx, sy + 1, 16, 14, DC.void);
    for (let i = 0; i < 4; i++) rect(ctx, s > 0 ? sx + i * 2 : sx + 14 - i * 2, sy + 1, 2, 14, (door.green ? 'rgba(60,210,110,' : 'rgba(90,60,210,') + (0.05 + i * 0.05 + open * 0.12) + ')');
    // jamb tops, north and south, standing proud of the wall
    for (const jy of [sy - 3, sy + 15]) {
      rect(ctx, xin(xe + s * 4, 14), jy, 14, 4, DC.frame);
      rect(ctx, xin(xe + s * 4, 14), jy, 14, 1, DC.frameH);
      rect(ctx, xin(xe + s * 4, 5), jy + 1, 5, 3, DC.frameL);
      rect(ctx, xin(xe + s * 4, 1), jy, 1, 4, DC.glass);
    }
    // threshold on the floor
    rect(ctx, xin(xe + s * 4, 4), sy + 1, 4, 14, DC.frameL); rect(ctx, xin(xe + s * 4, 1), sy + 1, 1, 14, DC.frameH);
    // the top edge of the leaf, lit from the room; it swings in on its north hinge
    const top = door.sealed ? { m: DC.sealedL, l: '#7a7290', d: '#2a2634', p: '#3a3448' } : door.green ? { m: '#3aa860', l: '#9affc0', d: '#123e22', p: '#2a8c4c' } : { m: '#5a64d8', l: '#9aa0ff', d: '#262a78', p: '#8a62e0' };
    const hx = xe - s * 1, hy = sy + 1, a = open * 1.25, len = 14;
    for (let i = 0; i < len; i++) {
      const x = Math.round(hx + s * Math.sin(a) * i), y = Math.round(hy + Math.cos(a) * i);
      rect(ctx, x - 2, y, 5, 1, top.m);
      px(ctx, x + 2 * s, y, top.l); px(ctx, x - 2 * s, y, top.d);
      if (i === 3 || i === 10) rect(ctx, x - 1, y, 3, 1, top.p);
      if (i === 8 && open < 0.3) { rect(ctx, s > 0 ? x + 3 : x - 4, y, 2, 2, P.brass2); px(ctx, s > 0 ? x + 3 : x - 3, y, P.amber3); }
    }
    if (door.sealed) for (let i = 2; i < 14; i += 4) rect(ctx, xin(xe + s * 1, 6), sy + i, 6, 1, P.iron3);
    if (door.locked && open < 0.2) drawPadlock(ctx, s > 0 ? xe + 2 : xe - 6, sy + 6, t, door);
  } else {
    const X = sx + 2, Y = sy + 2;
    rect(ctx, X - 1, Y, 14, 5, P.woodD); rect(ctx, X, Y, 12, 3, '#3a2214'); rect(ctx, X, Y, 12, 1, '#5a3a22');
  }
}
// additive pass: the fanlight glass catches whatever light lies beyond
function drawDoorGlow(ctx, door, sx, sy, t) {
  if (door.kind !== 'exit' || door.sealed) return;
  if (door.hidden) {
    // green light seeping round the edges of the bookshelf that hides it
    const k = 0.5 + 0.5 * Math.sin(t * 1.3 + door.tx);
    ctx.fillStyle = `rgba(90,255,140,${0.18 + 0.22 * k})`;
    ctx.fillRect(sx - 7, sy - 2, 1, 27); ctx.fillRect(sx + 22, sy - 2, 1, 27);
    ctx.fillStyle = `rgba(90,255,140,${0.1 + 0.12 * k})`; ctx.fillRect(sx - 5, sy + 26, 26, 1);
    glowDot(ctx, sx + 8, sy + 26, 10, 'rgba(90,255,140,A)', 0.08 + 0.08 * k);
    return;
  }
  const a = (door.under ? 0.1 : door.locked ? 0.14 : 0.22) + 0.06 * Math.sin(t * 0.9 + door.tx) + (door.openT || 0) * 0.3;
  const col = door.under ? 'rgba(130,200,190,A)' : door.green ? 'rgba(100,255,150,A)' : 'rgba(150,110,255,A)';
  if (door.side === 'N') glowDot(ctx, sx + 8, sy - 2, 9 + (door.openT || 0) * 8, col, a);
  else { const s = door.side === 'W' ? 1 : -1, xe = door.side === 'W' ? sx + 16 : sx; glowDot(ctx, xe - s * 6, sy + 8, 8 + (door.openT || 0) * 8, col, a); }
}

// chests read from across the room: lacquered colour by what they hold, brass lock, dark outline
const CHEST = {
  red:  { body: '#8c2a1c', bodyD: '#5a160e', lid: '#b03a26', lidL: '#e06a48', band: '#3a2418', bandL: '#5a3a28', lock: '#f4c840', gem: '#ffb060' },
  blue: { body: '#22428c', bodyD: '#13285e', lid: '#2e58b0', lidL: '#6a98e8', band: '#a8b4c8', bandL: '#e0e8f4', lock: '#f4c840', gem: '#9ad0ff' },
  gold: { body: '#5a2a7c', bodyD: '#36144e', lid: '#7a3aa4', lidL: '#b070e0', band: '#d8a838', bandL: '#ffe08a', lock: '#fff0a0', gem: '#ffe060' }
};
function drawChest(ctx, c, sx, sy, t) {
  const x = sx, y = sy, C = CHEST[c.tier || 'gold'];
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, y + 8, 17, 2);                  // contact shadow
  if (c.open) {
    rect(ctx, x - 1, y - 15, 18, 24, '#0c0604');
    rect(ctx, x, y - 14, 16, 7, C.bodyD); rect(ctx, x, y - 14, 16, 1, C.lid); rect(ctx, x + 3, y - 14, 1, 7, C.band); rect(ctx, x + 12, y - 14, 1, 7, C.band); // lid thrown back
    rect(ctx, x, y - 7, 16, 4, '#140a06'); rect(ctx, x + 1, y - 6, 14, 2, '#0a0604');    // empty inside
    if (Math.sin(t * 3) > 0.5) px(ctx, x + 6, y - 5, C.gem);
    rect(ctx, x, y - 3, 16, 11, C.body); rect(ctx, x, y + 6, 16, 2, C.bodyD); rect(ctx, x, y - 3, 16, 1, C.lidL);
    rect(ctx, x + 3, y - 3, 1, 11, C.band); rect(ctx, x + 12, y - 3, 1, 11, C.band);
    return;
  }
  rect(ctx, x - 1, y - 10, 18, 19, '#0c0604');                                         // outline
  // domed lid
  rect(ctx, x + 1, y - 10, 14, 1, C.lid); rect(ctx, x, y - 9, 16, 6, C.lid); rect(ctx, x + 1, y - 9, 14, 1, C.lidL); rect(ctx, x, y - 8, 1, 4, C.bodyD); rect(ctx, x + 15, y - 8, 1, 4, C.bodyD);
  rect(ctx, x, y - 4, 16, 1, '#1a0c06');                                                // seam
  // body
  rect(ctx, x, y - 3, 16, 11, C.body); rect(ctx, x, y + 6, 16, 2, C.bodyD); rect(ctx, x, y - 3, 16, 1, shade(C.body, 0.25));
  for (let i = 1; i < 16; i += 5) px(ctx, x + i, y + 2, C.bodyD);                      // wood grain
  // bands and brass corners
  for (const bx of [3, 12]) { rect(ctx, x + bx, y - 10, 1, 18, C.band); px(ctx, x + bx, y - 9, C.bandL); px(ctx, x + bx, y - 2, C.bandL); }
  for (const [cx, cy] of [[0, -9], [14, -9], [0, 6], [14, 6]]) rect(ctx, x + cx, y + cy, 2, 2, C.band);
  // the lock: yellow brass, a keyhole, and a glint now and then
  const locked = c.locked;
  rect(ctx, x + 6, y - 6, 4, 6, '#140a04'); rect(ctx, x + 6, y - 6, 4, 5, locked ? '#8a8a92' : C.lock); rect(ctx, x + 6, y - 6, 4, 1, locked ? '#c8c8d0' : '#fff6c0');
  px(ctx, x + 7, y - 4, '#2a1606'); px(ctx, x + 7, y - 3, '#2a1606');
  if (Math.sin(t * 1.7 + x * 0.3) > 0.94) { px(ctx, x + 9, y - 6, '#ffffff'); px(ctx, x + 10, y - 7, 'rgba(255,255,255,0.6)'); }
}

// ── Pickups in the world (small sprites)
function drawPickup(ctx, p, sx, sy, t) {
  const y = sy - (p.z || 0) * 0.6;
  const id = p.id;
  if (id === 'torch') { for (let i = 0; i < 3; i++) { rect(ctx, sx - 4 + i, y - 1 - i, 8, 1, P.wood2); rect(ctx, sx + 3 + i - 1, y - 2 - i, 2, 2, '#2a1a12'); } rect(ctx, sx - 1, y - 3, 1, 3, P.red2); return; }
  if (id === 'stone') { ellipse(ctx, sx - 2, y - 1, 2, 1, P.stone3); ellipse(ctx, sx + 2, y, 2, 1, P.stone2); ellipse(ctx, sx, y - 2, 1, 1, P.stone3); return; }
  drawIcon(ctx, ITEMS[id].icon, Math.round(sx - 8), Math.round(y - 13), t, true);
}
