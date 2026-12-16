const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const S=(process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {move:1,throw0:1,fire0:1,enemy0:1,camp:1,choice:1,throw:1,puzzle1:1,curio:1,bell:1,trap:1,oil:1,insc:1,entrance:1}; save(); });
  await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display='none'; });
  const wait = ms => p.waitForTimeout(ms);
  const find = (src) => p.evaluate((src) => { const fn = eval(src);
    for (let i = 0; i < 600; i++) { const spec = { type: i % 2 ? 'resource' : 'risk', arch: Object.keys(ARCH)[i % 8], name: 'Test', depth: 3, seed: 7000 + i, enemies: [] }; const R = Room(spec); if (fn(R)) { enterRoom(spec, null); G.enemies = []; return spec.seed; } } return null; }, src.toString());
  const look = (x, y) => p.evaluate(([x, y]) => { G.player.x = x; G.player.y = y; for (const tt of [[-40, 10], [40, 10], [0, 50]]) G.torches.push({ x: x + tt[0], y: y + tt[1], z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 3, owner: 'player' }); G.cam.x = x - VIEW.w / 2; G.cam.y = y - VIEW.h / 2; clampCam(true); }, [x, y]);
  // 1. burn the bookshelf
  console.log('shelf seed', await find(R => R.doors.some(d => d.hidden)));
  await p.evaluate(() => { const f = G.room.furn.find(f => f.hidesDoor); G.player.x = f.x + 14; G.player.y = f.y + 40; G.cam.x = G.player.x - VIEW.w / 2; G.cam.y = G.player.y - VIEW.h / 2; clampCam(true); });
  await wait(400); await p.screenshot({ path: S + '81-shelf-before.png' });
  console.log('interact before:', await p.evaluate(() => G.interact && G.interact.label));
  await p.evaluate(() => { const f = G.room.furn.find(f => f.hidesDoor); igniteFurn(f); });
  await wait(1500); await p.screenshot({ path: S + '81-shelf-burning.png' });
  await p.evaluate(() => { const f = G.room.furn.find(f => f.hidesDoor); f.fuel = 0.05; });
  await wait(1500);
  console.log('after burn:', await p.evaluate(() => { const d = G.room.doors.find(d => d.green); const f = G.room.furn.find(f => f.hidesDoor); return JSON.stringify({ hidden: d.hidden, charred: f.charred, solid: f.solid, interact: G.interact && G.interact.label }); }));
  await p.evaluate(() => { const d = G.room.doors.find(d => d.green); G.player.x = d.tx * TILE + 8; G.player.y = 2 * TILE + 12; });
  await wait(300); await p.screenshot({ path: S + '82-shelf-after.png' });
  console.log('at door:', await p.evaluate(() => G.interact && G.interact.label));
  // open the green door: vault cards
  await p.evaluate(() => { G.interact.fn(); }); await wait(1600);
  console.log('cards:', await p.evaluate(() => [...document.querySelectorAll('.card .c-type')].map(e => e.textContent).join(',')), await p.evaluate(() => document.querySelector('.choices').className));
  await p.screenshot({ path: S + '83-vault-cards.png' });
  await p.click('.card'); await wait(2200);
  console.log('room:', await p.evaluate(() => G.room.type + ' chests ' + G.room.furn.filter(f => f.type === 'lootchest').map(f => f.tier).join(',')));
  await p.evaluate(() => { G.enemies = []; const c = G.room.furn.filter(f => f.type === 'lootchest'); const mx = c.reduce((a, f) => a + f.x, 0) / c.length, my = c.reduce((a, f) => a + f.y, 0) / c.length; G.player.x = mx; G.player.y = my + 20; for (const tt of [[-50, 0], [50, 0], [0, -40], [0, 40]]) G.torches.push({ x: mx + tt[0], y: my + tt[1], z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 3, owner: 'player' }); G.cam.x = mx - VIEW.w / 2; G.cam.y = my - VIEW.h / 2; clampCam(true); });
  await wait(500); await p.screenshot({ path: S + '84-vault.png' });
  console.log('open:', await p.evaluate(() => { const c = G.room.furn.filter(f => f.type === 'lootchest'); const n0 = G.room.pickups.length; for (const f of c) openChest(f); return G.room.pickups.slice(n0).map(k => k.id + 'x' + k.qty).join(','); }));
  await wait(500); await p.screenshot({ path: S + '85-vault-open.png' });
  // 2. locked green door, without and with a key
  console.log('glock seed', await find(R => R.doors.some(d => d.green && d.locked)));
  console.log('nokey:', await p.evaluate(() => { const d = G.room.doors.find(d => d.green); G.run.keys = 0; useDoor(d); return d.locked + ' ' + G.mode; }));
  console.log('key:', await p.evaluate(async () => { const d = G.room.doors.find(d => d.green); G.run.keys = 1; useDoor(d); const l = d.locked; await new Promise(r => setTimeout(r, 1500)); return l + ' keys ' + G.run.keys + ' mode ' + G.mode; }));
  await p.evaluate(() => { while (UI.open()) UI.closeTop(); G.mode = 'run'; });
  // 3. crates: the sabre, the knife, and a burning stone
  console.log('crate seed', await find(R => R.furn.filter(f => f.type === 'crate').length >= 2));
  console.log('melee:', await p.evaluate(async () => {
    const out = [];
    for (const wk of ['sabre', 'knife', 'knife']) {
      const f = G.room.furn.find(f => f.type === 'crate' && !f.broken); if (!f) break;
      G.run.weapon = wk; G.player.action = null; G.player.x = f.x + f.w / 2; G.player.y = f.y + f.d + 9;
      startMelee(G.player, -Math.PI / 2); await new Promise(r => setTimeout(r, 700));
      out.push(wk + ':hp=' + f.hp + ',broken=' + !!f.broken);
    }
    return out.join(' ');
  }));
  await p.evaluate(() => { const f = G.room.furn.find(f => f.type === 'crate' && f.broken); G.cam.x = f.x - VIEW.w / 2; G.cam.y = f.y - VIEW.h / 2; clampCam(true); });
  await wait(300); await p.screenshot({ path: S + '86-crate-broken.png' });
  console.log('stone:', await p.evaluate(async () => {
    G.room.furn.push(makeFurn('crate', G.player.x + 40, G.player.y - 6)); const f = G.room.furn[G.room.furn.length - 1];
    G.projs.push({ kind: 'stone', x: G.player.x, y: G.player.y - 9 + 6 - 8 + 8, vx: 200, vy: 0, life: 1.2, dmg: 2, fire: true, trail: [] });
    G.projs[G.projs.length - 1].y = f.y + f.d / 2 - 8;
    await new Promise(r => setTimeout(r, 600)); const plain = makeFurn('crate', G.player.x - 60, G.player.y - 6); G.room.furn.push(plain);
    G.projs.push({ kind: 'stone', x: G.player.x, y: plain.y + plain.d / 2 - 8, vx: -200, vy: 0, life: 1.2, dmg: 1, fire: false, trail: [] });
    await new Promise(r => setTimeout(r, 600));
    return 'fire->' + !!f.broken + ' plain->' + !!plain.broken;
  }));
  // 4. key under a rug
  console.log('rug seed', await find(R => R.pickups.some(k => k.under)));
  await p.evaluate(() => { const k = G.room.pickups.find(k => k.under); G.player.x = k.x + 20; G.player.y = k.y + 24; for (const tt of [[-40, 10], [40, -10]]) G.torches.push({ x: k.x + tt[0], y: k.y + tt[1], z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 3, owner: 'player' }); G.cam.x = k.x - VIEW.w / 2; G.cam.y = k.y - VIEW.h / 2; clampCam(true); });
  await wait(600); await p.screenshot({ path: S + '87-rug.png' });
  console.log('rug before:', await p.evaluate(() => G.room.pickups.find(k => k.under).revealed));
  await p.evaluate(() => { const k = G.room.pickups.find(k => k.under); const r = G.room.furn.find(f => f.id === k.under); igniteFurn(r); r.fuel = 0.05; });
  await wait(1500);
  console.log('rug after:', await p.evaluate(() => { const k = G.room.pickups.find(k => k.under); return k.revealed + ' ' + (G.interact && G.interact.label); }));
  await p.screenshot({ path: S + '88-rug-burned.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
