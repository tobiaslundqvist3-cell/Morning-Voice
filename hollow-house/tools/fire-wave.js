const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {}; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); document.getElementById('banner').style.display = 'none'; });
  for (const [nm, ang] of [['right', 0], ['up', -Math.PI / 2], ['left', Math.PI], ['down', Math.PI / 2]]) {
    const r = await p.evaluate(async (ang) => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      G.enemies = []; G.projs = []; G.fires = []; G.room.furn = G.room.furn.filter(f => f.decor); G.run.weapon = 'sabre'; G.run.waveT = -9;
      const pl = G.player; pl.x = 128; pl.y = 140; pl.action = null;
      // a burning patch just in front of him
      G.fires.push({ x: pl.x + Math.cos(ang) * 16, y: pl.y - 4 + Math.sin(ang) * 14, r: 10, life: 30, burning: true });
      G.cam.x = pl.x - VIEW.w / 2; G.cam.y = pl.y - VIEW.h / 2; clampCam(true);
      startMelee(pl, ang);
      for (let i = 0; i < 40; i++) { await w(15); const wv = G.projs.find(q => q.kind === 'wave'); if (wv) { await w(90); const wv2 = G.projs.find(q => q.kind === 'wave'); return { off: Math.atan2(wv.y - (pl.y - 2), wv.x - pl.x).toFixed(2), x: (wv2.x - pl.x).toFixed(0), y: (wv2.y - pl.y).toFixed(0) }; } }
      return 'no wave';
    }, ang);
    await p.screenshot({ path: (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/') + `91-wave-${nm}.png` });
    console.log(nm, JSON.stringify(r));
  }
  console.log(errs.join(';') || 'no errors'); await b.close();
})();
