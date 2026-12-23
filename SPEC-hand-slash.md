# Spec Delta: Bare Hand and Slash

Status: approved

Module 2 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Changes the hand and the
slash described in [SPEC.md](SPEC.md) and
[SPEC-slash-and-glow.md](SPEC-slash-and-glow.md). Everything not mentioned is
inherited.

## Objective

The player casts with a bare hand, without a staff. The slash becomes the big
moment of the game: pinch, draw a golden line, let go, the world turns purple, a
golden rune circle opens around the target, and then it is cut.

## Current Behavior

- The hand holds a staff. Its orb shows the colour of the selected spell, and
  spells start from it.
- The hand is made of balls and sticks that follow the webcam's 21 points.
- Letting go of the pinch cuts at once. The line flashes for a third of a second.
- Falling after the cut is done by the physics module and does not change here.

## New Behavior

### Bare hand

- **The staff is gone for every spell,** not only for the slash.
- The hand looks like one hand: rounded fingers that get thinner, a real palm,
  a thumb, no visible balls at the joints. Cloth is wrapped around the wrist,
  with a purple sleeve below it.
- It copies the player's own fingers, as today. Without a camera it rests half
  open, and makes the matching move when a spell is cast.
- **A small light on the index fingertip** shows the colour of the selected spell.
- Spells start from the hand: the fireball from the palm, all others from the
  fingertips.

### The slash

| Step | Player | Game | Time |
|---|---|---|---|
| 1. Pinch | Thumb and index finger touch | A golden light burns between the fingertips | while held |
| 2. Pull | Moves the hand | A golden line follows the fingertips | while held |
| 3. Let go | Opens the fingers | The line stretches across the view, the world turns purple | 0.15 s |
| 4. Circle | — | A golden rune circle opens around the target and turns slowly | 0.45 s |
| 5. Cut | — | A flash; the target is cut along the line and starts to fall | at 0.6 s |
| 6. Back | — | Circle and purple fade away while it falls | 0.5 s |

- **The world turns dark purple; the magic stays gold.** Line, circle and sparks
  keep their colour, everything else is tinted.
- **The circle lies in the cut:** flat for a level cut, tilted for a slanted one.
  It is a little wider than the building and goes around it.
- If the line crosses several buildings, all are cut, but the one circle opens
  around the nearest.
- **If the line hits no building or tree,** there is no purple and no circle.
  The line flashes and cuts only grass, as today.
- The cut goes where the line was when the fingers opened, even if the player
  turns or walks during the 0.6 seconds. The stretched line is only for show: it
  does not cut more than what was drawn.
- The player can keep moving. No other spell starts until the cut is done.
- The cooldown becomes 1.5 seconds, so two purple moments never overlap.

### What must not change

- The five other gestures, all keys, and the mouse slash: hold, draw, let go.
- What is cut and how it falls, heals and floats.
- A slash never also casts another spell. Losing the hand while pulling cancels.
- A pull shorter than a fifth of the screen does nothing.
- The webcam picture stays in its corner for now. It goes away in the ui module.

## Technical Approach

- **Hand:** built in code from tapered rounded shapes, moved by the same 21
  points. No model is downloaded: a ready-made hand would need its own bones
  matched to MediaPipe's points, which is more code for a small gain.
- **Purple world:** one small colour step in the existing picture chain in
  `glow.js`. Magic is already drawn brighter than white; the step tints only what
  is not. The world itself is not recoloured.
- **Rune circle:** one flat ring with a picture that is drawn once in code, with
  signs of our own.
- **Order of steps:** a small timer in its own function, without graphics, so it
  can be tested in Node.
- No new dependency.

## Project Structure

```
src/hand-model.js → new: the drawn hand, sleeve and fingertip light (from player.js)
src/player.js     → only walking and looking
src/slash.js      → also the order of steps from letting go to the cut
src/effects.js    → rune circle, longer golden line
src/glow.js       → purple tint
src/spells.js     → spells start from the palm or fingertips
src/main.js       → connects them
```

## Code Style

As in SPEC.md. The times stand together at the top, so the feel is easy to tune:

```js
const PURPLE_IN = 0.15; // seconds after letting go
const CUT_AT = 0.6;
const PURPLE_OUT = 0.5;
```

## Testing Strategy

- **Unit (`npm test`):** order and times of the steps, nothing crossed means no
  purple, the cut stays where it was drawn, circle size and tilt, no other spell
  in between. All 90 existing tests keep passing.
- **Browser check:** screenshots of the hand in all six gestures from the sample
  photos, and of every step of the slash; mouse slash; no log errors.
- **By hand, by the owner:** ten slashes and the five other gestures. If fewer
  than eight slashes work, the pinch limits are tuned and it is tried again.

## Success Criteria

- [ ] No staff is visible with any spell, by hand, mouse or keyboard
- [ ] In screenshots the hand reads as one hand, in all six gestures
- [ ] The fingertip light has the colour of the selected spell
- [ ] The cut comes 0.6 s after letting go, give or take 0.05 s, and not before
- [ ] In the purple moment the grass and sky are purple, and line and circle gold
- [ ] The circle goes around the target and has the tilt of the cut
- [ ] A line over empty grass gives no purple and no circle
- [ ] Turning the view after letting go does not move the cut
- [ ] The slash works by hand, mouse and `Space`, and never casts another spell
- [ ] The purple moment adds at most 1 ms per picture at 1080p, measured against
      the version before it under the same conditions
- [ ] By the owner: 8 of 10 slashes and all five other gestures are recognised
- [ ] By the owner: it feels like the video

## Boundaries

- **Always:** one hand is enough; mouse and keyboard can do everything.
- **Ask first:** changing any other gesture; downloading a hand model.
- **Never:** copy runes, models or sounds from the game in the video; flicker or
  strobe the screen.

## Out of Scope (Deferred)

- The girl's body and the hand in third person: wizard-girl
- Round icons, hint text, removing the webcam box: ui
- The purple world for other spells: new-spells
- Sound: not asked for
- Cutting hills or the ground: not in V2

## Open Questions

None block the plan. Two choices were made for the owner to confirm: the circle
is gold and only the world is purple, as in the screenshots; and the hand is
built in code instead of downloaded.
