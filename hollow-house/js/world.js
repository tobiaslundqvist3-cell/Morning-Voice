'use strict';
// ── The world simulation: player, torches, fire, projectiles, particles, combat ──

const GRAV = 300;
const HELD_BURN = 50; // seconds a torch lasts in the hand
const G = {
  mode: 'title', t: 0, room: null, player: null, torches: [], projs: [], enemies: [], parts: [], fires: [], floats: [], lights: [],
  cam: { x: 0, y: 0 }, shake: 0, hitstop: 0, hurtFlash: 0, fade: 0, fadeDir: 0, run: null, banner: null, flow: null, flowT: 0, ambientT: 6,
  swingId: 1, boss: null
};

// ── collision helpers ────────────────────────────────────────────────────────────
function solidAt(x, y) { const R = G.room; const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return R.at(tx, ty) !== 0; }
function furnAt(x, y, minH = 0) {
  for (const f of G.room.furn) if (f.solid && !f.charred && f.h >= minH && x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.d) return f;
  return null;
}
function moveCircle(e, dx, dy) {
  // axis-separated movement against walls and solid furniture
  const r = e.r;
  const blocked = (x, y) => {
    if (solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r)) return true;
    for (const f of G.room.furn) {
      if (!f.solid || (f.charred && !e.isPlayer && false)) continue;
      if (f.charred && f.h < 8) continue;
      if (x + r > f.x && x - r < f.x + f.w && y + r > f.y && y - r < f.y + f.d) return true;
    }
    if (G.room.bell && G.room.bell.state !== 'gone' && !e.ignoreBell) { const b = G.room.bell; if (b.state !== 'up' || e.isPlayer) if (x + r > b.x + 2 && x - r < b.x + b.w - 2 && y + r > b.y + 8 && y - r < b.y + b.d) return true; }
    for (const o of G.enemies) if (o !== e && o.solidBody && !o.dead && dist(x, y, o.x, o.y) < r + o.r) return true;
    if (!e.isPlayer && G.player && !G.player.dead && dist(x, y, G.player.x, G.player.y) < r + G.player.r) return true;
    return false;
  };
  if (dx && !blocked(e.x + dx, e.y)) e.x += dx; else if (dx) e.hitWall = true;
  if (dy && !blocked(e.x, e.y + dy)) e.y += dy; else if (dy) e.hitWall = true;
}

// ── particles and floating text ─────────────────────────────────────────────────
function part(kind, x, y, o = {}) {
  if (G.parts.length > 600) return;
  G.parts.push(Object.assign({ kind, x, y, z: o.z || 0, vx: 0, vy: 0, vz: 0, life: 1, max: 1, c: '#fff', s: 1, add: false }, o, { max: o.life || 1 }));
}
function burst(x, y, n, o) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = (o.speed || 30) * (0.4 + rnd() * 0.8); part(o.kind || 'spark', x, y, Object.assign({}, o, { vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: (o.up || 20) * (0.5 + rnd()), life: (o.life || 0.5) * (0.6 + rnd() * 0.8) })); } }
function floatText(x, y, str, c = P.amber2) { G.floats.push({ x, y, str, c, life: 1.6 }); }
function shake(a) { G.shake = Math.max(G.shake, a); }

// ── player ──────────────────────────────────────────────────────────────────────
function makePlayer(x, y) {
  const run = G.run;
  return { isPlayer: true, x, y, r: 4, dir: 'u', aim: -Math.PI / 2, phase: 0, moving: false, running: false, inv: 0, action: null,
    held: 1, heat: 0, slDraw: 0, dead: false, deadT: 0, stepT: 0, crouch: 0, kx: 0, ky: 0, hp: run.hp };
}
function heldDuration() { return HELD_BURN * (G.run.relic === 'wickguard' ? 1.5 : 1); }
function dirFromAngle(a) { const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) > Math.abs(s) * 1.1 ? (c > 0 ? 'r' : 'l') : (s > 0 ? 'd' : 'u'); }

function updatePlayer(p, dt, inp) {
  if (p.dead) { p.deadT += dt; return; }
  p.inv = Math.max(0, p.inv - dt); p.heat = Math.max(0, p.heat - dt);
  // the torch in hand burns down; when it gutters, light the next from the pack
  if (!hasEx('phoenix')) p.held -= dt / heldDuration(); // the Phoenix Wick is never consumed
  if (p.held <= 0) {
    if (G.run.torches > 0) { G.run.torches--; p.held = 1; Audio.ignite(); floatText(p.x, p.y - 30, 'NEW TORCH', P.amber); }
    else { p.held = 0; if (!G.run.darkT) beginDarkness(); }
  }
  const a = p.action;
  let speed = inp.run ? 68 : 44;
  if (a) {
    a.t += dt;
    if (a.kind === 'melee') speed *= a.t < a.w.wind + a.w.active ? 0.25 : 0.55;
    else if (a.kind === 'throw' || a.kind === 'pickup' || a.kind === 'interact') speed = 0;
    else if (a.kind === 'hurt') speed = 0;
    updateAction(p, a, dt);
    if (a.t >= a.dur) p.action = null;
  }
  if (G.run.aiming) speed *= 0.45;
  // movement
  let mx = inp.mx, my = inp.my;
  const mag = Math.hypot(mx, my);
  p.moving = mag > 0.12 && speed > 0;
  p.running = p.moving && inp.run;
  if (p.moving) {
    mx /= Math.max(1, mag); my /= Math.max(1, mag);
    const sp = speed * Math.min(1, mag * 1.4);
    moveCircle(p, mx * sp * dt, 0); moveCircle(p, 0, my * sp * dt);
    p.phase += dt * sp / 7;
    if (!G.run.aiming && !(a && (a.kind === 'melee' || a.kind === 'sling'))) { p.aim = Math.atan2(my, mx); }
    p.stepT -= dt * sp / 44;
    if (p.stepT <= 0) { p.stepT = 0.42; Audio.step(0, p.running ? 1.6 : 0.8); if (p.running) noise(p.x, p.y, 70); if (rnd() < 0.04) Audio.creak(0, 0.02); }
  }
  // knockback
  if (p.kx || p.ky) { moveCircle(p, p.kx * dt, p.ky * dt); p.kx *= Math.pow(0.002, dt); p.ky *= Math.pow(0.002, dt); if (Math.abs(p.kx) + Math.abs(p.ky) < 2) p.kx = p.ky = 0; }
  p.dir = dirFromAngle(p.aim);
  // traps: rotten boards give way if not seen
  for (const tr of G.room.traps) {
    if (tr.sprung) continue;
    if (tr.kind === 'bear') { if (dist(p.x, p.y, tr.x, tr.y) < 6.5) snapOnPlayer(tr, p); continue; }
    if (dist(p.x, p.y, tr.x, tr.y) < 7) {
      if (!tr.revealed || rnd() < 0.02) { tr.sprung = true; Audio.creak(0, 0.08); Audio.hit(1); burst(tr.x, tr.y, 14, { c: P.wood2, speed: 40, life: 0.6 }); hurtPlayer(1, tr.x, tr.y - 10, 'The boards gave way.'); noise(tr.x, tr.y, 140); }
    }
  }
  // standing in fire hurts
  const fireproof = hasEx('salamander');
  if (p.inv <= 0 && !fireproof) for (const f of G.room.furn) if (f.burning && p.x > f.x - 4 && p.x < f.x + f.w + 4 && p.y > f.y - 3 && p.y < f.y + f.d + 5) { hurtPlayer(0.5, f.x + f.w / 2, f.y + f.d / 2, 'Burned.'); break; }
  if (p.inv <= 0 && !fireproof) for (const gf of G.fires) if (gf.burning && dist(p.x, p.y, gf.x, gf.y) < gf.r * 0.8) { hurtPlayer(0.5, gf.x, gf.y, 'Burned.'); break; }
}

// ── bear traps: iron jaws in the dirt. They take whoever steps in, and they snuff whatever flame they bite.
function snapTrap(tr) { tr.sprung = true; tr.revealed = true; tr.snapT = G.t; Audio.hit(1); Audio.locked(); shake(2); noise(tr.x, tr.y, 160); burst(tr.x, tr.y - 2, 8, { c: '#c8d0d8', speed: 40, life: 0.25, add: true }); }
function snapOnPlayer(tr, p) {
  snapTrap(tr); tr.caught = 'player';
  const inv = p.inv; p.inv = 0; hurtPlayer(0.5, tr.x, tr.y, 'Caught in a bear trap, in the dark.'); if (p.dead) return;
  p.inv = Math.max(inv, 1.1);
  p.kx = p.ky = 0; p.x = tr.x; p.y = tr.y + 1;
  p.action = { kind: 'hurt', t: 0, dur: 1.5 }; // held fast while he works the jaws open
  if (p.held > 0) { p.held = 0; Audio.snuff(); burst(p.x, p.y - 14, 6, { kind: 'smoke', c: '#3a3640', speed: 6, up: 12, life: 1.2 }); floatText(p.x, p.y - 30, 'TORCH OUT', P.paper); } // the jolt knocks the flame out
  hint('beartrap', 'The jaws bit, and the torch went out with the jolt. Light the floor before you walk it.');
}
// a torch thrown onto a set trap springs it, and the jaws close on the flame
function torchOnTrap(o) {
  for (const tr of G.room.traps) {
    if (tr.kind !== 'bear' || tr.sprung || dist(o.x, o.y, tr.x, tr.y) > 8) continue;
    snapTrap(tr); tr.caught = 'torch';
    o.x = tr.x; o.y = tr.y; o.z = 0; o.on = null;
    o.state = 'out'; o.outT = 0; o.life = 0; Audio.snuff();
    burst(o.x, o.y - 3, 6, { kind: 'smoke', c: '#3a3640', speed: 6, up: 12, life: 1.4 });
    return true;
  }
  return false;
}
function updateTrapsForEnemies(dt) {
  // a creature caught in the jaws is held where it stands for a while
  for (const e of G.enemies) if (e.trapT > 0 && !e.dead) { e.trapT -= dt; e.x = e.trapX; e.y = e.trapY; e.kx = e.ky = 0; }
  for (const tr of G.room.traps) {
    if (tr.kind !== 'bear' || tr.sprung) continue;
    for (const e of G.enemies) {
      if (e.dead || e.flying || e.untargetable || e.boss || dist(e.x, e.y, tr.x, tr.y) > 6 + (e.r || 4) * 0.5) continue;
      snapTrap(tr); tr.caught = 'enemy';
      damageEnemy(e, 2, tr.x, tr.y, { knock: 0 });
      e.trapT = 1.6; e.trapX = tr.x; e.trapY = tr.y + 1;
      break;
    }
  }
}

function updateAction(p, a, dt) {
  if (a.kind === 'melee') {
    const w = a.w, ss = swingState(a);
    if (!a.swung && ss.ph === 'active') { a.swung = true; Audio.swing(); }
    if (ss.ph === 'active') {
      // the blade travels from the bearer's left to his right; it hits what it passes over
      const reach = w.range;
      for (const e of G.enemies) {
        if (e.dead || a.hit.has(e) || e.untargetable) continue;
        const d = dist(p.x, p.y - 6, e.x, e.y - (e.hgt || 6));
        const dd = dist(p.x, p.y, e.x, e.y);
        if (Math.min(d, dd) > reach + e.r) continue;
        const rel = angDiff(ss.start, Math.atan2(e.y - p.y, e.x - p.x));
        const passed = rel >= -0.35 && rel <= (ss.b - ss.start) + 0.25;
        if (!passed && dd > e.r + 6) continue;
        a.hit.add(e);
        let dmg = w.dmg, burn = false;
        if (a.weapon === 'poker' && p.heat > 0) { burn = true; dmg += 1; }
        if (a.weapon === 'torch') burn = true;
        damageEnemy(e, dmg, p.x, p.y, { knock: w.knock, burn, melee: true, heavy: a.weapon === 'poker' });
        burst(e.x, e.y - (e.hgt || 6), 6, { c: burn ? P.amber2 : '#eef4ff', speed: 55, life: 0.22, z: 6, add: true });
      }
      // the torch head sets alight what it sweeps across: furniture, braziers and candles, oil on the floor
      if (a.weapon === 'torch') {
        const tx = p.x + Math.cos(ss.b) * reach * 0.85, ty = p.y - 4 + Math.sin(ss.b) * reach * 0.7;
        if (rnd() < 0.6) part('ember', tx, ty, { z: 6, vz: 20, vx: (rnd() - 0.5) * 20, life: 0.5, c: rnd() < 0.5 ? P.amber : P.orange2, add: true });
        for (const f of G.room.furn) {
          if (f.charred || f.burning || f.flat || a.hit.has(f)) continue; // rugs only catch from a torch thrown onto them
          const near = f.decor ? Math.abs(tx - (f.x + 8)) < 12 && ty < 3 * TILE + 4 : tx > f.x - 5 && tx < f.x + f.w + 5 && ty > f.y - f.h * 0.6 - 6 && ty < f.y + f.d + 5;
          if (!near) continue;
          if (f.lightable && !f.lit) { a.hit.add(f); lightFurn(f); }
          else if (MAT[f.mat] && MAT[f.mat].burns && !f.lightable) { a.hit.add(f); igniteFurn(f); }
        }
        for (const g of G.fires) if (!g.burning && dist(tx, ty + 4, g.x, g.y) < g.r + 4) igniteGround(g);
      }
      // wooden crates splinter under the blade
      for (const f of G.room.furn) {
        if (a.weapon === 'torch' || !FURN[f.type].breakable || f.broken || f.charred || a.hit.has(f)) continue;
        const cx = f.x + f.w / 2, cy = f.y + f.d / 2, dd = dist(p.x, p.y, cx, cy);
        if (dd > reach + 7) continue;
        const rel = angDiff(ss.start, Math.atan2(cy - p.y, cx - p.x));
        if (!(rel >= -0.35 && rel <= (ss.b - ss.start) + 0.25) && dd > 12) continue;
        a.hit.add(f);
        f.hp = (f.hp == null ? 2 : f.hp) - (a.weapon === 'knife' ? 1 : 2);
        f.shake = 0.18; Audio.stoneHit();
        burst(cx, cy, 6, { c: P.wood3, speed: 45, life: 0.35, z: 6 });
        if (f.hp <= 0) breakCrate(f, 'blade');
      }
      // swinging through fire: the sabre drags a wave, the poker drinks the heat
      if (!a.fireChecked) {
        const sx = p.x + Math.cos(ss.b) * w.range * 0.75, sy = p.y - 4 + Math.sin(ss.b) * w.range * 0.75;
        const src = fireNear(sx, sy, 14) || fireNear(p.x + Math.cos(ss.b) * 12, p.y + Math.sin(ss.b) * 12, 12);
        if (src) {
          a.fireChecked = true;
          if (a.weapon === 'sabre' && G.t - (G.run.waveT || -9) > 1.0) { G.run.waveT = G.t; spawnWave(p.x + Math.cos(a.ang) * 10, p.y - 2 + Math.sin(a.ang) * 8, a.ang); learn('combo_wave'); } // the wave leaves from his centre, straight along his aim
          if (a.weapon === 'poker') { if (p.heat <= 0) { floatText(p.x, p.y - 30, 'IRON HEATED', P.orange2); learn('combo_poker'); } p.heat = 8; Audio.ignite(); }
        }
      }
    }
  } else if (a.kind === 'throw') {
    if (!a.thrown && a.t >= 0.2) { a.thrown = true; launchTorch(p, a.tx, a.ty, a.item); }
  } else if (a.kind === 'interact' || a.kind === 'pickup') {
    if (!a.done && a.t >= a.at) { a.done = true; a.fn && a.fn(); }
  }
}

// Swing timeline shared by hit detection and drawing. b: blade angle. The sweep runs from the
// bearer's left (ang - arc/2) to his right (ang + arc/2): wind back, cut fast, follow through.
function swingState(a) {
  const w = a.w, start = a.ang - w.arc / 2, end = a.ang + w.arc / 2;
  if (a.t < w.wind) { const k = ease(a.t / w.wind); return { ph: 'wind', k, b: start - 0.6 * k, start, end }; }
  if (a.t < w.wind + w.active) { const k = (a.t - w.wind) / w.active, e = 1 - Math.pow(1 - k, 3); return { ph: 'active', k, b: start - 0.6 + (w.arc + 0.6) * e, start, end }; }
  const k = Math.min(1, (a.t - w.wind - w.active) / w.recover);
  return { ph: 'recover', k, b: end + 0.32 * (1 - Math.pow(1 - Math.min(1, k / 0.4), 2)), start, end };
}
// a swing of the burning torch in hand: light damage, but it sets alight whatever it touches
const TORCH_STRIKE = { name: 'Torch', dmg: 1, range: 18, arc: 2.4, wind: 0.08, active: 0.11, recover: 0.2, knock: 35 };
function startMelee(p, ang, wkOverride) {
  if (p.action && p.action.kind !== 'sling') return;
  const wk = wkOverride || G.run.weapon, w = wk === 'torch' ? TORCH_STRIKE : WEAPONS[wk];
  p.aim = ang;
  p.action = { kind: 'melee', t: 0, dur: w.wind + w.active + w.recover, w, ang, hit: new Set(), weapon: wk, id: G.swingId++ };
}
function startThrow(p, tx, ty, item = 'torch') {
  if (p.action) return false;
  if (item === 'torch' && G.run.torches <= 0) { floatText(p.x, p.y - 30, 'NO TORCHES', P.red3); Audio.locked(); return false; }
  if (item === 'oil' && G.run.oil <= 0) return false;
  p.aim = Math.atan2(ty - p.y, tx - p.x);
  p.action = { kind: 'throw', t: 0, dur: 0.42, tx, ty, item };
  return true;
}
function startInteract(p, at, fn, kind = 'interact') { if (p.action) return; p.action = { kind, t: 0, dur: at + 0.15, at, fn }; }

function hurtPlayer(dmg, sx, sy, why) {
  const p = G.player;
  if (!p || p.dead || p.inv > 0 || G.mode !== 'run') return;
  p.hp -= dmg; G.run.hp = p.hp;
  p.inv = 1.1; G.hurtFlash = 0.35; shake(3); G.hitstop = 0.06;
  const a = Math.atan2(p.y - sy, p.x - sx); p.kx = Math.cos(a) * 120; p.ky = Math.sin(a) * 120;
  p.action = { kind: 'hurt', t: 0, dur: 0.25 };
  Audio.hurt(); burst(p.x, p.y - 10, 8, { c: P.red2, speed: 30, life: 0.4 });
  if (p.hp <= 1 && p.hp > 0) Audio.heart();
  if (p.hp <= 0) killPlayer(why || 'The house took you.');
}

// ── torches ─────────────────────────────────────────────────────────────────────
function torchDuration() { return 75 * (G.run.relic === 'ember' ? 1.5 : 1); }
function torchRadius() { return 74 * (G.run.relic === 'ember' ? 1.18 : 1); }
function launchTorch(p, tx, ty, item = 'torch') {
  const hx = p.x + Math.cos(p.aim) * 4, hy = p.y + Math.sin(p.aim) * 2;
  const d = clamp(dist(hx, hy, tx, ty), 10, 140);
  const ang = Math.atan2(ty - hy, tx - hx);
  const tf = 0.42 + d / 380, z0 = 16;
  const vz = (0.5 * GRAV * tf * tf - z0) / tf;
  const o = { x: hx, y: hy, z: z0, vx: Math.cos(ang) * d / tf, vy: Math.sin(ang) * d / tf, vz, state: 'fly', spin: 0, ang, seed: rnd() * 10, item, owner: 'player' };
  if (item === 'torch') { G.run.torches--; Object.assign(o, { life: torchDuration(), max: torchDuration() }); G.torches.push(o); G.run.stats.thrown++; }
  else { G.run.oil--; o.flask = true; G.projs.push(Object.assign(o, { kind: 'flask' })); }
  Audio.throwT();
}
function enemyThrowTorch(e, tx, ty) {
  const d = clamp(dist(e.x, e.y, tx, ty), 10, 160), ang = Math.atan2(ty - e.y, tx - e.x), tf = 0.5 + d / 380, z0 = 18;
  const vz = (0.5 * GRAV * tf * tf - z0) / tf;
  G.torches.push({ x: e.x, y: e.y, z: z0, vx: Math.cos(ang) * d / tf, vy: Math.sin(ang) * d / tf, vz, state: 'fly', spin: 0, ang, seed: rnd() * 10, life: 40, max: 40, owner: 'enemy' });
  Audio.throwT();
}

// arcing flight with real collision: walls stop it, tall furniture blocks it, tops catch it
function flyArc(o, dt, onLand) {
  const steps = 4, sdt = dt / steps;
  for (let i = 0; i < steps && o.state === 'fly'; i++) {
    const nx = o.x + o.vx * sdt, ny = o.y + o.vy * sdt, pz = o.z;
    o.vz -= GRAV * sdt; const nz = o.z + o.vz * sdt;
    o.spin += sdt * 14;
    // walls (and the north wall's visible face)
    if (solidAt(nx, ny)) {
      const hitX = solidAt(nx, o.y), hitY = solidAt(o.x, ny);
      if (hitX) o.vx *= -0.15; if (hitY) o.vy *= -0.15; if (!hitX && !hitY) { o.vx *= -0.15; o.vy *= -0.15; }
      o.bounced = (o.bounced || 0) + 1; Audio.stoneHit();
      o.z = nz; continue;
    }
    // furniture taller than the torch's height blocks it from the side
    const fb = furnAt(nx, ny);
    if (fb && nz < fb.h - 1 && pz < fb.h - 1 && !(o.x >= fb.x && o.x < fb.x + fb.w && o.y >= fb.y && o.y < fb.y + fb.d)) {
      o.vx *= -0.12; o.vy *= -0.12; o.z = nz; o.hitFurn = fb; continue;
    }
    // enemies in flight path (a flask or torch can strike them)
    o.x = nx; o.y = ny; o.z = nz;
    // landing on top of something
    if (o.vz < 0) {
      const f = furnAt(o.x, o.y);
      if (f && pz >= f.h - 0.5 && nz <= f.h) { o.z = f.h; o.on = f; o.state = 'land'; onLand(o); return; }
      if (nz <= 0) { o.z = 0; o.state = 'land'; onLand(o); return; }
    }
  }
}

function updateTorches(dt) {
  for (const o of G.torches) {
    if (o.state === 'fly') {
      flyArc(o, dt, (t) => {
        t.state = 'lit'; Audio.land();
        if (torchOnTrap(t)) return;
        burst(t.x, t.y - t.z, 6, { c: P.amber, speed: 25, life: 0.5, add: true });
        noise(t.x, t.y, 50);
        // a torch landing on a creature can hurt it
        for (const e of G.enemies) if (!e.dead && dist(t.x, t.y, e.x, e.y) < e.r + 6) torchStrike(e, t);
      });
      continue;
    }
    if (o.state === 'lit') {
      o.life -= dt;
      if (o.on && (o.on.charred || o.on.burning && o.on.fuel < 2)) { o.on = null; o.z = 0; } // the table burned away beneath it
      if (o.life <= 0) { o.state = 'out'; o.outT = 0; Audio.snuff(); burst(o.x, o.y - o.z - 2, 5, { kind: 'smoke', c: '#3a3640', speed: 6, up: 12, life: 1.5 }); }
      else heatAround(o.x, o.y, o.z, dt, o.on, 1);
      if (rnd() < dt * 1.5) part('ember', o.x + (rnd() - 0.5) * 2, o.y, { z: o.z + 5, vz: 14 + rnd() * 8, vx: (rnd() - 0.5) * 6, life: 0.9, c: P.amber, add: true });
    } else if (o.state === 'out') { o.outT += dt; }
  }
  G.torches = G.torches.filter(o => !(o.state === 'out' && o.outT > 30));
}
function torchStrike(e, t) {
  if (e.kind === 'shade') { damageEnemy(e, 2, t.x, t.y, { fire: true }); }
  else if (e.kind === 'moth') damageEnemy(e, 9, t.x, t.y, { fire: true });
  else if (e.kind === 'mimic' && e.state === 'dormant') { e.heatHits = (e.heatHits || 0) + 1; wakeMimic(e, true); }
  else damageEnemy(e, 1, t.x, t.y, { burn: e.flammable, knock: 30 });
  if (e.kind === 'curator') e.shroudBurn = (e.shroudBurn || 0) + 1;
}

// heat from a flame source to nearby furniture
function heatAround(x, y, z, dt, on, k) {
  for (const f of G.room.furn) {
    if (f.charred || f.burning || !(MAT[f.mat] && MAT[f.mat].burns)) continue;
    let dd;
    if (f.decor) dd = dist(x, y, f.x + 8, 2 * TILE + 2) - 4;
    else { const cx = clamp(x, f.x, f.x + f.w), cy = clamp(y, f.y, f.y + f.d); dd = dist(x, y, cx, cy); }
    let rate = 0;
    if (f === on) rate = 1; else if (dd < 3) rate = 0.75; else if (dd < 9) rate = 0.45; else if (dd < 15) rate = 0.2;
    if (f.decor && z > 0 && dd > 4) rate *= 0.5;
    if (f.oiled) rate *= 3;
    if (rate > 0) { f.heat += rate * k * dt; f.heatT = G.t; }
  }
}
function fireNear(x, y, r) {
  for (const f of G.room.furn) if ((f.burning || (f.lightable && f.lit)) && x > f.x - r && x < f.x + f.w + r && y > f.y - f.h * 0.6 - r && y < f.y + f.d + r) return f;
  for (const g of G.fires) if (g.burning && dist(x, y, g.x, g.y) < g.r + r) return g;
  for (const t of G.torches) if (t.state === 'lit' && dist(x, y, t.x, t.y - t.z) < r + 3) return t;
  return null;
}

// ── fire on furniture ───────────────────────────────────────────────────────────
function updateFire(dt) {
  const R = G.room;
  for (const f of R.furn) {
    if (f.shake > 0) f.shake -= dt;
    if (f.charred) continue;
    const m = MAT[f.mat];
    if (!f.burning) {
      if (f.heat > 0 && G.t - (f.heatT || 0) > 0.3) f.heat = Math.max(0, f.heat - dt * 0.4);
      if (m && m.burns && f.heat >= m.ignite) igniteFurn(f);
      continue;
    }
    f.fuel -= dt;
    // fire does not jump from one piece of furniture to the next: each piece burns only when it is lit itself
    const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
    // damage creatures standing in it
    for (const e of G.enemies) {
      if (e.dead || e.flying && e.kind !== 'moth') continue;
      if (e.x > f.x - 5 && e.x < f.x + f.w + 5 && e.y > f.y - 4 && e.y < f.y + f.d + 6) fireTouch(e, dt);
    }
    // embers and smoke
    const big = Math.min(1.6, 0.6 + f.w / 30);
    if (rnd() < dt * 8 * big) part('ember', f.x + rnd() * f.w, f.decor ? 30 : f.y + rnd() * f.d, { z: (f.decor ? 4 : f.h * 0.6) + rnd() * 6, vz: 18 + rnd() * 18, vx: (rnd() - 0.5) * 10, life: 1.2, c: rnd() < 0.5 ? P.amber : P.orange2, add: true });
    if (rnd() < dt * 3 * big) part('smoke', f.x + rnd() * f.w, f.decor ? 26 : f.y + f.d / 2, { z: f.h * 0.6 + 10, vz: 10 + rnd() * 6, vx: (rnd() - 0.5) * 4, life: 2.5, c: '#2a2630', s: 2 + rnd() * 2 });
    if (f.fuel <= 0) {
      f.burning = false; f.charred = true; f.solid = !f.decor && f.h > 14 ? true : false; if (f.solid) { f.h = 6; } Audio.snuff(); burst(cx, cy, 10, { kind: 'smoke', c: '#2a2630', speed: 8, up: 14, life: 2 }); 
      if (f.hidesDoor) revealHiddenDoor(f);
      if (f.loot && f.loot.length) { const l = f.loot.filter(x => x === 'key' || !x.startsWith('torch')); f.loot = null; if (l.length) dropLoot(G.room, l, cx, f.y + f.d + 3); } // what a fire could not eat
    }
  }
  // ground fires (oil slicks, fire waves' trails)
  for (const g of G.fires) {
    g.life -= dt;
    if (!g.burning) {
      if (fireNear(g.x, g.y, g.r * 0.6) && fireNear(g.x, g.y, g.r * 0.6) !== g) igniteGround(g);
      continue;
    }
    heatAround(g.x, g.y, 0, dt, null, 1.6);
    for (const e of G.enemies) if (!e.dead && dist(e.x, e.y, g.x, g.y) < g.r) fireTouch(e, dt);
    if (rnd() < dt * 10) part('ember', g.x + (rnd() - 0.5) * g.r * 1.6, g.y + (rnd() - 0.5) * g.r, { z: 2, vz: 20 + rnd() * 20, vx: (rnd() - 0.5) * 8, life: 1, c: P.amber, add: true });
  }
  G.fires = G.fires.filter(g => g.life > 0);
}
function igniteFurn(f) {
  if (f.burning || f.charred) return;
  const m = MAT[f.mat];
  f.burning = true; f.heat = 0; Audio.ignite();
  G.run.stats.burned++;
  if (!G.run.learned.fire) learn('fire');
  if (m.explodes) { // oil barrel: a blast of fire
    Audio.boom(); shake(5); G.hitstop = 0.08;
    const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
    burst(cx, cy - 6, 30, { c: P.amber, speed: 90, life: 0.7, add: true, up: 40 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; G.fires.push({ x: cx + Math.cos(a) * 14, y: cy + Math.sin(a) * 10, r: 12, life: 7, burning: true, oil: true }); }
    for (const e of G.enemies) if (!e.dead && dist(e.x, e.y, cx, cy) < 36) damageEnemy(e, 3, cx, cy, { knock: 120, burn: true, fire: true });
    if (G.player && !hasEx('salamander') && dist(G.player.x, G.player.y, cx, cy) < 30) hurtPlayer(0.5, cx, cy, 'Caught in the blast.');
    noise(cx, cy, 220);
  }
}
function igniteGround(g) { if (g.burning) return; g.burning = true; g.life = g.oil ? 9 : g.life; Audio.ignite(); }
function fireTouch(e, dt) {
  if (e.kind === 'moth') { damageEnemy(e, 9, e.x, e.y, { fire: true }); return; }
  if (e.fireproof) return;
  if (e.kind === 'curator' && !e.unshrouded) { e.shroudBurn = (e.shroudBurn || 0) + dt * 0.8; }
  if (e.kind === 'shade') { damageEnemy(e, 1, e.x, e.y, { fire: true }); return; }
  if (!e.burnT || e.burnT < 1) { e.burnT = 3; e.burning = true; }
}

// ── projectiles: slingshot stones, flasks, fire waves ───────────────────────────
function fireStone(p, ang, power) {
  if (G.run.stones <= 0) { floatText(p.x, p.y - 30, 'NO STONES', P.red3); Audio.locked(); return; }
  G.run.stones--;
  const sp = 150 + power * 150;
  G.projs.push({ kind: 'stone', x: p.x + Math.cos(ang) * 6, y: p.y - 9 + Math.sin(ang) * 4, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1.2, dmg: power > 0.7 ? 2 : 1, fire: false, trail: [] });
  Audio.sling(); G.run.stats.shots++;
}
function spawnWave(x, y, ang) {
  G.projs.push({ kind: 'wave', x, y, vx: Math.cos(ang) * 95, vy: Math.sin(ang) * 95, life: 0.85, hit: new Set(), ang });
  Audio.ignite(); shake(1.5);
}
function updateProjs(dt) {
  for (const pr of G.projs) {
    if (pr.kind === 'stone') {
      pr.life -= dt;
      const steps = 3;
      for (let i = 0; i < steps && pr.life > 0; i++) {
        pr.x += pr.vx * dt / steps; pr.y += pr.vy * dt / steps;
        pr.trail.push(pr.x, pr.y); if (pr.trail.length > 10) pr.trail.splice(0, 2);
        // passing through fire: the stone catches
        if (!pr.fire && fireNear(pr.x, pr.y + 8, 5)) { pr.fire = true; pr.dmg += 1; Audio.ignite(); learn('combo_stone'); }
        if (solidAt(pr.x, pr.y + 8)) { pr.life = 0; Audio.stoneHit(); burst(pr.x, pr.y, 4, { c: pr.fire ? P.amber : P.stone3, speed: 30, life: 0.3, add: pr.fire }); break; }
        const f = furnAt(pr.x, pr.y + 8, 8);
        if (f && pr.fire && FURN[f.type].breakable && !f.broken) { pr.life = 0; breakCrate(f, 'fire'); f.heat += 3; f.heatT = G.t; break; }
        if (f) { pr.life = 0; Audio.stoneHit(); if (pr.fire && MAT[f.mat] && MAT[f.mat].burns) { f.heat += 3.5; f.heatT = G.t; } if (f.mimic) wakeMimic(f.mimic, true); burst(pr.x, pr.y, 4, { c: pr.fire ? P.amber : P.stone3, speed: 30, life: 0.3, add: pr.fire }); break; }
        for (const e of G.enemies) {
          if (e.dead || e.untargetable) continue;
          if (dist(pr.x, pr.y + 8, e.x, e.y - (e.hgt || 6) + 8) < e.r + 4 || dist(pr.x, pr.y + 8, e.x, e.y) < e.r + 2) {
            pr.life = 0; Audio.stoneHit();
            damageEnemy(e, pr.dmg, pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05, { knock: 60, burn: pr.fire, fire: pr.fire, ranged: true });
            break;
          }
        }
      }
      // decorative: a flaming stone lights its path
    } else if (pr.kind === 'flask') {
      flyArc(pr, dt, (o) => {
        o.dead = true; Audio.stoneHit(); Audio.land();
        burst(o.x, o.y, 10, { c: '#a8742a', speed: 40, life: 0.5 });
        const g = { x: o.x, y: o.y, r: 16, life: 40, burning: false, oil: true };
        G.fires.push(g);
        for (const f of G.room.furn) if (!f.charred && dist(o.x, o.y, clamp(o.x, f.x, f.x + f.w), clamp(o.y, f.y, f.y + f.d)) < 16) f.oiled = true;
        if (fireNear(o.x, o.y, 14)) igniteGround(g);
        learn('oil');
      });
      if (pr.dead) pr.life = 0; else pr.life = 1;
    } else if (pr.kind === 'wave') {
      pr.life -= dt;
      const nx = pr.x + pr.vx * dt, ny = pr.y + pr.vy * dt;
      if (solidAt(nx, ny)) { pr.life = 0; burst(pr.x, pr.y, 8, { c: P.amber, speed: 40, life: 0.4, add: true }); continue; }
      pr.x = nx; pr.y = ny;
      for (const e of G.enemies) {
        if (e.dead || pr.hit.has(e) || e.untargetable) continue;
        if (pr.foe === 'player') continue;
        if (dist(pr.x, pr.y, e.x, e.y) < e.r + 9) { pr.hit.add(e); damageEnemy(e, 2, pr.x - pr.vx * 0.1, pr.y - pr.vy * 0.1, { knock: 80, burn: true, fire: true }); }
      }
      if (pr.foe === 'player' && G.player && !hasEx('salamander') && dist(pr.x, pr.y, G.player.x, G.player.y) < 10) { hurtPlayer(0.5, pr.x - pr.vx * 0.1, pr.y - pr.vy * 0.1, 'A wave of fire.'); pr.life = 0; }
      for (const f of G.room.furn) if (!f.charred && !f.burning && !f.flat && pr.x > f.x - 4 && pr.x < f.x + f.w + 4 && pr.y > f.y - 4 && pr.y < f.y + f.d + 4) { f.heat += 4; f.heatT = G.t; }
      for (const g of G.fires) if (!g.burning && dist(pr.x, pr.y, g.x, g.y) < g.r) igniteGround(g);
      if (rnd() < 0.8) part('ember', pr.x + (rnd() - 0.5) * 10, pr.y + (rnd() - 0.5) * 6, { z: 2, vz: 25, vx: (rnd() - 0.5) * 10, life: 0.6, c: rnd() < 0.5 ? P.amber : P.orange2, add: true });
    }
  }
  G.projs = G.projs.filter(p => p.life > 0);
}

// ── noise: running, fighting and falling things draw attention ──────────────────
function noise(x, y, r) { for (const e of G.enemies) if (!e.dead && dist(x, y, e.x, e.y) < r) { e.alert = Math.max(e.alert || 0, 6); e.heard = { x, y }; } }

// ── damage and death of inhabitants ─────────────────────────────────────────────
function damageEnemy(e, dmg, sx, sy, o = {}) {
  if (e.dead) return;
  if (e.onDamage) { const r = e.onDamage(e, dmg, sx, sy, o); if (r === false) return; if (typeof r === 'number') dmg = r; }
  if (dmg <= 0) return;
  e.hp -= dmg; e.flash = 0.12; e.alert = 8;
  const a = Math.atan2(e.y - sy, e.x - sx), kb = (o.knock || 40) * (e.mass ? 1 / e.mass : 1);
  e.kx = Math.cos(a) * kb; e.ky = Math.sin(a) * kb;
  if (o.burn && e.flammable !== false) { e.burnT = 3; e.burning = true; }
  if (o.melee) { G.hitstop = Math.max(G.hitstop, o.heavy ? 0.09 : 0.05); shake(o.heavy ? 2.5 : 1.2); }
  Audio.hit(o.heavy ? 1 : 0);
  burst(e.x, e.y - (e.hgt || 6), 6 + dmg * 2, { c: e.blood || '#8a7a68', speed: 45, life: 0.45 });
  if (e.hp <= 0) killEnemy(e);
  else if (e.stagger && o.melee) { e.state = 'stun'; e.st = 0; }
}
function killEnemy(e) {
  e.dead = true; e.deathT = 0;
  if (e.onDeath) e.onDeath(e);
  Audio.die();
  burst(e.x, e.y - (e.hgt || 6), 18, { kind: 'dust', c: e.dustC || '#6a6058', speed: 30, up: 10, life: 1.2 });
  G.run.stats.kills++;
  knowBeast(e.kind, 2);
}

// ── particles ───────────────────────────────────────────────────────────────────
function updateParts(dt) {
  for (const p of G.parts) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.kind === 'spark' || p.kind === 'dust') { p.vz -= 120 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } }
    if (p.kind === 'ember') { p.vx += Math.sin(G.t * 3 + p.x) * dt * 6; p.vz *= Math.pow(0.6, dt); }
    if (p.kind === 'smoke') { p.vx *= Math.pow(0.5, dt); p.s += dt * 1.5; }
  }
  G.parts = G.parts.filter(p => p.life > 0);
  for (const f of G.floats) { f.life -= dt; f.y -= dt * 10; }
  G.floats = G.floats.filter(f => f.life > 0);
}
