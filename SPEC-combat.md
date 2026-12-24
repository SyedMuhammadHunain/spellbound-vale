# Spec Delta: Combat

Status: built; the owner's own look is open

Module 22 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). A life bar, hits and dodging, creatures that fight,
falling and trying again. The base for every boss. Built after [SPEC-little-witch.md](SPEC-little-witch.md).

## Objective

Fights against creatures and bosses that are exciting, can be won by hand sign as well as by mouse, and are
never unfair.

**The moment that matters:** a creature draws back to jump, the witch dodges at the last moment, time slows for a
blink, and her Slash cuts it into real pieces.

## Current Behavior

Nothing in the world attacks. She can be thrown over by things, but has no life.

## New Behavior

### 1. Her life

- 100 points, shown as a painted glass tube with a red potion in a golden frame, bottom left. It is seen only
  in a fight and until it is full again.
- It fills by itself, 10 points a second, when nothing has hit her for 6 s. Heal (`5`) on herself, looking at
  the ground at her feet, gives 40 at once.
- **When it is empty** she falls, sits up with stars around her hat, and stands again within 3 s at the place
  where the fight began. Nothing is lost, and what she has broken stays broken.
- Falling, storms and her own magic take no life; the world outside of fights stays as peaceful as it is.

### 2. Dodging

- **`Q`: a quick leap** in the direction she runs, else backwards. 5 m, 0.35 s; nothing hits her meanwhile.
  Again after 1 s. This is the only new key.
- A dodge at the last moment (0.25 s before the hit) slows the world for 0.4 s, and her next spell is ready at once.
- In the air she darts in the same way.

### 3. Creatures

- **Three kinds, each with its own shape, movement and answer:**

| Creature | Attack | Announced by | Best answer |
|---|---|---|---|
| Thorn wolf: roots and thorns, glowing eyes, comes in packs of 3 | Leaps | Crouches, eyes glow, 0.8 s | Dodge, fire |
| Lantern ghost: a cloak with a lost lantern inside | Throws three slow lights | The lantern swells, 1 s | Send them back with telekinesis, lightning |
| Moss giant: 4 m, of stones and moss | Hits the ground, a ring runs outwards | Lifts both arms, 1.3 s | Leap over the ring, cut arms and legs |

- **Every attack is announced;** with the webcam all announcements last 40 % longer. At most two creatures attack
  at the same moment.
- **All nine spells work on them,** each in its own way: they burn, freeze, are lifted, thrown, drawn in, cut.
  What is hit really breaks off. At the end they fall apart into roots, stones, light. No blood.
- They are made of pieces in code, so that they can be cut anywhere. Heads and movements may later come from a model.
- They never go into a village or town and never harm parrots, butterflies or people.

### 4. Where

- Until the great forest exists: **an old ring of stones** in the wild, far from the villages. Creatures wake only when
  she lays her hand on the stone in its middle (`E`, the same key that later talks to people). Leaving the ring ends the fight.

## Technical Approach

- `src/fight.js` (new): life, hits, dodging, falling, whose turn it is to attack. `src/creatures.js`: what each kind
  wants and does. Both are pure rules, tested without drawing. `src/creature-shapes.js`: pieces and movement.
- Pieces use `debris.js` and `physics.js`. At most 8 creatures awake at once.
- One interface for creatures and bosses: `hit(point, spell, strength)`, `state`, `announce`.

## Success Criteria

- [x] No attack hits without its announcement; proved by a test for each attack
- [x] All nine spells have an effect of their own on each of the three kinds
- [ ] Each kind can be beaten by mouse alone, and by hand signs alone together with the running keys
- [x] After falling she plays again within 3 s, and nothing is lost
- [x] At least 45 FPS at 1080p with 8 creatures, 35 when they burst
- [ ] By the owner: fights are exciting and fair

## Boundaries

- **Ask first:** any download; another key than `Q` and `E`.
- **Never:** blood, cruelty, or a creature copied from an anime or another game.

## Out of Scope (Deferred)

- Bosses, armour, levels, choice of difficulty, weapons other than the wand

## Decided without asking

1. **The ring stands at x 328, z -208,** in a glade between the forest and the mountain in the north-east, 123 m from the
   nearest village. No tree and no path was moved. Its stones break and are healed like all others.
2. **Each touch of the middle stone wakes the next round:** three wolves; two ghosts; the giant; wolves and ghosts; and
   all three kinds together, 8 at once. A lost round comes again. After the last one it begins anew.
3. **Leaving means** further than 27 m from the middle, or higher than 16 m. Then the creatures sink back into the ground.
4. **In the air she is not out of reach:** the giant claps his hands, and the ring runs as high as she is; wolves leap up to 6 m.
5. **Creatures behind her back wait longer,** and red marks around the aim show from where something is about to strike.
6. **For 0.8 s after a hit** nothing else hurts her.
7. **What a creature was made of crumbles after 7 s,** so that the ring is tidy for the next round. Heal does not mend creatures.
8. **Heal on a creature calms it:** a wolf flowers and sits down, a giant sleeps, a ghost loses strength because its light
   remembers the way home.
9. **When all is quiet again the ring mends itself:** its stones stand up, and the grass is green again.
10. **In a fight there is less smoke and dust,** so that her own spells do not hide what is about to strike.
11. **A creature that has staggered keeps its feet for 2.6 s,** and while it rises out of the ground only a third of a spell
    counts. No single spell fells a giant.
12. **The last creature of a round falls with the full scene of the spell that felled it,** and she dances. A hit makes her
    stagger; little life, or a giant beside her who lifts his arms, makes her afraid. While she walks or casts only her
    face shows it.
