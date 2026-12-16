// Door cards: deals one row of each kind and screenshots them at a landscape phone size and a desktop size.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
const HINTS = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, under: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1, merchant: 1, fire: 1 };
const ROWS = {
  house: () => { G.run.depth = 4; const ch = makeChoices(false); ch[0].bell = true; ch[0].omen = 'A bell rings, faintly, somewhere beyond this door.'; return ch; },
  mixed: () => { G.run.depth = 5; let ch; for (let i = 0; i < 400; i++) { ch = makeChoices(false); if (ch.some(c => c.type === 'merchant') && ch.some(c => c.type === 'passage')) break; } return ch; },
  under: () => { G.run.depth = 5; return makeUnderChoices(); },
  green: () => { G.run.depth = 5; return makeChoices(true); },
  puzzle: () => { G.run.depth = 6; let ch; for (let i = 0; i < 400; i++) { ch = makeChoices(false); if (ch.some(c => c.type === 'puzzle')) break; } return ch; }
};
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [vw, vh, tag] of [[844, 390, 'phone'], [1280, 800, 'desk']]) {
    const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://localhost:8765/index.html');
    await p.evaluate((H) => { localStorage.clear(); S.runs = 3; S.hints = H; S.shards = ['shard1']; save(); }, HINTS);
    await p.reload(); await p.waitForTimeout(300);
    await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); document.getElementById('banner').style.display = 'none'; });
    for (const [name, fn] of Object.entries(ROWS)) {
      if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
      const info = await p.evaluate((src) => { const ch = (0, eval)('(' + src + ')')(); G.mode = 'choose'; UI.showChoices(ch, () => {}, () => {}); return ch.map(c => c.type + (c.form ? '/' + c.form : '') + (c.puzzle ? '/' + c.puzzle : '') + '/' + c.arch); }, fn.toString());
      await p.waitForTimeout(1900);
      const ov = await p.evaluate(() => { const c = document.querySelector('.choices'); const r = c.getBoundingClientRect(); return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), scroll: document.querySelector('.cards').scrollWidth - document.querySelector('.cards').clientWidth }; });
      console.log(tag, name, info.join(' | '), JSON.stringify(ov));
      await p.screenshot({ path: S + `cards-${tag}-${name}.png` });
      await p.evaluate(() => UI.closeTop()); await p.waitForTimeout(200);
    }
    await p.close();
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
