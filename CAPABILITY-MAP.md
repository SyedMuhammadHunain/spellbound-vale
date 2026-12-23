# Capability Map: Wizard Hands V2

Status: modules 1 to 10 are built; 11 is being built, 12 to 17 are proposed

What the owner asked for in the interview of 2026-12-23: the game should look
like the videos they shared, and everything in it should break, fall and move
like real things. [SPEC.md](SPEC.md) describes the game as it is today.

| # | Module id | Responsibility | Depends on |
|---|---|---|---|
| 1 | physics | Falling, colliding, stacking, floating, walking on rubble | — |
| 2 | hand-slash | Bare hand without the staff; pinch, golden line, purple world with a golden rune circle, then the cut | physics |
| 3 | wizard-girl | Third person with `V`: a girl in a wizard hat and robe, moving cloth and hair, thrown over by blasts | physics, hand-slash |
| 4 | open-world | About 1 km of open anime land: grass, flowers, forests, stones, lakes, hills, sky, haze, and the anime look for everything | physics |
| 5 | flight | `F` to fly, again for a broom, again to land; the camera goes all the way round her; her anime face | open-world, wizard-girl |
| 6 | villages | 4 to 5 different small places, 25 to 30 buildings in all; everything on land or water can be cut, wood burns | open-world |
| 7 | anime-magic | Fire, smoke, fireball and lightning drawn like fast anime strokes; lightning marks the ground | open-world |
| 8 | ui | Round spell icons, spell name and a short hint, as in the video, without the webcam box | hand-slash |
| 9 | day-weather | Morning, day, evening and night; clear, rain and snow, in any mix, by itself and by key; wet and snowy land, lit windows | open-world, villages, anime-magic, ui |
| 10 | anime-polish | Better colours, shadows and edges for trees, flowers, grass, towers, houses, clouds, sun and moon; better CC0 models where the change is easy | day-weather |
| 11 | living-nature | Dense trees of many kinds and sizes, fruit that falls and rolls, colourful parrots, falling leaves, grass that bends under her feet, more flowers and bushes; rain and snow change the land slowly | open-world, anime-polish |
| 12 | mountains | High, pointed mountains all round with forests and clouds; one big mountain inside the world to climb; two waterfalls with mist, and the river below the near one; stones of many kinds, big and small | living-nature |
| 13 | living-girl | Magic wand that makes way for the slash, better clothes and body, slow walk and fast run, new movements, livelier glow at the finger, nicer spell icons | wizard-girl, ui |
| 14 | water-fields | The river goes on as a canal to a lake; flowing water, waves, leaves that float along; wide fields with many vegetables, farms and wells | mountains |
| 15 | living-town | A new town at the canal with many kinds of houses and a clock tower; gardens and vines; moving and answering things on all houses, old ones too | water-fields, villages |
| 16 | storm-fog | Heavy rain grows into a storm with lightning of its own; fog | day-weather, living-nature |
| 17 | new-spells | `7` Ice, `8` Black hole, `9` Purple ball | physics, ui, living-girl |

Build order: 1 to 17, one after the other. Each module gets its own `SPEC-<id>.md`,
plan and build. The owner plays the result before the next one starts.

Modules 4 to 7 come from the second interview of 2026-12-23 and replace the old
module `world`. Modules 9 and 10 come from the third interview of 2026-12-23;
new-spells moved from 9 to 11. Modules 11 to 16 come from the fourth interview of
2026-12-23, and new-spells moved on to 17, because the owner wants the world to be
alive first. The canal comes after the mountains, because its water comes from there.
The polish follows the weather, so that colours are made right once, for every light. The small faults found while playing (a very quick `Space` is
missed, no word when the mouse cannot be locked, the start page does not explain
the slash) belong to ui.

## Holds for modules 11 to 17

- **Alive means two things.** Everything new moves by itself, and everything new
  answers the player: when she comes near, touches it or casts magic at it. The
  answer comes first.
- **Speed:** at least 45 FPS in normal play at 1080p with the camera; for a short
  time 35 in big explosions and storms. Near her everything is full, far away it is
  simple. This replaces the 60 FPS below.
- **One style:** downloaded models only where they fit the Stylized Nature MegaKit,
  which the world already follows.
- **Licenses:** CC0, and CC BY 4.0 for the parrots and the Stylized Rock Pack only. Their
  makers are named in the license file and on the start page.

## Decided already for later modules

Agreed with the owner on 2026-12-23. Each spec starts from here.

**mountains**
- The mountains at the edge are seen from afar only. The big one inside can be climbed
  and flown to; its trees and stones break like all others.
- Near waterfall on the big mountain: she can stand below, before and behind it, and it
  falls into the river. The second one, at the edge, is seen from afar.
- Thick water at the top, thin white threads as it falls, boiling foam, rising mist and
  drops; a faint rainbow in the sun, a shimmer in the moon.
- Stones: rocks of 8 to 10 m, columns, groups, some with moss, round ones in the river
  with foam around them, pebbles at the shore. They break, roll and heal.

**living-girl**
- The wand is in her hand and spells come from its tip. With Slash (`6`) it vanishes and
  the bare hand pinches as now. The glow is at the tip, or at the finger without wand.
- Clothes that move well and never let the body poke through; slow walk and fast run.

**water-fields**
- Water is made in code, not a model, because a model cannot flow. It moves like real
  water and has the colours of anime. Quick on slopes, slow where it is flat.
- Leaves, petals, fruit and wood float along; the stream pushes her softly.

**living-town**
- The five old villages stay and come to life too; the new town is added.
- Houses of two floors, inn, smith, bakery, market, clock tower, bridges, stone lanes;
  vines, window flowers, a small garden at each house, vegetable beds, orchards.
- By themselves: curtains, flags and washing in the wind, smoke, a water wheel, clock
  hands; shutters open in the morning, lanterns light at night. As an answer: doors open
  when she comes near, blasts shake shutters and lanterns.
- New houses must break and heal like the old ones. No full rooms inside.

**Downloads the owner has agreed to**, each when its module is built:

| What | From | License | Size | For |
|---|---|---|---|---|
| Five parrots | [vinish.dev](https://vinish.dev/free-3d-models/parrots-and-tropical-birds) | CC BY 4.0 | about 12 MB | living-nature |
| Stylized Rocks.rar, 16 stones | [ElijahCobden](https://elijahcobden.itch.io/stylized-rock-pack) | CC BY 4.0 | 21 MB | mountains |
| Crops Pack, 102 models | [Quaternius, OpenGameArt](https://opengameart.org/content/lowpoly-crops-pack) | CC0 | 13.4 MB | water-fields |
| Medieval Village MegaKit Standard, 176 pieces | [Quaternius, OpenGameArt](https://opengameart.org/content/medieval-village-megakit) | CC0 | 100 MB | living-town |

Only what is used goes into the game, made lighter. Whether the town pieces and the
stones can be cut into pieces well has not been tried yet; each module tries it first.

## Holds for every module

- **Anime look:** the land and the girl soft and bright, in the manner of Genshin
  Impact; the magic fast and sharp, with clear lines. The manner only: no
  characters, places or files from that or any other game.
- Played with one hand and the webcam; mouse and keyboard always work too.
- About 60 FPS on the owner's computer. Where real physics is too slow, speed
  wins and the effect is only made to look real.
- Simple code. Downloaded models must be CC0, but for the two named above. Towers and houses stay built in
  code, because only things made of pieces can be cut and broken.
- Similar to the video, not a copy of it.
- Downloads: CC0, good-looking, better little known than seen everywhere. Name
  and size are shown to the owner in the spec first.

## Later

Different characters in a fantasy world: wished for by the owner on 2026-12-23, to be
talked about after module 17. Until then the line below holds.

## Not in V2

The webcam box, two-handed spells, other people, monsters, health or dying,
holes in the ground or in hills, sound, a world without end, frozen lakes,
footprints in the snow, slipping on wet ground.
