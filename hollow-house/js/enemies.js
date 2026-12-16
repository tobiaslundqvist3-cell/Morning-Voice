'use strict';
// ── Inhabitants: slow, readable, and each with its own relationship to light ─────

// flow field toward the player; fire-fearing creatures path around flames
function computeFlow() {
  const R = G.room, W = R.w, H = R.h, p = G.player;
  const block = new Uint8Array(W * H), fire = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) block[i] = R.grid[i];
  for (const f of R.furn) {
    if (!f.solid || f.charred) {
      if (!f.burning) continue;
    }
    for (let ty = Math.floor(f.y / TILE); ty <= Math.floor((f.y + f.d - 1) / TILE); ty++) for (let tx = Math.floor(f.x / TILE); tx <= Math.floor((f.x + f.w - 1) / TILE); tx++) {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
      const ox = Math.min(f.x + f.w, (tx + 1) * TILE) - Math.max(f.x, tx * TILE), oy = Math.min(f.y + f.d, (ty + 1) * TILE) - Math.max(f.y, ty * TILE);
      if (f.solid && !f.charred && ox > 9 && oy > 9) block[ty * W + tx] = 1;
      if (f.burning) fire[ty * W + tx] = 1;
    }
  }
  for (const g of G.fires) if (g.burning) { const tx = Math.floor(g.x / TILE), ty = Math.floor(g.y / TILE); if (tx >= 0 && ty >= 0 && tx < W && ty < H) fire[ty * W + tx] = 1; }
  if (!isFinite(p.x) || !isFinite(p.y)) return;
  const bfs = (avoidFire) => {
    const d = new Int16Array(W * H).fill(-1), q = [];
    const sx = clamp(Math.floor(p.x / TILE), 0, W - 1), sy = clamp(Math.floor(p.y / TILE), 0, H - 1);
    d[sy * W + sx] = 0; q.push(sx + sy * W);
    for (let qi = 0; qi < q.length; qi++) {
      const i = q[qi], x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, ni = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || d[ni] >= 0 || block[ni]) continue;
        if (avoidFire && fire[ni]) continue;
        d[ni] = d[i] + 1; q.push(ni);
      }
    }
    return d;
  };
  G.flow = { n: bfs(false), f: bfs(true), fire, W, H };
}
// steer toward the player along the flow field, or straight when in sight
function seek(e, speed, dt, avoidFire = true, tx = null, ty = null) {
  const p = G.player;
  tx = tx == null ? p.x : tx; ty = ty == null ? p.y : ty;
  let dx = tx - e.x, dy = ty - e.y;
  const fl = G.flow;
  const direct = tx !== p.x || Light.los(e.x, e.y - 4, tx, ty - 4) && dist(e.x, e.y, tx, ty) < 64 && !(avoidFire && fl && lineHasFire(e.x, e.y, tx, ty));
  if (!direct && fl) {
    const d = avoidFire ? fl.f : fl.n, W = fl.W;
    const cx = Math.floor(e.x / TILE), cy = Math.floor(e.y / TILE);
    let best = d[cy * W + cx], bx = 0, by = 0;
    if (best < 0) best = 9999;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = cx + ox, ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= fl.H) continue;
      const v = d[ny * W + nx];
      if (v >= 0 && v < best) { if (ox && oy && (d[cy * W + nx] < 0 || d[ny * W + cx] < 0)) continue; best = v; bx = ox; by = oy; }
    }
    if (bx || by) { dx = (cx + bx) * TILE + 8 - e.x; dy = (cy + by) * TILE + 8 - e.y; }
  }
  const m = Math.hypot(dx, dy) || 1;
  e.hitWall = false;
  moveCircle(e, dx / m * speed * dt, dy / m * speed * dt);
  if (Math.abs(dx) > 1) e.face = dx > 0 ? 1 : -1;
  return m;
}
function lineHasFire(x0, y0, x1, y1) {
  const fl = G.flow; if (!fl) return false;
  const n = Math.ceil(dist(x0, y0, x1, y1) / 8);
  for (let i = 1; i < n; i++) { const x = Math.floor(lerp(x0, x1, i / n) / TILE), y = Math.floor(lerp(y0, y1, i / n) / TILE); if (fl.fire[y * fl.W + x]) return true; }
  return false;
}
function lightAt(x, y) { return Light.at(x, y, G.lights); }

// ── factory ─────────────────────────────────────────────────────────────────────
function spawnEnemy(kind, x, y, o = {}) {
  const base = { kind, x, y, r: 5, hp: 3, maxHp: 3, state: 'idle', st: 0, face: -1, flash: 0, kx: 0, ky: 0, seed: rnd() * 10, alert: 0, hgt: 8, flammable: true, dead: false, deathT: 0, cd: 1 + rnd() };
  const e = Object.assign(base, ENEMY_DEFS[kind] ? ENEMY_DEFS[kind]() : {}, o);
  e.maxHp = e.hp;
  G.enemies.push(e);
  return e;
}
const ENEMY_DEFS = {
  hollowling: () => ({ hp: 3, r: 5, hgt: 9, speed: 19, blood: '#6a6058', stagger: true }),
  moth: () => ({ hp: 2, r: 5, hgt: 14, speed: 28, flying: true, blood: '#c8b898', dustC: '#c8b898' }),
  snuffer: () => ({ hp: 6, r: 5, hgt: 22, speed: 15, blood: '#3d2450', mass: 1.3 }),
  shade: () => ({ hp: 4, r: 5, hgt: 14, speed: 0, flammable: false, blood: '#0a0a14', dustC: '#0a0a14', reveal: 0, blinkT: 3 }),
  mimic: () => ({ hp: 8, r: 8, hgt: 14, speed: 30, state: 'dormant', blood: P.wood3, dustC: P.wood2, mass: 1.6, solidBody: true }),
  lintel: () => ({ hp: 16, r: 10, hgt: 20, speed: 11, blood: P.stone3, dustC: P.stone2, mass: 4, solidBody: true, turn: 1.3 }),
  curator: () => ({ hp: 36, r: 10, hgt: 26, speed: 13, blood: '#cfc8b8', dustC: '#cfc8b8', mass: 5, boss: true, name: 'The Shrouded Curator', cdEx: 6, cdSum: 12 }),
  vane: () => ({ hp: 50, r: 6, hgt: 14, speed: 30, blood: P.red2, mass: 2, boss: true, name: 'Theodric Vane, the Lost Explorer', phase: 1, cdThrow: 2, cdWave: 4, cdSum: 14, flammable: false })
};

function updateEnemies(dt) {
  const p = G.player;
  for (const e of G.enemies) {
    if (e.dead) { e.deathT += dt; continue; }
    e.flash = Math.max(0, e.flash - dt); e.st += dt; e.cd -= dt;
    if (e.kx || e.ky) { moveCircle(e, e.kx * dt, e.ky * dt); e.kx *= Math.pow(0.003, dt); e.ky *= Math.pow(0.003, dt); if (Math.abs(e.kx) + Math.abs(e.ky) < 2) e.kx = e.ky = 0; }
    if (e.burning) {
      e.burnT -= dt; e.burnTick = (e.burnTick || 0) - dt;
      if (e.burnTick <= 0) { e.burnTick = 1; damageEnemy(e, 1, e.x, e.y + 1, { knock: 0 }); }
      if (rnd() < dt * 10) part('ember', e.x + (rnd() - 0.5) * e.r * 2, e.y, { z: e.hgt * 0.6, vz: 25, life: 0.7, c: P.amber, add: true });
      if (e.burnT <= 0) e.burning = false;
    }
    if (e.dead) continue;
    // first sighting writes the bestiary entry
    if (!e.seen && dist(e.x, e.y, p.x, p.y) < 130 && lightAt(e.x, e.y - 4) > 0.25) { e.seen = true; knowBeast(e.kind, 1); }
    AI[e.kind](e, dt, p);
  }
  G.enemies = G.enemies.filter(e => !(e.dead && e.deathT > 3));
}

// common melee pattern: approach, wind up (telegraph), strike, recover
function meleeCycle(e, dt, p, o) {
  const d = dist(e.x, e.y, p.x, p.y);
  if (e.state === 'wind') {
    if (e.st >= o.wind) { e.state = 'attack'; e.st = 0; e.hitDone = false; o.onStrike && o.onStrike(e); }
    return true;
  }
  if (e.state === 'attack') {
    if (o.lunge) { const a = e.lungeA; moveCircle(e, Math.cos(a) * o.lunge * dt, Math.sin(a) * o.lunge * dt); }
    if (!e.hitDone && dist(e.x, e.y, p.x, p.y) < o.reach + p.r) { e.hitDone = true; hurtPlayer(o.dmg || 1, e.x, e.y, o.why); }
    if (e.st >= o.active) { e.state = 'recover'; e.st = 0; }
    return true;
  }
  if (e.state === 'recover') { if (e.st >= o.recover) { e.state = 'move'; e.st = 0; } return true; }
  if (e.state === 'stun') { if (e.st >= 0.35) { e.state = 'move'; e.st = 0; } return true; }
  if (d < o.range && e.cd <= 0 && Light.los(e.x, e.y - 4, p.x, p.y - 4)) {
    e.state = 'wind'; e.st = 0; e.cd = o.cooldown; e.lungeA = Math.atan2(p.y - e.y, p.x - e.x); e.face = p.x > e.x ? 1 : -1;
    o.onWind && o.onWind(e);
    return true;
  }
  return false;
}

const AI = {
  hollowling(e, dt, p) {
    if (e.dormant) { if (dist(e.x, e.y, p.x, p.y) < 70 || e.alert > 0) { e.dormant = false; Audio.breath(0, 0.05); } else return; }
    if (meleeCycle(e, dt, p, { range: 24, wind: 0.65, active: 0.22, recover: 0.7, cooldown: 1.6, reach: 8, lunge: 110, why: 'A hollowling\'s embrace.', onWind: () => Audio.screech((e.x - p.x) / 200) })) return;
    const L = lightAt(e.x, e.y - 4);
    const d = dist(e.x, e.y, p.x, p.y);
    if (d > 170 && !e.alert) { e.state = 'idle'; wander(e, dt, 8); return; }
    e.state = 'move';
    // they creep toward light, but too much of it makes them hesitate
    let sp = e.speed * (L > 1.1 ? 0.45 : L > 0.8 ? 0.7 : 1);
    if (L > 1.3 && rnd() < dt * 0.8) { e.state = 'stun'; e.st = 0; }
    if (e.alert > 0) e.alert -= dt;
    seek(e, sp, dt, true);
    if (rnd() < dt * 0.15) Audio.breath((e.x - p.x) / 200, 0.025);
  },

  moth(e, dt, p) {
    // drift toward the brightest thing nearby
    if (e.state === 'wind' || e.state === 'attack' || e.state === 'recover') {
      e.dive = e.state === 'attack';
      if (meleeCycle(e, dt, p, { range: 26, wind: 0.5, active: 0.3, recover: 0.8, cooldown: 1.8, reach: 7, lunge: 120, why: 'Lamp moth.' })) return;
    }
    e.retarget = (e.retarget || 0) - dt;
    if (e.retarget <= 0) {
      e.retarget = 0.6;
      let best = { x: p.x, y: p.y - 12, s: (p.held > 0 ? 1 : 0.2) / Math.max(30, dist(e.x, e.y, p.x, p.y)), kind: 'player' };
      for (const t of G.torches) if (t.state === 'lit') { const s = 1.6 / Math.max(20, dist(e.x, e.y, t.x, t.y)); if (s > best.s) best = { x: t.x, y: t.y - t.z, s, kind: 'torch' }; }
      for (const f of G.room.furn) if (f.burning || (f.lightable && f.lit)) { const s = (f.burning ? 3 : 1.5) / Math.max(20, dist(e.x, e.y, f.x + f.w / 2, f.y)); if (s > best.s) best = { x: f.x + f.w / 2, y: f.y + f.d / 2, s, kind: f.burning ? 'fire' : 'torch' }; }
      for (const g of G.fires) if (g.burning) { const s = 3 / Math.max(20, dist(e.x, e.y, g.x, g.y)); if (s > best.s) best = { x: g.x, y: g.y, s, kind: 'fire' }; }
      e.target = best;
      if (dist(e.x, e.y, p.x, p.y) > 200 && best.kind === 'player') e.target = null;
    }
    const t = e.target;
    if (!t) { wander(e, dt, 12); return; }
    if (t.kind === 'player') {
      if (meleeCycle(e, dt, p, { range: 26, wind: 0.5, active: 0.3, recover: 0.8, cooldown: 1.8, reach: 7, lunge: 120, why: 'Lamp moth.' })) return;
      seekFly(e, p.x, p.y, e.speed, dt);
    } else {
      // lured: orbit the light, or fly into the fire
      const a = G.t * 1.8 + e.seed;
      const r = t.kind === 'fire' ? 0 : 10;
      seekFly(e, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r * 0.6, e.speed, dt);
      if (t.kind === 'torch' && !e.lured) { e.lured = true; learn('lure'); }
    }
  },

  snuffer(e, dt, p) {
    if (e.state === 'snuff') {
      if (!e.snuffT || (e.snuffT.state && e.snuffT.state !== 'lit') || (e.snuffT.lightable && !e.snuffT.lit)) { e.state = 'move'; e.st = 0; return; }
      if (e.st >= 1.4) {
        const t = e.snuffT;
        if (t.lightable) t.lit = false; else { t.life = 0; }
        Audio.snuff(); burst(t.x + (t.w ? t.w / 2 : 0), (t.y || 0) - (t.z || 0) - 2, 6, { kind: 'smoke', c: '#3a3640', speed: 6, up: 10, life: 1.5 });
        e.state = 'recover'; e.st = 0; e.snuffT = null;
      }
      return;
    }
    if (meleeCycle(e, dt, p, { range: 22, wind: 0.8, active: 0.2, recover: 0.9, cooldown: 2.2, reach: 12, why: 'The Snuffer bowed over you.',
      onStrike: () => { if (dist(e.x, e.y, p.x, p.y) < 16 && p.inv <= 0) { p.held = Math.min(p.held, 0.001); } } })) return;
    // find the nearest flame that is not a blaze
    e.retarget = (e.retarget || 0) - dt;
    if (e.retarget <= 0) {
      e.retarget = 0.8; e.goal = null; let bd = 220;
      for (const t of G.torches) if (t.state === 'lit') { const d = dist(e.x, e.y, t.x, t.y); if (d < bd && !lineHasFire(e.x, e.y, t.x, t.y)) { bd = d; e.goal = t; } }
      for (const f of G.room.furn) if (f.lightable && f.lit) { const d = dist(e.x, e.y, f.x + f.w / 2, f.y + f.d); if (d < bd) { bd = d; e.goal = f; } }
    }
    const g = e.goal;
    if (g) {
      const gx = g.lightable ? g.x + g.w / 2 : g.x, gy = g.lightable ? g.y + g.d + 4 : g.y;
      const d = seek(e, e.speed, dt, true, gx, gy);
      e.face = gx > e.x ? 1 : -1;
      if (d < 10 || (e.hitWall && d < 18)) { e.state = 'snuff'; e.st = 0; e.snuffT = g; e.retarget = 2; Audio.creak((e.x - p.x) / 200, 0.03); }
      if (!e.snuffedOnce && d < 60) { e.snuffedOnce = true; learn('snuffer'); }
    } else {
      if (dist(e.x, e.y, p.x, p.y) > 200) { wander(e, dt, 6); return; }
      e.state = 'move'; seek(e, e.speed, dt, true);
    }
  },

  shade(e, dt, p) {
    const L = lightAt(e.x, e.y - 6);
    const d = dist(e.x, e.y, p.x, p.y);
    // burned by strong light: it flees through the dark
    if (L > 0.35) {
      e.reveal = Math.min(1, (e.reveal || 0) + dt * 3);
      e.lightHurt = (e.lightHurt || 0) + dt * (L > 0.7 ? 1.4 : 0.7);
      if (e.lightHurt >= 1) { e.lightHurt = 0; damageEnemy(e, 1, e.x, e.y + 1, { knock: 0 }); }
      if (e.state !== 'attack') { e.blinkT = Math.min(e.blinkT, 0.25); }
    } else if (e.state !== 'wind' && e.state !== 'attack') e.reveal = Math.max(0, (e.reveal || 0) - dt * 2);
    if (e.state === 'wind') { e.reveal = Math.min(0.85, e.reveal + dt * 2); if (e.st >= 0.6) { e.state = 'attack'; e.st = 0; e.hitDone = false; } return; }
    if (e.state === 'attack') {
      if (!e.hitDone && d < 22) { e.hitDone = true; hurtPlayer(1, e.x, e.y, 'Something reached out of the dark.'); }
      if (e.st > 0.25) { e.state = 'idle'; e.st = 0; e.blinkT = 1.5; }
      return;
    }
    e.untargetable = e.reveal < 0.3;
    e.blinkT -= dt;
    if (e.blinkT <= 0) {
      // step through the dark to somewhere near the edge of the player's light
      e.blinkT = 2 + rnd() * 2.5;
      for (let i = 0; i < 24; i++) {
        const a = rnd() * TAU, r = 22 + rnd() * 50;
        const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        if (solidAt(x, y) || furnAt(x, y)) continue;
        if (lightAt(x, y - 6) > 0.22) continue;
        e.x = x; e.y = y; e.face = p.x > x ? 1 : -1;
        if (rnd() < 0.3) Audio.breath((x - p.x) / 120, 0.03);
        break;
      }
    }
    if (d < 26 && L < 0.3 && e.cd <= 0) { e.state = 'wind'; e.st = 0; e.cd = 2.2; e.face = p.x > e.x ? 1 : -1; Audio.breath((e.x - p.x) / 100, 0.06); }
  },

  mimic(e, dt, p) {
    const d = dist(e.x, e.y, p.x, p.y);
    if (e.state === 'dormant') {
      // its tell: in close light, it breathes and its keyhole glints
      const L = lightAt(e.x, e.y - 10);
      e.tell = L > 0.45 && d < 100;
      if (e.furn) { e.furn.mimicBreath = e.tell; e.furn.glint = e.tell && Math.sin(G.t * 1.7 + e.seed) > 0.6; if (e.furn.heat > 1.2 || e.furn.burning) wakeMimic(e, true); }
      if (d < 24) wakeMimic(e, false);
      return;
    }
    if (meleeCycle(e, dt, p, { range: 26, wind: 0.45, active: 0.25, recover: 0.8, cooldown: 1.4, reach: 11, lunge: 90, why: 'The wardrobe closed its doors on you.', onWind: () => Audio.growl((e.x - p.x) / 200) })) return;
    e.state = 'move';
    seek(e, e.speed, dt, false);
  },

  lintel(e, dt, p) {
    // turns slowly: get behind it
    const want = Math.atan2(p.y - e.y, p.x - e.x);
    e.ang = e.ang == null ? want : e.ang;
    const turnRate = e.state === 'recover' ? 0.5 : e.turn;
    e.ang += clamp(angDiff(e.ang, want), -turnRate * dt, turnRate * dt);
    e.face = Math.cos(e.ang) >= 0 ? 1 : -1;
    const d = dist(e.x, e.y, p.x, p.y);
    if (e.state === 'wind') { if (e.st >= 1.0) { e.state = 'attack'; e.st = 0; slam(e); } return; }
    if (e.state === 'attack') { if (e.st > 0.25) { e.state = 'recover'; e.st = 0; } return; }
    if (e.state === 'recover') { if (e.st > 1.3) { e.state = 'move'; e.st = 0; } return; }
    if (d < 30 && e.cd <= 0 && Math.abs(angDiff(e.ang, want)) < 0.8) { e.state = 'wind'; e.st = 0; e.cd = 2; Audio.growl((e.x - p.x) / 200); return; }
    if (d > 200 && !e.alert) { wander(e, dt, 4); return; }
    e.state = 'move';
    const sp = e.speed * (Math.abs(angDiff(e.ang, want)) < 1 ? 1 : 0.3);
    seek(e, sp, dt, false);
    e.stepT = (e.stepT || 0) - dt; if (e.stepT <= 0) { e.stepT = 0.9; Audio.step((e.x - p.x) / 200, 2.5); if (d < 120) shake(0.6); }
  },

  curator(e, dt, p) { bossCurator(e, dt, p); },
  vane(e, dt, p) { bossVane(e, dt, p); }
};
function wander(e, dt, sp) {
  e.wT = (e.wT || 0) - dt;
  if (e.wT <= 0) { e.wT = 2 + rnd() * 3; e.wA = rnd() < 0.4 ? null : rnd() * TAU; }
  if (e.wA != null) { moveCircle(e, Math.cos(e.wA) * sp * dt, Math.sin(e.wA) * sp * dt); e.face = Math.cos(e.wA) > 0 ? 1 : -1; }
}
function seekFly(e, tx, ty, sp, dt) {
  const dx = tx - e.x, dy = ty - e.y, m = Math.hypot(dx, dy) || 1;
  const nx = e.x + dx / m * sp * dt, ny = e.y + dy / m * sp * dt;
  if (!solidAt(nx, ny)) { e.x = nx; e.y = ny; }
  e.face = dx > 0 ? 1 : -1;
}
function slam(e) {
  Audio.boom(); shake(4); G.hitstop = 0.06;
  const p = G.player, ax = e.x + Math.cos(e.ang) * 14, ay = e.y + Math.sin(e.ang) * 14;
  burst(ax, ay, 22, { kind: 'dust', c: P.stone2, speed: 60, up: 20, life: 0.8 });
  if (dist(ax, ay, p.x, p.y) < 28) hurtPlayer(1, e.x, e.y, 'The Doorwarden brought the lintel down.');
  for (const t of G.torches) if (t.state === 'lit' && dist(ax, ay, t.x, t.y) < 26) { t.life = 0; }
  noise(ax, ay, 200);
}
function wakeMimic(e, burning) {
  if (!e || e.state !== 'dormant') return;
  e.state = 'move'; e.st = 0; e.cd = 0.6;
  if (e.furn) { const i = G.room.furn.indexOf(e.furn); if (i >= 0) G.room.furn.splice(i, 1); }
  if (burning || (e.furn && e.furn.burning)) { e.burning = true; e.burnT = 5; }
  Audio.growl(0); shake(2); burst(e.x, e.y - 14, 14, { kind: 'dust', c: P.wood3, speed: 30, life: 0.8 });
  knowBeast('mimic', 1);
}

// ── damage modifiers ────────────────────────────────────────────────────────────
function enemyOnDamage(e, dmg, sx, sy, o) {
  if (e.kind === 'lintel') {
    const from = Math.atan2(sy - e.y, sx - e.x);
    if (Math.abs(angDiff(e.ang || 0, from)) < 1.2 && !o.fire) { Audio.stoneHit(); burst(e.x, e.y - 20, 4, { c: P.stone3, speed: 40, life: 0.3 }); floatText(e.x, e.y - 40, 'STONE', P.stone3); learn('lintel_front'); return 0; }
    if (o.burn || o.fire) { e.burning = true; e.burnT = 6; }
  }
  if (e.kind === 'snuffer' && (e.state === 'snuff' || e.state === 'recover')) return dmg * 2;
  if (e.kind === 'mimic' && e.state === 'dormant') { wakeMimic(e, o.fire); return dmg; }
  if (e.kind === 'shade' && e.untargetable && !o.fire) return false;
  if (e.kind === 'curator') {
    if (!e.unshrouded) {
      if (o.fire) e.shroudBurn = (e.shroudBurn || 0) + 1;
      const L = lightAt(e.x, e.y - 20);
      if (L < 0.5 && !o.fire) { burst(e.x, e.y - 20, 8, { kind: 'dust', c: '#9a9488', speed: 20, life: 0.6 }); floatText(e.x, e.y - 50, 'NO PURCHASE', '#bfb8a8'); learn('curator_light'); return 0; }
    }
  }
  if (e.kind === 'vane') {
    const L = lightAt(e.x, e.y - 10);
    if (e.phase === 2) return L > 0.5 ? dmg * 2 : Math.max(1, dmg - 1);
  }
  return dmg;
}

// ── The Shrouded Curator ────────────────────────────────────────────────────────
function bossCurator(e, dt, p) {
  e.onDamage = enemyOnDamage;
  if (!e.intro) { e.intro = true; G.boss = e; showBanner('The Shrouded Curator', 'Keeper of the Gallery'); Audio.growl(0); e.cd = 2; }
  if (!e.unshrouded && ((e.shroudBurn || 0) >= 2.5 || e.hp <= e.maxHp * 0.45)) {
    e.unshrouded = true; e.speed = 22; e.state = 'recover'; e.st = 0; e.burning = false;
    Audio.boom(); shake(4); burst(e.x, e.y - 24, 40, { c: P.amber, speed: 70, life: 0.9, add: true, up: 30 });
    for (let i = 0; i < 20; i++) part('ember', e.x + (rnd() - 0.5) * 24, e.y, { z: rnd() * 40, vz: 20 + rnd() * 20, life: 1.6, c: '#cfc8b8' });
    showBanner('The shroud burns away', '');
    learn('curator_shroud');
  }
  e.cdEx -= dt; e.cdSum -= dt;
  const d = dist(e.x, e.y, p.x, p.y);
  if (e.state === 'exhale') {
    if (e.st >= 0.8 && !e.exDone) {
      e.exDone = true; Audio.dust();
      const tx = e.exX, ty = e.exY;
      for (let i = 0; i < 40; i++) part('smoke', tx + (rnd() - 0.5) * 70, ty + (rnd() - 0.5) * 50, { z: rnd() * 10, vz: 4, vx: (rnd() - 0.5) * 20, life: 2.5, c: '#8a8478', s: 3 });
      for (const t of G.torches) if (t.state === 'lit' && dist(t.x, t.y, tx, ty) < 56) t.life = 0;
      for (const f of G.room.furn) if (f.lightable && f.lit && dist(f.x, f.y, tx, ty) < 56) f.lit = false;
    }
    if (e.st >= 1.4) { e.state = 'move'; e.st = 0; }
    return;
  }
  if (e.state === 'summon') {
    if (e.st >= 1.1 && !e.sumDone) {
      e.sumDone = true; Audio.screech(0);
      const ports = G.room.furn.filter(f => f.type === 'portrait' && !f.charred);
      for (let i = 0; i < 2; i++) {
        const f = ports.length ? ports[(rnd() * ports.length) | 0] : null;
        const x = f ? f.x + 8 : e.x + (i ? 30 : -30), y = f ? 2 * TILE + 10 : e.y;
        const h = spawnEnemy('hollowling', x, y); h.alert = 8;
        burst(x, y - 8, 12, { kind: 'dust', c: '#6a6058', speed: 30, life: 0.8 });
      }
    }
    if (e.st >= 1.6) { e.state = 'move'; e.st = 0; }
    return;
  }
  if (meleeCycle(e, dt, p, { range: 40, wind: e.unshrouded ? 0.6 : 0.85, active: 0.25, recover: e.unshrouded ? 0.5 : 0.8, cooldown: e.unshrouded ? 1.2 : 1.8, reach: 34, dmg: 1, why: 'The Curator added you to the collection.',
    onStrike: () => { Audio.swing(); shake(2); burst(e.x + e.face * 20, e.y - 8, 10, { kind: 'dust', c: '#bfb8a8', speed: 40, life: 0.5 }); } })) return;
  const alive = G.enemies.filter(o => !o.dead && o.kind === 'hollowling').length;
  if (e.cdSum <= 0 && alive < 2) { e.cdSum = 16; e.state = 'summon'; e.st = 0; e.sumDone = false; return; }
  if (e.cdEx <= 0 && d < 140) {
    // breathe dust over the player's lights: spread your torches out
    let lit = G.torches.filter(t => t.state === 'lit');
    if (lit.length >= 2 || rnd() < 0.3) {
      e.cdEx = 9; e.state = 'exhale'; e.st = 0; e.exDone = false;
      const c = lit.length ? lit.reduce((a, t) => dist(t.x, t.y, p.x, p.y) < dist(a.x, a.y, p.x, p.y) ? t : a, lit[0]) : p;
      e.exX = c.x; e.exY = c.y; Audio.breath(0, 0.08); return;
    }
  }
  e.state = 'move';
  seek(e, e.speed, dt, false);
  if (e.unshrouded) for (const t of G.torches) if (t.state === 'lit' && dist(t.x, t.y, e.x, e.y) < 10) { t.life = 0; }
}

// ── Theodric Vane ───────────────────────────────────────────────────────────────
function bossVane(e, dt, p) {
  e.onDamage = enemyOnDamage;
  if (!e.intro) { e.intro = true; G.boss = e; showBanner('Theodric Vane', 'The Lost Explorer'); e.cd = 1.5; }
  const d = dist(e.x, e.y, p.x, p.y);
  // phase changes
  if (e.phase === 1 && e.hp <= e.maxHp * 0.66) {
    e.phase = 2; e.dark = true; e.state = 'recover'; e.st = 0;
    Audio.snuff(); Audio.dust(); shake(3);
    for (const t of G.torches) if (t.state === 'lit') t.life = 0;
    for (const f of G.room.furn) if (f.lightable) f.lit = false;
    showBanner('"Lights out, cartographer."', 'He knows the dark better than you');
    e.speed = 34;
  }
  if (e.phase === 2 && e.hp <= e.maxHp * 0.33) {
    e.phase = 3; e.dark = false; e.speed = 40; e.state = 'recover'; e.st = 0;
    Audio.ignite(); Audio.boom(); shake(4);
    showBanner('"The house is drawing me."', 'Part of the house');
    for (const f of G.room.furn) if (f.lightable) f.lit = true;
  }
  e.cdThrow -= dt; e.cdWave -= dt; e.cdSum -= dt;
  if (meleeCycle(e, dt, p, { range: 24, wind: e.phase === 3 ? 0.3 : 0.4, active: 0.15, recover: 0.5, cooldown: 1.1, reach: 18, dmg: 1, why: 'Vane\'s sabre.',
    onWind: () => Audio.swing() })) return;
  if (e.phase === 1) {
    // keeps his distance and throws torches, setting the room against you
    if (e.cdThrow <= 0) {
      e.cdThrow = 3.2;
      const burnable = G.room.furn.filter(f => !f.charred && !f.burning && !f.decor && MAT[f.mat] && MAT[f.mat].burns && dist(f.x + f.w / 2, f.y + f.d / 2, p.x, p.y) < 50);
      const tgt = burnable.length && rnd() < 0.6 ? burnable[0] : null;
      enemyThrowTorch(e, tgt ? tgt.x + tgt.w / 2 : p.x + (rnd() - 0.5) * 20, tgt ? tgt.y + tgt.d / 2 : p.y + (rnd() - 0.5) * 20);
    }
    if (d < 60) { const a = Math.atan2(e.y - p.y, e.x - p.x); moveCircle(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt); e.face = p.x > e.x ? 1 : -1; e.state = 'move'; }
    else if (d > 100) { seek(e, e.speed * 0.8, dt, true); e.state = 'move'; } else e.state = 'idle';
  } else if (e.phase === 2) {
    // stalks through the dark, snuffing every light he passes
    e.state = 'move';
    seek(e, e.speed * (lightAt(e.x, e.y - 8) > 0.5 ? 0.6 : 1), dt, true);
    for (const t of G.torches) if (t.state === 'lit' && dist(t.x, t.y, e.x, e.y) < 14) { t.life = 0; Audio.snuff(); }
  } else {
    // drags waves of fire through his own blazes; calls the house to help
    if (e.cdSum <= 0) { e.cdSum = 15; for (let i = 0; i < 2; i++) { const a = rnd() * TAU; const h = spawnEnemy('hollowling', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 30); h.alert = 8; } Audio.screech(0); }
    const src = fireNear(e.x, e.y, 30);
    if (src && e.cdWave <= 0 && d < 140) {
      e.cdWave = 2.6;
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      G.projs.push({ kind: 'wave', x: e.x + Math.cos(a) * 12, y: e.y + Math.sin(a) * 12, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 1.4, hit: new Set(), foe: 'player', ang: a });
      Audio.ignite(); shake(1.5);
    } else if (!src && e.cdThrow <= 0) {
      e.cdThrow = 2.4;
      const burnable = G.room.furn.filter(f => !f.charred && !f.burning && !f.decor && MAT[f.mat] && MAT[f.mat].burns);
      burnable.sort((a, b) => dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y));
      if (burnable.length) enemyThrowTorch(e, burnable[0].x + burnable[0].w / 2, burnable[0].y + burnable[0].d / 2);
      else enemyThrowTorch(e, e.x + (rnd() - 0.5) * 30, e.y + 20);
    }
    if (d > 30) { seek(e, e.speed, dt, false); e.state = 'move'; }
  }
}
