// Every candelabra in every kind of room starts unlit, shows LIGHT when you stand at it with a torch, and lights.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = new Proxy({}, { get: () => 1 }); save(); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); });
  const specs = [
    ['resource', { type: 'resource', arch: 'parlor', name: 'x', depth: 3 }], ['risk', { type: 'risk', arch: 'gallery', name: 'x', depth: 3 }],
    ['puzzle', { type: 'puzzle', puzzle: 'cipher', arch: 'study', name: 'x', depth: 3 }], ['merchant', { type: 'merchant', arch: 'parlor', name: 'x', depth: 3, wares: [] }],
    ['passage-nook', { type: 'passage', form: 'nook', arch: 'parlor', name: 'x', depth: 3 }], ['start', { type: 'start', arch: 'parlor', name: 'x', depth: 0 }],
    ['boss', { type: 'boss', arch: 'gallery', name: 'x', depth: 6 }], ['final', { type: 'final', arch: 'gallery', name: 'x', depth: 12 }],
    ...[['chandlery','resource'],['pantry','resource'],['theatre','risk'],['trophy','risk']].map(([k, t]) => [k, { type: t, landmark: k, arch: 'parlor', name: 'x', depth: 3 }])];
  let bad = false;
  for (const [nm, sp] of specs) {
    let tot = 0, preLit = 0, prompt = 0, lit = 0, seeds = 0;
    for (let s = 1; s < 40 && seeds < 6; s++) {
      const ok = await p.evaluate(([sp, s]) => { enterRoom(Object.assign({ seed: s * 101, enemies: [] }, sp), null); G.enemies = []; G.fade = 0; return G.room.furn.some(f => f.type === 'candelabra'); }, [sp, s]);
      if (!ok) continue; seeds++;
      const n = await p.evaluate(() => G.room.furn.filter(f => f.type === 'candelabra').length);
      for (let i = 0; i < n; i++) {
        const r0 = await p.evaluate((i) => { const f = G.room.furn.filter(f => f.type === 'candelabra')[i]; const pl = G.player; pl.held = 1; pl.action = null; pl.x = f.x + 4; pl.y = f.y + f.d + 8; return f.lit; }, i);
        tot++; if (r0) { preLit++; continue; }
        await p.waitForTimeout(150);
        const lab = await p.evaluate(() => { const it = findInteract(); return it && it.label; });
        if (lab === 'LIGHT') { prompt++; await p.evaluate(() => doInteract()); await p.waitForTimeout(700); }
        if (await p.evaluate((i) => G.room.furn.filter(f => f.type === 'candelabra')[i].lit, i)) lit++;
        else console.log('  ', nm, 'unlit; prompt was', lab);
      }
    }
    if (preLit || lit < tot) bad = true;
    console.log(nm, { rooms: seeds, candelabras: tot, startLit: preLit, prompt, litByPlayer: lit });
  }
  console.log(bad ? 'FAIL' : 'pass', errs.join('\n') || 'no errors'); await b.close();
})();
