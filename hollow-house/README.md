# The Hollow House

A slow, suspense-driven exploration game for mobile browsers. You play Elias Penwick,
a cartographer the Exploratory Society has sent to survey a house that rearranges itself.
You start each expedition with 60 torches. When the last one burns out, the house keeps you.

It is plain HTML5 canvas and JavaScript, with no build step and no dependencies. All art
is drawn in code, and all sound is made at runtime with WebAudio.

## Run it

```sh
cd hollow-house
python3 -m http.server 8000   # any static server works
# open http://localhost:8000
```

On a phone, hold it sideways (landscape). Progress is saved in `localStorage`.

## Controls

| Action | Touch | Keyboard / mouse |
| --- | --- | --- |
| Move | left half: floating stick | WASD / arrows (Shift = careful walk) |
| Torch | tap torch button to swing it; hold, drag to aim, release to throw | Space or Q (tap swings, hold throws; mouse aims) |
| Light | LIGHT button appears beside things a torch can light | E |
| Attack | blade button | X / K / left click |
| Slingshot | sling button: hold to draw, release | R / right click |
| Interact | hand button (appears in context) | E |
| Satchel / Journal | satchel button | I or Tab / J |
| Pause | — | Esc |

## How it plays

- **Light.** Every light casts real shadows, and walls block it. Thrown torches arc, bounce off
  walls and land on tables and shelves. Overlapping lights blend into one glow.
  Many creatures behave differently depending on how bright it is where they stand.
- **Fire.** Wood, cloth, paper, wicker and oil each catch differently, and fire never jumps from one piece of furniture to the next. A sabre swung
  through flame sends out a fire wave. A sling stone fired past a flame comes out burning.
  A poker held in fire stays heated for a while. Oil barrels explode.
- **Doors.** At every exit you pick one of three illustrated cards: a resource room, a
  high-risk room, or a puzzle room. Each card is a picture of the room behind the door, with
  its danger and the things you might find there.
  Now and then one of the three is only a passage: a hallway, a nook or a turn. Passages are
  quick and mostly empty, but some hide a few supplies or a key, and very rarely a Bell-Cage.
- **Underground.** Some rooms hide a way down: a trapdoor (sometimes under a rug that has to
  burn), or a crawl-hole in the wall that only shows in strong light. Below the house is an
  easy tunnel, a creature warren, or a pitch-black room seeded with bear traps. Light the floor
  to find them; a torch thrown onto a trap springs it, and the jaws put the torch out.
- **The Pedlar.** Now and then a door card shows a lantern-lit merchant's room. He sells rare,
  powerful wares for one expedition (a torch that never burns down, a key for every lock, extra
  hearts, a whistle that calls the Bell-Cage, fireproof gloves, a lantern that sees further),
  and he asks a lot for them: torches, keys, lamp oil and curios. He gives no change.
- **Puzzles.** Small, richly kept rooms with one mechanism in the middle: a cipher box, a board of
  carved signs, or a stopped clock. Examine it to bring up its screen. The answer is in the notes
  left in the room (one of them usually in the dark). Three wrong tries let something out of it.
- **Landmarks.** Rarely, a door card is edged in gold: one of the house's landmark rooms, always
  built exactly the same way and drawn with extra care. The Chandlery and the Silver Pantry are
  full of supplies; the Puppet Theatre and the Trophy Room hold rare things, and are watched.
  Each turns up at most once an expedition.
- **Extraction.** Some rooms hold a Bell-Cage. Pull the cord, wait while it descends, then
  board it. If you die, you lose everything in your satchel.
- **Camp.** From camp you prepare your loadout (weapon and relic), keep relics and shards in storage,
  buy Society supplies with funding, and read the journal.
- **Journal.** Notes, a bestiary, observations, and an impossible map whose contradictions
  pile up as you walk it again. The journal is never lost.
- **Bosses.**
  - The Curator: a shrouded thing that can only be hurt in the light.
  - The Moth Lord, in the flooded dark of the Drowned Chapel. He flies out of reach, sends swarms
    of moths, beats gusts of wind at you with his wings and puts out your flames. Light the great fire
    pillars to lure him down, then strike while he is entranced.
  - Theodric Vane, the lost explorer who came before you, fought in three phases. He turns
    your own torches and fire against you. Reaching him needs True North, a key forged from three shards.

**The front of the house.** The game opens on the Quill house at night, Elias by his fire under
an old tree. Camp is right there: the tent, the chest, the map and the Society's supplies. Enter, and he takes
a brand from the fire and walks to the red door. More windows light up
as you beat its guardians.

**Boss Trials.** Camp has a Boss Trials button: pick any boss and fight it
straight away with a full kit. Nothing from a trial is saved.

## Code layout

```
js/util.js     math, RNG, palette, bitmap font
js/audio.js    synthesized sound
js/data.js     materials, furniture, rooms, items, bestiary, lore
js/room.js     room generation + pre-rendered floors/walls
js/light.js    visibility polygons + light compositing
js/art.js      player, furniture, props, bell-cage (pixel art in code)
js/art2.js     creatures, bosses, icons, card emblems, camp, title
js/cards.js    door card pictures
js/landmarks.js the fixed, hand-made landmark rooms
js/front.js    the front of the house: the title screen and the camp, the walk to the door
js/world.js    player, torches, fire, projectiles
js/enemies.js  creature and boss AI
js/mothlord.js the Moth Lord and his chapel
js/ui.js       menus, journal, camp stations (HTML overlay)
js/game.js     save, run flow, input, rendering
```
