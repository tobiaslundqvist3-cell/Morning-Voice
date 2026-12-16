const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {}; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); document.getElementById('banner').style.display = 'none'; });
  const r = await p.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const out = [];
    G.enemies = []; G.room.furn = G.room.furn.filter(f => f.decor);
    const pl = G.player; pl.x = 120; pl.y = 120;
    G.torches.push({ x: 120, y: 121, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 3, owner: 'player' });
    await w(2500); out.push('bare torch hp ' + pl.hp);
    const rug = makeFurn('rug', 96, 104); G.room.furn.push(rug); G.torches.push({ x: 120, y: 120, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 3, owner: 'player' });
    await w(1900); out.push('rug burning ' + rug.burning + ' hp after ~2s on it ' + pl.hp);
    pl.x = 175; G.cam.x = pl.x - VIEW.w / 2; G.cam.y = pl.y - VIEW.h / 2; clampCam(true);
    await w(500); return out.join(' | ');
  });
  await p.screenshot({ path: '' + (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/') + '90-rugfire.png' });
  console.log(r, errs.join(';') || 'no errors'); await b.close();
})();
