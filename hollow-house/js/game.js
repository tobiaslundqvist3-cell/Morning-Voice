'use strict';
// ── The Hollow House · game flow, input, rendering and HUD ──────────────────────

// ── persistent save: knowledge is never lost ────────────────────────────────────
const SAVE_KEY = 'hollowhouse.save.v1';
function defaultSave() {
  return { funding: 0, upgrades: {}, weapons: ['knife'], relics: [], shards: [], truenorth: false, equip: { weapon: 'knife', relic: null },
    journal: { pages: [], beasts: {}, clues: {}, learned: {}, entries: [] }, map: { nodes: {}, edges: [] },
    runs: 0, deaths: 0, extractions: 0, deepest: 0, bossDown: 0, vaneDown: false, hints: {}, sound: true, totalFunding: 0 };
}
let S = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.journal) return Object.assign(defaultSave(), s); } catch (e) {} return defaultSave(); })();
function save() { if (G.trialSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

// observations Elias writes down when he learns how the house works
const OBS = {
  fire: 'A torch laid against wood or cloth will set it burning, given a few seconds. Several torches together catch faster. Burning furniture lights a room better than any torch, for a while.',
  combo_wave: 'Swung through a flame, the sabre drags the fire along with it in a low wave. It sets alight whatever it crosses.',
  combo_stone: 'A flint fired through a flame comes out burning. It hits harder and sets alight what it strikes.',
  combo_poker: 'Leave the poker in a fire for a moment and the iron holds the heat. Its blows then set creatures burning.',
  oil: 'Lamp oil makes a slick that waits for a spark. Furniture splashed with oil catches three times as fast.',
  lure: 'Lamp moths prefer the brightest flame. A torch thrown aside keeps them busy; a fire kills them.',
  snuffer: 'The Snuffer walks to the nearest flame. It will not cross a real blaze.',
  lintel_front: 'The Doorwarden\'s face is stone. Blows from the front glance off. Its back is timber.',
  curator_light: 'Blows pass through the Curator\'s shroud unless it stands in strong light.',
  curator_shroud: 'Fire on the Curator\'s shroud burns it away, and then it can be harmed anywhere.',
  moth_reach: 'The Moth Lord keeps above the reach of any blade. A stone from the sling still finds him.',
  moth_lure: 'The Moth Lord cannot keep away from a lit pillar. He comes down to it and hangs there, low enough to strike, until he beats it out.',
  moth_fire: 'Fire on the Moth Lord\'s wings drives him off, shrieking, until it goes out.',
  moth_gust: 'His wings throw a gust that knocks you back and blows out a torch lying on the floor. The fire pillars stand against it.'
};

function journalToast(text) { UI.toast(text); }
function learn(id) {
  if (!G.run) return;
  G.run.learned[id] = true;
  if (OBS[id] && !S.journal.learned[id]) { S.journal.learned[id] = true; save(); journalToast('Journal · new observation'); Audio.discover(); }
}
function knowBeast(kind, level) {
  if (!BESTIARY[kind]) return;
  const cur = S.journal.beasts[kind] || 0;
  if (cur >= level) return;
  S.journal.beasts[kind] = level; save();
  journalToast(level === 1 ? 'Journal · ' + BESTIARY[kind].name : 'Journal · ' + BESTIARY[kind].name + ' (understood)');
  if (level === 1 && kind !== 'curator' && kind !== 'vane') Audio.discover();
}
function addPage(i) {
  if (S.journal.pages.includes(i)) return;
  S.journal.pages.push(i); save();
  journalToast('Journal · page found: ' + LORE[i].t); Audio.discover();
}
function hint(id, text, delay = 0) {
  if (S.hints[id]) return;
  S.hints[id] = 1; save();
  setTimeout(() => UI.hint(text), delay);
}

// ── runs ────────────────────────────────────────────────────────────────────────
function startRun() {
  const up = S.upgrades;
  S.runs++; save();
  G.run = {
    depth: 0, torches: 60 + 8 * (up.crates || 0), stones: 10 + 6 * (up.pouch || 0), oil: (up.oilworks || 0), camphor: up.apothecary ? 1 : 0,
    maxHp: 3 + (up.surgeon || 0), hp: 3 + (up.surgeon || 0), keys: 0, weapon: S.equip.weapon || 'knife', relic: S.equip.relic, bag: [], learned: {},
    stats: { thrown: 0, burned: 0, kills: 0, shots: 0, rooms: 0 }, sinceBell: 0, sinceMerchant: 2, ex: [], prevName: 'Society Camp', firstRun: S.runs === 1, weapons: S.weapons.slice()
  };
  if (S.truenorth) G.run.hasKey = true;
  const spec = { type: 'start', arch: 'parlor', name: 'The Foyer', depth: 0, seed: (rnd() * 1e9) | 0, firstRun: G.run.firstRun, exits: 2 };
  enterRoom(spec, null);
  G.player.held = 1;
  Audio.setAmbience(1);
  if (G.run.firstRun) {
    hint('move', matchMedia('(pointer: coarse)').matches ? 'Move with your left thumb. The torch in your hand burns down; your pack holds the rest.' : 'WASD to move, Shift to run. Click to strike, hold Space to aim a torch, right-click for the slingshot, E to use. The torch in your hand burns down; your pack holds the rest.', 600);
  }
}

// ── boss trials: fight any boss straight from the title or camp. Nothing is saved: the save is set aside
// when a trial starts (save() does nothing meanwhile) and put back when you leave the trials.
const TRIALS = {
  curator: { type: 'boss', arch: 'gallery', name: 'The Shrouded Gallery', depth: 4, title: 'The Shrouded Curator', desc: 'Only hurt in the light. Fire burns its shroud away.' },
  moth: { type: 'boss', boss: 'moth', arch: 'gallery', name: 'The Drowned Chapel', depth: 9, title: 'The Moth Lord', desc: 'Light the fire pillars to lure him down. Beware the swarm and the wind.' },
  vane: { type: 'final', arch: 'study', name: 'The Unmapped Room', depth: 10, title: 'Theodric Vane', desc: 'The explorer who came before you. Three phases; he turns your fire against you.' }
};
function trialChoices() {
  return Object.entries(TRIALS).map(([k, t]) => ({ type: t.type, boss: t.boss, arch: t.arch, name: t.title, danger: 5, seed: 1000 + k.length * 77, bell: true, trial: k, desc: t.desc }));
}
function openTrials(from) {
  if (from) G.trialFrom = from;
  UI.showChoices(trialChoices(), (c) => {
    Audio.init();
    UI.hideTitle(); UI.hideCamp();
    fadeOut(() => { startTrial(c.trial); G.fade = 1; fadeIn(); });
  }, () => { if (G.run) leaveTrials(); }, 'Boss Trials · choose your opponent');
}
function startTrial(key) {
  if (!G.trialSave) G.trialSave = JSON.stringify(S);
  const up = S.upgrades, hp = Math.max(4, 3 + (up.surgeon || 0)), T = TRIALS[key];
  const weapons = Array.from(new Set(S.weapons.concat(['knife', 'sabre', 'poker'])));
  G.run = {
    depth: T.depth - 1, torches: 60, stones: 20, oil: 2, camphor: 1, maxHp: hp, hp, keys: 0, weapon: S.equip.weapon || 'knife', relic: S.equip.relic, bag: [], learned: {},
    stats: { thrown: 0, burned: 0, kills: 0, shots: 0, rooms: 0 }, sinceBell: 0, sinceMerchant: 2, ex: [], prevName: 'Boss Trials', firstRun: false, weapons, trial: key, hasKey: true
  };
  G.player = null;
  enterRoom({ type: T.type, boss: T.boss, arch: T.arch, name: T.name, depth: T.depth, seed: (rnd() * 1e9) | 0, bell: T.type === 'boss', exits: 1 }, null);
  G.player.held = 1;
  Audio.setAmbience(1);
}
function trialWon(e) {
  if (e.kind === 'mothlord') {
    for (const m of G.enemies) if (m.kind === 'mothling' && !m.dead) { m.dead = true; m.deathT = 0.4; }
    burst(e.x, e.y, 70, { kind: 'dust', c: '#8a7a64', speed: 70, up: 30, life: 2, z: 20 });
  }
  showBanner(TRIALS[G.run.trial].title + ' falls', 'Trial complete');
  const key = G.run.trial;
  setTimeout(() => { if (G.run && G.run.trial === key && G.mode === 'run') { G.mode = 'summary'; UI.trialEnd(true, key); } }, 2600);
}
function retryTrial(key) { fadeOut(() => { startTrial(key); fadeIn(); }); }
function leaveTrials() {
  const restore = () => { if (G.trialSave) { const sound = S.sound; S = Object.assign(defaultSave(), JSON.parse(G.trialSave)); S.sound = sound; G.trialSave = null; save(); } };
  const from = G.trialFrom || 'title'; G.trialFrom = null;
  if (!G.run) { restore(); if (from === 'camp') UI.camp(); else UI.title(); return; }
  Audio.setAmbience(0);
  fadeOut(() => { G.room = null; G.run = null; G.player = null; G.boss = null; IN.aim = null; IN.stick = null; restore();
    if (from === 'camp') goCamp(); else { G.mode = 'title'; G.fade = 1; fadeIn(); UI.title(); } });
}

function bagAdd(id, qty = 1) { const b = G.run.bag.find(o => o.id === id); if (b) b.qty += qty; else G.run.bag.push({ id, qty }); }
function hasEx(id) { return !!(G.run && G.run.ex && G.run.ex.includes(id)); }
function bagHas(id) { return G.run && G.run.bag.some(b => b.id === id); }

const POOLS = [['hollowling', 0, 1], ['moth', 3, 1], ['snuffer', 5, 2], ['mimic', 7, 2], ['shade', 9, 2], ['lintel', 11, 4]];
function enemiesFor(type, d, r) {
  const avail = POOLS.filter(p => d >= p[1]);
  if (type === 'resource') return d >= 4 && r.chance(0.6) ? [r.pick(avail.slice(0, 2))[0]] : [];
  // a new creature is first met alone
  const fresh = avail.find(p => p[1] > 0 && !S.journal.beasts[p[0]]);
  if (fresh) return [fresh[0]];
  let budget = Math.floor(2 + d * 0.42), out = [];
  for (let i = 0; i < 12 && budget > 0 && out.length < 6; i++) {
    const p = r.pick(avail);
    if (p[2] > budget) continue;
    out.push(p[0]); budget -= p[2];
  }
  return out;
}
function nextPage() { for (let i = 0; i < LORE.length; i++) if (!S.journal.pages.includes(i) && !G.run.pagesQueued?.includes(i)) return i; return null; }

// What each kind of room is like, shown as properties on the door cards. Level: 0 good, 1 mixed, 2 bad.
const ARCH_TRAITS = {
  parlor:  { fire: ['Some fuel', 1], light: ['Dim', 1] },
  library: { fire: ['Tinder-dry', 2], light: ['Dark stacks', 2] },
  dining:  { fire: ['Some fuel', 1], light: ['Candelabras', 0] },
  study:   { fire: ['Paper everywhere', 2], light: ['Dim', 1] },
  nursery: { fire: ['Cloth & wicker', 2], light: ['Dim', 1] },
  gallery: { fire: ['Little fuel', 0], light: ['Pitch dark', 2] },
  conserv: { fire: ['Damp, little fuel', 0], light: ['Moonlit', 0] },
  cellar:  { fire: ['Lamp oil', 2], light: ['Pitch dark', 2] },
  bedroom: { fire: ['Cloth', 1], light: ['Dim', 1] }
};
// What a door card says: a short line under the room type, and the things you might find there (icons).
function cardBlurb(c) {
  if (c.trial) return [c.desc, []];
  if (c.landmark) { const L = LANDMARKS[c.landmark]; return [L.tag, L.finds]; }
  if (c.type === 'resource') return ['Supplies', ['torch', 'stone', 'oil', 'camphor']];
  if (c.type === 'risk') return ['Rare items', ['locket', 'wren', 'astrolabe', 'ember']];
  if (c.type === 'puzzle') return ['A locked mechanism', ['chest', 'note']];
  if (c.type === 'passage') return ['Usually empty', ['torch', 'key']];
  if (c.type === 'merchant') return ['Rare wares, steep prices', ['phoenix', 'hearthstone', 'skeleton']];
  if (c.type === 'vault') return ['Three chests', ['chest', 'astrolabe', 'wickguard']];
  if (c.type === 'boss' && c.boss === 'moth') return ['The Drowned Chapel', ['shard', 'wren', 'ember']];
  if (c.type === 'boss') return ['The way home', ['shard']];
  if (c.type === 'final') return ['The end of the map', []];
  if (c.type === 'under') return { tunnel: ['Supplies', ['torch', 'stone']], traps: ['Bear traps, and a chest', ['chest', 'wren']], warren: ['Rare items', ['locket', 'eye', 'astrolabe']] }[c.form];
  return ['', []];
}
function choiceProps(c) {
  if (c.type === 'puzzle') return [['Creatures', 'None', 0], ['Test', PUZZLE_RULES[c.puzzle].short || 'Light', 1], ['Chest', 'Sealed', 1]];
  if (c.type === 'boss' && c.boss === 'moth') return [['Creatures', 'The Moth Lord', 2], ['Light', 'Pillars, unlit', 2], ['Exit', 'Bell-Cage', 0]];
  if (c.type === 'boss') return [['Creatures', 'Guardian', 2], ['Light', 'Shrouded', 2], ['Exit', 'Bell-Cage', 0]];
  if (c.type === 'final') return [['Creatures', 'Unknown', 2], ['Light', 'His', 2], ['Exit', 'None', 2]];
  if (c.type === 'under') return UNDER_FORMS[c.form].props(c);
  if (c.type === 'merchant') return [['Creatures', 'None', 0], ['Wares', 'Rare', 0], ['Prices', 'Steep', 2]];
  if (c.type === 'passage') return [['Length', PASSAGE_FORMS[c.form].len, 0], ['Creatures', c.danger > 1 ? 'Maybe one' : 'Rarely', c.danger > 1 ? 1 : 0], ['Finds', 'Seldom', 1]];
  if (c.type === 'vault') return [['Chests', 'Three', 0], ['Creatures', c.danger > 1 ? 'A few' : 'Hardly any', c.danger > 1 ? 1 : 0], ['Light', ARCH_TRAITS[c.arch].light[0], ARCH_TRAITS[c.arch].light[1]]];
  const T = ARCH_TRAITS[c.arch];
  const crowd = c.type === 'resource' ? ['Few', 0] : c.depth >= 6 ? ['A nest', 2] : ['Several', 2];
  const out = [['Fire', T.fire[0], T.fire[1]], ['Light', T.light[0], T.light[1]], ['Creatures', crowd[0], crowd[1]]];
  return out;
}
const VAULT_NAMES = ['The Hidden Treasury', 'The Strongroom', 'The Collector\'s Closet', 'The Forgotten Vault', 'The Sealed Reliquary', 'The Smugglers\' Cupboard', 'The Quiet Hoard', 'The Steward\'s Safe'];
const VAULT_DESC = ['A room left off every plan. Chests under dust sheets, and the smell of old brass.', 'Somebody hid their best things here and never came back for them.', 'Shelves of strongboxes, each with a different lock. Green light seeps from the keyholes.', 'Narrow, close and quiet. The house keeps its savings here.'];
// Passages: the house's connective tissue. Quick to cross, mostly empty, now and then not.
const PASSAGE_FORMS = {
  hall: { len: 'Long', names: ['The Long Hall', 'The Servants\' Passage', 'The Portrait Corridor', 'The Draughty Hall', 'The Back Corridor'],
          desc: ['A narrow hall that runs on further than the house is wide.', 'A corridor for servants, built so the family never had to see them pass.', 'Wallpaper, a runner, and a draught that comes from both ends at once.'] },
  nook: { len: 'Short', names: ['The Reading Nook', 'The Window Seat', 'The Little Landing', 'The Alcove'],
          desc: ['A small corner with one chair, as if someone sat here to wait.', 'A cramped landing between two doors. Barely a room at all.', 'An alcove someone made comfortable, and then abandoned.'] },
  turn: { len: 'A bend', names: ['The Crooked Turn', 'The Elbow', 'The Blind Corner', 'The Dog-Leg'],
          desc: ['The floor runs in and turns sharply, so you cannot see where it goes.', 'A corner you have to walk around before you see what is past it.', 'A bend in the hall. The light does not go round corners.'] }
};
// Underground: reached by a trapdoor or a crawl-hole. One easy way through, two hard ones.
const UNDER_FORMS = {
  tunnel: { names: ['The Root Tunnel', 'The Drain', 'The Old Culvert', 'The Smugglers\' Run'], danger: d => 1, reward: 'Torches · flint',
            desc: ['A low tunnel dug through the clay, propped with old timber. Cold, quiet, and quick.', 'A brick drain under the house. Dry now, mostly. It goes somewhere.'],
            props: c => [['Light', 'Dark', 1], ['Creatures', 'Few', 0], ['Traps', 'Some', 1]] },
  traps: { names: ['The Pit of Jaws', 'The Trapper\'s Gallery', 'The Black Cellar', 'The Snare Room'], danger: d => Math.min(5, 3 + Math.floor(d / 6)), reward: 'A chest at the far end',
           desc: ['Pitch black. Somewhere in the dirt, iron jaws wait. Light the floor before you step on it.', 'The keeper of this room set traps for something. Nobody came back to empty them.'],
           props: c => [['Light', 'Pitch black', 2], ['Traps', 'Everywhere', 2], ['Chest', 'Waiting', 0]] },
  warren: { names: ['The Warren', 'The Burrow', 'The Nest Under the Floor', 'The Undercroft'], danger: d => Math.min(5, 3 + Math.floor(d / 4)), reward: 'Curios · rare finds',
            desc: ['Scratched-out hollows in the earth, and the smell of something that lives here.', 'The house\'s creatures go to ground here. They hoard what they find.'],
            props: c => [['Light', 'Dark', 1], ['Creatures', 'A nest', 2], ['Traps', 'A few', 1]] }
};
function makeUnderChoices() {
  const d = G.run.depth + 1, r = RNG((rnd() * 1e9) | 0);
  return r.shuffle(['tunnel', 'traps', 'warren']).map(form => {
    const F = UNDER_FORMS[form];
    const c = { type: 'under', form, arch: 'cellar', seed: r.int(1, 1e9), depth: d, name: r.pick(F.names), desc: r.pick(F.desc), danger: F.danger(d), reward: F.reward };
    c.bell = form === 'tunnel' && d >= 2 && r.chance(0.15);
    c.omen = c.bell ? 'A bell rings, faintly, somewhere beyond this door.' : '';
    c.props = choiceProps(c);
    return c;
  });
}
const MERCHANT_NAMES = ['The Pedlar\'s Cart', 'The Lantern Stall', 'A Merchant\'s Rest', 'The Night Market'];
// three wares he has not already sold you, each priced a little differently every time
function merchantWares(r) {
  const ids = r.shuffle(Object.keys(MERCHANT_WARES).filter(id => !hasEx(id))).slice(0, 3);
  return ids.map(id => {
    const base = MERCHANT_WARES[id], price = {};
    for (const k in base) price[k] = k === 'torches' ? base[k] + r.int(-2, 3) : base[k];
    return { id, price };
  });
}
function makePassage(d, r) {
  const form = r.pick(['hall', 'hall', 'nook', 'turn', 'turn']), F = PASSAGE_FORMS[form];
  const c = { type: 'passage', form, arch: r.pick(['parlor', 'library', 'dining', 'study', 'gallery', 'bedroom', 'nursery']), seed: r.int(1, 1e9), depth: d,
    name: r.pick(F.names), desc: r.pick(F.desc), danger: d >= 3 ? 2 : 1, reward: 'Little, most likely' };
  c.bell = d >= 2 && r.chance(0.06); // very rarely, a Bell-Cage hangs in a passage
  return c;
}
function makeChoices(green) {
  const d = G.run.depth + 1, seed0 = (rnd() * 1e9) | 0, r = RNG(seed0);
  const ch = [];
  if (green) {
    // the green door leads to the house's hidden rooms: three of them, each with three chests
    const archs = r.shuffle(Object.keys(ARCH).filter(a => ARCH_TRAITS[a])), names = r.shuffle(VAULT_NAMES.slice()), descs = r.shuffle(VAULT_DESC.slice());
    for (let i = 0; i < 3; i++) {
      const c = { type: 'vault', arch: archs[i], seed: r.int(1, 1e9), depth: d, name: names[i], danger: i === 2 ? 2 : 1, desc: descs[i % descs.length], reward: 'Three chests · rare finds' };
      c.bell = d >= 2 && r.chance(0.25);
      c.omen = c.bell ? 'A bell rings, faintly, somewhere beyond this door.' : '';
      c.props = choiceProps(c); ch.push(c);
    }
    return ch;
  }
  if (d === 4 && !S.shards.includes('shard1') && !bagHas('shard1')) {
    ch.push({ type: 'boss', arch: 'gallery', name: 'The Shrouded Gallery', danger: 5, seed: r.int(1, 1e9), bell: true,
      reward: 'Needle Shard I · a way home', desc: 'Dust sheets over every frame. Something tall stands under one of them, waiting.', omen: 'The gallery\'s guardian. The way back to camp lies beyond it.' });
    for (const c of ch) c.props = choiceProps(c);
    return ch;
  }
  // deeper in, once the Curator has fallen at least once: the Moth Lord's drowned chapel, until he falls too
  if (d === 9 && S.bossDown > 0 && !S.mothDown) {
    ch.push({ type: 'boss', boss: 'moth', arch: 'gallery', name: 'The Drowned Chapel', danger: 5, seed: r.int(1, 1e9), bell: true,
      reward: 'Needle Shard III · a way home', desc: 'Water drips somewhere beyond, and the air under the door is full of dust. Something very large is breathing slowly.', omen: 'Moths gather at the keyhole.' });
    for (const c of ch) c.props = choiceProps(c);
    return ch;
  }
  const archs = r.shuffle(Object.keys(ARCH));
  const bellDue = G.run.sinceBell >= 3;
  const mk = (type, i) => {
    const arch = type === 'puzzle' ? 'study' : archs[i];
    const c = { type, arch, seed: r.int(1, 1e9), depth: d };
    if (type === 'puzzle') {
      const kinds = ['cipher', 'board', 'clock'];
      c.puzzle = kinds[(d + r.int(0, 2)) % 3];
      c.name = PUZZLE_RULES[c.puzzle].name; c.danger = 1;
      c.desc = { cipher: 'A small, kept room. A brass-bound box waits on a pedestal, its dials set to nothing.', board: 'A small, kept room. A board of carved signs stands in the middle, waiting to be pressed.', clock: 'A small, kept room. A clock stands in the middle of it, stopped, its hands at noon.' }[c.puzzle];
      c.reward = 'A sealed chest · knowledge';
    } else {
      c.name = r.pick(ARCH[arch].names);
      c.danger = type === 'resource' ? (d >= 4 ? 2 : 1) : Math.min(5, 2 + Math.floor(d / 3));
      c.reward = type === 'resource' ? 'Torches · flint · supplies' : 'Curios · rare finds';
      c.desc = roomDesc(arch, type, r);
    }
    const bc = type === 'resource' ? 0.4 : type === 'risk' ? 0.3 : 0.2;
    c.bell = d >= 2 && r.chance(bc);
    return c;
  };
  ch.push(mk('resource', 0), mk(d >= 2 ? 'risk' : 'risk', 1), mk('puzzle', 2));
  if (d < 2) ch[1].danger = 2;
  // now and then one of the three is only a passage: a hall, a nook or a turn
  if (r.chance(0.35)) ch[r.pick([0, 1, 1, 2])] = makePassage(d, r);
  // rarely, one of the house's landmark rooms: always built the same way, offered once an expedition at most
  for (const c of ch) if (maybeLandmark(c, d, r).landmark) { G.run.landmarks.push(c.landmark); c.desc = LANDMARKS[c.landmark].desc; break; }
  // and now and then a lantern behind one of them: the merchant, never twice in four rooms
  if (d >= 3 && (G.run.sinceMerchant || 0) >= 4 && r.chance(0.16)) {
    G.run.sinceMerchant = 0; // dealt is enough: he does not turn up again for a while, whether or not you go in
    const slots = [0, 1, 2].filter(i => ch[i].type !== 'passage' && !ch[i].landmark);
    ch[r.pick(slots)] = { type: 'merchant', arch: 'parlor', seed: r.int(1, 1e9), depth: d, name: r.pick(MERCHANT_NAMES), danger: 1, reward: 'Rare wares, at a price',
      desc: r.pick(['A lantern burns behind this door, and someone is humming. Coins clink.', 'A pedlar has set up his cart in here, as if the house were a crossroads.', 'Warm light under the door, and the smell of pipe smoke and lamp oil.']) };
  }
  const rooms = ch.filter(c => c.type !== 'passage');
  if (bellDue && !ch.some(c => c.bell)) r.pick(rooms).bell = true;
  // a passage's bell is not foretold: it is simply there, if you happen to walk through
  for (const c of ch) c.omen = c.bell && c.type !== 'passage' ? 'A bell rings, faintly, somewhere beyond this door.' : '';
  if (G.run.hasKey && d >= 6 && !S.vaneDown) {
    ch.push({ type: 'final', arch: 'study', name: 'The Unmapped Door', danger: 5, seed: r.int(1, 1e9), reward: 'The end of the map', desc: 'The compass needle swings and holds. There is a door here that was never on any plan.', omen: 'True North points here.' });
  }
  for (const c of ch) c.props = choiceProps(c);
  return ch;
}
function roomDesc(arch, type, r) {
  const D = {
    parlor: ['Armchairs arranged for a conversation that ended long ago.', 'A clock ticks somewhere inside. The hands are moving backwards.'],
    library: ['Shelves to the ceiling, every spine blank.', 'Smell of old paper. Very dry. Very flammable.'],
    dining: ['A table laid for guests. The plates are clean. The chairs are warm.', 'Silverware, set out with great care for no one.'],
    study: ['A desk buried in measurements of rooms that do not exist.', 'Drafting tools, a cold cup, and a chair pushed back in a hurry.'],
    nursery: ['A rocking horse. A crib. A very quiet room.', 'Toys arranged in a circle, facing inward.'],
    gallery: ['Statues with their faces turned to the wall.', 'Portraits whose eyes have been painted over.'],
    conserv: ['Glass roof, moonlight, plants that should not grow in the dark.', 'Dead leaves rustle without any wind.'],
    cellar: ['Barrels of lamp oil and stacked crates. Mind your torch.', 'Lumber, rope and old oil. One spark would be plenty.'],
    bedroom: ['A bed made with care. Someone has been sleeping here.', 'The wardrobe door is open a crack.']
  };
  const s = r.pick(D[arch]);
  return type === 'risk' ? s + ' Something has been feeding here.' : s;
}

function specFromChoice(c) {
  const d = G.run.depth + 1, r = RNG(c.seed ^ 0xabc);
  const spec = { type: c.type, arch: c.arch, name: c.name, depth: d, seed: c.seed, bell: c.bell, puzzle: c.puzzle, form: c.form, landmark: c.landmark, boss: c.boss };
  if (c.type === 'merchant') spec.wares = merchantWares(r);
  if (c.type === 'under') {
    spec.enemies = c.form === 'warren' ? enemiesFor('risk', d + 1, r).filter(e => e !== 'mimic')
      : c.form === 'tunnel' && d >= 3 && r.chance(0.35) ? ['hollowling'] : [];
    if (c.form === 'warren') while (spec.enemies.length < (d >= 6 ? 3 : 2)) spec.enemies.push('hollowling'); // a nest is never one creature
    if (r.chance(c.form === 'warren' ? 0.4 : 0.15)) { const pg = nextPage(); if (pg != null) { spec.page = pg; (G.run.pagesQueued = G.run.pagesQueued || []).push(pg); } }
  }
  if (c.type === 'passage') {
    // mostly empty; rarely a key, more rarely a chest or a page, and at depth perhaps one creature
    if (r.chance(0.1)) spec.key = r.chance(0.5) ? 'crate' : 'rug';
    if (r.chance(0.05)) spec.chest = r.pick(['red', 'red', 'blue']);
    if (r.chance(0.06)) { const pg = nextPage(); if (pg != null) { spec.page = pg; (G.run.pagesQueued = G.run.pagesQueued || []).push(pg); } }
    spec.enemies = d >= 3 && r.chance(0.25) ? [r.pick(POOLS.filter(p => d >= p[1]).slice(0, 2))[0]] : [];
  }
  if (c.type === 'resource' || c.type === 'risk') {
    spec.enemies = enemiesFor(c.type, d, r);
    if (c.type === 'risk') {
      if (d >= 3 && !G.run.weapons.includes('sabre') && r.chance(0.45)) spec.weapon = 'sabre';
      else if (d >= 5 && !G.run.weapons.includes('poker') && r.chance(0.4)) spec.weapon = 'poker';
      const relics = ['wickguard', 'monocle', 'ember'].filter(x => !S.relics.includes(x) && !bagHas(x));
      if (relics.length && r.chance(0.3)) spec.relic = r.pick(relics);
      if (d >= 9 && !S.shards.includes('shard3') && !bagHas('shard3') && r.chance(0.6)) spec.shard = 'shard3';
    }
    if (r.chance(c.type === 'risk' ? 0.6 : 0.3)) { const pg = nextPage(); if (pg != null) { spec.page = pg; (G.run.pagesQueued = G.run.pagesQueued || []).push(pg); } }
  }
  if (c.type === 'vault') spec.enemies = c.danger > 1 ? enemiesFor('resource', d, r).slice(0, 2) : r.chance(0.5) ? enemiesFor('resource', d, r).slice(0, 1) : [];
  if (c.type === 'puzzle') {
    const loot = [];
    if (d >= 6 && !S.shards.includes('shard2') && !bagHas('shard2')) loot.push('shard2');
    else {
      const relics = ['wickguard', 'monocle', 'ember'].filter(x => !S.relics.includes(x) && !bagHas(x));
      if (relics.length && r.chance(0.5)) loot.push(r.pick(relics)); else loot.push(r.pick(['eye', 'wren', 'wren', 'astrolabe']));
    }
    loot.push(r.pick(['torch5', 'oil', 'camphor', 'stone6']));
    const pg = nextPage(); if (pg != null && r.chance(0.7)) { loot.push('page' + pg); (G.run.pagesQueued = G.run.pagesQueued || []).push(pg); }
    spec.loot = loot;
  }
  return spec;
}

function enterRoom(spec, fromDoor) {
  const R = Room(spec);
  G.room = R; G.torches = []; G.projs = []; G.enemies = []; G.parts = []; G.fires = []; G.floats = []; G.flow = null; G.boss = null;
  Light.build(R);
  const p = G.player;
  G.player = makePlayer(R.spawn.x, R.spawn.y);
  if (p) { G.player.held = p.held; }
  G.run.depth = spec.depth; G.run.stats.rooms = spec.depth;
  G.run.sinceBell = spec.bell ? 0 : G.run.sinceBell + 1;
  G.run.sinceMerchant = spec.type === 'merchant' ? 0 : (G.run.sinceMerchant || 0) + 1;
  S.deepest = Math.max(S.deepest, spec.depth);
  // spawn inhabitants
  for (const s of R.spawns) {
    if (s.kind === 'mimic') {
      const f = makeFurn('wardrobe', s.x - 10, 2 * TILE + 1);
      R.furn.push(f);
      const e = spawnEnemy('mimic', f.x + 10, f.y + f.d + 1, { furn: f }); f.mimic = e;
    } else spawnEnemy(s.kind, s.x, s.y, { dormant: s.dormant });
  }
  // record the map: from where, through which door, to which room
  const name = spec.name;
  S.map.nodes[name] = S.map.nodes[name] || { arch: spec.arch, type: spec.type, visits: 0, bell: 0 };
  S.map.nodes[name].visits++;
  if (spec.bell) S.map.nodes[name].bell++;
  if (fromDoor) S.map.edges.push({ from: G.run.prevName, side: fromDoor.side, to: name, run: S.runs });
  G.run.prevName = name;
  save();
  G.cam.x = G.player.x - VIEW.w / 2; G.cam.y = G.player.y - VIEW.h / 2; clampCam(true);
  showBanner(spec.name, spec.type === 'start' ? 'The Quill House · Hollow Rise' : 'Room ' + spec.depth + ' · ' + ROOM_TYPES[spec.type].label);
  G.mode = 'run';
  // knowledge carried between expeditions helps
  if (spec.type === 'puzzle' && S.journal.clues[spec.puzzle]) setTimeout(() => UI.hint('From your journal: ' + PUZZLE_RULES[spec.puzzle].clue), 1500);
  if (spec.type === 'puzzle' && !S.journal.clues[spec.puzzle]) hint('puzzle1', 'A puzzle room: one mechanism in the middle, and a sealed chest. Examine the mechanism. What opens it is written in the notes left in this room, and one of them is usually in the dark.', 1200);
  if (spec.bell) setTimeout(() => { Audio.bell(0.035); }, 2500);
  if (spec.type === 'merchant') hint('merchant', 'A pedlar, in the middle of the house. He sells what nobody else has, and he knows what it is worth. Step up to his cart to trade.', 1200);
  G.ambientT = 5 + rnd() * 6;
}

// ── doors and the three choices ─────────────────────────────────────────────────
function useDoor(door) {
  if (door.kind === 'entrance') { Audio.locked(); floatText(G.player.x, G.player.y - 30, 'IT WILL NOT OPEN', P.paper); hint('entrance', 'The door behind you will not open from this side. The house only goes forward.'); return; }
  if (door.kind === 'final') return;
  if (door.sealed) { Audio.locked(); floatText(G.player.x, G.player.y - 30, 'SEALED', P.paper); return; }
  if (door.hidden) return;
  if (door.locked) {
    if (hasEx('skeleton')) { G.run.keys = (G.run.keys || 0) + 1; } // the bone key agrees with every lock, and is never spent
    if ((G.run.keys || 0) <= 0) {
      Audio.locked(); door.rattle = 0.4; floatText(G.player.x, G.player.y - 30, 'LOCKED', P.brass3);
      hint('locked', door.green ? 'A green door, and locked. Somewhere there is a key: under a rug that only fire will lift, inside a crate, or carried from a room behind you.' : 'Locked. A brass key opens it: look under rugs, break open crates, or use one carried from an earlier room. Or take another door.');
      return;
    }
    G.run.keys--; door.locked = false; door.unlockT = G.t;
    Audio.pickup(); Audio.creak && Audio.creak(0, 0.06);
    floatText(G.player.x, G.player.y - 30, 'UNLOCKED', P.brass3);
    burst(door.tx * TILE + 8, door.side === 'N' ? 2 * TILE : door.ty * TILE + 8, 8, { c: P.brass3, speed: 30, life: 0.4, add: true });
    startInteract(G.player, 0.45, () => useDoor(door));
    return;
  }
  const choices = door.choices || (door.choices = makeChoices(door.green));
  G.mode = 'choose';
  Audio.door(); Audio.creak && Audio.creak();
  door.target = 0.45; // the door eases ajar; violet light spills out before the rooms are dealt
  setTimeout(() => UI.showChoices(choices, (c) => {
    door.target = 1;
    G.mode = 'run'; enterNow();
    fadeOut(() => { enterRoom(specFromChoice(c), door); fadeIn(); });
  }, () => { G.mode = 'run'; door.target = 0; }), 520);
}

// ── the merchant ────────────────────────────────────────────────────────────────
// curios that cover a value with the least overpaid (he gives no change)
function curioPayment(value) {
  if (!value) return [];
  const units = [];
  for (const b of G.run.bag) if (ITEMS[b.id].kind === 'curio') for (let i = 0; i < b.qty && units.length < 14; i++) units.push(b.id);
  let best = null, bv = 1e9;
  for (let m = 1; m < 1 << units.length; m++) {
    let v = 0; for (let i = 0; i < units.length; i++) if (m & (1 << i)) v += ITEMS[units[i]].value;
    if (v >= value && (v < bv || (v === bv && best && popc(m) < popc(best)))) { bv = v; best = m; }
  }
  return best == null ? null : units.filter((_, i) => best & (1 << i));
}
function popc(m) { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; }
function canAfford(price) {
  const run = G.run;
  if ((price.torches || 0) > run.torches || (price.keys || 0) > (run.keys || 0) || (price.oil || 0) > run.oil) return false;
  return !price.curio || curioPayment(price.curio) != null;
}
function buyWare(m, w) {
  if (w.sold || hasEx(w.id) || !canAfford(w.price)) return false;
  const run = G.run, pr = w.price;
  run.torches -= pr.torches || 0; run.keys = (run.keys || 0) - (pr.keys || 0); run.oil -= pr.oil || 0;
  for (const id of curioPayment(pr.curio) || []) { const b = run.bag.find(o => o.id === id); b.qty--; if (b.qty <= 0) run.bag.splice(run.bag.indexOf(b), 1); }
  w.sold = true; run.ex.push(w.id);
  const p = G.player;
  if (w.id === 'hearthstone') { run.maxHp += 2; p.hp = run.hp = run.maxHp; }
  if (w.id === 'phoenix') p.held = 1;
  Audio.discover(); Audio.pickup();
  floatText(p.x, p.y - 30, ITEMS[w.id].name.toUpperCase(), P.brass3);
  burst(m.x, m.y - 10, 12, { c: P.brass3, speed: 30, life: 0.6, add: true, z: 10 });
  return true;
}
// the Bell Whistle: a cage comes down where you stand
function blowWhistle() {
  const R = G.room, p = G.player;
  if (!hasEx('whistle') || !p || R.type === 'final' || (R.bell && R.bell.state !== 'up')) return false;
  G.run.ex.splice(G.run.ex.indexOf('whistle'), 1);
  G.run.whistled = true;
  R.bell = { x: Math.round(clamp(p.x - 12, TILE, (R.w - 1) * TILE - 24)), y: Math.round(clamp(p.y - 30, 2 * TILE, (R.h - 1) * TILE - 20)), w: 24, d: 20, state: 'up', t: 0 };
  pullBell();
  return true;
}

// a card was picked: go straight through. Whatever Elias was doing (the unlock, say) is dropped, and he
// stands still while the room fades, so nothing can swallow the choice.
function enterNow() { const p = G.player; if (p) p.action = { kind: 'interact', t: 0, dur: 3, at: 99, fn: null }; }

// the way down: a trapdoor or a crawl-hole, dealing three underground rooms
function useHatch(h) {
  const choices = h.choices || (h.choices = makeUnderChoices());
  G.mode = 'choose'; Audio.door(); Audio.creak && Audio.creak();
  h.openT = 0.4;
  setTimeout(() => UI.showChoices(choices, (c) => {
    G.mode = 'run'; enterNow();
    fadeOut(() => { enterRoom(specFromChoice(c), { side: h.kind === 'tunnel' ? 'T' : 'D' }); fadeIn(); });
  }, () => { G.mode = 'run'; h.openT = 0; }), 420);
}

let fadeCb = null;
function fadeOut(cb) { G.fadeDir = 1; fadeCb = cb; }
function fadeIn() { G.fadeDir = -1; }

// ── extraction ──────────────────────────────────────────────────────────────────
function pullBell() {
  const b = G.room.bell;
  if (!b || b.state !== 'up') return;
  b.state = 'descending'; b.t = 0; Audio.chain(); Audio.bell(0.07);
  setTimeout(() => Audio.bell(0.05), 900);
  noise(b.x, b.y, 200);
  hint('bell', 'The Bell-Cage. Step inside to return to camp with everything you carry. Stay, and you might find more, or lose it all.');
}
function boardCage() {
  UI.confirm('Return to camp?', 'The cage will carry you up and out of the house. Everything in your satchel will be kept.', 'Ring and ascend', 'Not yet', () => {
    const b = G.room.bell, p = G.player;
    p.x = b.x + 12; p.y = b.y + b.d - 6; p.hidden = true;
    b.state = 'rising'; b.t = 0; Audio.chain(); Audio.bell(0.08);
    G.mode = 'extracting';
    setTimeout(() => fadeOut(() => { finishExtraction(); }), 1700);
  });
}
function finishExtraction() {
  const run = G.run, lines = [];
  let funding = 0;
  for (const b of run.bag) {
    const it = ITEMS[b.id];
    if (it.kind === 'curio') { funding += it.value * b.qty; lines.push([b.id, `${it.name}${b.qty > 1 ? ' ×' + b.qty : ''}`, `+${it.value * b.qty} funding`]); }
    else if (it.kind === 'relic') { if (!S.relics.includes(b.id)) S.relics.push(b.id); lines.push([b.id, it.name, 'Kept at camp']); }
    else if (it.kind === 'weapon') { if (!S.weapons.includes(it.weapon)) S.weapons.push(it.weapon); lines.push([b.id, it.name, 'Added to the armoury']); }
    else if (it.kind === 'shard') { if (!S.shards.includes(b.id)) S.shards.push(b.id); lines.push([b.id, it.name, 'Kept at camp']); }
  }
  if (G.boss === null && run.beatCurator) {}
  S.funding += funding; S.totalFunding += funding; S.extractions++;
  save();
  G.mode = 'summary';
  Audio.setAmbience(0);
  UI.summary(true, lines, run, funding, '');
}
function killPlayer(why) {
  const p = G.player;
  if (p.dead) return;
  p.dead = true; p.deadT = 0; G.mode = 'dying';
  Audio.die(); shake(4);
  S.deaths++; save();
  if (G.run.trial) { setTimeout(() => { G.mode = 'summary'; UI.trialEnd(false, G.run.trial, why); }, 2000); return; }
  setTimeout(() => fadeOut(() => {
    const lines = G.run.bag.map(b => [b.id, ITEMS[b.id].name + (b.qty > 1 ? ' ×' + b.qty : ''), 'Lost']);
    G.mode = 'summary'; Audio.setAmbience(0);
    UI.summary(false, lines, G.run, 0, why);
  }), 2400);
}
function beginDarkness() {
  G.run.darkT = 0.001;
  UI.hint('Your last torch gutters out. The dark leans closer.');
  Audio.snuff();
}

// ── interaction targets ─────────────────────────────────────────────────────────
function findInteract() {
  const p = G.player, R = G.room;
  if (!p || p.dead || p.hidden) return null;
  let best = null, bd = 99;
  // nearest wins, except that lighting something only wins when nothing else is in reach: TAKE first, then LIGHT
  let bp = -1;
  const consider = (x, y, range, label, fn) => {
    const d = dist(p.x, p.y, x, y), pr = label === 'LIGHT' ? 0 : 1;
    if (d < range && (pr > bp || (pr === bp && d < bd))) { bd = d; bp = pr; best = { x, y, label, fn }; }
  };
  for (const door of R.doors) {
    const x = door.tx * TILE + 8, y = door.side === 'N' ? 2 * TILE + 2 : door.side === 'S' ? door.ty * TILE : door.ty * TILE + 8;
    const dx = door.side === 'W' ? x + 12 : door.side === 'E' ? x - 12 : x;
    if (door.hidden) continue;
    const lbl = door.kind === 'entrance' ? 'DOOR' : door.locked ? ((G.run.keys || 0) > 0 || hasEx('skeleton') ? 'UNLOCK' : 'LOCKED') : 'OPEN';
    consider(dx, y, door.kind === 'entrance' ? 10 : 16, lbl, () => useDoor(door));
  }
  if (R.merchant) consider(R.merchant.x, R.merchant.stall.y + R.merchant.stall.d + 6, 20, 'TRADE', () => UI.merchant(R.merchant));
  if (R.hatch && !R.hatch.hidden) consider(R.hatch.x, R.hatch.kind === 'tunnel' ? R.hatch.y + 10 : R.hatch.y, 15, R.hatch.kind === 'tunnel' ? 'CRAWL' : 'DESCEND', () => useHatch(R.hatch));
  for (const f of R.furn) if (f.type === 'lootchest' && !f.open) consider(f.x + 8, f.y + 8, 17, 'OPEN', () => startInteract(p, 0.4, () => openChest(f)));
  if (R.bell) {
    const b = R.bell;
    if (b.state === 'up') consider(b.x + 21, b.y + b.d - 4, 16, 'PULL', () => startInteract(p, 0.35, pullBell));
    if (b.state === 'down') consider(b.x + 12, b.y + b.d + 2, 18, 'BOARD', () => boardCage());
  }
  if (R.chest && !R.chest.open) consider(R.chest.x + 8, R.chest.y + 8, 16, R.chest.locked ? 'LOCKED' : 'OPEN', () => openChest(R.chest));
  for (const pk of R.pickups) {
    if (pk.taken) continue;
    const L = Light.at(pk.x, pk.y - 2, G.lights);
    if (pk.hidden && !pk.revealed) continue;
    if (L < 0.18) continue;
    consider(pk.x, pk.y, 14, 'TAKE', () => startInteract(p, 0.25, () => takePickup(pk), 'pickup'));
  }
  for (const t of G.torches) if (t.state === 'lit' && t.owner === 'player' && t.z < 14) consider(t.x, t.y, 12, t.life > t.max * 0.6 ? 'RETRIEVE' : 'SPENT', () => retrieveTorch(t));
  // anything the torch in hand could light: braziers and candles, portraits, shelves, furniture
  if (p.held > 0) for (const f of R.furn) {
    if (f.charred || f.burning || f.mimic) continue;
    if (f.lightable) { if (!f.lit) consider(f.x + f.w / 2, f.y + f.d + 2, 22, 'LIGHT', () => lightWithTorch(f)); continue; }
    if (!(MAT[f.mat] && MAT[f.mat].burns) || f.flat) continue;
    if (f.decor) { consider(f.x + 8, 2 * TILE + 4, 14, 'LIGHT', () => lightWithTorch(f)); continue; }
    const ex = clamp(p.x, f.x, f.x + f.w), ey = clamp(p.y, f.y, f.y + f.d + 2);
    consider(ex, ey, R.puzzle || f.hidesDoor ? 14 : 9, 'LIGHT', () => lightWithTorch(f));
  }
  if (R.puzzle && !R.puzzle.solved) {
    const m = R.puzzle.mech;
    consider(m.x + m.w / 2, m.y + m.d + 2, 22, 'EXAMINE', () => startInteract(p, 0.2, () => UI.puzzle(R.puzzle)));
  }
  return best;
}
function takePickup(pk) {
  if (pk.taken) return;
  pk.taken = true; Audio.pickup();
  const it = ITEMS[pk.id];
  if (pk.id === 'torch') { G.run.torches += pk.qty; floatText(pk.x, pk.y - 14, '+' + pk.qty + ' TORCHES', P.amber2); }
  else if (pk.id === 'stone') { G.run.stones += pk.qty; floatText(pk.x, pk.y - 14, '+' + pk.qty + ' FLINT', P.stone3); }
  else if (pk.id === 'oil') { G.run.oil++; floatText(pk.x, pk.y - 14, 'LAMP OIL', P.amber); hint('oil', 'Lamp oil: use the flask button (or F) to throw it. A spark turns the slick into a blaze.'); }
  else if (pk.id === 'camphor') { G.run.camphor++; floatText(pk.x, pk.y - 14, 'CAMPHOR', P.teal4); }
  else if (pk.id === 'page') { addPage(pk.page); UI.page(pk.page); }
  else if (pk.id === 'note') { const pz = G.room.puzzle; if (pz) { pz.notes[pk.note].found = true; UI.note(pz, pk.note); } }
  else if (pk.id === 'key') { G.run.keys = (G.run.keys || 0) + 1; floatText(pk.x, pk.y - 14, 'BRASS KEY', P.brass3); hint('key', 'A brass key. It opens one locked door, here or in a room further on.'); }
  else if (it.kind === 'weapon') {
    bagAdd(pk.id); if (!G.run.weapons.includes(it.weapon)) G.run.weapons.push(it.weapon);
    G.run.weapon = it.weapon; floatText(pk.x, pk.y - 14, WEAPONS[it.weapon].name.toUpperCase(), P.paper);
    UI.inspect(pk.id, 'Found. Equipped for this expedition. Extract to keep it for good.');
  } else {
    bagAdd(pk.id); floatText(pk.x, pk.y - 14, it.name.toUpperCase(), P.brass3);
    if (it.kind === 'shard' || it.kind === 'relic') UI.inspect(pk.id, it.kind === 'relic' ? 'Extract to keep it, then equip it at camp.' : 'One of three. Extract to keep it.');
    hint('curio', 'Valuables are only yours once you bring them home. Find a Bell-Cage and ride it up, or lose everything you carry.');
  }
  noise(pk.x, pk.y, 30);
}
function retrieveTorch(t) {
  if (t.life > t.max * 0.6) { t.state = 'gone'; G.run.torches++; Audio.snuff(); floatText(t.x, t.y - 10, '+1 TORCH', P.amber2); G.torches.splice(G.torches.indexOf(t), 1); }
  else { floatText(t.x, t.y - 10, 'BURNED TOO LOW', P.paperD); }
}
function lightFurn(f) { if (f.lit) return; f.lit = true; Audio.ignite(); onLightableLit(f); }
function openChest(c) {
  if (c.locked) { Audio.locked(); floatText(c.x + 8, c.y - 10, 'SEALED', P.paperD); return; }
  c.open = true; Audio.door(); Audio.discover();
  const tierCol = { red: P.amber2, blue: '#9ac8ff', gold: P.brass3 }[c.tier || 'gold'];
  burst(c.x + 8, c.y + 2, 12, { c: tierCol, speed: 35, life: 0.6, z: 8, add: true });
  dropLoot(G.room, c.loot, c.x + 8, c.y + c.d + 8);
}
// scatter a list of loot codes ('torch5', 'stone6', 'page3', item ids) on the floor around a point
function dropLoot(R, loot, x0, y0) {
  const n = loot.length;
  loot.forEach((l, i) => {
    let x = x0 + (i - (n - 1) / 2) * 12, y = y0 + (i % 2) * 3;
    for (let k = 0; k < 6 && solidAt(x, y); k++) y -= 5;
    const m = /^(torch|stone)(\d+)$/.exec(l);
    if (m) addPickup(R, m[1], +m[2], x, y, false);
    else if (l.startsWith('page')) addPickup(R, 'page', 1, x, y, false, { page: +l.slice(4) });
    else addPickup(R, l, 1, x, y, false);
  });
}
// a crate smashed by a blade or a burning stone, or burned through: whatever it held spills out
function breakCrate(f, how) {
  if (f.broken) return;
  f.broken = true; f.solid = false; f.flat = true; f.top = false; f.burning = how === 'fire' ? f.burning : false;
  const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
  Audio.hit && Audio.hit(1); Audio.stoneHit(); shake(1.2); noise(cx, cy, 70);
  burst(cx, cy, 16, { c: P.wood3, speed: 70, life: 0.7, z: 6 }); burst(cx, cy, 8, { c: '#3a2614', speed: 50, life: 0.5, z: 4 });
  if (how === 'fire') burst(cx, cy, 10, { c: P.amber, speed: 50, life: 0.5, z: 6, add: true });
  for (const pk of G.room.pickups) if (pk.z && pk.x > f.x - 2 && pk.x < f.x + f.w + 2 && pk.y > f.y - 2 && pk.y < f.y + f.d + 2) pk.z = 0;
  for (const tt of G.torches) if (tt.on === f) { tt.on = null; tt.z = 0; }
  let loot = f.loot;
  if (!loot) { const k = rnd(); loot = k < 0.3 * ITEM_RATE ? ['torch2'] : k < 0.5 * ITEM_RATE ? ['stone3'] : []; }
  f.loot = null;
  if (loot.length) dropLoot(G.room, loot, cx, f.y + f.d + 3);
  if (loot.includes('key')) hint('cratekey', 'Something brass glints among the splinters.');
}
// a bookshelf burned down: the green door it hid stands revealed
function revealHiddenDoor(f) {
  const d = f.hidesDoor; if (!d || !d.hidden) return;
  d.hidden = false; f.solid = false; f.flat = false;
  Audio.discover(); Audio.creak && Audio.creak(0, 0.08);
  floatText(d.tx * TILE + 8, 2 * TILE - 4, 'A HIDDEN DOOR', '#8affb0');
  burst(d.tx * TILE + 8, 2 * TILE + 4, 14, { c: '#8affb0', speed: 30, life: 0.8, z: 8, add: true });
  hint('greendoor', 'A green door. The house hides its best rooms behind these.');
}
// ── puzzles ─────────────────────────────────────────────────────────────────────
function onLightableLit(f) {}
// the lightable furniture of any room can be lit by a torch lying at its foot, a flaming stone or a fire wave
function updatePuzzle(dt) {
  const R = G.room;
  for (const f of R.furn) {
    if (!f.lightable || f.lit) continue;
    const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
    if (G.torches.some(t => t.state === 'lit' && dist(t.x, t.y, cx, cy) < (f.type === 'firepillar' ? 17 : 11)) || G.projs.some(p => (p.kind === 'wave' || (p.kind === 'stone' && p.fire)) && dist(p.x, p.y + 8, cx, cy) < 10)) { f.lit = true; Audio.ignite(); onLightableLit(f); }
  }
  if (R.puzzle) R.puzzle.t += dt;
}
// an answer from the mechanism's screen: right opens the chest; wrong resets it, and the third wrong try lets something out
function tryPuzzle(ans) {
  const R = G.room, pz = R.puzzle;
  if (!pz || pz.solved) return true;
  const ok = ans.length === pz.answer.length && ans.every((v, i) => v === pz.answer[i]);
  if (ok) { solvePuzzle(); return true; }
  pz.wrong++; Audio.wrong(); shake(0.6);
  if (pz.wrong >= 3 && !pz.released) {
    pz.released = true;
    setTimeout(() => {
      const m = pz.mech, h = spawnEnemy('hollowling', m.x + m.w / 2, m.y + m.d + 10); h.alert = 8;
      burst(h.x, h.y - 8, 12, { kind: 'dust', c: '#6a6058', speed: 30, life: 0.8 });
      Audio.screech(0);
    }, 300);
    return 'released';
  }
  return false;
}
function solvePuzzle() {
  const R = G.room, pz = R.puzzle;
  pz.solved = true; R.chest.locked = false; pz.mech.solved = true;
  Audio.puzzle(); shake(1);
  showBanner('The mechanism yields', 'The chest is unsealed');
  if (!S.journal.clues[pz.kind]) { S.journal.clues[pz.kind] = true; save(); journalToast('Journal · ' + PUZZLE_RULES[pz.kind].name + ' understood'); }
}

// ── ambient suspense ────────────────────────────────────────────────────────────
function updateAmbient(dt) {
  G.ambientT -= dt;
  if (G.ambientT > 0) return;
  G.ambientT = 9 + rnd() * 14;
  const p = G.player, R = G.room, k = rnd();
  if (k < 0.45) Audio.distant();
  else if (k < 0.65) {
    // furniture shifts somewhere just outside your light
    const far = R.furn.filter(f => !f.decor && !f.flat && !f.charred && dist(f.x, f.y, p.x, p.y) > 60 && dist(f.x, f.y, p.x, p.y) < 160);
    if (far.length) { const f = far[(rnd() * far.length) | 0]; f.shake = 0.5; if (f.type === 'horse') { f.rocking = true; setTimeout(() => f.rocking = false, 5000); } Audio.creak((f.x - p.x) / 200, 0.05); }
    else Audio.distant();
  } else if (k < 0.8) {
    // dust sifts down from the ceiling
    for (let i = 0; i < 10; i++) part('dust', p.x + (rnd() - 0.5) * 60, p.y + (rnd() - 0.5) * 40, { z: 40 + rnd() * 20, life: 2, c: '#8a8478' });
    Audio.creak(0, 0.03);
  } else {
    // a shape passes along the edge of the light
    const a = rnd() * TAU;
    G.parts.push({ kind: 'shadow', x: p.x + Math.cos(a) * 56, y: p.y + Math.sin(a) * 40, z: 0, vx: -Math.sin(a) * 90, vy: Math.cos(a) * 60, vz: 0, life: 0.5, max: 0.5 });
    Audio.breath(Math.cos(a), 0.035);
  }
}

// ── banners ─────────────────────────────────────────────────────────────────────
function showBanner(title, sub) { G.banner = { title, sub, t: 0 }; UI.banner(title, sub); }

// ── view and canvas ─────────────────────────────────────────────────────────────
const VIEW = { w: 320, h: 180, scale: 3, dpr: 1 };
let canvas, ctx;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const cw = window.innerWidth, ch = window.innerHeight;
  const short = Math.min(cw, ch) * dpr;
  const scale = Math.max(1, Math.round(short / 165));
  VIEW.scale = scale; VIEW.dpr = dpr;
  VIEW.w = Math.ceil(cw * dpr / scale); VIEW.h = Math.ceil(ch * dpr / scale);
  canvas.width = VIEW.w; canvas.height = VIEW.h;
  canvas.style.width = (VIEW.w * scale / dpr) + 'px'; canvas.style.height = (VIEW.h * scale / dpr) + 'px';
  ctx.imageSmoothingEnabled = false;
  Light.resize(VIEW.w, VIEW.h);
  layoutButtons();
}
function clampCam(snap) {
  const R = G.room; if (!R) return;
  const c = G.cam;
  if (R.pw <= VIEW.w) c.x = (R.pw - VIEW.w) / 2; else c.x = clamp(c.x, -6, R.pw - VIEW.w + 6);
  if (R.ph <= VIEW.h) c.y = (R.ph - VIEW.h) / 2; else c.y = clamp(c.y, -16, R.ph - VIEW.h + 8);
}

// ── input ───────────────────────────────────────────────────────────────────────
const IN = { keys: {}, mouse: { x: 0, y: 0, down: false, rdown: false }, touch: false, stick: null, btn: {}, aim: null, usedTouch: false };
const BTN = {};
function layoutButtons() {
  const W = VIEW.w, H = VIEW.h, m = 6;
  const s = Math.min(1.15, Math.max(0.85, H / 190));
  BTN.attack = { x: W - m - 18 * s, y: H - m - 20 * s, r: 15 * s, icon: 'weapon' };
  BTN.torch = { x: W - m - 50 * s, y: H - m - 13 * s, r: 12 * s, icon: 'torch', aim: true };
  BTN.sling = { x: W - m - 16 * s, y: H - m - 52 * s, r: 11 * s, icon: 'slingshot', aim: true };
  BTN.interact = { x: W - m - 46 * s, y: H - m - 44 * s, r: 11 * s, icon: 'hand' };
  BTN.flask = { x: W - m - 78 * s, y: H - m - 10 * s, r: 9 * s, icon: 'oil', aim: true };
  BTN.satchel = { x: W - 14, y: 14, r: 10, icon: 'satchel' };
}
function toInternal(cx, cy) { return { x: cx * VIEW.dpr / VIEW.scale, y: cy * VIEW.dpr / VIEW.scale }; }
function worldFromScreen(x, y) { return { x: x + G.cam.x, y: y + G.cam.y }; }
function hitBtn(x, y) {
  for (const k of ['satchel', 'attack', 'torch', 'sling', 'interact', 'flask']) {
    const b = BTN[k];
    if (k === 'interact' && !G.interact) continue;
    if (k === 'flask' && (!G.run || G.run.oil <= 0)) continue;
    if (dist(x, y, b.x, b.y) <= b.r + 5) return k;
  }
  return null;
}
function setupInput() {
  window.addEventListener('keydown', e => {
    Audio.init();
    if (UI.open()) { if (e.key === 'Escape') UI.closeTop(); return; }
    IN.keys[e.code] = true;
    if (G.mode !== 'run') return;
    const p = G.player; if (!p || p.dead) return;
    if (e.code === 'KeyE' || e.code === 'Enter') doInteract();
    if (e.code === 'Space' || e.code === 'KeyQ') { if (!IN.aim) beginAim('torch', 'key'); e.preventDefault(); }
    if (e.code === 'KeyF') { if (!IN.aim && G.run.oil > 0) beginAim('flask', 'key'); }
    if (e.code === 'KeyI' || e.code === 'Tab') { UI.satchel(); e.preventDefault(); }
    if (e.code === 'KeyJ') UI.journal();
    if (e.code === 'Escape') UI.pause();
    if (e.code === 'KeyR') { if (!IN.aim) beginAim('sling', 'key'); }
    if (e.code === 'KeyX' || e.code === 'KeyK') doAttack();
  });
  window.addEventListener('keyup', e => {
    IN.keys[e.code] = false;
    if (IN.aim && IN.aim.src === 'key' && ((IN.aim.kind === 'torch' && (e.code === 'Space' || e.code === 'KeyQ')) || (IN.aim.kind === 'flask' && e.code === 'KeyF') || (IN.aim.kind === 'sling' && e.code === 'KeyR'))) releaseAim();
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    Audio.init();
    const pt = toInternal(e.clientX, e.clientY);
    if (G.mode === 'title' || G.mode === 'camp') { UI.canvasClick(pt.x, pt.y); return; }
    if (G.mode !== 'run') return;
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') {
      IN.mouse.x = pt.x; IN.mouse.y = pt.y;
      const b = IN.touch ? hitBtn(pt.x, pt.y) : (hitBtn(pt.x, pt.y) === 'satchel' ? 'satchel' : null);
      if (b) { pressButton(b, e.pointerId, pt); return; }
      if (e.button === 0) doAttack(true);
      if (e.button === 2) beginAim('sling', 'mouse');
      return;
    }
    IN.touch = true; IN.usedTouch = true; document.body.classList.add('touch');
    const b = hitBtn(pt.x, pt.y);
    if (b) { pressButton(b, e.pointerId, pt); return; }
    if (pt.x < VIEW.w * 0.55 && !IN.stick) IN.stick = { id: e.pointerId, ox: pt.x, oy: pt.y, x: pt.x, y: pt.y };
  });
  canvas.addEventListener('pointermove', e => {
    const pt = toInternal(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') { IN.mouse.x = pt.x; IN.mouse.y = pt.y; }
    if (IN.stick && IN.stick.id === e.pointerId) { IN.stick.x = pt.x; IN.stick.y = pt.y; }
    if (IN.aim && IN.aim.id === e.pointerId) { IN.aim.x = pt.x; IN.aim.y = pt.y; }
  });
  const up = e => {
    if (IN.stick && IN.stick.id === e.pointerId) IN.stick = null;
    if (IN.aim && IN.aim.id === e.pointerId) releaseAim();
    if (e.pointerType === 'mouse' && IN.aim && IN.aim.src === 'mouse' && e.button === 2) releaseAim();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  window.addEventListener('blur', () => { IN.keys = {}; IN.stick = null; IN.aim = null; if (G.mode === 'run') UI.pause(); });
}
function pressButton(b, id, pt) {
  const p = G.player;
  if (b === 'satchel') { UI.satchel(); return; }
  if (!p || p.dead) return;
  if (b === 'attack') doAttack();
  else if (b === 'interact') doInteract();
  else if (b === 'torch' || b === 'sling' || b === 'flask') beginAim(b, 'touch', id, pt);
}
function beginAim(kind, src, id, pt) {
  if (kind === 'torch' && G.run.torches <= 0 && !(G.player.held > 0)) { floatText(G.player.x, G.player.y - 30, 'NO TORCHES', P.red3); Audio.locked(); return; }
  if (kind === 'sling' && G.run.stones <= 0) { floatText(G.player.x, G.player.y - 30, 'NO FLINT', P.red3); Audio.locked(); return; }
  IN.aim = { kind, src, id, ox: pt ? pt.x : 0, oy: pt ? pt.y : 0, x: pt ? pt.x : 0, y: pt ? pt.y : 0, t: 0 };
  G.run.aiming = true;
  if (kind === 'sling') { Audio.pull(); }
  if (kind === 'torch') hint('throw', 'Tap to swing your torch. Drag to aim, release to throw: torches land on tables and shelves, stop at walls, and light whatever they reach.');
}
// the throw target in world space, from whatever is aiming
function aimTarget() {
  const p = G.player, a = IN.aim;
  if (!a) return null;
  if (a.src === 'touch') {
    const dx = a.x - a.ox, dy = a.y - a.oy, m = Math.hypot(dx, dy);
    if (m < 6) {
      // a tap: throw in the facing direction, or sling at the nearest seen enemy
      const t = autoTarget(140);
      if (a.kind === 'sling' && t) return { x: t.x, y: t.y - 6, ang: Math.atan2(t.y - 6 - p.y + 9, t.x - p.x) };
      const d = a.kind === 'sling' ? 100 : 56;
      return { x: p.x + Math.cos(p.aim) * d, y: p.y + Math.sin(p.aim) * d, ang: p.aim };
    }
    const ang = Math.atan2(dy, dx), d = a.kind === 'sling' ? 120 : clamp(18 + (m - 6) * 2.3, 18, 136);
    return { x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d, ang };
  }
  const w = worldFromScreen(IN.mouse.x, IN.mouse.y);
  let ang = Math.atan2(w.y - p.y, w.x - p.x), d = clamp(dist(p.x, p.y, w.x, w.y), 14, 136);
  return { x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d, ang };
}
function releaseAim() {
  const a = IN.aim; if (!a) return;
  const t = aimTarget(); IN.aim = null; G.run.aiming = false;
  const p = G.player; if (!p || p.dead || !t) return;
  // a quick tap of the torch button swings the burning torch; a drag (or a held key) throws one
  const tap = a.kind === 'torch' && a.t < 0.3 && (a.src !== 'touch' || Math.hypot(a.x - a.ox, a.y - a.oy) < 6);
  if (tap) { torchStrike(p, a.src === 'touch' ? (autoTarget(40) ? Math.atan2(autoTarget(40).y - p.y, autoTarget(40).x - p.x) : p.aim) : t.ang); return; }
  if (a.kind === 'torch') { if (G.run.torches <= 0) { floatText(p.x, p.y - 30, 'NO TORCHES', P.red3); Audio.locked(); return; } startThrow(p, t.x, t.y, 'torch'); }
  else if (a.kind === 'flask') startThrow(p, t.x, t.y, 'oil');
  else if (a.kind === 'sling') { p.aim = t.ang; fireStone(p, Math.atan2(t.y - (p.y - 9), t.x - p.x), clamp(a.t / 0.5, 0.2, 1)); p.action = { kind: 'sling', t: 0, dur: 0.18 }; }
}
function torchStrike(p, ang) {
  if (p.held <= 0) { floatText(p.x, p.y - 30, 'NO TORCH LIT', P.red3); Audio.locked(); return; }
  startMelee(p, ang, 'torch');
  hint('torchstrike', 'A tap swings the torch you hold: it burns what it hits and lights what it touches. Drag to throw one instead.');
}
// light something with the torch in hand, from the interact button
function lightWithTorch(f) {
  const p = G.player;
  if (p.held <= 0) { floatText(p.x, p.y - 30, 'NO TORCH LIT', P.red3); Audio.locked(); return; }
  p.aim = Math.atan2(f.y + f.d / 2 - p.y, f.x + f.w / 2 - p.x);
  startInteract(p, 0.4, () => { if (f.lightable) lightFurn(f); else igniteFurn(f); burst(f.x + f.w / 2, f.decor ? 2 * TILE : f.y + f.d / 2, 8, { c: P.amber, speed: 30, life: 0.4, z: 6, add: true }); });
}
function autoTarget(range) {
  const p = G.player; let best = null, bd = range;
  for (const e of G.enemies) {
    if (e.dead || e.untargetable || (e.kind === 'mimic' && e.state === 'dormant')) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d < bd && Light.at(e.x, e.y - 4, G.lights) > 0.2 && Light.los(p.x, p.y - 4, e.x, e.y - 4)) { bd = d; best = e; }
  }
  return best;
}
function doAttack(mouse) {
  const p = G.player;
  let ang = p.aim;
  if (mouse && !IN.touch) { const w = worldFromScreen(IN.mouse.x, IN.mouse.y); ang = Math.atan2(w.y - p.y, w.x - p.x); }
  else { const t = autoTarget(WEAPONS[G.run.weapon].range + 18); if (t) ang = Math.atan2(t.y - p.y, t.x - p.x); }
  startMelee(p, ang);
}
function doInteract() { const it = G.interact; if (it) it.fn(); }
function readMove() {
  let mx = 0, my = 0, run = false;
  const k = IN.keys;
  if (k.KeyW || k.ArrowUp) my -= 1; if (k.KeyS || k.ArrowDown) my += 1; if (k.KeyA || k.ArrowLeft) mx -= 1; if (k.KeyD || k.ArrowRight) mx += 1;
  if (mx || my) { const m = Math.hypot(mx, my); mx /= m; my /= m; run = !!(k.ShiftLeft || k.ShiftRight); }
  if (IN.stick) {
    const dx = IN.stick.x - IN.stick.ox, dy = IN.stick.y - IN.stick.oy, R = 22, m = Math.hypot(dx, dy);
    if (m > 2) { const c = Math.min(1, m / R); mx = dx / m * c; my = dy / m * c; run = m > R * 0.95; }
    if (m > R * 1.4) { IN.stick.ox = IN.stick.x - dx / m * R * 1.4; IN.stick.oy = IN.stick.y - dy / m * R * 1.4; }
  }
  return { mx, my, run };
}

// ── update ──────────────────────────────────────────────────────────────────────
let exploreT = 0;
function update(dt) {
  G.t += dt;
  if (G.fadeDir) {
    G.fade = clamp(G.fade + G.fadeDir * dt * 2.2, 0, 1);
    if (G.fade >= 1 && G.fadeDir > 0) { G.fadeDir = 0; const cb = fadeCb; fadeCb = null; cb && cb(); }
    if (G.fade <= 0 && G.fadeDir < 0) G.fadeDir = 0;
  }
  if (G.room) {
    let moving = false;
    for (const d of G.room.doors) {
      if (d.rattle > 0) d.rattle -= dt;
      if (d.target == null) continue;
      const k = d.target > (d.openT || 0) ? 2.2 : 3;
      d.openT = (d.openT || 0) + clamp(d.target - (d.openT || 0), -dt * k, dt * k); moving = true;
      if (Math.abs(d.openT - d.target) < 0.001) { d.openT = d.target; if (!d.target) d.openT = 0; d.target = null; }
    }
    if (moving && G.mode === 'choose') collectLights();
  }
  if (G.mode !== 'run' && G.mode !== 'dying' && G.mode !== 'extracting') return;
  const p = G.player;
  if (IN.aim) IN.aim.t += dt;
  const inp = G.mode === 'run' ? readMove() : { mx: 0, my: 0, run: false };
  if (IN.aim && IN.aim.src !== 'touch' && G.mode === 'run') { const t = aimTarget(); if (t) p.aim = t.ang; }
  if (IN.aim && IN.aim.src === 'touch') { const t = aimTarget(); if (t && Math.hypot(IN.aim.x - IN.aim.ox, IN.aim.y - IN.aim.oy) > 6) p.aim = t.ang; }
  if (!p.hidden) updatePlayer(p, dt, inp);
  // door opening animation
  // bell cage animation
  const b = G.room.bell;
  if (b) { b.t += dt; if (b.state === 'descending' && b.t > 1.6) { b.state = 'down'; b.t = 0; Audio.stoneHit(); shake(1); } }
  G.flowT -= dt; if (G.flowT <= 0 || !G.flow) { G.flowT = 0.35; computeFlow(); }
  updateTorches(dt); updateProjs(dt); updateFire(dt); updateEnemies(dt); updateTrapsForEnemies(dt); updatePuzzle(dt); updateParts(dt);
  if (G.room.fx) G.room.fx.update(dt);
  if (G.mode === 'run') updateAmbient(dt);
  collectLights();
  exploreT -= dt; if (exploreT <= 0) { exploreT = 0.2; Light.explore(G.lights); }
  // light reveals hidden things
  for (const pk of G.room.pickups) if (pk.under && !pk.revealed && !pk.taken) {
    const rug = G.room.furn.find(f => f.id === pk.under);
    if (!rug || rug.charred || (rug.burning && rug.fuel < rug.fuelMax * 0.45)) { pk.revealed = true; pk.hidden = false; Audio.discover(); part('spark', pk.x, pk.y, { z: 6, life: 0.8, c: P.brass3, add: true }); hint('rugkey', 'The rug burned away. Something was hidden under it.'); }
  }
  for (const pk of G.room.pickups) if (pk.hidden && !pk.under && !pk.revealed && !pk.taken && Light.at(pk.x, pk.y - 2, G.lights) > (hasEx('lantern') ? 0.3 : 0.5)) { pk.revealed = true; Audio.discover(); part('spark', pk.x, pk.y, { z: 6, life: 0.6, c: P.amber3, add: true }); }
  for (const tr of G.room.traps) if (!tr.revealed && Light.at(tr.x, tr.y, G.lights) > (hasEx('lantern') ? 0.3 : tr.kind === 'bear' ? 0.5 : 0.55)) {
    tr.revealed = true;
    if (tr.kind === 'bear') { if (!tr.sprung) { Audio.discover(); part('spark', tr.x, tr.y - 2, { z: 2, life: 0.5, c: '#c8d0d8', add: true }); } hint('bear', 'A bear trap, set in the dirt. Walk around it, or throw a torch onto it to spring it. The jaws will put the torch out.'); }
    else hint('trap', 'Rotten boards, revealed by the light. In the dark you would have stepped right onto them.');
  }
  const hc = G.room.hatch;
  if (hc && hc.hidden) {
    if (hc.under) { const rug = G.room.furn.find(f => f.id === hc.under); if (!rug || rug.charred || (rug.burning && rug.fuel < rug.fuelMax * 0.45)) { hc.hidden = false; Audio.discover(); hint('hatchrug', 'The rug burned away. There is a trapdoor beneath it, and cold air coming up.'); } }
    else if (Light.at(hc.x, hc.y + 8, G.lights) > (hasEx('lantern') ? 0.4 : 0.62)) { hc.hidden = false; Audio.discover(); burst(hc.x, hc.y + 8, 6, { kind: 'smoke', c: '#2a3436', speed: 6, up: 6, life: 1.2 }); hint('tunnel', 'A hole low in the wall, behind the torn paper. A draught comes out of it. It leads down.'); }
  }
  if (hc && !hc.hidden && !hc.hinted) { hc.hinted = true; if (hc.kind === 'hatch' && !hc.under) hint('hatch', 'A trapdoor in the floor. Below the house there are rooms of a different kind.'); }
  // a hidden crawl-hole breathes a little dust, for those who watch closely
  if (hc && hc.hidden && hc.kind === 'tunnel' && rnd() < dt * 0.6) part('smoke', hc.x + (rnd() - 0.5) * 6, hc.y + 10, { z: 2, vz: 2, vx: (rnd() - 0.5) * 6, life: 1.6, c: '#3a3a3e', s: 1 });
  G.interact = G.mode === 'run' ? findInteract() : null;
  // darkness: with no torches left, the house closes in
  if (G.run.darkT) { G.run.darkT += dt; if (G.run.darkT > 7 && !p.dead) killPlayer('The last light went out.'); }
  // the boss's death
  if (G.boss && G.boss.dead && !G.boss.handled) { G.boss.handled = true; onBossDown(G.boss); }
  // first-encounter teaching
  if (G.run.firstRun) {
    if (G.t > 4 && G.room.type === 'start') hint('throw0', 'Hold the torch button (Space, or Q) and drag to aim. Release to throw. Light shows what the dark hides.', 0);
    if (G.room.furn.some(f => dist(f.x + f.w / 2, f.y + f.d / 2, p.x, p.y) < 40 && MAT[f.mat] && MAT[f.mat].burns && !f.decor)) hint('fire0', 'Wood and cloth burn. A torch laid against them sets them alight, and a fire will hold back what fears it.', 0);
  }
  if (G.enemies.some(e => !e.dead && e.seen)) hint('enemy0', 'Creatures here are slow, but you are fragile. Watch for the wind-up, step aside, then strike.', 0);
  // camera: smooth follow, lead slightly toward aim
  const lead = IN.aim ? 18 : 6;
  const tx = p.x + Math.cos(p.aim) * lead - VIEW.w / 2, ty = p.y - 10 + Math.sin(p.aim) * lead - VIEW.h / 2;
  G.cam.x = lerp(G.cam.x, tx, 1 - Math.pow(0.02, dt)); G.cam.y = lerp(G.cam.y, ty, 1 - Math.pow(0.02, dt));
  clampCam();
  G.shake = Math.max(0, G.shake - dt * 10);
  G.hurtFlash = Math.max(0, G.hurtFlash - dt);
  // audio bed: crackle follows nearby flames
  let flame = 0;
  for (const L of G.lights) if (L.flame) { const d = dist(L.x, L.y, p.x, p.y); if (d < 120) flame += (L.big ? 1.5 : 0.5) * (1 - d / 120); }
  Audio.update(dt, flame);
}
function onBossDown(e) {
  if (G.run.trial) { trialWon(e); return; }
  if (e.kind === 'curator') {
    S.bossDown++; save();
    G.run.beatCurator = true;
    if (!S.shards.includes('shard1') && !bagHas('shard1')) addPickup(G.room, 'shard1', 1, e.x, e.y + 6, false);
    addPickup(G.room, 'astrolabe', 1, e.x + 14, e.y + 4, false);
    showBanner('The Curator falls', 'Its frames clatter to the floor, empty');
    // the way home descends
    if (G.room.bell) { G.room.bell.state = 'up'; }
    setTimeout(() => { if (G.room.bell) pullBell(); }, 1800);
  }
  if (e.kind === 'mothlord') {
    S.mothDown = (S.mothDown || 0) + 1; save();
    const R = G.room;
    if (!S.shards.includes('shard3') && !bagHas('shard3')) addPickup(R, 'shard3', 1, e.x, e.y + 6, false);
    else addPickup(R, 'astrolabe', 1, e.x, e.y + 6, false);
    addPickup(R, 'wren', 1, e.x + 14, e.y + 4, false);
    const relics = ['wickguard', 'monocle', 'ember'].filter(x => !S.relics.includes(x) && !bagHas(x));
    if (relics.length) addPickup(R, relics[0], 1, e.x - 14, e.y + 4, false);
    for (const m of G.enemies) if (m.kind === 'mothling' && !m.dead) { m.dead = true; m.deathT = 0.4; }
    burst(e.x, e.y, 70, { kind: 'dust', c: '#8a7a64', speed: 70, up: 30, life: 2, z: 20 });
    showBanner('The Moth Lord falls', 'His wings come apart into dust');
    if (R.bell) R.bell.state = 'up';
    setTimeout(() => { if (G.room === R && R.bell) pullBell(); }, 1800);
  }
  if (e.kind === 'vane') {
    S.vaneDown = true; save();
    G.mode = 'ending';
    setTimeout(() => UI.ending(), 2200);
  }
}
function afterEnding() {
  G.mode = 'run';
  const R = G.room;
  if (!R.bell) { R.bell = { x: (R.w >> 1) * TILE - 12, y: 3 * TILE, w: 24, d: 20, state: 'up', t: 0 }; }
  setTimeout(pullBell, 800);
}

// ── lights each frame ───────────────────────────────────────────────────────────
function collectLights() {
  const L = [], p = G.player, R = G.room;
  const old = G.lightCache || new Map(); const next = new Map();
  const get = (key, o) => { const l = old.get(key) || {}; Object.assign(l, o); next.set(key, l); L.push(l); return l; };
  if (p && !p.dead && p.held > 0 && !p.hidden) {
    const h = torchHand(p.dir, p.action && p.action.kind === 'throw' && p.action.t < 0.2 ? 'throw1' : null);
    const dark = G.run.darkT ? Math.max(0, 1 - G.run.darkT / 7) : 1;
    get('player', { x: p.x + (p.dir === 'l' ? -h.x : h.x), y: p.y + h.y + 12, r: (58 + 22 * Math.min(1, p.held * 1.5)) * dark * (hasEx('lantern') ? 1.4 : 1), i: 1, seed: 1, flame: true });
  } else if (p && G.run.darkT && !p.dead) {
    get('player', { x: p.x, y: p.y, r: 30 * Math.max(0, 1 - G.run.darkT / 7), i: 0.5, seed: 1 });
  }
  for (const t of G.torches) {
    if (t.state === 'fly') get(t, { x: t.x, y: t.y, r: 40, i: 0.8, seed: t.seed });
    else if (t.state === 'lit') { const k = t.life < 10 ? 0.45 + 0.55 * t.life / 10 : 1; get(t, { x: t.x, y: t.y + (t.z ? 2 : 0), r: torchRadius() * k, i: 0.95, seed: t.seed, flame: true }); }
  }
  for (const f of R.furn) {
    if (f.burning) {
      const ramp = Math.min(1, (f.fuelMax - f.fuel) / 2), fade = Math.min(1, f.fuel / 4);
      get(f, { x: f.x + f.w / 2, y: f.decor ? 2 * TILE + 4 : f.y + f.d / 2, r: (62 + Math.min(46, f.w * 1.1)) * (0.5 + 0.5 * ramp) * (0.4 + 0.6 * fade), i: 1.1, seed: f.seed, flame: true, big: true });
    } else if (f.lightable && f.lit) get(f, { x: f.x + f.w / 2, y: f.y + f.d, r: f.type === 'brazier' ? 70 : f.type === 'firepillar' ? 124 : 62, i: f.type === 'firepillar' ? 1.05 : 0.85, seed: f.seed, flame: true });
    else if (f.glow) get(f, { x: f.x + f.w / 2, y: f.y + (f.glow.dy || 0), r: f.glow.r, i: f.glow.i, color: f.glow.color, seed: f.seed, flame: !!f.glow.flame });
    else if (f.type === 'window') get(f, { x: f.x + 7, y: 2 * TILE + 6, r: 58, i: 0.32, color: [120, 175, 210], steady: true, seed: 0 });
  }
  if (R.merchant) get(R.merchant, { x: R.merchant.x + 14, y: R.merchant.y + 4, r: 96, i: 0.9, seed: 5, flame: true });
  // the mechanism gives off a faint turquoise light while it waits, and warm gold once it is open
  if (R.puzzle) { const m = R.puzzle.mech; get(R.puzzle, { x: m.x + m.w / 2, y: m.y + 2, r: R.puzzle.solved ? 84 : 66, i: R.puzzle.solved ? 0.7 : 0.42, color: R.puzzle.solved ? [255, 200, 130] : [110, 230, 205], steady: true, seed: 3 }); }
  for (const g of G.fires) if (g.burning) get(g, { x: g.x, y: g.y, r: 54, i: 0.95, seed: g.x, flame: true, big: true });
  for (const pr of G.projs) if (pr.kind === 'wave' || (pr.kind === 'stone' && pr.fire)) get(pr, { x: pr.x, y: pr.y + 8, r: pr.kind === 'wave' ? 44 : 28, i: 0.8, seed: 2 });
  if (R.bell && R.bell.state !== 'up') get(R.bell, { x: R.bell.x + 12, y: R.bell.y + R.bell.d - 6, r: 30, i: 0.55, color: [95, 224, 200], steady: true });
  else if (R.bell) get(R.bell, { x: R.bell.x + 12, y: R.bell.y + R.bell.d - 6, r: 16, i: 0.4, color: [95, 224, 200], steady: true });
  for (const d of R.doors) {
    if (d.kind !== 'exit' || d.sealed) continue;
    const o = d.openT || 0;
    const x = d.side === 'N' ? d.tx * TILE + 8 : d.side === 'W' ? TILE + 6 : d.tx * TILE - 6, y = d.side === 'N' ? 2 * TILE + 4 : d.ty * TILE + 8;
    const col = d.green ? [90, 235, 130] : [140, 110, 255];
    if (d.hidden) get(d, { x, y: y + 6, r: 22, i: 0.2, color: col, steady: true, seed: 0 }); // a green seep round the shelf
    else get(d, { x, y, r: (d.locked ? 24 : 30) + o * 40, i: (d.locked ? 0.22 : 0.3) + o * 0.45, color: col, steady: true, seed: 0 });
  }
  for (const f of R.furn) if (f.type === 'lootchest' && !f.open) get(f, { x: f.x + 8, y: f.y + 4, r: 16, i: 0.22, color: { red: [255, 150, 80], blue: [120, 170, 255], gold: [255, 220, 110] }[f.tier], steady: true, seed: 0 });
  for (const e of G.enemies) if (e.kind === 'vane' && !e.dead && !e.dark) get(e, { x: e.x, y: e.y - 6, r: 34, i: 0.6, seed: 4, flame: true });
  G.lightCache = next; G.lights = L;
}

// ── render ──────────────────────────────────────────────────────────────────────
function render() {
  const W = VIEW.w, H = VIEW.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (G.mode === 'camp') { ctx.clearRect(0, 0, W, H); Camp.render(G.t, campState()); if (G.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${G.fade})`; ctx.fillRect(0, 0, W, H); } return; }
  if (G.mode === 'title') { renderScene(G.mode); return; }
  if (!G.room) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; }
  const t = G.t, R = G.room;
  const sh = G.shake > 0.05 ? G.shake : 0;
  const cam = { x: Math.round(G.cam.x + (sh ? (rnd() - 0.5) * sh * 2 : 0)), y: Math.round(G.cam.y + (sh ? (rnd() - 0.5) * sh * 2 : 0)) };
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(R.bg, -cam.x, -cam.y);
  const S2 = (x, y) => [Math.round(x - cam.x), Math.round(y - cam.y)];
  // wall decor, doors, flat things
  for (const d of R.doors) { const [x, y] = S2(d.tx * TILE, d.ty * TILE); drawDoor(ctx, d, x, y, t, R); }
  for (const f of R.furn) if (f.decor) { const [x, y] = S2(f.x, f.y); drawFurn(ctx, f, x, -cam.y + 0, t); }
  for (const f of R.furn) if (f.flat) { const [x, y] = S2(f.x, f.y); drawFurn(ctx, f, x, y, t); }
  // traps
  if (R.hatch && !R.hatch.hidden) { const [x, y] = S2(R.hatch.x, R.hatch.y); drawHatch(ctx, R.hatch, x, y, t); }
  for (const tr of R.traps) {
    const [x, y] = S2(tr.x, tr.y);
    if (tr.kind === 'bear') { if (tr.revealed || tr.sprung) drawBearTrap(ctx, tr, x, y, t); }
    else if (tr.sprung) { rect(ctx, x - 6, y - 3, 12, 6, '#050404'); rect(ctx, x - 6, y - 3, 12, 1, P.woodD); }
    else if (tr.revealed) { ctx.fillStyle = 'rgba(10,6,4,0.55)'; ctx.fillRect(x - 6, y - 3, 12, 6); for (let i = -5; i < 6; i += 3) rect(ctx, x + i, y - 3 + (i & 1), 1, 5, '#1a0e08'); }
  }
  if (R.fx) R.fx.drawFloor(ctx, S2, t);
  // oil slicks and ground fires
  for (const g of G.fires) { const [x, y] = S2(g.x, g.y); ctx.fillStyle = g.burning ? 'rgba(30,14,6,0.7)' : 'rgba(40,30,12,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, g.r, g.r * 0.6, 0, 0, TAU); ctx.fill(); }
  // y-sorted world
  const list = [];
  for (const f of R.furn) if (!f.decor && !f.flat) list.push({ y: f.y + f.d, f });
  for (const pk of R.pickups) if (!pk.taken && (!pk.hidden || pk.revealed || (G.run.relic === 'monocle'))) list.push({ y: pk.y + (pk.z ? 30 : 0), pk });
  for (const tt of G.torches) if (tt.state !== 'fly') list.push({ y: tt.y + (tt.on ? tt.on.d : 0), tt });
  for (const e of G.enemies) if (!(e.kind === 'mimic' && e.state === 'dormant')) list.push({ y: e.y, e });
  if (G.player && !G.player.hidden) list.push({ y: G.player.y, pl: G.player });
  if (R.chest) list.push({ y: R.chest.y + R.chest.d, ch: R.chest });
  if (R.bell) list.push({ y: R.bell.y + R.bell.d, bell: R.bell });
  list.sort((a, b) => a.y - b.y);
  // character shadows first
  for (const it of list) if (it.e || it.pl) { const o = it.e || it.pl; if (o.dead && o.deathT > 0.6) continue; const [x, y] = S2(o.x, o.y); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, (o.r || 4) + 1, 2, 0, 0, TAU); ctx.fill(); }
  const flames = [];
  // a burning rug lies flat on the floor, but its flames still stand up and show
  for (const f of R.furn) if (f.flat && f.burning) { const [x, y] = S2(f.x, f.y); drawFurnFire(f, x, y, t, flames); }
  for (const it of list) {
    if (it.f) { const [x, y] = S2(it.f.x, it.f.y); drawFurn(ctx, it.f, x, y, t); if (it.f.burning) drawFurnFire(it.f, x, y, t, flames); }
    else if (it.pk) { const [x, y] = S2(it.pk.x, it.pk.y); const a = it.pk.hidden && !it.pk.revealed ? 0 : 1; if (a) drawPickup(ctx, it.pk, x, y, t); }
    else if (it.tt) { const tt = it.tt; const [x, y] = S2(tt.x, tt.y); drawTorchObj(ctx, x, y, tt.z * 0.6, tt.ang, t, tt.seed, tt.state === 'lit' ? tt.life / tt.max * 2 : 0, null); if (tt.state === 'lit') flames.push([x + 3 * (Math.cos(tt.ang) >= 0 ? 1 : -1), y - tt.z * 0.6 - 3, 0.8]); }
    else if (it.e) drawEnemy(it.e, S2, t);
    else if (it.pl) { const fl = drawPlayerFull(it.pl, S2, t); if (fl) flames.push([fl.x, fl.y, 1]); }
    else if (it.ch) { const [x, y] = S2(it.ch.x, it.ch.y); drawChest(ctx, it.ch, x, y, t); }
    else if (it.bell) { const [x, y] = S2(it.bell.x, it.bell.y); drawBellCage(ctx, it.bell, x, y, t, it.bell.state === 'down'); if (it.bell.state === 'rising' && G.player.hidden) { /* Elias inside */ } }
  }
  // flying things
  for (const tt of G.torches) if (tt.state === 'fly') { const [x, y] = S2(tt.x, tt.y); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 2, y, 5, 1); drawTorchObj(ctx, x, y, tt.z * 0.6, tt.ang, t, tt.seed, 1, tt.spin); flames.push([x, y - tt.z * 0.6, 0.6]); }
  for (const pr of G.projs) {
    const [x, y] = S2(pr.x, pr.y);
    if (pr.kind === 'stone') { for (let i = 0; i < pr.trail.length - 2; i += 2) { const [tx, ty] = S2(pr.trail[i], pr.trail[i + 1]); px(ctx, tx, ty, pr.fire ? P.orange : 'rgba(200,200,210,0.35)'); } rect(ctx, x - 1, y - 1, 2, 2, pr.fire ? P.amber2 : P.stone3); if (pr.fire) flames.push([x, y, 0.4]); }
    else if (pr.kind === 'flask') { const yy = y - pr.z * 0.6; rect(ctx, x - 1, yy - 2, 3, 4, '#a8742a'); px(ctx, x, yy - 3, P.wood2); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 1, y, 3, 1); }
    else if (pr.kind === 'wave') { for (let i = -2; i <= 2; i++) drawFlame(ctx, x + Math.cos(pr.ang + Math.PI / 2) * i * 3, y + Math.sin(pr.ang + Math.PI / 2) * i * 2, 1 - Math.abs(i) * 0.15, t, i * 2); flames.push([x, y - 3, 1.2]); }
  }
  for (const g of G.fires) if (g.burning) { const [x, y] = S2(g.x, g.y); for (let i = 0; i < 4; i++) drawFlame(ctx, x - g.r * 0.6 + i * g.r * 0.4, y + ((i * 3) % 4) - 2, 0.9, t, g.x + i); flames.push([x, y - 4, 1.4]); }
  if (R.fx) R.fx.drawAir(ctx, S2, t);
  // non-additive particles
  for (const p of G.parts) {
    if (p.add || p.kind === 'shadow') continue;
    const [x, y] = S2(p.x, p.y - p.z);
    const a = clamp(p.life / p.max, 0, 1);
    if (p.kind === 'smoke') { ctx.fillStyle = p.c; ctx.globalAlpha = a * 0.45; ctx.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s); ctx.globalAlpha = 1; }
    else { ctx.globalAlpha = Math.min(1, a * 1.5); px(ctx, x, y, p.c); ctx.globalAlpha = 1; }
  }
  // ── lighting
  const ambient = R.ambient || (R.type === 'final' ? '#06040a' : R.type === 'puzzle' ? '#191b25' : R.type === 'under' ? (R.dark ? '#000000' : '#030506') : '#05050b');
  Light.render(cam, G.lights, t, ambient);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(Light.canvas(), 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  // flame glows, embers, eyes in the dark
  for (const d of R.doors) { const [x, y] = S2(d.tx * TILE, d.ty * TILE); drawDoorGlow(ctx, d, x, y, t); }
  for (const [x, y, s] of flames) glowDot(ctx, x, y, 7 * s + flick(t, x) * 0.6, 'rgba(255,170,90,A)', 0.35);
  for (const p of G.parts) if (p.add) { const [x, y] = S2(p.x, p.y - p.z); const a = clamp(p.life / p.max, 0, 1); ctx.globalAlpha = a; px(ctx, x, y, p.c); ctx.globalAlpha = 1; }
  ctx.globalCompositeOperation = 'source-over';
  for (const e of G.enemies) drawEnemyEyes(e, S2, t);
  if (R.fx && R.fx.drawLit) R.fx.drawLit(ctx, S2, t);
  if (G.run.relic === 'monocle') for (const pk of R.pickups) if (!pk.taken && pk.hidden && !pk.under && !pk.revealed && dist(pk.x, pk.y, G.player.x, G.player.y) < 90 && Math.sin(t * 2 + pk.x) > 0.7) { const [x, y] = S2(pk.x, pk.y); px(ctx, x, y - 3, P.turq2); }
  for (const p of G.parts) if (p.kind === 'shadow') { const [x, y] = S2(p.x, p.y); ctx.fillStyle = `rgba(0,0,0,${0.7 * p.life / p.max})`; ctx.beginPath(); ctx.ellipse(x, y - 10, 5, 12, 0, 0, TAU); ctx.fill(); }
  // throw preview
  if (IN.aim && G.mode === 'run') drawAimPreview(S2, t);
  // floating text and interact label
  for (const f of G.floats) { const [x, y] = S2(f.x, f.y); const w = textWidth(f.str); ctx.globalAlpha = Math.min(1, f.life * 1.5); drawText(ctx, f.str, x - w / 2, y, f.c, 1, '#000'); ctx.globalAlpha = 1; }
  if (G.interact && !IN.touch) { const [x, y] = S2(G.interact.x, G.interact.y); const s = '[E] ' + G.interact.label; drawText(ctx, s, x - textWidth(s) / 2, y - 26, P.paper, 1, '#000'); }
  else if (G.interact) { const [x, y] = S2(G.interact.x, G.interact.y); rect(ctx, x - 1, y - 22 + Math.round(Math.sin(t * 4)), 3, 3, P.amber2); }
  // vignette and hurt
  drawVignette(W, H);
  if (G.hurtFlash > 0) { ctx.fillStyle = `rgba(150,20,20,${G.hurtFlash * 0.5})`; ctx.fillRect(0, 0, W, H); }
  drawHUD(t);
  if (G.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${G.fade})`; ctx.fillRect(0, 0, W, H); }
}
let vigC = null, vigK = '';
function drawVignette(W, H) {
  const k = W + 'x' + H;
  if (vigK !== k) {
    vigK = k; let vx; [vigC, vx] = makeCanvas(W, H);
    const g = vx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,8,0.55)'); vx.fillStyle = g; vx.fillRect(0, 0, W, H);
  }
  ctx.drawImage(vigC, 0, 0);
  const p = G.player;
  if (p && p.hp <= 1 && !p.dead) { ctx.globalAlpha = 0.35 + Math.sin(G.t * 3) * 0.15; ctx.drawImage(vigC, 0, 0); ctx.globalAlpha = 1; }
}
function drawFurnFire(f, x, y, t, flames) {
  const vh = Math.round(f.h * 0.6);
  const n = Math.max(2, Math.round(f.w / 7)), ramp = Math.min(1, (f.fuelMax - f.fuel) / 2), fade = Math.min(1, f.fuel / 4);
  const s = (0.7 + Math.min(0.9, f.w / 40)) * ramp * (0.4 + 0.6 * fade);
  for (let i = 0; i < n; i++) {
    const fx = x + 2 + (i + 0.5) * (f.w - 4) / n, fy = f.decor ? 30 - Math.round(G.cam.y) + 0 : y - vh + f.d * 0.6 + ((i * 7) % 3);
    drawFlame(ctx, fx, f.decor ? y + 30 - (i % 2) * 6 : fy, s * (0.8 + ((i * 13) % 5) / 10), t, f.seed + i * 1.7);
    if (i % 2 === 0) flames.push([fx, (f.decor ? y + 24 : fy - 4), s]);
  }
}
function drawPlayerFull(p, S2, t) {
  const [x, y] = S2(p.x, p.y);
  if (p.dead) {
    // fallen: hat tumbled off, torch guttering on the floor
    const k = Math.min(1, p.deadT * 3);
    rect(ctx, x - 8, y - 4, 14, 5, EL.coat); rect(ctx, x - 9, y - 3, 3, 3, EL.skin); rect(ctx, x + 6, y - 3, 3, 3, EL.boot); rect(ctx, x - 2, y - 5, 6, 2, EL.pack); rect(ctx, x - 4, y - 6, 3, 2, EL.tube);
    rect(ctx, x - 14 - k * 4, y + 1, 6, 2, EL.hat); rect(ctx, x - 13 - k * 4, y, 4, 1, EL.band);
    return null;
  }
  const a = p.action;
  const pose = a && a.kind === 'throw' ? (a.t < 0.2 ? 'throw1' : 'throw2') : a && a.kind === 'melee' ? 'swing' : null;
  const flash = p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0 && p.inv > 0.6;
  const crouch = a && (a.kind === 'pickup' || a.kind === 'interact');
  // weapon swing: arm and blade sweep from his left to his right, then follow through
  let arm = null, slash = null;
  if (a && a.kind === 'melee') {
    const ss = swingState(a), sh = swordShoulder(p.dir);
    const bob = p.moving ? 0 : 0;
    const ox = x + sh.x, oy = y + sh.y + bob;
    const reachHand = ss.ph === 'wind' ? 4 : 5.5;
    const hx = ox + Math.cos(ss.b) * reachHand, hy = oy + Math.sin(ss.b) * reachHand * 0.75;
    const len = a.weapon === 'knife' ? 11 : a.weapon === 'sabre' ? 19 : a.weapon === 'torch' ? 10 : 18;
    if (a.weapon === 'torch') var torchHead = { x: Math.round(ox + Math.cos(ss.b) * (reachHand + 10)), y: Math.round(oy + Math.sin(ss.b) * (reachHand + 10) * 0.75) };
    const fade = ss.ph === 'recover' && ss.k > 0.7 ? 1 - (ss.k - 0.7) / 0.3 : 1;
    arm = () => {
      ctx.globalAlpha = fade;
      // sleeve from shoulder to hand, two pixels thick, then the hand
      for (let i = 0; i <= 5; i++) { const f = i / 5, ax = ox + (hx - ox) * f, ay = oy + (hy - oy) * f; rect(ctx, Math.round(ax) - 1, Math.round(ay) - 1, 2, 2, flash ? '#fff' : i > 3 ? EL.coatD : EL.coat); }
      drawWeapon(ctx, hx, hy, ss.b, a.weapon, p.heat, flash);
      rect(ctx, Math.round(hx) - 1, Math.round(hy) - 1, 2, 2, flash ? '#fff' : EL.skin); px(ctx, Math.round(hx), Math.round(hy), EL.skinD);
      ctx.globalAlpha = 1;
    };
    const r1 = 5 + len * 0.3, r2 = 5.5 + len;
    const rgb = (a.weapon === 'poker' && p.heat > 0) || a.weapon === 'torch' ? '255,176,96' : '224,236,255';
    if (ss.ph === 'active') slash = () => drawSlash(ctx, ox, oy, ss.start - 0.6 + (ss.b - ss.start + 0.6) * 0.15, ss.b, r1, r2, 0.75, rgb);
    else if (ss.ph === 'recover' && ss.k < 0.4) slash = () => drawSlash(ctx, ox, oy, ss.start + (ss.end - ss.start) * (ss.k / 0.4) * 0.9, ss.b, r1, r2, 0.75 * (1 - ss.k / 0.4), rgb);
    var behind = Math.sin(ss.b) < -0.35;
  }
  if (arm && behind) arm();
  drawPlayer(ctx, x, y, { dir: p.dir, phase: p.phase, moving: p.moving, run: p.running, pose, crouch, flash }, t);
  let fl = null;
  if (torchHead) fl = { x: torchHead.x, y: torchHead.y };
  else if (p.held > 0) {
    const pos = drawHeldTorch(ctx, x, y + (crouch ? 2 : 0), p.dir, pose === 'swing' ? null : pose, t, Math.min(1, p.held * 2), flash);
    if (pos) fl = { x: pos.x, y: pos.y };
  }
  if (pose === 'throw1') { const h = torchHand(p.dir, 'throw1'); const hx = x + (p.dir === 'l' ? -h.x : h.x), hy = y + h.y; rect(ctx, hx, hy - 3, 1, 5, P.wood2); drawFlame(ctx, hx, hy - 3, 0.7, t, 7); }
  if (arm && !behind) arm();
  if (slash) slash();
  // slingshot drawn back while aiming
  if (IN.aim && IN.aim.kind === 'sling' && G.mode === 'run') {
    const ang = p.aim, pull = clamp(IN.aim.t / 0.5, 0, 1);
    const fx = x + Math.cos(ang) * 7, fy = y - 9 + Math.sin(ang) * 5;
    rect(ctx, fx - 1, fy - 2, 3, 1, P.wood3); px(ctx, fx - 1, fy - 3, P.wood3); px(ctx, fx + 1, fy - 3, P.wood3); px(ctx, fx, fy - 1, P.wood3);
    const bx = fx - Math.cos(ang) * (2 + pull * 5), by = fy - Math.sin(ang) * (2 + pull * 4);
    ctx.strokeStyle = '#7a4a3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx - 1.5, fy - 2.5); ctx.lineTo(bx, by); ctx.lineTo(fx + 1.5, fy - 2.5); ctx.stroke();
    rect(ctx, bx - 1, by - 1, 2, 2, P.stone3);
  }
  if (p.heat > 0 && rnd() < 0.3) part('ember', p.x + Math.cos(p.aim) * 6, p.y, { z: 8, vz: 10, life: 0.4, c: P.orange, add: true });
  return fl;
}
function drawEnemy(e, S2, t) {
  const [x, y] = S2(e.x, e.y);
  if (e.dead) {
    const k = e.deathT;
    if (k > 1.2) return;
    ctx.globalAlpha = Math.max(0, 1 - k / 1.2);
  }
  const fns = { hollowling: drawHollowling, moth: drawMoth, snuffer: drawSnuffer, mimic: drawMimicAwake, lintel: drawLintel, curator: drawCurator, vane: drawVane, mothlord: drawMothLord, mothling: drawMothling };
  if (e.kind === 'shade') drawShadeBody(ctx, e, x, y, t);
  else if (e.dead && e.kind === 'hollowling') { rect(ctx, x - 2, y - 3, 5, 4, P.bone); px(ctx, x - 1, y - 2, '#111'); px(ctx, x + 1, y - 2, '#111'); rect(ctx, x + 2, y - 2, 2, 1, P.paperD); }
  else fns[e.kind](ctx, e, x, y - (e.dead ? 0 : 0), t);
  if (e.burning && !e.dead && e.kind !== 'lintel' && e.kind !== 'curator' && e.kind !== 'mothlord') { drawFlame(ctx, x - 2, y - (e.hgt || 8) * 0.6, 0.6, t, e.seed); drawFlame(ctx, x + 2, y - (e.hgt || 8) * 0.4, 0.5, t, e.seed + 2); }
  // wind-up telegraph: a small warm warning mark above the head
  if (!e.dead && (e.state === 'wind' || (e.kind === 'mothlord' && /wind$/.test(e.state))) && e.kind !== 'shade') { const yy = y - (e.hgt || 8) * 2 - 8; rect(ctx, x, yy, 1, 3, P.red3); px(ctx, x, yy + 4, P.red3); }
  ctx.globalAlpha = 1;
}
function drawEnemyEyes(e, S2, t) {
  if (e.dead) return;
  const [x, y] = S2(e.x, e.y);
  const p = G.player, d = dist(e.x, e.y, p.x, p.y);
  const L = Light.at(e.x, e.y - 6, G.lights);
  const range = G.run.relic === 'monocle' ? 150 : 110;
  if (e.kind === 'mothlord') return drawMothLordGlow(ctx, e, x, y, t);
  if (e.kind === 'mothling') { if (L < 0.25 && d < range && Math.sin(t * 3 + e.seed * 5) > 0.3) { ctx.globalAlpha = 0.5; px(ctx, x, y - Math.round(e.z || 10) - 2, '#c8b898'); ctx.globalAlpha = 1; } return; }
  if (e.kind === 'curator' && !e.unshrouded && L < 0.45 && d < 170) {
    // a pale shape in the dark: you can see it is there, not what it is doing
    ctx.globalAlpha = 0.16 + Math.sin(t * 0.8) * 0.04; ctx.fillStyle = '#cfc8b8';
    for (let i = 0; i < 40; i += 2) { const w = 6 + i / 4; ctx.fillRect(x - w, y - 42 + i, w * 2, 2); }
    ctx.globalAlpha = 1; return;
  }
  if (e.kind === 'shade') { if (d < range && L < 0.35) { const blink = Math.sin(t * 0.9 + e.seed) > -0.95; if (blink) drawEyes(ctx, x, y - 16, e.state === 'wind' ? '#ffffff' : '#d8e0f0', 1, e.face); } return; }
  if (L > 0.22 || d > range) return;
  // in the dark, only eyes and pale masks give them away, and only sometimes
  if (e.kind === 'hollowling' && Math.sin(t * 0.7 + e.seed) > 0.2) { ctx.globalAlpha = 0.35; rect(ctx, x - 1 + (e.face < 0 ? -1 : 0), y - 13, 4, 4, '#8a8478'); ctx.globalAlpha = 1; }
  if (e.kind === 'snuffer' && Math.sin(t * 0.5 + e.seed) > 0.4) { ctx.globalAlpha = 0.5; rect(ctx, x - 2, y - 34, 5, 2, P.brassD); ctx.globalAlpha = 1; }
  if (e.kind === 'moth') { drawEyes(ctx, x, y - 11, 'rgba(95,224,200,0.6)', 1); }
  if (e.kind === 'mimic' && e.state !== 'dormant') drawEyes(ctx, x, y - 20, P.amber2, 1);
  if (e.kind === 'lintel') px(ctx, x, y - 34, e.state === 'wind' ? P.red3 : P.turq);
  if (e.kind === 'vane' && Math.sin(t * 1.3) > 0.3) px(ctx, x + (e.face < 0 ? -2 : 2), y - 21, P.turq2);
  if (e.kind === 'curator' && e.unshrouded) { px(ctx, x - 2, y - 46, P.turq2); px(ctx, x + 1, y - 46, P.turq2); }
}
function drawAimPreview(S2, t) {
  const p = G.player, tg = aimTarget(); if (!tg) return;
  const a = IN.aim;
  if (a.kind === 'sling') {
    // a short sight line
    for (let i = 10; i < 70; i += 6) { const [x, y] = S2(p.x + Math.cos(tg.ang) * i, p.y - 9 + Math.sin(tg.ang) * i); ctx.globalAlpha = 0.6 - i / 140; px(ctx, x, y, P.paper); }
    ctx.globalAlpha = 1; return;
  }
  // simulate the arc so the preview matches the real throw, walls included
  const sim = { x: p.x, y: p.y, z: 16 };
  const d = clamp(dist(p.x, p.y, tg.x, tg.y), 10, 140), ang = Math.atan2(tg.y - p.y, tg.x - p.x), tf = 0.42 + d / 380;
  Object.assign(sim, { vx: Math.cos(ang) * d / tf, vy: Math.sin(ang) * d / tf, vz: (0.5 * GRAV * tf * tf - 16) / tf, state: 'fly', spin: 0 });
  let land = null; const pts = [];
  for (let i = 0; i < 80 && sim.state === 'fly'; i++) { flyArc(sim, 1 / 60, o => { land = o; }); if (i % 3 === 0) pts.push([sim.x, sim.y - sim.z * 0.6]); }
  const col = a.kind === 'flask' ? '#c8a050' : P.amber2;
  pts.forEach(([x, y], i) => { const [sx, sy] = S2(x, y); ctx.globalAlpha = 0.25 + 0.5 * (i / pts.length); px(ctx, sx, sy, col); });
  ctx.globalAlpha = 1;
  if (land) {
    const [lx, ly] = S2(land.x, land.y - (land.z || 0) * 0.6);
    const pulse = Math.round(Math.sin(t * 6));
    ctx.strokeStyle = col; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(lx, ly, 5 + pulse, 3, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    if (land.on) drawText(ctx, 'ON ' + land.on.type.toUpperCase(), lx - textWidth('ON ' + land.on.type.toUpperCase()) / 2, ly - 14, P.paper, 1, '#000');
  }
}

// ── HUD: brass, leather and pixel numerals ──────────────────────────────────────
function drawPlate(x, y, w, h) {
  rect(ctx, x, y, w, h, '#120c08'); rect(ctx, x + 1, y + 1, w - 2, h - 2, '#2a1a10'); rect(ctx, x + 1, y + 1, w - 2, 1, '#4a2e1a');
  px(ctx, x + 2, y + 2, P.brass); px(ctx, x + w - 3, y + 2, P.brass); px(ctx, x + 2, y + h - 3, P.brassD); px(ctx, x + w - 3, y + h - 3, P.brassD);
}
function drawCoin(b, active, t, label) {
  const x = Math.round(b.x), y = Math.round(b.y), r = Math.round(b.r);
  ctx.globalAlpha = 0.92;
  ellipse(ctx, x, y + 1, r, r, 'rgba(0,0,0,0.5)');
  ellipse(ctx, x, y, r, r, active ? P.brass2 : P.brassD);
  ellipse(ctx, x, y, r - 1, r - 1, active ? P.brass : '#5a4420');
  ellipse(ctx, x, y, r - 3, r - 3, active ? '#4a2e1a' : '#24160c');
  ellipse(ctx, x, y - 1, r - 4, r - 4, active ? '#5a3a22' : '#2e1c10');
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; px(ctx, x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), P.brass3); }
  ctx.globalAlpha = 1;
}
function drawHUD(t) {
  const W = VIEW.w, H = VIEW.h, run = G.run, p = G.player;
  if (!run || !p) return;
  // hearts
  drawPlate(4, 4, 8 + run.maxHp * 9, 13);
  for (let i = 0; i < run.maxHp; i++) {
    const x = 8 + i * 9, y = 7, fill = clamp(p.hp - i, 0, 1); // 1 full, 0.5 half, 0 empty
    const heart = (c, hl) => { rect(ctx, x, y + 1, 7, 3, c); rect(ctx, x + 1, y, 2, 1, c); rect(ctx, x + 4, y, 2, 1, c); rect(ctx, x + 1, y + 4, 5, 1, c); rect(ctx, x + 2, y + 5, 3, 1, c); px(ctx, x + 3, y + 6, c); px(ctx, x + 1, y + 1, hl); };
    heart(fill >= 1 ? P.red3 : '#2a1414', fill >= 1 ? '#e08070' : '#3a2020');
    if (fill > 0 && fill < 1) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, 4, 7); ctx.clip(); heart(P.red3, '#e08070'); ctx.restore(); } // the left half
  }
  // torches: count and the burning torch in hand
  const ty = 20;
  drawPlate(4, ty, 58, 15);
  drawIcon(ctx, 'torch', 2, ty - 1, t);
  const low = run.torches <= 8;
  drawText(ctx, String(run.torches), 17, ty + 4, low ? (Math.sin(t * 4) > 0 ? P.red3 : P.amber2) : P.amber2, 1);
  // burn gauge for the torch in hand
  const gx = 37, gy = ty + 5, gw = 21;
  rect(ctx, gx, gy, gw, 5, '#0a0604'); rect(ctx, gx + 1, gy + 1, Math.round((gw - 2) * clamp(p.held, 0, 1)), 3, p.held < 0.2 ? P.red3 : P.orange2);
  rect(ctx, gx + 1, gy + 1, Math.round((gw - 2) * clamp(p.held, 0, 1)), 1, P.amber2);
  // flint
  drawPlate(4, ty + 17, 40, 13);
  drawIcon(ctx, 'stone', 3, ty + 15, t);
  drawText(ctx, String(run.stones), 19, ty + 20, P.stone3, 1);
  if (run.keys > 0) { drawPlate(4, ty + 32, 30, 13); drawIcon(ctx, 'key', 3, ty + 30, t); drawText(ctx, String(run.keys), 19, ty + 35, P.brass3, 1); }
  // depth marker
  const dtxt = run.depth ? 'ROOM ' + run.depth : 'FOYER';
  if (!(G.boss && !G.boss.dead)) drawText(ctx, dtxt, W / 2 - textWidth(dtxt) / 2, 5, 'rgba(232,220,188,0.45)', 1);
  // boss bar
  const boss = G.boss;
  if (boss && !boss.dead) {
    const bw = Math.min(180, W - 80), bx = Math.round(W / 2 - bw / 2), by = 15;
    drawPlate(bx - 3, by - 2, bw + 6, 9);
    rect(ctx, bx, by + 1, bw, 3, '#0a0604'); rect(ctx, bx, by + 1, Math.round(bw * boss.hp / boss.maxHp), 3, boss.kind === 'vane' ? P.teal4 : boss.kind === 'mothlord' ? '#c8902e' : P.bone);
    const nm = boss.kind === 'vane' ? 'THEODRIC VANE' : boss.kind === 'mothlord' ? 'THE MOTH LORD' : 'THE SHROUDED CURATOR';
    drawText(ctx, nm, W / 2 - textWidth(nm) / 2, by + 9, P.paper, 1, '#000');
  }
  // satchel button (always)
  drawCoin(BTN.satchel, true, t); drawIcon(ctx, 'satchel', BTN.satchel.x - 8, BTN.satchel.y - 8, t);
  if (run.bag.length) { const n = run.bag.reduce((a, b) => a + b.qty, 0); ellipse(ctx, BTN.satchel.x + 8, BTN.satchel.y + 7, 4, 4, P.red2); drawText(ctx, n > 9 ? '+' : String(n), BTN.satchel.x + 6, BTN.satchel.y + 4, P.paper); }
  // equipped weapon tag (desktop)
  if (!IN.touch) {
    const wn = WEAPONS[run.weapon].name.toUpperCase().replace("EXPLORER'S ", '');
    const pw = 26 + textWidth(wn);
    drawPlate(4, H - 20, pw, 16);
    drawIcon(ctx, ITEMS['w_' + run.weapon].icon, 4, H - 20, t);
    drawText(ctx, wn, 21, H - 15, P.paper, 1);
    if (run.oil > 0) { drawPlate(pw + 7, H - 20, 46, 16); drawIcon(ctx, 'oil', pw + 7, H - 20, t); drawText(ctx, 'F ' + run.oil, pw + 24, H - 15, P.amber, 1); }
    return;
  }
  // touch controls
  if (IN.stick) {
    const s = IN.stick;
    ctx.globalAlpha = 0.5; ellipse(ctx, s.ox, s.oy, 22, 22, 'rgba(20,12,8,0.6)'); ctx.strokeStyle = P.brassD; ctx.beginPath(); ctx.arc(s.ox, s.oy, 22, 0, TAU); ctx.stroke();
    const dx = s.x - s.ox, dy = s.y - s.oy, m = Math.min(22, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    ctx.globalAlpha = 0.85; drawCoin({ x: s.ox + Math.cos(a) * m, y: s.oy + Math.sin(a) * m, r: 8 }, true, t); ctx.globalAlpha = 1;
  }
  const aimK = IN.aim && IN.aim.kind;
  drawCoin(BTN.attack, true, t); drawIcon(ctx, ITEMS['w_' + run.weapon].icon, BTN.attack.x - 8, BTN.attack.y - 8, t);
  drawCoin(BTN.torch, aimK === 'torch' || run.torches > 0, t); drawIcon(ctx, 'torch', BTN.torch.x - 8, BTN.torch.y - 9, t);
  drawCoin(BTN.sling, aimK === 'sling' || run.stones > 0, t); drawIcon(ctx, 'slingshot', BTN.sling.x - 8, BTN.sling.y - 8, t);
  if (run.oil > 0) { drawCoin(BTN.flask, true, t); drawIcon(ctx, 'oil', BTN.flask.x - 8, BTN.flask.y - 8, t); drawText(ctx, String(run.oil), BTN.flask.x + 4, BTN.flask.y + 3, P.amber2, 1, '#000'); }
  if (G.interact) {
    const b = BTN.interact;
    drawCoin(b, true, t);
    const lab = G.interact.label;
    rect(ctx, b.x - 3, b.y - 4, 6, 7, P.paper); rect(ctx, b.x - 4, b.y - 1, 1, 3, P.paper); rect(ctx, b.x - 2, b.y - 6, 1, 2, P.paper); rect(ctx, b.x, b.y - 6, 1, 2, P.paper); rect(ctx, b.x + 2, b.y - 5, 1, 2, P.paper);
    drawText(ctx, lab, b.x - textWidth(lab) / 2, b.y - b.r - 9, P.paper, 1, '#000');
  }
  // aiming line from the button drag
  if (IN.aim && IN.aim.src === 'touch') { ctx.strokeStyle = 'rgba(240,168,74,0.5)'; ctx.beginPath(); ctx.moveTo(IN.aim.ox, IN.aim.oy); ctx.lineTo(IN.aim.x, IN.aim.y); ctx.stroke(); }
}

function campState() { return { crates: S.upgrades.crates || 0, medic: !!S.upgrades.surgeon }; }
// ── title and camp scenes on canvas ─────────────────────────────────────────────
const sceneCv = makeCanvas(320, 180);
function sceneXform() {
  const W = VIEW.w, H = VIEW.h, land = W >= H;
  const s = land ? Math.max(W / 320, H / 180) : Math.min(W / 320, H / 180) * 1.0;
  return { s, ox: (W - 320 * s) / 2, oy: (H - 180 * s) / 2 };
}
function renderScene(mode) {
  const [c, x] = sceneCv;
  if (mode === 'title') drawTitle(x, G.t);

  const f = sceneXform();
  ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round(f.ox), Math.round(f.oy), Math.round(320 * f.s), Math.round(180 * f.s));
  if (G.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${G.fade})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
}

// ── boot ────────────────────────────────────────────────────────────────────────
let lastT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;
  let sdt = dt;
  if (G.hitstop > 0) { G.hitstop -= dt; sdt = dt * 0.05; }
  if (UI.open() && (G.mode === 'run')) sdt = 0;
  if (G.mode === 'title' || G.mode === 'camp') G.t += dt;
  if (G.mode === 'camp') Audio.update(dt, 0.9);
  if (G.mode === 'title' || G.mode === 'camp') { if (G.fadeDir) { G.fade = clamp(G.fade + G.fadeDir * dt * 2.2, 0, 1); if (G.fade >= 1 && G.fadeDir > 0) { G.fadeDir = 0; const cb = fadeCb; fadeCb = null; cb && cb(); } if (G.fade <= 0 && G.fadeDir < 0) G.fadeDir = 0; } }
  else update(sdt);
  render();
  requestAnimationFrame(frame);
}
function boot() {
  canvas = document.getElementById('game'); ctx = canvas.getContext('2d');
  Light.init(320, 180);
  resize(); window.addEventListener('resize', resize);
  setupInput();
  Audio.setEnabled(S.sound !== false);
  UI.init();
  UI.title();
  requestAnimationFrame(frame);
}
function goCamp() {
  G.mode = 'camp'; G.room = null; G.run = null; G.player = null; G.boss = null;
  IN.aim = null; IN.stick = null;
  G.fade = 1; fadeIn();
  UI.camp();
}
function beginExpedition() {
  Audio.init(); Audio.door();
  fadeOut(() => { UI.hideCamp(); startRun(); G.fade = 1; fadeIn(); });
}
window.addEventListener('load', boot);
