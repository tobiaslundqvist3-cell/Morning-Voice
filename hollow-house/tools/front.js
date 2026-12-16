// The front of the house (title screen): renders at several screen sizes, tap → he rises and walks to the door,
// the Enter button, the door opening into a run. Shots: front-*.png. Progress states: windows lit by bosses beaten.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch();
  const res = {}, errs = [];
  const sizes = (process.env.SIZES || '844x390,1280x720,1024x768,667x375').split(',');
  for (const sz of sizes) {
    const [w, h] = sz.split('x').map(Number);
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    p.on('pageerror', e => errs.push(sz + ': ' + e.message));
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
    await p.evaluate(() => { S.runs = 2; S.journal.pages.push(0); save(); }); await p.reload(); await p.waitForTimeout(1500);
    await p.screenshot({ path: S + `front-${sz}.png` });
    if (sz === sizes[0]) {
      res.view = await p.evaluate(() => [VIEW.w, VIEW.h, VIEW.scale]);
      // time a frame of rendering
      res.msPerFrame = await p.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 30; i++) { Front.update(1 / 60); Front.render(ctx, G.t + i / 60); } return +((performance.now() - t0) / 30).toFixed(2); });
      await p.mouse.click(w / 2, h / 2); await p.waitForTimeout(1300);
      res.camp = await p.evaluate(() => ({ title: !!document.querySelector('.title-screen'), camp: !!document.querySelector('.camp'), spots: [...document.querySelectorAll('.spot')].filter(b => b.style.display !== 'none').map(b => b.dataset.k) }));
      await p.screenshot({ path: S + 'front-camp.png' });
      await p.click('#c-go'); await p.waitForTimeout(500);
      await p.click('#p-go'); await p.waitForTimeout(250);
      await p.screenshot({ path: S + 'front-reach.png' });
      await p.waitForTimeout(1300);
      await p.screenshot({ path: S + 'front-walk.png' });
      await p.waitForTimeout(1500);
      await p.screenshot({ path: S + 'front-opening.png' });
      await p.waitForTimeout(3000);
      res.afterEnter = await p.evaluate(() => ({ mode: G.mode, room: G.room && G.room.spec.name }));
      // back from the house: abandon, the summary, back to camp → the front of the house, by the fire
      await p.evaluate(() => { G.fade = 0; killPlayer('test'); }); await p.waitForTimeout(3600);
      await p.click('#sum-go'); await p.waitForTimeout(1500);
      res.backToCamp = await p.evaluate(() => ({ mode: G.mode, sitting: Front.state().mode, camp: !!document.querySelector('.camp'), title: !!document.querySelector('.title-screen') }));
      await p.evaluate(() => { G.fade = 0; });
      await p.screenshot({ path: S + 'front-back.png' });
      // progress: every boss beaten
      await p.evaluate(() => { S.bossDown = 1; S.mothDown = 1; S.vaneDown = true; G.room = null; G.run = null; G.player = null; goCamp(); G.fade = 0; });
      await p.waitForTimeout(900);
      await p.screenshot({ path: S + 'front-alllit.png' });
    }
    await p.close();
  }
  console.log(JSON.stringify(res, null, 1));
  console.log(errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
