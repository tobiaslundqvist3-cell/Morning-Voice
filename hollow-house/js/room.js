'use strict';
// ── Rooms: generation, layout and pre-rendered architecture ──────────────────────
// Grid: 0 floor, 1 wall. The north wall is two tiles deep: a dark wall top and a visible wall face.

const ROOM_TYPES = {
  start:   { label: 'Foyer' },
  resource:{ label: 'Resource' },
  risk:    { label: 'High Risk' },
  puzzle:  { label: 'Puzzle' },
  passage: { label: 'Passage' },
  under:   { label: 'Underground' },
  merchant:{ label: 'Merchant' },
  boss:    { label: 'Guardian' },
  final:   { label: 'Unmapped' },
  vault:   { label: 'Hidden Room' }
};

// Underground rooms: below the house, in cold slate-teal rock and black earth
const UNDER_ARCH = { floor: 'earth', wall: ['#0f1c1f', '#16292d'], trim: '#24363a' };
// Puzzle rooms: kept, not abandoned. Deep green silk, gilt, mahogany, and a marble floor with a brass star in it
const PUZZLE_ARCH = { floor: 'inlay', wall: ['#0f2e2b', '#17423d'], trim: '#5a2e1a' };

// How often the house leaves things lying about. Every random find (floor pickups, chests in ordinary
// rooms, spare keys, crate drops) is scaled by this. Promised finds are not: keys for a room's own locks,
// a vault's three chests, puzzle rewards, the trap room's chest, relics, weapons, shards and pages.
const ITEM_RATE = 0.7;
const finds = (r, p) => r.chance(p * ITEM_RATE);

let FURN_ID = 1;
function makeFurn(type, x, y, extra = {}) {
  const d = FURN[type];
  const m = MAT[d.mat] || {};
  return Object.assign({
    id: FURN_ID++, type, x: Math.round(x), y: Math.round(y), w: d.w, d: d.d, h: d.h, mat: d.mat,
    solid: !d.flat && !d.decor, decor: !!d.decor, flat: !!d.flat, top: !!d.top, lightable: !!d.lightable,
    heat: 0, burning: false, fuel: m.fuel || 0, fuelMax: m.fuel || 0, charred: false, lit: false,
    seed: (Math.random() * 1000) | 0, shake: 0
  }, extra);
}

function Room(spec) {
  const r = RNG(spec.seed);
  const R = { spec, type: spec.type, arch: spec.arch, name: spec.name, depth: spec.depth, rng: r,
    furn: [], doors: [], pickups: [], traps: [], spawns: [], props: [], decals: [], puzzle: null, bell: null, chest: null, messages: [] };
  let W, H;
  const lmk = spec.landmark && typeof LANDMARKS !== 'undefined' ? LANDMARKS[spec.landmark] : null;
  if (lmk) { W = lmk.w; H = lmk.h; }
  else if (spec.boss === 'moth') { W = 22; H = 17; }
  else if (spec.type === 'puzzle') { W = 11; H = 9; }
  else if (spec.type === 'boss') { W = 22; H = 16; }
  else if (spec.type === 'final') { W = 20; H = 17; }
  else if (spec.type === 'start') { W = 16; H = 14; }
  else if (spec.type === 'vault') { W = r.int(14, 17); H = r.int(11, 13); }
  else if (spec.type === 'merchant') { W = r.int(14, 16); H = r.int(11, 12); }
  else if (spec.type === 'under') {
    const form = spec.form || 'tunnel';
    if (form === 'tunnel') { W = r.int(20, 26); H = r.int(8, 10); }
    else if (form === 'traps') { W = r.int(16, 20); H = r.int(12, 15); }
    else { W = r.int(16, 20); H = r.int(13, 16); }
  }
  else if (spec.type === 'passage') {
    // a hallway (long and low), a nook (small and close) or a turn (an L, its inner corner walled in)
    const form = spec.form || 'hall';
    if (form === 'hall') { W = r.int(20, 26); H = r.int(7, 8); }
    else if (form === 'nook') { W = r.int(9, 11); H = r.int(8, 9); }
    else { W = r.int(14, 17); H = r.int(12, 14); }
  }
  else { W = r.int(16, 22); H = r.int(13, 17); }
  R.w = W; R.h = H;
  const g = new Uint8Array(W * H);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 1 : g[y * W + x];
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = v; };
  R.grid = g; R.at = at;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, (x === 0 || x === W - 1 || y <= 1 || y === H - 1) ? 1 : 0);

  const reserved = new Uint8Array(W * H);
  const reserve = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) reserved[y * W + x] = 1; };

  // ── architecture variation
  if ((spec.type === 'resource' || spec.type === 'risk') && !lmk) {
    const feats = r.int(0, 2);
    for (let f = 0; f < feats; f++) {
      const k = r();
      if (k < 0.35) { // corner block
        const bw = r.int(3, 5), bh = r.int(3, 4), left = r.chance(0.5), top = r.chance(0.6);
        const x0 = left ? 1 : W - 1 - bw, y0 = top ? 2 : H - 1 - bh;
        for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) set(x, y, 1);
      } else if (k < 0.7) { // a pair of pillars, two tiles tall
        const py = r.int(4, H - 6), px1 = r.int(4, (W >> 1) - 2), px2 = W - 1 - px1;
        for (const px of [px1, px2]) { set(px, py, 1); set(px, py + 1, 1); }
      } else { // partial wall jutting from a side, making an alcove
        const fromLeft = r.chance(0.5), len = r.int(3, 6), wy = r.int(5, H - 5);
        for (let i = 0; i < len; i++) { const x = fromLeft ? 1 + i : W - 2 - i; set(x, wy, 1); set(x, wy + 1, 1); }
      }
    }
  }
  if (spec.type === 'under') {
    // rough rock: lumps jutting from the walls, and a few columns left standing in the dirt
    const n = spec.form === 'traps' ? r.int(0, 1) : r.int(2, 4);
    for (let f = 0; f < n; f++) {
      if (r.chance(0.5)) { // a lump of rock from the north or a side wall
        const bw = r.int(2, 3), bh = r.int(1, 2), side = r.pick(['N', 'W', 'E']);
        const x0 = side === 'W' ? 1 : side === 'E' ? W - 1 - bw : r.int(3, W - 4 - bw), y0 = side === 'N' ? 2 : r.int(4, H - 4 - bh);
        for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) set(x, y, 1);
      } else { const px = r.int(4, W - 5), py = r.int(4, H - 5); set(px, py, 1); set(px, py + 1, 1); if (r.chance(0.4)) set(px + 1, py + 1, 1); }
    }
    // rock can close off a pocket of floor; fill any pocket the bottom rows cannot reach, so no exit lands in one
    const seen = new Uint8Array(W * H), q = [1, H - 2]; seen[(H - 2) * W + 1] = 1;
    while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (at(nx, ny) || seen[ny * W + nx]) continue; seen[ny * W + nx] = 1; q.push(nx, ny); } }
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!at(x, y) && !seen[y * W + x]) set(x, y, 1);
  }
  if (spec.type === 'boss' && spec.boss !== 'moth') { for (const [px, py] of [[5, 6], [16, 6], [5, 11], [16, 11]]) { set(px, py, 1); set(px, py + 1, 1); } }
  if (spec.type === 'final') { for (const [px, py] of [[4, 5], [15, 5], [4, 12], [15, 12]]) { set(px, py, 1); set(px, py + 1, 1); } }
  // the turn: wall in one upper quadrant so the floor runs in from the south and bends up and away
  let turn = null;
  if (spec.type === 'passage' && spec.form === 'turn') {
    const leg = r.int(4, 5), right = r.chance(0.5); // right: enter bottom-left, leave by the upper right
    const bw = W - 2 - leg, bh = H - 3 - leg;
    const x0 = right ? 1 : W - 1 - bw;
    for (let y = 2; y < 2 + bh; y++) for (let x = x0; x < x0 + bw; x++) set(x, y, 1);
    turn = { right, leg, x0, bw, bh };
  }

  // ── entrance (south)
  let ex = spec.type === 'puzzle' || spec.type === 'boss' || spec.type === 'final' || spec.type === 'start' ? (W >> 1) : r.int(3, W - 4);
  if (lmk) ex = lmk.ex;
  if (turn) ex = turn.right ? r.int(2, Math.max(2, turn.bw - 1)) : r.int(Math.min(W - 3, turn.x0 + 1), W - 3);
  R.entrance = { tx: ex, ty: H - 1 };
  R.doors.push({ kind: 'entrance', side: 'S', tx: ex, ty: H - 1, open: false });
  set(ex, H - 2, 0); set(ex, H - 3, 0);
  reserve(ex - 1, H - 4, ex + 1, H - 2);
  R.spawn = { x: ex * TILE + 8, y: (H - 2) * TILE + 6 };

  // ── exits
  const isFloor = (x, y) => at(x, y) === 0;
  const passage = spec.type === 'passage';
  const exitCount = Math.max(2, spec.exits != null ? spec.exits : passage ? (spec.form !== 'nook' && r.chance(0.25) ? 3 : 2) : (spec.type === 'puzzle' || spec.type === 'boss' ? 2 : r.int(2, 3)));
  const cands = [];
  for (let x = 2; x < W - 2; x++) if (at(x, 1) === 1 && at(x, 0) === 1 && isFloor(x, 2) && isFloor(x, 3) && Math.abs(x - ex) > (spec.type === 'puzzle' ? 1 : 0)) cands.push({ side: 'N', tx: x, ty: 1 });
  for (let y = 3; y < H - 3; y++) {
    if (isFloor(1, y) && isFloor(2, y) && at(0, y - 1) && at(0, y + 1)) cands.push({ side: 'W', tx: 0, ty: y });
    if (isFloor(W - 2, y) && isFloor(W - 3, y) && at(W - 1, y - 1) && at(W - 1, y + 1)) cands.push({ side: 'E', tx: W - 1, ty: y });
  }
  // a hall runs east-west, so its ends come first; a turn leads on from the far leg
  const sides = passage && spec.form === 'hall' ? r.shuffle(['W', 'E']).concat('N')
    : turn ? (turn.right ? ['E', 'N', 'W'] : ['W', 'N', 'E']) : r.shuffle(['N', 'W', 'E']);
  const chosen = [];
  if (lmk) for (const [side, n] of lmk.exits) chosen.push(side === 'N' ? { side, tx: n, ty: 1 } : { side, tx: side === 'W' ? 0 : W - 1, ty: n });
  for (let i = 0; i < exitCount && cands.length && !lmk; i++) {
    const side = spec.type === 'puzzle' || spec.type === 'boss' || spec.type === 'final' ? 'N' : sides[i % 3];
    let pool = cands.filter(c => c.side === side && (!turn || Math.abs(c.tx - ex) + Math.abs(c.ty - (H - 1)) > 7) && !chosen.some(o => Math.abs(o.tx - c.tx) + Math.abs(o.ty - c.ty) < 4));
    if (!pool.length) pool = cands.filter(c => !chosen.some(o => Math.abs(o.tx - c.tx) + Math.abs(o.ty - c.ty) < 4));
    if (!pool.length && i < 2) pool = cands.filter(c => !chosen.some(o => Math.abs(o.tx - c.tx) + Math.abs(o.ty - c.ty) < 3));
    if (!pool.length) break;
    // prefer central positions on the wall
    pool.sort((a, b) => (Math.abs(a.tx - W / 2) + Math.abs(a.ty - H / 2)) - (Math.abs(b.tx - W / 2) + Math.abs(b.ty - H / 2)));
    const c = pool[Math.min(pool.length - 1, r.int(0, Math.min(3, pool.length - 1)))];
    chosen.push(c);
  }
  if (spec.type === 'final') chosen.length = 0; // the Unmapped Room has no way onward
  for (const c of chosen) {
    R.doors.push({ kind: 'exit', side: c.side, tx: c.tx, ty: c.ty, open: false, sealed: false, under: spec.type === 'under' });
    if (c.side === 'N') reserve(c.tx - 1, 2, c.tx + 1, 4);
    if (c.side === 'W') reserve(1, c.ty - 1, 3, c.ty + 1);
    if (c.side === 'E') reserve(W - 4, c.ty - 1, W - 2, c.ty + 1);
  }

  // ── locks, and the green door
  // A room may lock one of its violet doors (never all of them). A room with only two ways on gets a
  // third, green door to a hidden room, set apart from the others: open, locked, or bricked up behind
  // a bookshelf that has to burn.
  const exitsNow = R.doors.filter(d => d.kind === 'exit');
  R.lockPlan = [];
  const ordinary = (spec.type === 'resource' || spec.type === 'risk' || spec.type === 'vault') && !lmk;
  if (ordinary && spec.depth >= 1 && exitsNow.length >= 2 && r.chance(0.26 + Math.min(0.2, spec.depth * 0.02))) {
    const d = r.pick(exitsNow); d.locked = true; R.lockPlan.push(d);
  }
  if (ordinary && spec.type !== 'vault' && spec.depth >= 1 && exitsNow.length === 2 && r.chance(spec.greenChance != null ? spec.greenChance : 0.6)) {
    const used = new Set(exitsNow.map(d => d.side));
    const shelfOK = c => c.side === 'N' && at(c.tx - 1, 2) === 0 && at(c.tx + 1, 2) === 0 && at(c.tx - 1, 1) === 1 && at(c.tx + 1, 1) === 1;
    const bestOf = list => {
      let best = null, bs = -1;
      for (const c of list) {
        const md = Math.min(...R.doors.map(o => Math.abs(o.tx - c.tx) + Math.abs(o.ty - c.ty)));
        if (md < 5) continue;
        const sc = md + (used.has(c.side) ? 0 : 6) + r() * 3; // far from the other doors, on a wall of its own
        if (sc > bs) { bs = sc; best = c; }
      }
      return best;
    };
    let v = r() < 0.38 ? 'shelf' : r() < 0.55 ? 'locked' : 'open';
    let c = v === 'shelf' ? bestOf(cands.filter(shelfOK)) : null;
    if (!c) { if (v === 'shelf') v = 'locked'; c = bestOf(cands); }
    if (c) {
      const g = { kind: 'exit', green: true, side: c.side, tx: c.tx, ty: c.ty, open: false, sealed: false };
      if (v === 'shelf') g.hidden = true;
      if (v === 'locked') { g.locked = true; R.lockPlan.push(g); }
      R.doors.push(g);
      if (c.side === 'N') reserve(c.tx - 1, 2, c.tx + 1, 4);
      if (c.side === 'W') reserve(1, c.ty - 1, 3, c.ty + 1);
      if (c.side === 'E') reserve(W - 4, c.ty - 1, W - 2, c.ty + 1);
    }
  }

  // ── a way down: a trapdoor in the floor (perhaps under a rug), or a crawl-hole low in the north wall
  // that only shows in strong light. Both lead to the rooms under the house.
  if (ordinary && spec.type !== 'vault' && spec.depth >= 2 && r.chance(spec.hatchChance != null ? spec.hatchChance : 0.16)) {
    const v = spec.hatchKind || (r() < 0.4 ? 'open' : r() < 0.6 ? 'rug' : 'tunnel');
    if (v === 'tunnel') {
      const ok = [];
      for (let tx = 2; tx < W - 2; tx++) if (at(tx, 1) === 1 && at(tx, 0) === 1 && at(tx, 2) === 0 && at(tx, 3) === 0 && at(tx - 1, 2) === 0 && at(tx + 1, 2) === 0 && !R.doors.some(d => d.side === 'N' && Math.abs(d.tx - tx) < 3) && Math.abs(tx - ex) > 1) ok.push(tx);
      if (ok.length) { const tx = r.pick(ok); R.hatch = { kind: 'tunnel', tx, x: tx * TILE + 8, y: 2 * TILE + 2, hidden: true }; reserve(tx - 1, 2, tx + 1, 3); }
    } else {
      for (let t = 0; t < 60; t++) {
        const tx = r.int(3, W - 4), ty = r.int(4, H - 4);
        if (at(tx, ty) || at(tx - 1, ty) || at(tx + 1, ty) || at(tx, ty - 1) || at(tx, ty + 1)) continue;
        if (reserved[ty * W + tx] || Math.abs(tx - ex) + Math.abs(ty - (H - 2)) < 4) continue;
        if (R.doors.some(d => Math.abs(d.tx - tx) + Math.abs(d.ty - ty) < 4)) continue;
        R.hatch = { kind: 'hatch', tx, ty, x: tx * TILE + 8, y: ty * TILE + 8, hidden: v === 'rug' };
        reserve(tx, ty, tx, ty);
        break;
      }
    }
  }

  // ── furniture placement helpers
  const occ = []; // footprints incl. margin
  const overlaps = (x, y, w, d, m = 3) => occ.some(o => x < o.x + o.w + m && x + w + m > o.x && y < o.y + o.d + m && y + d + m > o.y);
  const tileFree = (x, y, w, d) => {
    for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + d - 1) / TILE); ty++)
      for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + w - 1) / TILE); tx++) {
        if (at(tx, ty) !== 0) return false;
        if (reserved[ty * W + tx]) return false;
      }
    return true;
  };
  const add = (type, x, y, extra) => { const f = makeFurn(type, x, y, extra); R.furn.push(f); if (!f.decor) occ.push(f); return f; };
  function placeFree(type, tries = 40, opts = {}) {
    const d = FURN[type];
    for (let i = 0; i < tries; i++) {
      let x, y;
      if (d.wall || opts.wall) { x = r.int(1, W - 2) * TILE + r.int(0, 8) - 4; y = 2 * TILE + 1; }
      else { x = r.int(TILE + 6, (W - 1) * TILE - d.w - 6); y = r.int(2 * TILE + 10, (H - 1) * TILE - d.d - 8); }
      if (opts.region) { x = clamp(x, opts.region[0], opts.region[2] - d.w); y = clamp(y, opts.region[1], opts.region[3] - d.d); }
      if (!tileFree(x, y, d.w, d.d)) continue;
      if (!d.flat && overlaps(x, y, d.w, d.d, opts.margin != null ? opts.margin : 6)) continue;
      return add(type, x, y, opts.extra);
    }
    return null;
  }
  function placeDecor(type, n) {
    for (let i = 0; i < n; i++) for (let t = 0; t < 20; t++) {
      const tx = r.int(1, W - 2);
      if (at(tx, 1) !== 1 || at(tx, 2) !== 0 || R.doors.some(d => d.side === 'N' && Math.abs(d.tx - tx) < 2)) continue;
      if (R.furn.some(f => f.decor && Math.abs(f.x - tx * TILE) < 18)) continue;
      if (R.hatch && R.hatch.kind === 'tunnel' && Math.abs(R.hatch.tx - tx) < 2) continue;
      add(type, tx * TILE, TILE + 8, { wallTx: tx });
      break;
    }
  }
  function groupTable(type) {
    const t = placeFree(type, 60, { margin: 14 });
    if (!t) return;
    if (type === 'longtable') {
      for (let i = 0; i < 4; i++) { const cx = t.x + 4 + i * 12; addChair(cx, t.y - 9); addChair(cx, t.y + t.d + 1); }
    } else {
      addChair(t.x - 10, t.y + 3); if (r.chance(0.7)) addChair(t.x + t.w, t.y + 3);
      if (r.chance(0.5)) addChair(t.x + (t.w >> 1) - 5, t.y + t.d + 1);
    }
  }
  function addChair(x, y) { if (tileFree(x, y, 10, 9) && !overlaps(x, y, 10, 9, 0)) add('chair', x, y); }

  // a bookshelf stands across the hidden green door; only fire will move it
  for (const d of R.doors) if (d.hidden) { const f = add('bookshelf', d.tx * TILE - 6, 2 * TILE + 1, { keep: true, hidesDoor: d }); f.seed = 7; }

  // ── contents by type
  const A = lmk ? lmk : spec.boss === 'moth' ? MOTH_ARCH : spec.type === 'under' ? UNDER_ARCH : spec.type === 'puzzle' ? PUZZLE_ARCH : ARCH[spec.arch] || ARCH.parlor;
  R.wall = A.wall; R.trim = A.trim; R.floor = A.floor;

  if (lmk) buildLandmark(R, spec, r, add);
  else if (spec.type === 'puzzle') buildPuzzle(R, spec, r, add, placeDecor, set);
  else if (spec.type === 'boss' && spec.boss === 'moth') buildMothRoom(R, r, add, placeDecor);
  else if (spec.type === 'boss') buildBossRoom(R, r, add, placeDecor, placeFree);
  else if (spec.type === 'final') buildFinalRoom(R, r, add, placeDecor, placeFree);
  else if (passage) buildPassage(R, spec, r, placeDecor, placeFree);
  else if (spec.type === 'under') buildUnder(R, spec, r, placeFree);
  else if (spec.type === 'merchant') buildMerchant(R, spec, r, add, placeDecor, placeFree, tileFree);
  else {
    // decor on the north wall
    if (spec.arch === 'gallery') placeDecor('portrait', r.int(3, 5));
    else if (spec.arch === 'conserv') placeDecor('window', r.int(2, 4));
    else { placeDecor('curtain', r.int(0, 2)); placeDecor('portrait', r.int(0, 2)); if (r.chance(0.3)) placeDecor('window', 1); }
    const core = A.core.slice();
    // rug first so it lies under the furniture
    if (core.includes('rug')) { core.splice(core.indexOf('rug'), 1); placeFree('rug', 30, { margin: -100 }); }
    for (const t of core) {
      if (t === 'chair' && R.furn.some(f => f.type === 'table' || f.type === 'longtable')) continue;
      if (t === 'table' || t === 'longtable' || t === 'roundtable') groupTable(t); else placeFree(t);
    }
    const nExtra = r.int(2, 4);
    for (let i = 0; i < nExtra; i++) { const t = r.pick(A.extra); if (t === 'rug') placeFree('rug', 20, { margin: -100 }); else placeFree(t); }
    if (spec.type === 'start') { if (!R.furn.some(f => f.type === 'chair')) placeFree('chair'); placeFree('candelabra'); }
  }

  // a rug laid over the trapdoor; it has to burn before the hatch shows
  if (R.hatch && R.hatch.kind === 'hatch' && R.hatch.hidden) {
    const rug = add('rug', clamp(R.hatch.x - 24 + r.int(-8, 8), TILE + 2, (W - 1) * TILE - 50), clamp(R.hatch.y - 16 + r.int(-5, 5), 2 * TILE + 4, (H - 1) * TILE - 34), { keep: true });
    R.hatch.under = rug.id;
  }

  // ── keys for the locks: under a rug (burn it), inside a crate (break it), or nowhere here at all,
  // in which case a key carried from an earlier room will do
  const hideKey = (how) => {
    if (how === 'rug') {
      const rug = placeFree('rug', 40, { margin: -100 });
      if (rug) {
        // a clear patch of the rug, where nothing stands on top of the lump
        let kx = 0, ky = 0, ok = false;
        for (let t = 0; t < 30 && !ok; t++) {
          kx = rug.x + r.int(8, rug.w - 8); ky = rug.y + r.int(8, rug.d - 5);
          ok = !R.furn.some(f => !f.flat && !f.decor && kx > f.x - 8 && kx < f.x + f.w + 8 && ky > f.y - 14 && ky < f.y + f.d + 6);
        }
        if (ok) { rug.keyAt = { x: kx, y: ky }; addPickup(R, 'key', 1, kx, ky, true, { under: rug.id }); return true; }
      }
      how = 'crate';
    }
    if (how === 'crate') { const cr = placeFree('crate', 40, { extra: { keep: true } }); if (cr) { cr.loot = ['key']; return true; } }
    return false;
  };
  for (const d of R.lockPlan) { const k = r(); if (k < 0.42) hideKey('rug'); else if (k < 0.78) hideKey('crate'); }
  if (ordinary && finds(r, 0.2)) hideKey(r.chance(0.5) ? 'crate' : 'rug'); // a spare, for a door further on
  if (passage && spec.key) hideKey(spec.key); // now and then a passage hides a key of its own
  // ── treasure chests, coloured by what they hold
  if (ordinary) {
    const n = spec.type === 'vault' ? 3 : finds(r, spec.type === 'risk' ? 0.55 : 0.4) ? 1 : 0;
    const tiers = spec.type === 'vault' ? r.shuffle(['red', 'blue', r.chance(0.5) ? 'gold' : 'blue']) : [spec.type === 'risk' ? r.pick(['red', 'blue', 'blue', 'gold']) : r.pick(['red', 'red', 'blue'])];
    for (let i = 0; i < n; i++) { const tier = tiers[i]; placeFree('lootchest', 50, { margin: 8, extra: { keep: true, tier, loot: chestLoot(tier, spec.depth, r) } }); }
  }
  if (passage && spec.chest) placeFree('lootchest', 50, { margin: 6, extra: { keep: true, tier: spec.chest, loot: chestLoot(spec.chest, spec.depth, r) } });

  // ── keep every door reachable from the entrance
  ensureConnectivity(R, occ);

  // ── the Bell-Cage: extraction
  if (spec.bell && lmk) R.bell = { x: lmk.bell[0], y: lmk.bell[1], w: 24, d: 20, state: 'up', t: 0 };
  else if (spec.bell) placeBell(R, r, overlaps, tileFree, add);

  // ── contents
  if (spec.type === 'start') {
    addPickup(R, 'torch', 3, R.spawn.x + 30, R.spawn.y - 40, false);
    if (spec.firstRun) R.spawns.push({ kind: 'hollowling', x: (W - 4) * TILE, y: 4 * TILE, dormant: true });
  }
  if (ordinary) stockRoom(R, spec, r);
  if (passage) stockPassage(R, spec, r);
  if (spec.type === 'under') stockUnder(R, spec, r);
  if (lmk) stockLandmark(R, spec, r);
  // floor detail decals (dust, scraps, cracks)
  for (let i = 0; i < W * H / 10 && !lmk; i++) R.decals.push({ k: r.int(0, 5), x: r.int(TILE + 2, (W - 1) * TILE - 4), y: r.int(2 * TILE + 2, (H - 1) * TILE - 4) });

  // light-solid grid: wall faces (with wall above and floor below) let light fall on them
  const ls = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = at(x, y);
    if (s && at(x, y + 1) === 0 && at(x, y - 1) === 1 && y > 0) s = 0;
    ls[y * W + x] = s;
  }
  R.lightSolid = ls;
  R.explored = new Float32Array(W * H);
  R.pw = W * TILE; R.ph = H * TILE;
  R.bg = renderRoomBG(R);
  return R;
}

function ensureConnectivity(R, occ) {
  const { w: W, h: H } = R;
  for (let pass = 0; pass < 12; pass++) {
    const block = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) block[y * W + x] = R.at(x, y);
    for (const f of R.furn) {
      if (!f.solid) continue;
      for (let ty = Math.floor(f.y / TILE); ty <= Math.floor((f.y + f.d - 1) / TILE); ty++)
        for (let tx = Math.floor(f.x / TILE); tx <= Math.floor((f.x + f.w - 1) / TILE); tx++) {
          // a tile counts as blocked if the furniture covers most of it
          const ox = Math.min(f.x + f.w, (tx + 1) * TILE) - Math.max(f.x, tx * TILE), oy = Math.min(f.y + f.d, (ty + 1) * TILE) - Math.max(f.y, ty * TILE);
          if (ox > 9 && oy > 9 && tx >= 0 && ty >= 0 && tx < W && ty < H) block[ty * W + tx] = 2;
        }
    }
    const seen = new Uint8Array(W * H), q = [];
    const sx = R.entrance.tx, sy = R.h - 2;
    q.push(sx, sy); seen[sy * W + sx] = 1;
    while (q.length) {
      const y = q.pop(), x = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || block[ny * W + nx]) continue;
        seen[ny * W + nx] = 1; q.push(nx, ny);
      }
    }
    const targets = R.doors.filter(d => d.kind === 'exit').map(d => d.side === 'N' ? [d.tx, 2] : d.side === 'W' ? [1, d.ty] : [W - 2, d.ty]);
    let ok = targets.every(([x, y]) => seen[y * W + x]);
    // most floor should be reachable too
    let floor = 0, reach = 0;
    for (let i = 0; i < W * H; i++) if (block[i] === 0) { floor++; if (seen[i]) reach++; }
    if (reach < floor * 0.85) ok = false;
    if (ok) return;
    // remove a solid, non-wall furniture piece and try again
    const cand = R.furn.filter(f => f.solid && !FURN[f.type].wall && !f.keep);
    if (!cand.length) return;
    const f = cand[cand.length - 1];
    R.furn.splice(R.furn.indexOf(f), 1);
    const oi = occ.indexOf(f); if (oi >= 0) occ.splice(oi, 1);
  }
}

function addPickup(R, id, qty, x, y, hidden, extra = {}) {
  R.pickups.push(Object.assign({ id, qty, x, y, hidden: !!hidden, revealed: !hidden, taken: false, bob: Math.random() * 6 }, extra));
}
function randomFloorPoint(R, r, margin = 10) {
  for (let i = 0; i < 80; i++) {
    const x = r.int(TILE + margin, (R.w - 1) * TILE - margin), y = r.int(2 * TILE + margin, (R.h - 1) * TILE - margin);
    if (R.at(Math.floor(x / TILE), Math.floor(y / TILE)) !== 0) continue;
    if (R.furn.some(f => f.solid && x > f.x - 6 && x < f.x + f.w + 6 && y > f.y - 6 && y < f.y + f.d + 6)) continue;
    if (dist(x, y, R.spawn.x, R.spawn.y) < 40) continue;
    return { x, y };
  }
  return { x: R.spawn.x, y: R.spawn.y - 40 };
}

// what a chest holds, by its colour: red for supplies, blue for valuables, gold for something rare
function chestLoot(tier, d, r) {
  const curio = () => { const roll = r() + d * 0.035; return roll > 1.0 ? 'astrolabe' : roll > 0.72 ? 'wren' : roll > 0.4 ? 'eye' : 'locket'; };
  if (tier === 'red') return ['torch' + r.int(4, 6), r.pick(['stone5', 'stone6', 'oil', 'torch3', 'camphor'])];
  if (tier === 'blue') { const l = [curio()]; if (r.chance(0.5)) l.push(r.pick(['camphor', 'oil', 'stone5'])); if (r.chance(0.25)) l.push('key'); return l; }
  const relics = ['wickguard', 'monocle', 'ember'].filter(x => !S.relics.includes(x) && !(typeof bagHas === 'function' && bagHas(x)));
  return [relics.length && r.chance(0.6) ? r.pick(relics) : r.pick(['astrolabe', 'wren']), r.pick(['camphor', 'torch5', 'key'])];
}

function stockRoom(R, spec, r) {
  const d = spec.depth;
  const risk = spec.type === 'risk';
  // supplies
  const torchBundles = risk ? r.int(0, 1) : r.int(1, 2);
  for (let i = 0; i < torchBundles; i++) { if (!finds(r, 1)) continue; const p = onFurnitureOrFloor(R, r); addPickup(R, 'torch', r.int(3, 5), p.x, p.y, r.chance(0.3), { z: p.z }); }
  if (finds(r, risk ? 0.5 : 0.75)) { const p = randomFloorPoint(R, r); addPickup(R, 'stone', r.int(3, 6), p.x, p.y, false); }
  if (finds(r, risk ? 0.35 : 0.3)) { const p = onFurnitureOrFloor(R, r); addPickup(R, r.chance(0.5) ? 'oil' : 'camphor', 1, p.x, p.y, true, { z: p.z }); }
  // valuables
  const curioN = risk ? r.int(1, 2) : (r.chance(0.35) ? 1 : 0);
  for (let i = 0; i < curioN; i++) {
    if (!finds(r, 1)) continue;
    const roll = r() + d * 0.035 + (risk ? 0.2 : 0);
    const id = roll > 1.05 ? 'astrolabe' : roll > 0.8 ? 'wren' : roll > 0.5 ? 'eye' : 'locket';
    const p = onFurnitureOrFloor(R, r); addPickup(R, id, 1, p.x, p.y, r.chance(0.5), { z: p.z });
  }
  if (spec.relic) { const p = randomFloorPoint(R, r); addPickup(R, spec.relic, 1, p.x, p.y, true); }
  if (spec.weapon) { const p = randomFloorPoint(R, r); addPickup(R, 'w_' + spec.weapon, 1, p.x, p.y, false); }
  if (spec.shard) { const p = randomFloorPoint(R, r); addPickup(R, spec.shard, 1, p.x, p.y, true); }
  if (spec.page != null) { const p = onFurnitureOrFloor(R, r); addPickup(R, 'page', 1, p.x, p.y, true, { page: spec.page, z: p.z }); }
  // rotten floorboards, revealed only by light
  const traps = d >= 3 ? r.int(0, Math.min(3, 1 + (d >> 2))) : 0;
  for (let i = 0; i < traps; i++) { const p = randomFloorPoint(R, r, 14); R.traps.push({ x: p.x, y: p.y, revealed: false, sprung: false }); }
  // inhabitants
  for (const e of spec.enemies || []) {
    let p;
    if (e === 'mimic') {
      // the Wardrobe hides among real furniture, against the north wall
      for (let t = 0; t < 30; t++) {
        const tx = r.int(2, R.w - 3) * TILE;
        if (R.furn.some(f => !f.decor && !f.flat && Math.abs(f.x - tx) < 24 && f.y < 4 * TILE)) continue;
        if (R.doors.some(dd => dd.side === 'N' && Math.abs(dd.tx * TILE - tx) < 28)) continue;
        if (R.at(Math.floor(tx / TILE), 2) !== 0 || R.at(Math.floor((tx + 18) / TILE), 2) !== 0) continue;
        p = { x: tx + 10, y: 2 * TILE + 12 }; break;
      }
      if (!p) continue;
    } else p = farPoint(R, r);
    R.spawns.push({ kind: e, x: p.x, y: p.y });
  }
}
// Passages are mostly empty: somewhere to pass through. Mostly.
function stockPassage(R, spec, r) {
  if (finds(r, 0.2)) { const p = onFurnitureOrFloor(R, r); addPickup(R, 'torch', r.int(2, 3), p.x, p.y, r.chance(0.4), { z: p.z }); }
  if (finds(r, 0.1)) { const p = randomFloorPoint(R, r); addPickup(R, 'stone', r.int(2, 4), p.x, p.y, false); }
  if (finds(r, 0.08)) { const p = onFurnitureOrFloor(R, r); addPickup(R, r.chance(0.5) ? 'oil' : 'camphor', 1, p.x, p.y, true, { z: p.z }); }
  if (finds(r, 0.05)) { const p = onFurnitureOrFloor(R, r); addPickup(R, r.chance(0.75) ? 'locket' : 'eye', 1, p.x, p.y, true, { z: p.z }); }
  if (spec.page != null) { const p = onFurnitureOrFloor(R, r); addPickup(R, 'page', 1, p.x, p.y, true, { page: spec.page, z: p.z }); }
  for (const e of spec.enemies || []) { const p = farPoint(R, r); if (p) R.spawns.push({ kind: e, x: p.x, y: p.y }); }
}
function farPoint(R, r) {
  let best = null, bd = -1;
  for (let i = 0; i < 12; i++) { const p = randomFloorPoint(R, r, 12); const dd = dist(p.x, p.y, R.spawn.x, R.spawn.y); if (dd > bd && dd < 260) { bd = dd; best = p; } }
  return best;
}
function onFurnitureOrFloor(R, r) {
  const tops = R.furn.filter(f => f.top && f.solid);
  if (tops.length && r.chance(0.55)) { const f = r.pick(tops); return { x: f.x + r.int(4, f.w - 4), y: f.y + r.int(3, Math.max(3, f.d - 3)), z: f.h }; }
  const p = randomFloorPoint(R, r); return { x: p.x, y: p.y, z: 0 };
}

function placeBell(R, r, overlaps, tileFree, add) {
  // prefer the north wall, away from doors, else anywhere spacious
  const tries = [];
  for (let tx = 2; tx < R.w - 3; tx++) tries.push({ x: tx * TILE - 4, y: 2 * TILE + 2 });
  r.shuffle(tries);
  for (let i = 0; i < 60; i++) {
    const p = i < tries.length ? tries[i] : { x: r.int(2, R.w - 4) * TILE, y: r.int(3, R.h - 5) * TILE };
    if (!tileFree(p.x, p.y, 24, 20)) continue;
    if (overlaps(p.x, p.y, 24, 20, 8)) continue;
    if (R.doors.some(d => dist(d.tx * TILE + 8, d.ty * TILE + 8, p.x + 12, p.y + 10) < 44)) continue;
    R.bell = { x: p.x, y: p.y, w: 24, d: 20, state: 'up', t: 0 };
    return;
  }
  // fall back: clear a space in the middle
  const p = { x: (R.w >> 1) * TILE - 12, y: ((R.h >> 1)) * TILE };
  R.furn = R.furn.filter(f => !(f.x < p.x + 32 && f.x + f.w > p.x - 8 && f.y < p.y + 28 && f.y + f.d > p.y - 8));
  R.bell = { x: p.x, y: p.y, w: 24, d: 20, state: 'up', t: 0 };
}

// ── Puzzle rooms: small and kept. One mechanism in the middle, a sealed chest at the back, notes about the room.
// The notes hold everything needed to open the mechanism. One lies in the open; the other is usually in the dark.
function makePuzzle(kind, r) {
  const signs = Object.keys(PUZZLE_SIGNS);
  const pz = { kind, solved: false, t: 0, wrong: 0, released: false, notes: [] };
  if (kind === 'cipher') {
    const order = r.shuffle(signs.slice()), digits = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const key = {}; order.forEach((s, i) => key[s] = digits[i]);
    const A = order.slice(0, 4), B = order.slice(4);
    pz.signs = r.shuffle([...r.shuffle(A.slice()).slice(0, 2), ...r.shuffle(B.slice()).slice(0, 2)]);
    pz.answer = pz.signs.map(s => key[s]);
    pz.dials = [0, 0, 0, 0];
    const list = (half) => half.map(s => `{sym:${s}} is ${key[s]}`);
    pz.notes.push({ title: 'A torn page, the left half', lines: ['…so that I stop forgetting the box. Every sign has its number:', ...list(A)] });
    pz.notes.push({ title: 'A torn page, the right half', lines: ['…and the rest of them:', ...list(B), 'Burn this once you know it by heart.'] });
  } else if (kind === 'board') {
    pz.board = r.shuffle(signs.slice()).slice(0, 6);
    const seq = r.shuffle(pz.board.slice()).slice(0, 4);
    pz.reversed = r.chance(0.5);
    pz.answer = pz.reversed ? seq.slice().reverse() : seq;
    pz.pressed = [];
    pz.notes.push({ title: 'A rhyme, copied out in a child\'s hand', lines: [`First {sym:${seq[0]}} ${PUZZLE_RHYME[seq[0]]},`, `then {sym:${seq[1]}} ${PUZZLE_RHYME[seq[1]]},`, `then {sym:${seq[2]}} ${PUZZLE_RHYME[seq[2]]},`, `and last of all, {sym:${seq[3]}} ${PUZZLE_RHYME[seq[3]]}.`] });
    pz.notes.push(pz.reversed
      ? { title: 'A note pinned beneath it', lines: ['Mother\'s rule for the board:', 'say the rhyme backwards. The last line first.', 'The board in this room has always been contrary.'] }
      : { title: 'A note pinned beneath it', lines: ['Mother\'s rule for the board:', 'say the rhyme the way it is written, top to bottom.', 'Four signs and no more. If it clicks at you, start again.'] });
  } else {
    const hourW = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    const h0 = r.int(5, 10), m0 = r.pick([0, 15, 30, 45]);
    const tw = (h, m) => m === 0 ? `${hourW[h - 1]} o'clock` : m === 15 ? `a quarter past ${hourW[h - 1]}` : m === 30 ? `half past ${hourW[h - 1]}` : `a quarter to ${hourW[h % 12]}`;
    const offs = [[75, 'an hour and a quarter'], [45, 'three quarters of an hour'], [120, 'two hours'], [30, 'half an hour'], [90, 'an hour and a half'], [105, 'an hour and three quarters']];
    const [om, ow] = r.pick(offs), before = r.chance(0.35);
    let tot = (h0 % 12) * 60 + m0 + (before ? -om : om); tot = ((tot % 720) + 720) % 720;
    pz.answer = [Math.floor(tot / 60) || 12, tot % 60];
    pz.hands = [12, 0];
    pz.notes.push({ title: 'From a household book', lines: [`Dinner, every evening, at ${tw(h0, m0)}.`, 'Father would not be moved on it. Not once in twenty years.'] });
    pz.notes.push({ title: 'A letter, never sent', lines: [`The night it happened, he came in ${ow} ${before ? 'before' : 'after'} dinner.`, 'When the door shut behind him, every clock in the house stopped.', 'They have not been wound since. I will not be the one to do it.'] });
  }
  return pz;
}
function buildPuzzle(R, spec, r, add, placeDecor, set) {
  const W = R.w, H = R.h, kind = spec.puzzle;
  const pz = R.puzzle = makePuzzle(kind, r);
  const cx = (W * TILE) / 2;
  pz.mech = add('mechanism', cx - 12, 4 * TILE + 10, { keep: true, puzzle: kind });
  // a candelabra in each back corner, waiting to be lit; the front of the room stays dim
  add('candelabra', TILE + 3, 2 * TILE + 4, { keep: true });
  add('candelabra', (W - 2) * TILE + 5, 2 * TILE + 4, { keep: true });
  // the writing desk with the first note on it, and its chair
  const west = r.chance(0.5);
  const desk = add('desk', west ? TILE + 2 : (W - 1) * TILE - 28, 5 * TILE + 4, { keep: true });
  add('chair', desk.x + 8, desk.y + desk.d + 1, { keep: true });
  // something tall on the other side, and a little order on the walls
  add(r.pick(['globe', 'clock', 'planter']), west ? (W - 2) * TILE - 2 : TILE + 4, 5 * TILE, { keep: true });
  placeDecor('portrait', 1);
  addPickup(R, 'note', 1, desk.x + 13, desk.y + 6, false, { note: 0, z: FURN.desk.h });
  // the second note in a dark place: a front corner, under the chair, or behind the mechanism
  const spots = [[west ? (W - 2) * TILE + 6 : TILE + 10, (H - 2) * TILE + 8], [desk.x + 13, desk.y + desk.d + 12], [cx + (r.chance(0.5) ? -30 : 30), pz.mech.y + 4]];
  const sp = r.pick(spots);
  addPickup(R, 'note', 1, sp[0], sp[1], true, { note: 1 });
  // the reward chest, sealed until the mechanism opens; it stands against the back wall between the two doors
  R.chest = { x: cx - 8, y: 2 * TILE + 4, w: 16, d: 11, open: false, locked: true, loot: spec.loot || [] };
}

// ── Passages: a hallway, a nook or a turn. A few pieces against the walls, never a crowd.
function buildPassage(R, spec, r, placeDecor, placeFree) {
  const form = spec.form || 'hall';
  placeDecor('portrait', form === 'hall' ? r.int(1, 3) : r.int(0, 1));
  if (r.chance(0.4)) placeDecor(r.chance(0.5) ? 'curtain' : 'window', 1);
  if (form === 'hall') {
    if (r.chance(0.55)) placeFree('rug', 30, { margin: -100 }); // a runner down the hall
    const n = r.int(1, 3);
    for (let i = 0; i < n; i++) placeFree(r.pick(['sidetable', 'clock', 'cabinet', 'candelabra', 'planter', 'statue', 'chair']), 30, { margin: 10 });
  } else if (form === 'nook') {
    // a reading corner someone left in a hurry
    if (r.chance(0.6)) placeFree('rug', 30, { margin: -100 });
    placeFree(r.pick(['armchair', 'wickerchair', 'chair']), 30, { margin: 8 });
    placeFree(r.pick(['sidetable', 'bookshelf', 'cabinet']), 30, { margin: 8 });
    if (r.chance(0.5)) placeFree(r.pick(['books', 'candelabra', 'globe']), 30, { margin: 8 });
  } else {
    const n = r.int(1, 2);
    for (let i = 0; i < n; i++) placeFree(r.pick(['planter', 'statue', 'candelabra', 'sidetable', 'clock', 'chair']), 30, { margin: 10 });
  }
}

// ── The merchant's room: small, warm, and quiet. His cart stands against the north wall, between the doors.
function buildMerchant(R, spec, r, add, placeDecor, placeFree, tileFree) {
  const W = R.w, sy = 2 * TILE + 16;
  let best = null, bs = 1e9;
  for (let x = TILE + 4; x < (W - 1) * TILE - 44; x += 4) {
    if (!tileFree(x, 2 * TILE, 40, 30)) continue;
    if (R.doors.some(d => d.side === 'N' && Math.abs(d.tx * TILE + 8 - (x + 20)) < 40)) continue;
    const sc = Math.abs(x + 20 - W * TILE / 2); if (sc < bs) { bs = sc; best = x; }
  }
  if (best == null) best = Math.round(W * TILE / 2 - 20);
  const stall = add('stall', best, sy, { keep: true });
  R.merchant = { x: best + 20, y: sy - 2, stall, wares: (spec.wares || []).map(w => ({ id: w.id, price: w.price, sold: false })), greeted: false, seed: spec.seed };
  placeDecor('curtain', 1); placeDecor('portrait', r.int(0, 1));
  add('rug', clamp(best - 4, TILE + 2, (W - 1) * TILE - 50), sy + 18, { keep: true });
  for (const dx of [-26, 50]) { const x = best + dx; if (x > TILE && x < (W - 2) * TILE) placeFree('candelabra', 20, { region: [x - 6, sy + 2, x + 14, sy + 30], extra: { keep: true } }); }
  for (let i = 0; i < 2; i++) placeFree(r.pick(['crate', 'barrel', 'crate']), 30, { margin: 8 });
}

// ── Underground rooms. The tunnel is an easy crawl; the trap room is pitch black and full of bear traps;
// the warren is where the house's creatures go to ground.
function buildUnder(R, spec, r, placeFree) {
  const form = spec.form || 'tunnel';
  if (form === 'traps') R.dark = true; // no light at all but what you bring, and nothing remembered
  const n = form === 'traps' ? r.int(0, 2) : r.int(2, 4);
  for (let i = 0; i < n; i++) placeFree(r.pick(['crate', 'crate', 'barrel']), 30, { margin: 8 });
}
function addBearTrap(R, x, y) { R.traps.push({ kind: 'bear', x, y, revealed: false, sprung: false }); }
function stockUnder(R, spec, r) {
  const form = spec.form || 'tunnel', d = spec.depth;
  const far = (min) => { // a point well away from the entrance
    let best = null, bd = -1;
    for (let i = 0; i < 16; i++) { const p = randomFloorPoint(R, r, 12); const dd = dist(p.x, p.y, R.spawn.x, R.spawn.y); if (dd > bd) { bd = dd; best = p; } }
    return bd >= min ? best : null;
  };
  const trapOK = (x, y) => dist(x, y, R.spawn.x, R.spawn.y) > 34 && !R.traps.some(t => dist(t.x, t.y, x, y) < 18) && !R.pickups.some(k => dist(k.x, k.y, x, y) < 12)
    && !R.doors.some(dd => dist(x, y, dd.side === 'N' ? dd.tx * TILE + 8 : dd.side === 'W' ? 1.5 * TILE : (R.w - 1.5) * TILE, dd.side === 'N' ? 2.5 * TILE : dd.ty * TILE + 8) < 22)
    && !R.furn.some(f => f.type === 'lootchest' && x > f.x - 10 && x < f.x + f.w + 10 && y > f.y - 10 && y < f.y + f.d + 14);
  const traps = (n) => { for (let i = 0, t = 0; i < n && t < n * 30; t++) { const p = randomFloorPoint(R, r, 10); if (trapOK(p.x, p.y)) { addBearTrap(R, p.x, p.y); i++; } } };
  if (form === 'tunnel') {
    // easy: a few supplies, the odd trap
    for (let i = 0; i < r.int(1, 2); i++) { if (!finds(r, 1)) continue; const p = onFurnitureOrFloor(R, r); addPickup(R, 'torch', r.int(2, 4), p.x, p.y, r.chance(0.3), { z: p.z }); }
    if (finds(r, 0.6)) { const p = randomFloorPoint(R, r); addPickup(R, 'stone', r.int(3, 5), p.x, p.y, false); }
    if (finds(r, 0.3)) { const p = randomFloorPoint(R, r); addPickup(R, r.chance(0.5) ? 'oil' : 'camphor', 1, p.x, p.y, true); }
    traps(r.int(0, 2));
  } else if (form === 'traps') {
    // the prize waits at the far end, past a floor seeded with jaws
    // the chest: far from the entrance, on open floor, with room in front of it to kneel and open it
    const fl = (x, y) => !R.at(Math.floor(x / TILE), Math.floor(y / TILE));
    let p = null, bd = -1;
    for (let i = 0; i < 60; i++) {
      const q = randomFloorPoint(R, r, 14);
      if (![[q.x - 8, q.y - 6], [q.x + 8, q.y - 6], [q.x - 8, q.y + 5], [q.x + 8, q.y + 5], [q.x, q.y + 14], [q.x - 8, q.y + 14], [q.x + 8, q.y + 14]].every(([x, y]) => fl(x, y))) continue;
      if (R.furn.some(f => f.solid && f.x < q.x + 14 && f.x + f.w > q.x - 14 && f.y < q.y + 20 && f.y + f.d > q.y - 10)) continue;
      const dd = dist(q.x, q.y, R.spawn.x, R.spawn.y); if (dd > bd) { bd = dd; p = q; }
    }
    p = p || far(0);
    const tier = r.chance(0.35 + d * 0.03) ? 'gold' : 'blue';
    R.furn.push(makeFurn('lootchest', p.x - 8, p.y - 6, { keep: true, tier, loot: chestLoot(tier, d, r) }));
    { const q = randomFloorPoint(R, r); addPickup(R, 'torch', r.int(3, 4), q.x, q.y, false); } // something to throw
    const area = (R.w - 2) * (R.h - 3);
    traps(Math.round(area / 14) + r.int(0, 3));
  } else {
    // the warren: creatures, curios, and a few traps of their own making
    for (let i = 0; i < r.int(1, 2); i++) {
      if (!finds(r, 1)) continue;
      const roll = r() + d * 0.035 + 0.25, id = roll > 1.05 ? 'astrolabe' : roll > 0.8 ? 'wren' : roll > 0.5 ? 'eye' : 'locket';
      const q = randomFloorPoint(R, r); addPickup(R, id, 1, q.x, q.y, r.chance(0.5));
    }
    if (finds(r, 0.5)) { const q = onFurnitureOrFloor(R, r); addPickup(R, 'torch', r.int(2, 3), q.x, q.y, false, { z: q.z }); }
    traps(r.int(1, 3));
  }
  if (spec.page != null) { const q = randomFloorPoint(R, r); addPickup(R, 'page', 1, q.x, q.y, true, { page: spec.page }); }
  for (const e of spec.enemies || []) { const q = farPoint(R, r); if (q) R.spawns.push({ kind: e, x: q.x, y: q.y }); }
  // there must always be a way through that steps on no trap: lift traps until there is
  for (let i = 0; i < 30 && R.traps.length && !trapsPassable(R); i++) R.traps.splice(r.int(0, R.traps.length - 1), 1);
}
// flood the floor on a 4px grid from the entrance, around walls, solid furniture and a ring round each trap;
// every exit and every chest has to be reached
function trapsPassable(R) {
  const G4 = 4, gw = Math.ceil(R.pw || R.w * TILE) / G4 | 0, gh = Math.ceil(R.h * TILE / G4), seen = new Uint8Array(gw * gh);
  const solid = R.furn.filter(f => f.solid), traps = R.traps.filter(t => t.kind === 'bear');
  const free = (x, y) => !R.at(Math.floor(x / TILE), Math.floor(y / TILE)) && !solid.some(f => x > f.x - 3 && x < f.x + f.w + 3 && y > f.y - 2 && y < f.y + f.d + 2) && !traps.some(t => Math.abs(x - t.x) < 8 && Math.abs(y - t.y) < 8 && dist(x, y, t.x, t.y) < 7.5);
  const sx = Math.floor(R.spawn.x / G4), sy = Math.floor(R.spawn.y / G4), q = [sx, sy]; seen[sy * gw + sx] = 1;
  while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh || seen[ny * gw + nx]) continue; if (!free(nx * G4 + 2, ny * G4 + 2)) continue; seen[ny * gw + nx] = 1; q.push(nx, ny); } }
  const reach = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const gx = Math.floor(x / G4) + dx, gy = Math.floor(y / G4) + dy; if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && seen[gy * gw + gx]) return true; } return false; };
  const goals = R.doors.filter(d => d.kind === 'exit').map(d => d.side === 'N' ? [d.tx * TILE + 8, 2 * TILE + 6] : d.side === 'W' ? [TILE + 6, d.ty * TILE + 8] : [(R.w - 1) * TILE - 6, d.ty * TILE + 8]);
  for (const f of R.furn) if (f.type === 'lootchest') goals.push([f.x + 8, f.y + f.d + 4]);
  return goals.every(([x, y]) => reach(x, y));
}

function buildBossRoom(R, r, add, placeDecor, placeFree) {
  placeDecor('portrait', 5); placeDecor('curtain', 3);
  for (const [x, y] of [[3, 4], [18, 4], [3, 13], [18, 13]]) add('candelabra', x * TILE, y * TILE, { keep: true });
  for (const [x, y] of [[8, 9], [13, 9]]) add('bench', x * TILE - 6, y * TILE);
  add('statue', 10.5 * TILE - 6, 3 * TILE + 2, { keep: true });
  for (let i = 0; i < 3; i++) placeFree('armchair');
  R.spawns.push({ kind: 'curator', x: (R.w / 2) * TILE, y: 6 * TILE });
}
function buildFinalRoom(R, r, add, placeDecor, placeFree) {
  placeDecor('curtain', 3); placeDecor('portrait', 2);
  add('table', 8.6 * TILE, 8 * TILE, { keep: true, mapTable: true });
  add('longtable', 6.5 * TILE, 8 * TILE + 40, { keep: true });
  for (const [x, y] of [[2, 3], [17, 3], [2, 15], [17, 15]]) add('candelabra', x * TILE, y * TILE, { keep: true });
  for (let i = 0; i < 4; i++) placeFree('bookshelf');
  for (let i = 0; i < 3; i++) placeFree(r.pick(['chair', 'crate', 'books', 'armchair']));
  R.spawns.push({ kind: 'vane', x: (R.w / 2) * TILE, y: 5 * TILE });
}

// ── Pre-render the room's floors and walls once ──────────────────────────────────
function renderRoomBG(R) {
  const W = R.w, H = R.h;
  const [c, x] = makeCanvas(W * TILE, H * TILE);
  const seed = R.landmark ? 4242 : R.spec.seed & 0xffff;
  const at = R.at;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const X = tx * TILE, Y = ty * TILE;
    if (at(tx, ty) === 0) drawFloorTile(x, R.floor, X, Y, tx, ty, seed, R);
  }
  // soft contact shadow under walls
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    if (at(tx, ty) !== 0) continue;
    const X = tx * TILE, Y = ty * TILE;
    if (at(tx, ty - 1)) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(X, Y, 16, 2); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(X, Y + 2, 16, 3); x.fillStyle = 'rgba(0,0,0,0.1)'; x.fillRect(X, Y + 5, 16, 3); }
    if (at(tx - 1, ty)) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(X, Y, 2, 16); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(X + 2, Y, 2, 16); }
    if (at(tx + 1, ty)) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(X + 14, Y, 2, 16); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(X + 12, Y, 2, 16); }
  }
  // decals: dust drifts, paper scraps, cracks, stains
  for (const d of R.decals) drawDecal(x, d, R.floor);
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    if (at(tx, ty) !== 1) continue;
    const X = tx * TILE, Y = ty * TILE;
    const face = at(tx, ty + 1) === 0;
    if (face) drawWallFace(x, R, X, Y, tx, ty, seed);
    else drawWallTop(x, R, X, Y, tx, ty);
  }
  if (R.landmark && LM_OVERLAY[R.landmark]) LM_OVERLAY[R.landmark](x, R);
  if (R.bgOverlay) R.bgOverlay(x, R);
  return c;
}

function drawFloorTile(x, kind, X, Y, tx, ty, seed, R) {
  const n = (a, b) => hash2(tx * 16 + a, ty * 16 + b, seed);
  if (kind === 'inlay') return drawInlayTile(x, X, Y, tx, ty, seed, R);
  if (typeof LM_FLOORS !== 'undefined' && LM_FLOORS[kind]) return LM_FLOORS[kind](x, X, Y, tx, ty, seed);
  if (kind === 'parquet') {
    // long oak boards running east-west, each with its own tone and a grain line; joints are quiet
    const tones = ['#4f3120', '#553522', '#5b3a25', '#4b2e1e', '#583723'];
    for (let by = 0; by < 16; by += 4) {
      const row = ty * 4 + by / 4, off = Math.floor(hash2(row, 7, seed) * 48), L = 40;
      for (let px0 = 0; px0 < 16; px0++) {
        const wx = tx * 16 + px0 + off, plank = Math.floor(wx / L), within = wx % L;
        const c = tones[Math.floor(hash2(plank, row, seed) * tones.length)];
        x.fillStyle = c; x.fillRect(X + px0, Y + by, 1, 4);
        if (within === 0) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(X + px0, Y + by, 1, 3); }
        const gy = Math.floor(hash2(plank, row + 3, seed) * 3);
        if ((within + plank * 5) % 9 < 5) { x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(X + px0, Y + by + gy, 1, 1); }
      }
      x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(X, Y + by + 3, 16, 1);
      x.fillStyle = 'rgba(255,215,160,0.04)'; x.fillRect(X, Y + by, 16, 1);
    }
  } else if (kind === 'carpet') {
    // a worn Turkey carpet: deep claret field, a faint lattice, a rare gold-thread flower
    x.fillStyle = '#381523'; x.fillRect(X, Y, 16, 16);
    for (let i = 0; i < 22; i++) { x.fillStyle = n(i, 3) > 0.5 ? '#3f1a28' : '#30111d'; x.fillRect(X + Math.floor(n(i, 4) * 16), Y + Math.floor(n(i, 5) * 16), 1, 1); }
    x.fillStyle = 'rgba(20,6,12,0.45)';
    for (let i = 0; i < 16; i++) { x.fillRect(X + i, Y + ((i + ty * 16 + tx * 16) % 16), 1, 1); x.fillRect(X + i, Y + ((32 - i - ty * 16 + tx * 16) % 16 + 16) % 16, 1, 1); }
    if ((tx * 7 + ty * 3) % 5 === 0) { x.fillStyle = '#6a4a26'; x.fillRect(X + 7, Y + 6, 2, 1); x.fillRect(X + 6, Y + 7, 1, 2); x.fillRect(X + 9, Y + 7, 1, 2); x.fillRect(X + 7, Y + 9, 2, 1); x.fillStyle = '#5a2a2a'; x.fillRect(X + 7, Y + 7, 2, 2); }
  } else if (kind === 'checker') {
    const dark = (tx + ty) % 2;
    x.fillStyle = dark ? '#1f2130' : '#8c8578'; x.fillRect(X, Y, 16, 16);
    x.fillStyle = dark ? '#262a3c' : '#9d968a'; x.fillRect(X + 1, Y + 1, 14, 1);
    x.strokeStyle = dark ? 'rgba(120,130,170,0.18)' : 'rgba(60,50,40,0.3)';
    x.beginPath(); const sx = X + n(1, 1) * 16, sy = Y; x.moveTo(sx, sy); x.lineTo(sx + (n(2, 2) - 0.5) * 10, Y + 8); x.lineTo(sx + (n(3, 3) - 0.5) * 16, Y + 16); x.lineWidth = 1; x.stroke();
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(X, Y + 15, 16, 1); x.fillRect(X + 15, Y, 1, 16);
  } else if (kind === 'boards') {
    for (let by = 0; by < 16; by += 4) {
      const c = ['#6a4a32', '#5e412b', '#735037'][Math.floor(n(0, by) * 3)];
      x.fillStyle = c; x.fillRect(X, Y + by, 16, 4);
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(X, Y + by + 3, 16, 1);
      const cut = Math.floor(n(5, by) * 16); x.fillRect(X + cut, Y + by, 1, 3);
      x.fillStyle = 'rgba(255,230,190,0.05)'; x.fillRect(X, Y + by, 16, 1);
      if (n(7, by) > 0.7) { x.fillStyle = '#3a2618'; x.fillRect(X + Math.floor(n(8, by) * 14), Y + by + 1, 1, 1); }
    }
  } else if (kind === 'stone' || kind === 'flags') {
    const base = kind === 'stone' ? ['#3c3d4c', '#434556', '#383948'] : ['#3a3430', '#423b35', '#332e2a'];
    x.fillStyle = base[Math.floor(n(0, 0) * 3)]; x.fillRect(X, Y, 16, 16);
    for (let i = 0; i < 14; i++) { x.fillStyle = n(i, 6) > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)'; x.fillRect(X + Math.floor(n(i, 7) * 15), Y + Math.floor(n(i, 8) * 15), 2, 1); }
    x.fillStyle = 'rgba(0,0,0,0.4)';
    if (kind === 'stone') { x.fillRect(X, Y + 15, 16, 1); x.fillRect(X + ((ty % 2) ? 7 : 15), Y, 1, 16); }
    else { x.fillRect(X, Y + 15, 16, 1); x.fillRect(X + 15, Y, 1, 16); if (n(3, 3) > 0.5) x.fillRect(X, Y + 7, 9, 1); }
  } else if (kind === 'earth') {
    // packed black earth: cold and damp, pebbles, the odd pale root and a slick of wet
    x.fillStyle = n(0, 0) > 0.5 ? '#141c1c' : '#11191a'; x.fillRect(X, Y, 16, 16);
    for (let i = 0; i < 18; i++) { const v = n(i, 9); x.fillStyle = v > 0.66 ? '#1c2626' : v > 0.33 ? '#0c1213' : '#182020'; x.fillRect(X + Math.floor(n(i, 10) * 15), Y + Math.floor(n(i, 11) * 15), v > 0.8 ? 2 : 1, 1); }
    if (n(4, 4) > 0.72) { x.fillStyle = '#2a3434'; x.fillRect(X + Math.floor(n(5, 5) * 12), Y + Math.floor(n(6, 6) * 12), 3, 2); x.fillStyle = '#384444'; x.fillRect(X + Math.floor(n(5, 5) * 12), Y + Math.floor(n(6, 6) * 12), 2, 1); } // a pebble
    if (n(7, 7) > 0.86) { x.fillStyle = '#3a3428'; const ry = Y + Math.floor(n(8, 8) * 14); for (let i = 0; i < 9; i++) x.fillRect(X + 3 + i, ry + Math.round(Math.sin(i * 0.9 + tx) * 1.2), 1, 1); } // a root
    if (n(9, 9) > 0.9) { x.fillStyle = 'rgba(110,170,170,0.08)'; x.fillRect(X + 2, Y + 6, 9, 3); } // damp
  } else if (kind === 'tile') {
    for (let by = 0; by < 16; by += 8) for (let bx = 0; bx < 16; bx += 8) {
      const v = n(bx, by);
      x.fillStyle = v > 0.7 ? '#24584f' : v > 0.3 ? '#1d4a44' : '#18403b'; x.fillRect(X + bx, Y + by, 8, 8);
      x.fillStyle = 'rgba(160,255,230,0.06)'; x.fillRect(X + bx + 1, Y + by + 1, 6, 1);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(X + bx, Y + by + 7, 8, 1); x.fillRect(X + bx + 7, Y + by, 1, 8);
      if (v > 0.92) { x.fillStyle = '#3c8a4a'; x.fillRect(X + bx + 2, Y + by + 7, 3, 1); } // moss in the grout
    }
  }
}

// the puzzle room's floor: polished green-black marble with pale veins, laid in squares, a brass border inset from
// the walls and a brass-and-bone compass star set into the floor under the mechanism
function drawInlayTile(x, X, Y, tx, ty, seed, R) {
  const m = R && R.puzzle && R.puzzle.mech, cxp = m ? m.x + m.w / 2 : 88, cyp = m ? m.y + m.d / 2 : 81;
  const nn = (a, b) => hash2(tx * 16 + a, ty * 16 + b, seed);
  // a vein or two wandering across this square
  const vein = new Set();
  for (let k = 0; k < (nn(1, 1) > 0.6 ? 1 : 0); k++) {
    let vx = Math.floor(nn(2 + k, 3) * 16), vy = 0, dir = nn(4 + k, 5) > 0.5 ? 1 : -1;
    for (let i = 0; i < 24 && vy < 16; i++) { vein.add(vx + vy * 16); if (nn(i, 6 + k) > 0.55) vy++; else vx += dir; if (vx < 0 || vx > 15) dir = -dir, vx = clamp(vx, 0, 15); }
  }
  for (let py = 0; py < 16; py++) for (let px0 = 0; px0 < 16; px0++) {
    const wx = X + px0, wy = Y + py, dx = wx - cxp, dy = (wy - cyp) * 1.25, rr = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    // marble: two tones by square, a faint mottle, thin pale veins
    const sq = ((tx + ty) & 1), mot = hash2(wx, wy, seed);
    let c = sq ? (mot > 0.7 ? '#18261f' : '#16231d') : (mot > 0.7 ? '#1e2f28' : '#1b2b25');
    if (vein.has(px0 + py * 16)) c = sq ? '#24342d' : '#2a3b33';
    if (mot > 0.992) c = '#4a5a50';
    // the star: eight points, bone and brass, inside two brass rings
    const star = 30 * (0.34 + 0.66 * Math.pow(Math.abs(Math.cos(a * 4)), 6)), star2 = 22 * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(a * 4)), 6));
    if (rr < star) c = Math.cos(a * 8) > 0 ? '#a8946a' : '#86744e';
    else if (rr < star2) c = '#5a4222';
    if (rr < 5) c = '#d8b25a';
    if (Math.abs(rr - 34) < 0.8 || Math.abs(rr - 37) < 0.6) c = '#b08a3e';
    else if (rr > 34 && rr < 37) c = '#0e1714';
    x.fillStyle = c; x.fillRect(wx, wy, 1, 1);
  }
  // grout between the squares, with a little light on the top edge
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(X, Y + 15, 16, 1); x.fillRect(X + 15, Y, 1, 16);
  x.fillStyle = 'rgba(200,230,210,0.05)'; x.fillRect(X, Y, 15, 1);
  // a brass border five pixels in from every wall, with a dot at each tile
  if (R) {
    x.fillStyle = '#8a6a2e';
    if (R.at(tx, ty - 1) === 1) { x.fillRect(X, Y + 7, 16, 1); x.fillStyle = '#d8b25a'; x.fillRect(X + 7, Y + 7, 1, 1); x.fillStyle = '#8a6a2e'; }
    if (R.at(tx, ty + 1) === 1) x.fillRect(X, Y + 10, 16, 1);
    if (R.at(tx - 1, ty) === 1) x.fillRect(X + 5, Y, 1, 16);
    if (R.at(tx + 1, ty) === 1) x.fillRect(X + 10, Y, 1, 16);
  }
}

// the puzzle room's walls: green silk with a gold damask, a gilt frieze, mahogany panels with brass bosses
function drawPuzzleWall(x, R, X, Y, tx, ty, seed) {
  const [w1, w2] = R.wall;
  x.fillStyle = w1; x.fillRect(X, Y, 16, 16);
  for (let i = 0; i < 16; i += 2) { x.fillStyle = 'rgba(120,200,170,0.05)'; x.fillRect(X + i, Y + 2, 1, 8); } // the sheen of silk
  // damask: a small gold flower in a lozenge, alternating
  const o = (tx % 2) * 8;
  x.fillStyle = w2; x.fillRect(X + ((3 + o) % 16), Y + 3, 3, 5); x.fillRect(X + ((2 + o) % 16), Y + 4, 5, 3);
  x.fillStyle = '#8a6a2e'; x.fillRect(X + ((4 + o) % 16), Y + 4, 1, 3); x.fillRect(X + ((3 + o) % 16), Y + 5, 3, 1);
  x.fillStyle = '#d8b25a'; x.fillRect(X + ((4 + o) % 16), Y + 5, 1, 1);
  // gilt frieze along the top
  x.fillStyle = '#6e5222'; x.fillRect(X, Y, 16, 2); x.fillStyle = '#d8b25a'; x.fillRect(X, Y + 1, 16, 1);
  for (let i = 1; i < 16; i += 4) { x.fillStyle = '#f3dc8e'; x.fillRect(X + i, Y + 1, 1, 1); }
  // mahogany wainscot with raised panels and a brass boss in each
  x.fillStyle = '#3a1a10'; x.fillRect(X, Y + 10, 16, 6);
  x.fillStyle = '#8a6a2e'; x.fillRect(X, Y + 10, 16, 1);
  x.fillStyle = '#5a2e1a'; x.fillRect(X + 1, Y + 12, 6, 3); x.fillRect(X + 9, Y + 12, 6, 3);
  x.fillStyle = '#6e3a22'; x.fillRect(X + 1, Y + 12, 6, 1); x.fillRect(X + 9, Y + 12, 6, 1);
  x.fillStyle = '#b08a3e'; x.fillRect(X + 3, Y + 13, 2, 1); x.fillRect(X + 11, Y + 13, 2, 1);
  x.fillStyle = '#0b0806'; x.fillRect(X, Y + 15, 16, 1);
  if (R.at(tx - 1, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(X, Y, 2, 16); }
  if (R.at(tx + 1, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(X + 14, Y, 2, 16); }
}

function drawDecal(x, d, floor) {
  const X = d.x, Y = d.y;
  if (d.k === 0) { x.fillStyle = 'rgba(190,180,160,0.07)'; x.fillRect(X, Y, 6, 2); x.fillRect(X + 2, Y - 1, 3, 4); } // dust drift
  else if (d.k === 1) { x.fillStyle = 'rgba(232,220,188,0.55)'; x.fillRect(X, Y, 3, 2); x.fillStyle = 'rgba(80,60,40,0.4)'; x.fillRect(X + 1, Y, 1, 1); } // paper scrap
  else if (d.k === 2) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(X, Y, 1, 1); x.fillRect(X + 1, Y + 1, 1, 1); x.fillRect(X + 2, Y + 1, 1, 1); x.fillRect(X + 3, Y + 2, 1, 1); } // crack
  else if (d.k === 3) { x.fillStyle = 'rgba(40,10,10,0.18)'; x.fillRect(X - 2, Y, 6, 3); x.fillRect(X - 1, Y - 1, 4, 5); } // old stain
  else if (d.k === 4) { x.fillStyle = 'rgba(232,220,188,0.25)'; x.fillRect(X, Y, 1, 1); x.fillRect(X + 3, Y + 2, 1, 1); } // grit
}

// underground: a face of rough slate-teal rock, stacked in uneven courses, roots hanging from the top
function drawRockFace(x, R, X, Y, tx, ty, seed) {
  const n = (a, b) => hash2(tx * 16 + a, ty * 16 + b, seed);
  const [w1, w2] = R.wall;
  x.fillStyle = w1; x.fillRect(X, Y, 16, 16);
  for (let row = 0; row < 4; row++) {
    const y0 = Y + row * 4, off = Math.floor(n(row, 1) * 8);
    for (let bx = -off; bx < 16; bx += 6 + Math.floor(n(bx + 20, row) * 4)) {
      const w = 5 + Math.floor(n(bx + 30, row) * 3);
      x.fillStyle = n(bx + 40, row) > 0.5 ? w2 : shade(w2, -0.12);
      x.fillRect(X + Math.max(0, bx), y0, Math.min(w, 16 - Math.max(0, bx)), 3);
      x.fillStyle = 'rgba(150,200,200,0.06)'; x.fillRect(X + Math.max(0, bx), y0, Math.min(w, 16 - Math.max(0, bx)), 1);
    }
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(X, y0 + 3, 16, 1);
  }
  if (n(3, 3) > 0.7) { x.fillStyle = '#3a3428'; const rx = X + Math.floor(n(4, 4) * 13); for (let i = 0; i < 6 + Math.floor(n(5, 5) * 5); i++) x.fillRect(rx + Math.round(Math.sin(i * 0.8) * 0.7), Y + i, 1, 1); } // a hanging root
  if (n(6, 6) > 0.82) { x.fillStyle = 'rgba(120,190,190,0.12)'; x.fillRect(X + Math.floor(n(7, 7) * 14), Y + 4, 1, 9); } // a seep of water
  x.fillStyle = '#060a0b'; x.fillRect(X, Y + 15, 16, 1);
  if (R.at(tx - 1, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(X, Y, 2, 16); }
  if (R.at(tx + 1, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(X + 14, Y, 2, 16); }
}

function drawWallTop(x, R, X, Y, tx, ty) {
  // the dark top of a wall: the ceiling line of the house
  const ug = R.type === 'under';
  x.fillStyle = ug ? '#070c0d' : '#0b0c16'; x.fillRect(X, Y, 16, 16);
  const at = R.at;
  x.fillStyle = ug ? '#101a1c' : '#16182a';
  if (!at(tx - 1, ty)) x.fillRect(X, Y, 2, 16);
  if (!at(tx + 1, ty)) x.fillRect(X + 14, Y, 2, 16);
  if (!at(tx, ty + 1)) x.fillRect(X, Y + 14, 16, 2);
  if (!at(tx, ty - 1)) x.fillRect(X, Y, 16, 2);
  x.fillStyle = R.trim;
  if (!at(tx - 1, ty)) x.fillRect(X, Y, 1, 16);
  if (!at(tx + 1, ty)) x.fillRect(X + 15, Y, 1, 16);
  if (!at(tx, ty + 1)) x.fillRect(X, Y + 15, 16, 1);
  if (!at(tx, ty - 1)) x.fillRect(X, Y, 16, 1);
}

function drawWallFace(x, R, X, Y, tx, ty, seed) {
  if (R.type === 'under') return drawRockFace(x, R, X, Y, tx, ty, seed);
  if (R.type === 'puzzle') return drawPuzzleWall(x, R, X, Y, tx, ty, seed);
  if (R.landmark) return drawLandmarkWall(x, R, X, Y, tx, ty, seed);
  if (R.spec && R.spec.boss === 'moth') return drawDampWall(x, R, X, Y, tx, ty, seed);
  // wallpaper above, wainscot panel below, crown moulding and skirting
  const [w1, w2] = R.wall;
  x.fillStyle = w1; x.fillRect(X, Y, 16, 16);
  // damask / stripe pattern
  const style = (seed >> 3) % 3;
  x.fillStyle = w2;
  if (style === 0) { // damask lozenge
    const o = (tx % 2) * 8;
    x.fillRect(X + ((4 + o) % 16), Y + 3, 1, 1); x.fillRect(X + ((3 + o) % 16), Y + 4, 3, 1); x.fillRect(X + ((4 + o) % 16), Y + 5, 1, 2);
    x.fillRect(X + ((2 + o) % 16), Y + 5, 1, 1); x.fillRect(X + ((6 + o) % 16), Y + 5, 1, 1);
  } else if (style === 1) { x.fillRect(X + 2, Y, 2, 10); x.fillRect(X + 10, Y, 2, 10); x.fillStyle = shade(w2, 0.1); x.fillRect(X + 6, Y, 1, 10); x.fillRect(X + 14, Y, 1, 10); }
  else { for (let i = 0; i < 4; i++) x.fillRect(X + i * 4 + 1, Y + 2 + (i % 2) * 4, 2, 2); }
  // water damage and peeling
  if (hash2(tx, ty, seed) > 0.8) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(X + 3, Y + 1, 3, 7); x.fillRect(X + 4, Y + 8, 1, 2); }
  if (hash2(tx, ty, seed + 1) > 0.88) { x.fillStyle = shade(w1, 0.25); x.fillRect(X + 9, Y + 2, 3, 1); x.fillRect(X + 11, Y + 3, 1, 2); }
  // crown moulding
  x.fillStyle = R.trim; x.fillRect(X, Y, 16, 1); x.fillStyle = shade(R.trim, 0.25); x.fillRect(X, Y + 1, 16, 1);
  // wainscot
  const wt = R.trim;
  x.fillStyle = shade(wt, -0.15); x.fillRect(X, Y + 10, 16, 6);
  x.fillStyle = shade(wt, 0.2); x.fillRect(X, Y + 10, 16, 1);
  x.fillStyle = shade(wt, -0.35); x.fillRect(X + 1, Y + 12, 6, 3); x.fillRect(X + 9, Y + 12, 6, 3);
  x.fillStyle = shade(wt, 0.05); x.fillRect(X + 1, Y + 12, 6, 1); x.fillRect(X + 9, Y + 12, 6, 1);
  x.fillStyle = '#0b0a10'; x.fillRect(X, Y + 15, 16, 1);
  // edges where the face meets a side wall
  if (R.at(tx - 1, ty) && !R.at(tx - 1, ty + 1)) { /* continuous */ }
  if (R.at(tx - 1, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(X, Y, 2, 16); }
  if (R.at(tx + 1, ty + 1)) { x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(X + 14, Y, 2, 16); }
}
