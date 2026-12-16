const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const fs = require('fs');
const S=(process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {move:1,throw0:1,fire0:1,enemy0:1,camp:1,choice:1,throw:1,puzzle1:1,curio:1,bell:1,trap:1,oil:1,insc:1,entrance:1}; save(); });
  await p.reload(); await p.waitForTimeout(400);
  // sprite sheet
  const url = await p.evaluate(() => {
    const [c, x] = makeCanvas(330, 200);
    x.fillStyle = '#3a3a48'; x.fillRect(0, 0, 330, 200);
    const st = (dir, moving, phase, pose) => ({ dir, phase, moving, run: false, pose, crouch: false, flash: false });
    ['d','u','l','r'].forEach((d, i) => { drawPlayer(x, 14 + i * 22, 30, st(d, false, 0, null), 0.3); drawHeldTorch(x, 14 + i * 22, 30, d, null, 0.3, 1, false); });
    ['d','r'].forEach((d, i) => { drawPlayer(x, 104 + i * 22, 30, st(d, true, 1, null), 0.3); });
    drawPlayer(x, 150, 30, st('r', false, 0, 'throw1'), 0.3);
    const e = (k, o = {}) => Object.assign({ face: 1, state: 'idle', st: 0, flash: 0, seed: 1, reveal: 1, phase: 1, unshrouded: false, burning: false }, o);
    drawHollowling(x, 180, 30, e('h'), 0.3); drawHollowling(x, 200, 30, e('h', { state: 'wind' }), 0.3);
    drawMoth(x, 225, 30, e('m'), 0.3); drawSnuffer(x, 250, 40, e('s'), 0.3); drawShadeBody(x, 272, 40, e('sh'), 0.3); drawEyes(x, 272, 24, '#fff', 1, 1);
    drawMimicAwake(x, 300, 40, e('mi', { state: 'attack' }), 0.3);
    drawLintel(x, 30, 90, e('l'), 0.3); drawCurator(x, 75, 95, e('c'), 0.3); drawCurator(x, 120, 95, e('c', { unshrouded: true }), 0.3); drawVane(x, 160, 90, e('v'), 0.3);
    // furniture row
    let fx = 180;
    for (const t of ['chair','armchair','sofa','table','bookshelf','cabinet','clock','barrel','statue','planter','candelabra']) {
      const f = makeFurn(t, 0, 0); if (t === 'candelabra') f.lit = true;
      const vh = Math.round(f.h * 0.6);
      if (fx + f.w > 328) { fx = 180; }
      drawFurn(x, f, fx, (t === 'bookshelf' || t === 'cabinet' || t === 'clock' || t === 'statue' ? 75 : 85) - 0, 0.3);
      fx += f.w + 4;
    }
    fx = 4;
    for (const t of ['longtable','desk','crate','crib','horse','toychest','globe','piano','bed','brazier','wickerchair','bench']) {
      const f = makeFurn(t, 0, 0); if (t === 'brazier') { f.lit = true; f.sym = 'eye'; }
      drawFurn(x, f, fx, 150, 0.3); fx += f.w + 3;
    }
    const ids = ['torch','stone','oil','camphor','wickguard','monocle','ember','locket','eye','wren','astrolabe','shard','compass','sabre','poker','knife','page','slingshot','satchel','journal'];
    ids.forEach((id, i) => drawIcon(x, id, 4 + i * 16, 182, 0.4));
    const bc = { x: 0, y: 0, w: 24, d: 20, state: 'down', t: 0 }; drawBellCage(x, bc, 290, 150, 0.3, false);
    const [c2, x2] = makeCanvas(1320, 800); x2.imageSmoothingEnabled = false; x2.drawImage(c, 0, 0, 1320, 800);
    return c2.toDataURL();
  });
  fs.writeFileSync(S + '20-sheet.png', Buffer.from(url.split(',')[1], 'base64'));
  // choices at depth 2
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); G.run.depth = 2; useDoor(G.room.doors.find(d => d.kind === 'exit')); });
  await p.waitForTimeout(1000);
  await p.screenshot({ path: S + '21-choices3.png' });
  await p.evaluate(() => UI.closeTop());
  // soak test
  const r = await p.evaluate(async () => {
    const log = [];
    const wait = ms => new Promise(r => setTimeout(r, ms));
    G.run.torches = 999; 
    for (let i = 0; i < 40; i++) {
      const ch = makeChoices(); const c = ch[(Math.random() * ch.length) | 0];
      enterRoom(specFromChoice(c), G.room.doors.find(d => d.kind === 'exit') || { side: 'N' });
      log.push(G.room.type + ':' + G.room.name + ' e=' + G.enemies.length + ' f=' + G.room.furn.length);
      const pl = G.player; pl.hp = 99; G.run.hp = 99; G.run.stones = 50; G.run.oil = 3;
      for (let k = 0; k < 6; k++) {
        IN.keys = {}; const keys = ['KeyW','KeyA','KeyS','KeyD']; IN.keys[keys[(Math.random()*4)|0]] = true; IN.keys.ShiftLeft = Math.random() < 0.5;
        const tx = pl.x + (Math.random() - 0.5) * 160, ty = pl.y + (Math.random() - 0.5) * 120;
        pl.action = null;
        if (k % 2 === 0) startThrow(pl, tx, ty, Math.random() < 0.2 ? 'oil' : 'torch');
        else { startMelee(pl, Math.random() * 6.28); fireStone(pl, Math.random() * 6.28, 1); }
        await wait(250);
      }
      IN.keys = {};
      // light some furniture to exercise fire
      for (const f of G.room.furn.slice(0, 3)) if (MAT[f.mat] && MAT[f.mat].burns) igniteFurn(f);
      await wait(400);
      if (G.mode !== 'run') { log.push('mode ' + G.mode); G.mode = 'run'; }
    }
    return log;
  });
  console.log(r.slice(0, 12).join('\n'), '...', r.length);
  await p.screenshot({ path: S + '22-soak-end.png' });
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
