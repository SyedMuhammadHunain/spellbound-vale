# Capability Map: Wizard Hands V2

Status: approved; modules 1 to 10 are built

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
| 11 | new-spells | `7` Ice, `8` Black hole, `9` Purple ball | physics, ui |

Build order: 1 to 11, one after the other. Each module gets its own `SPEC-<id>.md`,
plan and build. The owner plays the result before the next one starts.

Modules 4 to 7 come from the second interview of 2026-12-23 and replace the old
module `world`. Modules 9 and 10 come from the third interview of 2026-12-23;
new-spells moved from 9 to 11. The polish follows the weather, so that colours are
made right once, for every light. The small faults found while playing (a very quick `Space` is
missed, no word when the mouse cannot be locked, the start page does not explain
the slash) belong to ui.

## Holds for every module

- **Anime look:** the land and the girl soft and bright, in the manner of Genshin
  Impact; the magic fast and sharp, with clear lines. The manner only: no
  characters, places or files from that or any other game.
- Played with one hand and the webcam; mouse and keyboard always work too.
- About 60 FPS on the owner's computer. Where real physics is too slow, speed
  wins and the effect is only made to look real.
- Simple code. Downloaded models must be CC0. Towers and houses stay built in
  code, because only things made of pieces can be cut and broken.
- Similar to the video, not a copy of it.
- Downloads: CC0, good-looking, better little known than seen everywhere. Name
  and size are shown to the owner in the spec first.

## Not in V2

The webcam box, two-handed spells, other people, monsters, health or dying,
holes in the ground or in hills, sound, a world without end, frozen lakes,
footprints in the snow, slipping on wet ground.
