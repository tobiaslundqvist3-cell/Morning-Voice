// The Moth Lord: his chapel (exits and pillars reachable), how he is dealt, and each of his mechanics driven live:
// out of reach when high, drawn down to a lit pillar (vulnerable, then snuffs it), swarms (which burn in the flames),
// gusts (push you, blow out a floor torch), unfurling at half health, fleeing when his wings burn, and his drops.
// Screenshots: the chapel lit, him at a pillar, phase 2 in the dark, a gust, the door card, and a close-up plate.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = new Proxy({}, { get: () => 1 }); S.bossDown = 1; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display = 'none'; });
  const res = {};
  // ── layout and dealing
  res.layout = await p.evaluate(() => {
    const o = { n: 0, allReach: 0, pillars: 0, lord: 0 };
    for (let i = 0; i < 60; i++) {
      const R = Room({ type: 'boss', boss: 'moth', arch: 'gallery', name: 'The Drowned Chapel', depth: 9, seed: 500 + i * 17, bell: true });
      o.n++;
      if (R.furn.filter(f => f.type === 'firepillar').length === 8) o.pillars++;
      if (R.spawns.some(s => s.kind === 'mothlord')) o.lord++;
      const W = R.w, H = R.h, block = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) block[y * W + x] = R.at(x, y);
      for (const f of R.furn) if (f.solid) for (let ty = Math.floor(f.y / 16); ty <= Math.floor((f.y + f.d - 1) / 16); ty++) for (let tx = Math.floor(f.x / 16); tx <= Math.floor((f.x + f.w - 1) / 16); tx++) {
        const ox = Math.min(f.x + f.w, (tx + 1) * 16) - Math.max(f.x, tx * 16), oy = Math.min(f.y + f.d, (ty + 1) * 16) - Math.max(f.y, ty * 16); if (ox > 9 && oy > 9) block[ty * W + tx] = 2; }
      const seen = new Uint8Array(W * H), q = [R.entrance.tx, H - 2]; seen[(H - 2) * W + R.entrance.tx] = 1;
      while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || block[ny * W + nx]) continue; seen[ny * W + nx] = 1; q.push(nx, ny); } }
      const near = (px, py) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const tx = Math.floor(px / 16) + dx, ty = Math.floor(py / 16) + dy; if (seen[ty * W + tx] && Math.hypot(tx * 16 + 8 - px, ty * 16 + 8 - py) < 24) return true; } return false; };
      const ok = R.doors.filter(d => d.kind === 'exit').every(d => seen[2 * W + d.tx]) && R.furn.filter(f => f.lightable).every(f => near(f.x + f.w / 2, f.y + f.d + 4)) && (!R.bell || near(R.bell.x + 12, R.bell.y + R.bell.d + 4));
      if (ok) o.allReach++;
    }
    G.run.depth = 8; const ch = makeChoices(false); o.dealtAt9 = ch.map(c => c.type + ':' + (c.boss || '')).join(',');
    S.mothDown = 1; const ch2 = makeChoices(false); o.afterBeaten = ch2.map(c => c.type).join(','); S.mothDown = 0;
    S.bossDown = 0; const ch3 = makeChoices(false); o.beforeCurator = ch3.map(c => c.type).join(','); S.bossDown = 1;
    return o;
  });
  const enter = async (seed = 4242) => {
    await p.evaluate((seed) => {
      G.run.depth = 8; G.run.hp = 99;
      enterRoom({ type: 'boss', boss: 'moth', arch: 'gallery', name: 'The Drowned Chapel', depth: 9, seed, bell: true }, null);
      G.fade = 0; G.player.hp = 99; G.mode = 'run';
    }, seed);
    await p.waitForTimeout(300);
  };
  const lord = () => p.evaluate(() => { const e = G.enemies.find(e => e.kind === 'mothlord'); return e && { state: e.state, z: Math.round(e.z), hp: e.hp, phase: e.phase, burning: !!e.burning, x: Math.round(e.x), y: Math.round(e.y) }; });

  // ── out of reach when high
  await enter();
  await p.waitForTimeout(1500);
  res.high = await p.evaluate(() => { const e = G.enemies.find(e => e.kind === 'mothlord'); const hp = e.hp; damageEnemy(e, 2, e.x, e.y + 10, { melee: true }); const a = e.hp; damageEnemy(e, 1, e.x, e.y + 10, { ranged: true }); return { z: Math.round(e.z), meleeTook: hp - a, stoneTook: a - e.hp }; });

  // ── drawn to a lit pillar: comes down, takes double, then beats it out
  res.lure = await p.evaluate(async () => {
    const e = G.enemies.find(e => e.kind === 'mothlord'); e.burning = false; e.cdLure = 0; e.cd = 0; e.state = 'move';
    const f = G.room.furn.filter(f => f.type === 'firepillar')[2]; f.lit = true;
    const out = { states: [] }; const t0 = performance.now();
    while (performance.now() - t0 < 9000) {
      await new Promise(r => setTimeout(r, 100));
      if (out.states[out.states.length - 1] !== e.state) out.states.push(e.state);
      if (e.state === 'entranced' && out.entrZ == null) { out.entrZ = Math.round(e.z); await new Promise(r => setTimeout(r, 400)); const hp = e.hp; e.burning = false; damageEnemy(e, 2, e.x, e.y + 10, { melee: true }); out.entrTook = hp - e.hp; e.burning = false; }
      if (out.entrZ != null && !f.lit) { out.snuffed = true; break; }
    }
    return out;
  });

  // ── swarm, and the swarm burning in a lit pillar
  res.swarm = await p.evaluate(async () => {
    const e = G.enemies.find(e => e.kind === 'mothlord'); e.state = 'summon'; e.st = 0; e.sumDone = false; e.burning = false;
    await new Promise(r => setTimeout(r, 1500));
    const n0 = G.enemies.filter(m => m.kind === 'mothling' && !m.dead).length;
    G.player.held = 0;
    for (const f of G.room.furn) if (f.type === 'firepillar') f.lit = true;
    e.cdLure = 99;
    await new Promise(r => setTimeout(r, 6000));
    const n1 = G.enemies.filter(m => m.kind === 'mothling' && !m.dead).length;
    G.player.held = 1;
    return { spawned: n0, aliveAfter6sWithPillarsLit: n1 };
  });

  // ── gust: pushes the player and blows out a torch on the floor
  res.gust = await p.evaluate(async () => {
    const e = G.enemies.find(e => e.kind === 'mothlord'), pl = G.player;
    for (const f of G.room.furn) if (f.lightable) f.lit = false;
    pl.x = e.x; pl.y = e.y + 90; pl.inv = 0;
    G.torches.push({ x: e.x, y: e.y + 60, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 1, owner: 'player' });
    const torch = G.torches[G.torches.length - 1];
    e.state = 'gustwind'; e.st = 0; e.burning = false; e.cd = 9;
    let maxK = 0; const t0 = performance.now();
    while (performance.now() - t0 < 2500) { await new Promise(r => setTimeout(r, 50)); maxK = Math.max(maxK, Math.hypot(pl.kx, pl.ky)); }
    return { maxPush: Math.round(maxK), torchBlownOut: torch.state === 'out' || torch.life <= 0 };
  });
  await p.waitForTimeout(500);

  // ── fire on his wings drives him off
  res.burn = await p.evaluate(async () => {
    const e = G.enemies.find(e => e.kind === 'mothlord'); e.state = 'move'; e.cd = 0;
    damageEnemy(e, 1, e.x, e.y + 10, { fire: true, burn: true });
    await new Promise(r => setTimeout(r, 400));
    return { burning: !!e.burning, state: e.state };
  });
  await p.waitForTimeout(3500);

  // ── half health: he unfurls and every flame goes out
  res.phase2 = await p.evaluate(async () => {
    const e = G.enemies.find(e => e.kind === 'mothlord'); e.burning = false;
    for (const f of G.room.furn) if (f.lightable) f.lit = true;
    e.hp = Math.floor(e.maxHp * 0.5);
    await new Promise(r => setTimeout(r, 300));
    return { phase: e.phase, state: e.state, litLeft: G.room.furn.filter(f => f.lightable && f.lit).length };
  });
  await p.waitForTimeout(2500);

  // ── a long fight against a passive player, for errors
  await p.evaluate(() => { G.player.hp = 99; for (let i = 0; i < 3; i++) G.room.furn.filter(f => f.type === 'firepillar')[i * 2].lit = true; });
  const seenStates = new Set();
  for (let i = 0; i < 40; i++) { const l = await lord(); if (l) seenStates.add(l.state); await p.evaluate(() => { G.player.hp = 99; if (Math.random() < 0.15) { const f = G.room.furn.filter(f => f.type === 'firepillar')[(Math.random() * 8) | 0]; f.lit = true; } }); await p.waitForTimeout(500); }
  res.soakStates = [...seenStates].sort().join(',');

  // ── death and drops
  res.death = await p.evaluate(async () => {
    const e = G.enemies.find(e => e.kind === 'mothlord'); e.state = 'recover'; e.z = 6;
    damageEnemy(e, 999, e.x, e.y + 10, { ranged: true });
    await new Promise(r => setTimeout(r, 2600));
    return { dead: e.dead, drops: G.room.pickups.filter(pk => !pk.taken).map(pk => pk.id).join(','), mothDown: S.mothDown, bell: G.room.bell && G.room.bell.state };
  });
  console.log(JSON.stringify(res, null, 1));

  // ── screenshots
  const shot = async (name, setup) => {
    await enter(4242);
    await p.evaluate(setup);
    await p.waitForTimeout(900); await p.evaluate(() => { G.fade = 0; document.querySelectorAll('.hint, #hint, .toast, #toast').forEach(el => el.style.display = 'none'); });
    await p.screenshot({ path: S + name });
  };
  await shot('ml-chapel-lit.png', () => { for (const f of G.room.furn) if (f.lightable) f.lit = true; const e = G.enemies[0]; e.intro = true; G.boss = e; e.x = 200; e.y = 206; e.z = 22; AI.mothlord = (e, dt) => { e.flap += dt * 2; }; G.player.x = 136; G.player.y = 200; });
  await shot('ml-entranced.png', () => { const f = G.room.furn.filter(f => f.type === 'firepillar')[5]; f.lit = true; const e = G.enemies[0]; e.intro = true; G.boss = e; e.state = 'entranced'; e.st = 0; e.lureF = f; e.z = 7; e.x = f.x + 9; e.y = f.y + f.d + 8; AI.mothlord = (e, dt) => { e.flap += dt * 4; }; G.player.x = f.x + 40; G.player.y = f.y + 40; });
  await shot('ml-phase2-dark.png', () => { const e = G.enemies[0]; e.intro = true; G.boss = e; e.phase = 2; e.hp = 20; e.state = 'move'; e.x = 206; e.y = 196; e.z = 18; AI.mothlord = (e, dt) => { e.flap += dt * 2; }; G.player.x = 140; G.player.y = 196; for (let i = 0; i < 4; i++) spawnEnemy('mothling', 140 + i * 22, 200 - (i % 2) * 14, { life: 99 }); });
  await p.evaluate(() => { AI.mothlord = bossMothLord; });
  await shot('ml-gust.png', () => { G.room.furn.filter(f => f.type === 'firepillar')[6].lit = true; const e = G.enemies[0]; e.intro = true; G.boss = e; e.x = 262; e.y = 200; e.z = 20; G.player.x = 110; G.player.y = 196; e.state = 'gustwind'; e.st = 0.6; e.cd = 99; });
  // the door card
  await p.evaluate(() => { G.run.depth = 8; S.mothDown = 0; const ch = makeChoices(false); G.mode = 'choose'; UI.showChoices(ch, () => {}, () => {}); });
  await p.waitForTimeout(2400);
  await p.evaluate(() => document.querySelectorAll('.hint, #hint, .toast, #toast').forEach(el => el.style.display = 'none'));
  await p.screenshot({ path: S + 'ml-card.png' });
  await p.evaluate(() => UI.closeTop());
  // a close-up plate: phase 1 flapping, entranced, unfurled, and the swarm
  const url = await p.evaluate(() => {
    const [c, x] = makeCanvas(400, 110); x.imageSmoothingEnabled = false; x.fillStyle = '#07090a'; x.fillRect(0, 0, 400, 110);
    const st = [{ phase: 1, flap: 0, state: 'move' }, { phase: 1, flap: 0.3, state: 'move' }, { phase: 2, flap: 0.55, state: 'move' }, { phase: 2, wingHold: 0, state: 'gustwind' }];
    st.forEach((o, i) => { const e = Object.assign({ z: 0, seed: 2, dead: false, x: -999, y: -999 }, o); drawMothLord(x, e, 50 + i * 100, 100, 1.2); drawMothLordGlow(x, e, 50 + i * 100, 100, 1.2); });
    const [c2, x2] = makeCanvas(1600, 440); x2.imageSmoothingEnabled = false; x2.drawImage(c, 0, 0, 1600, 440); return c2.toDataURL();
  });
  require('fs').writeFileSync(S + 'ml-plate.png', Buffer.from(url.split(',')[1], 'base64'));
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
