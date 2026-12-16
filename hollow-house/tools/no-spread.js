// Fire must not jump between furniture: light one piece and let it burn out beside touching neighbours.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8765/index.html');
  const res = await p.evaluate(() => {
    document.querySelector('.title-screen').remove(); startRun();
    enterRoom({ type: 'resource', arch: 'parlor', name: 'T', depth: 2, seed: 4242, enemies: [] }, null);
    const R = G.room; G.enemies = [];
    R.furn = R.furn.filter(f => f.decor);
    const x0 = 4 * TILE, y0 = 6 * TILE;
    const lit = makeFurn('sofa', x0, y0);
    const near = [makeFurn('armchair', x0 + 31, y0), makeFurn('chair', x0 - 11, y0), makeFurn('rug', x0 - 8, y0 - 4), makeFurn('bookshelf', x0, 2 * TILE + 1), makeFurn('barrel', x0 + 6, y0 + 13)];
    R.furn.push(lit, ...near);
    igniteFurn(lit);
    const out = [];
    for (let i = 0; i < 60 * 40; i++) { updateFire(1 / 60); G.t += 1 / 60; }
    return { litCharred: lit.charred, neighbours: near.map(f => f.type + ':' + (f.burning || f.charred ? 'CAUGHT' : 'ok') + ' heat=' + f.heat.toFixed(2)) };
  });
  console.log(JSON.stringify(res));
  const bad = !res.litCharred || res.neighbours.some(s => s.includes('CAUGHT'));
  console.log(bad ? 'FAIL' : 'pass', errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
