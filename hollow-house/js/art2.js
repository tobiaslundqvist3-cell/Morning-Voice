'use strict';
// ── Art II: the inhabitants, item icons, door cards, camp and title ─────────────

// ── Hollowling: dust and old cloth under a porcelain mask
function drawHollowling(ctx, e, sx, sy, t) {
  const q = pen(ctx, sx, sy, e.face < 0, e.flash > 0);
  const wind = e.state === 'wind', lunge = e.state === 'attack';
  const sway = Math.round(Math.sin(t * 2 + e.seed) * 0.7);
  const lean = wind ? -2 : lunge ? 3 : 0;
  const cloth = '#3a3430', clothL = '#4e4640', clothD = '#24201e';
  // tattered hem
  for (let i = -5; i <= 5; i++) q.r(i, -2 - ((i + e.seed + Math.floor(t * 2)) % 2), 1, 2 + (i % 3 === 0 ? 1 : 0), clothD);
  q.r(-5 + lean, -9, 10, 7, cloth); q.r(-4 + lean, -11, 8, 3, cloth); q.r(-4 + lean, -11, 8, 1, clothL);
  q.r(-5 + lean, -8, 1, 5, clothL);
  // spindly arms reaching
  const reach = lunge ? 4 : wind ? -1 : 1 + sway;
  q.r(4 + lean, -7, 2 + reach, 1, '#5a5048'); q.p(6 + lean + reach, -6, '#8a7a68'); q.p(6 + lean + reach, -8, '#8a7a68');
  q.r(-6 + lean, -6, 2, 1, '#5a5048');
  // porcelain mask
  const mx = 1 + lean + (lunge ? 1 : 0), my = -14 + (wind ? 1 : 0);
  q.r(mx - 2, my, 6, 6, P.bone); q.r(mx - 1, my - 1, 4, 1, P.bone); q.r(mx - 2, my + 5, 6, 1, P.paperD);
  q.r(mx - 1, my + 2, 1, 2, '#111'); q.r(mx + 2, my + 2, 1, 2, '#111'); q.p(mx + 1, my + 4, '#3a3430');
  if (wind || lunge) { q.p(mx, my + 1, P.red3); q.p(mx + 1, my, P.red3); q.p(mx + 3, my + 3, P.red3); }
}

// ── Lamp Moth: wide wings with painted eyes
function drawMoth(ctx, e, sx, sy, t) {
  const hover = 10 + Math.round(Math.sin(t * 3 + e.seed) * 2);
  ellipse(ctx, sx, sy, 5, 2, 'rgba(0,0,0,0.25)');
  const y = sy - hover - (e.dive ? -6 : 0);
  const flap = e.state === 'wind' ? 0.2 : Math.abs(Math.sin(t * (e.state === 'attack' ? 14 : 7) + e.seed));
  const ww = Math.round(4 + flap * 6), wh = Math.round(3 + flap * 3);
  const f = e.flash > 0;
  const wing = f ? '#fff' : '#c8b898', wingD = f ? '#fff' : '#8a7a5e';
  for (const s of [-1, 1]) {
    ellipse(ctx, sx + s * (ww / 2 + 1), y - 1, ww / 2 + 1, wh, wingD);
    ellipse(ctx, sx + s * (ww / 2 + 1), y - 1, ww / 2, wh - 1, wing);
    if (ww > 6) { ellipse(ctx, sx + s * (ww / 2 + 2), y - 1, 1, 1, P.teal3); px(ctx, sx + s * (ww / 2 + 2), y - 1, '#111'); }
    ellipse(ctx, sx + s * 3, y + 2, 2, 1, wingD);
  }
  rect(ctx, sx - 1, y - 4, 2, 8, f ? '#fff' : '#6a5a44'); px(ctx, sx - 1, y - 5, '#a09070'); px(ctx, sx, y - 5, '#a09070');
  px(ctx, sx - 2, y - 6, '#8a7a5e'); px(ctx, sx + 1, y - 6, '#8a7a5e');
}

// ── The Snuffer: tall robe, brass snuffer bell for a head
function drawSnuffer(ctx, e, sx, sy, t) {
  const q = pen(ctx, sx, sy, e.face < 0, e.flash > 0);
  const bow = e.state === 'snuff' ? Math.min(1, e.st * 2) : e.state === 'wind' ? 0.6 : 0;
  const robe = '#2a1838', robeL = '#3d2450', robeD = '#1a0e24';
  const sway = Math.round(Math.sin(t * 1.4 + e.seed));
  for (let i = -5; i <= 5; i += 2) q.r(i, -2, 1, 2 + ((i + Math.floor(t * 3)) & 1), robeD);
  q.r(-5, -16, 10, 15, robe); q.r(-4, -20, 8, 4, robe); q.r(-5, -16, 1, 14, robeL); q.r(2, -14, 1, 12, robeD);
  // long arms, one holding a hook
  q.r(-7 + sway, -15, 2, 10, robeD); q.r(5, -15, 2, 9, robeD); q.p(-7 + sway, -5, '#8a7a68'); q.p(6, -6, '#8a7a68');
  // neck pole and the snuffer bell, which tips forward when it bows
  const hx = Math.round(bow * 5), hy = Math.round(bow * 6);
  q.r(0 + Math.round(hx / 2), -26 + Math.round(hy / 2), 1, 7, P.brassD);
  q.r(-3 + hx, -32 + hy, 7, 2, P.brass); q.r(-2 + hx, -34 + hy, 5, 2, P.brass2); q.r(-1 + hx, -36 + hy, 3, 2, P.brass2); q.p(0 + hx, -37 + hy, P.brass3);
  q.r(-3 + hx, -30 + hy, 7, 1, '#0a0806');
  if (e.state === 'wind') { q.p(-1 + hx, -31 + hy, P.turq); q.p(1 + hx, -31 + hy, P.turq); }
}

// ── The Unlit: a peeled-wallpaper silhouette. Mostly drawn as eyes, after lighting.
function drawShadeBody(ctx, e, sx, sy, t, light) {
  const a = clamp(e.reveal || 0, 0, 1);
  if (a <= 0.02) return;
  ctx.globalAlpha = a;
  const sway = Math.sin(t * 1.5 + e.seed);
  for (let i = 0; i < 22; i++) {
    const w = Math.round(6 + Math.sin(i * 0.5 + t * 2) * 2 + (i > 12 ? (i - 12) * 0.6 : 0));
    rect(ctx, sx - w / 2 + sway * (i / 22) * 2, sy - 22 + i, w, 1, i % 5 === 0 ? '#1e2a50' : '#06060c');
  }
  // tattered edges with a faint damask pattern, like wallpaper torn off the wall
  for (let i = 0; i < 6; i++) px(ctx, sx - 4 + ((i * 3) % 8), sy - 18 + i * 3, '#2b3d6e');
  if (e.state === 'attack' || e.state === 'wind') { rect(ctx, sx + e.face * 3, sy - 14, e.face * 8, 1, '#06060c'); rect(ctx, sx + e.face * 10, sy - 15, e.face * 2, 3, '#06060c'); }
  ctx.globalAlpha = 1;
}
function drawEyes(ctx, sx, sy, col, open, face = 0) {
  if (open <= 0) return;
  ctx.fillStyle = col; const h = open > 0.5 ? 1 : 1;
  ctx.fillRect(Math.round(sx - 2 + face), Math.round(sy), 1, h); ctx.fillRect(Math.round(sx + 1 + face), Math.round(sy), 1, h);
}

// ── The Wardrobe, awake
function drawMimicAwake(ctx, e, sx, sy, t) {
  const q = pen(ctx, sx, sy, e.face < 0, e.flash > 0);
  const hop = e.state === 'move' ? Math.round(Math.abs(Math.sin(t * 6 + e.seed)) * 2) : 0;
  const jaw = e.state === 'attack' ? 6 : e.state === 'wind' ? 3 : 1 + Math.round(Math.abs(Math.sin(t * 2)));
  const y0 = -hop;
  q.r(-8, -2 + y0, 2, 3, P.woodD); q.r(6, -2 + y0, 2, 3, P.woodD); // stubby legs
  q.r(-9, -28 + y0, 18, 26, P.wood2); q.r(-10, -29 + y0, 20, 2, P.wood4);
  // doors swung open like jaws
  q.r(-9 - jaw, -26 + y0, 3, 22, P.wood3); q.r(6 + jaw, -26 + y0, 3, 22, P.wood3);
  q.r(-6, -26 + y0, 12, 22, '#1a0a0a');
  for (let i = -5; i <= 5; i += 2) { q.r(i, -26 + y0, 1, 2, P.bone); q.r(i, -6 + y0, 1, 2, P.bone); }
  for (let i = -5; i <= 4; i += 3) { q.p(-6, -22 + y0 + i * 1.5 + 8, P.bone); q.p(5, -22 + y0 + i * 1.5 + 8, P.bone); }
  q.r(-3, -12 + y0, 6, 3, P.red2); q.r(-2, -13 + y0, 3, 1, P.red3); // tongue
  q.p(-3, -20 + y0, P.amber2); q.p(2, -20 + y0, P.amber2); // eyes deep inside
}

// ── The Doorwarden: stacked door frames, a lintel stone for a head
function drawLintel(ctx, e, sx, sy, t) {
  const q = pen(ctx, sx, sy, e.face < 0, e.flash > 0);
  const raise = e.state === 'wind' ? Math.min(1, e.st / 0.9) : 0;
  const slam = e.state === 'attack' ? 1 : 0;
  const step = e.state === 'move' ? Math.round(Math.sin(t * 2.5 + e.seed)) : 0;
  q.r(-9, -3 + step, 6, 3, P.stone); q.r(3, -3 - step, 6, 3, P.stone);
  // body: a door frame with a door panel inside
  q.r(-11, -30, 22, 27, P.woodD); q.r(-9, -28, 18, 25, '#4a2a18');
  q.r(-8, -27, 7, 10, '#5a3420'); q.r(1, -27, 7, 10, '#5a3420'); q.r(-8, -15, 7, 10, '#5a3420'); q.r(1, -15, 7, 10, '#5a3420');
  q.p(5, -16, P.brass2);
  // front stone facing (armour)
  q.r(-11, -30, 22, 3, P.stone2); q.r(-11, -30, 3, 27, P.stone2); q.r(8, -30, 3, 27, P.stone2);
  // lintel head with a keyhole eye
  q.r(-12, -37, 24, 7, P.stone3); q.r(-12, -37, 24, 1, '#a0a0ac'); q.r(-1, -35, 2, 3, '#0a0a10'); q.p(0, -34, e.state === 'wind' ? P.red3 : P.turq);
  // door-panel arms, raised to slam
  const ay = Math.round(-26 - raise * 12 + slam * 18);
  q.r(-17, ay, 5, 14, '#5a3420'); q.r(12, ay, 5, 14, '#5a3420'); q.r(-17, ay, 5, 1, P.wood4); q.r(12, ay, 5, 1, P.wood4);
  if (e.burning) for (let i = 0; i < 3; i++) drawFlame(ctx, sx - 6 + i * 6, sy - 24 + (i % 2) * 8, 0.7, t, e.seed + i);
}

// ── The Shrouded Curator (boss)
function drawCurator(ctx, e, sx, sy, t) {
  const q = pen(ctx, sx, sy, e.face < 0, e.flash > 0);
  const sway = Math.sin(t * 1.1) * 1.5;
  const raise = e.state === 'wind' ? Math.min(1, e.st / 0.8) : 0;
  if (!e.unshrouded) {
    const sheet = '#cfc8b8', sheetL = '#e4ded0', sheetD = '#a09888', sheetDD = '#7a7266';
    // a dust sheet over something too tall: a rounded head, sloping shoulders, folds that fall to the floor
    const H = 44, top = -H;
    const lift = raise * 6;
    for (let i = 0; i < H; i++) {
      const k = i / H;
      let w = i < 6 ? Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((6 - i) / 6, 2))) * 5) : Math.round(5 + Math.min(1, (i - 6) / 8) * 6 + (i - 6) * 0.12);
      if (i > 10 && i < 30) w += Math.round(lift * Math.sin(Math.PI * (i - 10) / 20));
      const ox = Math.round(sway * (1 - k) * 0.8);
      const y = top + i;
      q.r(-w + ox, y, w * 2, 1, sheet);
      q.p(-w + ox, y, sheetL); if (w > 2) q.p(-w + 1 + ox, y, sheetL);
      q.p(w - 1 + ox, y, sheetDD); if (w > 3) q.p(w - 2 + ox, y, sheetD);
      if (i > 9) for (const f of [-0.55, -0.15, 0.3, 0.65]) { const fx = Math.round(f * w + ox + Math.sin(i * 0.3 + f * 5 + t * 0.6) * 0.6); q.p(fx, y, i % 3 ? sheetD : sheetDD); }
    }
    // hem dragging on the floor
    for (let i = -16; i <= 16; i += 2) q.r(i, -2 + ((i + 20 + Math.floor(t)) % 3 === 0 ? 1 : 0), 2, 2, (i / 2) % 2 ? sheetD : sheet);
    // a face pressing through the cloth
    q.p(-2 + Math.round(sway), top + 3, sheetDD); q.p(1 + Math.round(sway), top + 3, sheetDD); q.r(-1 + Math.round(sway), top + 6, 2, 1, sheetD);
    if (e.burning) for (let i = 0; i < 4; i++) drawFlame(ctx, sx - 9 + i * 6, sy - 6 - i * 7, 0.8, t, i * 3.1);
  } else {
    // laid bare: a lattice of empty picture frames and brass rods, a gilt frame for a face
    q.r(-1, -40, 2, 38, P.brassD);
    for (let i = 0; i < 4; i++) { const y = -36 + i * 9, w = 10 - i; q.r(-w, y, w * 2, 1, P.brass); q.r(-w, y, 1, 6, P.brass); q.r(w - 1, y, 1, 6, P.brass); q.r(-w, y + 6, w * 2, 1, P.brassD); }
    q.r(-5, -50, 10, 9, P.brass2); q.r(-4, -49, 8, 7, '#0a0808'); q.p(-2, -46, P.turq2); q.p(1, -46, P.turq2);
    const ay = Math.round(-30 - raise * 14);
    q.r(-16, ay, 2, 16, P.brass); q.r(14, ay, 2, 16, P.brass); q.r(-19, ay + 14, 6, 2, P.brass2); q.r(13, ay + 14, 6, 2, P.brass2);
    for (let i = -8; i <= 8; i += 4) q.r(i, -3, 2, 3, P.brassD);
  }
}

// ── Theodric Vane, the Lost Explorer: Elias, forty years on
function drawVane(ctx, e, sx, sy, t) {
  const q = pen(ctx, sx, sy, e.face < 0, e.flash > 0);
  const coat = '#3a4a48', coatL = '#4e605c', coatD = '#26302e';
  const step = e.state === 'move' ? Math.floor(t * 6) % 4 : -1;
  const sw = e.state === 'attack' ? 1 : 0;
  q.r(-4, -4 + (step === 0 ? -1 : 0), 3, 4, '#2a1a14'); q.r(1, -4 + (step === 2 ? -1 : 0), 3, 4, '#2a1a14');
  q.r(-6, -16, 12, 13, coat); q.r(-7, -6, 14, 3, coat); q.r(-6, -16, 1, 12, coatL);
  for (let i = -6; i < 7; i += 3) q.p(i, -3, coatD); // torn hem
  // pinned map scraps
  q.r(-4, -13, 3, 3, P.paper); q.r(2, -10, 3, 4, P.paperD); q.p(-3, -12, P.red2);
  // keys on a chain
  q.p(-2, -8, P.brass2); q.p(-1, -7, P.brass2); q.p(0, -8, P.brass);
  // arms: torch and sabre
  q.r(-8, -15, 2, 8, coat); q.r(6, -15, 2, 8, coat);
  q.r(7, -8 - sw * 4, 1, 9, P.iron3); q.p(7, -9 - sw * 4, P.brass2);
  // scarf, now grey
  q.r(-4, -18, 8, 2, '#6a5a50');
  // face: gaunt, long beard, one cracked lens
  q.r(-3, -23, 6, 5, '#b89a80'); q.r(-3, -19, 6, 4, '#c8c0b0'); q.r(-2, -16, 4, 2, '#c8c0b0');
  q.p(-2, -21, P.turq); q.p(1, -21, '#556'); q.p(2, -22, '#ccd');
  // battered hat with candle stubs melted onto the brim
  q.r(-7, -24, 14, 2, '#22222a'); q.r(-4, -28, 8, 4, '#22222a'); q.r(-4, -25, 8, 1, '#5a3a2a');
  q.r(-6, -27, 1, 3, P.bone); q.r(5, -26, 1, 2, P.bone);
  if (!e.dark) { drawFlame(ctx, sx + (e.face < 0 ? 6 : -6), sy - 27, 0.3, t, 1.1); drawFlame(ctx, sx + (e.face < 0 ? -5 : 5), sy - 26, 0.3, t, 2.3); }
}

// ── Icons: 16×16, used in the HUD, satchel, inspection and in the world ──────────
function drawIcon(ctx, id, x, y, t = 0, world = false) {
  const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
  const E = (a, b, rx, ry, c) => ellipse(ctx, x + a, y + b, rx, ry, c);
  switch (id) {
    case 'torch':
      R(7, 6, 2, 9, P.wood3); R(7, 6, 1, 9, P.wood4); R(6, 4, 4, 3, '#2a1a12'); R(6, 5, 4, 1, P.red);
      drawFlame(ctx, x + 8, y + 5, 0.75, t, 2); break;
    case 'stone': E(5, 10, 3, 2, P.stone2); E(10, 11, 3, 2, P.stone3); E(8, 7, 2, 2, P.stone3); R(9, 10, 2, 1, '#a0a0ac'); R(7, 6, 1, 1, '#a0a0ac'); break;
    case 'oil':
      R(6, 3, 4, 2, P.wood2); R(7, 5, 2, 2, '#8aa0a0'); E(8, 11, 4, 4, '#6a8a8a'); E(8, 11, 3, 3, '#a8742a'); R(7, 9, 2, 1, P.amber2);
      R(5, 9, 1, 3, '#c8e0e0'); R(4, 10, 8, 1, P.paperD); break;
    case 'camphor': E(8, 9, 6, 4, P.iron2); E(8, 8, 6, 4, '#8a9098'); E(8, 8, 4, 2, P.teal3); R(5, 8, 6, 1, P.paper); R(6, 6, 1, 1, '#c8d0d8'); break;
    case 'wickguard': E(8, 8, 5, 5, P.brass); E(8, 8, 3, 3, '#1a1410'); for (let a = 0; a < 6; a++) R(8 + Math.round(Math.cos(a) * 4), 8 + Math.round(Math.sin(a) * 4), 1, 1, '#1a1410'); R(7, 2, 2, 2, P.brass3); break;
    case 'monocle': E(7, 7, 5, 5, P.brass2); E(7, 7, 4, 4, '#1a4a48'); E(6, 6, 2, 2, P.teal4); R(5, 5, 1, 1, P.turq2); for (let i = 0; i < 4; i++) R(11 + i, 11 + i, 1, 1, P.brass); break;
    case 'ember': R(7, 1, 2, 3, P.brass); E(8, 9, 5, 5, '#5a3a3a'); E(8, 9, 4, 4, '#8a2a1a'); E(8, 9, 2, 2, P.orange2); R(8, 8, 1, 1, P.amber3); R(5, 6, 1, 2, 'rgba(255,255,255,0.5)'); break;
    case 'locket': for (let i = 0; i < 6; i++) R(3 + i, 2 + (i % 2), 1, 1, '#a0a0b0'); E(8, 10, 4, 4, '#9a9aaa'); E(8, 10, 3, 3, '#c8c8d8'); E(8, 10, 1, 2, '#6a6a7a'); R(8, 5, 1, 2, '#a0a0b0'); break;
    case 'eye': E(8, 8, 5, 5, P.bone); E(8, 8, 3, 3, '#3a6ac0'); E(8, 8, 1, 1, '#111'); R(6, 6, 1, 1, '#fff'); E(8, 8, 6, 6, 'rgba(0,0,0,0)'); R(3, 8, 1, 1, P.paperD); R(13, 8, 1, 1, P.paperD); break;
    case 'wren':
      E(8, 9, 5, 3, P.brass); E(5, 7, 2, 2, P.brass2); R(2, 7, 2, 1, P.brassD); R(4, 6, 1, 1, '#111'); R(11, 7, 3, 1, P.brassD); R(12, 6, 2, 1, P.brassD);
      R(7, 12, 1, 3, P.iron3); R(10, 12, 1, 3, P.iron3); E(9, 8, 2, 1, P.brass3); R(8, 5, 2, 2, P.iron2); break;
    case 'astrolabe': E(8, 8, 6, 6, P.brass); E(8, 8, 5, 5, P.brassD); E(8, 8, 4, 4, P.navy2); R(8, 3, 1, 10, P.brass2); R(3, 8, 10, 1, P.brass2); R(6, 6, 1, 1, P.amber3); R(10, 10, 1, 1, P.amber3); R(10, 5, 1, 1, P.amber3); R(7, 0, 2, 2, P.brass3); break;
    case 'shard': for (let i = 0; i < 9; i++) R(4 + i, 12 - i, 2, 1, i < 3 ? '#3a5a8a' : '#6a9ad0'); R(11, 4, 2, 1, '#cfe8ff'); R(4, 12, 1, 1, P.brass2); break;
    case 'compass': E(8, 8, 6, 6, P.brass); E(8, 8, 5, 5, P.bone); R(8, 3, 1, 5, P.red2); R(8, 8, 1, 5, '#3a5a8a'); R(7, 7, 3, 3, P.brass2); R(7, 0, 2, 2, P.brass3); R(3, 8, 1, 1, P.ink); R(12, 8, 1, 1, P.ink); break;
    case 'sabre': for (let i = 0; i < 10; i++) R(4 + i, 11 - i - (i > 6 ? 1 : 0), 1, 1, '#c8d0d8'); R(2, 12, 3, 2, P.brass2); R(3, 11, 3, 1, P.brass); R(1, 14, 2, 1, P.wood2); break;
    case 'poker': for (let i = 0; i < 11; i++) R(3 + i, 13 - i, 1, 1, P.iron2); R(12, 3, 2, 1, P.iron3); R(13, 1, 1, 3, P.iron3); E(3, 13, 2, 2, P.iron3); break;
    case 'knife': R(4, 10, 5, 2, P.wood2); R(9, 9, 1, 4, P.brass); for (let i = 0; i < 5; i++) R(10 + i, 10 - (i > 3 ? 1 : 0), 1, 2, '#c8d0d8'); break;
    case 'key': R(2, 5, 6, 6, '#120a04'); R(3, 6, 4, 4, P.brass3); R(4, 7, 2, 2, '#120a04'); R(7, 7, 7, 2, P.brass2); R(7, 7, 7, 1, '#fff0a0'); R(11, 9, 1, 3, P.brass2); R(13, 9, 1, 2, P.brass2); R(3, 6, 1, 1, '#ffffff'); break;
    case 'page': R(3, 2, 10, 12, P.paper); R(3, 2, 10, 1, P.paperD); for (let i = 0; i < 5; i++) R(5, 5 + i * 2, 6 - (i % 2) * 2, 1, '#6a5a3a'); R(11, 12, 2, 2, P.paperD); break;
    case 'slingshot': R(7, 8, 2, 7, P.wood3); R(4, 3, 2, 6, P.wood3); R(10, 3, 2, 6, P.wood3); R(5, 8, 6, 1, P.wood2); R(5, 3, 1, 1, P.red2); R(10, 3, 1, 1, P.red2); R(5, 4, 6, 1, '#6a4a3a'); break;
    case 'satchel': R(3, 5, 10, 9, P.wood2); R(3, 5, 10, 4, P.wood3); R(7, 8, 2, 2, P.brass2); R(5, 2, 6, 1, P.woodD); R(4, 3, 1, 2, P.woodD); R(11, 3, 1, 2, P.woodD); break;
    case 'heart': R(3, 4, 4, 5, P.red3); R(9, 4, 4, 5, P.red3); R(2, 5, 12, 4, P.red3); R(3, 9, 10, 2, P.red3); R(5, 11, 6, 2, P.red3); R(7, 13, 2, 1, P.red3); R(4, 5, 2, 1, '#e08070'); break;
    case 'journal': R(3, 2, 10, 12, '#3a2a20'); R(4, 3, 8, 10, '#5a3a28'); R(12, 4, 1, 8, P.paper); R(6, 6, 4, 1, P.brass); R(7, 7, 2, 3, P.brass); break;
    case 'phoenix': // a coil of red-gold wick, glowing at the tip
      for (let i = 0; i < 10; i++) R(3 + i, 12 - Math.round(Math.sin(i * 0.9) * 3) - (i >> 1), 1, 2, i % 2 ? '#f0c860' : '#e06a30');
      drawFlame(ctx, x + 13, y + 4, 0.6, t, 9); break;
    case 'skeleton': // a toothless key of yellowed bone
      E(5, 6, 3, 3, '#d8ccb0'); E(5, 6, 1, 1, '#3a2a1a'); R(7, 7, 7, 2, '#d8ccb0'); R(7, 7, 7, 1, '#f0e8d0'); R(13, 9, 1, 2, '#c8bca0'); R(3, 4, 1, 1, '#fff'); break;
    case 'hearthstone': // a warm, smooth stone with a slow ember heart
      E(8, 9, 6, 5, '#5a3a32'); E(8, 9, 5, 4, '#7a4a3a'); E(8, 9, 2, 2, '#e06a30'); R(8, 8, 1, 1, '#f0c860'); R(5, 6, 2, 1, '#9a6a5a'); break;
    case 'whistle': // a brass whistle on a red cord
      for (let i = 0; i < 6; i++) R(2 + i, 3 + (i % 2), 1, 1, P.red2); R(7, 6, 7, 4, P.brassD); R(7, 6, 7, 3, P.brass2); R(7, 6, 7, 1, P.brass3); R(10, 7, 2, 1, '#2a1a0c'); E(6, 8, 2, 2, P.brass); break;
    case 'salamander': // a scaled red gauntlet
      R(4, 6, 8, 8, '#7a2a1a'); R(4, 6, 8, 2, '#a83a2a'); for (let i = 0; i < 4; i++) R(4 + i * 2, 3, 1, 4, '#a83a2a'); R(12, 8, 2, 3, '#a83a2a');
      for (let i = 0; i < 3; i++) R(5 + i * 2, 9 + (i % 2), 1, 1, '#d85a3a'); R(4, 13, 8, 1, P.brassD); break;
    case 'lantern': // a ship's lantern with a bright lens
      R(6, 1, 4, 1, P.iron3); R(7, 2, 2, 1, P.iron3); R(4, 3, 8, 2, P.iron2); R(4, 5, 8, 7, '#2a2c32'); R(5, 6, 6, 5, '#78d8ff'); R(6, 7, 4, 3, '#d0f0ff'); R(4, 12, 8, 2, P.iron2); R(7, 8, 2, 1, '#fff'); break;
    case 'note': // a folded note with a red wax seal
      R(3, 3, 10, 11, '#b9a983'); R(3, 3, 10, 1, P.paper); R(4, 4, 9, 9, P.paper); for (let i = 0; i < 4; i++) R(5, 6 + i * 2, 6 - (i % 2) * 2, 1, '#6a5a44'); R(10, 10, 3, 3, P.red2); R(11, 11, 1, 1, P.red3); break;
    case 'chest': // a small iron-bound chest
      R(2, 5, 12, 4, '#7a4e26'); R(3, 4, 10, 1, '#9a6a36'); R(2, 9, 12, 5, '#5a3a1a'); R(4, 4, 1, 10, P.iron2); R(11, 4, 1, 10, P.iron2); R(7, 8, 2, 3, P.brass2); R(2, 9, 12, 1, '#3a2410'); break;
    case 'map': R(2, 3, 12, 10, P.paper); R(6, 3, 1, 10, P.paperD); R(10, 3, 1, 10, P.paperD); R(3, 6, 3, 1, P.red2); R(7, 9, 3, 1, P.red2); R(8, 5, 1, 1, P.ink); break;
  }
  if (world && ['locket', 'eye', 'wren', 'astrolabe', 'shard', 'wickguard', 'monocle', 'ember', 'phoenix', 'skeleton', 'hearthstone', 'whistle', 'salamander', 'lantern'].includes(id)) {
    if (Math.sin(t * 2.5 + x) > 0.85) { R(11, 2, 1, 1, '#fff'); R(10, 3, 3, 1, 'rgba(255,255,255,0.6)'); }
  }
}

// ── The puzzle rooms' signs, large enough to read on a note or a dial: 9×9, '#' ink and '+' a darker accent
const GLYPHS = {
  sun:   ['....#....', '.#.....#.', '...###...', '..#####..', '#.##+##.#', '..#####..', '...###...', '.#.....#.', '....#....'],
  moon:  ['..####...', '.###.....', '###......', '##.......', '##.......', '##.......', '###......', '.###.....', '..####...'],
  star:  ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'],
  eye:   ['.........', '..#####..', '.#.....#.', '#..###..#', '#..#+#..#', '#..###..#', '.#.....#.', '..#####..', '.........'],
  key:   ['..###....', '.#...#...', '.#...#...', '..###....', '...#.....', '...#.....', '...###...', '...#.....', '...##....'],
  rose:  ['...###...', '..##+##..', '..#+#+#..', '..#####..', '...###...', '....#.##.', '.##.#.#..', '..###....', '....#....'],
  bird:  ['.........', '.##......', '####.....', '.#####..#', '..#######', '...#####.', '....##...', '....#....', '...##....'],
  crown: ['.........', '#...#...#', '##.###.##', '#########', '#########', '#+#+#+#+#', '#########', '.........', '.........']
};
function drawGlyph(ctx, s, x, y, c, c2) {
  const g = GLYPHS[s]; if (!g) return;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const ch = g[j][i]; if (ch === '#') rect(ctx, x + i, y + j, 1, 1, c); else if (ch === '+') rect(ctx, x + i, y + j, 1, 1, c2 || c); }
}

// ── Door choice cards: the frames and pictures are in cards.js; the emblem on each card's plate
function drawEmblem(ctx, kind, x, y, F) {
  const R = (a, b, w, h, c) => rect(ctx, x + a, y + b, w, h, c);
  if (kind === 'resource') { R(3, 0, 2, 2, F.gem); R(2, 2, 4, 1, F.trim); R(3, 3, 2, 6, F.trim); }           // a torch
  else if (kind === 'risk') { R(1, 1, 6, 6, F.trim); R(2, 3, 1, 2, '#111'); R(5, 3, 1, 2, '#111'); R(3, 0, 2, 1, F.gem); R(2, 7, 4, 1, F.trimD); } // cracked mask
  else if (kind === 'puzzle') { R(0, 4, 8, 1, F.trim); R(4, 0, 1, 9, F.trim); R(2, 2, 5, 5, F.trimD); R(3, 3, 3, 3, F.gem); } // glyph
  else if (kind === 'merchant') { ellipse(ctx, x + 4, y + 4, 4, 4, F.trimD); ellipse(ctx, x + 4, y + 4, 3, 3, F.trim); R(3, 2, 2, 5, F.trimD); R(4, 3, 1, 1, F.gem); } // a gold coin
  else if (kind === 'under') { R(0, 1, 8, 7, F.trimD); R(1, 2, 6, 5, F.trim); R(1, 4, 6, 1, F.trimD); R(3, 3, 2, 2, F.gem); } // a trapdoor with its ring
  else if (kind === 'passage') { R(1, 1, 2, 8, F.trim); R(1, 1, 6, 2, F.trim); R(6, 0, 1, 4, F.gem); } // a corner, turning away
  else if (kind === 'vault') { R(1, 0, 4, 4, F.trim); R(2, 1, 2, 2, F.c); R(3, 4, 1, 5, F.trim); R(4, 6, 2, 1, F.trim); R(4, 8, 2, 1, F.trim); } // a key
  else if (kind === 'boss') { R(1, 0, 6, 9, F.trim); R(2, 1, 4, 7, '#000'); R(3, 3, 1, 1, F.gem); R(5, 3, 1, 1, F.gem); }
  else { R(4, 0, 1, 9, F.trim); R(0, 4, 9, 1, F.trim); R(3, 3, 3, 3, F.gem); }
}
// ── Title: the house at night, too tall for its own foundations
function drawTitle(ctx, t) {
  const W = 320, H = 180;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#05060f'); g.addColorStop(0.55, '#121838'); g.addColorStop(1, '#241634');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = RNG(5);
  for (let i = 0; i < 90; i++) { const x = r.int(0, W), y = r.int(0, 120); px(ctx, x, y, Math.sin(t * (0.3 + r()) + i) > 0.7 ? '#dfe6ff' : '#3a4266'); }
  ellipse(ctx, 230, 42, 16, 16, '#e8e4cf'); ellipse(ctx, 234, 39, 14, 14, '#d6d0b4');
  const mg = ctx.createRadialGradient(230, 42, 10, 230, 42, 60); mg.addColorStop(0, 'rgba(200,220,255,0.12)'); mg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = mg; ctx.fillRect(160, 0, 140, 110);
  ctx.fillStyle = '#04040a';
  const cx = 160;
  ctx.fillRect(cx - 70, 92, 140, 60); ctx.fillRect(cx - 50, 70, 100, 30); ctx.fillRect(cx - 18, 36, 36, 40); ctx.fillRect(cx - 8, 16, 16, 24);
  for (let i = 0; i < 9; i++) ctx.fillRect(cx - 8 + i, 16 - i, 16 - i * 2, 1);
  ctx.fillRect(cx - 62, 60, 16, 34); ctx.fillRect(cx + 46, 54, 18, 40); ctx.fillRect(cx + 22, 44, 10, 30);
  for (let i = 0; i < 30; i++) ctx.fillRect(cx + 64 + i * 0.5, 94 - i, 8, 1); // leaning tower
  for (let i = 0; i < 10; i++) ctx.fillRect(cx - 62 + i, 60 - i, 16 - i * 2, 1);
  // stairs that go nowhere
  for (let i = 0; i < 8; i++) ctx.fillRect(cx - 90 - i * 3, 110 - i * 3, 6, 3);
  rect(ctx, cx - 2, 26, 4, 6, Math.sin(t * 0.5) > -0.8 ? P.amber : '#2a1a10');
  rect(ctx, cx - 40, 80, 3, 5, '#1d5a55'); rect(ctx, cx + 28, 100, 3, 6, '#0e1020'); rect(ctx, cx - 20, 108, 3, 6, '#0e1020');
  // ground and fog
  rect(ctx, 0, 150, W, 30, '#070c10');
  for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgba(120,140,170,${0.04 + i * 0.015})`; const off = (t * (4 + i * 2)) % 80; for (let x = -80; x < W + 80; x += 80) { ctx.beginPath(); ctx.ellipse(x + off, 146 + i * 6, 50, 5, 0, 0, TAU); ctx.fill(); } }
  // a tiny figure with a torch, at the foot of the path
  rect(ctx, 150, 160, 2, 5, '#0a0a10'); rect(ctx, 149, 158, 4, 2, '#0a0a10'); drawFlame(ctx, 153, 160, 0.4, t, 1);
  const tg = ctx.createRadialGradient(153, 160, 1, 153, 160, 18); tg.addColorStop(0, 'rgba(240,168,74,0.35)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(130, 140, 46, 40);
}
