# Spec Delta: The Great Dark Forest

Status: implemented

Module 24 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). The first region of the adventure: a huge old forest, and
the black ruined castle in it. Built on [SPEC-combat.md](SPEC-combat.md) and [SPEC-quests.md](SPEC-quests.md).

## Objective

A place one is a little afraid to enter and does not want to leave. It is dark, but beautiful.

**The moment that matters:** the birds fall silent, the trees grow higher and higher, a purple light goes on far
between the trunks. Then the forest opens, and the black castle stands there under the moon.

## Current Behavior

The forest in the north-east (middle x 235, z -320, about 230 m wide) is a wood like the others. Quest 5 ends at its edge.

## New Behavior

### 1. The forest

- **It grows where the north-eastern forest stands now.** The land stays 1 km wide, and nobody waits for loading.
- Trees up to 35 m, with roots one can walk under, hanging moss, thorns, ferns as high as she is, and blue and purple
  mushrooms that light up when she comes near. Mist lies between the trunks; single rays of sun or moon fall through.
- **Its own light:** the deeper she goes, the darker and more purple it is, by day too. It is never so dark that one cannot play.
- **It lives:** eyes blink in the dark and are gone when she looks; branches creak and turn after her; ravens fly up.
- Everything can be cut, burnt, frozen and healed, as everywhere. Fire does not run through the whole forest.
- From above it is a sea of dark crowns with a storm cloud over the castle. On the broom she can fly over the forest, but
  the cloud pushes her softly down to the gate: she comes to the castle on foot.

### 2. Creatures

- Wolves, ghosts and giants live here in small groups, at places of their own. They wake when she comes near,
  and sleep again when she goes. The path has quiet places between them.
- **One new kind, the shadow knight:** empty black armour with purple fire in it, and a great sword. Two attacks: a wide cut
  (sword drawn back, 1.1 s) and a thrust (sword lowered, 0.9 s). His shield stops everything from the front until it
  breaks: go round him, cut the shield, or lift him. He prepares the player for the Demon Raja.

### 3. The black castle

- A ruin of black stone: a broken bridge over a deep ditch, a gate with two horned stone heads, a yard, four towers of which
  one lies broken, and the throne hall. Purple torches, torn banners, chains, thorns through the windows.
- It is built of pieces and can be destroyed. The throne hall mends itself before the fight with the Raja.
- Its gate opens when three purple flames in the forest are put out, each in another way: with ice, with wind, and by
  winning a fight. The golden light leads there.

### 4. The story

- **Quest 6, "The dark between the trees":** Edwin sends her in; a lost charcoal burner, Rolf, sits in a hollow tree and
  dares not go home. She takes him along, puts out the three flames, and opens the gate.
- **Two secrets:** a white deer that shows a hidden glade when she follows it slowly, and a lost page in the broken tower.
- The game is saved at the gate. Whoever falls stands up at the last quiet place.

## Technical Approach

- `src/dark-forest.js`: where what stands, and how dark it is at a place; `src/dark-trees.js`: the shapes;
  `src/castle.js`: the castle, from the parts of `building-parts.js`. Sleepers, forest view and people work as they do now.
- The shadow knight becomes one more kind in `creatures.js` and `creature-shapes.js`. No new system.
- Made in code. No download is needed.

## Success Criteria

- [ ] One can go from Edwin to the open gate with mouse and with hand signs
- [x] The forest is known at once from far away, from its edge and from inside, by day and at night
- [x] Each attack of the knight is announced, and all nine spells work on him in their own way
- [x] At least 45 FPS at 1080p with the camera, both views; 35 in fights (44 to 52 measured with the creatures; fireballs
  without a pause where the trees stand closest: 34, worst second 22)
- [x] The rest of the world is as fast as before, and all old tests pass
- [ ] By the owner: it is eerie and beautiful, and one wants to know what is in the castle

## Boundaries

- **Ask first:** any download; making the land bigger than 1 km.
- **Never:** blood, cruelty, sudden screams or loud flashes; a forest or castle copied from an anime or another game.

## Out of Scope (Deferred)

- The Demon Raja himself: [SPEC-demon-raja.md](SPEC-demon-raja.md)
- Sound
