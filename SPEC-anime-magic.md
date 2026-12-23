# Spec Delta: Anime Magic

Status: implemented

Module 7 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Draws fire, smoke, fireball
and lightning like the strokes of a fast anime. Everything not mentioned is
inherited from [SPEC.md](SPEC.md) and [SPEC-villages.md](SPEC-villages.md).

## Objective

The land and the girl are soft and bright. The magic should be the opposite:
fast, sharp, with clear edges and few colours, so that it stands out. The owner
asked for lightning that is dynamic, with other branches every time, and that
leaves a mark on the ground.

**The moment that matters:** dive at a log cabin on the broom and strike it with
lightning. A jagged white bolt with branches cracks down, flames with sharp tips
climb up the walls, thick smoke rolls over the trees, and the ground keeps a
black, branched burn.

## Current Behavior

- Fire, smoke, sparks and explosions are soft round dots, in `effects.js`.
- The fireball is a smooth yellow ball with such dots behind it.
- Lightning is two bent tubes from the sky, without branches, gone in 0.3 s.
- A blast blackens the grass in a circle. Lightning leaves the same circle.

## New Behavior

### The look, for all of them

- **Clear edges, no soft dots:** each shape has 2 or 3 flat colours, for example
  white-yellow, orange and dark red for fire.
- **Shapes like brush strokes:** thick in the middle, pointed at the end, along
  the direction they move in.
- **Drawn in jumps:** the shape changes about 12 times a second, as in drawn
  animation. The movement itself stays smooth.
- **They tear apart at the end:** holes grow in them until nothing is left. They
  do not just fade away.
- The brightest parts glow, as magic does today.

### Fireball and explosion

- The ball has a white-hot middle and tongues of flame that lick backwards. It
  pulls a pointed tail of 2 to 4 m behind it.
- **Explosion, in this order:** a short white star with sharp rays, a thin ring
  that races outwards, a ball of fire in 3 colours, and thick smoke. The fire is
  gone after about 0.6 s, the smoke after about 2.5 s.
- In water: a crown of white and blue strokes instead of fire.

### Fire

- Burning things carry tongues of flame with sharp tips, which stand on them and
  lean with the wind and with the storm.
- Big fires look big: over a burning cabin the flames join into a few tall ones.
- A few bright sparks fly up.

### Smoke

- Round, thick puffs in 2 colours, light on the side of the sun, that swell, rise,
  drift with the wind and tear apart.
- Dark over fire, light grey from dust, thin and white over chimneys. The storm
  is made of the same smoke.

### Lightning

- **Different every time:** a jagged main bolt with 5 to 9 branches, which split
  again and get thinner. Straight pieces and hard corners, no curves.
- **It is alive:** the bolt jumps to a new shape 2 or 3 times within 0.4 s and
  then breaks up from top to bottom.
- Small bolts jump from the hit point to up to 4 things nearby. They are only
  drawn and hurt nothing.
- **A mark on the ground:** a black, branched burn of 3 to 5 m that follows the
  shape of the land. It glows blue-white for about 1 s, then stays black. It stays
  until heal is cast there or the page is reloaded. After 40 marks the oldest
  goes.
- On water small bolts run over the surface, and there is no mark. Where it hits a
  building, the pieces turn black as today.

### Comfort

- The whole picture never flashes white, and lightning brightens the land at most
  3 times in a second.

### What must not change

- What the spells do: range, strength, speed, what breaks, what burns and how long.
- Gestures, keys, slash, rune circle, telekinesis and the green lights of heal.
- The look of land, sky, girl and hand.
- All of it works from the air, in first and third person, and in the villages.

## Downloads

None. The search of 2026-12-23 found no free pack that fits and is clearly CC0:

| Found | Why not |
|---|---|
| Unity Labs image sequences (CC0) | Photo-like, not anime |
| PVFX Foundry, Reactorcore, animated fire of OpenGameArt | Pixel art |
| Free Stylized Sprite VFX, lightning packs on itch.io | Licence unclear |

So the strokes are drawn by the graphics card from code. They are then sharp at
every distance, differ every time and need no files.

## Technical Approach

- One small material draws all strokes: a flat piece that turns to the camera,
  with a shape made of noise, cut at a hard edge into 2 or 3 colours. Flames,
  smoke, rays and splashes are settings of it, not separate programs.
- All strokes of one kind are drawn together in one go, with a fixed upper limit.
  When it is reached, the oldest go first.
- Large smoke close to the camera is the expensive part, because it covers much
  of the picture. It gets smaller and thinner there.
- The shape of a bolt is pure logic without pictures: points and branches from a
  random number, so that it can be tested.
- Marks are thin pieces laid on the height of the land. The existing map of burnt
  grass has one point per metre, too coarse for branches; it still burns the grass.
- Every material is drawn once behind the start menu, so that the first fireball
  does not make the game stop for a moment.
- No new dependency.

## Project Structure

```
src/strokes.js   → new: the material and the lists of flames, smoke, rays, sparks
src/lightning.js → new: shape of a bolt, how it jumps and breaks up, marks on the ground
src/effects.js   → puts them together: fireball, explosion, splash, light
src/spells.js    → casts them; what they do stays the same
src/chimney-smoke.js → uses the new smoke
tests/lightning.test.js, tests/strokes.test.js → new
```

## Code Style

As in SPEC.md. A kind of stroke reads like a list of settings:

```js
flame: { colors: ['#fff6c8', '#ff9a2e', '#c4331a'], long: 1.6, tears: 0.5, leans: 1 },
smoke: { colors: ['#8d8791', '#4b4550'], long: 1, tears: 0.8, leans: 0.6 },
```

## Commands

As in SPEC.md: `npm run dev`, `npm test`, `npm run build`.

## Testing Strategy

- **Unit (`npm test`):** a bolt begins in the sky and ends at its target; two bolts
  are never the same; the number of branches and their thickness; marks lie on the
  land, never in water, go away with heal, and number at most 40; lists of strokes
  never grow past their limit; the light brightens at most 3 times a second. All
  tests of today still pass, because the spells do the same as before.
- **In the browser:** pictures of each spell in several moments, by day, over
  grass, forest, water and a village, in first and third person.
- **Speed:** measured with the camera at 1080p against the version before, taking
  turns in the same minutes.
- **By the owner:** does it feel like an anime?

## Boundaries

- **Always:** keep what the spells do; test first; measure before and after.
- **Ask first:** any download or new dependency; any change to range or strength.
- **Never:** copy effects or files from Genshin Impact or any other game or film;
  make the whole picture flash.

## Success Criteria

- [x] No soft round dots are left in fire, smoke, fireball, explosion and lightning
- [x] 20 bolts in a row all differ, and each has at least 5 branches
- [x] Lightning leaves a branched mark that follows the land and goes with heal
- [x] Flames stand on what burns, and a burning cabin has tall ones
- [x] The light brightens at most 3 times a second; the picture never turns white
- [x] Range, strength and burning are the same as before; all old tests pass
- [x] The first fireball and the first bolt take no picture longer than 35 ms
- [x] About 60 FPS at 1080p with the camera in calm; an explosion, a burning cabin
      and the storm are no slower than before
- [x] Nothing is fetched from another site
- [ ] By the owner: the magic looks fast, sharp and like an anime

## Out of Scope (Deferred)

- New looks for telekinesis and heal, and round spell icons: ui
- Ice, black hole, purple ball: new-spells
- Holes in the ground, sound, rain and thunder clouds

## Decided

1. The mark stays until heal.
2. Of the storm only the smoke is new, not its shape.
3. The light of an explosion was dimmed: the old one turned the whole picture
   white for a moment.
