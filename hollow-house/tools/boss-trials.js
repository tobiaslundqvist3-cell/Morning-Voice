// Boss Trials: the title and camp buttons, each boss's room loads with its boss, a win and a fall both
// end on the trial panel, and the save is left exactly as it was.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(600);
  // a save with a little progress in it, to check nothing changes
  await p.evaluate(() => { S.runs = 3; S.bossDown = 0; S.deaths = 2; S.funding = 77; save(); });
  await p.reload(); await p.waitForTimeout(700);
  const before = await p.evaluate(() => localStorage.getItem(SAVE_KEY));
  const res = {};
  await p.mouse.click(400, 200); await p.waitForTimeout(1200); await p.click('#c-trials'); await p.waitForTimeout(1600);
  await p.screenshot({ path: S + 'trials-picker.png' });
  res.cards = await p.$$eval('.cards .card', els => els.map(e => e.innerText.replace(/\s+/g, ' ').trim()));
  p.setDefaultTimeout(8000);
  for (const [i, kind] of [[0, 'curator'], [1, 'mothlord'], [2, 'vane']]) {
    await p.locator('.cards .card').nth(i).click(); await p.waitForTimeout(2200);
    const st = await p.evaluate(() => ({ mode: G.mode, room: G.room && G.room.spec.name, boss: G.enemies.filter(e => ['curator','mothlord','vane'].includes(e.kind)).map(e => e.kind), trial: G.run.trial, hp: G.run.hp, torches: G.run.torches }));
    await p.evaluate(() => { G.fade = 0; document.querySelectorAll('.hint, #hint').forEach(el => el.style.display = 'none'); });
    await p.screenshot({ path: S + `trials-${kind}.png` });
    // win: knock the boss down
    await p.evaluate(() => { const e = G.enemies.find(e => ['curator','mothlord','vane'].includes(e.kind)); G.boss = e; e.intro = true; e.phase = 3; e.hp = 1; damageEnemy(e, 99, e.x, e.y + 10, { fire: true }); });
    await p.waitForTimeout(4200);
    st.afterWin = await p.evaluate(() => ({ mode: G.mode, panel: !!document.querySelector('#tr-again'), head: document.querySelector('.panel h2') && document.querySelector('.panel h2').textContent }));
    res[kind] = st; console.error(kind, JSON.stringify(st));
    if (i < 2) { await p.click('#tr-other'); await p.waitForTimeout(1500); }
  }
  // a fall, then fight again
  await p.evaluate(() => { for (let i = 0; i < 5; i++) UI.closeTop(); });
  await p.evaluate(() => { killPlayer('Taken by the dark.'); });
  await p.waitForTimeout(3000);
  res.fall = await p.evaluate(() => ({ head: document.querySelector('.panel h2') && document.querySelector('.panel h2').textContent, sub: document.querySelector('.panel .sub') && document.querySelector('.panel .sub').textContent }));
  await p.screenshot({ path: S + 'trials-fallen.png' });
  await p.click('#tr-again'); await p.waitForTimeout(2000);
  res.again = await p.evaluate(() => ({ mode: G.mode, dead: G.player.dead, hp: G.run.hp, trial: G.run.trial }));
  // pause → leave the trial → leave the trials
  await p.evaluate(() => UI.pause()); await p.waitForTimeout(300);
  res.pauseLabel = await p.textContent('#pa-quit');
  await p.click('#pa-quit'); await p.waitForTimeout(400);
  await p.click('#tr-leave'); await p.waitForTimeout(1800);
  res.left = await p.evaluate(() => ({ mode: G.mode, run: !!G.run, title: !!document.querySelector('.title-screen'), camp: !!document.querySelector('.camp'), trialSave: !!G.trialSave }));
  const after = await p.evaluate(() => localStorage.getItem(SAVE_KEY));
  res.saveUnchanged = before === after; if (before !== after) { const A = JSON.parse(before), B = JSON.parse(after); res.diff = Object.keys(B).filter(k => JSON.stringify(A[k]) !== JSON.stringify(B[k])).map(k => k + ': ' + JSON.stringify(A[k]).slice(0, 80) + ' -> ' + JSON.stringify(B[k]).slice(0, 80)); }
  res.memUnchanged = await p.evaluate(() => S.bossDown === 0 && S.deaths === 2 && S.runs === 3 && S.funding === 77 && !S.mothDown && !S.vaneDown);
  // from camp
  await p.evaluate(() => { UI.hideTitle(); goCamp(); }); await p.waitForTimeout(800);
  await p.click('#c-trials'); await p.waitForTimeout(1500);
  await p.click('#ch-back'); await p.waitForTimeout(500);
  res.campCancel = await p.evaluate(() => ({ mode: G.mode, camp: !!document.querySelector('.camp') }));
  await p.click('#c-trials'); await p.waitForTimeout(1500);
  await p.locator('.cards .card').nth(1).click(); await p.waitForTimeout(2200);
  await p.evaluate(() => { UI.pause(); }); await p.waitForTimeout(200); await p.click('#pa-quit'); await p.waitForTimeout(300); await p.click('#tr-leave'); await p.waitForTimeout(1800);
  res.backToCamp = await p.evaluate(() => ({ mode: G.mode, camp: !!document.querySelector('.camp') }));
  console.log(JSON.stringify(res, null, 1));
  console.log(errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
