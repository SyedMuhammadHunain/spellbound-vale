# Plan: Storm and Fog (module 16)

Source spec: [SPEC-storm-fog.md](SPEC-storm-fog.md). Nothing is built before the owner says yes.

**Order:** numbers of the weather → storm → lightning → fog in the shaders → fog answers → whole check.
The greatest risk is the speed of the fog, so slice 4 begins with a rough try that is measured
before anything is made beautiful. It needs only slice 1, so it can come before 2 and 3.

In each slice: a failing test first, then the code, the tests that matter, pictures, one commit.

## Slices

- [ ] **1. Five weathers as numbers.** The curve in steps, storms inside long rains, fog, mist after
  rain, the order of `G`, the words, the start page. `look.storm`, `look.wind`, `look.fog`, `look.flood`.
  - Check: 20 mixes by key; no jump; never too dark or too misty; storm never above rain.
  - Files: `storm.js`, `fog.js` (new), `day.js`, `hint.js`, `index.html`, tests; `day.test.js` adapted.
  - First: nothing. **`day.look.storm` is ready for "houses" after this slice.**
- [ ] **2. The storm can be seen.** Dark clouds, dense slanted rain, gusts over grass, crops and trees,
  higher waves, flying leaves, rolling fruit, wider puddles, she holds her hat.
  - Check: a sleeping and a waking tree lean the same; a log still rides on the seen waves; old
    wave tests pass unchanged; at most 200 leaves as now.
  - Files: `weather.js`, `sky.js`, `world.js`, `ground-shader.js`, `plants.js`, `crops.js`, `foliage.js`,
    `debris.js` (only `swayOf`), `waves.js`, `falling-leaves.js`, `girl-clothes.js`, `main.js`, tests. First: 1.
- [ ] **3. Lightning of its own.** Flashes in the clouds; bolts that split trees, mark the ground, run
  over water and frighten birds; the limits for flashes; hurt trees grow back.
  - Check: 10,000 bolts by chance against all rules of place; flashes counted over 10 minutes with the
    spell cast as fast as it goes; a hit village is impossible; she is never pushed.
  - Files: `storm.js`, `storm-strikes.js` (new), `sky.js`, `effects.js`, `world.js`, `main.js`, tests. First: 2.
- [ ] **4. Fog, first rough, then beautiful.** Try the shared list of numbers in all materials, measure at
  lake, fields and forest. Then the three painted layers, the colours of each time, sky and
  mountain clouds, and last the 8 veils.
  - Check: every painted material gets the fog; 60% of the colour is left at 40 m; clear weather costs
    nothing that can be measured; at least 45 FPS in fog.
  - Files: `fog.js`, `fog-shader.js` (new), `sky.js`, `mountain-clouds.js`, `world.js`, tests. First: 1.
- [ ] **5. Fog answers.** Holes by blasts, lightning, the storm spell and fast flight; magic lights it up;
  windows, lanterns and fire glow wider; mist after rain is looked at.
  - Check: holes close in 6 s, at most 6; picture series at 0, 1, 3 and 6 s after a fireball.
  - Files: `fog.js`, `fog-shader.js`, `glow.js`, `main.js`, tests. First: 4 (and 3 for bolts in it).
- [ ] **6. Whole check.** All pictures below, speed, all tests with build, the faults that show up.
  - Files: only repairs. First: all.

The whole suite with the build runs after slice 3 and before the last commit.

## Pictures

Names begin with `storm-`. Each sheet is one place; its rows are morning, day, evening and night, its
columns storm, fog and mist after rain (mist in the morning row only, because it is gone by day).

| Sheet | Place | What must be seen |
|---|---|---|
| Lake | x 186, z 20, towards 208, 64 | High waves with crests; fog lies on the water, the far shore fades |
| Forest | x -240, z 85 | Crowns lean; layers between the trunks |
| Fields | x 262, z 24 | Gusts run through the corn; plants look out of the fog |
| Village | lake village, x 161, z -124 | Windows and lanterns glow; roofs look out |
| From the air | 60 m above x 150, z -30 | Dark storm land; a white sea with islands |

- Each sheet is made through her eyes and from behind her (`V`).
- **Before and after** against port 5173: clear, rain and snow must look the same as before.
- **Single series:** the storm at 0, 15, 30, 45 and 60 s; a bolt near and far, by day and at night; a
  struck tree at 0, 3 and 20 s; the holes in the fog; her pose in the wind.
- After every sheet, `logs:` must be empty.

## Speed

This copy (5203) and the old code (5173) by turns, 1080p with the camera, both views, at least 3
rounds each, only when the card is quiet before and after:

| Weather here | Compared with, on 5173 | Places | Goal |
|---|---|---|---|
| Clear | clear | garden, forest, lake, fields | same, within 2 FPS |
| Fog | clear and rain | the same, and from the air | at least 45 |
| Storm | rain | the same | at least 35, better 45 |
| Storm, 3 burning trees, five explosions | rain, five explosions | forest | at least 35 |

The first storm, bolt and fog must not make a picture longer than 35 ms, or as long as the old code
needs for its first rain.

## Risks

- **Fog costs time in every seen point, most of all in thick grass.** Near points are left out early, and
  holes are only reckoned while there are some. If it is still too slow, in this order: no veils, two
  layers instead of three, no wavy edges on plants. Then I ask.
- **Three.js internals.** The shared list depends on how version 0.188 copies numbers. If the try fails,
  the numbers go through `extend` and `foliage.js`: more places to change, same picture. A test guards it.
- **Trees that lean differently asleep and awake.** Two formulas, changed in one commit, with a test.
- **Waves of 40 cm** could wash over low jetties or the shore. Then the storm gets lower ones.
- **Burnt trees stay awake and cost time.** So at most 8, and they grow back.
- **Shared files** (`main.js`, `day.js`, `world.js`, `debris.js`, `effects.js`): few lines each. "spells"
  also works in `debris.js`; I touch only `swayOf` there and tell the leader.
- **Flashes and health:** the limits are numbers at the top of `storm.js` with their own test, but no
  test can prove that they are right for every person.
