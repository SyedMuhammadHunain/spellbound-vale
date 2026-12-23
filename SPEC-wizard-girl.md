# Spec Delta: Wizard Girl

Status: implemented; the owner's own checks are open

Module 3 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Adds a second view to the
game described in [SPEC.md](SPEC.md). Everything not mentioned is inherited.

## Objective

The owner wants to see their own character: a girl in a wizard hat and wizard
clothes, in third person, with very good physics on her. `V` switches between
the view through her eyes and the view from behind her. Her clothes and hair
move, and a blast throws her over like a real body. Then she gets up.

## Current Behavior

- Only first person. The player is a camera on an invisible capsule that walks,
  climbs low rubble and is stopped by walls (`player.js`, `physics.js`).
- One bare hand with cloth wraps and a purple sleeve is fixed to the camera and
  copies the 21 points from the webcam (`hand-model.js`).
- Spells aim through the middle of the screen, or along the drawn line.
- Blasts and falling stones do nothing to the player.

## New Behavior

### Two views

- The game starts in first person, as today. **`V` switches at any time** while
  playing, also in the middle of a spell. The camera glides over in about 0.3 s.
- In third person the camera is behind her and a little over her right shoulder,
  so she does not cover the aiming point. The mouse turns the view, and she
  turns with it.
- The camera never goes into a wall, a building or the ground. It moves closer
  to her instead. If it gets very close, she is not drawn.
- In first person her body is not drawn. The sleeve has the colour of her robe,
  so both views show the same person.

### The girl

- An adult, fully dressed: tall pointed hat with a bent tip, long hair, purple
  robe with wide sleeves, belt, boots, and the cloth wraps on her wrist.
- She stands, walks, runs, and walks backwards and sideways with matching
  steps. Her feet stand on slopes and low rubble, not in or above them.
- **Her right hand is the player's hand.** With a webcam her arm follows the
  hand's place in the picture, and her fingers copy the player's fingers.
  Without one, the arm makes the matching move for each spell.
- The fingertip light and every spell come from her hand in this view.

### All six spells in both views

- A spell goes to what is under the aiming point, in both views. Something
  between the camera and the girl is never the target.
- Reach is measured from the girl, not from the camera, so third person does not
  reach further or less far.
- The slash cuts along the line as it is seen on the screen, in both views.

### Physics on her

| What | How it behaves |
|---|---|
| Robe, sleeves, hair, hat tip | Swing when she walks, turns and stops; blow in the wind, and more in the storm. They do not go through her legs or the ground |
| Low rubble, slopes | She climbs them as today |
| A blast close by | She is thrown away from it, tumbles with loose arms and legs, hits the ground, buildings and stones |
| A big, fast piece hitting her | She falls the same way. Small or slow pieces only push her a little |
| After the fall | She lies still for a moment, then gets up where she landed, within about 3 s of the hit |

- Her own fireball and lightning also throw her, if they land too close.
- **While she is down** she cannot walk or cast. A piece she was holding drops,
  and a slash line being drawn is cancelled. A cut already on its way still
  happens.
- She cannot be thrown again until 1 s after she is up, so she never gets stuck
  lying down.
- She never lands under the ground, inside a wall or outside the garden.
- **In first person a blast only shakes the view,** softly and for under half a
  second. The camera does not tumble, because that makes people sick.
- She has no health and cannot die.

### What must not change

- First person: hand, spells, slash and walking feel exactly as they do now.
- All gestures and keys. `V` is the only new key.
- What breaks, burns, falls and heals, and how.

## Technical Approach

- **Body: one downloaded CC0 model.** The best match found is the female figure
  from Quaternius's *Universal Base Characters* (CC0, glTF, rigged).
- **Movement:** clips from Quaternius's *Universal Animation Library* (CC0,
  glTF, made for a universal humanoid rig). Only the clips that are used are
  kept in the project.
- **Hat, robe, hair, belt:** built in code on top of the model. No free CC0 girl
  with a wizard hat and robe was found, and these are the parts that must swing.
- **Arm and fingers:** the arm is bent in code so that the hand reaches its
  place; the fingers are turned from the same 21 points as today.
- **Cloth and hair:** a few short chains of points with a simple spring step of
  our own, kept outside her body by simple round shapes. No real cloth
  simulation: it costs too much time for each picture.
- **Falling:** about 11 rigid parts joined together in Rapier, only present
  while she falls. `physics.js` stays the only file that talks to Rapier.
- **Getting up:** the pose she lies in is blended into a get-up clip, or into
  standing if the free clips have none.
- No new dependency: Three.js can already load glTF files.

### Unknown until the files are open

Both packs were only checked by their descriptions. The first task of the plan
downloads them, reads the license files, and checks that the model has finger
bones, that the clips fit its bones, and how large it is. If one of these
fails, work stops and the owner chooses between another model and one in code.

## Project Structure

```
public/models/      → new: the girl and her clips, with their license text
src/girl.js         → new: loads her, plays the clips, moves arm and fingers
src/girl-clothes.js → new: hat, robe, hair and how they swing
src/view.js         → new: first or third person, camera behind her, shaking
src/player.js       → walking; also: standing, down, getting up
src/physics.js      → also the falling body and what throws her over
src/spells.js       → aims by the view, measures reach from the girl
src/main.js         → `V`, connects them
```

## Code Style

As in SPEC.md. Numbers for the feel stand together at the top:

```js
const CAMERA_BACK = 3.6; // metres behind her
const CAMERA_SIDE = 0.6; // to the right, so she does not cover the aiming point
const THROW_SPEED = 5; // a blast must push at least this fast to knock her over
```

## Testing Strategy

- **Unit (`npm test`):** same target and same reach in both views; camera stays
  out of walls and ground; which hits throw her and which do not; she always
  gets up, in time and in a free place; no casting while down; swinging parts
  stay near her and never become endless numbers. All 112 existing tests keep
  passing.
- **Browser check:** screenshots of her from behind, the side and the front,
  standing, running, in all six spells, falling and getting up; the six spells
  by key in both views; hand poses from the sample pictures; no log errors.
- **By hand, by the owner:** playing in both views with the webcam.

## Success Criteria

- [x] `V` switches the view at any time, and first person is as it was before
- [x] In screenshots she reads as a girl in a wizard hat and robe
- [x] Robe, hair and hat tip swing when she moves, and do not cut through her
      legs in the screenshots
- [x] Her right hand shows the player's gesture, in all six gestures
- [ ] All six spells hit the same target in both views, by gesture, mouse and key
- [x] The camera is never inside a building or under the ground
- [x] A fireball 2 m away throws her; one 10 m away does not
- [x] In 100 throws at random places she always stands again within 4 s, in a
      free place inside the garden
- [x] In first person a blast shakes the view for less than 0.5 s
- [x] The girl adds at most 2 ms per picture at 1080p while walking, and 3 ms
      while falling, measured against first person under the same conditions
- [x] The new files are at most 5 MB, and nothing is fetched from another site
      while playing
- [ ] By the owner: she looks good, and her fall feels real

## Boundaries

- **Always:** keep the license text next to each downloaded file; keep her
  clothed and adult.
- **Ask first:** any other model or pack than the two named here; paying for a
  pack; a new dependency.
- **Never:** copy a character from a game or film; health, blood or injuries;
  strobe or tumble the first-person camera.

## Out of Scope (Deferred)

- Choosing her clothes, colours or face: not asked for
- Jumping, climbing, swimming: not asked for
- Seeing her body or legs in first person: little gain for the work
- Round icons and removing the webcam box: ui
- Other people and monsters: not in V2

## Open Questions

1. **Speed.** The last measurement with the camera on, while buildings broke,
   was 9 to 10 FPS, with the owner's own Chrome also running the game. If it is
   that slow on a free computer too, speed should be fixed before she is added.
2. **Approval to download** the two free packs named above.
