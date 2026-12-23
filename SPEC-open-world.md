# Spec Delta: Open World

Status: implemented; the speed while a tower falls and the owner's own checks are open

Module 4 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Replaces the small garden of
[SPEC-green-garden.md](SPEC-green-garden.md) with a wide open land, and gives
everything an anime look. Everything not mentioned is inherited from
[SPEC.md](SPEC.md).

## Objective

The owner wants a vast, open, beautiful world that differs from place to place,
in the manner of Genshin Impact: soft grass that moves in waves, bright sky,
big clouds, trees far into the distance, some haze. They play it alone, on their
own laptop.

**The moment that matters:** the player stands on a hill, sees land, forest and
water all the way to blue mountains in the haze, and wants to go there.

## Current Behavior

- A round garden, 104 m across, with 7 trees or buildings listed by hand in
  `ground.js`, 60,000 tufts of grass made of 5 hard triangles, 80 flowers.
- The whole land is drawn, and stands in the physics, all the time.
- Plain two-way lighting with flat faces; 9 round clouds; fog from 60 to 170 m.

## New Behavior

### The land

- **About 1 km across.** Running through it takes about 90 s. Mountains in the
  haze close it off; the player is stopped softly before them, as today.
- The same land every time the game starts. What was broken comes back only by
  Heal or by reloading, as today.
- Hills are higher and wider than now, up to about 40 m, and can be walked up.

| Region | What is there |
|---|---|
| Open meadow (the largest part, about half) | Long waving grass, flowers in big patches, single trees |
| Deep forest | Many tall trees close together, ferns, little grass |
| Light wood | Few trees, bushes, flowers, sunlight |
| Stone field | Stones from fist size to 5 m, little grass |
| Lakes | 3 to 4 big ones and some ponds, reeds and flat stones at the edge |
| Hills | Short grass, stones, wide view |

Regions flow into each other; there is no visible line between them.

- The game begins in the meadow. The 2 towers and 2 houses of today stand there.
  More buildings come with the module villages.
- About 2,500 trees of at least 4 kinds and about 1,500 stones.

### The anime look

- **Light in two clean tones**, bright and shadow, with a soft edge, on land,
  trees, buildings, stones, the hand and the girl. Shadows are bluish, not black.
- **Grass:** soft and thick, bent blades, dark at the root and light at the tip,
  in the colour of the ground, so no edge shows where it ends. Wind goes over it
  in waves that can be seen from afar. No hard spikes; it reaches the girl's
  knees at most, so it hides neither her nor the aiming point.
- **Flowers:** at least 5 kinds, small next to the girl, in large patches.
- **Trees:** full, soft crowns made of painted leaves, not of balls.
- **Sky:** deep blue above, light at the horizon, big white painted clouds that
  drift slowly, a warm sun with a soft glow.
- **Haze:** clear nearby, light blue in the distance, a little thicker over
  lakes and in the forest.
- **Water:** clear turquoise near the edge, blue in the middle, light line at
  the shore, sparkle in the sun.
- No thick black lines around things. (The sharp lines belong to the magic.)

### Everything can be destroyed

- Every tree and every stone of 0.5 m or more takes part in all spells, wherever
  the player is: trees are cut, thrown, torn out, burnt and healed as today;
  stones are lifted, cut in two, broken by blasts, blackened, and never burn.
- Grass, flowers, bushes, ferns and reeds are cut and burnt, and regrow by Heal.
- What the player has destroyed is still destroyed when they come back.

### What must not change

- All spells, gestures and keys; both views; how the girl walks, casts, falls.
- How buildings break, fall and burn.
- Nothing is fetched from another site while playing.

## Technical Approach

- **`ground.js` stays the one place that knows the land.** It also says which
  region a place is in. Everything that grows is placed from a fixed number, so
  each start gives the same world.
- **Only what is near is complete.** Grass, flowers and small plants stand in
  squares around the player that move along. Far trees are drawn as simple
  shapes, all in a few draw calls.
- **Trees and stones sleep.** Untouched ones are one cheap shape. Only when magic,
  fire or a falling thing reaches them do they become the pieces that
  `debris.js` and `physics.js` know. That is what makes thousands possible.
- **Physics follows the player.** The land stands in the engine only around the
  player and around moving pieces, not for the whole kilometre.
- **Anime light** is a small change in one shared material, not a new renderer.
- Three.js and Rapier stay. No new dependency.

### Downloads

| What | From | License | Size | Used for |
|---|---|---|---|---|
| Stylized Nature MegaKit, free Standard version | [Quaternius](https://quaternius.itch.io/stylized-nature-megakit) | CC0 | 99 MB, of which only a few files are kept | Leaves, bushes, ferns, flowers, stones |
| Cool leaves textures | [OpenGameArt](https://opengameart.org/content/cool-leaves-textures) | CC0 | Not shown in the search | Second kind of tree crown |
| Stylized paint branches texture | [OpenGameArt](https://opengameart.org/content/stylized-paint-branches-texture) | CC0 | Not shown in the search | Third kind of tree crown |

Licenses were only read in search results; the first task checks them on the
page and in the files. No little-known CC0 anime sky was found, so sky, clouds
and sun are painted in code. Fire, smoke and lightning are chosen in the module
anime-magic. Trunks and big stones are made in code, because only pieces can be
cut.

## Project Structure

```
public/nature/     → new: the kept leaves, plants and stones, with license text
src/ground.js      → shape of the land and regions; the lists by hand shrink
src/plants.js      → new: grass, flowers and bushes around the player
src/forest.js      → new: thousands of sleeping trees and stones, waking them
src/sky.js         → new: sky, sun, clouds, haze
src/paint.js       → new: the anime light, shared by all materials
src/water.js       → new: lakes, shore, rings
src/world.js       → puts these together; becomes much shorter
src/buildings.js   → trees with full crowns, stones made of pieces
src/physics.js     → land only around the player
```

## Commands and Code Style

As in SPEC.md. Numbers for the feel stand together at the top of each file:

```js
const GRASS_REACH = 45; // metres around the player with full grass
const WAKE_REACH = 6; // metres around a blast in which sleeping trees become pieces
```

## Testing Strategy

- **Unit (`npm test`):** the same world on every start; nothing grows in water,
  in buildings or on top of each other; each region has what the table says; a
  sleeping tree turns into pieces without moving and back again; every spell
  works on a tree and a stone 400 m from the start; what was destroyed stays so
  after going away and coming back; the player stands on the ground everywhere
  and never leaves the land. Existing tests keep passing; those that name places
  of the old garden are moved to the new places, not loosened.
- **Browser check:** screenshots of each region in both views, from a hill, and
  before and after; all six spells in the forest and the stone field; no errors
  in the log.
- **By hand, by the owner:** does it look like anime, and does it feel vast?

## Success Criteria

- [x] Running straight from one side to the other takes 80 to 100 s
- [x] From a hill, land and trees are visible at least 500 m away, fading in haze
- [x] All six regions can be told apart in screenshots
- [x] No visible edge where grass or trees begin, and nothing pops up suddenly
      within 60 m while running
- [x] Every tree and big stone can be cut, burnt or broken, as described
- [ ] About 60 FPS at 1080p with the camera on, in every region, also while
      running; never below 45 while a tree burns and a tower falls
- [x] Moving into a new square never holds up a picture for more than 8 ms
- [x] The game starts within 6 s on the owner's computer
- [x] The new files are at most 15 MB
- [ ] By the owner: grass, trees, flowers and sky look good, and the land vast

Measured on 2026-12-23 at 1080p with the camera on, while other programs used
part of the graphics chip: meadow, stones and hills 57 to 62 FPS, wood 44 to 58,
forest 44 to 47, lake 44 to 50. While a tree burnt and a tower fell: 28 to 61,
so the 45 is not reached safely; the version before this module gave 25 to 29 in
the same minutes. Measure again with nothing else open.

If looks and speed cannot both be had, speed wins: first less grass, then fewer
far trees.

## Boundaries

- **Always:** keep the license text next to each downloaded file; the same world
  on every start.
- **Ask first:** any download not in the table; a paid pack; a new dependency; a
  smaller world than 1 km, if speed should need it.
- **Never:** files, characters or places from Genshin Impact or another game;
  a license other than CC0.

## Out of Scope (Deferred)

- Flying, broom, turning the camera around her, her anime face: flight
- New buildings, bridges, boats: villages
- New fire, smoke, fireball and lightning: anime-magic
- Night, rain, seasons; animals: not asked for
- Digging holes in the land: not in this version
- A world without end: the owner chose 1 km

## Open Questions

1. **Approval to download** the three items in the table.
