# Capability Map: Wizard Hands V2

Status: approved

What the owner asked for in the interview of 2026-12-23: the game should look
like the videos they shared, and everything in it should break, fall and move
like real things. [SPEC.md](SPEC.md) describes the game as it is today.

| # | Module id | Responsibility | Depends on |
|---|---|---|---|
| 1 | physics | Falling, colliding, stacking, floating, walking on rubble | — |
| 2 | hand-slash | Bare hand without the staff; pinch, golden line, purple world with a golden rune circle, then the cut | physics |
| 3 | wizard-girl | Third person with `V`: a girl in a wizard hat and robe, moving cloth and hair, thrown over by blasts | physics, hand-slash |
| 4 | ui | Round spell icons, spell name and a short hint, as in the video, without the webcam box | hand-slash |
| 5 | new-spells | `7` Ice, `8` Black hole, `9` Purple ball | physics, ui |
| 6 | world | Thick grass, flowers, better trees, haze, soft light | physics |

Build order: 1 → 2 → 3 → 4 → 5 → 6. Each module gets its own `SPEC-<id>.md`,
plan and build. The owner plays the result before the next one starts.

## Holds for every module

- Played with one hand and the webcam; mouse and keyboard always work too.
- About 60 FPS on the owner's computer. Where real physics is too slow, speed
  wins and the effect is only made to look real.
- Simple code. Downloaded models must be CC0. Towers and houses stay built in
  code, because only things made of pieces can be cut and broken.
- Similar to the video, not a copy of it.

## Not in V2

The webcam box, two-handed spells, other people, monsters, health or dying,
holes in the ground or in hills.
