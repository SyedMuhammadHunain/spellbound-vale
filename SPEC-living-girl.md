# Spec Delta: Living Girl

Status: implemented

Module 13 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). A magic wand, better clothes over a
body that never shows through, slow walk and fast run, new movements, a livelier glow, and
nicer spell icons. Builds on [SPEC-wizard-girl.md](SPEC-wizard-girl.md) and
[SPEC-ui.md](SPEC-ui.md). Everything not named here stays as it is.

## Objective

The world is alive now, and the girl who walks through it should be too. The owner asked for
a wand in her hand, for clothes and a body that are right, for walking slowly and running
fast, for more movements, for more life in the glow at the finger, and for better icons.

**The moment that matters:** the player presses `V` and only looks at her. She breathes, her
robe moves in the wind, small lights rise from the tip of her wand. They run: the robe flies
behind her and no leg comes through it. They stop, and she catches her balance.

## Current Behavior

Seen in the game on 2026-12-23:

- **Running, a leg and a boot come through the robe,** and its hem folds into sharp corners.
- The robe is one plain purple cone with a golden line. No folds, no second cloth.
- Five clips: stand, walk, jog, run, crouch. Standing, she repeats one movement for ever.
- 6 m/s, or 11 with `Shift`. There is no slow walk.
- Bare hand; one small still light at the fingertip, in the colour of the spell.
- Six round icons, drawn flat in two or three colours, about 40 pixels wide.

## New Behavior

### 1. The wand

- About 35 cm of dark, slightly bent wood with a golden ring and a small crystal at its tip,
  in **both views**, in her right hand. Made in code.
- **Every spell but Slash comes from its tip,** the fireball too. Each has its own short
  move: a thrust, a strike down from above, a lift, a circle, a soft wave.
- With a webcam the wand follows the place and the turn of the player's hand. The fingers
  stay closed around it. The gestures stay as they are: an open palm still throws a fireball.
- **For Slash it makes way:** with `6`, or as soon as a pinch is seen, it dissolves into
  sparks within 0.2 s, and the bare hand copies the player's fingers as today. Afterwards it
  comes back the same way.
- When she is thrown over she keeps hold of it. On the broom it stays in her right hand.

### 2. Clothes and body

- **Nothing pokes through:** no leg, boot, arm or hair through robe, sleeves, cape or hat,
  in any movement: standing, walking, running, sideways, backwards, up a slope, flying,
  sitting on the broom, falling, getting up, in the storm.
- The robe keeps soft round folds and never crumples into corners.
- **Better clothes, the same person:** purple and gold stay. New: folds, a lighter inner
  skirt that shows as she runs, a collar, a sash with loose ends, a pattern in gold along
  hem and sleeves, a clasp at the cape. Hat, belt and boots get finer edges.
- **Body:** shoulders, neck, arms and hands in good proportion, no gaps between head, neck
  and collar. Under the robe she wears trousers and boots, so she is fully dressed from
  every side, also when flying.
- In rain her clothes get darker and hang heavier; in snow a little white lies on hat and
  shoulders until she runs. Both slowly, as on the land.

### 3. Slow walk and fast run

| Key | Pace | Speed |
|---|---|---|
| `C`, switches on and off | Slow walk, calm steps | about 1.6 m/s |
| `WASD` | Light run, as today | 6 m/s |
| `Shift` | Run | 11 m/s, as today |
| `Shift` held for 1.5 s | Fast run: she leans forward, arms back, wind lines, dust or drops behind her feet | rises softly to 14 m/s |

- She speeds up and slows down softly, within about 0.25 s, but answers a key at once.
- Her feet do not slip at any of these speeds. `Shift` ends the slow walk.

### 4. New movements

- **By themselves, standing:** breathing, shifting her weight, and every 8 to 15 s one of:
  looking around, setting her hat right, turning the wand in her fingers, stroking her hair.
  Any key ends it at once.
- **As an answer:** she holds her hat in the storm, looks up as rain begins, rubs her arms in
  snow, follows a parrot with her eyes, turns her face away from a near blast.
- **Between movements:** a lean into turns, a short slide of the feet after a fast run, bent
  knees when she lands from the air.
- In deep water she lifts her arms a little; behind the waterfall she looks up at it.
- Eyes and mouth go along: she blinks, looks where she aims, is glad when a spell works.

### 5. The glow

- At the tip of the wand, or at the finger while the wand is away.
- It breathes, and small sparks rise and drift with the wind. A move of the hand leaves a
  short trail of light.
- **Each spell has its own:** small flames, thin blue lightning, purple rings, turning wisps
  of wind, tiny leaves, golden glitter. It grows before a cast and is dim while the spell
  is not ready.
- Brighter at night, never so bright that it hides the aiming point.

### 6. The icons

- All six drawn again: rounded shapes with light and shadow, a clear outline, in one style
  with the painted world. Still small pictures in code, made by us.
- The chosen one moves a little (flame flickers, wisps turn), the others are still. The ring
  shows the cooldown as today and gives a short flash when the spell is ready.
- Same place, order and keys. They stay readable over bright sky, snow and night.

## Models and downloads

| What | From | License | Size | Decision |
|---|---|---|---|---|
| Universal Animation Library [Standard], `Universal Animation Library[Standard].zip` | [Quaternius, itch.io](https://quaternius.itch.io/universal-animation-library) | CC0 | 15 MB | **Asked in this spec.** Her five clips come from it, but the file is no longer on this computer |
| Body, face, hair | already in the game | CC0 | 1 MB | They stay |
| Wand, clothes, icons, glow | made in code | — | — | |

- The page promises 45 free movements but does not name them. The first task opens the file
  and lists what fits. What is missing is made in code from her bones, as sitting on the
  broom was.
- Only clips that are used go into the game: **at most 1 MB more to load.**
- If the owner does not want the download, all new movements are made in code. That works,
  but they will look a little simpler.

## Technical Approach

- `src/wand.js` (new): the wand, how it is held, appears and dissolves, and where its tip is.
  It gives the same `fingertip` that spells and effects use today, so they hardly change.
- `src/tip-glow.js` (new): the glow, sparks and trail. One draw call for each kind of part.
- `src/girl-moves.js` (new): which movement she makes now, as plain rules without drawing.
- `girl-clothes.js`: the robe is held away from her legs by round shapes that follow thighs,
  knees, calves and boots, checked between rings too, not only at them. Trousers and robe
  are cut so that a leg is not drawn where the robe covers it fully. This is the riskiest
  part and comes first.
- `player.js` gets the paces; `icons.js` the new pictures; `style.css` their movement.
- No new library. While it runs, nothing is fetched from another site.

## What must not change

- All spells: what they break, how far they reach, their cooldowns. All gestures and keys;
  `C` is the only new key.
- The slash, exactly: bare hand, pinch, golden line, purple world.
- First person: aiming and the feel of the hand. The view does not swing more when running.
- Who she is: face, hair, hat and colours are recognised at once.
- World, weather, physics, villages, parrots; how she is thrown over and gets up.

## Testing Strategy

- **Unit:** for each movement and each of many moments in it, no point of legs, boots or arms
  lies outside the cloth that should cover it; the paces and how softly they change; feet do
  not slip; no idle movement while she moves or casts; the wand is away during a slash and
  back after it; spells start at its tip.
- **In a real browser:** pictures before and after from behind, the side, the front and near
  the ground; standing, all four paces, sideways, backwards, slope, air, broom, storm, fall;
  each spell in both views; icons at real size over sky, snow and night.
- **Webcam:** the recorded hand pictures of the tests; the owner tries the real camera.
- **Speed:** old and new by turns, 1080p with the camera, third person, garden and forest.

## Success Criteria

- [x] In 300 pictures of her in all movements, no body part comes through her clothes
  (none in 370 pictures of standing, all paces, flying, casting and getting up; in 32 hard
  throws a leg still shows for a moment in 4 of 736 pictures, before this module in 135)
- [x] The wand is in her hand in both views, and five spells come from its tip
- [x] Slash works as before, with a bare hand, and the wand comes back
- [x] Four paces; her feet do not slip; changes between them are soft
- [x] At least four movements while standing and four answers to the world
- [x] The glow differs for each of the six spells and follows the hand
- [x] Six new icons, easy to tell apart at 40 pixels
- [x] At least 45 FPS in normal play at 1080p with the camera
- [x] At most 1 MB more to load; all 539 old tests pass

## Boundaries

As in SPEC.md, and:

- **Always:** she is an adult and fully dressed, from every side and in every movement.
- **Ask first:** any file other than the one in the table; any other new key.
- **Never:** clothes, wand or movements copied from a game, film or series.

## Decided without asking

Please say so if one of these is wrong:

1. **The slow walk is on `C`,** not `Ctrl`: `Ctrl` with `W` would close the browser tab.
2. **`WASD` alone stays the light run.** The land is 1 km wide, walking would be too slow.
3. **With the wand her fingers do not copy the player's fingers,** only the hand's place and
   turn. Otherwise it would fall out of an open hand. For Slash they copy them as before.
4. Purple and gold stay; she keeps one set of clothes.

## Out of Scope (Deferred)

- Jumping, climbing, swimming: `Space` casts spells, and nobody asked for them
- Choosing clothes, hair or wands; other characters, which come after module 17
- Spells `7` to `9`: module 17
- Sound
