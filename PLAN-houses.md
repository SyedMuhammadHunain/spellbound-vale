# Plan: Living Houses

Source spec: `SPEC-living-houses.md` (proposed). No code before the owner has said yes.

**Order:** doors (the riskiest part: asleep and awake alike) → time of day → wind and blasts → green on
the walls → gardens → the special buildings → last checks.

Each slice: first a failing test, then the code, the tests that matter, pictures, a commit of its own.

- [ ] **1. Doors that open.** The parts that live, one state for each house, one shared drawing for all
  sleeping ones, the painted room. For `walls()`, `logWalls()` and the 2 garden houses. Check: opens at
  3 m and shuts 2 s after she left; same place asleep and awake; she walks past an open door and cannot
  get in; breaks and heals while open; picture by day and night. Files: `house-life.js`, `house-life-view.js`
  (new), `building-parts.js`, `buildings.js`, `debris.js`, `physics.js`, `shapes.js`, `foliage.js`, `village-view.js`,
  `world.js`, `main.js`, `house-doors.test.js` (new). First: nothing
- [ ] **2. Shutters and lanterns follow the day.** One or two windows of a home stay open at night. Check: morning, day,
  dusk, night, also under clouds; not all at once; pictures of two villages at dusk and night. Files:
  `house-life.js`, `building-parts.js`, `house-day.test.js` (new). First: 1
- [ ] **3. Wind and blasts.** Curtains, washing on lines, flags, bunting, signs; swing and calm down; washing tears off,
  flies, and is back the next morning. Finding free ground for the lines, used again in slice 5. Check: calm,
  rain, `look.storm` 0 to 1 and without it; blast near and far; nothing swings for ever. Files:
  `house-life.js`, `house-gardens.js` (new), `building-parts.js`, `main.js`, `house-wind.test.js` (new). First: 1

**Checkpoint A:** speed in farm and forest village against port 5173; whole suite with the build.
If it is too slow, fewer far parts move before anything else is added.

- [ ] **4. Vines, flower boxes and variety.** Choices from the seed; what hangs on a wall falls with it. The limit of 270
  pieces becomes 330 in one old test. Check: never over door or window; nothing in the air after a
  hole, a cut or a fire; no two homes alike. Files: `building-parts.js`, `buildings.js`, `house-life.js`,
  `villages.test.js` (one number), `house-green.test.js` (new). First: 1
- [ ] **5. Gardens and orchard trees.** Fence with a gap, beds, flowers, trees that the game already has; heal
  and burn with the house. Check: no path, water, wall, field, tree or door is touched; `paths.test.js` stays green; the
  grass keeps out of the beds. Files: `house-gardens.js`, `walls.js`, `spells.js`, `world.js`,
  `house-gardens.test.js` (new). First: 3
- [ ] **6. The special buildings.** Porches in the lake, barns, sheds, chapel, windmill, greenhouse, stalls, fort. Check: each
  kind once in a picture; every door opens; the sails still turn. Files: `buildings.js`,
  `house-life.js`, tests. First: 2, 4
- [ ] **7. Last checks.** All pictures below, speed, whole suite with the build, report. First: all

## Pictures

Names start with `houses-`. No errors in the log.

- Farm, lake village, forest village, hill village, fort, farmstead and garden, each by **day, dusk, night, rain
  and snow**: 7 places, 5 pictures each, one sheet for each place.
- One farmhouse with an **open door: whole, broken, burnt, healed**, and the door seen from near by day and night.
- Washing in calm air, in a storm, and flying after a blast.
- The same house just before and just after it wakes up, to see that nothing jumps.

## Speed

Port 5202 and port 5173 (old code) by turns, 1080p, only when the card is quiet before and after: farm, forest village,
hill village, farmstead; standing, walking and flying in fast; five explosions in the farm. Limits: 45 and 35 FPS.

## Risks

- **Speed:** about 40 to 60 more pieces at each home. Sleeping ones are drawn together, still parts are not
  touched, gardens sleep by themselves. If it is not enough: fewer vines and curtains far away.
- **The jump on waking:** one function for both, tested at many moments.
- **A house that does not fall:** decorations must not count as walls when the game decides whether a layer
  still holds. A test takes the walls away and leaves the vines.
- **Merging:** "town" also changes `building-parts.js` and `buildings.js`; my changes stay inside `walls()` and
  `logWalls()`. If the town keeps its sites in a list of its own, `house-gardens.js` and `walls.js` need that list: one line each at the merge.
- **Storm:** without `look.storm` the wind comes from rain, so nothing waits for the builder "storm".
- **Chance:** four old tests fail now and then, from before. Such a one is run again alone and reported.
