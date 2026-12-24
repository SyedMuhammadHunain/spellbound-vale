# Plan: Town

Source spec: `SPEC-living-town.md`. Status: approved.

**Order:** land and places first, because everything stands on them. Then the riskiest building, the
clock tower. Then the other houses, the things between them, the answers, and speed at the end.
In each slice: failing test, code, tests that matter, picture, commit. No push.

- [ ] **1. Land, places and lanes.** `TOWN_GROUND`, the list of 16 places with simple blocks of the
  right size, the course of the lanes, stone slabs. Trees, stones and grass make room.
  Check: tests for water, old paths, bank, level ground, room between houses, a lane to each door; a
  picture from the air. Files: `town.js`, `town-buildings.js`, `town-things.js` (new), `ground.js`,
  `paths.js`, `walls.js`, `forest.js`, `land-blocks.js`, `buildings.js`, `things.js`, `world.js`,
  `tests/town.test.js`. First: nothing
- [ ] **2. Clock tower.** Tower, four faces, bell; hands show the time and race when it changes; a
  blast swings the bell and spins the hands. Check: angles at 6, 12, 18, 24; it comes to rest; without
  its foot it falls; it heals and goes on; pictures from the fort path, the fields and the lake.
  Files: `town-buildings.js`, `clock.js` (new), `motion.js`, `day.js`, `world.js`, `main.js`,
  `tests/clock.test.js`. First: 1
- [ ] **3. Houses of two floors.** Overhanging floor (2), corner tower (2), narrow gable (3), inn.
  Check: none alike, nothing hangs in the air, reach at most 8; one is cut, burnt and healed; pictures
  before, during and after. Files: `town-buildings.js`, `town.js`, tests. First: 1
- [ ] **4. Working houses.** Market hall, bakery, smith with glowing forge and sparks, potter, candle
  maker, weaver. Check: as in 3; she can walk into smith and hall; the forge is dark when broken.
  Files: `town-buildings.js`, `town.js`, `main.js`, tests. First: 3
- [ ] **5. Mill and water wheel.** Mill in the bank, wheel in the quick water with spray. Check: only
  the wheel touches the water; it follows the stream, gets faster by magic and nearness, slows down,
  breaks and heals. Files: `town-buildings.js`, `town-things.js`, `clock.js`, `motion.js`,
  `main.js`, tests. First: 2
- [ ] **6. Market and streets.** Fountain with its answers, stalls, swinging signs, lamp posts, steps,
  low walls, benches, barrels, beds, orchard. Check: nothing stands in anything else or blocks a lane;
  each answer in the table of the spec. Files: `town.js`, `town-things.js`, `clock.js`, `motion.js`,
  `forest.js`, `main.js`, tests. First: 1, 2
- [ ] **7. Pictures, speed, whole suite.** From ground and air: morning, day, evening, night, each in
  clear weather, rain and snow (12 mixes). A two-floor house and the clock tower: whole, breaking, in
  pieces, healed. Speed by turns against port 5173 on the market, at the stone bridge, above the
  roofs, and for five blasts in the market. `all.sh` runs after slice 4 and here. First: all

## Risks

- **Speed:** 16 bigger houses are about 3,500 to 4,500 pieces; the whole world has 8,400 in buildings
  and things now. Asleep, each is one shape for each material. If it is too slow: fewer pieces in
  walls that are not seen, lanes in fewer sites, small things hidden sooner. Many houses awake at once
  after a big blast is the worst case, so it is measured, not guessed.
- **Clock tower:** about 300 high pieces that must fall well and heal. The lookout (269 pieces, 20 m)
  shows that it works. So it comes second.
- **Room:** a trial with real numbers showed that 16 buildings fit, but tightly: old path moved by 0.11 m,
  canal bank by 0.01 m, 0.9 m at the narrowest gap. Slice 1 moves houses until each gap is at least
  1.4 m, or leaves one narrow house out.
- **Mill in the bank:** the land drops by almost 1 m under it. It gets a stone base down to the ground;
  the stone edge of the canal stays.
- **Merging:** "houses" changes `walls` and probably `motion.js`; "storm" uses the wind. Changes there
  stay small. After merging, the town needs one more look at doors and shutters.
