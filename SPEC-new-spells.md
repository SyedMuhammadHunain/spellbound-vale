# Spec Delta: New Spells

Status: proposed

Module 17 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md), the last one of V2. It waits
until modules 11 to 16 are built; then it is read again, because of the wand. Adds
three spells to the six of [SPEC.md](SPEC.md). Everything not named here stays as
it is.

## Objective

The owner asked for nine spells, as in the video: the six old ones, and ice, a
black hole and a purple ball. Each of the three must do something that no other
spell does, not be a fireball in another colour.

| Key | Spell | What only it does |
|---|---|---|
| `7` | Baraf (ice) | Holds things still, and makes them break like glass |
| `8` | Black hole | Pulls everything near into one point, where it vanishes |
| `9` | Jamni gola (purple ball) | Goes straight through everything and leaves nothing in its way |

**The moment that matters:** the player freezes a tower, throws a fireball at it,
and the blue tower bursts like glass.

## Current Behavior

- Six spells, keys `1` to `6`, six round icons. The row was built with room for
  nine.
- An open palm casts the chosen spell. Four other signs of the hand cast their own
  spell at once, whatever is chosen.
- Pieces can already be loosened, joined, burnt, made to vanish, and healed.
  Nothing can be frozen.

## New Behavior

### 1. Baraf: `7`

- A sharp, light blue splinter flies from the palm to the aimed point, faster than
  the fireball (about 50 m/s).
- Where it hits, everything within 5 m freezes in half a second: it turns icy blue
  with a white edge, and ice spikes grow out of the ground around it. A tree or a
  stone freezes as a whole, a building only within the 5 m.
- **Frozen things** do not burn, do not sway and stand still. Fire on them goes
  out. Grass and flowers there become white.
- **The next hit breaks them like glass.** Fireball, lightning, slash, purple ball
  or a thrown thing turns every frozen piece it reaches into shining splinters. The
  pieces are gone, and what stood on them falls.
- Loose pieces that are frozen in the air fall down and break on the ground.
- After 25 seconds the ice melts, and all is as it was before.
- On water it makes rings and spray only. Lakes do not freeze.
- Ready again after 1.5 seconds.

### 2. Black hole: `8`

- A black ball with a thin, glowing ring round it opens 6 m above the aimed point,
  or in front of the thing that is aimed at. It stays for 5 seconds.
- For that time the world becomes a little darker, and light strokes run
  into the hole in a spiral.
- It pulls everything within 15 m: first loose pieces, leaves and dust, then it
  tears trees out and buildings apart, from the nearest piece outwards.
- What reaches the ball becomes long and thin, and vanishes.
- Grass and trees around lean towards it. Fire near it goes out.
- At the end it closes to a point, with one ring of light. Pieces still in the air
  fall down.
- It does not pull the player.
- Ready again after 10 seconds. There is never more than one.

### 3. Jamni gola: `9`

- For 1 second a purple ball grows in front of the hand, with dark lightning round
  it. Meanwhile the world turns purple, as with the slash.
- Then it flies where the player looks at that moment: 5 m wide, 18 m/s, up to 90 m
  far. The world gets its colours back while it flies.
- **Nothing stops it.** Every piece it touches is gone. A tower keeps a round hole,
  and falls if too little is left to hold it.
- It never goes into the ground: where the land rises, it rolls up over it.
- On the land it leaves a dark, burnt track with a purple glow that fades in 4
  seconds. On water it leaves a wake of rings and spray.
- At the end it bursts in a silent ring of light that breaks nothing.
- Ready again after 10 seconds.

### 4. Casting them

| Spell | With the hand | With mouse and keyboard |
|---|---|---|
| Baraf | Choose it, then open palm; or at any time thumb, index and little finger up | `7`, then click or `Space` |
| Black hole | Choose it, then open palm; or at any time thumb down | `8`, then click or `Space` |
| Jamni gola | Choose it, then open palm | `9`, then click or `Space` |

- Both new signs are already known by the hand reader, so nothing new is loaded.
  There is no third free sign for the purple ball.
- Three new icons, drawn in code in the style of the others. New hints in Roman
  Urdu, for hand and for keys. Wheel and number keys reach all nine.

### 5. With the other spells

- **Heal** brings back everything: shattered, swallowed and erased pieces too. It
  also melts ice.
- Telekinesis can lift frozen things; when they are thrown, they break like glass
  where they land.
- The storm can tear out frozen pieces, and they break on the ground.
- Two of the new spells may run at the same time. The black hole can swallow a
  flying splinter or fireball, but not the purple ball.

### 6. Look

Fast, sharp strokes as in anime-magic. Dark and light parts are clear, not fog. All
three can be told apart at once, by day, by night, in rain and in snow, in both
views. In third person the girl raises her arm as for the other spells.

## Technical Approach

- `src/ice.js`, `src/black-hole.js`, `src/purple-ball.js` (new): one spell each,
  because `src/spells.js` is long already. `spells.js` starts and updates them.
- `src/debris.js`: a piece gets the number `frozen` (seconds left), and two small
  functions: `shatter` and `vanish`. A vanished piece is treated like one that has
  burnt away, which heal can already bring back.
- `src/physics.js` stays as it is, apart from telling when a frozen piece hits the
  ground.
- Pieces turn blue in the present shader of the pieces, by a number for each one.
  No new material, no new drawing call for each thing.
- `src/strokes.js`, `src/effects.js`: new strokes for splinters, spikes, the spiral
  and the track. The purple world is the one of the slash.
- `src/gestures.js`, `src/icons.js`: three entries each.
- **Limit for speed:** the black hole tears off at most 12 pieces in each picture,
  and at most 300 splinters are drawn at once. Sleeping things wake only when the
  spell reaches them.
- No library, no model, no picture and no download.

## What must not change

- The six old spells, their keys, signs, cooldowns and effects.
- An open palm still casts the chosen spell; opening the hand after a throw or a
  pinch still casts nothing.
- Places and looks of the world; day, weather, flight, both views.
- Nothing is fetched from another site; video never leaves the computer.

## Testing Strategy

- **Unit:** frozen pieces do not burn, shatter at the next hit and thaw after 25 s;
  the black hole swallows what is near, nothing beyond 15 m, and is gone after 5 s;
  the purple ball erases a tunnel, leaves pieces beside it, follows rising land and
  ends at 90 m; a tower with too little left falls; heal brings back every piece;
  both new signs cast the right spell; all nine have icon, name and hints.
- **In a real browser:** each spell on a tower, a village house, the forest, open
  land and a lake; by day, at night, in rain and snow; both views; from the air;
  all three one after the other.
- **Speed:** each new spell against the storm in the same place, by turns, at 1080p
  with the camera.
- **By the owner:** the two new signs in front of the real webcam.

## Success Criteria

- [ ] `7`, `8` and `9` work by key and by open palm; two of them by their own sign
- [ ] A frozen tower bursts like glass at the next hit, and thaws if nothing hits it
- [ ] The black hole swallows most of a garden house in its 5 seconds
- [ ] The purple ball goes through two things in a row and leaves a track
- [ ] Heal brings back everything that the three destroyed
- [ ] The three look different from each other and from the old six, in every light
- [ ] The row with nine icons takes at most half the width at 1280×720
- [ ] None is more than 3 FPS slower than the storm; a calm world is not slower
- [ ] All old tests pass
- [ ] By the owner: 8 of 10 signs are recognised for each of the two new signs
- [ ] By the owner: the three spells are fun and look like an anime

## Boundaries

- **Always:** keep every spell usable without a camera; let heal bring back
  everything.
- **Ask first:** any download or library; changing an old spell; harm to the player.
- **Never:** names, signs or pictures from an anime or another game; the manner only.

## Out of Scope (Deferred)

- Holes, trenches or cracks in the ground: the land cannot be changed in V2
- Frozen lakes and walking on ice: not in V2 either
- The whole world turning into a black hole, and a sky that breaks like glass, as in
  the video: a scene of its own
- Two-handed spells, combined spells, sound
- Making old spells stronger

## Decided without asking

1. Nobody has to hold the button for the purple ball: it grows for 1 second and flies
   by itself. This is easier for the hand reader.
2. The black hole does not pull the player, because she cannot die and would only
   be stuck.
3. The purple ball can still be aimed while it grows.
4. Swallowed and erased things stay gone until they are healed or the page is
   reloaded, like everything else that breaks.

## Open Questions

1. Are the two new signs right: thumb, index and little finger up for ice, thumb
   down for the black hole? Without them, all three spells are cast with the open
   palm after choosing.
