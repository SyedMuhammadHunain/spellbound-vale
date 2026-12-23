# Spec Delta: UI

Status: implemented

Module 8 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Changes the menu of
[SPEC-spell-menu.md](SPEC-spell-menu.md) and the start page of
[SPEC.md](SPEC.md). Everything not named here stays as it is.

## Objective

The screen looks like the one in the owner's screenshots: a row of round spell
icons, the name of the chosen spell and one short hint. Nothing else covers the
world. A new player understands within a minute how to cast and how to slash.

## Current Behavior

- Six wide dark boxes stand at the left, each with an emoji, a name and a hint.
  They cover much of the view's left side. Emojis look different on every
  computer.
- The webcam picture sits in the corner while playing.
- The start page is plain, puts all keys into one long line and does not explain
  the slash.
- A very quick `Space` or click is sometimes missed: the game only looks once per
  picture whether the button is down, and by then it is up again.
- When the browser does not lock the mouse, the view does not turn and nobody
  says why.
- Telekinesis and heal still use soft round dots, unlike the magic of module 7.

## New Behavior

### 1. Spell row

- Round icons in one row at the top left, in the order of their keys.
- Each has a dark inside, a golden rim, a drawn picture in the spell's colour and
  its key in a small badge at the bottom.
- The chosen one is a little bigger and glows in its colour.
- After a cast the icon goes dark and fills up again like a clock.
- Below the row stands the name of the chosen spell. The other names show when
  the mouse is free and points at an icon.
- The row has room for nine icons, but shows only the six that exist.
- The pictures are drawn for this game, in code. They are not traced from the
  video.

### 2. Hint

One line at the bottom centre says how to cast the chosen spell, for the way the
player plays:

| Spell | With the camera | With mouse and keyboard |
|---|---|---|
| Fireball | Khuli hatheli dikhao | Click ya Space |
| Bijli | Victory ka ishara | Click ya Space |
| Uthao, phenko | Mutthi band karo, phir kholo | Dabaye rakho, phir chhoro |
| Toofan | Ek ungli upar karo | Click ya Space |
| Jorna, ugana | Angootha upar karo | Click ya Space |
| Slash | Chutki banao, kheencho, phir chhoro | Dabao, kheencho, phir chhoro |

- It appears when a spell is chosen and fades after 4 seconds.
- During a slash or while something is held, it stays and says the next step.
- Messages of the game (camera, mouse) use the same place and go first.

### 3. No webcam box

- The webcam picture is never shown. Hand reading works as before.
- With the camera on, a small hand sign at the bottom right is bright while the
  game sees a hand and dim while it does not. Without the picture, the player
  could not know otherwise.
- If no hand is seen for 5 seconds, the hint says: "Haath camera ke saamne lao".
  It says so once, and again only after a hand was seen.

### 4. Start page

- The world stays visible behind it, only a little darker.
- Title, the two buttons, and under them three small cards: **Jadoo** (choose and
  cast), **Slash** (three small pictures: pinch, pull, let go) and **Chalna aur
  urna** (walk, run, `V`, `F`).
- One line says that the video never leaves the computer.
- `Enter` starts with mouse and keyboard; `Tab` moves between the buttons.

### 5. While the mouse is free

After `Esc` or `Tab`, or when the browser refuses the lock, a small line says:
"Mouse azad hai. Khelne ke liye click karo." It goes when the mouse is locked.
Keys, gestures and `Space` go on working meanwhile, as today.

### 6. Every press counts

- A press of `Space` or the mouse button casts, however short it is.
- A press while the spell is not ready does nothing later; the icon shakes.
- Holding still casts again after each cooldown. One short press casts once.

### 7. Telekinesis and heal in the new style

- Telekinesis: sharp purple strokes run round what is held.
- Heal: green leaf-shaped strokes rise in a ring from the ground.
- Both use the strokes of module 7. What the spells do stays the same.

## Technical Approach

- Plain HTML and CSS over the game, as today. No library, no download, no font
  file: the title and the spell name use a serif font of the computer.
- `src/icons.js` (new): the pictures as small SVG texts. `src/menu.js`: row, name
  and cooldown. `src/hint.js` (new): which line is shown, without any graphics,
  so that it can be tested.
- `src/gestures.js`: the hints of both ways of playing. A press is remembered
  until the next picture has seen it.
- The page is changed only when something changes, not in every picture. Only the
  cooldown moves meanwhile.
- The hidden video goes on playing; it is checked that the browser does not slow
  it down because nobody sees it.

## What must not change

- Keys, wheel, `Tab`, gestures, cooldowns and what every spell does.
- The crosshair, the dark edges and the golden line of the slash.
- Nothing is fetched from another site.

## Testing Strategy

- Unit tests: a press between two pictures casts once; a short press with
  telekinesis takes and lets go; a press during the cooldown casts nothing later;
  which hint is shown when; every spell has an icon and both hints.
- In a real browser: pictures of the start page and the game at 1280×720 and
  1920×1080, in both views, on bright sky and in the purple moment; 50 very short
  presses of `Space`; a refused mouse lock; a camera with and without a hand.
- Speed: old and new by turns, at 1080p with the camera.

## Success Criteria

- [x] The row with nine icons would take at most half the width at 1280×720, and
      nothing covers the middle of the view
- [x] Icon, name and hint can be read on the bright sky and in the purple moment
- [x] 50 of 50 very short presses of `Space`, each with the spell ready, cast
- [x] The webcam picture is never visible, and hands are read as often as before
- [x] The hand sign follows a hand that comes and goes within half a second
- [x] A refused mouse lock is explained on the screen
- [x] The start page shows the slash in three steps and fits into 1280×720
      without scrolling
- [x] No soft round dots are left in telekinesis and heal
- [x] No slower than before; all tests pass; nothing comes from another site
- [ ] By the owner: it looks like the screenshots, and the slash is understood
      from the start page alone

## Boundaries

- **Ask first:** any downloaded icon or font.
- **Never:** copy the icons, the rim or the texts of the video.

## Out of Scope (Deferred)

- Ice, black hole and purple ball, with their icons: new-spells
- A settings page, other keys, other languages, sound
- Choosing a spell by pointing the real hand at the row
- Phones and touch screens

## Decided without asking

1. The icons stand in a row at the top, as in the screenshots, not below each
   other as today.
2. The hand sign replaces the webcam box.
3. Point 7 belongs here because the anime-magic spec put it off to this module.
