// The merchant: how often his card turns up, his room, the trade panel, paying (no change given), and
// what each ware does. Screenshots of his room, the panel, and a card row with his card in it.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
const HINTS = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, under: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1, merchant: 1, fire: 1 };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate((H) => { localStorage.clear(); S.runs = 3; S.hints = H; S.shards = ['shard1']; save(); }, HINTS);
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display = 'none'; });
  const st = await p.evaluate(() => {
    // 300 simulated 20-room runs: walk through random cards, count merchant cards seen and merchants entered
    let seen = 0, entered = 0, firstAt = [], gaps = 0;
    for (let run = 0; run < 300; run++) {
      G.run.sinceMerchant = 2; let first = null, last = -99;
      for (let d = 0; d < 20; d++) {
        G.run.depth = d; const ch = makeChoices(false);
        if (ch.some(c => c.type === 'merchant')) { seen++; if (first == null) first = d + 1; if (d - last < 4) gaps++; last = d; }
        const c = ch[(Math.random() * ch.length) | 0];
        if (c.type === 'merchant') entered++;
        G.run.sinceMerchant = c.type === 'merchant' ? 0 : G.run.sinceMerchant + 1; // as enterRoom does
      }
      if (first != null) firstAt.push(first);
    }
    // 300 merchant rooms
    const rooms = { n: 0, stall: 0, exitsMin: 9, frontReachable: 0, waresDistinct: 0 };
    for (let i = 0; i < 300; i++) {
      G.run.depth = 3 + (i % 8);
      const spec = { type: 'merchant', arch: 'parlor', name: 'M', depth: G.run.depth + 1, seed: 50000 + i, wares: merchantWares(RNG(i + 1)) };
      const R = Room(spec); rooms.n++;
      if (R.merchant && R.furn.includes(R.merchant.stall)) rooms.stall++;
      rooms.exitsMin = Math.min(rooms.exitsMin, R.doors.filter(d => d.kind === 'exit').length);
      if (new Set(R.merchant.wares.map(w => w.id)).size === 3) rooms.waresDistinct++;
      // can Elias reach the front of the cart from the entrance?
      const W = R.w, H = R.h, block = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) block[y * W + x] = R.at(x, y);
      for (const f of R.furn) if (f.solid) for (let ty = Math.floor(f.y / 16); ty <= Math.floor((f.y + f.d - 1) / 16); ty++) for (let tx = Math.floor(f.x / 16); tx <= Math.floor((f.x + f.w - 1) / 16); tx++) {
        const ox = Math.min(f.x + f.w, (tx + 1) * 16) - Math.max(f.x, tx * 16), oy = Math.min(f.y + f.d, (ty + 1) * 16) - Math.max(f.y, ty * 16); if (ox > 9 && oy > 9) block[ty * W + tx] = 2; }
      const seen2 = new Uint8Array(W * H), q = [R.entrance.tx, H - 2]; seen2[(H - 2) * W + R.entrance.tx] = 1;
      while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen2[ny * W + nx] || block[ny * W + nx]) continue; seen2[ny * W + nx] = 1; q.push(nx, ny); } }
      const fx = Math.floor(R.merchant.x / 16), fy = Math.floor((R.merchant.stall.y + R.merchant.stall.d + 6) / 16);
      if (seen2[fy * W + fx]) rooms.frontReachable++;
    }
    return { runs: 300, merchantCardsPerRun: +(seen / 300).toFixed(2), merchantsEnteredPerRun: +(entered / 300).toFixed(2), runsWithOne: firstAt.length, avgFirstRoom: +(firstAt.reduce((a, b) => a + b, 0) / firstAt.length).toFixed(1), closerThan4: gaps, rooms };
  });
  console.log(JSON.stringify(st));

  // enter a merchant room offering a chosen three wares
  const enter = (ids) => p.evaluate((ids) => {
    G.run.depth = 4; G.run.ex = [];
    const spec = { type: 'merchant', arch: 'parlor', name: 'The Pedlar\'s Cart', depth: 5, seed: 4321, wares: ids.map(id => ({ id, price: Object.assign({}, MERCHANT_WARES[id]) })) };
    enterRoom(spec, null); G.enemies = []; G.fade = 0;
    const m = G.room.merchant; G.player.x = m.x; G.player.y = m.stall.y + m.stall.d + 8; G.player.dir = 'u'; G.player.aim = -Math.PI / 2;
  }, ids);
  await enter(['phoenix', 'skeleton', 'hearthstone']);
  await p.waitForTimeout(500); await p.evaluate(() => { G.fade = 0; });
  await p.screenshot({ path: S + 'a0-merchant-room.png' });
  console.log('interact:', await p.evaluate(() => G.interact && G.interact.label));
  // too poor: nothing can be bought
  await p.evaluate(() => { G.run.torches = 5; G.run.keys = 0; G.run.bag = []; doInteract(); });
  await p.waitForTimeout(400);
  console.log('poor: buttons enabled', await p.evaluate(() => [...document.querySelectorAll('.ware button.brass')].filter(x => !x.disabled).length), '| mode', await p.evaluate(() => G.mode));
  await p.evaluate(() => UI.closeTop());
  // rich: curios worth 20+35+60+90; the wick's 60 should take the wren and the stone's 90 the astrolabe
  await p.evaluate(() => { G.run.torches = 60; G.run.keys = 3; G.run.bag = [{ id: 'locket', qty: 1 }, { id: 'eye', qty: 1 }, { id: 'wren', qty: 1 }, { id: 'astrolabe', qty: 1 }]; doInteract(); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: S + 'a1-merchant-panel.png' });
  const before = await p.evaluate(() => ({ t: G.run.torches, k: G.run.keys, hp: G.run.maxHp }));
  for (let i = 0; i < 3; i++) { await p.evaluate((i) => document.querySelectorAll('.ware button.brass')[i].click(), i); await p.waitForTimeout(150); }
  const after = await p.evaluate(() => ({ t: G.run.torches, k: G.run.keys, maxHp: G.run.maxHp, hp: G.player.hp, ex: G.run.ex.slice(), bag: G.run.bag.map(b => b.id + 'x' + b.qty), sold: [...document.querySelectorAll('.ware.sold')].length }));
  console.log('bought three: before', JSON.stringify(before), 'after', JSON.stringify(after));
  await p.screenshot({ path: S + 'a2-merchant-sold.png' });
  await p.evaluate(() => UI.closeTop());
  // phoenix: the held torch does not burn down
  const h0 = await p.evaluate(() => G.player.held); await p.waitForTimeout(2000); const h1 = await p.evaluate(() => G.player.held);
  console.log('phoenix held', h0.toFixed(3), '->', h1.toFixed(3));
  // skeleton key: a locked door with no brass keys
  const sk = await p.evaluate(() => {
    for (let i = 0; i < 300; i++) {
      const spec = { type: 'resource', arch: 'parlor', name: 'Lock', depth: 6, seed: 31000 + i, enemies: [] };
      const R = Room(spec); if (!R.doors.some(x => x.locked && x.side === 'N')) continue;
      G.run.depth = 5; enterRoom(spec, null); G.enemies = []; G.run.keys = 0;
      const d = G.room.doors.find(x => x.locked && x.side === 'N'); G.player.x = d.tx * TILE + 8; G.player.y = 2 * TILE + 10; window._d = d; return true;
    }
  });
  await p.waitForTimeout(300);
  const lbl = await p.evaluate(() => G.interact && G.interact.label);
  await p.evaluate(() => doInteract()); await p.waitForTimeout(300);
  console.log('skeleton key: label', lbl, '| unlocked', await p.evaluate(() => !window._d.locked), '| brass keys', await p.evaluate(() => G.run.keys));
  await p.waitForTimeout(1500); await p.evaluate(() => { UI.closeTop(); G.mode = 'run'; });
  // salamander, lantern, whistle
  await enter(['salamander', 'lantern', 'whistle']);
  await p.waitForTimeout(300);
  await p.evaluate(() => { G.run.torches = 80; G.run.keys = 3; G.run.oil = 2; G.run.bag = [{ id: 'astrolabe', qty: 1 }, { id: 'wren', qty: 1 }]; doInteract(); });
  await p.waitForTimeout(300);
  const r0 = await p.evaluate(() => G.lights.find(l => l === G.lightCache.get('player')).r);
  for (let i = 0; i < 3; i++) { await p.evaluate((i) => document.querySelectorAll('.ware button.brass')[i].click(), i); await p.waitForTimeout(150); }
  console.log('second cart bought', JSON.stringify(await p.evaluate(() => ({ ex: G.run.ex.slice(), t: G.run.torches, k: G.run.keys, oil: G.run.oil, bag: G.run.bag.map(b => b.id) }))));
  await p.evaluate(() => UI.closeTop());
  await p.waitForTimeout(300);
  const r1 = await p.evaluate(() => G.lightCache.get('player').r);
  console.log('lantern radius', Math.round(r0), '->', Math.round(r1));
  const sal = await p.evaluate(() => { const pl = G.player; const hp = pl.hp; pl.inv = 0; G.fires.push({ x: pl.x, y: pl.y, r: 14, life: 3, burning: true, oil: true }); window._hp = hp; return hp; });
  await p.waitForTimeout(1500);
  console.log('salamander in fire: hp', sal, '->', await p.evaluate(() => G.player.hp));
  await p.evaluate(() => { G.fires = []; G.player.x -= 40; });
  const wh = await p.evaluate(() => { const ok = blowWhistle(); return { ok, bell: G.room.bell && G.room.bell.state, left: hasEx('whistle') }; });
  console.log('whistle', JSON.stringify(wh));
  // the card row with the merchant in it
  await p.evaluate(() => { G.room.bell = null; G.run.sinceMerchant = 9; G.run.depth = 5; for (let i = 0; i < 500; i++) { const ch = makeChoices(false); if (ch.some(c => c.type === 'merchant')) { G.mode = 'choose'; UI.showChoices(ch, () => {}, () => {}); return; } } });
  await p.waitForTimeout(2400);
  await p.screenshot({ path: S + 'a3-merchant-card.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
