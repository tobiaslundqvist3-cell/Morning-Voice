const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {}; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); });
  console.log(await p.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const out = [];
    G.enemies = []; G.room.furn = G.room.furn.filter(f => f.decor);
    const pl = G.player; pl.x = 128; pl.y = 140;
    const rug = makeFurn('rug', 104, 124); G.room.furn.push(rug);
    for (const ang of [0, 1.57, 3.14, -1.57]) { pl.action = null; startMelee(pl, ang, 'torch'); await w(450); }
    out.push('after 4 torch swings rug burning=' + rug.burning + ' heat=' + rug.heat.toFixed(2));
    pl.action = null; pl.y = 175; startThrow(pl, 128, 140, 'torch'); await w(1000); out.push('torch ' + G.torches.map(t => t.state + '@' + t.x.toFixed(0) + ',' + t.y.toFixed(0)).join(' ')); await w(3500);
    out.push('after a torch thrown onto it burning=' + rug.burning);
    return out.join(' | ');
  }), errs.join(';') || 'no errors');
  await b.close();
})();
