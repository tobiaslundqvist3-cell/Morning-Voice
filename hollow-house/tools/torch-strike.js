const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const SH = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message + e.stack));
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {move:1,throw0:1,fire0:1,enemy0:1,camp:1,choice:1,puzzle1:1,curio:1,bell:1,trap:1,oil:1,insc:1,entrance:1}; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display = 'none'; });
  const r = await p.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms)); const out = [];
    G.enemies = []; G.room.furn = G.room.furn.filter(f => f.decor);
    const pl = G.player; pl.x = 128; pl.y = 140;
    const chair = makeFurn('chair', 140, 128); G.room.furn.push(chair);
    // tap: begin and release at once
    pl.aim = 0; beginAim('torch', 'touch', 1, { x: 700, y: 300 }); IN.aim.t = 0.1; releaseAim();
    out.push('action ' + (pl.action && pl.action.kind + '/' + pl.action.weapon) + ' torches ' + G.run.torches);
    await w(120); window.__shot = true; await w(400);
    out.push('chair burning ' + chair.burning);
    // an enemy
    G.room.furn = G.room.furn.filter(f => f !== chair); chair.burning = false;
    const e = spawnEnemy('hollowling', pl.x + 14, pl.y); e.state = 'idle';
    pl.action = null; pl.inv = 9; beginAim('torch', 'touch', 1, { x: 700, y: 300 }); IN.aim.t = 0.1; releaseAim(); await w(500);
    out.push('enemy hp ' + e.hp + ' burning ' + !!(e.burn || e.burnT || e.onFire));
    G.enemies = [];
    // the LIGHT prompt
    const br = makeFurn('brazier', 160, 170, { lightable: true }); br.lightable = true; G.room.furn.push(br);
    pl.x = 166; pl.y = 200; await w(200); out.push('near brazier: ' + (G.interact && G.interact.label));
    G.interact.fn(); await w(700); out.push('brazier lit ' + br.lit);
    const ch2 = makeFurn('armchair', 60, 150); G.room.furn.push(ch2); pl.x = 66; pl.y = 170; await w(200); out.push('near armchair: ' + (G.interact && G.interact.label));
    pl.x = 66; pl.y = 190; await w(200); out.push('farther: ' + (G.interact && G.interact.label));
    return out.join(' | ');
  });
  console.log(r);
  console.log(errs.join(';') || 'no errors'); await b.close();
})();
