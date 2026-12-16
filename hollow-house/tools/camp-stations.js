const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const S=(process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = { camp: 1 }; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen') && document.querySelector('.title-screen').remove(); goCamp(); });
  await p.waitForTimeout(900);
  for (const k of ['prepare', 'supply', 'journal', 'map', 'descend']) {
    await p.click(`.spot[data-k="${k}"]`); await p.waitForTimeout(350);
    const h2 = await p.evaluate(() => { const m = [...document.querySelectorAll('#layer .modal')].pop(); return m ? (m.querySelector('h2,h1') || m).textContent.slice(0, 40) : 'NONE'; });
    console.log(k, '→', h2);
    if (k === 'prepare') { await p.click('#p-inv'); await p.waitForTimeout(300); console.log('  inv →', await p.evaluate(() => document.querySelectorAll('#layer .modal').length)); await p.screenshot({ path: S + '71-inv.png' });  }
    await p.evaluate(() => { while (UI.open()) UI.closeTop(); });
    await p.evaluate(() => {}); await p.waitForTimeout(250);
  }
  await p.click('#c-go'); await p.waitForTimeout(300); await p.click('#p-go'); await p.waitForTimeout(1800);
  console.log('mode', await p.evaluate(() => G.mode), 'scene', await p.evaluate(() => document.getElementById('scene').style.display));
  await p.screenshot({ path: S + '72-run.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
