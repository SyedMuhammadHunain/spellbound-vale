# Spec Delta: New Spells

Status: built; the signs with a real webcam and the owner's own look are open

Module 17 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Adds three spells to the six of
[SPEC.md](SPEC.md). Written before modules 11 to 14 were built; read again on 2026-12-24
against today's game, with its wand, fields, moving water, fruit, parrots and sleeping
buildings. Everything not named here stays as it is.

## Objective

The owner asked for nine spells, as in the video: the six old ones, and ice, a black hole
and a purple ball. Each of the three must do something that no other spell does, not be a
fireball in another colour.

| Key | Spell | What only it does |
|---|---|---|
| `7` | Baraf (ice) | Holds things still, and makes them break like glass |
| `8` | Black hole | Pulls everything near into one point, where it vanishes |
| `9` | Jamni gola (purple ball) | Goes straight through everything and leaves nothing in its way |

**The moment that matters:** the player freezes a tower, throws a fireball at it, and the
blue tower bursts like glass.

## Current Behavior

Read in the code, and tried, on 2026-12-24:

- Six spells, keys `1` to `6`, six painted round icons. The row makes one icon for each
  spell in the list; nine of them are 494 px wide.
- An open palm casts the chosen spell. Four other signs cast their own spell at once. A pinch
  is a slash. After a pinch, an open palm is ignored for 1 second; other signs are not.
- Five spells leave the tip of the wand. Each has its own glow there and its own short move.
  For the slash the wand dissolves. The arm goes up for 0.8 s.
- Pieces can be loosened, joined, burnt and healed. Nothing can be frozen, and nothing can
  vanish: burnt leaves only shrink until they cannot be seen.
- Trees, stones and buildings sleep as cheap copies and wake when magic comes near. A tower
  has 345 pieces, a village house about 240, the densest forest 409 within 15 m, the densest
  village place 1,389.
- Grass, trees, leaves, lilies, ripe vegetables, butterflies, parrots, waterfall and the girl
  all answer one whirlwind, that of the storm spell.
- The purple world of the slash turns all but gold into purple.

### The two new signs

The hand model that the game loads (`gesture_recognizer.task`) knows 7 signs. The game uses 5 of
them. The two free ones are exactly the wished ones: `ILoveYou` (thumb, index and little
finger up) and `Thumb_Down`. Tried with this very model:

| Shown | What the model said |
|---|---|
| Photo of a thumb up, turned over | `Thumb_Down`, sure by 0.90 and 0.95 |
| Drawn hand, thumb down, from both sides | `Thumb_Down` when the thumb points well down; mostly `None` when it is askew |
| Drawn hand, ice sign, palm to the camera | `ILoveYou` in 11 of 15 views, `None` in the others |
| Ice sign with half-bent fingers, palm to the camera | `ILoveYou` in 9 of 15 views, else `None` |
| Index and little finger up, **thumb folded in** | Mostly `None`, but `Pointing_Up` in 4 of 30 views, which is the storm |

- Neither new sign was ever taken for an open palm or for a pinch, and no photo of an old sign,
  held the right way up, was taken for a new one.
- So the thumb must stick out clearly for ice; the hint says so.
- There was no photo of a real hand with the ice sign. Only the owner's webcam can show how
  well it works.

## New Behavior

### 1. Baraf: `7`

- A sharp, light blue splinter flies from the tip of the wand to the aimed point, faster than
  the fireball (50 m/s against 38).
- Where it hits, everything within 5 m freezes in half a second: it turns icy blue, small
  white crystals sit on it, and ice spikes grow out of the ground around it. A tree or a stone
  freezes as a whole, a building only within the 5 m. Grass, flowers and field plants there
  turn white.
- **Frozen things** do not burn, sway or turn. Fire on them goes out. Sails, cloths and the
  bucket of a well stop.
- **The next hit breaks them like glass:** fireball, lightning, slash, purple ball, or a thrown
  or falling thing. A crack runs through all that is frozen on that thing within about half a
  second, and it bursts into shining splinters. Those pieces are gone, and what stood on them
  falls.
- Frozen pieces that fall break on the ground.
- After 25 seconds the ice melts, and all is as it was, soot and burnt places too.
- At most 6 places are frozen at once; a seventh lets the oldest melt.
- On water it makes rings and spray only. Lakes do not freeze.
- Ready again after 1.5 seconds.

### 2. Black hole: `8`

- A black ball with a thin, glowing ring opens 6 m above the aimed ground, or just in front of
  the thing that is aimed at, never nearer to her than 6 m. It stays for 5 seconds.
- The edge of the picture gets softly darker, and light strokes run into the hole in a spiral.
- It pulls everything within 15 m; this reach grows from the middle outwards in the first
  1.5 s. First come loose pieces, leaves and dust, then buildings and trees come apart, from
  the nearest piece outwards.
- What reaches the ball becomes long and thin, and vanishes.
- Grass, crops and crowns around it bend in a whirl. Fire within 8 m goes out.
- At the end it closes to a point, with one ring of light. Pieces still in the air fall down.
- It does not pull her, nor what she holds with telekinesis. Flying rubble can knock her over
  in third person, as in the storm.
- Ready again after 10 seconds. There is never more than one.

### 3. Jamni gola: `9`

- For 1 second a purple ball grows before the wand, with dark lightning round it, up to about
  1.2 m, so that she still sees where she aims. Meanwhile the world turns purple, softly, as
  with the slash; the ball itself stays bright.
- Then it flies where the player looks at that moment, swells to 5 m within the first few
  metres, and goes 18 m/s, up to 90 m far. The world gets its colours back.
- **Nothing stops it.** Every piece it touches is gone. A house keeps a round hole. A tower is
  only 7 m wide, so it mostly loses its top as well.
- It never goes into the ground: where the land rises, it rolls up over it.
- On land it leaves a dark, burnt track with a purple glow that fades in 4 seconds. On water it
  leaves a wake of rings and spray.
- At the end it bursts in a silent ring of light that breaks nothing.
- Ready again after 10 seconds.

### 4. What each does to the world

| | Baraf | Black hole | Jamni gola | Heal brings back |
|---|---|---|---|---|
| **Houses, towers, bridges, wells** | Freeze within 5 m, burst at the next hit | Come apart and are swallowed | A tunnel; what loses its hold falls | Every piece, one building for each cast |
| **Trees, stones** | Freeze whole, burst | Leaves first, then wood; stones too | What it touches is gone, the rest falls | Yes, one for each cast |
| **The fixed rocks at the waterfall** | Nothing | Nothing | Goes through, they stay | Not needed |
| **Grass, flowers** | White for 25 s | Bend in a whirl | Burnt track | Yes, and ice melts |
| **Fields** | White; do not burn. The next blast breaks the plants off low | Ripe vegetables are pulled out and swallowed | Plants in the track are gone. No field fire starts | They grow again from small |
| **Loose wood, rubble, lying fruit and vegetables** | Freeze, break when they fall or are hit | Swallowed first | Gone | Rubble yes. Fruit and vegetables grow anew on their plants |
| **Hanging fruit** | Stays; falls when its tree bursts | Falls when its bunch goes | As black hole | New fruit |
| **Fallen leaves, petals** | Nothing | Whirl up and vanish in it | Blown aside | Not needed |
| **Lakes, river, canal** | Rings and spray, no ice | A turning column of water, round waves | Wake, spray, round waves | Not needed |
| **Lilies, boats** | Lilies are pushed; a boat freezes like wood | Lilies drift, boats are swallowed | Lilies are pushed, boats gone where touched | Boats |
| **Waterfall** | Splash | Bends towards it, as in the storm | A hole that closes again | Not needed |
| **Fire** | Goes out | Goes out within 8 m | Goes out with what is gone | Heals what is burnt, as today |
| **Snow, rain** | The ice is bluer than snow; rain changes nothing | Nothing | The track is dark in the snow, which covers it again | Heal closes the track |
| **Parrots, butterflies** | Fly up, unhurt | Fly up, are never pulled | Fly up, unhurt | Not needed |
| **Her** | Nothing | Is not pulled; holds her hat | Nothing | Not needed |

### 5. Casting them

| Spell | With the hand | With mouse and keyboard |
|---|---|---|
| Baraf | Choose it, then open palm; or at any time thumb, index and little finger up | `7`, then click or `Space` |
| Black hole | Choose it, then open palm; or at any time thumb down | `8`, then click or `Space` |
| Jamni gola | Choose it, then open palm | `9`, then click or `Space` |

- There is no third free sign for the purple ball.
- **Slash and palm stay safe:** the two new signs must be held for 0.35 s, not 0.2, and count for
  nothing for 1 second after a pinch or a throw. A palm that opens by way of a new sign after a
  throw casts nothing either. All old signs keep their times.
- Wheel, number keys and clicks reach all nine.

| Hint | Camera | Keys |
|---|---|---|
| Baraf | Angootha, pehli aur chhoti ungli kholo | Click ya Space |
| Black hole | Angootha neeche karo | Click ya Space |
| Jamni gola | Khuli hatheli dikhao | Click ya Space |
| while the ball grows | Nishana lagao, gola chhootne wala hai | the same |

- The start page says `1`–`9` instead of `1`–`6`.

### 6. Wand, glow and icons

- All three leave the tip of the wand. The wand stays in her hand; only the slash wants it away.

| | Colour | Glow at the tip | Move of the wand |
|---|---|---|---|
| Baraf | pale ice blue `#a8f0ff` | small six-armed crystals that sink | a short flick from the side |
| Black hole | black with a warm red ring `#ff6a5a` | specks that run into the tip in a spiral | drawn back towards her, then held |
| Jamni gola | deep pink-violet `#e04bff` | small round balls that swell | slowly up while it grows, then a wide thrust |

- Lightning is a deeper blue, telekinesis a cooler purple with rings: they must not be mixed up.
- Three painted icons in the style of the others; the chosen one moves.
- In third person she raises her arm as for the other spells, and keeps it up while the ball
  grows. If she is knocked over in that second, the ball flies off at once.

### 7. With the other spells

- **Heal** works as today: each cast brings back one thing and the plants round it. It also
  melts ice. Shattered, swallowed and erased pieces come back like burnt ones.
- Telekinesis lifts frozen things; thrown, they break like glass where they land.
- The storm can tear out frozen pieces, and they break on the ground.
- The new spells may run at the same time. The black hole swallows a flying splinter or
  fireball, but not the purple ball, which flies through it.
- If storm and black hole run together, both pull pieces; grass and leaves follow the hole.

### 8. Look and comfort

- Fast, sharp strokes as in anime-magic. Dark and light parts are clear, not fog. The three can
  be told apart at once, by day, by night, in rain and in snow, in both views.
- The picture never flashes white. Purple and dark come and go in at least 0.3 s, at most once
  in 10 s. The dark lightning is thin, jumps like the other strokes and lights nothing up.

## Technical Approach

- `src/ice.js`, `src/black-hole.js`, `src/purple-ball.js` (new): one spell each. `spells.js`
  starts and updates them.
- `src/debris.js`: a piece gets `frozen` (seconds left) and a new state `gone`; small functions
  `freeze`, `thaw`, `shatter` and `vanish`. `loosen` and `ignite` leave gone pieces alone.
  `rebuild` already brings back any piece from any state. What is frozen counts as damaged, so
  it does not fall asleep, and its moving parts stop, without touching `motion.js`.
- **Blue** is the colour that each piece has already; its own colour is kept for the thaw.
  Crystals and spikes are one instanced mesh. White plants: 6 circles, asked for in `paint.js`
  only while something is frozen.
- `src/physics.js`: two small places. A gone or swallowed piece has no body, and a frozen
  piece that hits something hard is reported.
- **The whirl of the hole is the whirlwind that all nature already answers** (`setStorm`). So
  grass, leaves, lilies, vegetables, birds and her hat need hardly any new code.
- Darkness is the soft edge that lies over the picture already (`#edges`), the purple world is
  that of the slash. **No new full-screen pass.**
- `strokes.js`: three or four new kinds (splinters, spiral, dark bolts). `effects.js` puts them
  together.
- `world.js`: **one line**, so that spells can reach `meadow`. `day.js`, `building-parts.js` and
  `motion.js` are not touched.
- **Limits for speed:** the hole tears off at most 12 pieces in each picture and has at most 150
  in the air; at most 300 splinters are drawn. Sleeping things wake as the reach grows, so not
  all in one picture. The black ball, its ring, the purple ball, the track and the ice are one
  drawing call each, and none when nothing is cast.
- No library, no model, no picture and no download.

## What must not change

- The six old spells: keys, signs, holding times, cooldowns, range, strength and look.
- An open palm still casts the chosen spell; opening the hand after a throw or a pinch still
  casts nothing.
- Places and looks of the world; day, weather, flight, both views.
- Nothing is fetched from another site; video never leaves the computer.

## Testing Strategy

- **Unit:** frozen pieces do not burn, burst at the next hit and thaw after 25 s with their old
  colour; a crack stays inside one thing; a seventh place melts the first; the hole swallows what
  is near, nothing beyond 15 m, never her or what she holds, and is gone after 5 s; its limits
  hold in the densest village place; the ball erases a tunnel, leaves pieces beside it, follows
  rising land, ends at 90 m and lights no field; a tower with too little left falls; fixed rocks
  stay; parrots are only frightened; heal brings back every piece; both signs cast the right
  spell, also not after pinch and throw; all nine have icon, name, hints, glow and move.
- **Old tests that must be adapted,** because they count six spells: the count of looks in
  `tip-glow.test.js` (6 to 9), and the last spell of the wheel in `gestures.test.js`. All others
  must pass unchanged.
- **In a real browser:** pictures of each spell in several places, times and weathers.
- **Speed:** each new spell against the storm spell in the same place, by turns, at 1080p with
  the camera.
- **By the owner:** the two new signs in front of the real webcam.

## Success Criteria

- [x] `7`, `8` and `9` work by key and by open palm; two of them by their own sign
- [x] A frozen tower bursts like glass at the next hit, and thaws if nothing hits it
- [x] The black hole swallows most of a garden house in its 5 seconds
- [x] The purple ball goes through two things in a row and leaves a track
- [x] Heal brings back everything that the three destroyed
- [x] Fields, water, leaves, fruit and birds answer as in the table
- [x] The three look different from each other and from the old six, in every light
- [x] The row with nine icons takes at most half the width at 1280×720, and the start page still
      fits without scrolling
- [x] None is more than 3 FPS slower than the storm spell, and none goes below 35 FPS; a calm
      world is not slower and keeps its 45 FPS
- [x] All old tests pass, but for the two adapted ones
- [ ] **Open, by the owner with the real webcam:** 8 of 10 signs are recognised for each of the two
      new signs. The ice sign could only be tried with a drawn hand
- [ ] By the owner: the three spells are fun and look like an anime

## Boundaries

As in SPEC.md, and:

- **Always:** keep every spell usable without a camera; let heal bring back everything.
- **Ask first:** any download or library; changing an old spell; harm to the player; going below
  the speed above.
- **Never:** names, signs or pictures from an anime or another game, the manner only; harm to a
  parrot.

## Decided without asking

1. Nobody has to hold the button for the purple ball: it grows for 1 second and flies by itself.
   This is easier for the hand reader. It can still be aimed while it grows.
2. The black hole does not pull the player, because she cannot die and would only be stuck.
3. Swallowed and erased things stay gone until they are healed or the page is reloaded, like
   everything else that breaks.
4. A crack runs through all the ice on one thing. Else a fireball, which reaches 4.2 m, would
   leave blue rests of a frozen tower standing.
5. Around the hole plants bend in a whirl instead of straight towards it. It fits the spiral,
   and all plants can do it already.
6. The purple ball starts no fire in dry wheat: its track is clean.
7. The edge of frozen things is not painted white; white crystals sit on them instead. That needs
   no change in the painting of all buildings.
8. While the black hole is open, what has lost its hold hangs in the air until it is pulled in too.
   It falls when the hole closes. Else a whole village would come down at once.
9. The growing ball hangs a little to the right and below the line of sight, so that she sees
   where she aims. The world gets purple by 0.8 at most, so the ball stays bright.

## Out of Scope (Deferred)

- Holes, trenches or cracks in the ground: the land cannot be changed in V2
- Frozen lakes and walking on ice: not in V2 either
- The whole world turning into a black hole, and a sky that breaks like glass, as in the video:
  a scene of its own
- Two-handed spells, combined spells, sound; making old spells stronger

## Decided by the owner

On 2026-12-24:

1. The two new signs are right: thumb, index and little finger up for ice, thumb down for the
   black hole. The purple ball is cast with the open palm after choosing.
2. Heal stays as it is and brings back one thing for each cast, also after a purple ball.
