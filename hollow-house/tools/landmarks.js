// Landmark rooms: each one is the same every time (doors, walls, furniture), every door, the bell, the chest and
// every pickup can be reached, nothing lies inside solid furniture, and they are dealt rarely.
// Screenshots: each room lit up (phone view and whole room), and a card row with a landmark dealt.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
const HINTS = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, under: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1, merchant: 1, fire: 1, key: 1 };
const ONLY = process.env.ONLY;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate((H) => { localStorage.clear(); S.runs = 3; S.hints = H; S.shards = ['shard1']; save(); }, HINTS);
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.title-screen').remove(); startRun(); IN.touch = true; document.body.classList.add('touch'); document.getElementById('banner').style.display = 'none'; });

  const st = await p.evaluate(() => {
    const out = {};
    for (const id of Object.keys(LANDMARKS)) {
      const L = LANDMARKS[id];
      const o = out[id] = { n: 0, sameLayout: 0, allReach: 0, buried: 0, bells: 0, chests: 0, pickups: 0, traps: 0, spawns: 0, bad: [] };
      let sig0 = null;
      for (let i = 0; i < 60; i++) {
        const d = 2 + (i % 10);
        const R = Room({ type: L.type, arch: L.arch, name: L.name, landmark: id, depth: d, seed: 7000 + i * 31, bell: i % 2 === 0,
          enemies: enemiesFor(L.type, d, RNG(i)), relic: i % 7 === 0 ? 'ember' : null, weapon: i % 9 === 0 ? 'sabre' : null, page: i % 5 === 0 ? 1 : null });
        o.n++;
        const sig = JSON.stringify([R.w, R.h, R.doors.map(dd => [dd.side, dd.tx, dd.ty, !!dd.locked, !!dd.green]), R.furn.filter(f => f.type !== 'lootchest').map(f => [f.type, f.x, f.y]), Array.from(R.grid)]);
        if (sig0 == null) sig0 = sig; if (sig === sig0) o.sameLayout++;
        const W = R.w, H = R.h, block = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) block[y * W + x] = R.at(x, y);
        for (const f of R.furn) if (f.solid) for (let ty = Math.floor(f.y / 16); ty <= Math.floor((f.y + f.d - 1) / 16); ty++) for (let tx = Math.floor(f.x / 16); tx <= Math.floor((f.x + f.w - 1) / 16); tx++) {
          const ox = Math.min(f.x + f.w, (tx + 1) * 16) - Math.max(f.x, tx * 16), oy = Math.min(f.y + f.d, (ty + 1) * 16) - Math.max(f.y, ty * 16); if (ox > 9 && oy > 9) block[ty * W + tx] = 2; }
        if (R.bell) for (let ty = Math.floor(R.bell.y / 16); ty <= Math.floor((R.bell.y + R.bell.d - 1) / 16); ty++) for (let tx = Math.floor(R.bell.x / 16); tx <= Math.floor((R.bell.x + R.bell.w - 1) / 16); tx++) block[ty * W + tx] = 3;
        const seen = new Uint8Array(W * H), q = [R.entrance.tx, H - 2]; seen[(H - 2) * W + R.entrance.tx] = 1;
        while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || block[ny * W + nx]) continue; seen[ny * W + nx] = 1; q.push(nx, ny); } }
        const near = (px, py) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const tx = Math.floor(px / 16) + dx, ty = Math.floor(py / 16) + dy; if (seen[ty * W + tx] && Math.hypot(tx * 16 + 8 - px, ty * 16 + 8 - py) < 24) return true; } return false; };
        const doorIn = dd => dd.side === 'N' ? seen[2 * W + dd.tx] : dd.side === 'W' ? seen[dd.ty * W + 1] : seen[dd.ty * W + W - 2];
        const fails = [];
        R.doors.filter(dd => dd.kind === 'exit').forEach(dd => { if (!doorIn(dd)) fails.push('door ' + dd.side + dd.tx + ',' + dd.ty); });
        if (R.bell) { o.bells++; if (!near(R.bell.x + 12, R.bell.y + R.bell.d + 4)) fails.push('bell'); }
        for (const f of R.furn) if (f.type === 'lootchest') { o.chests++; if (!near(f.x + 8, f.y + f.d + 5)) fails.push('chest'); }
        for (const pk of R.pickups) {
          o.pickups++;
          if (!near(pk.x, pk.y + 4)) fails.push('pickup ' + pk.id + ' ' + pk.x + ',' + pk.y);
          const inside = R.furn.find(f => f.solid && pk.x > f.x + 1 && pk.x < f.x + f.w - 1 && pk.y > f.y + 1 && pk.y < f.y + f.d - 1);
          if (inside && !(inside.top || inside.type === 'stage') ) { o.buried++; fails.push('buried ' + pk.id + ' in ' + inside.type); }
          if (inside && pk.z !== undefined && pk.z < Math.min(inside.h, 8)) { o.buried++; fails.push('low ' + pk.id + ' on ' + inside.type); }
          if (R.at(Math.floor(pk.x / 16), Math.floor(pk.y / 16))) fails.push('in wall ' + pk.id);
        }
        for (const s of R.spawns) { o.spawns++; if (!near(s.x, s.y)) fails.push('spawn ' + s.kind + ' ' + s.x + ',' + s.y); if (R.furn.some(f => f.solid && s.x > f.x && s.x < f.x + f.w && s.y > f.y && s.y < f.y + f.d)) fails.push('spawn in furn'); }
        o.traps += R.traps.length;
        for (const t of R.traps) if (R.furn.some(f => f.solid && t.x > f.x - 4 && t.x < f.x + f.w + 4 && t.y > f.y - 4 && t.y < f.y + f.d + 4)) fails.push('trap under furn');
        if (!fails.length) o.allReach++; else if (o.bad.length < 4) o.bad.push(fails.join('; '));
      }
    }
    // how often they are dealt, over many card rows across many expeditions
    let rows = 0, withL = 0; const each = {};
    for (let run = 0; run < 300; run++) {
      G.run.landmarks = [];
      for (let dd = 0; dd < 14; dd++) { G.run.depth = dd; G.run.sinceMerchant = 0; const ch = makeChoices(false); rows++; const l = ch.find(c => c.landmark); if (l) { withL++; each[l.landmark] = (each[l.landmark] || 0) + 1; } }
    }
    out.deal = { rows, withLandmark: withL, pct: +(100 * withL / rows).toFixed(1), perRun: +(withL / 300).toFixed(2), each };
    return out;
  });
  console.log(JSON.stringify(st, null, 1));

  const shoot = async (id, big) => {
    await p.evaluate((id) => {
      const L = LANDMARKS[id];
      G.run.depth = 4;
      enterRoom({ type: L.type, arch: L.arch, name: L.name, landmark: id, depth: 5, seed: 1234, bell: true, enemies: [] }, null);
      G.enemies = []; G.fade = 0;
      const R = G.room;
      for (const pk of R.pickups) pk.revealed = true;
      for (let i = 0; i < 5; i++) G.torches.push({ x: (2 + i * (R.w - 4) / 4) * TILE, y: (R.h - 3) * TILE, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: i, owner: 'player' });
      for (let i = 0; i < 4; i++) G.torches.push({ x: (3 + i * (R.w - 6) / 3) * TILE, y: 6 * TILE, z: 0, state: 'lit', life: 70, max: 75, ang: 0, seed: 7 + i, owner: 'player' });
      G.player.x = R.w * 8; G.player.y = R.h * 9;
    }, id);
    await p.waitForTimeout(800); await p.evaluate(() => { G.fade = 0; });
    await p.screenshot({ path: S + `lm-${id}${big ? '-whole' : ''}.png` });
  };
  for (const id of Object.keys(st).filter(k => k !== 'deal' && (!ONLY || ONLY === k))) await shoot(id, false);
  // the whole room at once, drawn straight from the room (walls, floor, furniture; no lighting)
  for (const id of Object.keys(st).filter(k => k !== 'deal' && (!ONLY || ONLY === k))) {
    const url = await p.evaluate((id) => {
      const L = LANDMARKS[id];
      const R = Room({ type: L.type, arch: L.arch, name: L.name, landmark: id, depth: 5, seed: 1234, bell: true, enemies: [] });
      const [c, x] = makeCanvas(R.w * TILE, R.h * TILE); x.imageSmoothingEnabled = false;
      x.drawImage(R.bg, 0, 0);
      for (const f of R.furn.filter(f => f.flat)) drawFurn(x, f, f.x, f.y, 1.3);
      for (const f of R.furn.filter(f => !f.flat).sort((a, b) => (a.y + a.d) - (b.y + b.d))) drawFurn(x, f, f.x, f.y, 1.3);
      const [c2, x2] = makeCanvas(c.width * 4, c.height * 4); x2.imageSmoothingEnabled = false; x2.drawImage(c, 0, 0, c2.width, c2.height);
      return c2.toDataURL();
    }, id);
    require('fs').writeFileSync(S + `lm-${id}-whole.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  // a card row with each landmark in it
  for (const pair of [['chandlery', 'trophy'], ['pantry', 'theatre']]) {
    await p.evaluate((pair) => {
      G.run.depth = 5; G.run.landmarks = [];
      const ch = makeChoices(false);
      ch[0] = Object.assign(ch[0].type === 'resource' ? ch[0] : { type: 'resource', seed: 5, depth: 6, danger: 1 }, { landmark: pair[0], name: LANDMARKS[pair[0]].name });
      ch[1] = Object.assign({ type: 'risk', seed: 6, depth: 6, danger: 3 }, { landmark: pair[1], name: LANDMARKS[pair[1]].name });
      G.mode = 'choose'; UI.showChoices(ch, () => {}, () => {});
    }, pair);
    await p.waitForTimeout(2400);
    await p.screenshot({ path: S + `lm-cards-${pair[0]}.png` });
    await p.evaluate(() => UI.closeTop ? UI.closeTop() : document.querySelector('#ch-back').click());
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
