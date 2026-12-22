# Spec Delta: Slash and Glow

Status: implemented (the test with the owner's own hand is still open)

Adds one spell and a better look to the game in [SPEC.md](SPEC.md). Spell
selection stays as in [SPEC-spell-menu.md](SPEC-spell-menu.md). Everything not
mentioned here is inherited.

## Objective

Let the player cut towers, houses and trees by pinching the fingers and pulling
the hand across the view, and make all magic glow. The idea comes from two
videos the owner shared. The style stays our own; it is not a copy of that game.

## Current Behavior

- Five spells. Each one starts from the hand's shape, never from its movement.
- Buildings break only around an explosion, a storm or a thrown object.
- Bright things are plain flat colours, without a glow around them.

## New Behavior

### Slash

| Step | Player | Game |
|---|---|---|
| 1. Charge | Pinches thumb and index finger | Fingertips sparkle, screen edges darken |
| 2. Pull | Moves the pinched hand across | A bright line follows the fingertips |
| 3. Cut | Opens the fingers, or ends the pull | The line flashes; whatever it crossed is cut |

- **The cut follows the line.** It can be level, slanted or upright, and it goes
  through everything the line covers on screen, up to 60 m away.
- **The cut-off part first slides along the cut in one piece,** for about half a
  second, and then falls apart into its bricks.
- The part below the cut stays standing if it still has support.
- Bricks are not split in two. The cut runs between them.
- Grass and flowers along the line are cut short. Heal regrows them.
- Heal repairs a cut building like any other damage.
- A pinch without a pull of at least a fifth of the screen does nothing.

### Choosing and casting it

- Slash is the sixth button in the menu: key `6`, colour gold.
- The pinch is its shortcut gesture and works whatever spell is selected.
- **Without a camera:** select `6`, hold left click or `Space`, move the mouse to
  draw the line, and release. The view stands still while drawing.
- If `6` is selected, the open palm does nothing, because a slash needs a pull.
- While pinching, no other spell can start. Opening the fingers after a slash
  does not also cast a fireball.
- If the camera loses the hand during a pull, the slash is cancelled.

### Glow

- Fireball, lightning, slash line, staff tip and sun get a soft glow.
- Grass, buildings and the menu stay sharp and do not glow.
- Screen edges darken only while a slash is being charged.

## Technical Approach

- MediaPipe has no pinch gesture. It is recognised from the distance between the
  thumb and index fingertips, compared with the size of the hand. A closed fist
  must not count as a pinch, so whenever MediaPipe names a gesture, that wins.
- The glow uses the bloom effect that comes with Three.js. No new dependency.
- New file: `src/slash.js` for the pinch, the line and the cut. Pure logic is
  kept apart from drawing, so it can be tested without a browser.

## Success Criteria

- [x] A level slash across a tower drops everything above the line, and leaves
      the part below standing
- [x] A slanted slash cuts at a slant
- [x] One slash can cut two buildings if the line crosses both
- [x] A building the line does not cross is untouched
- [x] A fist, open palm, victory, pointing finger and thumbs up are never taken
      for a pinch, checked with the sample hand photos
- [x] A slash never also casts another spell
- [x] Slash works with the mouse and with the keyboard, without a camera
- [x] Heal restores every cut piece exactly
- [x] At least 30 FPS at 1080p with the camera and glow on
- [x] All 26 existing tests still pass, and the five old spells work as before
- [ ] By hand, by the owner: 8 of 10 slashes are recognised

## Boundaries

- **Always:** keep first person, showing only the hand and staff.
- **Ask first:** changing any of the five existing gestures.
- **Never:** copy models, pictures or sounds from the game in the videos.

## Out of Scope (Deferred)

- Cutting hills: the ground cannot change shape yet, so it needs its own spec
- Purple ball that is charged and splits the ground: same reason
- Black hole that changes the whole world: the most work, so it comes last
- Full body character: the owner chose first person
- Clouds, trees and grass in a new style: only the glow is part of this change
