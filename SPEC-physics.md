# Spec Delta: Physics

Status: approved

Module 1 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Changes how things move in
the game described by [SPEC.md](SPEC.md). Everything not mentioned is inherited.

## Objective

Things should break and fall the way they do in real life. A cut tower leans
over and crashes down in one part, its stones hit each other and pile up, and
the house it lands on breaks too.

## Current Behavior

- `src/debris.js` moves every piece by itself: gravity, a bounce on the ground,
  friction. Pieces pass through each other and never pile up.
- The top of a cut tower slides for half a second and then turns into loose bricks.
- Falling pieces do not damage buildings. Only thrown things do.
- Pieces sink in ponds as if there were no water. Loose pieces do not stop the player.
- Grass bends in the wind; trees do not.

## New Behavior

### Breaking and falling

- **Pieces collide** with each other, the ground and standing buildings. They
  pile up, roll down slopes and come to rest.
- **Weight counts.** Stone is heavy, wood lighter, leaves lightest. The same
  blast throws wood further than stone, and near pieces harder than far ones.
- **A cut-off part stays in one piece** while it falls, and breaks up where it
  hits something hard. The cut also pushes and tips it, because a level cut
  alone leaves the top standing in place, as it would in real life.
- **A hard hit breaks what it lands on.** A tower falling on a house breaks the
  house. A light touch does not. A thrown piece uses the same rule.
- A layer that has lost most of its support still collapses, as today.

### Water and wind

- Wood and leaves float on ponds and bob; stone sinks to the bottom.
- Things falling into a pond make a splash and rings that spread. The rings are
  only drawn; they push nothing.
- Trees sway in the wind, and harder near a storm. This is also only drawn.

### Player

- Rubble and buildings stop the player. Low pieces and gentle piles can be
  climbed; steep ones cannot.
- Light pieces are pushed aside when walked into.
- The player can never get stuck: if a healed wall closes around them, they can
  walk out, as today.
- Being knocked over belongs to the wizard-girl module.

### What must not change

- All six spells work by hand and by key, with the same feel and cooldowns.
- Heal puts every piece back exactly. Pieces on their way back touch nothing.
- Fire, soot, cut grass and burnt grass work as before.
- What is broken stays broken until healed.

## Tech Stack

One new dependency: `@dimforge/rapier3d-compat` 0.21 (Apache-2.0, free), a
physics engine that runs in the browser and in Node. It is bundled with the game,
so nothing is fetched from elsewhere while playing. It replaces the rule "no
physics library" in SPEC.md.

Measured on this computer with the real buildings:

| Broken at once | Pieces | Average step | Slowest 5% begin at |
|---|---|---|---|
| 1 tower | 255 | 1.5 ms | 2.3 ms |
| 1 tower, 1 house | 394 | 1.6 ms | 2.9 ms |
| Both towers, both houses | 788 | 3.2 ms | 6.2 ms |

A frame at 60 FPS is 16.7 ms. This was run without graphics or camera, so the
game itself must be measured again. The very first step took 104 ms, so the
engine is warmed up while the start screen is showing.

## Project Structure

```
src/physics.js    → new: the only file that talks to Rapier
src/debris.js     → when things break, burn and heal; movement moves to physics.js
src/slash.js      → what is above the cut; no longer slides it by hand
src/spells.js     → pushes bodies instead of changing velocities
src/player.js     → walking against real shapes
src/world.js      → pond rings
tests/physics.test.js → new
```

## Code Style

As in SPEC.md. Numbers that decide the feel stand at the top of the file:

```js
const GRAVITY = -9.81; // real; the owner wants falling to look real, not strong
const DENSITY = { stone: 2.4, wood: 0.6, leaf: 0.15 }; // water is 1
```

## Testing Strategy

- **Unit (`npm test`):** Rapier runs in Node, so real falls are tested without a
  browser.
- **Browser check:** all six spells by key, screenshots, no log errors, FPS.
- **By eye, by the owner:** does it feel right?

Tests about sliding for half a second, and about pieces moving one by one,
describe behaviour that goes away. They are rewritten for the new behaviour, not
just deleted. All other tests stay as they are.

## Success Criteria

- [ ] Twenty seconds after a tower breaks, some pieces rest on other pieces,
      none is under the ground, and nearly all have stopped moving
- [ ] The top of a cut tower tips at least 45° before it breaks up
- [ ] A tower top that falls on a house breaks at least 10 of its pieces
- [ ] A piece set down gently on a house breaks nothing
- [ ] The same blast moves a wooden piece further than a stone of the same size
- [ ] In a pond, wood ends at the surface and stone at the bottom
- [ ] The player can walk onto a low piece, not through a wall or a high pile
- [ ] Heal brings back a tower that fell on a house, and the house, exactly
- [ ] All six spells still work by key, without errors in the log
- [ ] With both towers and both houses broken at once, 1080p and the camera on:
      never below 30 FPS for longer than a moment, and about 60 once things rest
- [ ] What is cut starts from rest and falls by its own weight: it does not jump,
      and no stone is faster than a free fall from the top
- [ ] A house is wider than high, so its walls fold over instead of tipping
- [ ] By the owner: a falling tower looks and feels real

## Boundaries

- **Always:** keep Rapier behind `physics.js`; run physics in fixed small steps,
  so a slow computer gets the same result.
- **Ask first:** any other dependency; splitting single bricks in two.
- **Never:** holes in the ground; physics on single blades of grass.

## Out of Scope (Deferred)

- Falling over, cloth and hair: wizard-girl
- Staff, golden line, rune circle: hand-slash
- Trees that bend by real physics, water that flows: too slow for what they add
- Jumping: not asked for
