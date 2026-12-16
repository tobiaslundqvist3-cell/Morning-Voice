'use strict';
// ── Landmark rooms: a few rooms the house always builds the same way, drawn with more care than the rest.
// Each is a Resource or High Risk room with a fixed size, fixed doors, fixed furniture and fixed places
// where supplies, treasure and creatures turn up (what turns up still varies). They are dealt rarely and
// at most once an expedition. The map remembers them by name, so a second visit reads as the same room.

// furniture only landmark rooms use (drawn by LM_DRAW below)
Object.assign(FURN, {
  waxvat:      { w: 44, d: 20, h: 20, mat: 'stone' },
  dipframe:    { w: 30, d: 10, h: 26, mat: 'wood' },
  workbench:   { w: 56, d: 14, h: 12, mat: 'wood', top: true },
  candleshelf: { w: 28, d: 8,  h: 30, mat: 'wood', wall: true },
  sacks:       { w: 22, d: 12, h: 12, mat: 'cloth' },
  range:       { w: 48, d: 14, h: 18, mat: 'metal', wall: true },
  dresser:     { w: 30, d: 10, h: 32, mat: 'wood', wall: true },
  jarshelf:    { w: 28, d: 9,  h: 30, mat: 'wood', wall: true },
  butcherblock:{ w: 30, d: 16, h: 12, mat: 'wood', top: true },
  stage:       { w: 160, d: 30, h: 8, mat: 'metal' },
  seat:        { w: 10, d: 8,  h: 10, mat: 'cloth' },
  costumerack: { w: 26, d: 10, h: 24, mat: 'cloth' },
  fireplace:   { w: 40, d: 10, h: 28, mat: 'stone', wall: true },
  stuffedbear: { w: 20, d: 14, h: 36, mat: 'cloth' },
  displaycase: { w: 22, d: 12, h: 16, mat: 'glass', top: true },
  gunrack:     { w: 24, d: 8,  h: 26, mat: 'wood', wall: true },
  bearskin:    { w: 46, d: 30, h: 0,  mat: 'cloth', flat: true }
});

const T = TILE;
const LANDMARKS = {
  // ── Resource: a candle-maker's workshop. Warm, waxy, crowded with work; supplies everywhere.
  chandlery: {
    type: 'resource', name: 'The Chandlery', arch: 'cellar', w: 18, h: 14, ex: 9,
    exits: [['N', 4], ['N', 13], ['E', 7]], floor: 'brick', wall: ['#d8c8a8', '#c8b490'], trim: '#5a3a22', wallStyle: 'plaster',
    desc: 'Warm air and the smell of tallow. Somebody kept a candle-maker\'s shop in here, and kept it busy.', tag: 'Supplies', finds: ['torch', 'oil', 'stone', 'camphor'],
    furn: [
      ['waxvat', 116, 34, { glow: { r: 96, i: 0.95, flame: true, dy: 2 } }],
      ['candleshelf', 18, 33], ['candleshelf', 234, 33],
      ['dipframe', 22, 84], ['dipframe', 22, 128],
      ['workbench', 112, 116], ['chair', 98, 119], ['dipframe', 176, 84],
      ['sacks', 78, 150],
      ['barrel', 236, 156], ['barrel', 250, 168], ['barrel', 234, 182],
      ['crate', 26, 176], ['crate', 44, 184],
      ['candelabra', 200, 110, { lit: true }]
    ],
    torch: [[128, 118, 12], [150, 118, 12], [60, 176, 0], [212, 70, 0]], stone: [[96, 92], [180, 176]],
    small: [[32, 52, 0], [246, 52, 0], [222, 150, 0]], curio: [[170, 118, 12]],
    enemy: [[220, 80], [60, 100]], chest: [200, 186, 'red'], bell: [176, 150],
    traps: []
  },
  // ── Resource: the house's pantry, kept as if dinner were still served. Blue and white, copper and iron.
  pantry: {
    type: 'resource', name: 'The Silver Pantry', arch: 'dining', w: 16, h: 13, ex: 8,
    exits: [['N', 3], ['W', 6], ['E', 8]], floor: 'delft', wall: ['#b8d0c0', '#a8c4b2'], trim: '#2a4a7a', wallStyle: 'glazed',
    desc: 'Blue and white tiles, copper pans, a range still warm. The pantry is laid as if dinner were coming.', tag: 'Supplies', finds: ['torch', 'camphor', 'oil', 'locket'],
    furn: [
      ['range', 104, 34, { glow: { r: 80, i: 0.8, flame: true, dy: 6 } }],
      ['dresser', 176, 33], ['jarshelf', 78, 33],
      ['butcherblock', 106, 104],
      ['sacks', 208, 166], ['crate', 180, 176], ['crate', 222, 64],
      ['chair', 92, 110], ['chair', 140, 110],
      ['sidetable', 30, 150], ['candelabra', 34, 60, { lit: true }]
    ],
    torch: [[116, 108, 12], [228, 70, 13], [36, 154, 10]], stone: [[160, 150], [60, 90]],
    small: [[128, 110, 12], [190, 52, 0], [92, 50, 0], [228, 68, 13]], curio: [[100, 150, 0], [166, 64, 0]],
    enemy: [[200, 96], [40, 120]], chest: [196, 64, 'red'], bell: [52, 140],
    traps: []
  },
  // ── High Risk: a little theatre. A stage with its marionettes still hanging, and rows of seats facing it.
  theatre: {
    type: 'risk', name: 'The Puppet Theatre', arch: 'gallery', w: 18, h: 15, ex: 9,
    exits: [['N', 2], ['W', 9], ['E', 9]], floor: 'stageboards', wall: ['#4a1018', '#5e1820'], trim: '#8a6a2e', wallStyle: 'theatre',
    desc: 'Rows of red seats face a little stage. The puppets are still hanging, and the footlights are lit.', tag: 'Rare items', finds: ['wren', 'eye', 'astrolabe', 'key'],
    furn: [
      ['stage', 64, 50, { glow: { r: 70, i: 0.5, color: [255, 190, 120], dy: 26 } }],
      ...[0, 1, 2].flatMap(row => [0, 1, 2, 4, 5, 6].map(c => ['seat', 92 + c * 16, 100 + row * 24])),
      ['costumerack', 22, 112], ['costumerack', 236, 96],
      ['candelabra', 54, 94, { lit: true }], ['candelabra', 254, 56, { lit: true }]
    ],
    torch: [[70, 200, 0]], stone: [[250, 124]],
    small: [[40, 134, 0]], curio: [[100, 62, 8], [144, 62, 8], [188, 62, 8], [252, 204, 0]],
    enemy: [[110, 90], [180, 90], [70, 206], [250, 200]], chest: [32, 196, 'blue'], bell: [196, 170],
    traps: [[144, 172], [80, 196], [120, 204]]
  },
  // ── High Risk: a trophy room. A dying fire, a bear on its hind legs, glass cases of things that were alive.
  trophy: {
    type: 'risk', name: 'The Trophy Room', arch: 'study', w: 17, h: 14, ex: 8,
    exits: [['N', 3], ['N', 13], ['W', 8]], floor: 'parquet', wall: ['#1a2e22', '#22382a'], trim: '#4a2a14', wallStyle: 'lodge',
    desc: 'A low fire, glass cases, heads on the walls. A bear stands up in the corner and does not move. Mostly.', tag: 'Rare items', finds: ['astrolabe', 'eye', 'ember', 'locket'],
    furn: [
      ['bearskin', 112, 96],
      ['fireplace', 116, 33, { glow: { r: 84, i: 0.7, color: [255, 120, 60], flame: true, dy: 4 } }],
      ['stuffedbear', 166, 46],
      ['displaycase', 28, 80, { variant: 0 }], ['displaycase', 28, 166, { variant: 1 }], ['displaycase', 222, 96, { variant: 2 }],
      ['gunrack', 86, 33],
      ['armchair', 96, 64], ['armchair', 154, 74], ['sidetable', 196, 130],
      ['candelabra', 240, 100, { lit: true }]
    ],
    torch: [[204, 130, 10]], stone: [[70, 170]],
    small: [[204, 134, 10]], curio: [[38, 84, 16], [38, 170, 16], [232, 100, 16]],
    enemy: [[140, 120], [60, 196], [200, 196]], chest: [226, 170, 'blue'], bell: [70, 150],
    traps: [[120, 170], [180, 190]]
  }
};

// a landmark replaces an ordinary resource or risk card now and then; never twice an expedition
function maybeLandmark(c, d, r) {
  if (d < 2 || (c.type !== 'resource' && c.type !== 'risk')) return c;
  const seen = G.run.landmarks || (G.run.landmarks = []);
  const pool = Object.keys(LANDMARKS).filter(k => LANDMARKS[k].type === c.type && !seen.includes(k));
  if (!pool.length || !r.chance(0.06)) return c;
  const id = r.pick(pool), L = LANDMARKS[id];
  return Object.assign(c, { landmark: id, name: L.name, arch: L.arch });
}

// ── building one: the parts of Room() that differ ───────────────────────────────
function buildLandmark(R, spec, r, add) {
  const L = LANDMARKS[spec.landmark];
  R.landmark = spec.landmark;
  L.furn.forEach(([type, x, y, extra], i) => add(type, x, y, Object.assign({ keep: true, seed: 100 + i * 37 }, extra || {})));
}
function stockLandmark(R, spec, r) {
  const L = LANDMARKS[spec.landmark], d = spec.depth, risk = L.type === 'risk';
  const spots = (list, n) => r.shuffle(list.slice()).slice(0, n);
  for (const [x, y, z] of spots(L.torch, risk ? r.int(0, 1) : r.int(2, 3))) if (finds(r, 1)) addPickup(R, 'torch', r.int(3, 5), x, y, false, { z: z || 0 });
  for (const [x, y] of spots(L.stone, risk ? 1 : 2)) if (finds(r, 0.8)) addPickup(R, 'stone', r.int(3, 6), x, y, false);
  for (const [x, y, z] of spots(L.small, risk ? 1 : 2)) if (finds(r, 0.7)) addPickup(R, r.chance(0.5) ? 'oil' : 'camphor', 1, x, y, r.chance(0.4), { z: z || 0 });
  for (const [x, y, z] of spots(L.curio, risk ? r.int(2, 3) : r.int(0, 1))) {
    if (!finds(r, 1)) continue;
    const roll = r() + d * 0.035 + (risk ? 0.25 : 0);
    addPickup(R, roll > 1.05 ? 'astrolabe' : roll > 0.8 ? 'wren' : roll > 0.5 ? 'eye' : 'locket', 1, x, y, r.chance(0.4), { z: z || 0 });
  }
  const side = L.chest[0] < R.w * 8 ? 1 : -1, cx = L.chest[0] + 8;   // things of note are left beside the chest, toward the room
  if (spec.relic) addPickup(R, spec.relic, 1, cx + side * 22, L.chest[1] + 4, true);
  if (spec.weapon) addPickup(R, 'w_' + spec.weapon, 1, cx + side * 26, L.chest[1] - 8, false);
  if (spec.shard) addPickup(R, spec.shard, 1, cx + side * 36, L.chest[1] + 6, true);
  if (spec.page != null) { const [x, y, z] = r.pick(L.small); addPickup(R, 'page', 1, x + 6, y, true, { page: spec.page, z: z || 0 }); }
  // the chest is always in the same place; whether it is there at all is not
  if (finds(r, risk ? 0.8 : 0.55)) { const [cx, cy, tier] = L.chest; R.furn.push(makeFurn('lootchest', cx, cy, { keep: true, tier: risk && r.chance(0.3) ? 'gold' : tier, loot: chestLoot(risk && r.chance(0.3) ? 'gold' : tier, d, r), seed: 9 })); }
  if (d >= 3) for (const [x, y] of L.traps) if (r.chance(0.6)) R.traps.push({ x, y, revealed: false, sprung: false });
  (spec.enemies || []).forEach((e, i) => { const [x, y] = L.enemy[i % L.enemy.length]; R.spawns.push({ kind: e === 'mimic' ? 'hollowling' : e, x: x + (i >= L.enemy.length ? 10 : 0), y }); });
}

// ── floors ───────────────────────────────────────────────────────────────────────
const LM_FLOORS = {
  // herringbone brick, worn smooth, spattered with wax
  brick(x, X, Y, tx, ty, seed) {
    // bricks 8×4 laid in a herringbone of 2×2 blocks: each 8×8 block holds two bricks, turned against its neighbours
    for (let by = 0; by < 16; by += 8) for (let bx = 0; bx < 16; bx += 8) {
      const gx = (X + bx) >> 3, gy = (Y + by) >> 3, turned = (gx + gy) & 1;
      for (let k = 0; k < 2; k++) {
        const tone = hash2(gx * 2 + k, gy, seed), c = tone > 0.75 ? '#8e4430' : tone > 0.35 ? '#7e3a28' : '#733424';
        const rx = X + bx + (turned ? k * 4 : 0), ry = Y + by + (turned ? 0 : k * 4), rw = turned ? 4 : 8, rh = turned ? 8 : 4;
        x.fillStyle = c; x.fillRect(rx, ry, rw, rh);
        x.fillStyle = 'rgba(255,200,150,0.07)'; x.fillRect(rx, ry, rw, 1);
        x.fillStyle = '#56291c'; x.fillRect(rx + rw - 1, ry, 1, rh); x.fillRect(rx, ry + rh - 1, rw, 1);
      }
    }
    const n = (a) => hash2(tx * 7 + a, ty * 11 + a, seed);
    if (n(1) > 0.9) { x.fillStyle = 'rgba(240,226,180,0.7)'; const dx = X + 2 + Math.floor(n(2) * 10), dy = Y + 2 + Math.floor(n(3) * 10); x.fillRect(dx, dy, 3, 2); x.fillRect(dx + 1, dy + 2, 1, 1); } // a splash of spilt wax
  },
  // blue and white tin-glazed tiles, each with a little painted flower, a few cracked
  delft(x, X, Y, tx, ty, seed) {
    // soft white glaze, a quiet blue sprig in every other tile, small corner marks where four tiles meet
    const shadeT = hash2(tx, ty, seed) > 0.5 ? '#e6e3d6' : '#dedbcd';
    x.fillStyle = shadeT; x.fillRect(X, Y, 16, 16);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(X + 1, Y + 1, 14, 1); x.fillRect(X + 1, Y + 1, 1, 14);
    x.fillStyle = '#b8b6aa'; x.fillRect(X, Y + 15, 16, 1); x.fillRect(X + 15, Y, 1, 16);
    x.fillStyle = '#6a86b8'; x.fillRect(X, Y, 1, 1); x.fillRect(X + 1, Y, 1, 1); x.fillRect(X, Y + 1, 1, 1);
    if ((tx + ty) % 2 === 0) {
      x.fillStyle = '#5a78b0';
      const k = (tx * 3 + ty * 5) % 3;
      if (k === 0) { x.fillRect(X + 7, Y + 5, 2, 2); x.fillRect(X + 5, Y + 7, 2, 2); x.fillRect(X + 9, Y + 7, 2, 2); x.fillRect(X + 7, Y + 9, 2, 2); x.fillStyle = '#c8a050'; x.fillRect(X + 7, Y + 7, 2, 2); }
      else if (k === 1) { x.fillRect(X + 8, Y + 5, 1, 7); x.fillRect(X + 6, Y + 6, 2, 1); x.fillRect(X + 9, Y + 8, 2, 1); x.fillRect(X + 6, Y + 10, 2, 1); }
      else { x.fillRect(X + 5, Y + 10, 6, 1); x.fillRect(X + 6, Y + 9, 1, 1); x.fillRect(X + 9, Y + 8, 1, 2); x.fillRect(X + 7, Y + 6, 3, 2); x.fillRect(X + 10, Y + 5, 1, 1); }
    }
  },
  // stage-black boards, scuffed, with the house's red seeping up between them
  stageboards(x, X, Y, tx, ty, seed) {
    for (let by = 0; by < 16; by += 4) {
      const c = ['#2a1a16', '#301e18', '#26160f'][Math.floor(hash2(tx, ty * 4 + by, seed) * 3)];
      x.fillStyle = c; x.fillRect(X, Y + by, 16, 4);
      x.fillStyle = '#120a08'; x.fillRect(X, Y + by + 3, 16, 1);
      x.fillStyle = 'rgba(160,40,40,0.08)'; x.fillRect(X, Y + by + 2, 16, 1);
      const cut = Math.floor(hash2(tx + 9, ty * 4 + by, seed) * 16); x.fillStyle = '#120a08'; x.fillRect(X + cut, Y + by, 1, 3);
      x.fillStyle = 'rgba(255,220,200,0.04)'; x.fillRect(X, Y + by, 16, 1);
    }
  }
};

// ── walls (one 16×16 face tile) ──────────────────────────────────────────────────
const LM_WALLS = {
  // whitewashed plaster between dark timbers, sooted toward the ceiling
  plaster(x, R, X, Y, tx, ty) {
    x.fillStyle = '#d8c8a8'; x.fillRect(X, Y, 16, 16);
    for (let i = 0; i < 10; i++) { x.fillStyle = hash2(tx * 13 + i, ty, 5) > 0.5 ? '#ccbc9c' : '#e2d4b6'; x.fillRect(X + Math.floor(hash2(tx, i, 7) * 15), Y + 3 + Math.floor(hash2(i, tx, 9) * 9), 2, 1); }
    x.fillStyle = 'rgba(40,24,12,0.35)'; x.fillRect(X, Y, 16, 3); x.fillStyle = 'rgba(40,24,12,0.15)'; x.fillRect(X, Y + 3, 16, 2);
    x.fillStyle = '#4a2a18'; x.fillRect(X, Y, 16, 2);
    if (tx % 3 === 0) { x.fillStyle = '#5a3a22'; x.fillRect(X + 6, Y, 3, 16); x.fillStyle = '#3a2214'; x.fillRect(X + 8, Y, 1, 16); }
    if (tx % 6 === 1) { x.fillStyle = '#5a3a22'; for (let i = 0; i < 9; i++) x.fillRect(X + i + 2, Y + 2 + i, 2, 1); }
    x.fillStyle = '#4a2a18'; x.fillRect(X, Y + 13, 16, 3); x.fillStyle = '#6a4a2e'; x.fillRect(X, Y + 13, 16, 1);
  },
  // pale green glazed tiles over a band of blue, the kind that can be scrubbed
  glazed(x, R, X, Y, tx, ty) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      x.fillStyle = (i + j + tx) % 5 === 0 ? '#a8c4b2' : '#b8d0c0'; x.fillRect(X + i * 4, Y + j * 3, 4, 3);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(X + i * 4, Y + j * 3, 3, 1);
      x.fillStyle = '#7a9a88'; x.fillRect(X + i * 4 + 3, Y + j * 3, 1, 3); x.fillRect(X + i * 4, Y + j * 3 + 2, 4, 1);
    }
    x.fillStyle = '#2a4a7a'; x.fillRect(X, Y + 12, 16, 4); x.fillStyle = '#4a6aaa'; x.fillRect(X, Y + 12, 16, 1);
    x.fillStyle = '#e8e8e0'; for (let i = 1; i < 16; i += 4) x.fillRect(X + i, Y + 14, 2, 1);
    x.fillStyle = '#0a0a10'; x.fillRect(X, Y + 15, 16, 1);
  },
  // crimson damask, a gilt rail, gold stars painted on for the children
  theatre(x, R, X, Y, tx, ty) {
    x.fillStyle = '#4a1018'; x.fillRect(X, Y, 16, 16);
    const o = (tx % 2) * 8;
    x.fillStyle = '#5e1820'; x.fillRect(X + ((3 + o) % 16), Y + 2, 3, 6); x.fillRect(X + ((2 + o) % 16), Y + 4, 5, 2);
    if ((tx * 7) % 3 === 0) { x.fillStyle = '#d8b25a'; const sx = X + ((11 + o) % 16), sy = Y + 4; x.fillRect(sx, sy - 1, 1, 3); x.fillRect(sx - 1, sy, 3, 1); }
    x.fillStyle = '#8a6a2e'; x.fillRect(X, Y, 16, 1); x.fillStyle = '#d8b25a'; x.fillRect(X, Y + 9, 16, 1);
    x.fillStyle = '#2a080c'; x.fillRect(X, Y + 10, 16, 6); x.fillStyle = '#3a0e14'; x.fillRect(X + 1, Y + 11, 6, 3); x.fillRect(X + 9, Y + 11, 6, 3);
    x.fillStyle = '#0a0406'; x.fillRect(X, Y + 15, 16, 1);
  },
  // dark green paper above oak panelling, the colour of a shooting lodge
  lodge(x, R, X, Y, tx, ty) {
    x.fillStyle = '#1a2e22'; x.fillRect(X, Y, 16, 16);
    for (let i = 0; i < 16; i += 4) { x.fillStyle = '#22382a'; x.fillRect(X + i + 1, Y + 1, 1, 7); }
    x.fillStyle = '#6e5222'; x.fillRect(X, Y, 16, 1);
    x.fillStyle = '#4a2a14'; x.fillRect(X, Y + 8, 16, 8); x.fillStyle = '#6a3e1e'; x.fillRect(X, Y + 8, 16, 1);
    x.fillStyle = '#3a2010'; x.fillRect(X + 1, Y + 10, 6, 4); x.fillRect(X + 9, Y + 10, 6, 4);
    x.fillStyle = '#5a341a'; x.fillRect(X + 1, Y + 10, 6, 1); x.fillRect(X + 9, Y + 10, 6, 1);
    x.fillStyle = '#0a0806'; x.fillRect(X, Y + 15, 16, 1);
  }
};
function drawLandmarkWall(x, R, X, Y, tx, ty, seed) {
  const L = LANDMARKS[R.landmark];
  LM_WALLS[L.wallStyle](x, R, X, Y, tx, ty);
}

// ── things painted into the room's background after the walls: wall hangings, a runner, soot ──
const LM_OVERLAY = {
  chandlery(x, R) {
    // strings of finished candles hung along the north wall, a soot bloom above the vat
    for (const sx of [56, 88, 176, 200]) { x.fillStyle = '#3a2a1a'; x.fillRect(sx - 6, 20, 16, 1); for (let i = 0; i < 5; i++) { const c = ['#efe6cf', '#c84a3a', '#efe6cf', '#5a8a4a', '#efe6cf'][i]; x.fillStyle = '#3a2a1a'; x.fillRect(sx - 5 + i * 3, 21, 1, 2); x.fillStyle = c; x.fillRect(sx - 5 + i * 3, 23, 1, 5 + (i % 2)); } }
    const g = x.createRadialGradient(138, 20, 2, 138, 20, 30); g.addColorStop(0, 'rgba(20,12,8,0.55)'); g.addColorStop(1, 'rgba(20,12,8,0)'); x.fillStyle = g; x.fillRect(100, 0, 76, 40);
    // a drift of wax shavings under the bench and a trail to the vat
    for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(246,234,196,0.8)'; x.fillRect(118 + hash2(i, 1, 3) * 52, 133 + hash2(i, 2, 3) * 8, 1 + (i % 3 === 0), 1); }
  },
  pantry(x, R) {
    // copper pans hanging from a rail on the north wall
    x.fillStyle = '#3a3a40'; x.fillRect(20, 19, 40, 1); x.fillRect(220, 19, 30, 1);
    for (const [px0, r0] of [[26, 4], [38, 5], [52, 3], [226, 4], [240, 5]]) {
      x.fillStyle = '#3a3a40'; x.fillRect(px0, 19, 1, 3);
      x.fillStyle = '#b8643a'; x.beginPath(); x.arc(px0, 22 + r0, r0, 0, TAU); x.fill();
      x.fillStyle = '#e8945a'; x.fillRect(px0 - r0 + 1, 22 + r0 - 1, 2, 1);
    }
    // a strip of runner from the door to the block
    for (let y = 124; y < R.h * T - 16; y++) { x.fillStyle = y % 6 < 3 ? 'rgba(122,34,40,0.55)' : 'rgba(150,50,52,0.55)'; x.fillRect(122, y, 12, 1); }
  },
  theatre(x, R) {
    // a red carpet down the aisle to the stage, gold edged
    for (let y = 68; y < R.h * T - 16; y++) { x.fillStyle = y % 8 < 4 ? '#6a1a22' : '#7a2228'; x.fillRect(138, y, 14, 1); x.fillStyle = '#b08a3e'; x.fillRect(137, y, 1, 1); x.fillRect(152, y, 1, 1); }
    // playbills pasted on the wall either side of the stage
    for (const [px0, c] of [[24, '#e8dcbc'], [240, '#d8c89c']]) { x.fillStyle = c; x.fillRect(px0, 17, 11, 13); x.fillStyle = '#7a2228'; x.fillRect(px0 + 1, 18, 9, 2); x.fillStyle = '#3a2a1a'; for (let i = 0; i < 4; i++) x.fillRect(px0 + 2, 22 + i * 2, 7 - (i % 2) * 2, 1); }
  },
  trophy(x, R) {
    // heads mounted along the north wall: a stag, a boar, crossed sabres, a fish in a case
    const stag = (sx) => { x.fillStyle = '#4a2a14'; x.fillRect(sx - 4, 20, 9, 8); x.fillStyle = '#7a5a3a'; x.fillRect(sx - 2, 18, 5, 8); x.fillRect(sx - 1, 26, 3, 2); x.fillStyle = '#0a0806'; x.fillRect(sx - 1, 21, 1, 1); x.fillRect(sx + 1, 21, 1, 1); x.fillStyle = '#d8c8a8'; for (const d0 of [-1, 1]) { for (let i = 0; i < 6; i++) x.fillRect(sx + d0 * (2 + i), 17 - i + (i > 3 ? 1 : 0), 1, 1); x.fillRect(sx + d0 * 4, 13, 1, 2); x.fillRect(sx + d0 * 6, 12, 1, 2); } };
    const boar = (sx) => { x.fillStyle = '#4a2a14'; x.fillRect(sx - 4, 20, 9, 8); x.fillStyle = '#3a2a22'; x.fillRect(sx - 3, 19, 7, 8); x.fillStyle = '#5a4434'; x.fillRect(sx - 1, 25, 3, 3); x.fillStyle = '#efe6cf'; x.fillRect(sx - 2, 26, 1, 2); x.fillRect(sx + 2, 26, 1, 2); x.fillStyle = '#c84a3a'; x.fillRect(sx - 2, 21, 1, 1); x.fillRect(sx + 2, 21, 1, 1); };
    stag(30); boar(62); stag(200); boar(250);
    x.fillStyle = '#a8b0b8'; for (let i = 0; i < 12; i++) { x.fillRect(214 + i, 16 + i, 1, 1); x.fillRect(225 - i, 16 + i, 1, 1); } x.fillStyle = '#d8b25a'; x.fillRect(213, 27, 3, 1); x.fillRect(224, 27, 3, 1);
  }
};

// ── furniture ────────────────────────────────────────────────────────────────────
const LM_DRAW = {
  waxvat(ctx, f, x, y, t) {
    const w = f.w, d = f.d;
    // a brick hearth, its firebox glowing, a copper vat of molten wax on top
    drawBox(ctx, x, y, w, d, 10, '#8a3e2a', '#6a2c1e');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) rect(ctx, x + j * 8 + (i % 2) * 4 - 2, y - 10 + d + 2 + i * 3, 1, 2, '#3a1c14');
    for (let i = 0; i < 3; i++) rect(ctx, x, y - 10 + d + 1 + i * 3, w, 1, '#3a1c14');
    const fx = x + w / 2 - 7, fy = y + d - 7;
    rect(ctx, fx, fy, 14, 7, '#140806'); rect(ctx, fx + 1, fy - 1, 12, 1, '#140806');
    for (let i = 0; i < 6; i++) px(ctx, fx + 2 + i * 2, fy + 5 - (i % 2), Math.sin(t * 6 + i) > 0 ? '#ffb050' : '#c8401a');
    drawFlame(ctx, fx + 5, fy + 4, 0.5, t, f.seed); drawFlame(ctx, fx + 9, fy + 4, 0.45, t, f.seed + 3);
    const cx = x + w / 2, cy = y - 10 + 6;
    ellipse(ctx, cx, cy + 4, 17, 8, '#7a3a1e'); ellipse(ctx, cx, cy + 2, 17, 8, '#b8643a');
    rect(ctx, cx - 14, cy + 2, 4, 3, '#e8945a'); rect(ctx, cx + 9, cy + 1, 2, 4, '#8a4626');
    ellipse(ctx, cx, cy - 3, 16, 6, '#d87a48'); ellipse(ctx, cx, cy - 3, 14, 5, '#f0d890'); ellipse(ctx, cx - 3, cy - 4, 6, 2, '#fff0c0');
    const b = (t * 1.3) % 1; px(ctx, cx + 4, cy - 3 - Math.round(b * 2), '#fff8e0');
    rect(ctx, cx + 6, cy - 12, 1, 9, P.wood3); rect(ctx, cx + 5, cy - 13, 3, 2, P.wood2);       // the ladle
    for (let i = 0; i < 3; i++) { const sy = (t * 10 + i * 7) % 18; ctx.globalAlpha = 0.25 * (1 - sy / 18); rect(ctx, cx - 6 + i * 5 + Math.round(Math.sin(t + i) * 1.5), cy - 8 - sy, 2, 2, '#e8e0d0'); } ctx.globalAlpha = 1;
  },
  dipframe(ctx, f, x, y, t) {
    const h = 24;
    rect(ctx, x + 1, y + f.d - 2, 3, 2, P.woodD); rect(ctx, x + f.w - 4, y + f.d - 2, 3, 2, P.woodD);
    rect(ctx, x + 2, y - h + f.d, 2, h, P.wood2); rect(ctx, x + f.w - 4, y - h + f.d, 2, h, P.wood2);
    rect(ctx, x, y - h + f.d - 1, f.w, 2, P.wood3); rect(ctx, x, y - h + f.d - 1, f.w, 1, P.wood4);
    for (let i = 0; i < 6; i++) {
      const sx = x + 5 + i * 4, len = 6 + ((i * 5 + f.seed) % 5), sw = Math.round(Math.sin(t * 1.2 + i) * 0.5);
      rect(ctx, sx + sw, y - h + f.d + 1, 1, 3, '#3a2a1a');
      rect(ctx, sx - 1 + sw, y - h + f.d + 4, 2, len, i % 3 === 1 ? '#e8dcbc' : '#f3ead2'); px(ctx, sx + sw, y - h + f.d + 4 + len, '#d8c8a8');
    }
  },
  workbench(ctx, f, x, y, t) {
    const w = f.w, d = f.d, vh = 8;
    rect(ctx, x + 2, y + d - 2, 3, 2, P.woodD); rect(ctx, x + w - 5, y + d - 2, 3, 2, P.woodD);
    drawBox(ctx, x, y, w, d, vh, '#8a6038', '#5a3a22', '#3a2214');
    for (let i = 4; i < w; i += 9) rect(ctx, x + i, y - vh + 1, 1, d - 2, '#7a5230');
    // candle moulds, a spool of wick, a knife, shavings
    for (let i = 0; i < 4; i++) { rect(ctx, x + 6 + i * 4, y - vh - 6, 3, 7, '#a8b0b8'); rect(ctx, x + 6 + i * 4, y - vh - 6, 3, 1, '#d8e0e8'); }
    ellipse(ctx, x + 32, y - vh + 4, 3, 3, '#e8dcbc'); px(ctx, x + 32, y - vh + 4, '#8a7a5a');
    rect(ctx, x + 40, y - vh + 6, 8, 1, '#c8d0d8'); rect(ctx, x + 47, y - vh + 6, 3, 1, P.wood2);
    for (let i = 0; i < 5; i++) px(ctx, x + 26 + i * 3, y - vh + 9 + (i % 2), '#f3ead2');
  },
  candleshelf(ctx, f, x, y, t) {
    const h = 28, top = y + f.d - h;
    rect(ctx, x, top, f.w, h, '#4a2a18'); rect(ctx, x + 1, top + 1, f.w - 2, h - 2, '#2a1810');
    for (let s = 0; s < 3; s++) {
      const sy = top + 2 + s * 9;
      for (let i = 0; i < 8; i++) { const c = ['#efe6cf', '#c84a3a', '#efe6cf', '#e8c860', '#5a8a4a', '#efe6cf', '#7a4a9a', '#efe6cf'][(i + s * 3 + f.seed) % 8]; const hh = 4 + ((i + s) % 3); rect(ctx, x + 2 + i * 3, sy + 7 - hh, 2, hh, c); }
      rect(ctx, x + 1, sy + 7, f.w - 2, 1, '#6a4a2e');
    }
  },
  sacks(ctx, f, x, y, t) {
    const sack = (sx, sy, w, h, c) => { ellipse(ctx, sx + w / 2, sy, w / 2, h / 2, c); rect(ctx, sx + w / 2 - 2, sy - h / 2 - 3, 4, 3, shade(c, -0.2)); rect(ctx, sx + w / 2 - 3, sy - h / 2 - 1, 6, 1, '#5a4430'); for (let i = 0; i < 3; i++) px(ctx, sx + 3 + i * 3, sy + (i % 2), shade(c, -0.15)); };
    sack(x, y + 4, 12, 12, '#a8906a'); sack(x + 10, y + 6, 12, 11, '#98805a'); sack(x + 5, y - 3, 11, 10, '#b8a07a');
    for (let i = 0; i < 4; i++) px(ctx, x + 2 + i * 4, y + f.d - 1, '#efe6cf');
  },
  range(ctx, f, x, y, t) {
    const w = f.w, d = f.d, vh = 12;
    rect(ctx, x + w / 2 - 3, y - vh - 24, 6, 24, '#2a2a30'); rect(ctx, x + w / 2 - 3, y - vh - 24, 1, 24, '#4a4a54');   // the flue
    drawBox(ctx, x, y, w, d, vh, '#3a3a42', '#1e1e24', '#5a5a64');
    rect(ctx, x, y - vh + d, w, 1, '#b08a3e');
    for (const ox of [3, w - 17]) { rect(ctx, ox + x, y - vh + d + 2, 14, 8, '#16161a'); rect(ctx, ox + x + 1, y - vh + d + 3, 12, 6, '#26262c'); rect(ctx, ox + x + 5, y - vh + d + 5, 4, 1, '#d8b25a'); }
    const fx = x + w / 2 - 4, fy = y - vh + d + 3;
    rect(ctx, fx, fy, 8, 7, '#0a0606'); for (let i = 0; i < 3; i++) rect(ctx, fx + 1 + i * 3, fy + 1, 1, 5, '#2a2a30');
    for (let i = 0; i < 3; i++) px(ctx, fx + 2 + i * 2, fy + 5, Math.sin(t * 5 + i) > 0 ? '#ffb050' : '#c8401a');
    // pots on the hob: a copper pan and a kettle with steam
    ellipse(ctx, x + 12, y - vh + 4, 7, 3, '#7a3a1e'); ellipse(ctx, x + 12, y - vh + 3, 7, 3, '#b8643a'); ellipse(ctx, x + 12, y - vh + 3, 5, 2, '#5a2a14'); rect(ctx, x + 18, y - vh + 3, 6, 1, '#8a4626');
    ellipse(ctx, x + w - 12, y - vh + 1, 5, 5, '#8a8a94'); rect(ctx, x + w - 15, y - vh - 4, 6, 1, '#5a5a64'); rect(ctx, x + w - 7, y - vh - 1, 4, 1, '#8a8a94');
    for (let i = 0; i < 2; i++) { const s = (t * 8 + i * 9) % 16; ctx.globalAlpha = 0.3 * (1 - s / 16); rect(ctx, x + w - 4 + Math.round(Math.sin(t * 2 + i) * 1.5), y - vh - 3 - s, 2, 2, '#e8e8f0'); } ctx.globalAlpha = 1;
  },
  dresser(ctx, f, x, y, t) {
    const h = 30, top = y + f.d - h;
    rect(ctx, x, top + 14, f.w, 16, '#5a3a22'); rect(ctx, x, top + 14, f.w, 1, '#8a6038');
    for (const ox of [2, 16]) { rect(ctx, x + ox, top + 17, 12, 11, '#4a2e1a'); px(ctx, x + ox + 6, top + 22, '#d8b25a'); }
    rect(ctx, x + 1, top, f.w - 2, 14, '#3a2214'); rect(ctx, x - 1, top - 2, f.w + 2, 2, '#6a4a2e');
    for (let s = 0; s < 2; s++) { rect(ctx, x + 1, top + 6 + s * 7, f.w - 2, 1, '#6a4a2e'); for (let i = 0; i < 4; i++) { const px0 = x + 3 + i * 7, py0 = top + 1 + s * 7; ellipse(ctx, px0 + 2, py0 + 2, 3, 3, '#e8e8e0'); ellipse(ctx, px0 + 2, py0 + 2, 2, 2, '#3a5a9a'); px(ctx, px0 + 2, py0 + 2, '#e8e8e0'); } }
    for (let i = 0; i < 3; i++) { rect(ctx, x + 6 + i * 9, top + 13, 3, 3, ['#e8e8e0', '#3a5a9a', '#e8e8e0'][i]); }
  },
  jarshelf(ctx, f, x, y, t) {
    const h = 28, top = y + f.d - h;
    rect(ctx, x, top, f.w, h, '#5a3a22'); rect(ctx, x + 1, top + 1, f.w - 2, h - 2, '#2a1810');
    for (let s = 0; s < 3; s++) {
      const sy = top + 2 + s * 9;
      for (let i = 0; i < 5; i++) { const c = ['#c84a3a', '#e8a040', '#6a9a4a', '#8a3a6a', '#d8c870'][(i + s * 2) % 5]; rect(ctx, x + 2 + i * 5, sy + 2, 4, 5, c); rect(ctx, x + 2 + i * 5, sy + 1, 4, 1, '#e8dcbc'); px(ctx, x + 3 + i * 5, sy + 4, '#efe6cf'); rect(ctx, x + 2 + i * 5, sy + 3, 1, 3, 'rgba(255,255,255,0.3)'); }
      rect(ctx, x + 1, sy + 7, f.w - 2, 1, '#8a6038');
    }
  },
  butcherblock(ctx, f, x, y, t) {
    const w = f.w, d = f.d, vh = 8;
    for (const [lx, ly] of [[2, d - 2], [w - 5, d - 2]]) rect(ctx, x + lx, y + ly, 3, 2, P.woodD);
    drawBox(ctx, x, y, w, d, vh, '#b08a5a', '#7a5a3a', '#4a3420');
    for (let i = 3; i < w; i += 5) rect(ctx, x + i, y - vh + 1, 1, d - 2, '#a07a4a');
    rect(ctx, x + 4, y - vh + 4, 9, 4, '#c8963a'); rect(ctx, x + 4, y - vh + 4, 9, 1, '#e8b860'); for (let i = 0; i < 3; i++) px(ctx, x + 6 + i * 3, y - vh + 5, '#a8762a');   // a loaf
    rect(ctx, x + 18, y - vh + 3, 7, 1, '#c8d0d8'); rect(ctx, x + 18, y - vh + 4, 7, 2, '#a8b0b8'); rect(ctx, x + 25, y - vh + 4, 3, 1, P.woodD); // a cleaver
    ellipse(ctx, x + 22, y - vh + 10, 2, 2, '#c8a050'); ellipse(ctx, x + 26, y - vh + 11, 2, 2, '#b88a40');           // onions
  },
  stage(ctx, f, x, y, t) {
    const w = f.w, d = f.d, vh = 6;
    // the backdrop: a painted night, a moon, two cut-out trees
    rect(ctx, x + 10, y - 38, w - 20, 36, '#16183a'); for (let i = 0; i < 14; i++) px(ctx, x + 14 + ((i * 37) % (w - 28)), y - 36 + ((i * 13) % 20), '#8a8ab0');
    ellipse(ctx, x + w - 40, y - 30, 7, 7, '#e8e4cf'); ellipse(ctx, x + w - 37, y - 32, 6, 6, '#16183a');
    for (const tx0 of [x + 26, x + 50]) { rect(ctx, tx0, y - 22, 3, 20, '#0a0c1a'); ellipse(ctx, tx0 + 1, y - 26, 8, 7, '#0a0c1a'); }
    // the boards and a gilt-edged apron
    drawBox(ctx, x, y, w, d, vh, '#4a2a1a', '#2a1410', '#d8b25a');
    for (let i = 0; i < w; i += 7) rect(ctx, x + i, y - vh, 1, d, '#3a2014');
    for (let i = 0; i < w; i += 10) { rect(ctx, x + i + 2, y - vh + d + 2, 5, 3, '#7a2228'); px(ctx, x + i + 4, y - vh + d + 3, '#d8b25a'); }
    // footlights: tin cups with low flames along the front
    for (let i = 0; i < 8; i++) { const lx = x + 14 + i * 19; rect(ctx, lx - 2, y - vh + d - 3, 5, 2, '#8a8a94'); drawFlame(ctx, lx, y - vh + d - 3, 0.35, t, f.seed + i); }
    // three marionettes hang from the fly bar, turning slowly on their strings
    rect(ctx, x + 20, y - 42, w - 40, 2, '#3a2214');
    [[x + 54, '#8a2a3a', 0], [x + 80, '#2a4a6a', 1.7], [x + 106, '#3a6a3a', 3.1]].forEach(([mx, c, ph], i) => {
      const sw = Math.round(Math.sin(t * 0.7 + ph) * 2), by = y - 22 + Math.round(Math.sin(t * 0.9 + ph) * 1);
      for (const sx of [-3, 0, 3]) { ctx.strokeStyle = 'rgba(220,210,190,0.35)'; ctx.beginPath(); ctx.moveTo(mx + sx * 2, y - 40); ctx.lineTo(mx + sw + sx, by - 5); ctx.stroke(); }
      ellipse(ctx, mx + sw, by - 6, 3, 3, '#e8d8c0'); px(ctx, mx + sw - 1, by - 6, '#1a1010'); px(ctx, mx + sw + 1, by - 6, '#1a1010'); rect(ctx, mx + sw - 1, by - 4, 3, 1, '#c84a3a');
      rect(ctx, mx + sw - 3, by - 3, 7, 8, c); rect(ctx, mx + sw - 5, by - 2, 2, 6, c); rect(ctx, mx + sw + 4, by - 2, 2, 6, c);
      rect(ctx, mx + sw - 2, by + 5, 2, 6, '#2a2020'); rect(ctx, mx + sw + 1, by + 5, 2, 5 + (i % 2), '#2a2020');
    });
    // the curtains, gathered at each side, and a valance across the top
    for (const [cx0, dir] of [[x, 1], [x + w - 14, -1]]) {
      for (let i = 0; i < 14; i++) { const fold = i % 4; rect(ctx, cx0 + i, y - 44, 1, 44 + vh - (dir > 0 ? i : 13 - i) * 0.6, fold === 0 ? '#9a2a32' : fold === 3 ? '#4a0e14' : '#7a1a22'); }
      rect(ctx, cx0 + (dir > 0 ? 6 : 2), y - 20, 6, 2, '#d8b25a');
    }
    rect(ctx, x, y - 48, w, 7, '#7a1a22'); for (let i = 0; i < w; i += 8) { rect(ctx, x + i, y - 41, 8, 2, '#5a0e16'); px(ctx, x + i + 4, y - 40, '#d8b25a'); }
    rect(ctx, x, y - 48, w, 1, '#d8b25a');
  },
  seat(ctx, f, x, y, t) {
    rect(ctx, x + 1, y + f.d - 2, 2, 2, '#2a1410'); rect(ctx, x + f.w - 3, y + f.d - 2, 2, 2, '#2a1410');
    rect(ctx, x, y - 4, f.w, 7, '#7a1a22'); rect(ctx, x + 1, y - 3, f.w - 2, 1, '#9a2a32');
    rect(ctx, x, y - 10, f.w, 7, '#6a141c'); rect(ctx, x, y - 10, f.w, 1, '#d8b25a'); rect(ctx, x + 2, y - 8, f.w - 4, 4, '#7a1a22');
  },
  costumerack(ctx, f, x, y, t) {
    rect(ctx, x + 1, y + f.d - 2, 3, 2, '#3a3a40'); rect(ctx, x + f.w - 4, y + f.d - 2, 3, 2, '#3a3a40');
    rect(ctx, x + 2, y - 18, 1, 18 + f.d, '#5a5a64'); rect(ctx, x + f.w - 3, y - 18, 1, 18 + f.d, '#5a5a64'); rect(ctx, x + 1, y - 18, f.w - 2, 1, '#8a8a94');
    const cols = [['#2a4a8a', '#d8b25a'], ['#c84a3a', '#efe6cf'], ['#3a6a3a', '#d8b25a'], ['#e8e0cc', '#7a1a22'], ['#5a2a6a', '#d8b25a']];
    cols.forEach(([c, trim], i) => { const sw = Math.round(Math.sin(t * 0.6 + i) * 0.5); rect(ctx, x + 4 + i * 4 + sw, y - 17, 4, 15 + (i % 2) * 2, c); rect(ctx, x + 4 + i * 4 + sw, y - 17, 4, 1, trim); });
    ellipse(ctx, x + f.w - 6, y - 20, 3, 3, '#efe6cf'); px(ctx, x + f.w - 7, y - 21, '#1a1010'); px(ctx, x + f.w - 5, y - 21, '#1a1010'); // a mask on the post
  },
  fireplace(ctx, f, x, y, t) {
    const w = f.w, h = 26, top = y + f.d - h;
    rect(ctx, x, top, w, h, '#6a6a70'); rect(ctx, x, top, w, 1, '#8a8a94');
    for (let i = 0; i < 4; i++) rect(ctx, x, top + 6 + i * 5, w, 1, '#4a4a52');
    rect(ctx, x - 2, top - 3, w + 4, 3, '#4a2a14'); rect(ctx, x - 2, top - 3, w + 4, 1, '#6a3e1e');           // the mantel
    rect(ctx, x + 4, top - 8, 4, 5, '#d8b25a'); rect(ctx, x + w - 8, top - 6, 2, 3, P.paper); cardCandle(ctx, x + w - 8, top - 9, t, 2); // a clock and a candle
    rect(ctx, x + 16, top - 9, 8, 6, '#4a2a14'); ellipse(ctx, x + 20, top - 7, 2, 2, '#efe6cf');
    const ox = x + 8, oy = top + 8;
    rect(ctx, ox, oy, w - 16, h - 8, '#0a0606'); rect(ctx, ox + 1, oy - 1, w - 18, 1, '#0a0606');
    for (let i = 0; i < 7; i++) { const g = Math.sin(t * 2.3 + i * 1.7); px(ctx, ox + 2 + i * 3, oy + h - 11 - (i % 2), g > 0.3 ? '#ff7a30' : g > -0.4 ? '#a8301a' : '#3a1008'); }
    rect(ctx, ox + 2, oy + h - 10, w - 20, 1, '#2a2a30');
    drawFlame(ctx, ox + (w - 16) / 2 - 4, oy + h - 11, 0.6, t, f.seed); drawFlame(ctx, ox + (w - 16) / 2 + 3, oy + h - 11, 0.75, t, f.seed + 4); drawFlame(ctx, ox + (w - 16) / 2 + 8, oy + h - 11, 0.5, t, f.seed + 9);
  },
  stuffedbear(ctx, f, x, y, t) {
    const cx = x + f.w / 2;
    rect(ctx, x, y + f.d - 4, f.w, 4, '#3a2214'); rect(ctx, x, y + f.d - 4, f.w, 1, '#d8b25a');                 // the plinth
    rect(ctx, cx - 6, y - 2, 4, 8, '#4a2e1e'); rect(ctx, cx + 2, y - 2, 4, 8, '#4a2e1e');                        // legs
    ellipse(ctx, cx, y - 12, 8, 12, '#5a3a26'); ellipse(ctx, cx, y - 10, 5, 8, '#6a4a32');                         // body
    rect(ctx, cx - 12, y - 24, 5, 10, '#5a3a26'); rect(ctx, cx + 7, y - 24, 5, 10, '#5a3a26');                   // arms raised
    for (let i = 0; i < 3; i++) { px(ctx, cx - 12 + i * 2, y - 26, '#efe6cf'); px(ctx, cx + 7 + i * 2, y - 26, '#efe6cf'); }
    ellipse(ctx, cx, y - 28, 6, 5, '#5a3a26'); ellipse(ctx, cx - 5, y - 32, 2, 2, '#4a2e1e'); ellipse(ctx, cx + 5, y - 32, 2, 2, '#4a2e1e');
    rect(ctx, cx - 2, y - 26, 5, 3, '#7a5a42'); px(ctx, cx, y - 26, '#0a0606'); rect(ctx, cx - 1, y - 24, 3, 1, '#c84a3a');
    const glint = Math.sin(t * 1.3) > 0.85;
    px(ctx, cx - 2, y - 29, glint ? '#ffe0a0' : '#c84a3a'); px(ctx, cx + 2, y - 29, glint ? '#ffe0a0' : '#c84a3a');   // glass eyes
  },
  displaycase(ctx, f, x, y, t) {
    const w = f.w, d = f.d, vh = 6;
    drawBox(ctx, x, y, w, d, vh, '#4a2a14', '#3a2010', '#d8b25a');
    const gx = x + 1, gy = y - vh - 12, gw = w - 2, gh = 13;
    // the exhibit, then the glass in front of it
    if (f.variant === 0) { rect(ctx, gx + 4, gy + 10, 12, 1, '#5a3a22'); rect(ctx, gx + 6, gy + 5, 6, 5, '#3a6a8a'); rect(ctx, gx + 11, gy + 4, 3, 3, '#3a6a8a'); px(ctx, gx + 13, gy + 5, '#e8c860'); rect(ctx, gx + 5, gy + 6, 2, 3, '#e8e0cc'); } // a kingfisher on a branch
    else if (f.variant === 1) { ellipse(ctx, gx + gw / 2, gy + 8, 4, 5, '#efe6cf'); for (let i = 0; i < 4; i++) px(ctx, gx + gw / 2 - 2 + i, gy + 6 + (i % 2) * 3, '#8a7a5a'); rect(ctx, gx + gw / 2 - 5, gy + 12, 10, 1, '#7a2228'); } // a speckled egg on velvet
    else { ellipse(ctx, gx + gw / 2, gy + 7, 5, 4, '#e8e0cc'); px(ctx, gx + gw / 2 - 2, gy + 7, '#1a1010'); px(ctx, gx + gw / 2 + 2, gy + 7, '#1a1010'); rect(ctx, gx + gw / 2 - 2, gy + 10, 5, 2, '#d8d0bc'); for (let i = 0; i < 3; i++) px(ctx, gx + gw / 2 - 1 + i, gy + 11, '#3a3030'); } // a small skull
    ctx.fillStyle = 'rgba(180,220,230,0.16)'; ctx.fillRect(gx, gy, gw, gh);
    rect(ctx, gx, gy, gw, 1, '#d8e8f0'); rect(ctx, gx, gy, 1, gh, 'rgba(220,240,250,0.5)'); rect(ctx, gx + gw - 1, gy, 1, gh, 'rgba(220,240,250,0.3)');
    if (Math.sin(t * 0.8 + f.seed) > 0.9) { px(ctx, gx + 3, gy + 2, '#fff'); px(ctx, gx + 4, gy + 3, '#fff'); }
  },
  gunrack(ctx, f, x, y, t) {
    const h = 26, top = y + f.d - h;
    rect(ctx, x, top + 2, f.w, 3, '#4a2a14'); rect(ctx, x, top + h - 6, f.w, 4, '#4a2a14');
    for (let i = 0; i < 4; i++) { const gx = x + 3 + i * 5; rect(ctx, gx, top, 2, h - 4, '#2a2a30'); rect(ctx, gx, top + h - 10, 2, 7, '#6a3e1e'); px(ctx, gx, top, '#8a8a94'); }
    rect(ctx, x + f.w - 4, top + 8, 3, 6, '#e8dcbc'); rect(ctx, x + f.w - 3, top + 14, 1, 2, '#d8b25a'); // a powder horn
  },
  bearskin(ctx, f, x, y, t) {
    const cx = x + f.w / 2, cy = y + f.d / 2 + 2;
    const fur = '#4a3020', furL = '#5a3c28';
    ellipse(ctx, cx, cy, 15, 10, fur);
    for (const [lx, ly] of [[-17, -8], [13, -8], [-17, 6], [13, 6]]) { rect(ctx, cx + lx, cy + ly, 5, 4, fur); for (let i = 0; i < 3; i++) px(ctx, cx + lx + (lx < 0 ? 0 : 4) + (lx < 0 ? -1 : 1), cy + ly + i, '#e8dcbc'); }
    ellipse(ctx, cx - 2, cy - 2, 9, 5, furL);
    ellipse(ctx, cx, cy - 13, 6, 5, fur); ellipse(ctx, cx - 5, cy - 17, 2, 2, fur); ellipse(ctx, cx + 5, cy - 17, 2, 2, fur);
    rect(ctx, cx - 2, cy - 11, 5, 3, '#6a4a32'); px(ctx, cx, cy - 11, '#0a0606'); px(ctx, cx - 2, cy - 14, '#c84a3a'); px(ctx, cx + 2, cy - 14, '#c84a3a');
    for (let i = 0; i < 3; i++) px(ctx, cx - 1 + i, cy - 9, '#efe6cf');
    if (f.burning || f.charred) { ctx.fillStyle = 'rgba(15,8,6,0.6)'; ctx.fillRect(x, y, f.w, f.d); }
  }
};

// ── the door card's picture: the room's wall and floor, and its key pieces, drawn with the same hand ──
function drawLandmarkCard(ctx, c, x, y, w, h, r, t) {
  const L = LANDMARKS[c.landmark], wh = Math.round(h * 0.42);
  // wall: tile the wall style along the top band
  const fakeR = { at: () => 0, landmark: c.landmark };
  for (let tx = 0; tx * 16 < w; tx++) for (let ty = 0; ty * 16 < wh; ty++) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, wh); ctx.clip(); LM_WALLS[L.wallStyle](ctx, fakeR, x + tx * 16, y + wh - 16 - ty * 16, tx, 1); ctx.restore(); }
  // floor
  ctx.save(); ctx.beginPath(); ctx.rect(x, y + wh, w, h - wh); ctx.clip();
  for (let tx = 0; tx * 16 < w; tx++) for (let ty = 0; ty * 16 < h - wh + 16; ty++) {
    const X = x + tx * 16, Y = y + wh + ty * 16;
    if (LM_FLOORS[L.floor]) LM_FLOORS[L.floor](ctx, X, Y, tx, ty, 77); else drawFloorTile(ctx, L.floor, X, Y, tx, ty, 77);
  }
  ctx.restore();
  const fl = y + wh, mk = (type, extra) => Object.assign(makeFurn(type, 0, 0, extra), { seed: 5 });
  const put = (type, fx, fy, extra) => { const f = mk(type, extra); if (LM_DRAW[type]) LM_DRAW[type](ctx, f, Math.round(fx), Math.round(fy), t); else drawFurn(ctx, f, Math.round(fx), Math.round(fy), t); };
  let lx = x + w / 2, ly = fl + 10, rgb = '240,168,74';
  if (c.landmark === 'chandlery') {
    put('candleshelf', x + 2, fl - 7); put('candleshelf', x + w - 30, fl - 7);
    put('waxvat', x + w / 2 - 22, fl + 2); put('dipframe', x + 4, fl + 40); put('workbench', x + w / 2 - 20, fl + 44); put('barrel', x + w - 16, fl + 44); put('sacks', x + w - 30, fl + 52);
    ly = fl + 12;
  } else if (c.landmark === 'pantry') {
    put('jarshelf', x + 2, fl - 7); put('dresser', x + w - 32, fl - 8); put('range', x + w / 2 - 22, fl + 2); put('butcherblock', x + w / 2 - 15, fl + 36); put('sacks', x + 4, fl + 46); put('crate', x + w - 18, fl + 46);
    ly = fl + 8;
  } else if (c.landmark === 'theatre') {
    put('stage', x - 39, fl + 12);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) if (i !== 3) put('seat', x + 6 + i * 13, fl + 38 + row * 14);
    lx = x + w / 2; ly = fl + 4; rgb = '255,200,140';
  } else {
    put('fireplace', x + w / 2 - 20, fl - 2); put('stuffedbear', x + w - 24, fl + 8); put('gunrack', x + 4, fl - 8); put('bearskin', x + w / 2 - 23, fl + 26); put('displaycase', x + 4, fl + 42, { variant: 0 }); put('armchair', x + w / 2 + 8, fl + 46);
    ly = fl + 4; rgb = '255,120,60';
  }
  cardDark(ctx, x, y, w, h, lx, ly, 72, c.type === 'risk' ? 0.8 : 0.55, c.type === 'risk' ? '16,2,4' : null);
  cardGlow(ctx, x, y, w, h, lx, ly, 40, rgb, 0.3);
  if (c.type === 'risk') { cardEyes(ctx, x + 10, y + h - 30, t, 1); cardEyes(ctx, x + w - 14, y + h - 16, t, 3); }
}
