# Spec Delta: Living Houses

Status: implemented, waiting for the owner's eyes

Second half of module 15 (living-town) of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). All houses that
stand today come to life; the new town is built at the same time under its own spec, and its houses
get the same life through the same code. Builds on [SPEC-villages.md](SPEC-villages.md) and
[SPEC-water-fields.md](SPEC-water-fields.md). Everything not named here stays as it is.

## Objective

The owner asked for houses that live: things that move by themselves, doors and shutters that
answer, vines, window flowers and a small garden at each house.

**The moment that matters:** in the evening the player walks into the farm. Washing swings behind a
house, shutters close one after the other, the lanterns at the doors light. She comes to a door; it
opens and warm light falls out of it. She throws a fireball beside the house: shutters bang, the
lantern swings, a shirt tears off the line and flies over the roof.

## Current Behavior

Read in the code and measured on 2026-12-24:

- 28 buildings in the five villages, 4 in the farmstead, 2 houses in the garden. 13 of them are
  homes on land (farmhouses, cabins, stone houses, the 2 garden houses), 4 stand in the lake.
- Doors are two pieces of the wall and do not open. Shutters are fixed. There are no curtains, no
  washing, no lanterns at doors, no vines and no gardens. Only the garden houses have flower boxes.
- What moves today: sails of the windmill, boats, scarecrows, wells, chimney smoke, the flag of
  each garden tower. The flag at the fort hangs still.
- Windows shine from evening to morning.
- A building has 40 to 267 pieces; a test allows 270. A sleeping building is 1 to 3 shapes.
- All 13 homes on land have free, dry, nearly level ground beside or behind them for a garden, most
  of them 7 by 4.5 m, tried out with paths, water, trees and neighbours in mind.

## New Behavior

### 1. By themselves

| What | How it moves |
|---|---|
| Curtains in open windows | Blow in and out softly |
| Washing on lines, flags, bunting | Flutter; strongly in a storm |
| Shutters | Open in the morning and close at night, each house and window at its own moment |
| Lanterns at doors | Sway a little; light at dusk, one after the other, and go out in the morning |
| Smoke | As it is now |

- At night **one or two windows of each home stay open and shine**, so that villages do not go dark.
- Wind has one strength for all of it: calm air, more in rain, most in a storm.

### 2. Answers to her

| What she does | What the house does |
|---|---|
| Comes within about 3 m of a door | It swings open outwards; a warm painted room can be seen. It closes about 2 s after she has left |
| Blast or fireball near it | Shutters bang, lanterns, washing and signs swing hard and calm down slowly |
| Wind spell, or a storm | The same as long as it blows |
| Strong blast, wind spell or heavy storm at a washing line | Pieces of washing tear off, fly up and come down somewhere |

- **She cannot go in.** Behind the door is a painted room that looks deep. It is as solid as the
  wall is now. An open door, a shutter or washing never stops or pushes her, so she cannot get stuck.
- At night light falls out of the open door.

### 3. Green around the houses

- **Vines** climb some walls: ivy, or vines with flowers. Never over a door or a window. The 2 garden houses have
  none, and keep the flower boxes they had.
- **Flower boxes** under some windows, in different colours.
- **A small garden** at each home on land where there is room: a low fence with a gap to go in, one to three
  vegetable beds, flowers, sometimes a washing line, a water barrel or a bench.
- **A few orchard trees** at some gardens, of the fruit trees the game already has, so their fruit
  falls and grows like all other.
- The houses in the lake have no ground: pots, washing and a lantern on their porch instead.
- Rain makes all of it dark, snow makes it white, like everything else.

### 4. Variety

- From the seed of its place each house gets its own choice: colour of door and curtains, vine or
  none, flowers, lantern left or right, washing, bunting, a sign, what grows in the garden.
- Walls, roofs, sizes and places stay, so that every old house is known at once.
- The same world on every start.

### 5. Which building gets what

| Building | Gets |
|---|---|
| Homes on land | Everything above |
| Houses in the lake | Doors, shutters, curtains, lantern, porch things |
| Sheds, smokehouse, barns, chapel, windmill, greenhouse | A door that opens; lantern or vine where it fits |
| Market stalls | Cloth that flutters, bunting |
| Fort | Its flag flutters, ivy on the old walls. No doors: it stays a ruin |
| Houses of the new town | Everything that belongs to `walls()`, `logWalls()` and gardens, by themselves |

### 6. Breaking, burning, healing

- All new parts can be cut, blown away and burnt (wood, cloth and plants), and heal.
- What hangs on a piece of wall falls when that piece goes. Nothing stays in the air.
- Fire can jump between a house and its garden. Healing the house heals its garden too.
- A house may break or burn with its door open. After healing the door is shut, then opens if she stands there.
- Washing that the weather tore off hangs on its line again the next morning, also without heal.

### 7. Asleep and awake

- A sleeping house shows the same door, shutters, curtains and light as an awake one. Nothing jumps
  when it wakes up or falls asleep.
- Doors, shutters and lanterns are seen at every distance; curtains, washing and garden things up to
  about 190 m, as other small things today.

## Technical Approach

- `building-parts.js`: `walls()` and `logWalls()` make the parts that move, from the same options as
  today (`doors`, `windows`, `shutters`). Callers change nothing. A new option can turn it off.
- A piece can have `lives`: which part it is and where its hinge is. While whole it has no body in
  the physics; when loose it is a piece like any other. The room behind a door does have a body.
- `src/house-life.js` (new): the rules, without drawing. One small state for each site (door from 0
  to 1, shutters, lantern, swing and its speed), whether it sleeps or not. One function says where a
  part is now; the awake piece and the sleeping picture both ask it. That is why nothing jumps.
- The parts that live of **all** sleeping houses are drawn by the renderer that also draws the pieces of awake
  houses, together in one call for each shape. No drawing of their own was needed. Only parts of near houses
  are moved in each picture.
- `src/house-gardens.js` (new): looks for free ground beside a house and puts a garden there as a site
  of its own, so it sleeps by itself and the house does not get heavier.
- The painted room is one flat piece with a small shader that makes it look deep. No picture file.
- Time comes from the height of the sun in `day.look`, so clouds do not close shutters. Wind comes from
  `day.look.storm` if it is there, else from rain, and from the wind spell in `world.wind`.
- Small changes in `debris.js`, `physics.js`, `shapes.js`, `foliage.js`, `village-view.js`, `walls.js`,
  `forest.js`, `spells.js`, `world.js`, `main.js`.
- **Riskiest first:** a door that looks the same asleep and awake, through the shared drawing.

## What must not change

- Places, sizes, roofs and walls of all buildings; all paths and tracks; all spells, keys and signs.
- The west bank (x 140–180, z 0 to -70) stays free. No new houses.
- Windows shine as now, and go dark when broken or burnt.

## Testing Strategy

- **Unit:** a door opens near her and shuts behind her; an open door never stops her, and she cannot
  walk into a house; shutters and lanterns follow the time, also under clouds; each part is at the same place asleep
  and awake, at any moment; a blast swings parts and they come to rest; torn washing flies and is
  back the next morning; nothing hangs in the air when its wall is gone; everything breaks, burns and
  heals, also with an open door; gardens stand on no path, in no water, wall, field or tree, and before no
  door; no two homes get the same choice; the same world twice.
- **One old test is adapted:** "every building wakes up and heals exactly as it was drawn" allows at
  most 270 pieces. A farmhouse has up to 261 now and needs about 40 to 60 more, so the limit becomes 330.
- **Two more were adapted while building,** in `surface.test.js`: they compare a sleeping building with its awake
  pieces one by one. Living parts are now drawn as pieces in both, so the tests leave them out and check
  instead that they are the same asleep and awake.
- **In a real browser:** each village, the farmstead and the garden by day, dusk, night, rain and
  snow; a house broken, burnt and healed with an open door; washing in a storm; no errors.
- **Speed:** against port 5173 by turns, 1080p, in each village, and with five explosions there.

## Success Criteria

- [x] In every village something moves by itself at every time of day
- [x] Doors open and close for her at every building that has one, and she never gets stuck
- [x] Shutters and lanterns follow the time of day, and villages still shine at night
- [x] Blasts and storm shake things, and washing can fly away
- [x] At least 11 of the 13 homes on land have a garden, and no two homes look the same
- [x] Everything new breaks, burns and heals with its house
- [x] No jump when a house wakes up or falls asleep
- [x] At most 10 more drawing calls for all sleeping houses together, shadows not counted
- [x] At least 45 FPS in every village, 35 for a short time in five explosions
- [x] All old tests pass, three of them adapted as named above
- [ ] By the owner: the houses feel lived in

## Boundaries

As in SPEC.md, and:

- **Always:** test and picture before each commit; the same code for old houses and the town.
- **Ask first:** changing a wall, roof or place of an old building; any new key; any download.
- **Never:** full rooms inside; places, pictures or files from an anime or another game.

## Decided without asking

Please say so if one of these is wrong:

1. **Doors open outwards,** since behind them is only a painted room.
2. **Gardens lie beside a house if there is room there, else behind it,** never in front, where the paths are.
3. **Lanterns shine themselves but do not light the ground,** as the lanterns of the villages today.
   Many real lights would be too slow.
4. **Vegetables in gardens are pieces, not field plants:** they break, burn and heal, but nobody eats them.
5. **The two towers of the garden stay as they are.**

## Out of Scope (Deferred)

- The new town itself, its water wheel, clock and lanes: the spec of the builder "town"
- The storm itself: storm-fog. People, animals, sound, rooms inside: not in V2
