# Spec Delta: Anime Polish

Status: implemented

Module 10 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Makes trees, flowers, grass,
towers, houses, clouds, sun and moon look more like an anime. Changes the look of
[SPEC-open-world.md](SPEC-open-world.md) and [SPEC-villages.md](SPEC-villages.md).
Everything not named here stays as it is.

## Objective

The owner asked that everything that stands or grows in the world looks like an
anime too, and that models are replaced where that is easy. The manner is that of
Genshin Impact: soft, bright, painted by hand. Nothing is copied from it.

**The moment that matters:** the player opens the game, and the garden with its
two towers looks like a painted picture, not like a pile of blocks.

## Current Behavior

Seen in close pictures of 2026-12-23, the weakest first:

| Thing | What is wrong |
|---|---|
| Two towers | Roof goes up in steps; windows and door are single stones in another colour |
| Two garden houses | Bare boxes: no beams, no frames, no shutters. The village houses are much better |
| All walls and roofs | One flat colour for each piece; light shows through cracks between pieces |
| Flowers | Hardly any stem or leaf to be seen, so they look like stickers on the grass |
| Trees | Good crowns, but trunks are plain tubes without roots, branches or bark |
| Forest floor, meadow | Little between the grass: no mushrooms, clover or small stones |
| Mountains | Grey and flat, look unfinished |
| Clouds | Good far away; the small high ones look torn, and all have the same white |
| Sun | A large white spot that washes out what is near it |

## New Behavior

### 1. Towers and garden houses

- **Towers:** a smooth pointed roof of rows of tiles that curves outwards at the
  bottom, a round-topped door and windows with frames of light stone, a ring of
  small supports under the top, a waving flag.
- **Garden houses:** built from the same parts as the village houses: dark
  beams, window frames, shutters, a door with a frame, a chimney, flower boxes.
- They stay in the same place, with the same size and the same roof colours.

### 2. Painted surfaces

- Wood has grain, stone has soft spots and lighter corners, roofs have rows of
  tiles, plaster has a few brush strokes. Big and simple, never noisy.
- Edges of pieces are a little lighter on the sunny side, as if painted. There are
  **no black lines** round things.
- Walls are a little darker and cooler at the foot, warmer at the top.
- No light shows through cracks of a building that is whole. Where it breaks,
  the pieces look the same as before the break.

### 3. Trees, flowers and ground

- **Trees:** trunks that widen into roots, 2 or 3 branches that reach into the
  crown, painted bark. Crowns lighter and yellower on top, darker and bluer below.
- **Flowers:** real little plants with stem and leaves, in groups, in the same
  places and colours as now.
- **Bushes:** round and full, some with blossoms.
- **New small things:** mushrooms in the forest, clover in the meadow, small
  stones along paths. They can be burnt and cut like flowers, and block nobody.
- **Grass:** calmer close to the player: wider, softer patches of colour, fewer
  hard differences from blade to blade.
- A few petals drift down under blossom trees.

### 4. Sky and distance

- **Mountains:** green feet, bluish rock, light tops, paler with distance.
- **Clouds:** big, round heaps with clean light and shadow sides and a bright
  edge towards the sun; the torn small ones become thin, long brush strokes.
- **Sun:** a clean disc with a soft ring; what is near it keeps its colour.
- **Moon:** keeps its look, with a soft ring too.

## Models

**No new download.** The pack that the owner approved for open-world has what is
needed, and it is still on this computer:

| What | From | License | Kept in the game |
|---|---|---|---|
| Flowers (2 kinds), clover (2), mushrooms (2), bushes (2), small stones, bark picture | [Stylized Nature MegaKit](https://quaternius.itch.io/stylized-nature-megakit), free Standard version, by Quaternius | CC0 | About 1 MB, at most 2 MB |

- **Changed while building:** no model of the pack was added after all. A flower
  of the pack has 300 to 1,700 triangles, and thousands stand near the player. So
  flowers, clover, mushrooms, bushes and small stones are light shapes made in
  code; the blossoms still use the picture from the pack. Nothing more to load.
- **Its whole trees are not used.** They are one solid model of 3,000 to 10,000
  triangles, so they could not be cut, burnt or blown apart piece by piece, and
  2,500 of them would be too slow. Our trees get their bark and their shape as an
  example.
- **Towers and houses stay built in code**, for the same reason.
- A search on 2026-12-23 found no free CC0 pack that is clearly better for this.

## Technical Approach

- **Painted surfaces** come from the shader of the pieces: each piece knows what
  it is made of (wood, stone, plaster, tiles). One picture for all, made in code.
  No new drawing calls.
- **Cracks** are closed by drawing pieces of a whole building slightly larger. The
  physics does not change.
- **Towers and garden houses** use `src/building-parts.js`.
- **Small plants** go through the present way of drawing plants near the player
  in `src/plants.js`, one drawing call for each kind.
- Everything takes light, wetness, snow and night from `src/paint.js`, so all 12
  mixes of time and weather keep working.

## What must not change

- Every tower, house, tree and stone can still be cut, broken, burnt, lifted and
  healed as now. A tower still breaks into at least 30 pieces.
- Places, sizes and paths; all spells, keys and gestures; the girl and her hand.
- Day, night, rain and snow, and what they do.
- Nothing is fetched from another site.

## Testing Strategy

- **Unit:** each building and tree still has pieces that stand on each other, in
  the right number; pieces keep their material when they break, burn and heal; new
  plants grow only where they should, never in water, on paths or in houses; the
  same world on every start.
- **In a real browser:** pictures before and after from the same places: garden,
  tower close up, each village, forest, lake, from the air; by day, in the
  evening, at night, in rain and in snow. Towers and houses cut, burnt and healed.
- **Speed:** old and new by turns, at 1080p with the camera.

## Success Criteria

- [x] The towers have a smooth roof, and a door and windows with frames
- [x] The garden houses look as rich as the village houses
- [x] Wood, stone, plaster and tiles can be told apart from 5 m away
- [x] No light shows through a whole building
- [x] Trunks have roots, branches and bark
- [x] Flowers show stem and leaves from her eyes; mushrooms, clover and small
      stones are there
- [x] Mountains, clouds and sun look painted, in all four times of the day
- [x] All 12 mixes of time and weather still look right
- [x] Everything still breaks, burns and heals; all old tests pass
- [x] At most 3 FPS slower than now at 1080p with the camera (measured with
      explosions: 55.5 before, 53.8 after)
- [x] At most 2 MB more to load; nothing comes from another site
- [ ] By the owner: the world looks like an anime

## Boundaries

- **Always:** keep the license text next to the files; compare with pictures from
  before.
- **Ask first:** any download; more or bigger buildings; going below the speed
  named above.
- **Never:** files, characters or places from Genshin Impact or another game;
  downloaded models for things that must break into pieces.

## Out of Scope (Deferred)

- New villages, new kinds of trees, animals, people
- The girl, her face, clothes and hand: they have their own module
- Magic: done in anime-magic, and new spells come in module 11
- Better water: it already looks right

## Decided without asking

1. No black outlines, because the land in such games has none.
2. No new download, because what is needed is already here.
3. Trees and buildings stay in pieces, because breaking them is the game.
4. Autumn and purple trees from the pack stay out: the land keeps its colours.
