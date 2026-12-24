# Spec Delta: Power Scenes

Status: built; the owner's own look is open

Module 21 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). Every power gets a short scene as strong as the
one of Slash (`6`). Built after [SPEC-little-witch.md](SPEC-little-witch.md) is joined.

## Objective

The owner said: every power should have a mighty scene like number `6`.

**The moment that matters:** the player casts a Lightning, the sky goes dark for a breath, one great bolt
draws itself, and the player says "again!".

## Current Behavior

Only Slash (time slows, the world turns purple, a golden line) and the Purple Ball change the whole picture.
The other seven are good effects, but the world does not hold its breath for them.

## New Behavior

| Spell | Its scene | Full length |
|---|---|---|
| Fireball | The light of the land is drawn into a tiny sun at the wand; one still picture in ink and fire when it bursts; a ring runs over the grass | 0.6 s |
| Lightning | The sky darkens, clouds turn above the place, a thin line goes first, then the great bolt with painted branches | 0.7 s |
| Telekinesis | Colours pale, small stones and petals rise around her, a violet sign glows under the thing | 0.5 s |
| Storm | Wind lines run together from all sides, her cape and hat fly, the whirl grows out of the ground | 0.8 s |
| Heal | A green ring with leaves and flowers opens on the ground, pieces shine and draw threads of light home | 0.8 s |
| Slash | As today | as today |
| Ice | All sound of movement stops: leaves and rain hang still, frost flowers grow over the edge of the picture | 0.6 s |
| Black Hole | Light bends to it, colours are drawn in, a black sun with a burning ring opens | 0.8 s |
| Purple Ball | As today, and at the start two lights, blue and red, circle and melt into one | 0.8 s |

- **The full scene** comes when the spell has not been cast for 10 s, and always for the last blow at a boss.
  In between there is a short form of at most 0.2 s, so that quick casting stays quick and nothing gets dull.
- **She does it, not a film:** the player can always walk, turn and cast. The scene never takes the mouse
  away. The camera moves only a little: a slight pull or shake, and none with "Less movement".
- From behind, the witch has a pose of her own for every spell, brave look, hat and cape flying.
- Each has its own drawing, colour and rhythm, so it is known without reading its name.
- **How strong a spell is, how far it reaches and its waiting time do not change.**

## Technical Approach

- `src/scenes.js` (new): pure numbers. For a spell and a time: how slow the world is, which colour lies on
  it, how dark, how much the camera moves. Only one scene at a time; a newer one takes over softly.
- Drawing with what exists: `strokes.js`, `glow.js` (one tint pass, used for all colours), `lightning.js`,
  `effects.js`. No new pass over the whole picture.
- Slow time uses the way Slash does it. Nothing falls through the ground because of it.

## Success Criteria

- [x] All nine have a scene; full, short and "Less movement" each have a test
- [x] No spell comes later than today by more than 0.15 s, and no key is lost during a scene
- [x] Flashes are soft: never more than 3 in a second, never a white picture, also at night
- [ ] Pictures of all nine, both views, day and night, looked at beside Slash
- [x] At least 45 FPS at 1080p, 35 for the moment of a burst
- [ ] By the owner: each one is as mighty as `6`

## Decided without asking

- `scenes.full(spell, place)` in `src/scenes.js` plays the full scene at once, whatever was cast before: for the
  last blow at a boss. It colours the picture only when that keeps to 3 flashes a second; time and drawing always come.
- Fireball and Ice have two parts: a small one at the wand, the great one where they hit. The full length counts
  for each part, not for the flight between them.
- Fireball and Lightning wait 0.12 s in the full form (small sun, thin line), all others and every short form 0 s.
- While a fireball or a splinter of ice is on its way, the world does not slow down, so nothing arrives late.
  What she throws with Telekinesis gives the world its time back at once.
- The world slows down; she, her mouse, waiting times and what flies do not. The slowed world never stands
  quite still (2 % at least).
- Scenes only darken the picture. At night they are lifted less than the purple of Slash, frost is dimmer.
- Signs on the land lean towards her eyes and are bigger far away, or she would see only a line.
- The signs, clouds and ink are our own: paths of small moons, a wreath of leaves and flowers, a snowflake, wind arms.
- Her pose for each spell is in `src/casts.js` and goes through the same reactions as all she does. It never moves
  her feet. A key does not end it, because it belongs to the spell; a hit or a fall does. While she holds something
  or the ball grows, she stays in it. What happens meanwhile (her dance, "wow") comes when it is over.
- While she casts, no bird and not her own blast turns her eyes away. Cape and hat fly, her robe never does.
- Close to her eyes, blasts, bolts, flames, sparks and the lamp are smaller and softer, and the more of them there
  are, the less each glows. Far away all is as before.
- Over an edge of the land a sign hangs like cloth and never falls down in points.

## Boundaries

- **Never:** copying a scene, sign or name of an attack from an anime or another game. No download needed.

## Out of Scope (Deferred)

- Sound; new powers (they come with the bosses)
