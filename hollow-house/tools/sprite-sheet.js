const { chromium } = require('playwright'); const fs = require('fs');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const S=(process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + '\n' + e.stack));
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {move:1,throw0:1,fire0:1,enemy0:1,camp:1,choice:1,throw:1}; save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); });
  const url = await p.evaluate(() => {
    const [cv, c2] = makeCanvas(300, 150); const real = ctx; ctx = c2;
    c2.fillStyle = '#3a2a22'; c2.fillRect(0, 0, 300, 150);
    const pl = G.player;
    const st = (d, mv, ph, pose) => ({ dir: d, phase: ph, moving: mv, run: false, pose, crouch: false, flash: false });
    // row 1: idle in four directions, walking frames, throw
    ['d','u','l','r'].forEach((d, i) => { drawPlayer(c2, 16 + i * 22, 34, st(d, false, 0, null), 0.3); drawHeldTorch(c2, 16 + i * 22, 34, d, null, 0.3, 1, false); });
    [0,1,2,3].forEach(f => drawPlayer(c2, 110 + f * 18, 34, st('r', true, f, null), 0.3));
    [0,1,2,3].forEach(f => drawPlayer(c2, 190 + f * 18, 34, st('d', true, f, null), 0.3));
    drawPlayer(c2, 272, 34, st('r', false, 0, 'throw1'), 0.3);
    // rows 2-3: sabre swing frames, facing right and facing down
    G.run.weapon = 'sabre';
    for (const [row, ang] of [[0, 0], [1, Math.PI / 2]]) {
      for (let f = 0; f < 8; f++) {
        pl.x = 0; pl.y = 0; pl.dir = dirFromAngle(ang); pl.moving = false; pl.inv = 0;
        startMelee(pl, ang); pl.action.t = [0.05, 0.12, 0.17, 0.2, 0.23, 0.27, 0.33, 0.45][f];
        drawPlayerFull(pl, (X, Y) => [Math.round(X + 24 + f * 36), Math.round(Y + 82 + row * 50)], 0.3);
        pl.action = null;
      }
    }
    ctx = real;
    const [big, b2] = makeCanvas(1200, 600); b2.imageSmoothingEnabled = false; b2.drawImage(cv, 0, 0, 1200, 600);
    return big.toDataURL();
  });
  fs.writeFileSync(S + '60-sheet.png', Buffer.from(url.split(',')[1], 'base64'));
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
