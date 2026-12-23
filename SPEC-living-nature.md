# Spec Delta: Living Nature

Status: implemented

Module 11 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Brings trees, plants and birds
to life, on top of [SPEC-open-world.md](SPEC-open-world.md) and
[SPEC-anime-polish.md](SPEC-anime-polish.md). Lets rain and snow of
[SPEC-day-weather.md](SPEC-day-weather.md) do their work slowly. Everything not named
here stays as it is.

## Objective

The owner says the world is beautiful but stands still like a picture. It should be
alive: things move by themselves, and above all they answer the player.

**The moment that matters:** the player runs through the grass towards an apple tree.
The grass bends under her feet, five parrots fly out of the crown, and when her
fireball hits the tree, apples fall and roll down the hill.

## Current Behavior

- 5 kinds of trees, 2,749 in all, most of similar height. No fruit.
- Leaves only sway. Petals fall under blossom trees, but no leaves anywhere.
- Grass moves in the wind and in the storm spell, but not under her feet.
- Flowers in several colours, few shapes. One kind of bush.
- No animals.
- The whole land gets wet evenly in 12 s and white in 30 s. The owner finds this too
  quick.

## New Behavior

### 1. Trees: dense, many kinds, short and tall

- **Dense crowns** in several full heaps, as in anime, so that hardly any sky shows
  through. Light on top and dark below, as now.
- **13 kinds** instead of 5:

| Kinds | Where |
|---|---|
| Oak, tall tree, pine, birch, blossom (today's, now denser) | as today |
| Apple, orange, mango, plum, with fruit | meadow, near villages and houses |
| Willow with hanging branches, palm with coconuts | at the lakes |
| Maple with red and orange leaves, a few only | light wood |
| Small round tree, 2 to 3 m high | everywhere, mostly between tall ones |

- **Short and tall:** from 2 m to 14 m, mixed in every region with trees.
- **Dense forest:** crowns touch each other, small trees stand between the tall ones.
  About 3,500 trees in all. Paths, villages and the starting place stay open.
- All can be cut, burnt, lifted, blown apart and healed, piece by piece, as now.

### 2. Fruit

- Fruit trees carry 8 to 14 fruits that can be seen from 40 m. They swing a little.
- **They fall** when the tree is hit by magic or cut, and one or two when she runs
  into the trunk. They roll downhill, bounce, and float on water.
- Telekinesis can lift and throw a single fruit. In fire it burns.
- Fallen fruit lies for about a minute, then it is gone. New ones grow on a tree that
  still stands after 3 minutes, or at once with Heal.

### 3. Parrots

- About 35 parrots in small flocks of 3 to 7, in 5 kinds: blue-gold macaw, deep
  blue macaw, white cockatoo with a yellow crest, green lovebird with a pink face, and
  rainbow lorikeet. Each has its own size.
- **By themselves:** they sit in crowns and on roofs, turn their heads, clean their
  feathers, hop, peck at fallen fruit, and fly from tree to tree in a loose flock.
- **They answer:** when she walks within 6 m or runs within 12 m, or magic strikes
  within 40 m, they fly up all at once with quick wings, circle, and settle 40 to 80 m
  away. If she stands still for a while, they may land close to her.
- When she flies slowly, a flock sometimes flies beside her for a few seconds.
- At night and in rain or snow they sit close together in the crowns.
- **Nothing can hurt them.** Magic only frightens them. They block nobody.

### 4. Falling leaves

- Leaves come loose from leafy trees near her, singly in calm air and many in a gust.
  They swing and turn as they fall, in the colours of their tree.
- They lie on the ground for a few seconds, float on water, and **whirl up** when she
  runs through them, when something explodes, and in the storm spell.
- A tree that is hit or cut loses a whole cloud of leaves at once.
- Pines lose a few needles only. The petals of blossom trees stay.

### 5. Grass, flowers and bushes

- **Grass bends away from her feet** and rises again in about 2 seconds, so she leaves
  a short track. Fallen stones and thrown things press it down too.
- An explosion sends a ring through the grass. When she flies low, it parts below her.
- Three kinds of grass instead of one: soft meadow grass, tall grass with ears in some
  patches, fine short grass on hills. None is higher than her knees, except the ears.
- **Flowers:** 4 new shapes (daisy, tulip, bellflower, lavender) next to today's.
  They nod when she passes; an explosion tears off petals.
- **Bushes:** 3 new kinds: with berries, with broad leaves, and low and wide. They
  shake and lose a few leaves when she runs through.

### 6. Rain and snow come slowly

The land changes in patches, never all at once. This replaces the times in
SPEC-day-weather.md:

| | Now | New |
|---|---|---|
| Sky changes, rain or snow begins | 4 s | 15 s; first a few drops or flakes, then more |
| Land gets wet | 12 s | 90 s |
| Land dries | 30 s | 2 min |
| Land turns white | 30 s | 2.5 min |
| Snow melts | 60 s | 3 min |
| Rain or snow lasts, by itself | 1.5 to 3 min | 3 to 5 min |

- **Wet:** single dark spots on ground, roofs and stones, which grow and run together.
  Puddles come last. Open places dry first, puddles last.
- **White:** a thin dusting first, then roofs, stones and tree tops, then patches on the
  ground, which join. In the forest it starts later and stays thinner. It melts in
  patches too, and the grass comes out bit by bit.
- `G` still answers at once: the name is shown and the sky begins to change. The land
  follows slowly. If the weather changes halfway, the land goes on from where it is.
- Rain works on fire as soon as it falls, as now, not only when the land is wet.

## Models

Looked at on 2026-12-23. Only the parrots are downloaded; the owner has agreed to the
download and to their license:

| Thing | Found | Decision |
|---|---|---|
| Style | [Stylized Nature MegaKit](https://quaternius.com/packs/stylizednaturemegakit.html), CC0, already on this computer | It stays the example for every shape and colour |
| Parrots | [Parrots and Tropical Birds](https://vinish.dev/free-3d-models/parrots-and-tropical-birds) by vinish.dev, CC BY 4.0, GLB, about 2.5 MB and 52,000 triangles each; the page names the movements Idle, Walk, Peck, Call, Fly and Glide | Five are used: Blue and Gold Macaw, Hyacinth Macaw, Sulphur Crested Cockatoo, Rosy Faced Lovebird, Rainbow Lorikeet (about 12 MB in all). They are made much lighter first |
| Fruit | [Fruit Pack 01](https://opengameart.org/content/fruit-pack-01), listed as CC0, only as a Blender file | Made in code: fruits are simple round shapes |
| Trees | The pack's trees are whole models, not built in pieces | Stay in pieces, made in code, because they must break |

The leaf pictures of the pack may be used for the new crowns, palms and willows.

**The parrots, step by step.** 35 birds of 52,000 triangles would be far too slow. So
one bird is made lighter and shown in the game before anything else is built on it: at
most 3,000 triangles near her and 500 far away, colours painted like the rest of the
world. If it looks spoilt, the owner sees the picture, and parrots made in code take its
place.

**Credit:** CC BY 4.0 asks for the name of the maker, the license and a note on changes.
They stand in the license file beside the models and, short, on the start page.

## Technical Approach

- `src/tree-kinds.js` (new): the kinds, moved out of `src/trees.js`, which is long
  already. `src/forest.js`: which kind stands where, sizes, small trees in between.
- `src/fruit.js` (new): what hangs, falls, lies and grows again. Hanging fruit is drawn
  with the sleeping trees; only fallen fruit is known to the physics, **40 at most**.
- `src/day.js`: the new times. `src/paint.js`: wetness in spots, dusting before the
  full snow. The unevenness comes from the noise that is there already.
- `public/models/parrots.bin` (new): the five light parrots with only the movements that
  are used, and their license beside it. The large files stay outside the project.
- `src/parrots.js` (new): pure rules for a flock (sit, frightened, fly, settle), easy to
  test. `src/parrot-view.js` (new): all parrots in few drawing
  calls, at most one for each kind and distance; far ones move in fewer steps.
- `src/falling-leaves.js` takes the place of `src/petals.js`: leaves and petals together,
  **200 at most**.
- `src/plants.js`: new kinds as more fields. A small map around her remembers for each
  place how far the grass is pressed down and in which direction; the shader reads it.
- **Speed:** denser crowns probably cost the most. So beyond 60 m a crown is drawn with
  fewer, larger bunches, and small trees deep in the forest are left out beyond 150 m.
  If that is not enough, the number of trees goes down before the crowns get thinner.
- No new library in the game. While it runs, nothing is fetched from another site.

## What must not change

- Spells, keys, gestures, flight, both views; towers, houses, villages and paths.
- The same world on every start. Trees may stand elsewhere than before this module.
- All 12 mixes of time and weather; wet, snowy and burnt plants look right. Fully wet
  and fully white look as they do now; only the way there is new.
- Things sleep until she or magic comes near; asleep and awake they look the same.

## Testing Strategy

- **Unit:** each kind stands on its layers and falls when cut; nothing grows in water, on
  paths or in houses; fruit falls when its tree is hit, never more than 40 lie, it grows
  again; a flock flies up at 6, 12 and 40 m, never lands in water or fire, comes to rest
  again, and cannot be hurt; grass is pressed where she stands and rises again; leaves
  stay below 200; the same world twice; wet and white after the times above, going on
  from halfway when the weather changes.
- **In a real browser:** pictures before and after of garden, forest, lake and hills;
  each new tree whole, cut, burnt and healed; parrots sitting and flying up; the track in
  the grass; by day, at night, in rain and snow; both views and from the air; the land at
  a quarter, half and all of the way to wet and to white, and back.
- **Speed:** old and new by turns at 1080p with the camera: forest, garden, lake, five
  explosions in the forest.

## Success Criteria

- [x] 13 kinds of trees, from 2 to 14 m; about 3,500 trees; in the forest crowns touch
- [x] Hardly any sky shows through a crown from 10 m away, pines apart
- [x] Fruit can be seen from 40 m, falls when the tree is hit, rolls and floats
- [x] Parrots of 5 kinds fly up when she comes near, and settle again
- [x] Their maker is named in the license file and on the start page
- [x] Land gets wet in about 90 s and white in about 2.5 min, in patches, with no jump
- [x] Grass bends under her feet and rises again
- [x] Leaves fall by themselves and whirl up when she runs through them
- [x] 4 new flowers, 3 new bushes, 3 kinds of grass, each in its own places
- [x] Every new tree can be cut, burnt, lifted and healed
- [x] All 12 mixes of time and weather look right; all old tests pass
- [x] At least 45 FPS in normal play in the forest, and 35 in five explosions there, at
      1080p with the camera
- [x] At most 5 MB more to load, parrots included
- [ ] By the owner: the world feels alive, and the parrots are beautiful

Measured on 2026-12-23 at 1080p with the camera: forest 50 to 57 FPS, in rain 47 to 51, in
snow 49 to 52, five explosions in the forest 41 to 47. 1.3 MB more to load.

To keep that speed, two things were added: only plants that really grow at a place are sent
to the graphics chip, and half of the bunches torn off a tree fall apart into single leaves
at once.

## Boundaries

- **Always:** test and picture before each commit; let every new thing answer the player.
- **Ask first:** any other download or license; going below the speed above; other animals.
- **Never:** hurting or killing animals; files, plants or birds from an anime or another
  game; the manner only.

## Out of Scope (Deferred)

- Mountains: module 12, right after this one
- Rivers, fields, vegetables: water-fields. New houses and gardens: living-town
- New kinds of stones: mountains. Storm by itself and fog: storm-fog
- Her wand, clothes and movements: living-girl
- Eating or collecting fruit, taming parrots, other animals, sound, autumn everywhere

## Decided without asking

1. Nature and mountains are two modules, because together they would be too big to test.
   They are built one after the other.
2. Red maples are few, so that the land stays green.
3. Leaves and fruit vanish after a while, because thousands of them would be too slow.
4. The land dries and melts slowly too, not only the other way round.
5. Parrots do not sit on her hat or hand; that would need new movements of the girl.
