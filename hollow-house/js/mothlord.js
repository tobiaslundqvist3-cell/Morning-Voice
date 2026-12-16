'use strict';
// ── The Moth Lord ────────────────────────────────────────────────────────────────
// A boss in a drowned chapel. The room is near-black, damp and dripping, and full of tall stone fire pillars that
// can be lit. He cannot resist a lit flame: now and then he drifts down to the brightest pillar and hangs there,
// entranced, low enough to reach and singeing his wings, until he beats it out. Otherwise he stays high, out of
// reach of a blade, and fights with his wings: swarms of moths shaken from them, gusts of wind, a scything sweep,
// and (once he unfurls, at half health) a dive across the room. Fire on his wings drives him off for a moment.

Object.assign(FURN, {
  firepillar: { w: 18, d: 14, h: 46, mat: 'stone', lightable: true },
  pew:        { w: 40, d: 10, h: 10, mat: 'wood' },
  font:       { w: 22, d: 14, h: 10, mat: 'stone' }
});
const MOTH_ARCH = { wall: ['#1a2321', '#22302b'], trim: '#2c3a33', floor: 'wetstone' };

Object.assign(BESTIARY, {
  mothlord: { name: 'The Moth Lord', seen: 'Wings as wide as a doorway, an eye painted on each one, and every eye looked at my torch, not at me. The air in that chapel was wet and full of dust off his wings.',
              known: 'He cannot keep away from a lit flame. Light a pillar and wait: he comes down to it, low enough to reach, and his wings singe. Fire on his wings drives him off. High up, no blade touches him.' },
  mothling: { name: 'Swarm Moth', seen: 'Small grey moths shaken out of the Moth Lord\'s wings by the hundred. They go for whatever is brightest.',
              known: 'A lit pillar or a dropped torch draws the swarm in, and they burn. One blow kills one.' }
});

// ── wings: drawn once per flap pose into small canvases, then mirrored ────────────
const MOTH_FLAP = [1, 0.8, 0.35, -0.1, -0.4, -0.1, 0.35, 0.8];
const MOTH_WING_CACHE = {};
function mothWingShape(kind, a) {
  if (kind === 'fore') return [[0, -3], [10, -9 - 5 * a], [24, -13 - 11 * a], [40, -15 - 17 * a], [44, -12 - 17 * a], [41, -5 - 13 * a], [33, 3 - 8 * a], [22, 9 - 4 * a], [12, 10 - a], [3, 5]];
  return [[0, 1], [12, 1 - 3 * a], [24, 4 - 5 * a], [30, 10 - 5 * a], [29, 18 - 4 * a], [22, 24 - 2 * a], [13, 25 - a], [5, 18], [1, 9]];
}
function inPoly(x, y, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function mothEyeSpot(kind, a) { return kind === 'fore' ? [24, -6 - 8 * a, 3.4] : [18, 12 - 3 * a, 6.4]; }
function mothWing(kind, frame, glow) {
  const key = kind + frame + (glow ? 'g' : '');
  if (MOTH_WING_CACHE[key]) return MOTH_WING_CACHE[key];
  const a = MOTH_FLAP[frame], poly = mothWingShape(kind, a);
  const fore = kind === 'fore', W = fore ? 48 : 34, H = fore ? 50 : 34, oy = fore ? 36 : 6;
  const [c, x] = makeCanvas(W, H);
  const ins = (u, v) => inPoly(u + 0.5, v + 0.5, poly);
  const [ex, ey, er] = mothEyeSpot(kind, a);
  const veins = fore ? [-0.52, -0.38, -0.24, -0.1, 0.06, 0.24, 0.44] : [0.1, 0.32, 0.55, 0.8, 1.05, 1.3];
  for (let v = -oy; v < H - oy; v++) for (let u = 0; u < W; u++) {
    if (!ins(u, v)) continue;
    const edge = !ins(u - 1, v) || !ins(u + 1, v) || !ins(u, v - 1) || !ins(u, v + 1);
    const near = edge || !ins(u - 2, v) || !ins(u + 2, v) || !ins(u, v - 2) || !ins(u, v + 2);
    const r = Math.hypot(u, v), ang = Math.atan2(v, u);
    // a tattered outer margin: holes bitten out of it
    if (near && r > 18 && hash2(u, v, fore ? 3 : 7) > 0.8) continue;
    const k = r / (fore ? 46 : 32);
    let col = fore ? mix('#2c231d', '#5a4838', k) : mix('#36261e', '#664632', k);
    const n = hash2(u >> 1, (v + 40) >> 1, fore ? 11 : 13);
    if (n > 0.72) col = shade(col, 0.12); else if (n < 0.14) col = shade(col, -0.16);
    if (r < 8) col = hash2(u, v, 5) > 0.5 ? '#8a7258' : '#6e5a46';                       // fur at the root of the wing
    for (const va of veins) if (r > 7 && Math.abs(ang - va) * r < 0.55) col = shade(col, -0.28);
    if (fore) {
      const am = 14 + Math.sin(ang * 9) * 1.2, pm = 30 + Math.sin(ang * 7 + 1) * 1.6;
      if (Math.abs(r - am) < 0.6) col = '#1c1511'; else if (Math.abs(r - am - 1.2) < 0.6) col = '#7a6a52';
      if (Math.abs(r - pm) < 0.6) col = '#b4a284'; else if (Math.abs(r - pm + 1.2) < 0.6) col = '#221a14';
      if (u > 34 && v < -6 - 15 * a + 6) col = mix(col, '#9a8a70', 0.45);                    // the pale tip
    } else {
      const sm = 25 + Math.sin(ang * 11) * 1;
      if (Math.abs(r - sm) < 0.6 && (u + v) % 3) col = '#a8987a';
    }
    // the eye on the wing
    const d = Math.hypot(u - ex, v - ey);
    if (d < er + 1) {
      const s = er / 6.4;
      if (d < 1.1 * s + 0.3 && u < ex && v < ey) col = '#f0e8d0';
      else if (d < 2.6 * s) col = glow ? '#4a0806' : '#0a0606';
      else if (d < 4.2 * s) col = glow ? (d < 3.4 * s ? '#ffc050' : '#ff8a2a') : (d < 3.4 * s ? '#c8902e' : '#a8682a');
      else if (d < 5.2 * s) col = '#0e0908';
      else if (d < 6.4 * s) col = '#c8b898';
      else col = shade(col, -0.2);
    }
    if (edge) col = r > 22 && (u + v) % 2 ? '#8a7a64' : '#120d0a';                            // fringe and outline
    x.fillStyle = col; x.fillRect(u, v + oy, 1, 1);
  }
  return (MOTH_WING_CACHE[key] = c);
}

function mothFrame(e) {
  if (e.dead) return 4;
  if (e.wingHold != null) return e.wingHold;
  return Math.floor((e.flap || 0) * 8) % 8;
}
function mothZ(e) { return e.dead ? Math.max(0, (e.z || 0) - e.deathT * 50) : Math.round(e.z || 0); }

function drawMothLord(ctx, e, x, y, t) {
  const z = mothZ(e), by = y - z - 18, fr = mothFrame(e);
  const glow = e.phase === 2 || e.state === 'gustwind' || e.state === 'unfurl';
  const hind = mothWing('hind', fr, glow), fore = mothWing('fore', fr, glow);
  // the shadow of the wings on the wet floor
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y, Math.max(10, 36 - z * 0.4), 4, 0, 0, TAU); ctx.fill();
  for (const s of [1, -1]) {
    ctx.save(); ctx.translate(x + (s < 0 ? 1 : 0), 0); ctx.scale(s, 1);
    ctx.drawImage(hind, 3, by - 6); ctx.drawImage(fore, 2, by - 36);
    ctx.restore();
  }
  // legs: three thin pairs, hooked at the tips; reaching forward when he strikes
  const reach = e.state === 'scythe' || e.state === 'dive' ? 4 : 0;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const lx = x + s * 2, ly = by + 2 + i * 2, len = 7 + i * 2 + reach;
    for (let j = 0; j < len; j++) px(ctx, lx + s * Math.round(j * (0.5 + i * 0.12)), ly + Math.round(j * 0.75), '#16110d');
    px(ctx, lx + s * Math.round(len * (0.5 + i * 0.12)) - s, ly + Math.round(len * 0.75) + 1, '#16110d');
  }
  // abdomen: banded, hanging, swaying slightly
  const sway = Math.round(Math.sin(t * 1.4 + (e.seed || 0)) * 1);
  for (let i = 0; i < 15; i++) {
    const w = Math.max(0, Math.round(3.6 - i * 0.22 + (i < 3 ? 0.6 : 0))), sx = x + (i > 8 ? sway : 0);
    rect(ctx, sx - w, by + 5 + i, w * 2 + 1, 1, i % 3 === 2 ? '#7a6650' : i % 3 === 0 ? '#3e3026' : '#4e3e30');
    if (w > 1) px(ctx, sx - w, by + 5 + i, '#2a201a');
  }
  // thorax: a thick ruff of pale fur
  ellipse(ctx, x + 0.5, by + 1, 6, 5, '#8e7c64');
  for (let i = 0; i < 26; i++) { const a = hash2(i, 3, 9) * TAU, rr = hash2(i, 5, 9) * 6; px(ctx, Math.round(x + 0.5 + Math.cos(a) * rr), Math.round(by + 1 + Math.sin(a) * rr * 0.8), i % 3 ? '#b8a68a' : '#5e4e3e'); }
  for (let i = -5; i <= 5; i += 2) px(ctx, x + i, by - 4 + Math.abs(i) / 2.5, '#d4c6a8');                       // the collar's spikes
  // head
  ellipse(ctx, x + 0.5, by - 6, 4, 3, '#6e5e4c');
  ellipse(ctx, x - 2.5, by - 6, 2.4, 2.4, '#060608'); ellipse(ctx, x + 3.5, by - 6, 2.4, 2.4, '#060608');           // compound eyes
  px(ctx, x - 3, by - 7, '#4a5a6a'); px(ctx, x + 3, by - 7, '#4a5a6a');
  if (e.x > -900 && lightAt(e.x, e.y - 10) > 0.35) { px(ctx, x - 2, by - 6, '#e8a050'); px(ctx, x + 4, by - 6, '#e8a050'); }     // a flame reflected in them
  px(ctx, x, by - 3, '#3a2e24'); px(ctx, x + 1, by - 2, '#3a2e24'); px(ctx, x, by - 1, '#3a2e24');                  // the curled tongue
  for (let i = -2; i <= 3; i++) px(ctx, x + i, by - 10 - (i === 0 || i === 1 ? 1 : 0), '#cfc2a4');                // a pale crest
  // antennae: long, feathered, sweeping up and out
  for (const s of [-1, 1]) {
    const sx = x + (s > 0 ? 1 : 0) + s, sy = by - 9;
    for (let j = 0; j < 16; j++) {
      const q = j / 15, ax = Math.round(sx + s * (q * 13 + q * q * 3)), ay = Math.round(sy - q * 15 + q * q * 6);
      px(ctx, ax, ay, '#5a4a3a');
      const comb = Math.round(3 * (1 - q * 0.7));
      if (j % 2 === 0 && j > 1) for (let c = 1; c <= comb; c++) { px(ctx, ax - s * c * 0.4, ay - c, '#8a7a62'); px(ctx, ax + s * c, ay + c * 0.3, '#7a6a54'); }
    }
  }
  if (e.flash > 0) { ctx.globalAlpha = 0.5; ellipse(ctx, x + 0.5, by + 1, 7, 6, '#fff'); ctx.globalAlpha = 1; }
  if (e.burning && !e.dead) for (const s of [-1, 1]) { drawFlame(ctx, x + s * 18, by - 4, 0.9, t, e.seed + s); drawFlame(ctx, x + s * 30, by - 16, 0.7, t, e.seed + s * 3); drawFlame(ctx, x + s * 14, by + 14, 0.6, t, e.seed + s * 5); }
}
// after the lighting pass: what of him shows in the dark
function drawMothLordGlow(ctx, e, x, y, t) {
  if (e.dead) return;
  const z = mothZ(e), by = y - z - 18, a = MOTH_FLAP[mothFrame(e)], L = e.x > -900 ? lightAt(e.x, e.y - 10) : 0;
  const ex = 3 + 18, ey = by - 6 + 6 + 12 - 3 * a;
  const bright = e.phase === 2 || e.state === 'gustwind' || e.state === 'unfurl';
  const k = bright ? 0.85 + Math.sin(t * 5) * 0.15 : L < 0.3 && Math.sin(t * 0.9 + e.seed) > 0.55 ? 0.35 : 0;
  if (k > 0) for (const s of [1, -1]) {
    const cx = s > 0 ? x + ex : x - ex + 1;
    if (bright) { const g = ctx.createRadialGradient(cx, ey, 0, cx, ey, 9); g.addColorStop(0, `rgba(255,140,50,${0.35 * k})`); g.addColorStop(1, 'rgba(255,140,50,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 9, ey - 9, 18, 18); }
    ctx.globalAlpha = k; rect(ctx, cx - 1, Math.round(ey) - 1, 3, 3, bright ? '#ff9a3a' : '#a8682a'); px(ctx, cx, Math.round(ey), bright ? '#3a0604' : '#0a0606'); ctx.globalAlpha = 1;
  }
  if (L < 0.3) { ctx.globalAlpha = 0.55; px(ctx, x - 3, by - 7, '#7a9aaa'); px(ctx, x + 3, by - 7, '#7a9aaa'); ctx.globalAlpha = 1; }
}

function drawMothling(ctx, e, x, y, t) {
  const z = Math.round(e.z || 10), by = y - z, up = Math.sin((e.flap || 0) * TAU) > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y, 4, 1);
  const wc = '#9a8a74', wd = '#6a5a48';
  if (up) { rect(ctx, x - 4, by - 3, 3, 2, wc); rect(ctx, x + 2, by - 3, 3, 2, wc); px(ctx, x - 4, by - 3, wd); px(ctx, x + 4, by - 3, wd); }
  else { rect(ctx, x - 4, by, 3, 2, wc); rect(ctx, x + 2, by, 3, 2, wc); px(ctx, x - 3, by + 1, wd); px(ctx, x + 3, by + 1, wd); }
  rect(ctx, x, by - 1, 1, 4, '#4a3c30'); px(ctx, x, by - 2, '#b8a88a');
}

// ── the Moth Lord's mind ────────────────────────────────────────────────────────
function mothOnDamage(e, dmg, sx, sy, o) {
  if (e.state === 'unfurl') return 0;
  if (o.melee && e.z > 14) { floatText(e.x, e.y - e.z - 34, 'OUT OF REACH', '#bfb0a0'); learn('moth_reach'); return 0; }
  let m = e.state === 'entranced' ? 2 : 1;
  if (o.fire) { m *= 1.5; if (!e.burning) { e.burning = true; e.burnT = 3; } }
  return Math.max(1, Math.round(dmg * m));
}
function mothSwarm(e, n) {
  Audio.dust(); Audio.screech((e.x - G.player.x) / 200);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, m = spawnEnemy('mothling', e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 10, { life: 14 + rnd() * 5, z: e.z + 14, retarget: 0, flap: rnd() });
    m.kx = Math.cos(a) * 60; m.ky = Math.sin(a) * 40;
  }
  burst(e.x, e.y, 24, { kind: 'dust', c: '#8a7a64', speed: 50, up: 10, life: 1.2, z: e.z + 16 });
}
function brightestFlame(e) {
  let best = null, bs = 0;
  for (const f of G.room.furn) {
    if (!(f.burning || (f.lightable && f.lit))) continue;
    const s = (f.type === 'firepillar' ? 3 : f.burning ? 2 : 1) / Math.max(30, dist(e.x, e.y, f.x + f.w / 2, f.y + f.d));
    if (s > bs) { bs = s; best = f; }
  }
  return best;
}
function snuffFlame(f) {
  if (!f) return;
  if (f.lightable) { f.lit = false; f.snuffT = G.t; }
  Audio.snuff(); Audio.whoosh(0.14);
  burst(f.x + f.w / 2, f.y + f.d, 14, { kind: 'smoke', c: '#2a2a30', speed: 14, up: 18, life: 1.8, z: f.h * 0.6 });
}
function bossMothLord(e, dt, p) {
  e.onDamage = mothOnDamage;
  const R = G.room;
  if (!e.intro) {
    e.intro = true; G.boss = e; e.z = 34; e.cd = 2.5; e.orb = Math.atan2(e.y - p.y, e.x - p.x);
    showBanner('The Moth Lord', 'He came here for the light'); Audio.growl(0); Audio.screech(0);
  }
  e.flap = (e.flap || 0) + dt * (e.state === 'entranced' ? 4.2 : e.state === 'summon' ? 7 : 2.1);
  e.wingHold = null;
  e.cdSwarm -= dt; e.cdGust -= dt; e.cdLure -= dt; e.cdDive -= dt;
  let zT = 24 + Math.sin(G.t * 1.3) * 3;
  if (rnd() < dt * 7) part('dust', e.x + (rnd() - 0.5) * 64, e.y + (rnd() - 0.5) * 6, { z: e.z + 16 + rnd() * 12, vx: (rnd() - 0.5) * 6, vz: -2, life: 1.8, c: rnd() < 0.5 ? '#8a7a64' : '#5a4a3a' });
  const d = dist(e.x, e.y, p.x, p.y);
  const ease = () => { e.z += (zT - e.z) * Math.min(1, dt * 3.5); };

  // half health: he unfurls, every flame in the room goes out, and the eyes on his wings open
  if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
    e.phase = 2; e.state = 'unfurl'; e.st = 0; e.burning = false; e.speed = 40;
    Audio.boom(); Audio.screech(0); shake(5);
    showBanner('The Moth Lord unfurls', 'Every eye on his wings is open');
    for (const f of R.furn) if (f.lightable && f.lit) { f.lit = false; f.snuffT = G.t; }
    for (const t of G.torches) if (t.state === 'lit' && dist(t.x, t.y, e.x, e.y) < 170) t.life = 0;
    burst(e.x, e.y, 60, { kind: 'dust', c: '#8a7a64', speed: 100, up: 30, life: 1.6, z: e.z + 14 });
  }
  if (e.state === 'unfurl') { e.wingHold = 0; zT = 36; ease(); if (e.st > 0.9 && !e.unfDone) { e.unfDone = true; mothSwarm(e, 6); } if (e.st > 1.8) { e.state = 'move'; e.st = 0; e.cd = 0.6; } return; }

  // wings alight: he panics and flies off until it goes out
  if (e.burning) {
    if (e.state !== 'flee') { e.state = 'flee'; e.st = 0; Audio.screech(0); learn('moth_fire'); }
    zT = 30; ease();
    const a = Math.atan2(e.y - p.y, e.x - p.x) + Math.sin(G.t * 3) * 0.6;
    seekFly(e, e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, e.speed * 1.3, dt);
    return;
  }
  if (e.state === 'flee') { e.state = 'move'; e.st = 0; e.cd = 0.8; e.cdLure = Math.max(e.cdLure, 4); }

  if (e.state === 'lured') {
    const f = e.lureF;
    if (!f || !f.lit) { e.state = 'move'; e.st = 0; return; }
    zT = 10; ease();
    const fx = f.x + f.w / 2, fy = f.y + f.d + 8;
    seekFly(e, fx, fy, e.speed * 1.4, dt);
    if (dist(e.x, e.y, fx, fy) < 10) { e.state = 'entranced'; e.st = 0; learn('moth_lure'); Audio.breath(0, 0.06); }
    return;
  }
  if (e.state === 'entranced') {
    // hangs at the flame, close enough to touch, wings shivering; sometimes they catch
    const f = e.lureF, fx = f.x + f.w / 2, fy = f.y + f.d + 8;
    zT = 7; ease();
    const a = G.t * 2.4;
    seekFly(e, fx + Math.cos(a) * 8, fy + Math.sin(a) * 3, 30, dt);
    if (rnd() < dt * 0.2) { e.burning = true; e.burnT = 2.5; floatText(e.x, e.y - 40, 'SINGED', P.amber2); return; }
    if (!f.lit || e.st > (e.phase === 1 ? 3.6 : 2.7)) { e.state = 'snuffbeat'; e.st = 0; }
    return;
  }
  if (e.state === 'snuffbeat') {
    e.wingHold = e.st < 0.5 ? 0 : 4; zT = 14; ease();
    if (e.st >= 0.5 && !e.beatDone) {
      e.beatDone = true; snuffFlame(e.lureF); shake(2);
      if (d < 70) { const a = Math.atan2(p.y - e.y, p.x - e.x); p.kx = Math.cos(a) * 240; p.ky = Math.sin(a) * 240; }
    }
    if (e.st > 0.9) { e.state = 'move'; e.st = 0; e.beatDone = false; e.cdLure = e.phase === 1 ? 7 : 5.5; e.cd = 1; e.lureF = null; }
    return;
  }
  if (e.state === 'summon') {
    zT = 30; ease();
    if (e.st > 0.9 && !e.sumDone) { e.sumDone = true; mothSwarm(e, e.phase === 1 ? 5 : 7); }
    if (e.st > 1.3) { e.state = 'move'; e.st = 0; e.cdSwarm = e.phase === 1 ? 12 : 9; e.cd = 0.8; }
    return;
  }
  if (e.state === 'gustwind') {
    // rears back, wings high, the eyes on them flaring
    e.wingHold = 0; zT = 30; ease(); e.face = p.x > e.x ? 1 : -1;
    if (e.st > 0.85) {
      e.state = 'gust'; e.st = 0;
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      R.mothFx.gusts.push({ x: e.x + Math.cos(a) * 14, y: e.y + Math.sin(a) * 8, a, v: 150, life: 1.2, w: 8, hit: false });
      if (e.phase === 2) for (const da of [-0.45, 0.45]) R.mothFx.gusts.push({ x: e.x, y: e.y, a: a + da, v: 140, life: 1.1, w: 7, hit: false });
      Audio.whoosh(0.2); shake(1.5);
    }
    return;
  }
  if (e.state === 'gust') { e.wingHold = e.st < 0.2 ? 4 : 3; ease(); if (e.st > 0.45) { e.state = 'move'; e.st = 0; e.cdGust = e.phase === 1 ? 6.5 : 4.5; e.cd = 0.8; } return; }
  if (e.state === 'scythewind') {
    e.wingHold = 0; zT = 9; ease(); e.face = p.x > e.x ? 1 : -1;
    seekFly(e, p.x, p.y - 4, 14, dt);
    if (e.st > 0.55) { e.state = 'scythe'; e.st = 0; e.hitDone = false; Audio.swing(); Audio.whoosh(0.1); }
    return;
  }
  if (e.state === 'scythe') {
    // both wings brought down like blades
    e.wingHold = 4; zT = 9; ease();
    if (!e.hitDone && d < 40) { e.hitDone = true; hurtPlayer(1, e.x, e.y, 'The Moth Lord\'s wing came down.'); }
    for (const t of G.torches) if (t.state === 'lit' && dist(t.x, t.y, e.x, e.y) < 40) t.life = 0;
    if (e.st > 0.25) { e.state = 'recover'; e.st = 0; burst(e.x, e.y, 16, { kind: 'dust', c: '#8a7a64', speed: 60, life: 0.8, z: 6 }); }
    return;
  }
  if (e.state === 'divewind') {
    e.wingHold = 0; zT = 38; ease();
    if (e.st > 0.65) { e.state = 'dive'; e.st = 0; e.diveA = Math.atan2(p.y - e.y, p.x - e.x); e.hitDone = false; Audio.screech(0); Audio.whoosh(0.18); }
    return;
  }
  if (e.state === 'dive') {
    e.wingHold = 4; zT = 6; e.z += (zT - e.z) * Math.min(1, dt * 8);
    const nx = e.x + Math.cos(e.diveA) * 230 * dt, ny = e.y + Math.sin(e.diveA) * 230 * dt;
    if (!solidAt(nx, ny) && !solidAt(nx, ny - 8)) { e.x = nx; e.y = ny; } else e.st = 9;
    if (!e.hitDone && dist(e.x, e.y, p.x, p.y) < 16) { e.hitDone = true; hurtPlayer(1, e.x, e.y, 'The Moth Lord came down out of the dark.'); }
    if (rnd() < dt * 30) part('dust', e.x, e.y, { z: 8, vz: 4, life: 1, c: '#6a5a48' });
    if (e.st > 0.6) { e.state = 'recover'; e.st = 0; e.cdDive = 7; }
    return;
  }
  if (e.state === 'recover') { e.wingHold = 3; zT = 8; ease(); if (e.st > 1.0) { e.state = 'move'; e.st = 0; e.cd = 1.2; } return; }

  // ── drifting: circle the explorer, high and out of reach
  e.state = 'move';
  ease();
  e.orb += dt * (e.phase === 1 ? 0.45 : 0.7) * (Math.sin(G.t * 0.2 + e.seed) > -0.3 ? 1 : -1);
  const rad = e.phase === 1 ? 84 : 66;
  const tx = clamp(p.x + Math.cos(e.orb) * rad, 2 * TILE, (R.w - 2) * TILE), ty = clamp(p.y + Math.sin(e.orb) * rad * 0.7, 3 * TILE, (R.h - 2) * TILE);
  seekFly(e, tx, ty, e.speed * (dist(e.x, e.y, tx, ty) > 30 ? 1 : 0.5), dt);
  if (e.cd > 0) return;
  // what next: a lit flame always comes first
  const flame = e.cdLure <= 0 ? brightestFlame(e) : null;
  const swarm = G.enemies.filter(o => !o.dead && o.kind === 'mothling').length;
  if (flame) { e.state = 'lured'; e.st = 0; e.lureF = flame; return; }
  if (d < 42) { e.state = 'scythewind'; e.st = 0; return; }
  if (e.cdSwarm <= 0 && swarm < 6) { e.state = 'summon'; e.st = 0; e.sumDone = false; return; }
  if (e.phase === 2 && e.cdDive <= 0 && d > 50 && d < 180) { e.state = 'divewind'; e.st = 0; return; }
  if (e.cdGust <= 0 && d > 36 && d < 200) { e.state = 'gustwind'; e.st = 0; return; }
  e.cd = 0.3;
}
function aiMothling(e, dt, p) {
  e.flap = (e.flap || 0) + dt * 9; e.life -= dt; e.cd -= 0;
  e.z = 10 + Math.sin(G.t * 5 + e.seed) * 3;
  if (e.life <= 0) { e.dead = true; e.deathT = 1; return; }
  e.retarget -= dt;
  if (e.retarget <= 0) {
    e.retarget = 0.5;
    let best = { x: p.x, y: p.y, s: (p.held > 0 ? 1.3 : 0.4) / Math.max(24, dist(e.x, e.y, p.x, p.y)), light: false };
    for (const t of G.torches) if (t.state === 'lit') { const s = 1.6 / Math.max(20, dist(e.x, e.y, t.x, t.y)); if (s > best.s) best = { x: t.x, y: t.y, s, light: true }; }
    for (const f of G.room.furn) if (f.burning || (f.lightable && f.lit)) { const s = (f.type === 'firepillar' ? 2.6 : 1.6) / Math.max(20, dist(e.x, e.y, f.x + f.w / 2, f.y + f.d)); if (s > best.s) best = { x: f.x + f.w / 2, y: f.y + f.d + 2, s, light: true }; }
    if (!e.target || e.target.light !== best.light || dist(e.target.x, e.target.y, best.x, best.y) > 4) e.orbitT = 0;
    e.target = best;
  }
  const tg = e.target;
  const wob = Math.sin(G.t * 9 + e.seed * 7) * 14;
  if (tg.light) {
    // moths to the flame: they circle it, and then they burn
    const a = G.t * 4 + e.seed;
    seekFly(e, tg.x + Math.cos(a) * 7, tg.y + Math.sin(a) * 4, e.speed, dt);
    if (dist(e.x, e.y, tg.x, tg.y) < 12) e.orbitT = (e.orbitT || 0) + dt;
    if (e.orbitT > 1.6) { damageEnemy(e, 9, e.x, e.y, { fire: true }); burst(e.x, e.y, 5, { c: P.amber, speed: 20, life: 0.5, add: true, z: e.z }); }
    return;
  }
  seekFly(e, tg.x + wob * 0.4, tg.y - 6, e.speed, dt);
  e.x += Math.cos(G.t * 7 + e.seed) * wob * dt;
  e.bite = (e.bite || 0) - dt;
  if (dist(e.x, e.y, p.x, p.y) < 8 && e.bite <= 0) { e.bite = 1.6; hurtPlayer(0.5, e.x, e.y, 'The swarm.'); const a = Math.atan2(e.y - p.y, e.x - p.x); e.kx = Math.cos(a) * 80; e.ky = Math.sin(a) * 80; }
}
Object.assign(ENEMY_DEFS, {
  mothlord: () => ({ hp: 46, r: 10, hgt: 30, speed: 32, flying: true, boss: true, name: 'The Moth Lord', blood: '#a89878', dustC: '#a89878', mass: 4, phase: 1, z: 30,
    cdSwarm: 5, cdGust: 7, cdLure: 3, cdDive: 6, orb: 0, flammable: true }),
  mothling: () => ({ hp: 1, r: 3, hgt: 10, speed: 44, flying: true, blood: '#c8b898', dustC: '#c8b898', life: 15, retarget: 0, z: 10 })
});
Object.assign(AI, { mothlord: bossMothLord, mothling: aiMothling });

// ── the drowned chapel ──────────────────────────────────────────────────────────
const MOTH_PUDDLES = [[92, 140, 22, 7], [204, 122, 15, 5], [262, 212, 26, 8], [72, 234, 18, 6], [178, 202, 13, 4], [306, 132, 12, 5], [150, 58, 18, 5], [226, 62, 10, 4], [36, 112, 9, 4]];
function buildMothRoom(R, r, add, placeDecor) {
  placeDecor('curtain', 2);
  // eight stone pillars, each crowned with an iron fire bowl; all cold when you arrive
  for (const [x, y] of [[44, 84], [118, 80], [216, 80], [290, 84], [44, 172], [118, 176], [216, 176], [290, 172]]) add('firepillar', x, y, { keep: true });
  add('brazier', 146, 214, { keep: true }); add('brazier', 194, 214, { keep: true });
  add('font', 22, 128, { keep: true });
  add('pew', 28, 222, { keep: true }); add('pew', 284, 222, { keep: true }); add('pew', 250, 128, { keep: true, broken: true });
  R.spawns.push({ kind: 'mothlord', x: 176, y: 128 });
  R.puddles = MOTH_PUDDLES;
  R.ambient = '#010204';
  R.bgOverlay = drawMothOverlay;
  R.mothFx = { gusts: [], drips: [], ripples: [], dripT: 0, wadeT: 0 };
  R.fx = { update: mothFxUpdate, drawFloor: mothFxFloor, drawAir: mothFxAir, drawLit: mothFxLit };
}

// wet flagstones: dark slate with a green cast, moss in the joints, slick where the light catches
LM_FLOORS.wetstone = function (x, X, Y, tx, ty, seed) {
  const n = (a, b) => hash2(tx * 16 + a, ty * 16 + b, seed);
  const off = (ty % 2) * 8;
  for (let py = 0; py < 16; py++) for (let px0 = 0; px0 < 16; px0++) {
    const sx = (px0 + off) % 16, slab = Math.floor((tx * 16 + px0 + off) / 16);
    const tone = hash2(slab, ty, seed + 5);
    let c = tone > 0.66 ? '#232a2a' : tone > 0.33 ? '#1e2524' : '#1a201f';
    const g = hash2(tx * 16 + px0, ty * 16 + py, seed + 9);
    if (g > 0.93) c = '#2a3231'; else if (g < 0.05) c = '#141a19';
    if (sx === 15 || py === 15) c = hash2(tx * 16 + px0, ty + py, seed + 2) > 0.55 ? '#1f3a26' : '#0c100f';            // joints, mossy
    if ((sx === 14 || py === 14) && hash2(px0, py + ty * 16, seed + 3) > 0.8) c = '#2a4a2e';
    x.fillStyle = c; x.fillRect(X + px0, Y + py, 1, 1);
  }
  // a wet sheen, and here and there a slick of standing water or a crack
  if (n(1, 1) > 0.5) { x.fillStyle = 'rgba(150,190,200,0.07)'; x.fillRect(X + 2 + Math.floor(n(2, 2) * 6), Y + 3 + Math.floor(n(3, 3) * 6), 6, 2); }
  if (n(4, 4) > 0.8) { x.fillStyle = '#0c1010'; for (let i = 0; i < 6; i++) x.fillRect(X + 3 + i + Math.floor(n(i, 5) * 2), Y + 4 + i, 1, 1); }
  if (n(6, 6) > 0.86) { x.fillStyle = '#2c4a30'; x.fillRect(X + Math.floor(n(7, 7) * 12), Y + Math.floor(n(8, 8) * 12), 3, 2); x.fillStyle = '#3a5a3a'; x.fillRect(X + Math.floor(n(7, 7) * 12) + 1, Y + Math.floor(n(8, 8) * 12), 1, 1); }
};
// old stone blocks streaked with water, moss creeping up from the floor
function drawDampWall(x, R, X, Y, tx, ty, seed) {
  for (let j = 0; j < 4; j++) {
    const off = (j % 2) * 4;
    for (let i = -1; i < 3; i++) {
      const bx = X + i * 8 + off, tone = hash2(tx * 3 + i, ty * 5 + j, seed);
      x.fillStyle = tone > 0.6 ? '#283230' : tone > 0.3 ? '#222b29' : '#1d2523'; x.fillRect(Math.max(X, bx), Y + j * 4, Math.min(8, X + 16 - Math.max(X, bx)), 4);
      x.fillStyle = '#0e1312'; if (bx >= X && bx < X + 16) x.fillRect(bx, Y + j * 4, 1, 4);
    }
    x.fillStyle = '#0e1312'; x.fillRect(X, Y + j * 4 + 3, 16, 1);
    x.fillStyle = 'rgba(160,200,200,0.05)'; x.fillRect(X, Y + j * 4, 16, 1);
  }
  // water running down from the ceiling
  if (hash2(tx, 1, seed + 4) > 0.55) { const sx = X + Math.floor(hash2(tx, 2, seed) * 13); x.fillStyle = 'rgba(10,16,16,0.55)'; x.fillRect(sx, Y, 2, 16); x.fillStyle = 'rgba(140,180,190,0.18)'; x.fillRect(sx, Y, 1, 14); }
  // moss and a green bloom along the foot of the wall
  for (let i = 0; i < 16; i++) { const h = Math.floor(hash2(tx * 16 + i, 7, seed) * 5); x.fillStyle = i % 3 ? '#1e3a24' : '#2c4c2e'; x.fillRect(X + i, Y + 16 - h, 1, h); }
  x.fillStyle = '#060908'; x.fillRect(X, Y + 15, 16, 1);
}
function drawMothOverlay(x, R) {
  // standing water: dark, with a pale rim where it meets the stone
  for (const [cx, cy, rx, ry] of R.puddles) {
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) {
      const k = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry) + (hash2(xx, yy, cx) - 0.5) * 0.25;
      if (k > 1) continue;
      x.fillStyle = k > 0.8 ? '#2a3836' : yy < -ry * 0.3 ? '#0a1214' : '#081012'; x.fillRect(cx + xx, cy + yy, 1, 1);
    }
    x.fillStyle = 'rgba(160,200,210,0.14)'; x.fillRect(cx - rx * 0.5, cy - ry * 0.4, rx * 0.6, 1);
  }
  // pale silk cocoons clinging to the wall in clusters, and a few dead moths on the floor
  for (const [cx, n] of [[30, 4], [100, 3], [250, 5], [330, 3]]) for (let i = 0; i < n; i++) {
    const ox = cx + i * 5 + (i % 2) * 2, oy = 18 + (i % 3) * 3;
    x.fillStyle = '#8a8270'; x.fillRect(ox, oy, 3, 6); x.fillStyle = '#b8ae98'; x.fillRect(ox, oy + 1, 2, 4); x.fillStyle = '#5a5448'; x.fillRect(ox + 1, oy - 2, 1, 2);
  }
  for (const [mx, my] of [[140, 150], [70, 200], [240, 100], [310, 230], [180, 240], [100, 70]]) {
    x.fillStyle = '#4a4034'; x.fillRect(mx - 2, my, 2, 1); x.fillRect(mx + 1, my, 2, 1); x.fillStyle = '#2a221a'; x.fillRect(mx, my - 1, 1, 3);
  }
}

function mothFxUpdate(dt) {
  const R = G.room, fx = R.mothFx, p = G.player;
  // water drips from the ceiling into the puddles
  fx.dripT -= dt;
  if (fx.dripT <= 0) {
    fx.dripT = 0.25 + rnd() * 0.5;
    const pd = R.puddles[(rnd() * R.puddles.length) | 0];
    const onWater = rnd() < 0.75;
    fx.drips.push({ x: onWater ? pd[0] + (rnd() - 0.5) * pd[2] : 2 * TILE + rnd() * (R.w - 4) * TILE, y: onWater ? pd[1] + (rnd() - 0.5) * pd[3] : 3 * TILE + rnd() * (R.h - 5) * TILE, z: 70, water: onWater });
  }
  for (const d of fx.drips) { d.z -= dt * 160; if (d.z <= 0) { d.done = true; fx.ripples.push({ x: d.x, y: d.y, t: 0, big: d.water ? 1 : 0.4 }); } }
  fx.drips = fx.drips.filter(d => !d.done);
  // wading
  fx.wadeT -= dt;
  if (p && fx.wadeT <= 0 && (p.moving || Math.abs(p.kx || 0) > 5)) for (const [cx, cy, rx, ry] of R.puddles) if (((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 < 1) { fx.wadeT = 0.28; fx.ripples.push({ x: p.x, y: p.y, t: 0, big: 1.4 }); }
  for (const r of fx.ripples) r.t += dt;
  fx.ripples = fx.ripples.filter(r => r.t < 1.1);
  // gusts of wind from his wings
  for (const g of fx.gusts) {
    g.life -= dt; g.w += dt * 34;
    g.x += Math.cos(g.a) * g.v * dt; g.y += Math.sin(g.a) * g.v * dt;
    if (solidAt(g.x, g.y)) g.life = Math.min(g.life, 0.12);
    if (rnd() < dt * 40) part('dust', g.x + Math.cos(g.a + 1.57) * (rnd() - 0.5) * g.w * 2, g.y + Math.sin(g.a + 1.57) * (rnd() - 0.5) * g.w, { z: 2 + rnd() * 10, vx: Math.cos(g.a) * 90, vy: Math.sin(g.a) * 90, vz: 6, life: 0.6, c: '#7a7466' });
    if (!g.hit && p && !p.dead && dist(g.x, g.y, p.x, p.y) < g.w + 6) {
      g.hit = true; p.kx = Math.cos(g.a) * 330; p.ky = Math.sin(g.a) * 330; shake(2); Audio.whoosh(0.12); learn('moth_gust');
    }
    for (const t of G.torches) if (t.state === 'lit' && !t.on && dist(g.x, g.y, t.x, t.y) < g.w + 4) t.life = 0;     // a torch on the floor is blown out
    for (const m of G.enemies) if (m.kind === 'mothling' && !m.dead && dist(g.x, g.y, m.x, m.y) < g.w + 6) { m.kx = Math.cos(g.a) * 160; m.ky = Math.sin(g.a) * 160; }
  }
  fx.gusts = fx.gusts.filter(g => g.life > 0);
  // the pillars smoulder for a while after he beats them out
  for (const f of R.furn) if (f.type === 'firepillar' && !f.lit && f.snuffT && G.t - f.snuffT < 5 && rnd() < dt * 4) part('smoke', f.x + f.w / 2 + (rnd() - 0.5) * 8, f.y + f.d, { z: 40, vz: 10, life: 2, c: '#2a2a30', s: 2 });
}
function mothFxFloor(ctx, S2, t) {
  const fx = G.room.mothFx;
  for (const r of fx.ripples) {
    const [x, y] = S2(r.x, r.y), k = r.t / 1.1, rr = 1 + k * 8 * r.big;
    ctx.strokeStyle = `rgba(170,205,215,${0.35 * (1 - k)})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.5, rr, rr * 0.4, 0, 0, TAU); ctx.stroke();
  }
}
function mothFxAir(ctx, S2, t) {
  const fx = G.room.mothFx;
  for (const d of fx.drips) { const [x, y] = S2(d.x, d.y - d.z); ctx.fillStyle = 'rgba(170,205,215,0.6)'; ctx.fillRect(x, y, 1, 2); }
}
// the gusts are drawn after the darkness, so the wind reads even where no flame is lit
function mothFxLit(ctx, S2, t) {
  const fx = G.room.mothFx;
  for (const g of fx.gusts) {
    const k = Math.min(1, g.life * 2.5), ca = Math.cos(g.a), sa = Math.sin(g.a), nx = -sa, ny = ca;
    for (let i = -4; i <= 4; i++) {
      const off = i * g.w / 4, wob = Math.sin(t * 14 + i * 1.7 + g.x * 0.05) * 2;
      const [x, y] = S2(g.x + nx * (off + wob), g.y + ny * (off + wob) * 0.6 - 6);
      const len = 16 + (4 - Math.abs(i)) * 4, a = 0.42 * k * (1 - Math.abs(i) / 5.5);
      ctx.strokeStyle = `rgba(205,200,186,${a})`; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(x - ca * len, y - sa * len * 0.6);
      ctx.quadraticCurveTo(x - ca * len * 0.4 + nx * 2, y - sa * len * 0.24 + ny * 2, x + ca * 3, y + sa * 2);
      ctx.stroke();
    }
    // a curl at the leading edge
    const [cx, cy] = S2(g.x + ca * 4, g.y + sa * 4 - 6), r = 3 + g.w * 0.25, sp = t * 10;
    ctx.strokeStyle = `rgba(225,220,205,${0.5 * k})`; ctx.beginPath(); ctx.arc(cx, cy, r, sp, sp + 4.2); ctx.stroke();
  }
}

// ── furniture of the chapel ─────────────────────────────────────────────────────
Object.assign(LM_DRAW, {
  firepillar(ctx, f, x, y, t) {
    const w = f.w, cx = x + w / 2, top = y - 30;
    // plinth
    rect(ctx, x - 2, y + f.d - 6, w + 4, 6, '#2a3230'); rect(ctx, x - 2, y + f.d - 6, w + 4, 1, '#3a4442'); rect(ctx, x - 2, y + f.d - 1, w + 4, 1, '#0c1010');
    // shaft: drum courses, darker on the shadow side, moss at the foot, a dark wet streak
    for (let yy = top + 6; yy < y + f.d - 6; yy++) {
      const course = Math.floor((yy - top) / 7), k = (yy - top) % 7;
      for (let xx = 1; xx < w - 1; xx++) {
        let c = xx < 4 ? '#3a4442' : xx > w - 5 ? '#1e2524' : hash2(xx, course, f.seed) > 0.5 ? '#2e3735' : '#2a3331';
        if (k === 6) c = '#141a19';
        if (xx === 6 || xx === 11) c = shade(c, -0.12);                                       // flutes
        if (yy > y + f.d - 14 && hash2(xx, yy, 3) > 0.55) c = hash2(xx, yy, 4) > 0.5 ? '#1f3a24' : '#2c4c2e';
        ctx.fillStyle = c; ctx.fillRect(x + xx, yy, 1, 1);
      }
    }
    ctx.fillStyle = 'rgba(8,12,12,0.5)'; ctx.fillRect(x + 12, top + 8, 2, 26);
    // capital, then the iron bowl
    rect(ctx, x - 1, top + 3, w + 2, 4, '#3a4442'); rect(ctx, x - 1, top + 3, w + 2, 1, '#4a5452');
    rect(ctx, x - 3, top - 2, w + 6, 5, '#1a1a1e'); rect(ctx, x - 4, top - 3, w + 8, 2, '#2a2a30'); rect(ctx, x - 4, top - 3, w + 8, 1, '#4a4a52');
    for (let i = 0; i < 4; i++) px(ctx, x - 2 + i * 6, top + 1, '#4a4a52');                                       // rivets
    if (f.lit) {
      for (let i = 0; i < 6; i++) px(ctx, x - 1 + i * 3, top - 3, Math.sin(t * 6 + i) > 0 ? '#ffc060' : '#e0601a');
      // a big, living fire: a tall central tongue, two at the sides, sparks lifting off it
      drawFlame(ctx, cx - 7, top - 3, 1.5, t, f.seed); drawFlame(ctx, cx + 6, top - 3, 1.6, t, f.seed + 2);
      drawFlame(ctx, cx - 2, top - 4, 2.3, t, f.seed + 5); drawFlame(ctx, cx + 2, top - 5, 2.0, t, f.seed + 8);
      for (let i = 0; i < 3; i++) { const k = (t * 0.9 + i * 0.37 + f.seed * 0.1) % 1; px(ctx, Math.round(cx - 4 + i * 4 + Math.sin(t * 3 + i) * 2), Math.round(top - 10 - k * 22), k < 0.6 ? '#ffd080' : '#c8501a'); }
    } else {
      rect(ctx, x - 2, top - 4, w + 4, 1, '#2a2420'); for (let i = 0; i < 5; i++) px(ctx, x + i * 4, top - 4, '#3a3430');
      if (f.snuffT && G.t - f.snuffT < 3) for (let i = 0; i < 3; i++) px(ctx, x + 3 + i * 5, top - 4, Math.sin(t * 7 + i) > 0 ? '#a8301a' : '#5a1a0a');
    }
  },
  pew(ctx, f, x, y, t) {
    const w = f.w, rot = '#2e2216', rot2 = '#3e2e1e';
    rect(ctx, x + 1, y + f.d - 3, 3, 3, '#1a140e'); rect(ctx, x + w - 4, y + f.d - 3, 3, 3, '#1a140e');
    if (f.broken) { rect(ctx, x, y - 2, w * 0.55, 4, rot2); rect(ctx, x + w * 0.55, y + 2, w * 0.45, 3, rot); rect(ctx, x + w * 0.5, y - 1, 3, 5, '#14100a'); }
    else { rect(ctx, x, y - 2, w, 5, rot2); rect(ctx, x, y - 2, w, 1, '#4e3a26'); }
    rect(ctx, x, y - 9, f.broken ? w * 0.6 : w, 6, rot); rect(ctx, x, y - 9, f.broken ? w * 0.6 : w, 1, '#4e3a26');
    for (let i = 3; i < w; i += 7) if (hash2(i, f.seed, 3) > 0.5) rect(ctx, x + i, y - 8, 2, 2, '#1f3a24');            // moss
    for (let i = 0; i < 5; i++) px(ctx, x + 4 + i * 8, y + 1, '#14100a');
  },
  font(ctx, f, x, y, t) {
    const w = f.w, d = f.d;
    rect(ctx, x + 5, y + 2, w - 10, d - 2, '#262e2c'); rect(ctx, x + 5, y + 2, 2, d - 2, '#323a38');
    ellipse(ctx, x + w / 2, y + 1, w / 2, 5, '#323a38'); ellipse(ctx, x + w / 2, y + 1, w / 2 - 2, 3.5, '#0a1214');
    px(ctx, x + w / 2 - 3, y, 'rgba(170,205,215,0.5)'); px(ctx, x + w / 2 - 2, y, 'rgba(170,205,215,0.3)');
    const k = (t * 0.8) % 1; ctx.strokeStyle = `rgba(170,205,215,${0.3 * (1 - k)})`; ctx.beginPath(); ctx.ellipse(x + w / 2 + 2, y + 1, 1 + k * 5, (1 + k * 5) * 0.4, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) px(ctx, x + 6 + i * 2, y + d - 2 - (i % 2), '#1f3a24');
  }
});

// ── the door card ───────────────────────────────────────────────────────────────
function drawMothCard(ctx, c, x, y, w, h, r, t) {
  ctx.fillStyle = '#05080a'; ctx.fillRect(x, y, w, h);
  // the chapel: wet stone, two burning pillars, water on the floor
  const fl = y + 46;
  for (let tx = 0; tx * 16 < w; tx++) { drawDampWall(ctx, { spec: {} }, x + tx * 16, fl - 16, tx, 1, 7); drawDampWall(ctx, { spec: {} }, x + tx * 16, fl - 32, tx, 0, 7); }
  ctx.save(); ctx.beginPath(); ctx.rect(x, fl, w, h - (fl - y)); ctx.clip();
  for (let tx = 0; tx * 16 < w; tx++) for (let ty = 0; ty * 16 < h; ty++) LM_FLOORS.wetstone(ctx, x + tx * 16, fl + ty * 16, tx, ty, 9);
  for (const [cx, cy, rx, ry] of [[x + 30, fl + 52, 16, 5], [x + 68, fl + 66, 12, 4]]) { ctx.fillStyle = '#081012'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,150,70,0.25)'; ctx.fillRect(cx - 3, cy - 1, 6, 1); }
  ctx.restore();
  const pil = (px0, lit) => LM_DRAW.firepillar(ctx, Object.assign(makeFurn('firepillar', 0, 0), { lit, seed: 3 }), px0, fl + 40, t);
  pil(x + 4, true); pil(x + w - 22, true);
  cardDark(ctx, x, y, w, h, x + w / 2, fl + 20, 60, 0.85, '4,8,10');
  cardGlow(ctx, x, y, w, h, x + 13, fl + 8, 30, '255,150,70', 0.35); cardGlow(ctx, x, y, w, h, x + w - 13, fl + 8, 30, '255,150,70', 0.35);
  // him, wings spread above it all
  const e = { z: 0, phase: 2, state: 'move', flap: (t * 0.35) % 1, seed: 2, dead: false, x: -999, y: -999 };
  drawMothLord(ctx, e, x + w / 2, y + 66, t);
  drawMothLordGlow(ctx, e, x + w / 2, y + 66, t);
  // a few small moths circling the flames
  for (let i = 0; i < 6; i++) { const a = t * 2 + i; const sx = (i < 3 ? x + 13 : x + w - 13) + Math.cos(a) * 7, sy = fl + 6 + Math.sin(a) * 3; px(ctx, Math.round(sx), Math.round(sy), '#b8a88a'); px(ctx, Math.round(sx) + 1, Math.round(sy), '#8a7a64'); }
}
