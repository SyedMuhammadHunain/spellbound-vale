# Spec Delta: Demon Raja, the First Boss

Status: implemented

Module 25 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). He serves the one behind the mountains and waits in the black
castle of [SPEC-dark-forest.md](SPEC-dark-forest.md). With him the first whole adventure is complete.

## Objective

A boss fight as in a great anime: a proud enemy, huge powers, everything breaks, and an end one talks about.

**The moment that matters:** half of his life is gone. He laughs, his armour bursts, a pillar of black fire tears the roof
off, and the fight goes on under the open sky in the storm.

## New Behavior

### 1. How he looks

- 3.2 m high, broad, proud. Black armour with cracks of purple light, great horns, a torn dark red cloak, a crown of iron,
  a burning sword. An adult, fully dressed. No known character.
- **Body and movements** come from the free CC0 body and the CC0 movements that are already on this computer. **Armour, horns,
  crown, cloak and sword** are made by us in pieces, so that they really break off.

### 2. His entrance

- She opens the doors of the hall. The torches turn purple, one after the other, up to the throne. He lifts his head, says
  two lines, and rises. About 9 s; any key goes on at once, and after a lost fight it is short.

### 3. The fight

He has 5 times the life of a giant. His life stands as a wide golden bar at the top, with his name.

**First form, in the hall**

| Attack | Announced by | Answer |
|---|---|---|
| Three cuts with the sword | Sword drawn back, 1 s | Leap to the side; the third one leaves him open for 2 s |
| Black fire runs over the floor in lines | Lines glow on the floor, 1.3 s | Step between them, or freeze them |
| Eight magic arrows | They stand in a circle round him, 1.2 s | Leap, catch one with telekinesis and throw it back |

**Second form, at half his life, under the open sky**

- The armour breaks and the roof flies off. He is faster and floats, and black wings of fire stand behind him.
- He keeps his attacks, two in a row now, and gets two more: **the falling star** (he rises, a shadow grows on the floor, 1.8 s,
  a ring runs outwards) and **the black sun** (it draws everything in, 2 s; throw stones into it until it bursts, or run).
- Pillars and walls protect her until he breaks them. The thrown stones of the castle are her best weapon.

**For both**

- What is hit breaks: a horn, the crown, shoulder plates, the sword. A broken horn weakens his arrows, a broken sword
  shortens his cuts. All nine spells work on him; none is useless, and none alone is enough.
- Every attack is announced; with the webcam 40 % longer. Whoever falls starts again at the doors of the hall within 3 s.
  After three falls he hits a little less hard, and nobody says so.

### 4. The last blow

- Time stops, the world turns purple, the golden line of `6` is drawn by itself, a second of silence, then he bursts into a
  thousand pieces of black armour and purple light. She falls to her knees, then laughs.
- His fire flies into her wand. **Then, far behind the mountains, something red lights up in the clouds for a moment.**

### 5. The new power: Black Flame (`0`)

- **Sign: the hand shown as an open claw, then closed quickly.** If the webcam cannot tell it safely from the others, it is
  chosen with `0` and cast with the open palm, like the Purple Ball.
- A dragon of black and purple fire leaves the wand, winds round what stands in its way, and burns even wet and frozen
  things; water does not put it out, only heal or time. It has a full scene of its own, like the others. It is ready again after 12 s.

### 6. Afterwards

- The storm over the castle is gone, the forest gets lighter, Rolf the charcoal burner goes home, and in the town they light
  lanterns for her. Edwin tells what the red light means, and that there are others.
- The Raja can be fought again at any time from the page "Quests".

## Technical Approach

- `src/raja.js`: what he wants and does, pure rules on top of `fight.js` and the interface of `foes.js`.
  `src/raja-shape.js`: his body and pieces. `src/raja-scenes.js`: entrance, change and end, with `scenes.js`.
- `src/black-flame.js`: the new spell. `gestures.js` gets the new sign.
- Bosses that come later use the bar, the forms and the scenes again.

## Success Criteria

- [ ] He can be beaten by mouse alone, and by hand signs together with the running keys
- [x] A test for each attack: nothing hits without being announced
- [x] Both forms, the entrance and the last blow can be told apart in pictures, in both views
- [x] Horns, crown, plates and sword really break off, each with its effect
- [ ] Black Flame works by key and by sign, and none of the old signs is read worse than before
- [ ] At least 35 FPS at 1080p with the camera in the whole fight (42 on average, single seconds go down to 27)
- [ ] By the owner: this is the best fight of the game so far, hard but fair

## Boundaries

- **Ask first:** any download, also of a better body or of more movements.
- **Never:** blood or cruelty; an enemy, sword or line copied from an anime or another game; more than 3 flashes a second.

## Out of Scope (Deferred)

- Dragons, other bosses, the Demon Rani herself; sound
