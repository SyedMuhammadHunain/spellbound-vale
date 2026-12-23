# Spec Delta: Mountains

Status: approved, being built

Module 12 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). High mountains around the land, one
to climb inside it, two waterfalls, the first river, and stones of many kinds. Builds on
[SPEC-living-nature.md](SPEC-living-nature.md). Everything not named here stays as it is.

## Objective

The owner wants the mountains "much more alive", and water that falls full and beautiful
from them, with mist, into a river below. It should look real in its movement and anime in
its colours.

**The moment that matters:** the player sees a white thread on a mountain from the garden
and goes there. There is no sound in the game, so the eyes must do it all: foam boils, mist drifts over
the river, a faint rainbow stands in it. They fly up along the water, land on the top, and
see the whole land lying below them.

## Current Behavior

- The edge is one long, round, even wall, about 60 m high: green below, blue-grey above.
  Nothing grows on it, no peaks, no clouds.
- The highest hill inside is 41 m.
- Water stands still in 4 lakes and 3 ponds. Nothing flows.
- 4 shapes of stones, up to about 5 m, all alike in grey.

## New Behavior

### 1. The mountains at the edge

- Pointed peaks of different heights, **about 90 to 190 m**, in two or three rows, with
  valleys between them, so that far ones stand pale behind near ones.
- Green feet with **dense forest**, then bare rock with clean painted folds, snow on the
  highest tops. In snow weather they turn white from the top down.
- **Thin clouds** drift slowly before and between the peaks; at morning some mist lies in
  the valleys. Peaks glow in evening and morning light, and are dark shapes at night.
- They are for looking only. She is stopped softly before them, as now.

### 2. The big mountain

- Inside the land, in the south, around x 130, z 330: **about 120 m high and 300 m wide**.
  No lake, village or path has to move. The light wood there becomes the forest at its foot.
- Forest at the foot, then pines, low bushes and stones, then rock with a little snow
  that always stays on the top.
- **It can be climbed on foot:** a winding path leads from the land to the top and past the
  waterfall. Steep rock beside the path stops her, as steep land does now.
- On the top a level place with a view over everything. The flying limit goes up, so that
  she can fly over the top.
- Its trees and stones can be cut, burnt, lifted and healed like all others. The mountain
  itself cannot be broken.

### 3. The near waterfall

- About **45 m high and 8 m wide**, on the side towards the garden, so that it is seen from
  far away. A small stream feeds it from above.
- The water leaps from a rock ledge and falls free. She can stand **in front of it, below
  it, and behind it** in a hollow, and look out through the water.
- **Water:** thick and clear blue at the edge, then thinner, breaking into white strands
  that fall faster and faster. No picture that visibly repeats.
- **Below:** a pool with boiling foam, rings that run outwards, drops that jump up, and mist
  that rises and is carried off by the wind.
- **Light:** a faint rainbow when the sun is behind her; a pale shimmer under the moon.
- **It answers:**
  - The water parts around her, or around a stone or trunk in it, and splashes there.
  - What falls in is carried down into the pool and the river.
  - An explosion or lightning in it throws up a wall of drops; fire goes out with steam.
  - The storm spell bends the water to its side. All of it closes again by itself.

### 4. The far waterfall

- High and thin, between two peaks at the edge, about 100 m, seen from afar only: falling
  strands and a cloud of mist below. It disappears behind the forest at the foot.

### 5. The river

- From the pool about **250 m down to the lake at x 205, z 60**, 5 to 8 m wide, knee-deep,
  with bends, two small steps with white water, and gravel shores.
- The surface visibly flows downhill: quick and white in narrow places, calm in wide ones.
  Foam gathers around stones.
- Fruit, leaves and wood that fall in float along to the lake. She can wade through it.
- Reeds, willows and round stones stand on its banks. A path that meets it crosses on
  stepping stones.
- That the stream pushes her, bridges, and the canal beyond the lake belong to water-fields.

### 6. Stones

| Kind | Size | Where |
|---|---|---|
| Great rocks | 8 to 10 m | The mountain, single ones in the land |
| Columns, alone and in groups | 4 to 9 m | The field of stones, beside the waterfall |
| Flat slabs | 2 to 5 m | Hills, the path up the mountain |
| Round ones | 0.3 to 2 m | River, pool and shores |
| Pebbles | small | Shores and paths |
| Mossy ones | all | Forest and near the waterfall |

- They break into pieces, roll downhill, can be lifted and thrown, and heal. A great rock
  breaks step by step, not at one blow. Old stones stay between the new ones.
- In rain and beside the waterfall they are dark and wet.

## Models

| What | Decision |
|---|---|
| [Stylized Rock Pack](https://elijahcobden.itch.io/stylized-rock-pack) by ElijahCobden, `Stylized Rocks.rar`, 21 MB, free, CC BY 4.0, FBX, 16 stones | Agreed by the owner on 2026-12-23. Page read again for this spec: license and size are as written |
| Water | Made in code: a model cannot flow |
| Mountains and clouds | Made in code: she climbs on the same shape that is drawn |

- **The stones are tried first.** One is made lighter and cut into closed pieces that fit
  together. If it does not break well or does not suit the world, the owner sees a picture,
  and stones made in code, as the present ones, take their place.
- The page does not say how many triangles a stone has. In the game: at most 600 near, 60
  far away.
- No new program is needed: the archive and the models can be opened with what is there.
- The maker, the license and a note on changes stand in the license file and on the start
  page, as for the parrots.

## Technical Approach

- `src/mountains.js` (new): pure functions for the height of peaks, the big mountain, its
  path and its ledge. `groundHeight()` asks them, so drawing, walking, plants and physics
  agree without further work.
- `src/river.js` (new): the course as one curve that only goes down; its bed, how fast it
  flows at each place, and its surface. `pondAt()` stays for still water; one function
  answers for all water, so that floating, splashing, and putting out fire work in the
  river too.
- `src/waterfall.js` (new): the falling water, foam, mist, drops and rainbow, and what
  stands in the water. `src/water.js`: the flowing surface.
- The hollow behind the water cannot be part of the land, which has one height for each
  place. The ledge is made of great rocks that reach out over the pool. These few cannot
  be broken, because the waterfall hangs on them.
- `src/rocks.js` (new): the stones from the pack in pieces, in `public/models/rocks.bin`.
- Forest on the far mountains: single far-away crowns only, no pieces, never awake.
- **Speed:** the land at the edge gets coarser tiles; mist is few large soft pictures; the
  near waterfall is drawn fully within 150 m and as simple strands beyond.
- No new library. While it runs, nothing is fetched from another site.

## What must not change

- Lakes, villages, the garden, all present paths, spells, keys, gestures, both views.
- The same world on every start.
- All 12 mixes of time and weather, and rain and snow at their present pace.
- Trees and stones on the mountain's place may stand elsewhere than now.

## Testing Strategy

- **Unit:** peaks between their limits; the path to the top is never steeper than she can
  walk; the river only goes down and ends in the lake; it crosses no village; nothing grows
  in it; things float downstream; the water parts where something stands and closes again;
  each stone's pieces fit together, break and heal; the same world twice.
- **In a real browser:** pictures before and after from garden, hills and air; waterfall
  from the front, below, behind and above; at noon, evening, night, in rain and in snow;
  each kind of stone whole, broken and healed; the walk up on foot from the land to the top.
- **Speed:** old and new by turns at 1080p with the camera: garden, forest, in front of the
  waterfall, on the top with the whole land in view, five explosions at the waterfall.

## Success Criteria

- [ ] From the garden at least five pointed peaks of different heights can be seen, with
      forest at their feet, and the near waterfall
- [ ] She can walk from the garden to the top without flying
- [ ] She can stand in front of, below and behind the near waterfall
- [ ] Water parts around her and around things, and closes again
- [ ] Foam, mist, drops, a rainbow in the sun and a shimmer in the moon
- [ ] An apple that falls into the river floats to the lake
- [ ] Six kinds of stones; each breaks, can be lifted, and heals
- [ ] All 12 mixes of time and weather look right; all old tests pass
- [ ] At least 45 FPS in normal play, in front of the waterfall and on the top too, and 35
      in five explosions, at 1080p with the camera
- [ ] At most 5 MB more to load
- [ ] By the owner: the mountains are alive, and the waterfall is beautiful

## Boundaries

- **Always:** test and picture before each commit; let every new thing answer the player.
- **Ask first:** any other download or license; going below the speed above; moving a
  lake, a village or a path.
- **Never:** places, pictures or files from an anime or another game; the manner only.

## Out of Scope (Deferred)

- Canal, bridges, fields, a stream that pushes her, waves on lakes: water-fields
- Real clouds to fly through, fog, storm by itself: storm-fog
- Sound; caves; holes in the mountain; avalanches; frozen waterfalls
- Climbing with hands; mountain animals

## Decided without asking

1. The big mountain stands in the south, because only there is enough empty room
   (about 200 m to the nearest lake, village or path).
2. The river ends in the lake at x 205, z 60, so that it has an end now. The canal of
   module 14 goes on from there.
3. The mountain is 120 m high: twice the present edge, and three times the highest hill,
   but still a walk of a few minutes.
4. There is always a little snow on the highest tops, in every weather.
5. The rocks that carry the waterfall cannot be broken; all others can.
