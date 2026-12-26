# Spec Delta: The Mummy King

Status: built; a bot played its story with real spells to the end (last win in 170 s). Open: hand signs with a real webcam, the speed with the camera on, the owner's own look

Part of module 27 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). A desert in the south-west, a pyramid with rooms, and
the Mummy King. Built on [SPEC-combat.md](SPEC-combat.md), [SPEC-quests.md](SPEC-quests.md) and `region-kit`.

## Objective

A warm, wide, quiet place with an old sorrow. Oshenne is an invented kingdom that dried up; its king Ossaren bound himself with sand so as to wait for water.

**The moment that matters:** the last blow has fallen, the sand stands still in the air, and then the first rain in a
thousand years falls on the desert. Flowers come up where she walks.

## Current Behavior

At (-360, 245): rolling meadow and the southern edge of the western forest; no water, path or village.

## New Behavior

### 1. The desert

- Middle (-360, 245). Bare sand within 60 m; an uneven rim reaches 90 m. Going in, grass turns yellow, then thin, then single
  dry tufts, then sand. Flowers, ferns and bushes stop first, trees get rarer, a few dead ones and palms stand. No line anywhere.
- Dunes up to 2.5 m, never too steep to walk. A path leads here from the forest village.
- **Sand in the painted style:** two clean tones on the dunes, thin wavy ripple lines, streamers of sand that run over the ridges
  with the wind, footprints that fade, a small dust devil now and then. Her magic throws up golden sand. Cool blue at night.
- **Rain and snow** stop at the rim: one sees them fall outside, the ground inside stays dry and nothing turns white. No lightning
  strikes here. The sky keeps its weather and only looks warmer.
- Oasis (-312, 228) with palms and reeds; caravan camp (-332, 208) with four grown travellers, two resting camels and **a big shop**
  under striped cloth, full of jars, carpets and lanterns. There is no money: the shopkeeper gives what the story needs.
- Two great stone faces, half under the sand, at (-408, 222) and (-322, 300). Invented, calm faces.

### 2. The pyramid

- Middle (-365, 265), 56 m wide, 30 m high, six broad steps with bands of terracotta and teal, door to the north. Its emblem, a
  seed in a six-sided ring, and its writing of dots and strokes are invented.
- **Rooms on one floor:** entrance passage, Hall of Light, sand passage, Hall of Statues, the King's Hall (22 x 22 m, 11 m high).
  Passages at least 5 m wide and high, so that the camera behind her has room. No flying inside; a line says why.
- **Walls:** the bearing walls only crack and scorch. Walls with golden cracks, pillars, statues and jars really break, and hide
  things. What lies loose is gone after a few seconds. All mends itself when she leaves.
- **Three traps,** each shown 1.2 s before: a floor that runs like sand, jets of sand from the walls, a swinging stone weight.
  They take no life; they put her back at the door of the room.
- **Two light puzzles:** one sunbeam, mirrors on stands that turn an eighth with `E`, telekinesis or wind. In the second, two beams
  and a wall to be broken. At night moonlight comes down the shaft.

### 3. People, creatures, secrets

- Orin leads the caravan and guides her; Mabel keeps the shop; Fitch, a young scholar, reads the old strokes.
- Three kinds: **sand eel** (a fin in the dune, then a leap), **scarab swarm** (golden beetles that rush; wind blows it apart),
  **wrapped guard** (empty bandages with a long staff; cut or burn the wrapping).
- Secrets: a dry garden with a lost page behind a golden crack in the pyramid; a drawing in the mouth of a great face, freed by wind.

### 4. The story, quest "The king under the sand"

1. Orin asks for help: the sand creeps towards the village, and the oasis sinks.
2. Find three sun lenses: win one from the sand eels (fight), blow one free at a great face (search), lift one out of the oasis.
3. Set them over the pyramid door. 4. Pass both light puzzles; on the walls the king's story is seen in three pictures.
5. The last mirror sends the beam onto the sleeping king: **two golden eyes open, and all statues turn their heads to her.**
6. The fight. 7. The rain. Orin, the camp and Edwin speak of it; the oasis is full again.

## The boss: King Ossaren

4 m tall, straight and royal, golden mask and crown, torn linen that trails, a long staff, golden scarabs circling him. Eerie,
never gory: under the linen is only sand and light. **First form** in the King's Hall. **Second form** at half life: a column of
sand lifts them both out, and the fight goes on in the court before the door (-372, 208, 22 m) in his sand storm.

| Attack (form) | Announced by | Answer |
|---|---|---|
| Swallowing sand (1, 2): rings that sink, she is slowed | Ground darkens and swirls, 1.4 s | Leap out; ice makes it firm |
| Catching bandages (1, 2) | Arm drawn back, a golden line on the floor, 1 s | Step aside; if held 1.5 s, cut or burn |
| Scarab rush (1, 2) | Scarabs gather to a ball, 1.2 s | Wind, fire, or leap |
| Waking statues (1) | Eyes of two statues light, staffs rise, 1.5 s | Get out from under; break them |
| Hidden in the storm (2): he strikes from the dust | His long shadow shows on the sand, 1.6 s | Leap from the shadow; wind clears the storm for 6 s |
| Eclipse (2): the court goes dark | Patches of light stay, 2 s | Stand in light; two mirrors turned on him leave him open 4 s |

As in region-kit, no one spell is enough, and what is hit breaks off: mask, crown, staff, shoulder plates, linen.

| Spell | On him | Spell | On him |
|---|---|---|---|
| Fire | Linen burns; he beats it out, open | Slash | Cuts linen, staff, reaching bandages |
| Lightning | His sand turns to glass, the next hit shatters it | Ice | Freezes him and the sinking sand |
| Telekinesis | Pulls a loose end: he spins and unwinds | Black hole | Drinks his sand; he cannot hide |
| Wind | Blows away storm, sand cloak and scarabs | Purple ball | Goes through him, tears gold, throws him |
| Heal | He remembers water and lets the staff sink | Black Flame | Burns on, no sand puts it out |

## Reward

Not an eleventh spell: **a golden scarab** that flies with her, glows near lost pages and hidden walls, and can be sent home in
the book. And a sand-gold light for her wand.

## Models

No download is needed. The king uses the body and movements of `raja.bin` (read by region-kit's `actor.js`); linen, mask, scarabs, camels, palms,
statues and pyramid are made in code from pieces. A CC0 camel was not found (the one seen is CC BY), so none is suggested.

## Technical Approach

- `src/region-mummy-king.js` (place, level discs, ground colour, quest, words, secrets, people), loaded as region-kit says.
  Its content: `desert-sand.js`, `desert-camp.js`, `pyramid.js`, `pyramid-shapes.js`, `pyramid-traps.js`,
  `light-puzzle.js` (pure). Boss: `mummy-king-boss.js` (rules, pure), `mummy-king-shape.js`. No line in `main.js`.
- **Ground:** `desertAt` changes colour in `land.js`, plants in `meadow.js`, trees in `forest.js`; dunes are added in
  `ground.js` before the flat places. Ripples are a few lines in the land shader of `plants.js`, only inside the circle.
- **Dry place:** one circle as a uniform; `paint.js` takes away wet and snow there, `weather.js` leaves out drops and
  flakes. The world's weather itself is not changed.
- **Pyramid:** instanced pieces like `castle.js`, bearing walls `isFixed`; floor at ground level (the ground cannot be
  dug). Light on walls is painted into the pieces; no new lamps. Inside, the outside is not drawn, and the other way round.
- **Needs from region-kit,** beyond its spec: hooks for dunes, plant share, a pond and a dry circle of a region; an arena
  that changes between two forms (hall with `box`, then the court); no flying inside a building.

## Limits

- At most 40 draw calls of its own (region-kit); streamers 600, footprints 40, scarabs 80, each one call.
- Pyramid at most 700 pieces outside, 900 inside. King at most 60 pieces. At most 120 loose pieces, as region-kit.
- At least 45 FPS at 1080p with the camera in desert and rooms, 35 in fights (aim 42).

## Success Criteria

- [ ] From the forest village to bare sand no hard edge is seen, from the ground and from the broom
- [ ] In rain and snow the desert stays dry, the meadow beside it does not
- [ ] In every room and passage the camera never goes through a wall, and she stays seen
- [ ] Each puzzle is solved by mouse and by hand signs, and cannot be spoiled (a test for the beam)
- [ ] No attack or trap hits without its announcement (a test each); all ten spells have their effect
- [ ] The whole quest and fight work by mouse, and by hand signs with the running keys; reload keeps the step
- [ ] The frame rates and limits above; old tests pass
- [ ] By the owner: the pyramid is exciting, the fight differs from the Raja's, the rain is remembered

## Boundaries

- **Always:** adults, fully dressed; every attack announced; at most 3 flashes a second; simple English on screen.
- **Ask first:** any download; another key; changing the ground outside the desert.
- **Never:** real gods, holy signs or writing; mockery of a real culture; blood or gore; anything copied from a film or game.

## Out of Scope (Deferred)

Trading and money, riding camels, digging under the ground, other regions, sound.

## Open Questions for the Owner

1. **Reward:** the golden scarab instead of a new spell? *Recommended: yes, no key is free.*
2. **Weather after the win:** *Recommended: the first rain once in full, later a soft rain now and then; never snow.*
3. **Second form outside:** *Recommended: yes, in the court; the storm needs room and the camera is safer there.*
