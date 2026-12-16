// Underground rooms: hatches and crawl-holes in the house, the three underground forms, bear traps
// (stepping in, torches thrown onto them, creatures), the hatch flow, and screenshots.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
const HINTS = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1, bear: 1, beartrap: 1, hatch: 1, hatchrug: 1, tunnel: 1, under: 1 };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate((H) => { localStorage.clear(); S.runs = 3; S.hints = H; save(); }, HINTS);
  await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display = 'none'; });
  const st = await p.evaluate(() => {
    const out = { house: { rooms: 0, hatch: 0, open: 0, rug: 0, tunnel: 0, blocked: 0, rugMissing: 0 } };
    const archs = Object.keys(ARCH);
    for (let i = 0; i < 600; i++) {
      const R = Room({ type: i % 2 ? 'resource' : 'risk', arch: archs[i % archs.length], name: 'T', depth: 2 + (i % 8), seed: 9000 + i });
      out.house.rooms++;
      const h = R.hatch; if (!h) continue;
      out.house.hatch++;
      if (h.kind === 'tunnel') out.house.tunnel++; else if (h.hidden) out.house.rug++; else out.house.open++;
      if (h.under && !R.furn.some(f => f.id === h.under)) out.house.rugMissing++;
      if (R.furn.some(f => f.solid && h.x > f.x - 4 && h.x < f.x + f.w + 4 && (h.kind === 'tunnel' ? h.y + 8 : h.y) > f.y - 4 && (h.kind === 'tunnel' ? h.y + 8 : h.y) < f.y + f.d + 4)) out.house.blocked++;
    }
    // every underground form: exits, traps, and is there a trap-free way from the entrance to every exit and the chest?
    for (const form of ['tunnel', 'traps', 'warren']) {
      const c = { rooms: 0, exits: {}, trapsMin: 99, trapsMax: 0, trapsAvg: 0, chest: 0, noSafePath: 0, dark: 0, enemiesAvg: 0 };
      for (let i = 0; i < 600; i++) {
        G.run.depth = 2 + (i % 8);
        const ch = makeUnderChoices().find(x => x.form === form);
        const spec = specFromChoice(ch), R = Room(spec);
        c.rooms++;
        const ex = R.doors.filter(d => d.kind === 'exit'); c.exits[ex.length] = (c.exits[ex.length] || 0) + 1;
        const n = R.traps.filter(t => t.kind === 'bear').length; c.trapsMin = Math.min(c.trapsMin, n); c.trapsMax = Math.max(c.trapsMax, n); c.trapsAvg += n / 600;
        c.enemiesAvg += (spec.enemies || []).length / 600;
        if (R.dark) c.dark++;
        const chest = R.furn.find(f => f.type === 'lootchest'); if (chest) c.chest++;
        // 4px grid flood fill avoiding walls, solid furniture and a 7px ring round each trap
        const G4 = 4, gw = Math.ceil(R.pw / G4), gh = Math.ceil(R.ph / G4), seen = new Uint8Array(gw * gh);
        const free = (x, y) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); if (R.at(tx, ty)) return false;
          if (R.furn.some(f => f.solid && x > f.x - 3 && x < f.x + f.w + 3 && y > f.y - 2 && y < f.y + f.d + 2)) return false;
          return !R.traps.some(t => t.kind === 'bear' && dist(x, y, t.x, t.y) < 7.5); };
        const q = [Math.floor(R.spawn.x / G4), Math.floor(R.spawn.y / G4)]; seen[q[1] * gw + q[0]] = 1;
        while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh || seen[ny * gw + nx]) continue; if (!free(nx * G4 + 2, ny * G4 + 2)) continue; seen[ny * gw + nx] = 1; q.push(nx, ny); } }
        const reach = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const gx = Math.floor(x / G4) + dx, gy = Math.floor(y / G4) + dy; if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && seen[gy * gw + gx]) return true; } return false; };
        const goals = ex.map(d => d.side === 'N' ? [d.tx * TILE + 8, 2 * TILE + 6] : d.side === 'W' ? [TILE + 6, d.ty * TILE + 8] : [(R.w - 1) * TILE - 6, d.ty * TILE + 8]);
        if (chest) goals.push([chest.x + 8, chest.y + chest.d + 4]);
        if (!goals.every(([x, y]) => reach(x, y))) c.noSafePath++;
      }
      c.trapsAvg = +c.trapsAvg.toFixed(1); c.enemiesAvg = +c.enemiesAvg.toFixed(2);
      out[form] = c;
    }
    return out;
  });
  console.log(JSON.stringify(st, null, 1));

  // ── mechanics
  const enterUnder = (form, seed) => p.evaluate(([form, seed]) => {
    G.run.depth = 4; G.run.torches = 20;
    const ch = makeUnderChoices().find(x => x.form === form); ch.seed = seed;
    const spec = specFromChoice(ch); spec.enemies = [];
    enterRoom(spec, null); G.enemies = []; G.fade = 0; G.player.held = 1;
    return { traps: G.room.traps.length, dark: !!G.room.dark };
  }, [form, seed]);
  await enterUnder('traps', 555);
  const step = await p.evaluate(() => {
    const tr = G.room.traps[0], p0 = G.player; const hp0 = p0.hp, torches0 = G.run.torches;
    p0.x = tr.x + 9; p0.y = tr.y; p0.inv = 0;
    window._probe = { hp0, torches0, tr };
    IN.keys['KeyA'] = IN.keys['a'] = IN.keys['ArrowLeft'] = true;
    return true;
  });
  await p.waitForTimeout(400);
  const stepRes = await p.evaluate(() => {
    IN.keys['KeyA'] = IN.keys['a'] = IN.keys['ArrowLeft'] = false;
    const { hp0, torches0, tr } = window._probe, p0 = G.player;
    return { sprung: tr.sprung, hp: hp0 + ' -> ' + p0.hp, held: p0.held.toFixed(2), torches: torches0 + ' -> ' + G.run.torches, caught: p0.action && p0.action.kind, at: [Math.round(p0.x - tr.x), Math.round(p0.y - tr.y)] };
  });
  console.log('step into trap', JSON.stringify(stepRes));
  await p.waitForTimeout(800);
  console.log('still held at 1.2s', await p.evaluate(() => !!(G.player.action && G.player.action.kind === 'hurt')));
  await p.waitForTimeout(700);
  console.log('free at 1.9s', await p.evaluate(() => !G.player.action));
  const throwRes = await p.evaluate(() => {
    const tr = G.room.traps.find(t => !t.sprung && dist(t.x, t.y, G.player.x, G.player.y) > 30 && dist(t.x, t.y, G.player.x, G.player.y) < 120);
    if (!tr) return 'no trap in range';
    G.player.aim = Math.atan2(tr.y - G.player.y, tr.x - G.player.x);
    const hx = G.player.x + Math.cos(G.player.aim) * 4, hy = G.player.y + Math.sin(G.player.aim) * 2;
    launchTorch(G.player, tr.x + (tr.x - hx) * 0, tr.y); window._t = { tr, o: G.torches[G.torches.length - 1] };
    return 'thrown';
  });
  await p.waitForTimeout(1500);
  console.log('torch onto trap', throwRes, JSON.stringify(await p.evaluate(() => { const { tr, o } = window._t; return { sprung: tr.sprung, caught: tr.caught, torch: o.state, landedOff: Math.round(dist(o.x, o.y, tr.x, tr.y)) }; })));
  const enemyRes = await p.evaluate(() => {
    const tr = G.room.traps.find(t => !t.sprung); const e = spawnEnemy('hollowling', tr.x + 3, tr.y);
    window._e = { tr, e, hp: e.hp }; return true;
  });
  await p.waitForTimeout(300);
  console.log('creature in trap', JSON.stringify(await p.evaluate(() => { const { tr, e, hp } = window._e; return { sprung: tr.sprung, caught: tr.caught, hp: hp + ' -> ' + e.hp, held: e.trapT > 0 }; })));

  // ── the hatch flow: a room with a trapdoor, descend, pick a card, arrive underground
  const flow = await p.evaluate(() => {
    for (let i = 0; i < 400; i++) {
      const spec = { type: 'resource', arch: 'parlor', name: 'Hatch Test', depth: 3, seed: 7000 + i, enemies: [], hatchChance: 1, hatchKind: 'open' };
      const R = Room(spec); if (!R.hatch) continue;
      G.run.depth = 2; enterRoom(spec, null); G.enemies = []; G.fade = 0;
      const h = G.room.hatch; G.player.x = h.x + 12; G.player.y = h.y + 4;
      return { seed: spec.seed, hatch: [h.x, h.y] };
    }
  });
  await p.waitForTimeout(300);
  console.log('hatch room', JSON.stringify(flow), 'interact:', await p.evaluate(() => G.interact && G.interact.label));
  await p.evaluate(() => { for (let i = 0; i < 4; i++) G.torches.push({ x: G.room.hatch.x - 30 + i * 20, y: G.room.hatch.y + 16, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: i, owner: 'player' }); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { G.fade = 0; });
  await p.evaluate(() => { G.player.x -= 40; });
  await p.waitForTimeout(200); await p.evaluate(() => { G.fade = 0; });
  await p.screenshot({ path: S + '95-hatch.png' });
  await p.evaluate(() => { G.player.x += 40; });
  await p.waitForTimeout(200);
  await p.evaluate(() => doInteract());
  await p.waitForTimeout(2600);
  await p.screenshot({ path: S + '96-under-cards.png' });
  await p.evaluate(() => document.querySelector('.card').click());
  await p.waitForTimeout(2600);
  console.log('arrived', JSON.stringify(await p.evaluate(() => ({ type: G.room.type, form: G.room.spec.form, name: G.room.name, mode: G.mode }))));

  // ── reveals: a hatch under a rug, a crawl-hole that light uncovers
  const rev = await p.evaluate(() => {
    const out = {};
    for (const kind of ['rug', 'tunnel']) for (let i = 0; i < 400; i++) {
      const spec = { type: 'risk', arch: 'parlor', name: 'Reveal', depth: 3, seed: 8100 + i, enemies: [], hatchChance: 1, hatchKind: kind };
      if (!Room(spec).hatch) continue;
      G.run.depth = 2; enterRoom(spec, null); G.enemies = []; G.torches = [];
      const h = G.room.hatch; G.player.held = 0; G.run.torches = 0;
      out[kind] = { before: h.hidden };
      window['_' + kind] = h;
      if (kind === 'rug') { const rug = G.room.furn.find(f => f.id === h.under); rug.charred = true; }
      else { G.player.held = 1; G.run.torches = 10; G.player.x = h.x; G.player.y = h.y + 14; }
      break;
    }
    return out;
  });
  await p.waitForTimeout(400);
  console.log('reveal', JSON.stringify(rev), 'tunnel after light:', await p.evaluate(() => !window._tunnel.hidden));
  await p.evaluate(() => { G.fade = 0; for (let i = 0; i < 3; i++) G.torches.push({ x: window._tunnel.x - 20 + i * 20, y: window._tunnel.y + 24, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: i, owner: 'player' }); });
  await p.evaluate(() => { G.player.x += 34; G.player.y += 16; });
  await p.waitForTimeout(400); await p.evaluate(() => { G.fade = 0; });
  await p.screenshot({ path: S + '97-tunnel.png' });

  // ── screenshots of the three forms
  for (const [form, seed] of [['traps', 555], ['tunnel', 321], ['warren', 777]]) {
    await enterUnder(form, seed);
    if (form === 'traps') {
      await p.waitForTimeout(500); await p.evaluate(() => { G.fade = 0; });
      await p.screenshot({ path: S + '98-traps-dark.png' }); // only the torch in hand
      await p.evaluate(() => { const R = G.room; for (let i = 0; i < 4; i++) G.torches.push({ x: (3 + i * (R.w - 6) / 3) * TILE, y: (R.h / 2) * TILE, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: i, owner: 'player' }); });
    } else await p.evaluate(() => { const R = G.room; for (let i = 0; i < 5; i++) G.torches.push({ x: (2 + i * (R.w - 4) / 4) * TILE, y: (R.h - 3) * TILE, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: i, owner: 'player' }); });
    await p.waitForTimeout(700); await p.evaluate(() => { G.fade = 0; });
    await p.screenshot({ path: S + `99-under-${form}.png` });
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
