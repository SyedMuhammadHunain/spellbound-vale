# Plan: New Spells (module 17)

Source spec: [SPEC-new-spells.md](SPEC-new-spells.md). The owner said yes on 2026-12-24.

**Order:** signs and row → freeze and vanish → ice → purple ball → black hole → whole check. The
greatest risk is the speed of the black hole. It needs `vanish` from slice 2, so slice 5 begins with
a rough try that is measured before anything is made beautiful.

In each slice: a failing test first, then the code, the tests that matter, pictures, one commit.

## Slices

- [x] **1. Nine spells in hand and row.** Names, hints, cooldowns, both signs with their longer
  hold and quiet time, three icons, glows and wand moves, start page `1`–`9`. Until its slice is
  done, a new spell only lets sparks fly from the tip.
  - Check: signs cast the right spell; pinch → ice sign → palm and fist → ice sign → palm cast
    nothing; old signs keep 0.2 s; nine icons at most 640 px at 1280×720; start page does not scroll.
  - Files: `gestures.js`, `icons.js`, `hint.js`, `style.css`, `tip-glow.js`, `wand.js`, `spells.js`,
    `index.html`, tests; `tip-glow.test.js` and `gestures.test.js` adapted. First: nothing.
- [x] **2. Pieces freeze, shatter and vanish.** Rules only, no spell yet.
  - Check: frozen pieces do not burn or sway, thaw in their old colour, break on the ground and at
    a hit; gone pieces have no body and are never lifted, burnt or loosened; heal brings back
    each; a frozen thing does not fall asleep; an old broken tower behaves as before.
  - Files: `debris.js`, `physics.js`, `fruit.js` (fruit in a frozen tree hangs still), tests. First: nothing.
- [x] **3. Baraf.** Splinter, frost, spikes and crystals, white plants, crack, bursting, thaw.
  - Check: tower frozen and burst by fireball, lightning, slash and a thrown stone; fire goes out;
    6 places at most; frozen wheat does not burn; water only splashes; sails stop and go on
    without a jump.
  - Files: `ice.js` (new), `spells.js`, `strokes.js`, `effects.js`, `paint.js`, `meadow.js`,
    `world.js` (one line), tests. First: 1, 2.
- [x] **4. Jamni gola.** Growing, purple world, flight over the land, tunnel, track, wake, ring.
  - Check: a round hole in a barn; two things in a row; climbs a hill; ends at 90 m; no field
    fire; fixed rocks stay; ball stays bright in the purple world; flies off when she is knocked over.
  - Files: `purple-ball.js` (new), `spells.js`, `strokes.js`, `effects.js`, `meadow.js`, `main.js`
    (purple world, raised arm, birds), tests. First: 1, 2, and the line in `world.js` from 3.
- [x] **5. Black hole.** First the pull alone, measured at the garden house and at the farm
  (1,389 pieces within 15 m); then ball, ring, spiral, darkness, leaves, water, fire, closing.
  - Check: most of a garden house is gone after 5 s; nothing beyond 15 m; 12 pieces a picture and
    150 in the air hold; she and what she holds stay; storm and hole together; swallows a fireball.
  - Files: `black-hole.js` (new), `spells.js`, `physics.js`, `strokes.js`, `effects.js`,
    `falling-leaves.js`, `main.js`, `style.css`, tests. First: 1, 2.
- [x] **6. Whole check.** All pictures below, all three one after the other, speed, the whole suite with
  the build, the faults that show up. Files: only repairs. First: all.

The whole suite with the build runs after slice 3 and before the last commit.

## Pictures

Names begin with `spells-`. For each of the three spells:

| Sheet | Where | What must be seen |
|---|---|---|
| Moments | red tower, x -9, z -20 | A row in time. Ice: hit, frozen, crack, burst, healed. Hole: opens, pulls, swallows, closes, healed. Ball: grows, flies, hole, top falls, healed |
| Places | tower, village house (farm), forest (x -240, z 85), field (x 262, z 24), lake (x 186, z 20) | Day and night side by side |
| Weather | tower and field | Rain and snow; ice can be told from snow; the track is dark in snow |
| Views | tower and forest | Her eyes, from behind (`V`), and from the air at about 30 m |

- One sheet with all nine spells beside each other, by day and by night: no two look alike.
- One sheet of row, hints and start page at 1280×720 and 1920×1080, on bright sky, snow and purple.
- After every sheet, `logs:` must be empty.

## Speed

At 1080p with the camera, both views, at least 3 rounds by turns, only when the card is quiet before
and after:

| Here (5204) | Compared with | Places | Goal |
|---|---|---|---|
| Each new spell, its whole time | Storm spell here, same place | tower, farm, forest, fields | At most 3 FPS slower, never below 35 |
| Hole and ball at once | — | farm | Never below 35 |
| Six frozen places | Nothing cast | fields, forest | At least 45 |
| Nothing cast | 5173, old code | garden, forest, lake, fields | Same, within 2 FPS |

Also: the first cast of each spell takes no picture longer than 35 ms.

Measured (average, lowest second in brackets):

| Place | Storm | Ice | Hole | Ball | Hole and ball |
|---|---|---|---|---|---|
| Farm | 58 (53) | 60 (59) | 60 (59), 57 (54) | 60 (58) | 54 (50), 48 (44) |
| Tower | 59 (55), 52 (46) | 60 (58) | 60 (59), 60 (59), 58 (57) | 60 (57), 55 (50) | |
| Forest | 60 (58) | 57 (48) | 60 (60) | 60 (59) | |
| Fields | 58 (54) | 60 (56) | 55 (49) | 58 (55) | |
| Farm, from behind | 53 (48) | 59 (57) | 50 (44) | 57 (54) | |

Before its limit in the air held at a tower, the hole fell to 24 (lowest second) there. The numbers of
the hole at farm, tower and forest are from after that repair, the others from before. Runs in which
other programs worked at the same time are left out; in them the storm fell as low as 10 too.

Six frozen places: fields 58, forest 56. Nothing cast: as the old code. The goal of 35 ms for the
longest picture is not met: it is 27 to 76 ms, and 39 to 63 ms for the storm.

## Risks

- **The hole in a village is heavy.** Limits as in the spec. If it goes below 35 FPS at the farm:
  fewer pieces torn off in each picture, or fewer things waking at once. The reach of 15 m stays.
  If that is not enough, the owner is asked.
- **The ice sign with a real hand** could only be tried with a drawn hand. If the webcam sees it
  badly, the open palm remains; key and palm work in any case.
- **Shared files.** `world.js` gets one line, `main.js` a few. "Storm" changes `swayOf` in
  `debris.js`, `falling-leaves.js`, `effects.js`, `main.js` and uses the third number of the
  whirlwind; my changes stay beside theirs, and the hole sets the wind only through `setStorm`.
- **New moving houses of "town" and "houses"** stop when frozen only if they ask `isDamaged`, as
  `motion.js` does today. To be looked at after the merge.
- **Tests that fail by chance** (listed in the guide) are run again alone and reported.
