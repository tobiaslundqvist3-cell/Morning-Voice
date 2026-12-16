# THE HOLLOW HOUSE: working notes (handoff)

These notes help a fresh session pick up the work. Read this file first, then the code it points to.

## Ground rules
- Everything lives in `hollow-house/`. The rest of the repo is the unrelated Morning Voice app: don't touch it.
- Branch: `claude/blissful-fermat-7lr8q7` (continues `claude/admiring-galileo-ancwml`). Push with `git push -u origin claude/blissful-fermat-7lr8q7`.
  Never open a PR unless asked.
- Commit messages end with the session's attribution trailer (Co-Authored-By / Claude-Session lines).
  Never put model names in code or commits.
- It's plain HTML5 canvas and JS, with no build step and no dependencies. Fonts are bundled in `fonts/` (OFL).
- The goal is mobile-first ("Mobile Game of the Year"): slow, suspenseful, light and fire based. It is an original game.

## Architecture
| File | Role |
| --- | --- |
| `index.html` | canvas, HUD and overlay CSS, card/camp CSS, script tags (order matters) |
| `js/util.js` | math, RNG, palette, bitmap font, `pen(ctx,ox,oy,mirror,flash)` with `r()` and `p()` pixel helpers |
| `js/audio.js` | synthesized WebAudio sound |
| `js/data.js` | `MAT`, `FURN` (furniture defs), `ROOM_TYPES`, `ITEMS`, `WEAPONS`, bestiary, lore |
| `js/room.js` | room generation (exits, locks, green doors, keys, chests, stocking), floor/wall pre-render |
| `js/light.js` | visibility polygons, additive light canvas, multiply composite, `Light.at` |
| `js/art.js` | explorer sprite (`EL` palette, `drawHat`), doors (`DC_`/`GC`, padlocks, glow), furniture, chests (`CHEST` tiers), crates, `drawWeapon` |
| `js/art2.js` | creatures, bosses, icons (`drawIcon`), card emblems (`drawEmblem`), title |
| `js/cards.js` | door card pictures (`drawCard`, 96×128): frame, then a scene of the room behind the door |
| `js/landmarks.js` | landmark rooms: `LANDMARKS` data, their furniture (`FURN` additions, `LM_DRAW`), floors (`LM_FLOORS`), walls (`LM_WALLS`), wall overlays (`LM_OVERLAY`), stocking, card pictures, dealing (`maybeLandmark`) |
| `js/world.js` | player, melee (`swingState` timeline, shared by hits and render), torch strike, torches, fire, projectiles, crate breaking, charring |
| `js/front.js` | the front of the house, which is the title screen AND the camp (the old js/camp.js is deleted): the house at night with the red door, Elias's camp under the tree, the tap-to-start walk to the door, the door opening into a run |
| `js/mothlord.js` | the Moth Lord boss: his wing art (cached per flap frame), AI, mothlings, the Drowned Chapel (fire pillars, pews, font, `wetstone` floor, damp walls, puddles, drips, gusts), its card picture |
| `js/enemies.js` | creature and boss AI (the Curator early, Theodric Vane final) |
| `js/game.js` | save (`hollowhouse.save.v1`), run flow, input, `useDoor`, `findInteract`, pickups and chests, lights (`collectLights`), y-sorted render, HUD |
| `js/ui.js` | HTML overlay: menus, door choices, journal, satchel, camp stations and spot labels |

## Systems, and the user's design decisions
- **Explorer.** A short, detailed pixel sprite. The low brown hat covers the ears and back of the head; boots are brown.
  The sword swings left to right. The blade is long, but it was shortened once at the user's request, so don't lengthen it.
- **Doors.** Each room has at least 2 exits. Opening a door plays an animation with 3 room cards (resource, risk, puzzle).
  Doors are violet or blue and glow. Side doors are NOT drawn at an angle: only the top of the door shows.
- **Locks.** In ordinary rooms (depth ≥ 1, ≥ 2 exits), one violet door may be locked. There is always ≥ 1 unlocked violet door.
  Keys (`G.run.keys`) open it with UNLOCK. Keys can come from a previous room, a crate, a chest, or under a rug.
- **Green doors.** A room with exactly 2 exits may get a 3rd green door, placed far from the other doors.
  Variants: hidden behind a bookshelf (burn the shelf to reveal it, via `revealHiddenDoor`), locked, or open.
  It leads to 3 "Hidden Room" (vault) cards. Vault rooms hold 3 chests.
- **Rug keys.** NO lump on the rug. The key is invisible until the rug burns (charred, or fuel < 45%).
  Rugs ignite ONLY from a thrown torch landing on them, never from swings or the fire wave.
- **Passages** (the fourth room type, `passage`). Forms: `hall` (20-26 × 7-8 tiles, exits at the W and E ends, sometimes N),
  `nook` (9-11 × 8-9, always 2 exits), `turn` (an L: one upper quadrant walled in, entrance in the bottom leg, exits off the far leg).
  `makeChoices` swaps one of the three cards for a passage 35% of the time (`makePassage`, `PASSAGE_FORMS` in game.js).
  Sparse furniture (`buildPassage`) and rare finds (`stockPassage`): about half are empty. Keys ~10% (`spec.key`: crate or rug),
  chests ~5% (red/blue), pages ~6%, one creature at depth ≥ 3 (25%). A Bell-Cage in ~5%, and it is NOT announced on the card
  (no omen) and never forced by `bellDue`. No locks or green doors in passages. Test: `tools/passages.js`.
- **Underground** (room type `under`, label "Underground"). Palette `UNDER_ARCH` in room.js: slate-teal rock (`drawRockFace`),
  black earth floor (`earth`), dark teal card frame and door glow. Ways down, planned in `Room()` before furniture (`R.hatch`):
  resource/risk rooms at depth ≥ 2, 16% (`spec.hatchChance`, `spec.hatchKind` to force one). Kinds: an open trapdoor; a trapdoor
  under a rug (shows when the rug burns, like rug keys); a crawl-hole in the north wall (`kind: 'tunnel'`, shows when the light
  on it is > 0.62, and leaks a little dust while hidden). Interact DESCEND / CRAWL → `useHatch` → `makeUnderChoices` deals all
  three forms (`UNDER_FORMS` in game.js):
  - `tunnel`: easy, a long low dig with supplies and 0-2 traps. Bell chance 15%.
  - `traps`: pitch black (`R.dark`: ambient #000 and no remembered geometry in light.js), about 1 bear trap per 14 floor tiles,
    a blue/gold chest at the far end, one torch bundle on the floor. `trapsPassable()` lifts traps until a trap-free route
    reaches every exit and the chest.
  - `warren`: creatures (at least 2, 3 from depth 6), curios, 1-3 traps.
  Exits from underground are `door.under` (drawn by `drawUnderDoor`: a propped opening with a ladder) and lead back up to
  ordinary house choices. Rock lumps are generated so no floor pocket is sealed off.
- **Bear traps** (`R.traps` entries with `kind: 'bear'`, world.js). Hidden until the light on them is > 0.5. Stepping in costs
  half a heart, holds Elias for 1.5 s and knocks the held torch out (a new one is lit from the pack). A thrown torch that lands
  within 8 px springs the trap and goes out (`torchOnTrap`). A creature that walks in takes 2 damage and is held 1.6 s
  (`updateTrapsForEnemies`). Bosses and flying creatures are immune. Sprung traps stay shut and are harmless.
- **Interaction priority.** `findInteract` picks the nearest target, but LIGHT only wins when nothing else is in reach.
  An item on burnable furniture reads TAKE first, then LIGHT once it has been taken.
- **Landmark rooms** (js/landmarks.js). The user asked for 2–3 hand-made Resource and High Risk rooms that are
  "exactly the same all the time", with lots of detail, and rarer than ordinary rooms. Four so far:
  Resource: **The Chandlery** (18×14, herringbone brick, plaster and timber walls, a wax vat on a glowing hearth,
  candle shelves, dipping frames, a workbench, oil barrels) and **The Silver Pantry** (16×13, Delft tile floor,
  glazed green tile walls, an iron range with pots, a dresser of blue plates, a jar shelf, a butcher block).
  High Risk: **The Puppet Theatre** (18×15, stage boards, crimson walls with gold stars, a curtained stage with a
  painted night and three swinging marionettes, footlights, rows of seats either side of a red aisle) and
  **The Trophy Room** (17×14, parquet, lodge-green walls with mounted heads, a stone fireplace, a stuffed bear,
  glass cases, a gun rack, a bearskin rug).
  - Each entry fixes size, entrance column, exits, furniture (all `keep`, fixed seeds), floor and wall style, and
    the *spots* where supplies, curios, creatures, traps (depth ≥ 3), the chest and the bell go. What turns up on
    those spots still varies with the seed; the room itself never does (`R.landmark` gives a fixed bg seed; no decals).
  - Room() skips architecture variation, random exits, locks, the green door, hatches, spare keys and random
    chests for a landmark, then calls `buildLandmark` and `stockLandmark`. A mimic becomes a hollowling there.
  - Furniture can carry `glow: { r, i, color, flame, dy }`, a light source `collectLights` picks up.
  - Dealing: `maybeLandmark` in `makeChoices`, depth ≥ 2, 6% per Resource/Risk card, and each landmark at most once
    an expedition (`G.run.landmarks`, marked when dealt). About 9% of card rows, ~1.2 per 14-room run. Cards get
    the `lmk` class (gold edge), a `✦ name ✦` line and a picture from `drawLandmarkCard`.
  - To add one: an entry in `LANDMARKS`, any new furniture in the `FURN` block and `LM_DRAW`, a floor/wall style if
    needed, an overlay, a card branch in `drawLandmarkCard`; then run `tools/landmarks.js`.
- **The front of the house** (js/front.js; `UI.title`, `UI.frontMenu`, `beginExpedition` in game.js). The user asked for a
  new main menu: the house front with a big red door in the middle, the explorer's camp to the left under a tree, tap
  anywhere, he rises and walks to the door, ENTER THE HOUSE, later walk right into a short side-scrolling grounds with
  unlockable buildings. "As polished as the detailed rooms; this is the first impression."
  - Agreed plan, three passes. **Pass 1 (done):** the scene, the title overlay, tap → he takes a brand from the fire and
    walks to the door (tap again skips), the Enter button → the Expedition Chest → the door swings open, he climbs the
    steps and the run starts. **Done next, at the user's request:** the old camp screen deleted; the front of the house
    is the camp. **Pass 2 (still to do):** walk left/right (thumb stick and tap-to-walk). **Pass 3:** the grounds to the right: one building per camp upgrade, growing with each level, empty
    plots with signs before purchase, BUY/UPGRADE prompts (replaces Society Supplies): Torch Crates → torch shed,
    Flint Pouch → flint quarry (the slingshot's flint stones), Oil Works → barrels and a still, Surgeon's Kit → surgeon's
    tent, Apothecary → a cart. Boss Trials could live out there too.
  - The camp is this scene. Launch: the title over the sky, tap → it fades → the camp HUD (`UI.camp`): funding and
    stats plates, Boss Trials, Menu (Sound, Burn the Notes), Enter the House, and station labels placed over things in
    the scene (`Front.spots()` in world pixels → `Front.cssRect`; a spot off-screen on a narrow screen is hidden):
    Journal = the tent, Expedition Chest, Survey Map = the stump by the log, Society Supplies = the crates against the
    wall, The Hollow House = the door. He stays seated. Enter the House → the chest → Go → `Front.enter`: he takes a
    brand from the fire, walks to the door, it opens, he climbs in, the run starts. `goCamp()` (after a run, a death, a
    trial) comes back here with him by the fire again, the windows showing what has been beaten.
  - Mode stays `'title'`. Drawn on the game canvas at VIEW scale: a world strip (X0..X1) painted once in night colours
    (`statCv`), lit per frame per pixel and dithered like the camp: moonlight with a vertical falloff, fire, lanterns,
    the tent lamp, lit windows (`winF`), his torch and the open door. Unlit parallax layers: sky, stars, clouds, moon,
    far treeline (0.5×), foreground grass (1.25×). Emissive on top: window glass and curtains, lanterns, the fire,
    sparks, chimney smoke, moths at the lanterns, fireflies, fog.
  - Progress shows on the house: 3 windows lit, +3 per boss beaten (Curator, Moth Lord, Vane), every window lit and
    the door standing ajar once Vane is beaten (`applyLit`, `ajar`). Someone crosses two of the lit windows now and then.
  - Elias is the in-game sprite: `drawPlayer` walking, the seated pose (blink, coffee sip) at scale 1, mirrored.
  - First launch: tap → the Society's letter → the camp.
- **The Moth Lord** (js/mothlord.js). The user asked for a scary, detailed boss who sends moth swarms, uses his
  wings as weapons and blows gusts; a dark, damp room with big pillars of fire to light.
  - Dealt as the only card at room 9 (`d === 9` in `makeChoices`, where `d` is depth+1) once the Curator has been
    beaten (`S.bossDown > 0`) and until he is (`S.mothDown`). Room: 22×17 'The Drowned Chapel', `spec.boss === 'moth'`.
  - Room: 8 `firepillar`s (lightable, light r 124), 2 braziers, a font, rotten pews, puddles (`R.puddles`), drips and
    ripples, `R.ambient = '#010204'` (almost black). Room hooks used: `R.bgOverlay`, `R.fx = {update, drawFloor,
    drawAir, drawLit}` (drawLit runs after the darkness), `R.ambient`.
  - Fight: he flies high (z 30) and melee can't reach him ("OUT OF REACH"). A lit pillar lures him: he circles it low
    and entranced (double damage) and then beats it out with his wings, pushing you away. Fire makes him burn and flee.
    Wing attacks: gusts (push 330, blow out floor torches), a scything sweep up close (also snuffs held torches), and
    in phase 2 a dive. Swarms of mothlings go for the brightest light; a mothling that reaches a lit pillar burns.
  - Phase 2 at half health: every flame in the room is snuffed, a swarm of 6, his eyespots glow in the dark.
  - Drops: shard 3 (or an astrolabe if owned), a wren and the first missing relic; then the bell comes down.
- **Boss Trials** (`TRIALS`, `openTrials`, `startTrial`, `trialWon`, `leaveTrials` in game.js; `UI.trialEnd`). The user
  asked for a shortcut to play every boss. A "Boss Trials" button on the title screen and in camp opens a card picker
  (the door-card UI with a custom heading). Picking one starts a run straight in that boss's room with a fixed kit
  (60 torches, 20 stones, 2 oil, 1 camphor, at least 4 hearts, all weapons). Winning, falling, or "Leave the trial" in
  the pause menu opens a panel: fight again, choose another boss, leave. Nothing is kept: `G.trialSave` holds the save
  as it was, `save()` does nothing while it is set, and `leaveTrials` puts it back once the room is gone. In a trial
  `onBossDown` goes to `trialWon` (no shards, drops, bells or counters). New bosses: add an entry to `TRIALS`.
- **Puzzle rooms** (`makePuzzle` and `buildPuzzle` in room.js; `tryPuzzle` in game.js; `UI.puzzle` and `UI.note`).
  11×9 tiles, `PUZZLE_ARCH`: green silk walls with gold damask, gilt frieze and mahogany panels (`drawPuzzleWall`), and
  a veined marble floor with a brass-and-bone star inlaid under the mechanism (`drawInlayTile`). Two candelabras (unlit) at
  the back, a desk with a chair, one tall piece, a portrait. The `mechanism` furniture (24×14, metal, drawn by
  `drawMechanism` in art.js) stands in the middle on a plinth. EXAMINE opens its screen (mode 'puzzle', the game pauses).
  The sealed chest stands against the back wall between the two N doors; puzzle doors keep 2 tiles clear of the middle.
  Three kinds, answers random per room, everything needed is in the room's two notes (`note` pickups):
  - `cipher`: 8 signs, each given a digit. The box shows 4 signs, 2 from each torn half of the key. Set 4 dials.
  - `board`: 6 signs on the board. A rhyme names 4 in order; the second note says read it as written, or backwards (50%).
  - `clock`: one note gives dinner's time, the other "came in X before/after dinner". Set the hands (12-hour, 5-minute steps).
  Note 0 lies on the desk; note 1 is hidden (revealed by light, like other hidden pickups) in a front corner, under
  the chair, or beside the mechanism. The screen lists the notes found so far ("2 of 2") and says when one is missing.
  The signs on notes and dials are 9×9 glyphs (`GLYPHS`, `drawGlyph` in art2.js). Wrong answers reset the mechanism;
  the third wrong try releases one hollowling (once). Solving unseals the chest, writes the rule to the journal, and turns
  the mechanism's turquoise light gold. The old braziers / plates / altar puzzles are gone. Test: `tools/puzzles.js`.
- **Door cards are mostly picture.** Text is only: the room type, a short line (`cardBlurb` in game.js: "Supplies",
  "Rare items", "A sealed chest"…), the danger pips, "Possible finds" as item icons, and "A bell rings beyond" when a
  Bell-Cage is announced. No room name, description or Fire/Light/Creatures chips any more (`choiceProps` is still
  computed but no longer shown). The picture (js/cards.js) shows the actual room: resource and risk cards draw that
  room kind's wallpaper, floor and furniture (`cardFurnish`: library shelves, dining table and candelabras, cellar racks
  and barrels, and so on); resource adds supplies in warm light, risk goes dark red with eyes, a sheeted shape and a lure.
  Puzzle cards show the room's mechanism (cipher box, rhyme board, stopped clock), passages by form (hall, nook, turn), underground by form
  (tunnel, trap field lit by one torch, warren). Sheet of every picture: `node tools/card-sheet.js` →
  `shots/card-sheet.png`; real card rows at phone and desktop size: `node tools/cards.js`.
- **Picking a door card enters at once** (`enterNow` in game.js, for doors and hatches). Earlier, the unlock's interact action
  was still pending while the cards were up (the game pauses in 'choose' mode), so the pick's `startInteract` was refused
  and nothing happened.
- **Item rate.** `ITEM_RATE = 0.7` (room.js) scales every random find via `finds(r, p)`: floor pickups in all room types,
  chests in ordinary rooms, spare keys and crate drops. It does not scale lock keys, vault chests, puzzle rewards, the trap
  room's chest, relics, weapons, shards or pages.
- **Merchant** (room type `merchant`, card "Merchant", gold on oxblood). From depth 3, 16% of door sets swap one non-passage
  card for him, and never within 4 rooms of the last time he was dealt (`G.run.sinceMerchant`, reset when dealt or entered).
  About 2 merchant cards per 20 rooms. His room (`buildMerchant`): small, two candelabras (unlit), a `stall` furniture piece (stone,
  so it never burns; `drawFurn` hands it to `drawMerchant`: the hooded Pedlar, his pack, the cart, a swaying lantern that also
  lights the room). No creatures. TRADE opens `UI.merchant` (mode 'trade' pauses the game).
  Wares (`MERCHANT_WARES` in data.js, ITEMS kind `exclusive`, kept in `G.run.ex`, gone when the expedition ends), three per
  cart, never one you already own (`merchantWares`; torch prices vary −2..+3):
  - `phoenix` Phoenix Wick (20 torches + curios 60): the held torch never burns down.
  - `skeleton` Skeleton Key (14 torches + 2 keys): every locked door opens; brass keys are not spent.
  - `hearthstone` Hearthstone (12 torches + curios 90): +2 max hearts and a full heal.
  - `whistle` Bell Whistle (24 torches + 1 key): blow it from the satchel (`blowWhistle`): a Bell-Cage descends where you stand. Once.
  - `salamander` Salamander Gloves (16 torches + curios 35 + 1 oil): no fire damage (furniture, ground fires, fire waves, barrel blasts).
  - `lantern` Storm Lantern (15 torches + 1 key + curios 20): player light ×1.4, reveal thresholds lowered (pickups/traps 0.3, crawl-holes 0.4).
  Curio prices are paid with the subset of carried curios that overpays least (`curioPayment`). He gives no change.
- **Chests** (`lootchest`). Reddish with a yellow lock. Tiers: red (torches/supplies), blue (curio, maybe a key), gold (relic).
  OPEN prompt; loot comes from `chestLoot` in room.js and `dropLoot` in game.js.
- **Crates.** Pale wood, so they stand out from the floor. The sword breaks them (the knife takes 2 hits, others 1); a flaming stone also breaks them.
  Loot comes from `f.loot` or a small random drop.
- **No spread between furniture.** A burning piece never heats or ignites other furniture (the user's rule). Each piece
  catches only from a torch, the torch strike, a fire wave, a flaming stone or a ground fire (oil slick). An exploding barrel
  no longer heats furniture directly, though the oil fires it leaves can still light what they touch. Test: `tools/no-spread.js`.
- **Fire damage.** Torches lying on the floor do NO damage. Only burning furniture, oil fires and fire waves hurt, and each hit does 0.5 heart.
  Hearts render halves.
- **Fire wave.** Sabre plus fire. It spawns from the character's centre along the aim (`p.x+cos*10, p.y-2+sin*8`).
- **Torch strike.** Tapping the torch button (or Space/Q) swings the burning torch like a melee weapon (`TORCH_STRIKE` in world.js).
  It burns enemies, lights lightables, and ignites furniture except flat furniture (rugs). Hold and drag still throws.
- **LIGHT prompt.** While holding a torch, the interact button reads LIGHT near lightables (braziers etc.) and burnable furniture.
  The range is larger in puzzle rooms and for door-hiding shelves.
- **Every candelabra starts unlit** (the user: "make all the candelabras lightable"). Puzzle, merchant and landmark
  rooms used to set `lit: true`, and a lit one offers no LIGHT, so those could never be lit. Never pre-light one.
- **`lightable` is now copied onto furniture** (`makeFurn`). Before, no candelabra or brazier ever had it, so none could
  be lit, give light, or be snuffed, and rooms built with `lit: true` (the merchant's) stayed dark.
- **Camp.** Now the front of the house (see above). While seated, Elias only blinks and sips coffee; he moves when he
  goes to the door. Spots: prepare (chest), supply, journal, map, descend (house). Labels are small pills.
- **Core features.** About 60 torches per run, light blocked by walls, extraction via the Bell-Cage, the journal, and an impossible map.
  The True North compass is needed to reach Vane.

## On hold: a mobile app (the user wants this later; don't start it until they ask)
The plan agreed in conversation, to pick up when the user says so:
- Wrap the game unchanged with Capacitor (iOS and Android). Android first is the cheaper, faster route (no Mac needed).
- Phone-readiness fixes: pause and suspend audio on `visibilitychange` / app background (today only `blur`), lock
  landscape, Android back button opens the pause menu, move saves from localStorage to Capacitor Preferences,
  optional haptics, splash screen and app icon.
- Sounds: the user will make new ones with an AI tool. Add a loader in js/audio.js that plays a file per named sound
  (`Audio.step`, `Audio.bell`, ... the 32 `S.*` sounds) when one exists and falls back to the synthesised one, plus
  loops for the ambient drone and the fire-crackle bed. Give the user a list of all 32 with descriptions to use as prompts.
- The user does accounts (Apple $99/yr, Google $25 once), signing and store submission. Real-device performance on an
  older phone must be checked; the game can't be tested on a phone from here.

## Testing
- Start a static server: `cd hollow-house && python3 -m http.server 8765` (run it in the background).
- The Playwright scripts in `tools/` (Chromium is preinstalled; `require('playwright')` works) load `http://localhost:8765/index.html`
  and write screenshots to `tools/shots/`, which is gitignored. Set the `SHOTS=/some/dir/` env var to override.
  - `soak-40-rooms.js`: a regression run through 40 rooms, checking for console errors
  - `door-stats.js`: generates 400 rooms and prints door, lock and chest statistics
  - `doors-keys-crates.js`: hidden shelf door, vault, locks, keys, crates, the rug key
  - `passages.js`: passage stats (exits, reachability, finds, bells, how often the cards deal one), a shot of each form and the cards
  - `underground.js`: hatch/tunnel stats, underground forms (exits, traps, safe path), trap mechanics, the hatch flow, reveals, shots
  - `fixes.js`: TAKE before LIGHT, unlock → cards → straight through, finds per room (`BASE=` url compares with an older build)
  - `merchant.js`: how often he is dealt, his rooms, the panel, payment, every ware's effect, shots
  - `puzzles.js`: 900 puzzle rooms (exits, chest clear of doors, everything reachable, a hidden note), each kind played
    through its screen (no notes, both notes, three wrong tries and the hollowling, the right answer, chest opens), shots
  - `landmarks.js`: every landmark over 60 seeds (identical layout, every door, the bell, the chest, pickups and
    creatures reachable, nothing buried in furniture), how often they are dealt, in-game shots, whole-room renders
    (`lm-*-whole.png`) and card rows. `ONLY=chandlery` limits the shots.
  - `mothlord.js`: chapel layout over 60 seeds, when he is dealt, every mechanic live (height, lure, swarm, gust,
    burn, phase 2, death and drops), shots `ml-*.png`
  - `front.js`: the front at four screen sizes, a frame's render time, tap → camp, every station shown, Enter → chest → walk →
    door → run, a death → back to camp by the fire, every window lit after all bosses. `SIZES=844x390` limits it. Shots `front-*.png`
  - `boss-trials.js`: the title and camp buttons, every boss's trial room, a win and a fall, fight again, leaving,
    and the save byte-for-byte unchanged afterwards
  - `candelabras.js`: every candelabra in every room kind (incl. landmarks) starts unlit, offers LIGHT, and lights
  - `no-spread.js`: lights a sofa beside an armchair, chair, rug, shelf and barrel; none may catch
  - `fire-damage.js`, `fire-wave.js`, `torch-strike.js`, `rug-ignition.js`, `swing-hits.js`
  - `camp-stations.js` (every station opens its panel, then into the house), `sprite-sheet.js`
- `tools/crop.py in out x y w h [scale]` zooms into a screenshot for pixel-level checks.
- The tests reach into globals (`G`, `R`, `makeFurn`, ...). Set `G.fade = 0` before screenshots, or you'll capture mid-fade.

## Playable artifact (claude.ai)
- Slug `dcd542da-e68d-47c9-92b6-9e33e5f1436e`, URL https://claude.ai/artifact/UGdHUEQUEZuyX13B3xZJSq. Private to the owner.
  Last published version: `1797444382-e58a`. Use `get_artifact` for the live version before republishing.
- To republish:
  1. Copy `index.html` to a scratch dir and remove its `@font-face` lines.
  2. Insert a Google Fonts `<link>` after `<title>`, because local fonts aren't shipped.
  3. Copy `js/*.js` alongside it.
  4. Call `publish_files` with the slug and base_version, in patch mode, listing only the changed files (`as: index.html`, `as: js/game.js`, ...).
