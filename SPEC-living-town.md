# Spec Delta: Living Town

Status: built; the owner's own look is open

First half of module 15 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md): a new town at the canal. The
second half (doors, curtains, shutters, lanterns, flowers and vines on all houses) has its own spec.
Builds on [SPEC-water-fields.md](SPEC-water-fields.md), which left the west bank free for it, and on
[SPEC-villages.md](SPEC-villages.md). Everything not named here stays as it is.

## Objective

The owner asked for a town with many kinds of houses of two floors, an inn, a smith, a bakery, a
market, stone lanes and a clock tower. It has to be inviting, alive, and answer the player.

**The moment that matters:** the player comes over the stone bridge in the evening. Windows glow, the
forge flickers, the water wheel turns, and above the roofs the clock shows the time. They
throw a blast at the tower: the bell swings, the hands spin round and find the time again.

## Current Behavior

Read in the code and measured on 2026-12-24:

- West of the canal lies an empty meadow. The path to the fort crosses it from (136, -14) to the stone
  bridge at (189, -28). The path to the lake village runs south of it, over the wooden bridge at (147, -74).
- North of the fort path the land is nearly level, about -2 m. South of it, it falls from -4 to -7 m,
  and the canal lies higher than the land behind its bank.
- At (169, -59) the canal drops by about 0.9 m and runs at 3 m/s, against 1.2 m/s elsewhere.
- Five villages with 28 buildings, almost all of one floor. No stone lanes, no fountain, no clock.
  The highest building is the lookout, 20 m.
- About 20 trees and stones stand where the town goes.

## New Behavior

### 1. The place

- **Two parts with the old fort path as main street between them.** The upper town lies north of it,
  on level ground at -1.9 m. The lower town with the market lies south of it at about -4.1 m, down to
  the canal. Steps and low walls join them. Lanes bend; no two houses stand in one line.
- The land becomes level only where houses and the market stand, by at most 2.5 m. On the old paths
  the height changes by at most 0.15 m, at the canal bank by at most 0.05 m.
- Canal, bridges, paths, villages, fields and boats stay where they are.
- Agreed by the owner on 2026-12-24: inside the town the old fort path is paved with stone for about 45 m,
  on the same course; the lower town is filled up; the hands show the true time of the game.

### 2. Sixteen buildings

| Where | Building | What makes it different |
|---|---|---|
| Upper | **Clock tower** | About 22 m, square, stone below, a white room with four clock faces, an open room with a bell, a steep blue roof |
| Upper | Inn | The widest house, two floors, a long balcony, a hanging sign, benches in front |
| Upper | Two houses with a corner tower (one stands in the lower town) | A round tower with a pointed roof on one corner |
| Upper | Two narrow gable houses | Three windows high, stepped gable, only 4.5 m wide |
| Upper | House with overhanging upper floor | Dark beams, the upper floor stands 0.6 m out on brackets |
| Upper | Potter, candle maker | Low, one floor and an attic; pots and shelves outside |
| Lower | Market hall | Open arches of stone below, a hall of timber above |
| Lower | Bakery | A round oven at its side with a very big chimney that smokes |
| Lower | Smith | Open to the front, forge that glows and throws sparks, anvil, tools |
| Lower | Second overhanging house, third narrow gable, weaver | Other sizes, colours and roofs; the weaver has bright cloth on a frame |
| Lower | **Mill** | Stone base in the bank, wood above, the water wheel at its side |

- Colours: warm plaster, dark beams, roofs in red, blue-green, ochre and slate. No two are the same.
- No rooms inside. The smith and the market hall are open and can be walked into.

### 3. Between the houses

- **Lanes of uneven stone slabs,** about 2.4 m wide, with moss and grass in the joints, from the fort
  path and the stone bridge to the market, to the upper town, to the canal steps and to the path at
  the wooden bridge. Slabs are pieces too: a blast lifts them, healing lays them back.
- A market place about 16 m wide with a **fountain** of two basins and four stalls.
- Low walls, steps, benches, barrels, crates, baskets, signs with pictures (no letters) and lamp posts.
- At the edge an orchard of 8 to 10 fruit trees of the old kinds, and four vegetable beds.

### 4. It lives by itself

- The clock hands show the time of the game: sunrise is 6, noon 12, sunset 18. One day lasts 12
  minutes, so the long hand goes round in about half a minute.
- The wheel turns with the stream and drips. The fountain runs. The forge flickers, brighter in the
  dark. Chimneys smoke. Signs, flags and cloth sway in the wind.
- Rain makes the stones dark and wet, snow makes roofs and lanes white, like everything else.

### 5. It answers

| What she does | What the town does |
|---|---|
| Changes the time with the key | The hands race round to the new time |
| Blast near the clock tower | The bell swings for some seconds, the hands spin and find the time again. No sound |
| Comes near the fountain | The water rises higher |
| Blast or fireball at the fountain | A tall jet, then it slowly calms down |
| Wind spell or blast at the wheel | It turns fast, throws spray, and slows down again |
| Comes near the wheel | It turns a little faster and drips more |
| Wind or blast near a sign | It swings hard, in a storm all the time |
| Any spell on houses | They break piece by piece, wood burns, healing builds them up again |

While the tower, wheel, fountain or a sign is broken it stands still. Healed, it goes on.

## Technical Approach

- `src/town.js` (new): where everything stands, the course of the lanes, `townSites()`; plain data.
- `src/town-buildings.js` (new): the kinds of buildings, made with `building-parts.js`. Doors,
  windows and shutters only through the usual options of `walls`, so that the other half of module 15
  reaches these houses as well. Two floors are two calls of `walls` with different `from`.
- `src/town-things.js` (new): fountain, wheel, signs, lamp post, slabs, steps, low wall, beds, anvil.
- `src/clock.js` (new): turns the clock of the day into two angles, and keeps bell, hands, wheel,
  fountain and signs moving after a hit. It works like `wells.js`: `update(dt, ...)` and `hit(point, radius)`.
- `motion.js`: only new kinds of motion: hands, bell, wheel, swinging.
- `ground.js`: a new list `TOWN_GROUND` of level places. The town is **not** put into `VILLAGES`,
  because old tests count its five villages and demand a path for each.
- `walls.js`, `forest.js`, `paths.js`, `land-blocks.js`: grass, trees, stones and the ground under
  rubble treat the town like a village. Lanes are not `TRACKS`, which would paint them as earth.
- `day.js`: one small getter for the clock. `buildings.js`, `things.js`: register the new kinds.
  `world.js`, `main.js`: add the sites, and pass on time, nearness and blasts.
- Reach at most 8 m. The tower is one site with a small foot, because its top must fall when its foot
  breaks. The wheel is a site of its own beside the mill. Lanes are cut into sites of about 8 m.
- No download. The Medieval Village pack is not used: only things made of pieces can break.

## What must not change

- Course and level of the canal, both bridges, all paths, tracks, fields and villages.
- All spells, keys and gestures; all 12 mixes of time and weather; the same world on every start.
- All old tests, unchanged.

## Testing Strategy

- **Unit:** nothing of the town but the wheel is in water; nothing on the old paths; path and bank keep
  their height; houses stand level, with room between them, and each door is reached by a lane; no
  grass, tree or stone in houses and lanes; no two buildings alike; no piece hangs in the air or
  outside its reach; the hands are right at 6, 12, 18 and 24; after a hit bell, hands, wheel and signs
  come to rest again; broken things stand still and go on when healed; wood burns, stone does
  not; each kind breaks and heals to the same place; a tower without its foot falls.
- **In a real browser:** pictures from ground and air, all 4 times and 3 weathers; breaking and healing
  of a two-floor house and of the clock tower; each answer in the table; no errors.
- **Speed:** old and new by turns at 1080p on the market, on the stone bridge and above the roofs.

## Success Criteria

- [x] 14 to 18 buildings of at least 10 kinds, at least 3 shapes with two floors, none like another
- [x] The clock shows the time of the game on four sides and is seen from the garden side of the fort
      path, the fields and the lake village
- [x] The water wheel turns in the canal; fountain, wheel, bell, hands and signs answer
- [x] Stone lanes join both bridges, the fort path and every door
- [x] Every new thing breaks and heals, and wood burns
- [x] All 12 mixes of time and weather look right; all old tests pass
- [x] At least 45 FPS in normal play, and 35 for a short time in big explosions (five blasts: 36 to 41, and 31 to 38 in the two seconds after)
      (measured again after joining modules 15 to 17, on a quiet computer: normal play 47 to 61 in both views;
      several places blown up one after the other, about 600 loose pieces, still fall to about 30 for some seconds)
- [ ] By the owner: the town is inviting, and does not look like a grid

## Boundaries

As in SPEC.md, and:

- **Always:** test and picture before each commit; every new thing answers the player.
- **Ask first:** any download; moving a path, bridge or the canal; fewer than 14 buildings; going
  below the speed above.
- **Never:** places, pictures or files from an anime or another game; the manner only.

## Decided without asking

Please say so if one of these is wrong:

1. The town has two parts with the fort path between them, because there the land is most level.
2. The mill stands where the canal drops at (169, -59), because the water is quickest there.
3. The lower town is filled up a little, so that it does not lie deep below the water of the canal.
4. Signs carry pictures (loaf, hammer, mug), no writing.
5. The bell and the hands are silent, because the game has no sound.
6. Vegetables in the beds are pieces like those in baskets; they are not the plants of the big fields.

## Out of Scope (Deferred)

- Doors that open, curtains, moving shutters, washing, lights in lanterns that go on and off, window
  flowers, vines, small gardens: the other half of module 15, for all houses
- People and animals in the town, rooms inside, shops, sound
