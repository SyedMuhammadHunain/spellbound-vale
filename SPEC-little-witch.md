# Spec Delta: Little Witch

Status: built; the owner's own look is open

Module 20 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). The player's character becomes a small,
very cute witch who reacts to everything, with a real magic wand. Builds on
[SPEC-living-girl.md](SPEC-living-girl.md); built after the modules 15 to 17 are merged.

## Objective

The owner said: another character, small and "very, very, very cute", reactive and animated; and the
wand looks like a plain stick today and should be a real one that matches the game.

**The moment that matters:** a great blast goes off, she grabs her hat and squeezes her eyes shut, then
looks up with a wide "wow!", and the player has to smile.

## Current Behavior

- She has the proportions of a tall anime woman, with purple and gold robe, hat and cape in cloth that
  moves. Seven clips and many movements in code.
- Her face can blink, look, smile and squint, but has no more than that.
- The wand is a slightly bent piece of wood with a ring and a small crystal.

## New Behavior

### 1. How she looks

- **Between anime and chibi:** a head somewhat too big, a small round body, about four heads tall and
  clearly smaller than people in the villages will be. Big shining eyes, round cheeks, fluffy hair.
- **Clothes:** a hat a little too large that sinks towards her eyes, a round robe, long sleeves, a small
  cape, little boots. Purple and gold stay her colours. They move as today.
- **A small, grown-up witch: she is an adult and fully dressed, from every side and in every movement.**
- She belongs to this game alone. No known character, and none that could be taken for one.

### 2. What she does by herself

| When | Her reaction |
|---|---|
| Another spell is chosen | Looks at the wand, her eyes shine |
| A great blast | Holds her hat, eyes shut, then "wow!" |
| Rain; snow | Pulls the hat down; rubs her hands and catches a flake |
| Shooting star, rainbow | Points at it and smiles |
| A parrot near her, later a good dragon | Is glad and waves |
| Something heavy just misses her | Jumps, then breathes out |
| Thrown over | Puffs her cheeks, angry, and gets up |
| A spell is not ready | Shakes the wand and looks at it, puzzled |
| Standing for long | Yawns, sways, then looks at the player |

- For the later modules she can also: be afraid and take courage, stagger when hit, and dance for joy.
- **Her face** has at least eight clear looks: calm, glad, wow, afraid, angry, brave, tired, puzzled.
- **Movement:** short quick steps, a hand on the hat in a fast run, a little hop with great spells.
- A key or a spell always ends a reaction at once. She never makes the player wait.
- The same reaction does not come again within 20 s, so that it stays charming.

### 3. The wand

- Old, twisted wood with a golden vine around it, a carved grip, and a crystal held by small wooden
  claws at its tip. The crystal has the colour of the chosen spell and wakes up with it.
- In both views, and large enough to be seen well from behind her.
- It dissolves for Slash and comes back, as today. Spells still leave its tip.

### 4. What the player feels

- From her eyes, the view is somewhat lower, so the world and the bosses look greater. The hand is
  smaller and rounder, with the new sleeve.
- Speeds, flight, reach of the spells and hand signs stay exactly as they are.

## Models and downloads

1. Good, little-known CC0 characters are searched for. Name, maker, license, size and the maker's
   picture are shown to the owner. **Nothing is downloaded without the owner's yes.**
2. What the owner allows is put into the light of the game, beside the present girl with new
   proportions. The owner gets pictures of the best two or three and **chooses.**
3. Only then is she built into the game. Characters of films, anime and other games are not taken, even
   if someone offers them for free: they belong to others.

The wand is made in code, or from a pack by the same rule if a better one is found.

## Technical Approach

- `src/girl.js`, `girl-clothes.js`, `girl-moves.js`: proportions as numbers in one place. Cloth, steps,
  broom and grip are fitted to them.
- `src/reactions.js` (new): pure rules, which reaction comes when, and what ends it. Tested without
  drawing. `src/face.js`: the eight looks.
- `src/wand.js`: the new wand, with the same interface as today.
- At most 2 MB more to load.

## Testing Strategy

- **Unit:** every reaction comes with its cause, ends with a key, and does not repeat too soon; both
  hands reach broom and wand; feet do not slip; nothing pokes through robe, hat or sleeves in any
  movement; speeds and reach are the same as before.
- **In a real browser:** her from four sides in every movement and with every look; the wand with all
  nine spells in both views; doors, stairs, water, broom, storm.
- **Speed:** old and new by turns.

## Success Criteria

- [ ] The owner has chosen her from pictures taken in the game
- [ ] Head, body, clothes and hat fit together, and nothing pokes through
- [ ] All reactions of the table and eight looks can be seen from the normal camera
- [x] The wand is known as a magic wand at a glance, in both views
- [x] All spells, flight and hand signs work as before
- [ ] At least 45 FPS, and not more than 1 FPS less than before
- [ ] By the owner: she is very, very, very cute

## Boundaries

As in SPEC.md, and:

- **Always:** an adult, fully dressed, from every side.
- **Ask first:** every download; the choice of the character.
- **Never:** a character that belongs to others; reactions that take the control away.

## Out of Scope (Deferred)

- Voice and other sound, choosing clothes, choosing between characters
- Reactions to bosses and dragons themselves: with the modules that bring them

## Decided without asking

1. Purple and gold stay her colours, so that she is still the witch of this game.
2. She stays the same size for all spells and collisions; only looks and the height of the eyes change.
3. The owner has chosen the present girl with new proportions (`src/proportions.js`). She is the only girl now; the switch for looking at her while developing is gone.
4. She has a plait with a ribbon, a bow, a star on the tip of her hat, earrings, a little bag and always slightly red cheeks. Her eyes in the first person are at 1.4 m instead of 1.75 m.
5. In a fast run her steps get longer again, or her feet would only flicker.
6. A reaction that begins by itself waits until she has stood quietly for 1.5 s. Some wait longer than 20 s until they come again: rain 60 s, rainbow 90 s, parrot 45 s, snow and yawning 40 s.
7. While she walks or casts, only her face answers; hands and feet belong to the player.
8. For clear looks her brows are drawn over her fringe, as in a drawing.
9. The camera behind her is 3.2 m away instead of 3.6 m, and a little higher, because she is smaller.
10. Her hand before her eyes is smaller, but the wand is as long as before, so every spell starts where it did.
11. Small pictures without words rise beside her head with a reaction: a spark, a heart, a drop, a cloud, a snowflake.
12. A great blast is one at least 4 m wide and less than 45 m away. A near miss is something heavier than a small stone, faster than 5 m/s and less than 2 m from her.
13. In a storm, in deep water, on the broom and in the air she shows no reaction with her hands.
14. When she casts, the wand leans outwards, just as far as it must to pass the brim of her hat.
