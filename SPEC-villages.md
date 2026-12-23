# Spec Delta: Villages

Status: implemented

Module 6 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Puts small villages into the
land of [SPEC-open-world.md](SPEC-open-world.md). Everything not mentioned is
inherited from [SPEC.md](SPEC.md) and [SPEC-physics.md](SPEC-physics.md).

## Objective

The owner wants a vast, open land with a few small places in it that differ from
each other: wooden houses, towers, stone houses, wells and many other buildings.
And whatever stands on land or water can be cut, burnt and broken.

**The moment that matters:** race over the forest on the broom, see smoke rise
behind the trees, find a village by the lake, and cut the legs of a house that
stands in the water, so that it tips over into the lake.

## Current Behavior

- 2 towers and 2 houses stand in the garden. The rest of the land has only trees
  and stones.
- The two houses are the same, and so are the two towers, except for the roof.
- Buildings are always awake: drawn piece by piece and known to physics.

## New Behavior

### Five places, 28 buildings

| Place | Where | Buildings | Around them |
|---|---|---|---|
| **Farm** | Meadow, 150 m south-west of the garden | 7: farmhouses, barn, mill shed, stalls | Well, fences, hay, carts, a small field |
| **Lake village** | East shore of the northern lake | 6: houses on wooden legs in the water, smokehouse | Jetty, 4 boats, barrels, fish racks |
| **Forest village** | Clearing in the deep forest | 5: log cabins, a lookout on tall legs | Well, wood piles, lanterns |
| **Hill village** | On the highest hill | 5: windmill, stone houses, chapel with a bell | Well, stone walls, benches |
| **Old fort** | Field of stones | 5: broken towers, gate, hall without a roof | Fallen walls, moss, crates |

- They are 150 to 450 m from the garden. Between them the land stays wide and
  empty.
- At least **12 kinds** of buildings. Two of the same kind differ in size, colours
  and details, so that no two look the same.
- A trodden path leads from the garden to each place, and between its houses.
- The ground under a village is made level; trees and stones keep clear of it.
- The garden with its 2 towers and 2 houses stays as it is.
- The same on every start.

### How they look

- The anime look of the land: warm colours, thick beams, crooked roofs with wide
  eaves, round and pointed shapes, small windows with a warm glow. Not plain
  boxes.
- Seen from far away and from the broom, each place has its own outline: the
  windmill, the lookout, the houses in the water, the broken towers.
- Thin smoke rises from some chimneys. The sails of the windmill turn slowly. The
  boats rock on the water.
- Nobody lives there; that comes later, if at all.

### What magic does to them

- All six spells work as on today's buildings: cut, blast, lift, storm, burn,
  heal. It also works from the air.
- **Everything around the houses too:** wells, fences, carts, boats, jetty, hay,
  barrels, lanterns.
- **Wood burns, stone only turns black.** A log cabin burns down completely; of a
  stone house only the roof, doors and beams burn. Hay burns fastest.
- **On the water:** a house whose legs are cut tips into the lake. Wood floats,
  stone sinks. A cut boat breaks apart and its parts float.
- When the windmill or a chimney is broken, the sails stop and the smoke ends.
- What is broken stays broken until it is healed or the page is reloaded.

### Walking and flying there

- She can walk between the houses, over the jetty, and land on every roof.
- Houses are not open: doors are only painted, as today.
- The broom cannot fly through walls, fences or sails that stand in its way.

### What must not change

- The garden, the lakes, the forests outside the villages; all keys and spells.
- How things break, fall and burn in the garden.
- The speed of the game away from villages.

## Downloads

None. The villages are built in code, because only things made of pieces can be
cut and broken.

## Technical Approach

- **Buildings sleep, as trees do.** `forest.js` already keeps thousands of trees
  as cheap copies and turns one into pieces when she or magic comes near. The
  same is used for buildings.
- Measured on this computer: making one house of 139 pieces takes about 1.9 ms,
  and the first step of physics with it 4.6 ms. A whole village of 8 at once
  takes about 16 ms, a visible jerk. So at most one building wakes per picture,
  and early enough at 40 m/s. Standing still, 8 awake houses cost 0.4 ms.
- Each building is described by a few parts (wall, beam, roof, legs, chimney) that
  are put together, so that 12 kinds need little code. A building has 60 to 260
  pieces, about as many as today's.
- Level places are added to the list of flat sites in `ground.js`; paths are
  painted into the map of the land.
- Movement of sails and boats is only drawn, as the wind in the trees is today.
- No new dependency.

## Project Structure

```
src/villages.js      → new: where the places are and what stands in them
src/building-parts.js → new: walls, beams, roofs, legs, chimneys, piece by piece
src/buildings.js     → the kinds of buildings, made of parts
src/things.js        → new: wells, fences, boats, jetty, carts, hay, lanterns
src/sleepers.js      → new: sleeping and waking, taken out of forest.js
src/village-view.js  → new: draws the sleeping villages
src/motion.js        → new: sails and boats
src/chimney-smoke.js → new: smoke, until the chimney is broken
src/paths.js         → new: paths
src/forest.js        → only where trees and stones stand
src/ground.js        → level places
src/land.js          → draws the paths
src/debris.js        → hay burns faster; wooden houses burn down
```

## Code Style

As in SPEC.md. A place reads like a list:

```js
{ kind: 'logCabin', x: 12, z: -4, turn: 0.4, roof: '#5f7d4a' },
{ kind: 'well', x: 3, z: 2 },
```

## Testing Strategy

- **Unit (`npm test`):** 5 places with 28 buildings of at least 12 kinds; nothing
  stands inside something else, in the air or, except for the lake village, in
  water; every building stands by itself in physics for 10 s without a piece
  moving; it falls when its lowest layer is cut; wood burns and stone does not;
  waking and healing put every piece back exactly; at most one building wakes per
  picture, and none is flown through at 40 m/s. All 270 existing tests keep
  passing.
- **Browser check:** pictures of each place from the ground, from the broom and
  from far away; all six spells on each kind of building; a house falling into
  the lake; no log errors.
- **By hand, by the owner:** are the places beautiful, and fun to destroy?

## Success Criteria

- [x] 5 places, 28 buildings, at least 12 kinds, and no two the same
- [ ] Each place can be told apart from the others by its outline from 150 m
- [x] Every building and every thing around it can be cut, blasted, lifted and
      healed; whatever is of wood burns
- [x] With its legs cut, a house in the lake tips over, and its wood floats
- [x] At 40 m/s she never flies through a building, and no picture takes more than
      35 ms because a village wakes up
- [x] About 60 FPS at 1080p with the camera on in each village while nothing
      falls; outside the villages no slower than before
- [ ] Breaking a tower or three houses in a village is no slower than breaking a
      tower and a house in the garden, measured together
- [x] Nothing is fetched from another site
- [ ] By the owner: the places are beautiful, and each one is different

Measured with the camera at 1080p, while no other program was busy: 57 to 61 FPS in
every village. While they fall: garden tower and house 59 to 60, three stone houses
58, three farmhouses 53. The farmhouses have almost twice as many pieces, so that
criterion stays open. From 150 m the forest village shows only the red roof of its
lookout above the trees, so that one is for the owner to judge.

## Boundaries

- **Always:** keep every building made of pieces; measure the speed after each
  new place.
- **Ask first:** any download; a new dependency; a new key; fewer buildings, if
  the speed demands it.
- **Never:** places or buildings from Genshin Impact or another game.

## Out of Scope (Deferred)

- Villagers and animals: the owner left people out for now
- Going into houses, opening doors: needs rooms and a camera for them
- Fire that jumps from one house to the next: anime-magic, with the new fire
- Better drawn smoke and fire: anime-magic
- Riding the boats, ringing the bell: not asked for
- Night with lit windows: not asked for

## Open Questions

None. Points decided here that the owner may want otherwise: houses cannot be
entered, and nobody lives in them.
