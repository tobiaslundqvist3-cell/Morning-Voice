// Puzzle rooms: layout checks over many rooms (doors, chest, notes and the mechanism all reachable), then each kind
// played through its screen: find the notes, examine the mechanism, get it wrong three times, then right.
// Screenshots: the room, each puzzle screen, a note.
const { chromium } = require('playwright');
const S = (process.env.SHOTS || require('path').join(__dirname, 'shots') + '/');
require('fs').mkdirSync(S, { recursive: true });
const HINTS = { move: 1, throw0: 1, fire0: 1, enemy0: 1, camp: 1, choice: 1, passage: 1, under: 1, throw: 1, puzzle1: 1, curio: 1, bell: 1, trap: 1, oil: 1, insc: 1, entrance: 1, merchant: 1, fire: 1, key: 1 };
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
    for (const kind of ['cipher', 'board', 'clock']) {
      const o = out[kind] = { n: 0, exitsMin: 9, chestClear: 0, allReach: 0, darkNote: 0, answersVary: new Set() };
      for (let i = 0; i < 300; i++) {
        const R = Room({ type: 'puzzle', puzzle: kind, arch: 'study', name: 'P', depth: 4, seed: 9000 + i * 13 });
        o.n++;
        const exits = R.doors.filter(d => d.kind === 'exit'); o.exitsMin = Math.min(o.exitsMin, exits.length);
        if (!exits.some(d => Math.abs(d.tx * 16 + 8 - (R.chest.x + 8)) < 20)) o.chestClear++;
        // flood the walkable tiles (a tile is blocked by a wall, or mostly covered by solid furniture)
        const W = R.w, H = R.h, block = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) block[y * W + x] = R.at(x, y);
        for (const f of R.furn) if (f.solid) for (let ty = Math.floor(f.y / 16); ty <= Math.floor((f.y + f.d - 1) / 16); ty++) for (let tx = Math.floor(f.x / 16); tx <= Math.floor((f.x + f.w - 1) / 16); tx++) {
          const ox = Math.min(f.x + f.w, (tx + 1) * 16) - Math.max(f.x, tx * 16), oy = Math.min(f.y + f.d, (ty + 1) * 16) - Math.max(f.y, ty * 16); if (ox > 9 && oy > 9) block[ty * W + tx] = 2; }
        const seen = new Uint8Array(W * H), q = [R.entrance.tx, H - 2]; seen[(H - 2) * W + R.entrance.tx] = 1;
        while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || block[ny * W + nx]) continue; seen[ny * W + nx] = 1; q.push(nx, ny); } }
        const near = (px, py) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const tx = Math.floor(px / 16) + dx, ty = Math.floor(py / 16) + dy; if (seen[ty * W + tx] && Math.hypot(tx * 16 + 8 - px, ty * 16 + 8 - py) < 22) return true; } return false; };
        const m = R.puzzle.mech;
        const ok = exits.every(d => seen[2 * W + d.tx]) && near(R.chest.x + 8, R.chest.y + R.chest.d + 6) && near(m.x + m.w / 2, m.y + m.d + 6) && R.pickups.filter(pk => pk.id === 'note').every(pk => near(pk.x, pk.y));
        if (ok) o.allReach++;
        if (R.pickups.some(pk => pk.id === 'note' && pk.hidden)) o.darkNote++;
        o.answersVary.add(JSON.stringify(R.puzzle.answer));
      }
      o.answersVary = o.answersVary.size;
    }
    // how often each kind is dealt
    const dealt = { cipher: 0, board: 0, clock: 0 };
    for (let i = 0; i < 600; i++) { G.run.depth = i % 12; const ch = makeChoices(false); for (const c of ch) if (c.type === 'puzzle') dealt[c.puzzle]++; }
    out.dealt = dealt;
    return out;
  });
  console.log(JSON.stringify(st));

  for (const kind of ['cipher', 'board', 'clock']) {
    await p.evaluate((kind) => {
      G.run.depth = 3;
      enterRoom({ type: 'puzzle', puzzle: kind, arch: 'study', name: PUZZLE_RULES[kind].name, depth: 4, seed: 4242, loot: ['wren', 'torch5'] }, null);
      G.enemies = []; G.fade = 0;
    }, kind);
    await p.waitForTimeout(700);
    await p.screenshot({ path: S + `puzzle-room-${kind}.png` });
    // examine before finding any notes
    const r0 = await p.evaluate(() => {
      const m = G.room.puzzle.mech; G.player.x = m.x + m.w / 2; G.player.y = m.y + m.d + 8; G.player.dir = 'u'; G.player.aim = -Math.PI / 2;
      const it = findInteract(); return it && it.label;
    });
    await p.waitForTimeout(120); await p.evaluate(() => doInteract()); await p.waitForTimeout(500);
    const open0 = await p.evaluate(() => ({ mode: G.mode, panel: !!document.querySelector('.puzzlep'), missing: document.querySelector('.pz-missing') && document.querySelector('.pz-missing').textContent }));
    await p.screenshot({ path: S + `puzzle-screen-${kind}-nonotes.png` });
    await p.evaluate(() => UI.closeTop()); await p.waitForTimeout(200);
    // pick up both notes (light the dark one first)
    const notes = await p.evaluate(async () => {
      const res = [];
      for (const pk of G.room.pickups.filter(pk => pk.id === 'note')) {
        G.player.x = pk.x; G.player.y = pk.y + 10;
        pk.revealed = true; pk.hidden = false;
        takePickup(pk); res.push({ note: pk.note, panel: !!document.querySelector('.note') });
        await new Promise(r => setTimeout(r, 150));
        if (res.length === 1) { document.querySelector('#nt-close') || 0; }
        UI.closeTop();
      }
      return res;
    });
    if (kind === 'board') { await p.evaluate(() => { const pk = G.room.pickups.find(pk => pk.id === 'note'); UI.note(G.room.puzzle, 0); }); await p.waitForTimeout(300); await p.screenshot({ path: S + 'puzzle-note.png' }); await p.evaluate(() => UI.closeTop()); }
    // open the screen with both notes and get it wrong three times
    await p.evaluate(() => { const m = G.room.puzzle.mech; G.player.x = m.x + m.w / 2; G.player.y = m.y + m.d + 8; }); await p.waitForTimeout(120); await p.evaluate(() => doInteract()); await p.waitForTimeout(500);
    await p.screenshot({ path: S + `puzzle-screen-${kind}.png` });
    const wrong = await p.evaluate(async (kind) => {
      const pz = G.room.puzzle, res = [];
      for (let k = 0; k < 3; k++) {
        if (!document.querySelector('.puzzlep')) { const m = pz.mech; G.player.x = m.x + m.w / 2; G.player.y = m.y + m.d + 8; G.mode = 'run'; doInteract(); await new Promise(r => setTimeout(r, 400)); }
        if (kind === 'cipher') { const d = document.querySelectorAll('.dial .arr[data-d="1"]')[0]; d.click(); if (JSON.stringify(pz.dials) === JSON.stringify(pz.answer)) d.click(); document.querySelector('#pz-try').click(); }
        else if (kind === 'board') { const tiles = [...document.querySelectorAll('.board .tile')]; const wrongSeq = tiles.filter(t => t.dataset.s !== pz.answer[0]).slice(0, 4); wrongSeq.forEach(t => t.click()); await new Promise(r => setTimeout(r, 500)); }
        else { document.querySelector('.clockctl .arr[data-k="h"][data-d="1"]').click(); if (JSON.stringify(pz.hands) === JSON.stringify(pz.answer)) document.querySelector('.clockctl .arr[data-k="h"][data-d="1"]').click(); document.querySelector('#pz-try').click(); }
        await new Promise(r => setTimeout(r, 300));
        res.push({ wrong: pz.wrong, msg: (document.querySelector('.pz-msg') || {}).textContent });
      }
      await new Promise(r => setTimeout(r, 1200));
      return { res, enemies: G.enemies.map(e => e.kind), mode: G.mode, solved: pz.solved };
    }, kind);
    // now the right answer, entered through the screen like a player would
    const right = await p.evaluate(async (kind) => {
      G.enemies = []; G.mode = 'run';
      const pz = G.room.puzzle, m = pz.mech; G.player.x = m.x + m.w / 2; G.player.y = m.y + m.d + 8; doInteract();
      await new Promise(r => setTimeout(r, 400));
      if (kind === 'cipher') {
        for (let i = 0; i < 4; i++) while (pz.dials[i] !== pz.answer[i]) document.querySelectorAll('.dial .arr[data-d="1"]')[i].click();
        document.querySelector('#pz-try').click();
      } else if (kind === 'board') {
        for (const s of pz.answer) document.querySelector(`.board .tile[data-s="${s}"]`).click();
        await new Promise(r => setTimeout(r, 600));
      } else {
        while (pz.hands[0] !== pz.answer[0]) document.querySelector('.clockctl .arr[data-k="h"][data-d="1"]').click();
        while (pz.hands[1] !== pz.answer[1]) document.querySelector('.clockctl .arr[data-k="m"][data-d="5"]').click();
        document.querySelector('#pz-try').click();
      }
      await new Promise(r => setTimeout(r, 300));
      const solved = pz.solved, locked = G.room.chest.locked, panel = !!document.querySelector('.puzzlep');
      // and the chest opens
      G.player.x = G.room.chest.x + 8; G.player.y = G.room.chest.y + G.room.chest.d + 8; G.player.dir = 'u'; G.player.aim = -Math.PI / 2;
      const lab = findInteract() && findInteract().label;
      return { solved, locked, panel, mode: G.mode, chestLabel: lab, answer: pz.answer, examineAfter: (() => { G.player.x = m.x + m.w / 2; G.player.y = m.y + m.d + 8; const it = findInteract(); return it && it.label; })() };
    }, kind);
    console.log(kind, JSON.stringify({ first: r0, open0, notes, wrong, right }));
    await p.waitForTimeout(400);
    await p.screenshot({ path: S + `puzzle-room-${kind}-solved.png` });
  }
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
