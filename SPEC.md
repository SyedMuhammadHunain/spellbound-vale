# Spec: Spellbound Vale — V1

Status: approved. The details are in their own files: the land in
[SPEC-open-world.md](SPEC-open-world.md), the garden at its middle in
[SPEC-green-garden.md](SPEC-green-garden.md), choosing spells in
[SPEC-spell-menu.md](SPEC-spell-menu.md), how things break and fall in
[SPEC-physics.md](SPEC-physics.md), the bare hand and the slash in
[SPEC-hand-slash.md](SPEC-hand-slash.md), and the girl seen from behind in
[SPEC-wizard-girl.md](SPEC-wizard-girl.md), flying in
[SPEC-flight.md](SPEC-flight.md), the villages in
[SPEC-villages.md](SPEC-villages.md), day, night and weather in
[SPEC-day-weather.md](SPEC-day-weather.md), and mountains, river, waterfalls and
stones in [SPEC-mountains.md](SPEC-mountains.md), moving water, the canal, fields and
wells in [SPEC-water-fields.md](SPEC-water-fields.md), the town in
[SPEC-living-town.md](SPEC-living-town.md), what lives in houses in
[SPEC-living-houses.md](SPEC-living-houses.md), storm and fog in
[SPEC-storm-fog.md](SPEC-storm-fog.md), and ice, black hole and purple ball in
[SPEC-new-spells.md](SPEC-new-spells.md). Her wand, clothes, paces and small
movements are in [SPEC-living-girl.md](SPEC-living-girl.md).

## Objective

A 3D wizard game in the browser, played through the wizard's eyes or from
behind her. The webcam sees the player's real
hand, a bare wizard hand copies it on screen, and hand gestures cast
magic that destroys or repairs the world.

**User:** the project owner, playing on their own laptop.

**The moment that matters:** within 30 seconds of turning on the camera, the
player pushes an open palm forward, a fireball leaves the palm, and the tower
ahead breaks into pieces.

### Assumptions

1. The world is a soft anime land, not realistic and not a real place.
2. In first person the player sees only a hand with a wand, cloth wraps and a sleeve.
   For the slash the hand is bare.
   In third person (`V`) they see the whole wizard: a girl in a hat and robe.
3. One hand is enough for every spell. This keeps detection simple and reliable.
4. Telekinesis replaces shield, because V1 has nothing to be shielded from.
5. The world is built in code. The girl's body, hair and steps, and the pictures
   of leaves, flowers and fern, come from free CC0 packs. The parrots are by
   vinish.dev and 16 stones by ElijahCobden (both CC BY 4.0), most plants of the fields
   from the Crops Pack by Quaternius (CC0), and the clothes of the people from his packs too. `public/models/LICENSE.txt`
   names the makers; the screen does not.

### World

An open land 1 km wide with mountains around it: meadows, dense forest, a light
wood, a field of stones, hills and 4 lakes, with about 3,500 trees of 13 kinds
and 2,300 stones. In the middle lies the garden with 2 towers, 2 houses and 3 ponds. Trodden
paths lead from it to 5 small places with 28 buildings, not counting the farmstead: a farm, houses on legs in
a lake, log cabins in the forest, a hill with a windmill and a chapel, and the
ruins of a fort. Everything can be cut or broken, and wood burns. What breaks stays broken until it is healed or the
page is reloaded. In third person a blast close by, also her own, or a big fast
stone throws her over; she gets up within about 3 s. In first person it only
shakes the view. She has life only in a fight, see below.

The land is alive and answers her. Fruit hangs in the trees, falls when its tree is
hit, rolls, floats, and grows again. Leaves fall, lie and whirl up when she runs.
About 35 parrots of 5 kinds sit on trees and roofs, fly up from her and from magic,
eat fallen fruit and fly beside her; nothing hurts them. Grass bends under her feet
and in the ring of an explosion. There are 3 kinds of grass, 9 colours and shapes of
flowers and 4 kinds of bushes, each in its own places.

Three rows of pointed mountains stand around the land, with forest at their feet and
clouds at their tops. A big one of 130 m stands inside it, and a path winds up to a level
place on its top. From a ledge on its side a waterfall of 45 m leaps into a pool, with foam,
mist, drops, a rainbow in the sun and a shimmer in the moon. The water parts around her and
around things and closes again, bursts under magic, puts out fire, and bends in a storm; there
is room to stand behind it. From the pool a river runs to a lake, carries what floats, and can
be crossed on stepping stones. A second waterfall of 98 m is seen far away between two peaks.
Stones are great rocks, columns, slabs, round ones, pebbles and mossy ones, each in its own place.

From the lake a canal with stone banks flows on for about 170 m to the northern lake, under a stone
bridge and a wooden one, with water lilies, reeds and boats. Lakes have real waves that boats and
wood ride on; the stream pushes her softly, and she leaves waves behind her. Blasts send rings over
the water. East of the canal lie 12 fields with more than 10 kinds of plants in straight rows. They
sway in the wind, bend as she walks through, are mown by a slash, and burn when they are dry, until a
track, water or rain stops the fire. Wind and blasts pull vegetables out, which fly, roll, float and
burst. Healing lets all of it grow again. Between the fields stand a farmstead with a glass house, two
scarecrows, fences and fruit trees. Three wells let the bucket down and draw water when she comes near.

On the west bank of the canal stands a town of 16 buildings of 12 kinds round a market with a fountain. Its
clock tower shows the time of the game, a water wheel turns at the mill, the smith's fire burns, and signs swing.
A blast makes the bell swing and the hands spin. All houses, old and new, live: doors open when she comes near,
shutters close and lanterns burn at night, curtains, washing and flags move in the wind, vines climb the walls,
and many houses have a small garden. A storm or a blast tears washing off; the next morning it hangs there again.

A whole day takes 12 minutes: morning, day, evening, and a night with a moon and
shining windows. It is clear, rains, storms, snows or is foggy, in any mix with the time. Rain makes
the land wet and puts fire out sooner; snow turns the upper sides of everything
white, and fire melts it. The land follows slowly and in patches: wet in 90 s, white in
2.5 minutes. Both change by themselves or by key.

About every second rain grows into a storm: dark clouds, slanting rain, gusts, high waves, and lightning of its
own, which splits trees but never strikes near her or a building. It flashes at most as often as is safe for the
eyes. Fog lies in low places and drifts over the lakes. Magic lights it up; blasts and quick flight tear holes in it.

The sky has four kinds of stars and a band of them, shooting stars, meteors, rainbows, and lights over
the snow. Each time of day and weather has a beauty of its own: dew, fireflies, paper lanterns, rays,
shadows of clouds. Behind the mountains stands someone huge, blurred, with her face always in the clouds;
nobody can reach her ([SPEC-living-sky.md](SPEC-living-sky.md), [SPEC-demon-rani.md](SPEC-demon-rani.md)).

### People, quests and fights

Twenty-one people live in the town and the villages. They work, go home at night and in rain, look at magic and hide
from danger; nothing hurts them. With `E` she talks to them. Six quests lead from a lost hat to the throne
of the Demon Raja; a golden light shows the way. Twelve lost pages of her book are hidden in the
world. What is done is kept on this computer only ([SPEC-quests.md](SPEC-quests.md)).

In the north-east stands an old ring of stones. `E` at its middle stone wakes thorn wolves, lantern ghosts
and moss giants, in five rounds. Each attack is announced, `Q` leaps out of the way, and every spell works on
each of them in its own way. With no life left she falls and stands up again within 3 s; nothing is lost
([SPEC-combat.md](SPEC-combat.md)).

In the north lies the great dark forest: mighty old trees, mist, eyes that are gone when she looks, and the shadow
knight. Three purple flames keep the gate of a black castle shut. Whoever puts them out gets in; a storm cloud keeps
flyers out ([SPEC-dark-forest.md](SPEC-dark-forest.md)). In its throne hall waits the first boss, the Demon Raja, in two
forms with five attacks. When he is beaten the forest gets light, and she has the Black Flame
([SPEC-demon-raja.md](SPEC-demon-raja.md)).

### Spells

Each spell has a scene of its own, in which the world holds its breath, and she has a pose for it; when it is
cast again within 10 s the scene is short ([SPEC-power-scenes.md](SPEC-power-scenes.md)).

| Gesture | Spell | Effect | Key |
|---|---|---|---|
| Open palm | Fireball | Flies forward, explodes, breaks buildings, burns trees | `1` |
| Victory sign | Lightning | Strikes the aimed point from the sky and leaves a mark on the ground | `2` |
| Closed fist (hold) | Telekinesis | Lifts the aimed piece or tree; opening the hand throws it | `3` |
| Pointing up | Storm | Tornado that pulls in loose pieces and trees | `4` |
| Thumbs up | Heal | Rebuilds the nearest broken building, or grows a tree | `5` |
| Pinch, pull a line, let go | Slash | The world turns purple, a golden circle opens, and after 0.6 s everything on the line is cut | `6` |
| Thumb, index and little finger up | Ice (Baraf) | Freezes everything within 5 m for 25 s; the next hit lets it burst | `7` |
| Thumb down | Black hole | For 5 s it pulls in everything within 15 m, which is gone | `8` |
| Chosen with `9`, then open palm | Purple ball (Jamni gola) | Grows for 1 s, then flies 90 m through everything | `9` |
| Chosen with `0`, then open palm; only after the Demon Raja | Black Flame | A dragon of black fire that rain and ice do not put out | `0` |

A gesture must be held briefly (about 0.2 s) before it casts, and each spell has
a short cooldown. Opening the hand to throw must not also cast a fireball.

### Controls

`WASD` for an easy run (6 m/s), `Shift` for a run (11 m/s, after 1.5 seconds 14), `C` for
a slow walk (1.6 m/s) and back, mouse to look and aim, hand to cast. Keys `1` to
`9` (later also `0`) select a spell; left click or `Space` casts it, so the game works without a
camera. For the slash, hold the button, draw the line with the mouse, and let go.
`V` switches between first and third person at any time. `T` goes on to the next
time of day, `G` to the next weather. `E` talks or touches, `Q` leaps, `Esc` opens her book.

Her book of magic is the menu: play, quests, spells, controls and settings
([SPEC-spell-book.md](SPEC-spell-book.md)).

Round icons at the top left show the spells, one line at the bottom says how to
cast the chosen one, by hand or by mouse. The webcam picture is never shown; a
small hand sign at the bottom right is bright while the game sees a hand.

`F` goes round: walk, fly (10 m/s, with `Shift` 20), broom (22 and 40 m/s), land.
In the air `W` goes where the player looks, up to 150 m above the lowest land.
All spells work from the air. A strong blast in third person knocks her down.

In third person the mouse turns the camera round her while she stands or hovers,
so her face can be seen. When she moves or casts she turns to where it looks.

She is a small, grown-up, very cute witch who answers to all that happens: nine reactions, eight looks
([SPEC-little-witch.md](SPEC-little-witch.md)). She holds a wand. The spells start at its tip; for the slash it dissolves
into sparks and comes back afterwards. She is never quite still: she looks round, holds
her hat in a storm, rubs her arms in snow, and follows a bird with her eyes.

## Tech Stack

- JavaScript (ES modules), no framework, no TypeScript
- Vite 8: dev server and build
- Three.js 0.188: 3D rendering
- `@mediapipe/tasks-vision` 1.5: hand tracking and built-in gesture recognition
- `@dimforge/rapier3d-compat` 0.21: physics, bundled with the game
- Node 26 and its built-in test runner

The MediaPipe model and WASM files are served from `public/`, so nothing is
fetched from a third party while playing.

## Commands

```
Install: npm install
Dev:     npm run dev
Test:    npm test
Build:   npm run build
Preview: npm run preview
```

## Project Structure

```
index.html        → canvas, start page, places for the menu and the hint
src/main.js       → scene setup and game loop
src/ground.js     → shape of the land, its regions, where things stand
src/land.js       → draws the land; maps of height, colour and plants
src/land-maps.js  → has these maps made by some workers (land-worker.js) side by side
src/land-blocks.js → the land for physics, only where something moves
src/meadow.js     → what grows where; remembers burnt and cut plants
src/plants.js     → draws grass, flowers, ferns, bushes, reeds, clover, mushrooms and pebbles near the player
src/plant-shapes.js → the shapes of all these plants
src/pressed-grass.js → where grass is pressed down and bushes tremble
src/ground-shader.js → how shaders read the land; the wind
src/water.js      → ponds, lakes and rings on the water
src/mountains.js  → where the mountains are, the path to the top, the places of both waterfalls
src/waves.js      → waves of the lakes, rings of blasts and her wake, the same for physics and picture
src/canal.js      → banks, bridges, reeds and boats of the canal
src/lilies.js     → water lilies that close at night and move away from her
src/fields.js     → where the fields are and what grows in them
src/crops.js      → draws the plants of the fields
src/crop-shapes.js → their shapes, from the pack and our own
src/crop-looks.js → their colours
src/load-file.js  → reads a file of shapes
src/field-fire.js → how fire runs over dry plants
src/field-things.js → farmstead, wells, fences and scarecrows between the fields
src/wells.js      → the bucket goes down and comes up full; water shoots out in a blast
src/vegetables.js → vegetables that fly, roll, float and burst
src/lying.js      → loose fruit and vegetables on the ground
src/butterflies.js → butterflies over the flowers
src/walls.js      → how far the nearest building is
src/far-land.js   → draws the mountains at the edge
src/far-forest.js → the forest on them, only to look at
src/mountain-clouds.js → clouds and mist at the peaks
src/noise.js      → chance and noise, the same on every start
src/river.js      → the course of stream and river, their bed and how fast they flow
src/river-view.js → draws them
src/falling-water.js → where the water of the waterfall is and how fast it falls
src/waterfall.js  → draws it, parts it around things, tears holes in it
src/spray.js      → foam, drops, mist and rainbow below it
src/far-waterfall.js → the far waterfall
src/stones.js     → where each kind of stone stands
src/stone-foam.js → white water around stones in the river
src/rocks.js      → reads the stones of the pack, in pieces that fit together
src/day.js        → time and weather as plain numbers and colours, for everything else
src/sky.js        → sky, sun, moon, stars, painted clouds, haze
src/weather.js    → falling rain and snow
src/storm.js      → rules of the storm: its wind, its flashes
src/storm-strikes.js → where its lightning strikes, and what it does there
src/gusts.js      → its wind rolls what lies loose
src/fog.js        → rules of the fog and of the holes in it
src/fog-shader.js → draws the fog
src/fog-veils.js  → thin veils over the lakes
src/paint.js      → the two-tone anime light; wet and snowy things
src/foliage.js    → materials of leaves and branches
src/shapes.js     → the shapes that pieces are made of
src/surface.js    → how pieces are painted: wood, stone, plaster, tiles, bark
src/falling-leaves.js → leaves and petals that fall, lie and whirl up
src/fruit.js      → fruit that hangs, falls, lies and grows again
src/parrots.js    → the flocks: sitting, flying up, coming down
src/parrot-habits.js → what a sitting parrot does
src/parrot-view.js → draws the parrots and their movements
src/tree-kinds.js → the kinds of trees, piece by piece
src/trees.js      → builds trees and stones
src/forest.js     → where the trees and stones stand
src/forest-view.js → draws the sleeping ones
src/sleepers.js   → trees, stones and buildings sleep until she or magic comes near
src/world.js      → puts the world together and lights it
src/villages.js   → where the villages are and what stands in them
src/buildings.js  → towers, houses and all other kinds of buildings
src/building-parts.js → what they are made of: walls, beams, roofs, legs, chimneys
src/things.js     → wells, fences, hay, carts, boats, jetties, lanterns
src/town.js       → where everything in the town stands, and its lanes
src/town-buildings.js → the houses of the town
src/town-things.js → fountain, water wheel, stalls and signs
src/clock.js      → what moves in the town: clock, bell, wheel, fire, fountain, signs
src/house-life.js → doors, shutters, lanterns, curtains and washing of all houses
src/house-gardens.js → the small gardens and their fruit trees
src/village-view.js → draws the sleeping villages
src/motion.js     → boats rock, the sails of the windmill turn, buckets go down and up
src/chimney-smoke.js → smoke from the chimneys
src/paths.js      → the paths to the villages and to the doors
src/player.js     → walking, flying and looking; where she faces; lying and getting up
src/flight.js     → pure logic: flying, the broom, landing, how high she can go
src/broom.js      → the broom and its trail of lights
src/wind-lines.js → lines of wind at the edge of the picture in fast flight
src/view.js       → the camera: in her eyes or round her, never in a wall
src/girl.js       → the girl: her steps, her poses in the air, her arms and fingers, how she falls
src/girl-moves.js → pure logic: what she does by herself, and her answers to weather, water, birds and blasts
src/wand.js       → the wand, how it lies in a hand, how it dissolves, its move for each spell
src/tip-glow.js   → the living light at its tip, or at the finger: its parts for each spell, and its trail
src/face.js       → blinking, shutting her eyes, opening her mouth, smiling
src/girl-clothes.js → hat, robe, cape, sleeves and hair, how they swing, stay outside her body and get wet
src/hand-model.js → the hand on screen: poses, the wand in it, wraps, sleeve
src/hand-skin.js  → the smooth skin of the hand and its bones
src/hand.js       → webcam → current gesture; never holds up the picture
src/hand-worker.js → MediaPipe on its own thread; may not send anything out
src/gestures.js   → pure logic: hold time, cooldown, gesture → spell
src/spells.js     → the spells and their effects
src/ice.js        → ice: what freezes, its spikes and crystals
src/black-hole.js → the black hole: what it pulls in, how it looks
src/purple-ball.js → the purple ball and its flight
src/slash.js      → the pinch, the drawn line, the moment before the cut, the cut
src/glow.js       → draws the picture with a glow and the purple world, lighter on slow computers
src/debris.js     → breaking, burning, rebuilding, drawing the pieces
src/physics.js    → falling, colliding, floating, walking, the limp body; the only user of Rapier
src/effects.js    → fireball, explosions, flames, splashes, flashes, the golden line and circle
src/strokes.js    → magic drawn as sharp brush strokes: fire, smoke, water, stars, rings
src/lightning.js  → bolts with branches, and the marks they leave on the ground
src/menu.js       → round spell icons at the top left, and the name of the chosen one
src/icons.js      → the pictures of the spells, the hand sign, the slash in three steps
src/hint.js       → which line stands at the bottom of the screen
src/book-art.js   → the drawings in the book
src/book-pages.js → what stands on the pages of the book
src/book.css      → her old book
src/book.js       → her old book
src/casts.js      → the pose of her body for each spell
src/cloud-shadows.js→ the shadows of clouds that run over hills and fields by day
src/combat.js     → a fight in the old ring
src/creature-forms.js→ the shapes that the creatures of the old ring are made of
src/creature-shapes.js→ the bodies of the creatures
src/creatures.js  → what the creatures of the old ring want and do
src/dizzy-stars.js→ little stars that go round her hat after a fall, until she stands again
src/falling-stars.js→ draws shooting stars and meteors, with their tails and the sparks that fall off them
src/far-body.js   → the shape of the one behind the mountains, in a light form made in code
src/far-shape.js  → the one who stands behind the mountains, huge and blurred
src/fight.css     → what a fight shows: her life, and from where something is about to strike
src/fight.js      → the rules of a fight
src/fireflies.js  → fireflies around her on dry nights
src/foes.js       → brings the wishes of the creatures (creatures.js) and their bodies (creature-shapes.js) together, and lets spells reach them
src/girl-acts.js  → how her body shows a reaction
src/girl-extras.js→ small pictures that rise beside her head with a reaction
src/girl-face.js  → makes the face of the model round and soft, and paints her eyes and cheeks
src/girl-hair.js  → her hair around the face
src/girl-things.js→ small things she wears
src/guide-light.js→ a soft golden light in the distance, over the place where the story goes on
src/ice-cave.js   → a small cave of ice in the far north, open to the lake
src/life-bar.js   → her life
src/living-sky.js → what the sky sends down to her
src/near-miss.js  → finds out when something heavy just misses her
src/pause.js      → the book and the mouse
src/people-crowd.js→ draws the people around her
src/people-faces.js→ the painted faces of the people, in the manner of anime
src/people-lives.js→ who lives where, and what they do all day
src/people-looks.js→ how each of the people looks
src/people-shapes.js→ what the people wear and carry, and their heads and hair
src/people-view.js→ draws the people
src/people-ways.js→ where people can walk
src/people.js     → the people
src/proportions.js→ how she is built
src/quest-game.js → puts the story together for the game
src/quest-pages.js→ the page of the quests in her book
src/quest-places.js→ places of the story that belong to other parts of the world
src/quest-things-view.js→ draws the things of the quests
src/quest-things.js→ the things of the quests
src/quests.js     → the quests
src/reactions.js  → her answers to the world
src/ring-place.js → where the old ring of stones stands, and what has grown there since nobody comes any more
src/save.js       → the story so far
src/scene-view.js → what is drawn only for the scene of a spell, see scenes.js
src/scenes.js     → the short scene of every spell
src/secret-art.js → the drawings that the twelve secrets leave in her book
src/secrets-view.js→ draws the lost pages
src/secrets.js    → twelve lost pages of her book, hidden in the world
src/settings.js   → what the player has chosen
src/sky-colors.js → the sky without stars and moon, in any direction
src/sky-events.js → what happens in the sky, and which beauty each time and weather has
src/sky-lanterns.js→ paper lanterns that rise from the villages in the evening and drift away with the wind
src/sky-wonders.js→ the rare and beautiful things in the sky, drawn in the shader of its dome
src/slam-ring.js  → the wave that runs outwards when a giant hits the ground
src/sparkles.js   → small lights that flash up on the ground near her
src/stars.js      → the stars of the night
src/stone-ring.js → the old ring of stones in the wild, where the creatures sleep
src/story-view.js → the words of the story on the screen
src/story.css     → what people say, on a parchment, and the one line that tells what to do
src/story.js      → every word of the story
src/style.css     → how the screen looks
src/sun-rays.js   → broad, soft rays of the morning sun that fall around her, between the trees most of all
src/swing.js      → lets things that hang on her swing
src/talk.js       → talking with E
src/words.js      → every word on the screen, in one place
src/black-flame-view.js→ draws the dragon of black fire
src/black-flame.js→ its way, and the fire it leaves behind
src/castle-flames.js→ the purple fires of the castle
src/castle-shapes.js→ the parts of the castle, piece by piece
src/castle.js     → the black castle: its gate and its throne hall
src/dark-air.js   → mist, rays, eyes, ravens and the storm cloud
src/dark-cloud.js → the cloud pushes whoever flies in down to the gate
src/dark-forest.js→ where the great trees stand, and how dark it is
src/dark-glow.js  → tells the shaders where she is in the dark forest
src/dark-groups.js→ creatures that sleep beside the way
src/dark-life.js  → eyes, ravens and creaking boughs
src/dark-places.js→ the places of the dark forest and the castle
src/dark-story.js → what happens there for quest 6
src/dark-trees.js → the great old trees, piece by piece
src/hollow-tree.js→ the hollow tree of Rolf
src/knight-shape.js→ the shadow knight
src/purple-flames-view.js→ draws the purple flames
src/purple-flames.js→ three flames, each put out in another way
src/rolf.js       → Rolf, the charcoal burner
src/story-places.js→ where no tree may stand, for the story
src/white-deer.js → leads to a hidden glade
public/           → MediaPipe model and WASM files; the girl, the parrots, the stones and the plant pictures, with licenses
tests/            → unit tests for the pure logic
```

## Code Style

Small plain functions, clear names, few classes, comments only for the
non-obvious. Tunable numbers sit at the top of each file.

```js
const REBUILD_TIME = 0.9;

function updateReturning(piece, dt) {
  piece.progress += dt / REBUILD_TIME;
  const t = THREE.MathUtils.smoothstep(piece.progress, 0, 1);
  piece.position.lerpVectors(piece.from.position, piece.home.position, t);
  if (piece.progress >= 1) piece.state = 'solid';
}
```

## Testing Strategy

- **Unit (`npm test`):** gesture hold and cooldown, gesture → spell mapping,
  falling pieces, break and rebuild.
- **Browser check:** load the game, cast all nine spells by key, confirm no
  console errors, and take screenshots.
- **By hand, by the owner:** real webcam gestures. These cannot be verified
  automatically, because they need a real hand in front of the camera.

## Boundaries

- **Always:** keep video on the player's computer; keep every spell usable from
  the keyboard; run tests before calling a step done.
- **Ask first:** adding a dependency; downloading 3D models; growing
  the world beyond 1 km.
- **Never:** record, save or upload camera video; call paid APIs; use assets
  without a clear free license.

## Success Criteria

- [ ] Camera on → fireball → collapsing tower is possible within 30 seconds
- [ ] All nine spells work by gesture and by key
- [ ] The on-screen hand follows the real hand's position and turn; for the slash also its fingers
- [ ] A fireball breaks a tower into at least 30 separately moving pieces
- [ ] Broken buildings stay broken; Heal rebuilds them
- [ ] At least 30 FPS at 1080p on the owner's laptop with the camera on
- [ ] If the camera is denied or missing, the game says so and keys still work
- [ ] No network request leaves the computer while playing

## Out of Scope (Deferred)

- A shield spell; a story made by AI
- The great forest, bosses and dragons: next, see [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md)
- Maps of real places: a separate game idea
- Two-handed spells, mobile, multiplayer (sound came later: [SPEC-sound.md](SPEC-sound.md))
