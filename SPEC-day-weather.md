# Spec Delta: Day and Weather

Status: implemented

Module 9 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Changes the sky and the light
of [SPEC-open-world.md](SPEC-open-world.md) and how fire behaves in rain.
Everything not named here stays as it is.

## Objective

The world lives: morning, day, evening and night follow each other, and it is
clear, rains or snows. Every time goes with every weather, all of it looks like an
anime, and the world answers: wet ground shines, snow settles, windows light up.
The player can wait for it or change it at once with a key.

## Current Behavior

- It is always a clear day. Sun, sky colours, haze and light never change.
- Fire burns the same everywhere. Windows never shine.
- All solid things get their two tones from one place, `src/paint.js`.

## New Behavior

### 1. Time of day

| Time | Lasts | Look |
|---|---|---|
| Morning | 1.5 min | Pale gold and pink, a little more haze |
| Day | 5 min | As today |
| Evening | 2 min | Orange sun low over the land, pink and violet clouds, long shadows |
| Night | 3.5 min | Deep blue, never black; big moon, stars, bluish moonlight with shadows |

- The sun rises, crosses the sky and sets. The moon does the same at night.
- The game starts by day in clear weather, as now.
- At night the player still sees the way, the houses and what they aim at.
- Windows of all houses and towers shine warmly from evening to morning. A window
  that is broken off or burnt goes dark.

### 2. Weather

| Weather | Falls | Sky | What it does |
|---|---|---|---|
| Clear | — | As the time of day has it | Dries the land in 30 s, melts snow in 60 s |
| Rain | Slanted, quick, thin strokes; small crowns where they land | Grey-blue, thick clouds, more haze | Land gets darker and shines; rings on all water; fire goes out sooner |
| Snow | Soft flakes that drift with the wind | Pale, bright haze | Upper sides of land, roofs, trees and walls turn white in 30 s |

- By itself, clear lasts 3 to 6 minutes, rain or snow 1.5 to 3.
- **Fire in rain:** it spreads less and goes out in about a third of the time.
  What has burnt stays burnt; what the fire did not reach stays whole. Fire
  spells still explode with full force. In snow, fire burns as in clear weather.
- Where fire burns or a fireball lands, the snow melts in that place.
- Rain and snow do not fall close to the player under a roof.
- She, her hand and her broom do not turn white.

### 3. Keys

- `T`: next time of day. `G`: next weather (clear, rain, snow).
- The change takes about 4 seconds, soft, never in a jump. Snow and wetness then
  grow at their own pace.
- The hint line of the ui module names it: "Raat", "Barf", and so on.
- After a key, time and weather go on by themselves from there. Weather chosen by
  key stays for at least 3 minutes.
- The start page names both keys.

### 4. Magic at night

- A flying fireball, an explosion, lightning and big fires light up what is round
  them. By day this is hardly seen, at night clearly.
- The rules of [SPEC-anime-magic.md](SPEC-anime-magic.md) hold: the picture never
  turns white, and the light brightens at most 3 times a second.

## Technical Approach

- `src/day.js` (new): time and weather as plain numbers and colours, no graphics,
  so that it can be tested. It gives one list for each moment: sun and moon
  place, colours of light, sky, haze and clouds, wetness, snow, windows.
- `src/sky.js` and `src/world.js` take their colours from it. The one sunlight
  becomes the moonlight; it changes over while it is dark, so there is only ever
  one light with shadows.
- **Snow and wetness** go into `src/paint.js`, once for all solid things: upper
  sides turn white with an uneven edge, or darker and shiny. No new objects.
- **Rain and flakes** (`src/weather.js`, new) are one drawing call each, moved by
  the graphics card in a box round the camera. They are drawn once behind the
  menu, so that the first rain does not stop the game.
- **Light of magic:** the one lamp that explosions use today also follows a
  fireball or the nearest big fire. No second lamp.
- No downloads, no 3D model for rain or snow: thousands of them must fall at once
  and change with the wind and the light.

## What must not change

- Range, force and aim of every spell; how things break, fall and heal.
- Fire in clear weather and in snow.
- The day in clear weather looks as it does today. Better colours come with
  anime-polish.
- All present keys and gestures; nothing is fetched from another site.

## Testing Strategy

- Unit tests: the order and length of the times; every mix gives valid colours; no
  jump larger than a small step from one moment to the next; `T` and `G`; weather
  by itself and after a key; fire in rain goes out sooner and leaves the rest
  whole; fire in clear weather is unchanged.
- In a real browser: pictures of all 12 mixes, in both views, in the village, at
  the lake, in the forest and from the air; the slash, fireball and lightning at
  night and in snow.
- Speed: old and new by turns, at 1080p with the camera.

## Success Criteria

- [x] All 12 mixes of time and weather can be reached with `T` and `G`, and come
      by themselves
- [x] Changes are soft: no jump in light or colour can be seen
- [x] At night, the way, houses and trees 60 m away can still be told apart
- [x] After 30 s of snow, land, roofs and trees are white on top; 60 s after it
      ends, all snow is gone
- [x] Rain puts rings on the lake and shine on the ground, and a burning cabin
      goes out in it with a part of it left
- [x] Windows shine at night, broken ones do not
- [x] A fireball lights the ground on its way at night
- [x] By day in clear weather, speed is the same as before; rain and snow lose at
      most 5 FPS at 1080p with the camera
- [x] The first rain and the first snow take no picture longer than 35 ms
      (26 to 29 ms for rain, 27 to 37 for snow; on the busy computer, pictures
      without any weather took up to 31 ms, and 54 with the camera)
- [x] All old tests pass; nothing comes from another site
- [ ] By the owner: each time and weather is beautiful, and looks like an anime

## Boundaries

- **Ask first:** any download.
- **Never:** let the night get so dark, or the haze so thick, that playing gets
  hard.

## Out of Scope (Deferred)

- Frozen lakes, footprints, slipping, sliding snow: not wanted now
- Better looks of trees, towers, houses, flowers and grass: anime-polish
- Thunderstorms by themselves, rainbows, seasons, sound
- Stopping the time, choosing its speed

## Decided without asking

1. One whole day takes 12 minutes.
2. The keys are `T` and `G`.
3. Rain makes fire weaker, snow does not.
4. Rain falls through leaves; only a roof or something like it keeps it off.
