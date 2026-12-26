# Spec Delta: Stone Giant, the Sleeping Hill

Status: built; a bot played its story with real spells to the end. Open: hand signs with a real webcam, the speed with the camera on, the owner's own look

Part of module 27 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md), after the beast people and before the Mummy King.
Uses `region-kit`, [SPEC-combat.md](SPEC-combat.md) and [SPEC-quests.md](SPEC-quests.md).

## Objective

The biggest thing she ever fights: a giant 48 m high whom she runs and flies around, climbs, and takes apart stone by
stone. He is nothing like the 4 m moss giant.

**The moment that matters:** she stands at the hut on top of a quiet hill. The hill breathes. Then it stands up, with its
trees and its hut, and she goes up with it, 40 m into the sky.

## Story

- He is **Orrud**, an old warden who lay down to sleep so long ago that grass grew on him. A splinter of red light from the
  one behind the mountains has sunk into his chest. It hurts him; he wakes wild, and would walk over the land.
- He is not evil. She breaks the red splinter out of him. Then he lies down again, as a lower hill with a spring and
  flowers. His great face looks out of it, calm, and says one line when she presses `E`. Nobody is harmed.
- **Marn**, a shepherd woman who lives in the hut, is the guide. She runs to safety before he rises.

**Quest "The hill that breathes"**
1. Talk to Marn: her cups shake at night.
2. Search the stone field for 3 glowing red chips; stone crawlers or thorn wolves guard each.
3. Read the three great stone faces (stand before each): they tell that the hill is a sleeper.
4. Climb to the hut with the chips. Orrud rises. Fight.
5. Come back to his face; then Marn gives the reward.

## The place

- Middle (-30, 395), arena radius 45 for his feet, the fight ends beyond 75 m or above 100 m.
- **Asleep:** a hill about 17 m high and 34 m wide with turf, 6 small trees, the hut and a goat path one can walk up. It is
  his curled body: all of it is his own stones. The land under it stays flat. Three great stone faces are around it; one,
  half sunk in the hill, is his own.
- **After:** a hill about 7 m high, his face, a spring, flowers; the hut stands beside it, mended.
- No forest tree or pack stone stands within 25 m of the middle.

## People and creatures

- Marn (from the people already there, an adult, fully dressed) and two kinds of creatures:
  the **stone crawler** (new, small: a flat boulder on six short legs, rolls at her after 0.9 s of rattling; leap aside)
  and the **thorn wolf** as it is.
- Two secrets: a lost page under the floor of the hut; another in the mouth of a stone face that opens when healed.

## The boss

**His body:** 16 parts (hips, chest, back, head, and two each of upper arm, forearm, hand, thigh, shin, foot), about 420
stones. **9 plates** (chest, back, 2 shoulders, 2 forearms, 2 knees, brow) crack in three stages and break off.

- **A knee plate breaks:** he drops to one knee for 8 s and rests a hand on the ground. His arm is then a ramp (under
  38 degrees) from the grass to his shoulder.
- **An arm comes off** at the elbow: forearm plate broken first, then cuts into the joint. It lies there as cover. With
  one arm he sweeps only on that side; with none he cannot sweep, clap or throw, and stamps and shines more.
- **Form 1, the Waking Hill:** slow, armoured. **Form 2, the Open Heart (half life):** the chest plates and the back
  burst, the red splinter shows, he is quicker. The last blow breaks the splinter.

| Attack | Forms | Announced by | Answer |
|---|---|---|---|
| Great foot | 1, 2 | Foot held up, its shadow grows, 2 s | Run out of the shadow; leap the ring |
| Hand sweep | 1, 2 | Arm drawn far back, hand glows, 2 s | Fly or climb above it, stand behind a fallen stone |
| Boulder | 1, 2 | Tears it from his back, holds it high, 2.2 s | Step off the circle; Slash it, or catch it and throw it back |
| Shake off (only if she is on him) | 1, 2 | The stones under her tremble and glow, 1.6 s | Take off, or `Q` to a part that does not glow |
| Clap | 2 | Both arms spread wide, 2 s | Be below or above the hands; leap back |
| Heart light | 2 | The splinter beats three times, 2.2 s | Get behind a fallen arm or his leg, or behind him |

With the webcam all announcements are 40 % longer. After three falls he hits a little less hard. Only these attacks take
life; loose stones and falling off him do not.

## What her ten spells do to him

Fireball burns moss and trees and cracks a plate a little. Lightning splits a cracked plate. Telekinesis pulls a stone
out of him, or catches his boulder. Storm blows off moss and loose stones, shows the cracks and slows him. Heal makes him
stop for 4 s and look at her, and the splinter grows dim. Slash cuts plates, and the elbow after the forearm plate
(3 cuts). Ice freezes a joint for 5 s, and the next hit there counts double. The black hole sucks stones out of a part;
he is too heavy to be moved. The purple ball bores a hole through him. Black Flame clings, worst on the open splinter.
As with the Raja, a spell that has taken 30 % of his life takes little more, so none is enough alone.

## Walking on him and feeling his weight

- Each part has flat **decks** where she can stand. Standing on one, she is carried with it: it moves, she moves, and her
  own steps are added. A deck steeper than 40 degrees lets her slide down. Flying or `F` leaves it at any time.
- The view moves with her but never rolls or tips. Behind her, the camera goes back to 8 m in the fight (10 m on him)
  and never inside him. In her eyes nothing but the place changes.
- When he rises, the view shows him whole from 60 m away for 5 s (any key ends it; with calm effects 2 s).
- **A step:** one in 2.5 s. The picture dips once (not when calm), a ring of dust and hopping pebbles runs out, trees
  shiver, the witch stumbles. A falling arm or plate does the same, larger, and time slows for a blink the first time.

## Reward and models

**Warden's Grip**, not an eleventh spell: Telekinesis (`3`) lifts and throws great stones and boulders, not only small ones.

No model to download. He, the faces, the hut and the crawler are made in code from the stones already in `public/models`
and our own shapes.

## Technical Approach

- `src/stone-giant.js`: pure rules (forms, attacks, plates, arms, spells). `src/stone-giant-shape.js`: parts, stones,
  poses, drawing. `src/stone-giant-walk.js`: decks and carrying, pure. `src/stone-giant-boss.js`: brings them together.
  `src/stone-giant-region.js`: hill, Marn, quest, creatures, afterwards.
- **Each of the 16 parts is its own structure** with the `foe` interface of `foes.js`. Spells skip things whose middle is
  over 45 m from where they work, so one structure for all of him would not be hit. No part is longer than 20 m.
- His stones are not given physics bodies while they are on him. `physics.js` gets one new call for at most 24 moving
  shapes (the parts), which stop the witch and the camera also while they move.
- A stone that breaks off meets only the ground (`passes`), and crumbles after 5 s.
- He draws his own stones: one instanced list for each stone shape.
- Limits: 420 stones on him, 100 loose at once, 24 moving shapes, 16 extra draw calls with shadows, 4 creatures awake.

**Needs from region-kit:** loading near and putting away; the sleeping hill also seen from far; quest, opening order and saving (with the state after);
entrance, forms, bar, last blow, again from the book, losses, reward; where she stands up (the foot of the goat path).

## Success Criteria

- [ ] Standing at the hut she rises with him and is not thrown off, shaken or pushed into stone (test and pictures)
- [ ] Carried on each deck through every pose, she stays within 0.2 m of her place (test)
- [ ] A test for each attack: nothing takes life without being announced
- [ ] Each of the ten spells has its effect; 9 plates and both arms really break off
- [ ] He can be beaten on the ground alone, and by mouse alone, and by hand signs with the running keys
- [ ] At 1080p with the camera: 45 FPS near the sleeping hill, at least 35 in the whole fight
- [ ] Before, during and after can be told apart in pictures, in both views
- [ ] By the owner: he feels huge and heavy, and taking him apart is a joy

## Boundaries

- **Always:** soft flashes, at most 3 a second; every attack announced; calm effects respected.
- **Ask first:** any download; another key; going below the speed above; changing the land itself.
- **Never:** blood or cruelty; harm to Marn or goats; a giant, fight or line copied from an anime or another game.

**Out of scope:** climbing steep stone by hand; him walking to a village; sound.

## Open questions for the owner

1. Does he live at the end? **Recommended: yes,** he is freed and sleeps again, as a lower hill with his face.
2. The reward, Warden's Grip (great stones with `3`), instead of a new spell? **Recommended: yes.**
3. Must she climb him to win? **Recommended: no.** Climbing is the best way and faster, but all can be hit from the
   ground, so that a webcam fight cannot get stuck.
