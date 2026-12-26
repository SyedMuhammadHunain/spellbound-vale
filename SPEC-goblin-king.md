# Spec Delta: The Goblin King and His Army

Status: built; a bot played its story with real spells to the end (last win in 120 s). Open: hand signs with a real webcam, the speed with the camera on, the owner's own look

Part of module 27 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md), id `goblin-king`. It builds on [SPEC-combat.md](SPEC-combat.md),
[SPEC-quests.md](SPEC-quests.md) and `region-kit`. Its quest opens when the goddess quest is done; alone, it is open at once.

## Objective

A loud, silly, wild town in the west, with more enemies at once than ever before, which she blows about like leaves.

**The moment that matters:** the King's crown rolls into the mud. The drums stop one after the other, sixty heads turn from
the crown to her, and one very small goblin asks: "Are you the Queen now?"

## Current Behavior

At (-390, -110) there is low meadow and nothing to do. At most 8 creatures are awake at once.

## New Behavior

### 1. The place (middle -390, -110, radius 70)

- **Clatterburg,** a crooked fortress town: a wall of doors, cart wheels and planks, lopsided towers, rope bridges, stolen
  things (a bath, a ship's bell, a signpost, half a boat), patched banners, great drums, smoke from bent pipes.
- **The war machines:** two catapults that throw cabbages, and a ram made of a cart and a stove.
- **The Goblin Market:** a big crooked shop under a striped roof, stacked to the top with things. The King's yard is behind it.
- Walls, towers and stalls are pieces and break. From far away one sees the banners, the smoke and the great wheel of the gate.

### 2. People and creatures

- **Nell,** a travelling tinker (a grown woman), camps east of the wall; her cart and its goods were stolen.
- **Snib,** an old goblin cook who has had enough of the King, is the guide inside.
- **Goblins:** adults, about 1.1 m, big ears and noses, patched clothes. **72 live here; 60 or more are seen at once.**

| Kind | Does | Best answer |
|---|---|---|
| Grubber (pot-lid and ladle) | runs up in threes and whacks, lid raised 0.9 s | storm, leap aside |
| Barrel-belly (in a barrel) | curls up and rolls at her, wobbles 1.1 s | leap; slash opens the barrel |
| Drummer | drums; goblins near him are brave and attack | silence him: lift the drum away, or ice |

- **Nobody dies and nobody bleeds.** A goblin that is hit flies, tumbles, bounces and sits up dizzy. After two hits (a drummer
  or barrel-belly: three) he gives up and hides or sits it out. Fire leaves him sooty and running for the water barrel.

### 3. Quest and story: "Give it back"

1. Talk to Nell. 2. Find three stolen things near the wall (on a tower, under the bridge, in a catapult basket).
3. Snib asks her to quiet the three drums; a fight at each. 4. The gate falls. Cross the town to the market, past the catapults
(lift a cabbage and send it back). 5. The King. 6. Carry Nell's cart wheel back; Clatterburg opens its market.

- **Secrets:** under the market a room of the land's lost things, with a note about the one behind the mountains; an old drum in a
  tower which, struck three times (`E`), makes every goblin dance.

### 4. The boss: King Gobbo the Magnificent

A goblin 3.4 m high, round, vain, clever, with a crown of spoons and a cloak of curtains. He drives **the Royal Contraption:** a
throne on four unlike wheels with a catapult, a soup kettle, a horn, a tall mirror (he looks into it) and a canopy.

- **Entrance:** drums; banners drop one after the other; the yard wall falls and he rolls in, combing an eyebrow, and reads out
  his titles until the list is longer than the paper. Any key goes on.
- **First form, on the Contraption.** Hits knock off canopy, mirror, horn, catapult, kettle, wheels; each loss takes its attack
  or slows him. A broken mirror makes him stop for 3 s to mourn it.
- **Second form, at half life:** it falls to bits. Goblins nail the bits into **the Very Tall King:** the bath on two long stilts.
  He is faster; the stilts can be cut, burnt and iced.
- **The last blow:** as region-kit's, but comic: a stilt snaps, the golden line, he goes over like a tall tree into the market's
  flour sacks, and the crown rolls away. No bursting.

| Form | Attack | Announced by | Answer |
|---|---|---|---|
| 1 | Cabbage volley (3) | catapult creaks back, shadows on the ground, 1.2 s | leap; catch one with telekinesis and throw it at him |
| 1 | Royal charge | horn toots, wheels spin in place, 1.2 s | leap aside; he hits the wall and is stuck 2.5 s |
| 1 | Porridge spill | kettle tips, the patch on the ground shimmers, 1.3 s | get out of it; ice makes a slide, he skids |
| 1, 2 | "Charge, my brave ones!" (a line of 8 goblins) | he stands up and points, horn, 1.4 s | storm, fireball, or leap over |
| 2 | Stilt stomp (a ring) | one stilt lifts high, 1.3 s | leap over the ring; cut the other leg |
| 2 | Junk rain | he bails out the bath, shadows grow, 1.6 s | step between; hold a thing above with telekinesis |

At most 2 creatures or boss attacks run at once (`fight.takeTurn`, as now). With the webcam announcements are 40 % longer.

### 5. What her ten spells do

| Spell | A goblin | The King |
|---|---|---|
| 1 fireball | sooty, runs to the water barrel | canopy or cloak burns; he beats it out |
| 2 lightning | hair on end, hops | jumps through the metal; wheels lock 1.5 s |
| 3 telekinesis | lifted kicking, thrown, others dodge or fall like skittles | pulls one part off; cannot lift him |
| 4 storm | a whole crowd goes round and up | rag and tin fly off, the Contraption rocks |
| 5 heal | sits down with a flower, happy | his bald head grows one curl; he admires it 2 s |
| 6 slash | lid, ladle or barrel cut in two, he runs | cuts off a wheel, arm of the catapult or stilt |
| 7 ice | a sliding block that bowls others over | freezes the wheels or a stilt; the next hit breaks it |
| 8 black hole | a bunch of goblins in a whirl, spat out dizzy | strips scrap piece by piece |
| 9 purple ball | bowls a lane through them | a round hole right through the machine |
| 0 Black Flame | the dragon chases them in a ring, sooty | burns through the scrap, the most damage |

### 6. Reward and afterwards

- **No new spell:** the Goblin Market. Snib (now mayor) gives new colours for the wand light (as `quests.wear` keeps it today),
  and, new, for hat and broom, and a goblin drum on the broom that she can turn off. No key, no sign.
- The goblins stay: they sell, cook, sweep, rebuild their wall (it heals), wave, cheer her magic, and hide from dangerous magic,
  as people do. The King sits in his bath and polishes spoons. He can be fought again from the page "Quests".

## Technical Approach

**Models, no download:** goblins and scrap are made in code. The King uses the body and movements in `raja.bin` (CC0, here
already), made wide and green, with head, ears, belly and clothes made in code.

**Why not the existing ways.** `creatures.js` stops at 8 and builds each of many loose pieces (240 lie about at most).
`people-view.js` draws one skinned mesh per person, poses all bones on the processor and has at most 12 near ones.
**`parrot-view.js` is the way:** movements are kept as a picture of the bones that the graphics card reads, so each shape is one
`InstancedMesh`. 35 parrots at up to 3,000 triangles are drawn like this today.

- `src/goblin-shapes.js`: 3 kinds, 10 bones, near and far; 8 movements of 16 moments made at load (about 40 KB). Colour per goblin.
- `src/goblin-crowd.js`: rules only. Each goblin: place, speed, state. At most **8 think** (chase, attack); the others drum,
  cheer, work and scatter, decided 4 times a second. Flying goblins are simple arcs on `groundHeight`, not physics bodies.
- `src/goblin-view.js`: the drawing, with the bone shader of the parrots; goblins outside the view are left out.
- Spells: each goblin within 30 m is a small structure with `.foe` (see `foes.js`), one unseen `worn` piece, held whole for
  telekinesis, kept by the purple ball. Spells stay unchanged.
- `src/goblin-town.js` (sleepers, built from parts), `src/goblin-king.js` (rules), `src/goblin-king-shape.js`,
  `src/goblin-story.js`.

| Limit | Number |
|---|---|
| Goblins drawn / near (under 18 m) / thinking / attacking | 72 / 16 / 8 / 2 |
| Triangles a goblin, near / far; all goblins | 900 / 250; at most 30,000 |
| Draw calls, goblins (3 kinds, near and far, near shadows only) | 9 |
| Draw calls of the region / of the King fight, extra | at most 60 / at most 30 |
| Scrap pieces of the King / loose pieces at once (oldest crumble) | 220 / 160 |
| Goblin rules and drawing on the processor, 72 goblins | at most 2 ms a picture |

If task 1 misses the frame rate: 48 goblins, far ones 150 triangles, no goblin shadows.

## Needs from region-kit

Load near, put away far; a flat circle without trees or grass; a far silhouette; quest order; boss entrance, two forms, bar,
last blow, again from the book, losses, reward; saved state per region (`save.js` keeps only `raja` now).

## Success Criteria

- [ ] From Nell to the open market works with mouse, and with hand signs and running keys
- [ ] 60 goblins are on screen and can be blown about; at least 35 FPS at 1080p with the camera, 45 when calm
- [ ] No more than 8 think and 2 attack (test); no attack without its announcement (test for each)
- [ ] All ten spells have their own effect on goblins and King (test); no goblin is ever removed by damage (test)
- [ ] Contraption and stilts fall apart piece by piece; both forms and the last blow differ in pictures
- [ ] After the win the goblins live and sell, also after a reload; elsewhere the game is as fast as before
- [ ] By the owner: it is funny and wild, not cruel

## Boundaries

- **Always:** adults, fully dressed; soft flashes, at most 3 a second; simple English on screen.
- **Ask first:** any download; a new key or sign; more than 72 goblins.
- **Never:** blood, death or cruelty; goblins copied from a known film, game or anime, or built on a caricature of a real people.

## Out of Scope (Deferred)

Buying with money, an inventory, goblins that follow her to other places, sound.

## Open Questions for the Owner

1. Reward: market colours and a broom drum, no new spell? **Recommended: yes.**
2. Goblins and scrap made in code, no model download? **Recommended: yes;** judged from pictures after task 1.
3. Should a goblin's hit take only a little life (6, a barrel roll 12), so that the crowd is fun? **Recommended: yes.**
