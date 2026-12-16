const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const S=(process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
const vp = process.argv[2] || '844x390', [vw, vh] = vp.split('x').map(Number), dsf = +(process.argv[3] || 2);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = { camp: 1 }; S.upgrades.crates = 2; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen') && document.querySelector('.title-screen').remove(); goCamp(); }); await p.waitForTimeout(900); await p.evaluate(() => { G.fade = 0; G.fadeDir = 0; });
  const times = (process.argv[4] || '1.5').split(',').map(Number);
  for (const tt of times) { await p.evaluate(tt => { G.t = tt; }, tt); await p.waitForTimeout(120); await p.screenshot({ path: S + `70-camp-${vp}-${tt}.png` }); }
  const perf = await p.evaluate(async () => { const t0 = performance.now(); for (let i = 0; i < 30; i++) Camp.render(G.t + i / 60, campState()); return ((performance.now() - t0) / 30).toFixed(2); });
  console.log('ms/frame', perf);
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
