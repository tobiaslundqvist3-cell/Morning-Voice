'use strict';
// ── The world's vocabulary: every item, creature, room and page has a reason to exist.

// Materials decide what burns. Wood catches, cloth catches fast, paper is hungry, stone and metal never burn.
const MAT = {
  wood:  { burns: true,  ignite: 4.5, fuel: 26, color: '#6a3a1e' },
  cloth: { burns: true,  ignite: 2.2, fuel: 15, color: '#6b2a36' },
  paper: { burns: true,  ignite: 1.6, fuel: 20, color: '#b9a983' },
  wicker:{ burns: true,  ignite: 1.6, fuel: 12, color: '#a07a44' },
  oil:   { burns: true,  ignite: 0.8, fuel: 3,  color: '#3a2a1a', explodes: true },
  stone: { burns: false }, metal: { burns: false }, glass: { burns: false }
};

// Furniture: footprint w×d in px, height (for torches landing on top), material, solid?
const FURN = {
  chair:     { w: 10, d: 9,  h: 9,  mat: 'wood' },
  armchair:  { w: 14, d: 12, h: 11, mat: 'cloth' },
  sofa:      { w: 30, d: 12, h: 11, mat: 'cloth' },
  table:     { w: 28, d: 16, h: 11, mat: 'wood', top: true },
  roundtable:{ w: 18, d: 16, h: 11, mat: 'wood', top: true },
  longtable: { w: 52, d: 18, h: 11, mat: 'wood', top: true },
  sidetable: { w: 12, d: 10, h: 10, mat: 'wood', top: true },
  desk:      { w: 26, d: 14, h: 12, mat: 'wood', top: true },
  bookshelf: { w: 28, d: 9,  h: 30, mat: 'paper', wall: true },
  cabinet:   { w: 18, d: 10, h: 24, mat: 'wood', wall: true },
  wardrobe:  { w: 20, d: 11, h: 28, mat: 'wood', wall: true },
  clock:     { w: 10, d: 8,  h: 32, mat: 'wood', wall: true },
  sideboard: { w: 30, d: 10, h: 14, mat: 'wood', wall: true, top: true },
  crate:     { w: 14, d: 13, h: 13, mat: 'wood', top: true, breakable: true },
  lootchest: { w: 16, d: 11, h: 11, mat: 'metal' },
  barrel:    { w: 12, d: 11, h: 15, mat: 'oil' },
  statue:    { w: 12, d: 11, h: 32, mat: 'stone' },
  planter:   { w: 14, d: 13, h: 18, mat: 'stone' },
  wickerchair:{ w: 12, d: 11, h: 11, mat: 'wicker' },
  bench:     { w: 26, d: 9,  h: 9,  mat: 'metal' },
  crib:      { w: 22, d: 13, h: 14, mat: 'wood' },
  horse:     { w: 16, d: 9,  h: 14, mat: 'wood' },
  toychest:  { w: 16, d: 11, h: 11, mat: 'wood', top: true },
  globe:     { w: 11, d: 11, h: 18, mat: 'wood' },
  candelabra:{ w: 8,  d: 8,  h: 20, mat: 'metal', lightable: true },
  brazier:   { w: 12, d: 12, h: 12, mat: 'metal', lightable: true },
  piano:     { w: 34, d: 16, h: 16, mat: 'wood', wall: true, top: true },
  bed:       { w: 26, d: 32, h: 11, mat: 'cloth' },
  stall:     { w: 40, d: 14, h: 16, mat: 'stone' },
  mechanism: { w: 24, d: 14, h: 22, mat: 'metal' }, // the puzzle room's centrepiece: examine it to open its screen // the merchant's cart: drawn with him, and it never burns
  // decor: not solid
  rug:       { w: 48, d: 32, h: 0,  mat: 'cloth', flat: true },
  curtain:   { w: 16, d: 4,  h: 26, mat: 'cloth', decor: true },
  portrait:  { w: 14, d: 4,  h: 18, mat: 'paper', decor: true },
  window:    { w: 16, d: 4,  h: 18, mat: 'glass', decor: true },
  plate:     { w: 14, d: 14, h: 0,  mat: 'stone', flat: true },
  books:     { w: 10, d: 7,  h: 4,  mat: 'paper', flat: true }
};

// Room archetypes: palettes and furniture sets. Each is a place that once had a purpose.
const ARCH = {
  parlor:  { floor: 'parquet', wall: ['#1e2c55', '#2a3a6a'], trim: '#5a3520',
             names: ['The Green Parlor', 'The Widow\'s Parlor', 'The Ticking Parlor', 'The Second Parlor'],
             core: ['rug', 'sofa', 'armchair', 'armchair', 'roundtable', 'clock'], extra: ['sidetable', 'chair', 'cabinet', 'planter', 'candelabra', 'piano'] },
  library: { floor: 'carpet', wall: ['#2a1838', '#3d2450'], trim: '#3a2014',
             names: ['The Ashen Library', 'The Narrow Library', 'The Reading Room', 'The Unshelved Library'],
             core: ['bookshelf', 'bookshelf', 'bookshelf', 'table', 'chair', 'chair'], extra: ['bookshelf', 'globe', 'books', 'armchair', 'candelabra', 'rug'] },
  dining:  { floor: 'checker', wall: ['#3a1620', '#4d1e2a'], trim: '#5a3520',
             names: ['The Long Table', 'The Banquet of Dust', 'The Supper Room'],
             core: ['longtable', 'chair', 'chair', 'chair', 'chair', 'sideboard'], extra: ['candelabra', 'cabinet', 'chair', 'clock', 'rug'] },
  study:   { floor: 'parquet', wall: ['#123a3e', '#1b4a4c'], trim: '#3a2014',
             names: ['Mr. Quill\'s Study', 'The Drafting Room', 'The Measuring Room'],
             core: ['desk', 'chair', 'bookshelf', 'cabinet', 'rug'], extra: ['globe', 'books', 'armchair', 'sidetable', 'candelabra'] },
  nursery: { floor: 'boards', wall: ['#3a3050', '#4a3c62'], trim: '#74472a',
             names: ['The Nursery', 'The Rocking Room', 'The Quiet Nursery'],
             core: ['crib', 'horse', 'toychest', 'rug', 'wardrobe'], extra: ['chair', 'sidetable', 'chair', 'cabinet'] },
  gallery: { floor: 'stone', wall: ['#2b2a40', '#38364f'], trim: '#6e5222',
             names: ['The Portrait Gallery', 'The Hall of Faces', 'The Sculpture Walk'],
             core: ['statue', 'statue', 'bench', 'bench'], extra: ['statue', 'planter', 'candelabra', 'rug'] },
  conserv: { floor: 'tile', wall: ['#16383a', '#1d4746'], trim: '#3a3c46',
             names: ['The Glass Conservatory', 'The Moon Garden', 'The Orangery'],
             core: ['planter', 'planter', 'wickerchair', 'wickerchair', 'bench'], extra: ['planter', 'wickerchair', 'sidetable'] },
  cellar:  { floor: 'flags', wall: ['#24201e', '#302a26'], trim: '#3a2014',
             names: ['The Oil Cellar', 'The Lumber Room', 'The Coal Store'],
             core: ['crate', 'crate', 'barrel', 'barrel', 'crate'], extra: ['crate', 'barrel', 'cabinet', 'crate'] },
  bedroom: { floor: 'carpet', wall: ['#3c1e30', '#4c2a3e'], trim: '#5a3520',
             names: ['The Master Bedroom', 'The Guest Room', 'The Bedroom With No Window'],
             core: ['bed', 'wardrobe', 'sidetable', 'rug'], extra: ['chair', 'cabinet', 'armchair', 'clock'] }
};

// Weapons: three, each with a distinct rhythm.
const WEAPONS = {
  knife:  { name: 'Explorer\'s Knife', dmg: 1, range: 19, arc: 2.0, wind: 0.07, active: 0.09, recover: 0.16, knock: 40, carriesFire: false,
            desc: 'A short, honest blade. It was bought for cutting rope and map paper. It is quick, and it is never quite enough.',
            stats: [['Damage', 1], ['Reach', 'Short'], ['Speed', 'Fast']], prop: 'Quick enough to strike twice in the time an enemy prepares once.' },
  sabre:  { name: 'Cavalry Sabre', dmg: 2, range: 27, arc: 2.7, wind: 0.16, active: 0.12, recover: 0.26, knock: 70, carriesFire: true,
            desc: 'A curved sabre from the Society\'s old campaigns, its guard pitted by heat. Swung through flame, it drags the fire with it.',
            stats: [['Damage', 2], ['Reach', 'Long'], ['Speed', 'Medium']], prop: 'Swing it through a burning object to cast a wave of fire forward.' },
  poker:  { name: 'Fire Poker', dmg: 3, range: 26, arc: 2.2, wind: 0.32, active: 0.12, recover: 0.38, knock: 140, carriesFire: 'heat',
            desc: 'A heavy hearth iron, long as a forearm. Leave it in a fire and the iron remembers the heat for a while.',
            stats: [['Damage', 3], ['Reach', 'Medium'], ['Speed', 'Slow']], prop: 'Strike a fire to heat the iron. Heated blows set enemies burning.' }
};

// Items. Fewer, meaningful.
const ITEMS = {
  torch:   { name: 'Torch', kind: 'resource', icon: 'torch', desc: 'Pitch-soaked rag on an ash stave. Each one burns a little under a minute in the hand, longer once set down.', lore: 'The Society issues sixty. Nobody has ever come back with any.' },
  stone:   { name: 'Flint Stones', kind: 'ammo', icon: 'stone', desc: 'Hard river flints for the slingshot. Fired through flame, a flint carries the fire with it.', lore: '' },
  oil:     { name: 'Lamp Oil Flask', kind: 'consumable', icon: 'oil', desc: 'A stoppered flask of lamp oil. Thrown, it shatters and leaves a slick that turns any spark into a blaze.', lore: 'The house\'s lamps were filled with this. The lamps are all empty now.', stats: [['Use', 'Throw'], ['Effect', 'Oil slick'], ['Combo', 'Fire burst']] },
  camphor: { name: 'Camphor Tin', kind: 'consumable', icon: 'camphor', desc: 'Sharp-smelling salve in a dented tin. Restores one heart.', lore: 'Label: "For the nerves, the lungs, and the dark." Prescribed by a Dr. Holloway, who does not otherwise exist.', stats: [['Use', 'Satchel'], ['Heals', '1 heart']] },
  // relics: equip one at camp
  wickguard: { name: 'Brass Wick-Guard', kind: 'relic', icon: 'wickguard', desc: 'A pierced brass collar that fits around a torch head and slows the burn.', prop: 'The torch in your hand burns 50% longer.', lore: 'Engraved: T.V. — 1871.' },
  monocle:   { name: 'Cartographer\'s Monocle', kind: 'relic', icon: 'monocle', desc: 'A lens of smoky turquoise glass on a brass chain. Through it the dark is not quite so final.', prop: 'Hidden things shimmer faintly at the edge of your light. Creature eyes show further away.', lore: 'Ground by the house\'s architect, who wanted to see where the rooms went when no one was looking.' },
  ember:     { name: 'Ember Charm', kind: 'relic', icon: 'ember', desc: 'A coal sealed in a glass bead, still warm after who knows how long.', prop: 'Thrown torches burn 50% longer and light a wider area.', lore: 'It is warm because something inside it is still burning. Do not ask what.' },
  // curios: valuables, sold to the Society to fund the camp
  locket:  { name: 'Silver Locket', kind: 'curio', value: 20, icon: 'locket', desc: 'Tarnished silver on a broken chain. The portrait inside has been scratched out.', lore: 'Worth 20 funding to the Society.' },
  eye:     { name: 'Porcelain Eye', kind: 'curio', value: 35, icon: 'eye', desc: 'A glass-blue doll\'s eye in a porcelain socket. It always seems to end up facing you.', lore: 'Worth 35 funding to the Society.' },
  wren:    { name: 'Clockwork Wren', kind: 'curio', value: 60, icon: 'wren', desc: 'A tiny mechanical bird. Wound up, it sings four notes, which are never the same four.', lore: 'Worth 60 funding to the Society.' },
  astrolabe:{ name: 'Gilt Astrolabe', kind: 'curio', value: 90, icon: 'astrolabe', desc: 'A gilded star-reckoner. Its plates show constellations no one has catalogued.', lore: 'Worth 90 funding to the Society.' },
  // the final key, in three pieces
  shard1:  { name: 'Needle Shard I', kind: 'shard', icon: 'shard', desc: 'The tip of a compass needle, cold blue steel. It trembles when held near a door.', lore: 'Taken from the Curator. One of three.' },
  shard2:  { name: 'Needle Shard II', kind: 'shard', icon: 'shard', desc: 'The middle of a compass needle. It turns slowly in your palm, as if looking for something.', lore: 'Found in a sealed puzzle room. One of three.' },
  shard3:  { name: 'Needle Shard III', kind: 'shard', icon: 'shard', desc: 'The pivot of a compass needle, set in a jewel bearing. It hums very faintly.', lore: 'Taken from the deep rooms. One of three.' },
  truenorth:{ name: 'True North', kind: 'key', icon: 'compass', desc: 'A compass reassembled from three shards. It does not point north. It points toward the one room the house will not let you map.', prop: 'With it in your pack, the Unmapped Door can appear among the choices from room 6 on.', lore: 'Theodric Vane carried this compass into the house in 1871.' },
  // weapons as findable items
  w_sabre: { name: 'Cavalry Sabre', kind: 'weapon', weapon: 'sabre', icon: 'sabre' },
  w_poker: { name: 'Fire Poker', kind: 'weapon', weapon: 'poker', icon: 'poker' },
  w_knife: { name: 'Explorer\'s Knife', kind: 'weapon', weapon: 'knife', icon: 'knife' },
  page:    { name: 'Torn Page', kind: 'page', icon: 'page', desc: 'A page torn from someone\'s notebook.' },
  // the merchant's wares: exclusive, expensive, and good for one expedition
  phoenix:    { name: 'Phoenix Wick', kind: 'exclusive', icon: 'phoenix', desc: 'A wick of red-gold thread that will not be consumed. It glows even when nothing is burning it.', prop: 'The torch in your hand never burns down. Lasts this expedition.', lore: '"Lit once, in a country I will not name. It has not gone out since." — the Pedlar' },
  skeleton:   { name: 'Skeleton Key', kind: 'exclusive', icon: 'skeleton', desc: 'A key of yellowed bone with no teeth at all. Every lock seems to agree with it.', prop: 'Opens every locked door, and keeps no count. Lasts this expedition.', lore: '"Do not ask whose bone. He did not need it any more." — the Pedlar' },
  hearthstone:{ name: 'Hearthstone', kind: 'exclusive', icon: 'hearthstone', desc: 'A smooth stone, warm as a hearth at night, that beats very slowly in the hand.', prop: '+2 hearts, and heals you fully at once. Lasts this expedition.', lore: '"Keep it close. It likes to be close." — the Pedlar' },
  whistle:    { name: 'Bell Whistle', kind: 'exclusive', icon: 'whistle', desc: 'A brass whistle on a cord. Blown, it makes no sound you can hear, but somewhere above a bell answers.', prop: 'Use it from the satchel: a Bell-Cage comes down where you stand. Once.', lore: '"The Society\'s own. They will want it back. They will not get it." — the Pedlar' },
  salamander: { name: 'Salamander Gloves', kind: 'exclusive', icon: 'salamander', desc: 'Gauntlets of scaled red leather, cool to the touch no matter what they hold.', prop: 'Fire never hurts you: not burning furniture, oil fires or fire waves. Lasts this expedition.', lore: '"Made from something that lived in a furnace, and complained when it was taken out." — the Pedlar' },
  lantern:    { name: 'Storm Lantern', kind: 'exclusive', icon: 'lantern', desc: 'A ship\'s lantern with a lens like a lighthouse, fitted to hang from your torch hand.', prop: 'Your light reaches 40% further, and hidden things and traps show from twice as far. Lasts this expedition.', lore: '"It was looking for a coast. It found this house instead." — the Pedlar' },
  note:    { name: 'Note', kind: 'note', icon: 'note', desc: 'A note left in a puzzle room. It is about the mechanism.' },
  key:     { name: 'Brass Key', kind: 'runkey', icon: 'key', desc: 'A heavy brass key with a worn bow. Every lock in the house seems to take it, once.', prop: 'Opens one locked door. Kept until used, for this expedition only.', lore: 'Stamped on the bit: Q.H. The Quill House.' }
};

// The merchant: what he sells and what he asks. Prices are steep on purpose: he only deals in what keeps
// you alive down here. 'curio' is a value in funding, paid with curios from your satchel (he gives no change).
const MERCHANT_WARES = {
  phoenix:     { torches: 20, curio: 60 },
  skeleton:    { torches: 14, keys: 2 },
  hearthstone: { torches: 12, curio: 90 },
  whistle:     { torches: 24, keys: 1 },
  salamander:  { torches: 16, curio: 35, oil: 1 },
  lantern:     { torches: 15, keys: 1, curio: 20 }
};

// Camp upgrades paid for with Society funding.
const UPGRADES = [
  { id: 'crates', name: 'Torch Crates', max: 3, cost: [40, 80, 140], desc: '+8 torches at the start of each expedition.' },
  { id: 'surgeon', name: 'Field Surgeon\'s Kit', max: 2, cost: [70, 150], desc: '+1 heart.' },
  { id: 'pouch', name: 'Flint Pouch', max: 2, cost: [30, 70], desc: '+6 flint stones at the start.' },
  { id: 'oilworks', name: 'Oil Works', max: 2, cost: [60, 120], desc: 'Start each expedition with +1 lamp oil flask.' },
  { id: 'apothecary', name: 'Apothecary Crate', max: 1, cost: [90], desc: 'Start each expedition with a Camphor Tin.' }
];

// Bestiary: written by Elias as he learns. Line 1 on sighting, line 2 after first kill.
const BESTIARY = {
  hollowling: { name: 'Hollowling', seen: 'Small hunched things of dust and old cloth, wearing porcelain faces. They creep toward the light and recoil from too much of it.',
                known: 'Their masks crack red just before they lunge. Step aside, then strike. A bright light slows them; they hate being seen clearly.' },
  moth:       { name: 'Lamp Moth', seen: 'Moths as wide as my arms, eyes painted on the wings. They drift toward whatever is brightest.',
                known: 'A thrown torch draws them like a promise. They die the moment they touch real fire. Light a pyre and let them come.' },
  snuffer:    { name: 'The Snuffer', seen: 'A tall, robed thing with a brass candle-snuffer for a head. It walks to every flame and puts it out.',
                known: 'While it bows to snuff a torch it cannot turn. Strike it then, from behind. It will not walk into a real blaze.' },
  shade:      { name: 'The Unlit', seen: 'Only two white eyes, and a shape like wallpaper peeling off the dark. It moves through shadow without crossing the space between.',
                known: 'It cannot stand in light; strong light burns it. Never stand at the edge of your light with your back to the dark.' },
  mimic:      { name: 'The Wardrobe', seen: 'A cabinet that breathed. I watched the doors shift by a hair and then it opened like a mouth.',
                known: 'In close light its keyhole glints wet. Burn suspicious furniture from a distance. It is wood, and wood burns.' },
  lintel:     { name: 'The Doorwarden', seen: 'A walking stack of door frames and lintel stones that fills a passage. Slow. Unstoppable from the front.',
                known: 'Its face is stone, but its back is old timber. Get behind it, set it alight, and let it burn while it turns.' },
  curator:    { name: 'The Shrouded Curator', seen: 'A tall shape under a dust sheet, keeper of the gallery. In darkness my blows passed through it as if through fog.',
                known: 'The sheet drinks light. It can only be harmed where the light is strong. Set the sheet alight and it is laid bare.' },
  vane:       { name: 'Theodric Vane', seen: 'The lost explorer. My predecessor. My reflection, if I stay too long.',
                known: 'He fights with everything I have learned: torches, fire, and the dark between them. He was very good at this once.' }
};

// Lore pages: the larger mystery, found as torn pages. Always kept.
const LORE = [
  { t: 'Society Orders', b: 'Penwick — You are to survey the Quill house at Hollow Rise, chart its rooms, and recover any trace of the Vane expedition (1871). Sixty torches are issued. Return when the map is complete. — Expedition Society, Amberline Chapter' },
  { t: 'Builder\'s Note', b: 'Mr. Ambrose Quill wants a house with "more inside than outside". I told him that is not how houses work. He paid me double. The plans have more pages every time I count them. — A. Hale, Builder' },
  { t: 'Housekeeper\'s Ledger', b: 'Laid the table for eight. Seven came down. Laid it again for seven. Eight came down. Mr. Quill says not to count the guests, only the rooms. I have stopped counting either.' },
  { t: 'Child\'s Drawing', b: 'A crayon drawing of the house, but the house is drawn from the inside, and every window looks into another room. Signed in a careful hand: "the house is drawing me back".' },
  { t: 'Vane, Day 3', b: 'The doors do not lead where they led yesterday. I have begun numbering rooms in chalk. This morning I found my chalk marks in a room I had not entered yet.' },
  { t: 'Vane, Day 40', b: 'A theory. The house is not changing. The house is being drawn, constantly, and whoever holds the map holds the pen. I must find the master map.' },
  { t: 'Quill\'s Lecture', b: '"A building is a map you can stand inside. So a map, if it were drawn well enough, could become a building." — from a lecture A. Quill gave once, to an empty hall.' },
  { t: 'Vane, Day 212', b: 'The torches ran out in the spring. I learned to see without them, mostly. I hear my own footsteps in the next room sometimes, a little ahead of me.' },
  { t: 'Unsigned', b: 'The Curator keeps the faces of everyone who ever tried to map this place. There is an empty frame at the end of the gallery. The brass plate under it is blank, for now.' },
  { t: 'Vane, Year 3?', b: 'I found the master map. It was in my own hand. The house was not waiting for a cartographer. It was waiting for a successor.' },
  { t: 'Quill\'s Will', b: 'To whoever finishes the map: the house will belong to you, and you to it. I am so sorry. I was so curious.' },
  { t: 'Vane, Last', b: 'Someone new is in the house. I can hear them counting rooms. They are very bad at it. Good. Let them stay lost. Lost is safer than found.' }
];

// Elias's growing confusion about the map, keyed by contradictions observed.
const MAP_NOTES = [
  [0, 'Survey begun. A sensible house, I expect. Rooms, doors, corridors. Nothing a good pencil cannot handle.'],
  [1, 'Minor discrepancy noted. I must have mislabelled a door. Will recheck.'],
  [3, 'Rechecked. The door was labelled correctly. The room behind it was not the same room. Using pencil from now on.'],
  [6, 'The doors appear to be rearranging. Or I am. Margin note: buy a better compass.'],
  [10, 'I have stopped erasing. The map now has more arrows than rooms. It looks, I am told by no one, like a bird\'s nest.'],
  [16, 'Hypothesis: the house is not lost. The house knows exactly where it is. It is the rooms that are lost.'],
  [24, 'I caught myself apologising to a door. It did not accept.']
];

// Puzzle rooms: a small, well-kept room with one mechanism in the middle. Examining it opens its screen.
// The answer is in the notes left around the room; one of them is usually somewhere dark.
const PUZZLE_RULES = {
  cipher: { name: 'The Cipher Box', short: 'Signs to numbers', mech: 'A brass-bound cipher box',
            clue: 'Cipher box: the torn notes give every sign a number. Read the four signs on the box and turn each dial to its number. You need both halves.' },
  board:  { name: 'The Rhyme Board', short: 'A rhyme, in order', mech: 'A board of carved signs',
            clue: 'Rhyme board: a rhyme in the room names four signs in order. Press them in that order, unless a second note says otherwise.' },
  clock:  { name: 'The Stopped Clock', short: 'The hour it stopped', mech: 'A clock that has stopped',
            clue: 'Stopped clock: one note gives a time, another says how long before or after it something happened. Set the hands to that moment.' }
};
const PUZZLE_SIGNS = { sun: 'the sun', moon: 'the moon', star: 'a star', eye: 'an eye', key: 'a key', rose: 'a rose', bird: 'a bird', crown: 'a crown' };
const PUZZLE_RHYME = { sun: 'the sun came up', moon: 'the moon rose pale', star: 'a star fell down', eye: 'an eye came open', key: 'the key was turned',
  rose: 'a rose was cut', bird: 'a bird began to sing', crown: 'the crown was lost' };
