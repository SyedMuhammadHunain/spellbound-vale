# Spec Delta: Flight

Status: implemented

Module 5 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Lets her fly over the land of
[SPEC-open-world.md](SPEC-open-world.md), lets the player see her from every
side, and gives her an anime face. Everything not mentioned is inherited from
[SPEC.md](SPEC.md) and [SPEC-wizard-girl.md](SPEC-wizard-girl.md).

## Objective

The owner has a vast land and wants to rise above it: fly freely, or fast on a
magic broom, and cast every spell from the air. They also want to turn the
camera all the way round their own character, and see a face that fits the
anime world.

**The moment that matters:** press `F` in the meadow, look up, hold `W`, and see
the forest, the lakes and the mountains spread out below; press `F` again and
race over them on a broom, throwing fireballs down.

## Current Behavior

- She walks at 6 m/s and runs at 11 m/s. She cannot leave the ground.
- In third person the camera is always behind her: she turns with the mouse, so
  her face is never seen.
- Her face is the realistic one of the free model, with small eyes.

## New Behavior

### Flying: the `F` key

`F` goes round: **walk → fly → broom → land and walk.**

| | Fly | Broom |
|---|---|---|
| Slow | 10 m/s | 22 m/s |
| `Shift` | 20 m/s | 40 m/s (1 km in about 25 s) |
| How she looks | Upright when she hovers; leans forward and stretches out when fast | Sits on the broom; left hand holds it, right hand is free |
| Feel | Stops softly within about 1 s | Swings wide, leans into turns, glides on for about 2 s |

- `F` from the ground lifts her about 2 m and she hovers.
- `W` flies **to where the player looks**, also up and down. `S` flies back, `A`
  and `D` sideways. With no key she stays in the air, bobbing softly.
- **Landing:** the third `F` brings her down where she is, fast at first and soft
  at the end, from any height in at most 6 s. In free flight, flying gently into
  the ground also lands her. On the broom she skims over the ground instead.
- She lands on roofs and rubble as well as on the ground. In a lake she ends up
  wading, as today.
- She cannot fly through the ground, buildings, trunks or stones; she slides
  along them. A collision never hurts.
- The highest place is 150 m above the lowest land. At that height and at the
  mountains she is slowed softly, without an invisible wall to bang into.
- Both views work in the air. In first person the front of the broom is seen.

### Magic in the air

- All six spells work while flying and on the broom, by gesture, mouse and key.
- Spells keep their reach. From high above, a target further away than that is
  not hit, as on the ground.
- Trees and stones below wake up when magic reaches them, not because she flies
  over them.
- **A strong blast in third person knocks her out of the air:** the broom
  vanishes, she falls with loose limbs, lands without harm and gets up, walking.
  In first person the view only shakes, as today.

### Camera all round her (third person)

- **While she stands or hovers still, the mouse turns the camera round her** and
  she stays as she is: her face, her side, from above, from below.
- **As soon as she moves or casts, she turns to where the camera looks,** within
  about 0.2 s, and the camera is behind her again. Nothing about aiming changes:
  a spell goes to the middle of the screen.
- A webcam hand that only moves does not turn her; a gesture that casts does.
- While she flies fast the camera moves back a little, and the view widens
  slightly, so speed can be felt. In first person the view does not widen.
- The camera still never enters walls, trees or the ground.
- The wheel goes on choosing spells.

### Clothes, hair and wind

- Robe, sleeves, hair and hat tip stream backwards with the speed. They stay
  whole: no flapping through her body, also at 40 m/s.
- The broom leaves a thin trail of small lights. Fast flight shows a few soft
  lines of wind at the edge of the picture.

### Anime face

- Large bright eyes, small nose and mouth, soft cheeks, two-tone skin, in the
  manner of the world. An adult.
- She blinks every few seconds, and shuts her eyes while thrown over. The mouth
  opens a little when she casts.
- Hat, robe, hair colour, hands and all movements stay as they are.

### What must not change

- Walking, running, falling and getting up; all spells, gestures and keys.
- First person on the ground, exactly.
- The land, what breaks and what is remembered.

## Downloads

| What | Size | Licence | For |
|---|---|---|---|
| [VRoid Studio CC0 models](https://opengameart.org/content/vroid-studio-cc0-models), only `base_female.zip` | 13.1 MB; about 2 MB in the game | CC0 according to the page | Her face, eyes and face movements |

- It is a plain base figure, not a known character. Only the head is used, on
  the body she has now.
- Checked on 2026-12-23: the file itself says "CC0", and the maker's
  [help page](https://vroid.pixiv.help/hc/en-us/articles/4402614652569) lists the
  old base models under "CC0 license models". (The base models of today's VRoid
  Studio are not CC0; this one is from the old version.)
- **If the head does not fit or the licence is not CC0,** her present head gets
  larger eyes, a smaller nose and a painted face in code. No other download
  without asking.
- No CC0 broom was found, so the broom is built in code.

## Technical Approach

- `src/flight.js` (new): pure rules of flying: mode, speed, soft stopping,
  height limit, landing. No Three.js scene, so it can be tested in Node.
- `physics.js`: the walker gets a second way to move, without gravity and in all
  directions, against the same obstacles. Physics land is needed only when she
  is near it, and early enough at 40 m/s.
- `forest.js`: at height nothing is woken for her.
- `view.js`: keeps the direction of the camera and the direction she faces apart.
- `girl.js`: poses for hovering, flying and sitting are set in code on her bones,
  because the packs in the game have no such clips.
- No new dependency.

## Project Structure

```
src/flight.js    → new: how flying feels and where it ends
src/broom.js     → new: the broom and its trail
src/face.js      → new: her head, blinking, mouth
src/player.js    → walking or flying
src/view.js      → camera all round her
src/girl.js      → poses in the air
src/girl-clothes.js → streaming backwards at speed
src/physics.js   → moving in the air; falling from height
src/main.js      → `F`; when she turns to the camera
public/models/   → her head, with its licence
```

## Code Style

As in SPEC.md. Numbers for the feel stand together at the top:

```js
const BROOM = { slow: 22, fast: 40, stopTime: 2 }; // metres per second, seconds
const HIGHEST = 150; // metres above the lowest land
```

## Testing Strategy

- **Unit (`npm test`):** `F` goes round in order; speeds and stopping times; she
  never gets below ground, into a building or above the limit, in 100 random
  flights at full speed; landing ends standing in a free place; a blast at 100 m
  ends with her standing; when she turns to the camera and when not; swinging
  parts stay near her at 40 m/s. All 210 existing tests keep passing.
- **Browser check:** screenshots of hovering, flying, broom and landing from
  behind, the side and the front; her face close up, open and blinking; all six
  spells from the air in both views; no log errors.
- **By hand, by the owner:** flying with the webcam, and how it feels.

## Success Criteria

- [x] `F` goes through fly, broom and land, at any time while she is up
- [x] On the broom with `Shift`, 1 km takes 23 to 28 s
- [x] All six spells hit their target from the air, in both views
- [x] Standing or hovering still, her face can be seen; moving or casting turns
      her to the camera within 0.3 s
- [x] In 100 random fast flights she never enters ground, walls or trunks
- [x] Knocked out of the air at 100 m, she stands again in a free place within
      4 s of touching the ground
- [x] No missing land, and no trees or grass popping up within 60 m, at 40 m/s
- [ ] About 60 FPS at 1080p while flying at 40 m/s and from 100 m above; never
      more than 5 FPS below walking in the same place, measured together.
      Measured on 2026-12-23 with the camera on: 61 in the meadow and from 100 m,
      49 in the thick forest, which is as fast as walking there (48)
- [x] The new files are at most 3 MB, and nothing is fetched from another site
- [ ] By the owner: flying feels good, and her face is beautiful

## Boundaries

- **Always:** keep the licence next to the file; keep her adult and fully
  clothed, from every camera angle and in every pose.
- **Ask first:** any download not in the table; a new dependency; a new key
  other than `F`.
- **Never:** a character or file from Genshin Impact or another game; a head or
  figure that is recognisable as a known character; tumbling the first-person
  camera.

## Out of Scope (Deferred)

- Fighting in the air, races, birds: not asked for
- Flying by hand gesture instead of keys: the six gestures are taken by spells
- Zooming the camera: the wheel chooses spells
- Diving under water: the lakes are shallow
- Speech, moods and other faces: no story yet
- `F` on the start page and in the menu, drawn nicely: ui

## Open Questions

None.
