# Spec Delta: Water and Fields

Status: implemented

Module 14 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). The river goes on as a canal to the
northern lake; all water moves and answers; wide fields of vegetables with a farmstead and
wells beside the canal. Builds on [SPEC-mountains.md](SPEC-mountains.md), whose river ends
in a lake for now. Everything not named here stays as it is.

## Objective

The owner asked for water that flows like real water and is coloured like anime, with waves
and leaves on it; for a canal with farms, wells and big fields around it; and for many kinds
of vegetables.

**The moment that matters:** the player stands on a small bridge. Below, the canal carries
petals and leaves along. On one side rows of vegetables sway in the wind as far as the
farmstead. They throw a wind spell: the crops bend in a wave, ripe vegetables fly up, some
splash into the canal, and the stream takes them to the lake.

## Current Behavior

Read in the code and measured on 2026-12-24:

- The river runs from the waterfall to the lake at x 205, z 60 and ends there. No canal.
- Lakes are flat discs that rise and sink by 4 cm as a whole. There are no waves; waves,
  light lines and ripples are only painted on. A blast makes rings that move nothing.
- The river carries fruit, leaves and wood along, but does not push her.
- No water lilies. Nothing shows behind her when she wades, or on the water below the broom.
- One field: 8 by 5 m of wheat in the farm. No vegetables. Four wells, all of one
  kind.
- The land between the two lakes is an empty, gently rolling meadow. The lake in the south
  stands 3.5 m higher than the one in the north, so water can really flow there.

## New Behavior

### 1. The canal

- From the lake at x 205, z 60 to the northern lake at x 95, z -130, **about 170 m**, with
  soft bends, 5 to 6 m wide and about 0.9 m deep. It goes down 3.5 m.
- **It looks built:** low edges of old stone with moss and gaps where grass hangs over,
  steps down to the water in two places, reeds in the quiet corners.
- Two low steps with white water, else it glides calmly.
- **Two bridges,** where the paths to the fort and to the lake village cross it: one of stone
  with an arch, one of wood. She walks over them, wades or flies under them. They can be cut,
  broken, burnt (wood) and healed like buildings. The stone edges break too; the water stays.
- Two small boats lie at the edge and rock.

### 2. All water comes alive

Holds for canal, river, stream, pool, lakes and ponds:

- **Real waves on the lakes:** the surface itself goes up and down, in several directions,
  higher in the middle than at the shore. Small ones in calm air, up to about 25 cm in
  strong wind and rain. Ponds only ripple.
- What floats, boats too, rides on the waves that are seen, not on others.
- Waves run up the shore as a thin white line and leave the sand dark for a moment.
- **Colour in few clear steps,** turquoise to deep blue, with the sky and its light in it,
  glitter towards sun and moon, stones and sand seen through shallow water.
- **Things on it:** leaves, petals, fruit and wood float along, turn slowly, gather in quiet
  corners and drift on. Water lilies with flowers lie on lakes and in the calm canal; they
  close at night.

**It answers her:**

| What she does | What the water does |
|---|---|
| Wades | Waves spread behind her in a V, drops at her knees, lilies are pushed aside |
| Stands in the stream | It pushes her softly, at most 0.7 m/s; she can always walk against it. Knocked over, she is carried along until she gets up |
| Flies low, on the broom too | A furrow of spray opens below her |
| Blast or fireball | A tall splash and one round wave that runs outward, lifts boats and leaves, and gets weaker |
| Wind spell | It draws water up as spray, and waves run away from it |
| Lightning | Short bright branches run over the surface |
| Slash | A line of spray along the cut that closes again |

### 3. The fields

- **East of the canal: 10 to 12 fields,** 15 to 20 m wide and 20 to 30 m long, about
  6,000 m² together, against 45 m² today. They follow the gentle land. Between them run
  grass strips with flowers, narrow earth tracks, fences and a few fruit trees.
- **At least 10 kinds of plants,** one or two in each field, in neat rows on dark earth, in
  two or three stages of growth: for example cabbage, lettuce, carrots, tomatoes, pumpkins,
  corn, wheat, sunflowers, onions, aubergines. The final list follows from the pack; what is
  missing and wished for is made in code.
- No two plants beside each other have the same size, turn and shade.
- **By themselves:** wind runs over them in waves, corn and wheat most of all; butterflies
  by day; parrots visit and fly up; two scarecrows with cloths that flutter.
- **As an answer:**
  - They bend away as she walks through, and rise again.
  - Wind and blasts pull ripe vegetables out. These fly, roll, burst when they hit hard,
    and float in water.
  - Slash mows a clean line. Fire runs through dry wheat and corn, but only blackens wet
    green leaves; it stops at tracks and water, and rain puts it out.
  - Healing lets them grow again from small to full.
- In rain the earth gets dark and water stands in the furrows; in snow the rows turn white.
  Both slowly, like all land.

### 4. Farmstead and wells

- **Among the fields: a farmstead** with a farmhouse, a barn, a tool shed, a small greenhouse
  of wood and glass, hay, carts, crates and baskets full of vegetables. A path joins it to
  the path to the fort. The old farm stays as it is.
- **Three new wells of two new kinds:** a round one with a stone rim and a tiled roof, and
  one with a long wooden arm. One at the farmstead, two in the fields.
- **They live:** the bucket sways, water glints at the bottom. When she comes near, the
  bucket goes down and comes up full. A blast lets water shoot out.
- All of it breaks, burns and heals like everything else.

## Models and downloads

| What | From | License | Size | Decision |
|---|---|---|---|---|
| Crops Pack | [Quaternius, OpenGameArt](https://opengameart.org/content/lowpoly-crops-pack) | CC0 | 13.4 MB | Agreed by the owner on 2026-12-23 |
| Water, canal, bridges, farmstead, wells, lilies | made in code | — | — | Water because a model cannot flow, the rest because only pieces can break |

- On 2026-12-23 the page named CC0, more than 100 models and 5 stages for each crop. On
  2026-12-24 it could not be read again. **License and size are checked once more before the
  download; if they differ, the owner is asked.**
- The page does not list all kinds; lettuce and pumpkin are named. The first task opens the
  pack, lists it, and shows a picture of the plants in the light of the game. What does not
  fit the painted style gets new colours, or is made in code.
- Only what is used goes into the game: **at most 1 MB more to load.**

## Technical Approach

- `river.js`: the canal is a third course beside stream and river, so digging, floating,
  flowing, splashing and putting out fire work without new code. It starts at the height of
  one lake and ends at the height of the other.
- `src/waves.js` (new): one formula for the height of the water at a place and time, plus a
  few running round waves. Physics and picture both use it, so that they agree.
- `water.js`, `river-view.js`: a finer surface near her, a coarse one far away; wakes and
  furrows as a few moving marks in the same picture.
- `src/fields.js` (new): where the fields are and what grows in them, as plain data.
  `src/crops.js` (new): draws them the way the meadow is drawn, full near her and simple far
  away. Single plants are not bodies; only a vegetable that was pulled out becomes one, with
  a fixed highest number, as fruit has.
- `src/canal.js` (new): edges, steps and bridges, asleep like buildings until needed.
- Farmstead and wells go into `villages.js`, `buildings.js` and `things.js`.
- **Riskiest first:** waves that physics and picture share, then the number of plants.
- No new library. While it runs, nothing is fetched from another site.

## What must not change

- Where lakes, villages, garden, paths, river and waterfalls are, and how high the lakes are.
  Trees and stones on the way of the canal and in the fields may be gone or stand elsewhere.
- She can still wade through all water; nobody drowns.
- All spells, keys and gestures, both views, all 12 mixes of time and weather.
- The same world on every start.

## Testing Strategy

- **Unit:** the canal only goes down, joins both lakes without a step and touches no village;
  an apple put in at its start reaches the northern lake; the height that physics uses is
  the one that is drawn; round waves get weaker and end; the stream pushes her never faster
  than she walks; both bridges carry her, break and heal; no plant stands in water, on a
  path or in a wall; fire does not cross tracks or water; healing brings all plants back;
  the number of loose vegetables has an end; the same world twice.
- **In a real browser:** pictures before and after of canal, bridges, fields, farmstead, each
  lake; from the ground and from the air; noon, evening, night, rain, snow; each spell on
  water and in a field; no errors; only `localhost` is asked for anything.
- **Speed:** old and new by turns, 1080p with the camera, both views: on the bridge, in the
  middle of the fields, at the lake, garden, forest; a field on fire; five explosions in it.

## Success Criteria

- [x] The canal flows from lake to lake, and an apple floats all the way
- [x] Lakes have real waves, and boats and leaves ride on them
- [x] The water answers all seven things in the table
- [x] The stream pushes her, and she can walk against it
- [x] Two bridges to walk on, which break and heal
- [x] At least 10 fields with at least 10 kinds of plants in at least two stages of growth
- [x] Plants bend, are mown, burn, fly up, and grow again
- [x] Farmstead and three wells that answer when she comes near
- [x] All 12 mixes of time and weather look right; all 596 old tests pass
- [x] At least 45 FPS in normal play, and 35 for a short time in five explosions or with a
      field on fire, at 1080p with the camera
- [x] At most 1 MB more to load
- [ ] By the owner: the water is alive and beautiful, and the fields feel big

## Boundaries

As in SPEC.md, and:

- **Always:** test and picture before each commit; every new thing answers the player.
- **Ask first:** any other download or license; moving a lake, village or path; going below
  the speed above; any new key.
- **Never:** places, pictures or files from an anime or another game; the manner only.

## Decided without asking

Please say so if one of these is wrong:

1. **The canal ends in the northern lake,** at the lake village. It is the only one low
   enough and near enough.
2. **The fields lie east of the canal. The west bank stays free,** about 50 by 60 m, for the
   town of module 15.
3. **Trees and houses are not mirrored exactly in the water,** only the sky and its light. A
   true mirror draws the world twice, which this computer would feel.
4. **Vegetables are for looking at and for magic.** No planting, picking up or eating.
5. Bridges come now, because two paths would end in the water otherwise. The town gets its own.

## Out of Scope (Deferred)

- The town, water wheel, vegetable beds at houses, orchards: living-town
- Waves of a real storm, fog over the water: storm-fog. Frozen water: not in V2
- Swimming, diving, steering boats, fish, ducks and farm animals: not asked for
- Watering, seasons, plants that grow by themselves over days; sound
