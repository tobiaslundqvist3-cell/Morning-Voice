const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.SHOTS || require('path').join(__dirname, 'shots'), { recursive: true });
const S=(process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = {move:1,throw0:1,fire0:1,enemy0:1,camp:1,choice:1,throw:1,puzzle1:1,curio:1,bell:1,trap:1,oil:1,insc:1,entrance:1}; save(); });
  await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display='none'; });
  // statistics over many rooms
  const st = await p.evaluate(() => {
    const c = { rooms: 0, green: 0, shelf: 0, glock: 0, gopen: 0, vlock: 0, keysHere: 0, lockNoKey: 0, chests: {}, minUnlockedViolet: 9, sides: {} };
    for (let i = 0; i < 400; i++) {
      const type = i % 2 ? 'resource' : 'risk', archs = Object.keys(ARCH);
      const R = Room({ type, arch: archs[i % archs.length], name: 'T', depth: 1 + (i % 9), seed: 1000 + i });
      c.rooms++;
      const g = R.doors.find(d => d.green);
      if (g) { c.green++; c.sides[g.side] = (c.sides[g.side] || 0) + 1; if (g.hidden) c.shelf++; else if (g.locked) c.glock++; else c.gopen++; }
      const v = R.doors.filter(d => d.kind === 'exit' && !d.green);
      if (v.some(d => d.locked)) c.vlock++;
      c.minUnlockedViolet = Math.min(c.minUnlockedViolet, v.filter(d => !d.locked).length);
      const keys = R.pickups.filter(k => k.id === 'key').length + R.furn.filter(f => f.loot && f.loot.includes('key')).length;
      c.keysHere += keys;
      if (R.doors.some(d => d.locked) && !keys) c.lockNoKey++;
      for (const f of R.furn) if (f.type === 'lootchest') c.chests[f.tier] = (c.chests[f.tier] || 0) + 1;
      if (g && g.hidden && !R.furn.some(f => f.hidesDoor === g)) c.shelfMissing = (c.shelfMissing || 0) + 1;
    }
    return c;
  });
  console.log(JSON.stringify(st));
  // find a room with each green variant and photograph it
  const shots = [['shelf', d => d.hidden], ['glock', d => d.locked], ['gopen', d => !d.locked && !d.hidden]];
  for (const [nm, fn] of shots) {
    const info = await p.evaluate((src) => {
      const fn = eval(src);
      for (let i = 0; i < 400; i++) {
        const spec = { type: 'resource', arch: ['library', 'parlor', 'cellar', 'study'][i % 4], name: 'Test', depth: 3, seed: 5000 + i, enemies: [] };
        const R = Room(spec); const g = R.doors.find(d => d.green);
        if (g && fn(g) && R.furn.some(f => f.type === 'lootchest') && R.furn.some(f => f.type === 'crate')) {
          enterRoom(spec, null); G.enemies = [];
          const gd = G.room.doors.find(d => d.green);
          const gx = gd.tx * TILE + 8, gy = gd.side === 'N' ? 3 * TILE : gd.ty * TILE + 8;
          G.player.x = gx + (gd.side === 'W' ? 30 : gd.side === 'E' ? -30 : 0); G.player.y = gy + (gd.side === 'N' ? 30 : 0);
          for (const tt of [[-40, 10], [40, 10], [0, 60]]) G.torches.push({ x: G.player.x + tt[0], y: G.player.y + tt[1], z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 3, owner: 'player' });
          G.cam.x = G.player.x - VIEW.w / 2; G.cam.y = G.player.y - VIEW.h / 2; clampCam(true);
          return { seed: spec.seed, side: gd.side, arch: spec.arch };
        }
      }
      return null;
    }, fn.toString());
    console.log(nm, JSON.stringify(info));
    await p.waitForTimeout(500);
    await p.screenshot({ path: S + `80-${nm}.png` });
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
