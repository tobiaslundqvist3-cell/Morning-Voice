// Three fixes: TAKE wins over LIGHT; a locked door unlocks, deals its cards, and a pick enters at once;
// and fewer random finds (set BASE=http://localhost:8766 to compare against an older build).
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
const HINTS = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, under: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1, locked: 1 };
async function open(b, url) {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  p.errs = []; p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
  await p.goto(url + '/index.html');
  await p.evaluate((H) => { localStorage.clear(); S.runs = 3; S.hints = H; save(); }, HINTS);
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); document.getElementById('banner').style.display = 'none'; });
  return p;
}
const countFinds = (p) => p.evaluate(() => {
  const archs = Object.keys(ARCH); let pickups = 0, chests = 0, crates = 0;
  for (let i = 0; i < 800; i++) {
    const R = Room({ type: i % 2 ? 'resource' : 'risk', arch: archs[i % archs.length], name: 'T', depth: 1 + (i % 9), seed: 20000 + i, enemies: [] });
    pickups += R.pickups.filter(k => k.id !== 'key').length; chests += R.furn.filter(f => f.type === 'lootchest').length;
  }
  return { pickupsPerRoom: +(pickups / 800).toFixed(2), chestsPerRoom: +(chests / 800).toFixed(3) };
});
(async () => {
  const b = await chromium.launch();
  const p = await open(b, 'http://localhost:8765');
  // 1. a torch bundle lying on a table: TAKE first, LIGHT once it is taken
  const pri = await p.evaluate(() => {
    enterRoom({ type: 'resource', arch: 'parlor', name: 'T', depth: 2, seed: 4242, enemies: [] }, null);
    const R = G.room; G.enemies = []; R.furn = R.furn.filter(f => f.decor); R.pickups = [];
    const t = makeFurn('table', 6 * TILE, 7 * TILE); R.furn.push(t);
    R.pickups.push({ id: 'torch', qty: 3, x: t.x + 6, y: t.y + 8, z: t.h, hidden: false, revealed: true, taken: false, bob: 0 });
    G.player.held = 1; G.player.x = t.x + 6; G.player.y = t.y + t.d + 5;
    G.torches.push({ x: G.player.x + 10, y: G.player.y, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 1, owner: 'enemy' }); // light to see by
    return true;
  });
  await p.waitForTimeout(300);
  const first = await p.evaluate(() => G.interact && G.interact.label);
  await p.evaluate(() => doInteract()); await p.waitForTimeout(600);
  const second = await p.evaluate(() => G.interact && G.interact.label);
  console.log('priority: first', first, '| after taking', second);

  // 2. a locked door, a key in hand: UNLOCK, the cards, one press, and through
  const door = await p.evaluate(() => {
    for (let i = 0; i < 300; i++) {
      const spec = { type: 'resource', arch: 'parlor', name: 'Lock', depth: 3, seed: 30000 + i, enemies: [] };
      const R = Room(spec); const d = R.doors.find(x => x.locked && x.side === 'N'); if (!d) continue;
      G.run.depth = 2; enterRoom(spec, null); G.enemies = [];
      const dd = G.room.doors.find(x => x.locked && x.side === 'N');
      G.run.keys = 1; G.player.x = dd.tx * TILE + 8; G.player.y = 2 * TILE + 10; G.player.action = null;
      return { seed: spec.seed, name: G.room.name };
    }
  });
  await p.waitForTimeout(300);
  const lbl = await p.evaluate(() => G.interact && G.interact.label);
  await p.evaluate(() => doInteract());
  await p.waitForTimeout(1600);
  const cards = await p.evaluate(() => document.querySelectorAll('.card').length);
  const t0 = Date.now();
  await p.evaluate(() => document.querySelector('.card').click());
  let entered = false;
  for (let i = 0; i < 30 && !entered; i++) { await p.waitForTimeout(100); entered = await p.evaluate((n) => G.room.name !== n, door.name); }
  console.log('locked door:', lbl, '| cards', cards, '| entered', entered, 'after', Date.now() - t0, 'ms | keys left', await p.evaluate(() => G.run.keys));

  // 3. fewer finds
  const now = await countFinds(p);
  console.log('finds now', JSON.stringify(now));
  if (process.env.BASE) { const q = await open(b, process.env.BASE); const before = await countFinds(q); console.log('finds before', JSON.stringify(before), '| ratio', (now.pickupsPerRoom / before.pickupsPerRoom).toFixed(2), (now.chestsPerRoom / before.chestsPerRoom).toFixed(2)); }
  console.log(p.errs.length ? p.errs.join('\n') : 'no errors');
  await b.close();
})();
