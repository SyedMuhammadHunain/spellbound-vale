# Spec: Wizard Hands — V1

Status: approved, as changed by SPEC-green-garden.md and SPEC-spell-menu.md

## Objective

A first-person 3D wizard game in the browser. The webcam sees the player's real
hand, a wizard hand holding a staff copies it on screen, and hand gestures cast
magic that destroys or repairs the world.

**User:** the project owner, playing on their own laptop.

**The moment that matters:** within 30 seconds of turning on the camera, the
player pushes an open palm forward, a fireball leaves the staff, and the tower
ahead breaks into pieces.

### Assumptions

1. "Real world" means a **realistic-looking** world, not a map of a real place.
2. The player sees only a hand, sleeve and staff, never a full body.
3. One hand is enough for every spell. This keeps detection simple and reliable.
4. Telekinesis replaces shield, because V1 has nothing to be shielded from.
5. Models are built in code from simple shapes. No downloads are required.

### World

One small island: grass, water, sky, sun with shadows, about 60 trees,
6 houses and 3 towers. What breaks stays broken until it is healed or the
page is reloaded.

### Spells

| Gesture | Spell | Effect | Test key |
|---|---|---|---|
| Open palm | Fireball | Flies forward, explodes, breaks buildings, burns trees | `1` |
| Victory sign | Lightning | Strikes the aimed point from the sky | `2` |
| Closed fist (hold) | Telekinesis | Lifts the aimed piece or tree; opening the hand throws it | `3` |
| Pointing up | Storm | Tornado that pulls in loose pieces and trees | `4` |
| Thumbs up | Heal | Rebuilds the nearest broken building, or grows a tree | `5` |

A gesture must be held briefly (about 0.2 s) before it casts, and each spell has
a short cooldown. Opening the hand to throw must not also cast a fireball.

### Controls

`WASD` to walk, mouse to look and aim, hand to cast. Every spell also has a
keyboard key, so the game works without a camera.

## Tech Stack

- JavaScript (ES modules), no framework, no TypeScript
- Vite 8: dev server and build
- Three.js 0.188: 3D rendering
- `@mediapipe/tasks-vision` 1.5: hand tracking and built-in gesture recognition
- No physics library: pieces use simple gravity, bounce and friction code
- Node 26 and its built-in test runner

The MediaPipe model and WASM files are served from `public/`, so nothing is
fetched from a third party while playing.

## Commands

```
Install: npm install
Dev:     npm run dev
Test:    npm test
Build:   npm run build
Preview: npm run preview
```

## Project Structure

```
index.html        → canvas, start button, small spell list
src/main.js       → scene setup and game loop
src/world.js      → island, sky, sun, trees, houses, towers
src/player.js     → walking, looking, on-screen hand and staff
src/hand.js       → webcam and MediaPipe → current gesture
src/gestures.js   → pure logic: hold time, cooldown, gesture → spell
src/spells.js     → the five spells and their effects
src/debris.js     → breaking, falling pieces, rebuilding
public/           → MediaPipe model and WASM files
tests/            → unit tests for the pure logic
```

## Code Style

Small plain functions, clear names, few classes, comments only for the
non-obvious. Tunable numbers sit at the top of each file.

```js
const GRAVITY = -20;
const BOUNCE = 0.3;

export function updatePiece(piece, dt) {
  piece.velocity.y += GRAVITY * dt;
  piece.position.addScaledVector(piece.velocity, dt);

  if (piece.position.y < piece.radius) {
    piece.position.y = piece.radius;
    piece.velocity.y *= -BOUNCE;
  }
}
```

## Testing Strategy

- **Unit (`npm test`):** gesture hold and cooldown, gesture → spell mapping,
  falling pieces, break and rebuild.
- **Browser check:** load the game, cast all five spells by key, confirm no
  console errors, and take screenshots.
- **By hand, by the owner:** real webcam gestures. These cannot be verified
  automatically, because they need a real hand in front of the camera.

## Boundaries

- **Always:** keep video on the player's computer; keep every spell usable from
  the keyboard; run tests before calling a step done.
- **Ask first:** adding a dependency; downloading third-party models; growing
  the world beyond the one island.
- **Never:** record, save or upload camera video; call paid APIs; use assets
  without a clear free license.

## Success Criteria

- [ ] Camera on → fireball → collapsing tower is possible within 30 seconds
- [ ] All five spells work by gesture and by key
- [ ] The on-screen hand follows the real hand's position and finger pose
- [ ] A fireball breaks a tower into at least 30 separately moving pieces
- [ ] Broken buildings stay broken; Heal rebuilds them
- [ ] At least 30 FPS at 1080p on the owner's laptop with the camera on
- [ ] If the camera is denied or missing, the game says so and keys still work
- [ ] No network request leaves the computer while playing

## Out of Scope (Deferred)

- People and their fear or respect: the owner asked to leave them out for now
- Monsters and combat, including the shield spell: same reason
- AI-driven story: comes after people exist
- Large open world: the magic has to feel good first
- Maps of real places: a separate game idea
- Two-handed spells, sound, mobile, multiplayer, saved progress

## Open Questions

1. Does "real world" mean realistic-looking (assumed), or a real location?
2. Are models built in code good enough for V1, or should free CC0 models be used?
