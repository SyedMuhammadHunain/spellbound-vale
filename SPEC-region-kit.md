# Spec Delta: Region Kit, what all regions and bosses share

Status: built; all seven regions stand on it. Open: the Black Flame sign with a real hand, the speed with the camera on

The base under modules 26 and 27 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md): `dragons`, `goddess`, `goblin-king`,
`beast-people`, `stone-giant`, `mummy-king` and `demon-rani` stand on it. It has no place and no boss of its own.

## Objective

A new region is a few small files of its own, and the game stays as fast as it is today.

**The moment that matters:** she flies towards a new land, it is simply there, and nothing ever stops or stutters.

## Current Behavior

- The land, its level places and all trees and buildings are made at the start (`ground.js`, `world.js`). Sleepers draw
  them cheaply and wake them near her. Nothing can be added or taken away later.
- The dark forest has its own files and is also wired by hand into `main.js`, `quest-game.js` and `quests.js`.
- Only the Raja is a boss. His shared and his own things are mixed in `raja.js` and `raja-boss.js`.
- A quest opens after a *number* of done quests. The save keeps the boss record `raja` and drops unknown fields.

## New Behavior

### 1. A region

- **One small file, `src/region-<id>.js`,** read at the start: place and radius, level discs, a ground colour, places
  kept free of trees, air and light, its quest, words, secrets, people, a few far shapes, and `content()`.
- **Its content** (`import()`) is loaded when she comes within 150 m of its edge, in small steps over several pictures,
  and put away beyond 220 m. Never during a fight in it. `always` keeps something loaded (the good dragons).
  A region that one is carried to (the island) is loaded by name before she is moved.
- Content is `build(kit)`: sites, creature groups, guide, boss, `update`, `dispose`. The kit hands it scene, world,
  effects, combat, player, people, quests and `say`. **No region touches `main.js`.**
- Sites sleep and wake as today. Creature groups work as in `dark-groups.js`, for any kind a region brings.
- While a region is away it mends itself. Secrets, quest steps (`have` keeps what must be remembered) and beaten bosses
  stay. The dark forest, the castle and the villages are not moved over. A region has no music or sound.

### 2. A boss

One file of rules and data, `<id>-boss.js`, and one shape. The kit does the rest, taken over from the Raja:

```js
BOSS = {
  id, name, life,
  forms: [{ from: 1, order: ['slam', 'breath'], rests: 1.5 }, { from: 0.5, order: [...] }], // 2 or more
  attacks: { slam: { announces: 1.3, lasts: 0.5, life: 20, begin(b, her), during(b, dt, her), warn(b, marks) } },
  answers: { /* all ten spells: { does, life, each, stuns, freezes, calms, slows, drags, burns, tears } */ },
  move(b, dt, her),          // walk, float, fly, or stand
  shape(scene, files),       // { pieces, update(dt, b), breakOff(group, velocity), jointAt(name, out), dispose() }
  arena: { middle, radius, stones, endsAt, endsAbove, endsBelow, floorAt, box, ceiling, pull, standAt },
  entrance: { long, again, lines, at(age) }, ending: { kind: 'bursts' | 'kneels' | 'sinks', words },
  reward: { id, name, about },
}
```

- **The kit does:** entrance that any key skips and that is short after a lost fight; golden bar with a mark for each
  form; a form cannot be skipped; every attack announced (40 % longer with the camera); learning (a spell that has taken
  30 % of his life takes only 15 % of its strength); thrown things; parts that break off and weaken him; the last blow
  (time stops, golden line, a second of silence, the end); gentler by 15 % after three losses; losses and victory saved;
  "Fight him again" in the book; reward.
- **A test refuses** a boss that lacks one of the ten spells, has an attack without warning, or fewer than 2 forms.
- **In the air:** places are in three dimensions, `floorAt` may be a platform, `ceiling` raises how high she may fly
  during the fight, `endsBelow` ends it when she drops out, and after a fall she starts at `standAt`, on the ground or flying.
- **Giants over 30 m:** `reach` says how far from his middle a spell still finds him (today fixed at 12 m); weak spots
  count more; `pull` moves the camera back.
- **Special fights:** a boss may be up to 3 fights in a row, each saved by itself; a helper may come once at a given
  share of his life; decks on a moving body carry her (the stone giant).
- **Armies:** up to 60 soldiers drawn at once (instanced); at most 8 of them are real creatures that fight, the next ones
  step forward. Spells that hit a wide ring fell the drawn ones too.
- **No walls:** `box` is left out; walking out past `endsAt` ends the fight. `floorAt` also holds for drops and creatures.
- **Rewards** are never an eleventh spell (no key is free): a gift with its own page in the book.

### 3. Ready animated models

- One format, the one of `raja.bin`: list of contents (bones, parents, joints, clips), then points, weights, colour
  regions and turns. `src/actor.js` loads any file of it and gives a shape: clips with soft changes, colours per region,
  pieces worn on bones that really break off. Bones may be those of a person, a beast or a dragon.
- `tools/make-actor.js` turns a glb that is on this computer into such a file. `raja.bin` and `people.bin` stay.
- So a new creature or boss is a file, a list of colours and clips, and its rules.

### 4. Quests 7 to 13 and saved progress

- A region's quest is data in its own file, with the step kinds of today and `{ beat: '<boss id>' }`.
- Story order: dragons, goddess, goblin-king, beast-people, stone-giant, mummy-king, demon-rani. A quest opens when the
  nearest **built** one before it is done; the first after quest 6. So each module works alone.
- The save keeps its name and all old fields, and gets `bosses: { id: { lost, beaten } }`. `raja` stays where it is.
  A save of today loads with everything it had; quest 7 is then open.
- For testing only (development build) a quest can be opened by name.

### 5. Left open from before

- **Fire in the densest trees (34 FPS, worst second 22)** and **the Raja's fight (single seconds 27):** first measure
  what costs. Then one limit for all: at most 120 loose pieces of trees and buildings; the oldest that lie still crumble
  into dust, and heal brings them back (as in the Raja's hall today). Shapes and effects of a fight are prepared before it.
- **Black Flame sign:** one more try, "three fingers up" read from the joints of the hand, only when `0` is owned. It is
  kept only if no old sign is read worse; else `0` and the open palm stay.

### 6. What the other modules asked for, so that all seven fit on it

- **Loose pieces:** 120 is the limit everywhere. A region may raise it for itself, to 160 at most, once its own fight has shown
  35 FPS with that number. This rule stands above the numbers in the other specs.
- **Ground:** a region file may also give dunes, how much grows, a pond and a circle that stays dry (Mummy King), a wider mountain top
  (dragons), and a floor in the air (goddess, Demon Rani).
- **Fights:** an arena may change between two forms (hall, then court); a fight may be marked as one in the sky, where a hit shakes her
  but does not knock her off the broom; she can be forbidden to fly inside a building.
- **A region hears** where her magic strikes, so that its animals and people can answer.
- **Endings:** bursts, kneels, sinks, falls over, or one that a region brings itself. A boss may live on in the world afterwards.
- **Saved for each boss:** `lost`, `beaten` and the `form` that was reached. The last quest opens only when all six before it are beaten.
- **Only for the Demon Rani:** a body of 30,000 triangles and 500 KB, because the land is put away on her island.

## Technical Approach
- New: `region-list.js`, `region-loader.js`, `groups.js`, `boss.js` (pure rules), `boss-world.js` (in the world),
  `actor.js`, `army.js`, `loose-limit.js`, `tools/make-actor.js`.
- Changed a little: `ground.js`, `forest.js`, `world.js`, `sleepers.js`, views (add and take away), `combat.js`,
  `creatures.js`, `foes.js`, `quests.js`, `save.js`, `quest-game.js`, `quest-pages.js`, `boss-bar.js`, `main.js`.
- `raja.js`, `raja-boss.js`, `raja-scenes.js`, `raja-shape.js` are **not** changed. So some rules exist twice; moving the
  Raja onto `boss.js` is for later.
- **Limits** (checked by a test region): own draw calls of a loaded region at most 40 more than without it; at most 200
  sites; at most 2 regions loaded besides the dark forest; 8 creatures, 1 boss, 60 soldiers; 120 loose pieces; a model
  at most 6,000 triangles (a boss 12,000), 40 bones, 300 KB. No picture longer than 33 ms because of loading.
- **Models:** none to download for the kit.

## Success Criteria
- [ ] A test region appears on the way to it and is gone after; after 5 times the counts of structures, scene objects
      and geometries are as before the first
- [ ] At the fastest flight it is complete before she reaches its edge, with no picture over 33 ms
- [ ] A test boss with three forms can be fought on the ground, in the air, as a 35 m giant and with an army; each of
      the things in "The kit does" has a test
- [ ] All tests of the Raja pass unchanged
- [ ] A save of today loads with every quest, secret, colour and the Black Flame
- [ ] A model made by the tool is shown, moves and loses a piece; `raja.bin` is read by the same reader
- [ ] 45 FPS at 1080p with the camera, 35 in fights, also with 2 regions loaded
- [ ] Fire without a pause in the densest trees and the whole Raja fight: no second under 30
- [ ] By the owner: the land is simply there, and the Black Flame sign works with a real hand

## Boundaries
- **Always:** every attack announced; at most 3 flashes a second; "Less movement" respected; new things in new files.
- **Ask first:** any download or new dependency; changing a Raja file; a new key; land bigger than 1 km.
- **Never:** blood or cruelty; anything copied from an anime or another game; losing saved progress.

## Out of Scope (Deferred)
- The content of any region or boss; sound; moving the dark forest, the villages or the Raja onto the kit

## Open Questions for the owner
1. May loose pieces that lie still crumble after a while when there are very many? *Recommended: yes; heal brings them back.*
2. May a region be whole again when she comes back from far away? *Recommended: yes; else the game gets slower and slower.*
3. If "three fingers up" disturbs an old sign, keep `0` and the open palm for good? *Recommended: yes.*
