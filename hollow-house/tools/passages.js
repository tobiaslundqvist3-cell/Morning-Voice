// Passages (the fourth room type): statistics over many generated passages, how often the door cards
// deal one, and a screenshot of each form plus the card row.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); S.runs = 3; S.hints = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1 }; save(); });
  await p.reload(); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display = 'none'; });
  const st = await p.evaluate(() => {
    const out = {};
    for (const form of ['hall', 'nook', 'turn']) {
      const c = { rooms: 0, size: {}, exits: {}, sides: {}, tooFewExits: 0, unreachable: 0, keys: 0, chests: 0, pickups: 0, empty: 0, bells: 0, bellFail: 0 };
      for (let i = 0; i < 300; i++) {
        G.run.depth = 1 + (i % 9);
        const ch = makePassage(G.run.depth + 1, RNG(777 + i)); ch.form = form; ch.bell = i % 10 === 0;
        const spec = specFromChoice(ch);
        const R = Room(spec);
        c.rooms++;
        const k = R.w + 'x' + R.h; c.size[k] = (c.size[k] || 0) + 1;
        const ex = R.doors.filter(d => d.kind === 'exit');
        c.exits[ex.length] = (c.exits[ex.length] || 0) + 1;
        for (const d of ex) c.sides[d.side] = (c.sides[d.side] || 0) + 1;
        if (ex.length < 2) c.tooFewExits++;
        // flood fill from the entrance over floor and solid furniture
        const W = R.w, H = R.h, block = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) block[y * W + x] = R.at(x, y);
        for (const f of R.furn) if (f.solid) for (let ty = Math.floor(f.y / 16); ty <= Math.floor((f.y + f.d - 1) / 16); ty++) for (let tx = Math.floor(f.x / 16); tx <= Math.floor((f.x + f.w - 1) / 16); tx++) {
          const ox = Math.min(f.x + f.w, (tx + 1) * 16) - Math.max(f.x, tx * 16), oy = Math.min(f.y + f.d, (ty + 1) * 16) - Math.max(f.y, ty * 16);
          if (ox > 9 && oy > 9) block[ty * W + tx] = 2;
        }
        const seen = new Uint8Array(W * H), q = [R.entrance.tx, H - 2]; seen[(H - 2) * W + R.entrance.tx] = 1;
        while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || block[ny * W + nx]) continue; seen[ny * W + nx] = 1; q.push(nx, ny); } }
        if (!ex.every(d => { const [x, y] = d.side === 'N' ? [d.tx, 2] : d.side === 'W' ? [1, d.ty] : [W - 2, d.ty]; return seen[y * W + x]; })) c.unreachable++;
        const keys = R.pickups.filter(o => o.id === 'key').length + R.furn.filter(f => f.loot && f.loot.includes('key')).length;
        c.keys += keys ? 1 : 0;
        c.chests += R.furn.some(f => f.type === 'lootchest') ? 1 : 0;
        c.pickups += R.pickups.length ? 1 : 0;
        if (!R.pickups.length && !R.furn.some(f => f.loot)) c.empty++;
        if (spec.bell) { c.bells++; if (!R.bell) c.bellFail++; }
      }
      out[form] = c;
    }
    // how often the cards deal a passage, and whether it ever announces a bell
    G.run.depth = 5; let deal = 0, bellCards = 0, omen = 0, n = 0, slots = {};
    for (let i = 0; i < 2000; i++) {
      G.run.sinceBell = i % 5; const ch = makeChoices(false); n++;
      const ps = ch.find(c => c.type === 'passage');
      if (ps) { deal++; slots[ch.indexOf(ps)] = (slots[ch.indexOf(ps)] || 0) + 1; if (ps.bell) bellCards++; if (ps.omen) omen++; }
    }
    out.cards = { dealt: (deal / n).toFixed(3), slots, passageBell: bellCards, passageOmens: omen };
    return out;
  });
  console.log(JSON.stringify(st, null, 1));
  // one of each form, lit by a few torches
  for (const form of ['hall', 'nook', 'turn']) {
    await p.evaluate((form) => {
      G.run.depth = 4;
      const ch = makePassage(5, RNG(form.length * 31 + 5)); ch.form = form; ch.bell = form === 'turn';
      const spec = specFromChoice(ch); spec.enemies = []; spec.key = 'rug';
      enterRoom(spec, null); G.enemies = []; G.fade = 0;
      const R = G.room;
      for (let i = 0; i < 6; i++) G.torches.push({ x: (2 + i * (R.w - 4) / 5) * TILE, y: (R.h - 3) * TILE, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: i, owner: 'player' });
      if (form === 'turn') for (let i = 0; i < 4; i++) G.torches.push({ x: (R.doors.find(d => d.side === 'N').tx) * TILE, y: (3 + i * 2) * TILE, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 9 + i, owner: 'player' });
      for (const f of R.furn) if (f.type === 'rug' && f.keyAt) { f.charred = true; f.fuel = 0; }
      for (const pk of R.pickups) pk.revealed = true;
    }, form);
    await p.waitForTimeout(700);
    await p.evaluate(() => { G.fade = 0; });
    await p.screenshot({ path: S + `90-passage-${form}.png` });
  }
  // the card row with a passage dealt
  await p.evaluate(() => {
    G.run.depth = 5;
    for (let i = 0; i < 200; i++) { const ch = makeChoices(false); if (ch.some(c => c.type === 'passage')) { G.mode = 'choose'; UI.showChoices(ch, () => {}, () => {}); return; } }
  });
  await p.waitForTimeout(2400);
  await p.screenshot({ path: S + '91-passage-cards.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
