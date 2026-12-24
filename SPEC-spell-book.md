# Spec Delta: Spell Book

Status: built; the owner's own look is open

Module 19 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). All menus become her old book of magic,
the icons are painted anew, there are settings, and every word on the screen is English. Builds on
[SPEC-ui.md](SPEC-ui.md); built after the modules 15 to 17 are merged. What is not named here stays.

## Objective

The owner said: icons and menus should look like that same fantasy world "instead of looking
separate", in an old, animated style, in English, with settings, and without lines about who made
which model.

**The moment that matters:** the game opens, a closed old book lies there, it opens by itself, a page
turns, and one is in the world of the game before having played a second.

## Current Behavior

- The start page has a title, two round buttons and three dark cards, like a web page. Its words, the
  spell names and the hints are Roman Urdu.
- Three lines on it name the makers of parrots, rocks and vegetables.
- There are no settings, no pause, and nothing is remembered.
- Spell icons are small painted pictures in golden rings; the chosen one moves a little.

## New Behavior

### 1. The book

- Old leather with golden corners and a clasp, pages of parchment with worn edges, ink and gold.
- **At the start** it lies closed over the living world, opens, and shows the first page. Pages turn
  with a real bend, in about 0.5 s. Ink drawings on them move a little.
- Ribbons at the side lead to the pages:

| Page | What is on it |
|---|---|
| Play | Title, `Play with camera`, `Play with mouse and keyboard`; while playing: `Continue` |
| Spells | Every spell with its icon, a short text, its key and a drawing of its hand sign |
| Controls | All keys, for walking, flying, view, time and weather |
| Settings | See 3 |

- **`Esc` opens and closes it while playing. The world stands still while it is open.**
- It can be used with the mouse and with the keyboard alone. Quests and bosses get pages later.
- The sentence that the camera picture never leaves the computer stays, next to the camera button.

### 2. While playing

- The book is away. Only the row of spells, the name of the chosen one, the hint line, the aiming
  point and the sign for the hand are seen, all in the same parchment, ink and gold.
- **Icons:** all nine painted anew as small enchanted seals, each with its own shape and colour. The
  chosen one wakes up: fire burns, lightning flashes, ice glitters, the black hole turns. Cooldown and
  the flash when ready stay. They are readable over snow, bright sky and night.
- Place, order and keys stay. `Tab` still frees the mouse to choose a spell.

### 3. Settings

| Setting | Choices |
|---|---|
| Graphics | Low, Medium, High. High is as today; the lower ones are for slower computers |
| Mouse speed | A slider; the middle is as today |
| Camera | On, off. Turning it on asks the browser as today |
| View | From her eyes, from behind |
| Less movement | On, off: calm pages, icons and camera |

They work at once and are remembered on this computer. A button sets all back.

### 4. Words

- Everything on the screen is simple English: pages, spell names, hints, time and weather.
- **No maker, source or license is named on the screen.** The licenses of parrots and rocks (CC BY 4.0)
  demand that their makers are named somewhere: that stays in `public/models/LICENSE.txt`, which is
  always delivered with the game.

## Models and downloads

- First, free fantasy packs for interfaces are looked at (frames, parchment, ornaments, one old
  typeface). Only what matches the game is proposed, with name, maker, license, size and a picture.
  **Nothing is downloaded without the owner's yes.** Without a match, everything is made in code.

## Technical Approach

- `src/book.js` (new): the book and its pages, from HTML and CSS. No library.
- `src/settings.js` (new): the values, their limits, and keeping them in `localStorage`. Broken or
  missing values fall back to the normal ones.
- `src/words.js` (new): every word that is shown, in one place.
- `src/icons.js`, `src/menu.js`, `src/hint.js`, `src/style.css`: the new look.
- While the book is open, time for the world is 0; the picture stays.

## Testing Strategy

- **Unit:** settings keep, limit and restore their values, also with broken ones; `Esc` and `Tab` never
  get in each other's way; nothing moves while the book is open; every spell has icon, text, key and
  sign; no Roman Urdu word and no maker is left on the screen. Old tests for words are adapted.
- **In a real browser:** each page at 1280×720 and 1920×1080; icons over snow, sky and night; the
  whole book with the keyboard alone; settings after a reload; only `localhost` is asked for anything.

## Success Criteria

- [x] The book opens at the start and with `Esc`, its pages turn, and the world stands still
- [x] All signs on the screen are in one style with it
- [x] Nine new icons, each known at a glance, and the chosen one is alive
- [x] All settings work at once and are remembered
- [x] All words are English, and no maker is named on the screen
- [x] Not slower than before while playing
- [ ] By the owner: it looks like a real fantasy game, not like a web page

## Boundaries

As in SPEC.md, and:

- **Always:** keep `LICENSE.txt` complete and delivered with the game.
- **Ask first:** any download; any further key.
- **Never:** copy menus, icons or typefaces of an anime or another game; store anything but settings.

## Out of Scope (Deferred)

- Pages for quests and bosses, saved progress: module quests
- Sound, other languages, changing the keys

## Decided without asking

1. The world stops while the book is open.
2. `Esc` is the key, because the browser frees the mouse with it anyway.
3. Files for developers stay in simple English, as they are.
4. No free pack was used: leather, parchment, gold and all drawings are made in code (`src/art/`, `src/book-art.js`).
5. `V` changes the view only for now. The view chosen in the book is the one that is remembered.
6. When the browser takes the mouse away, for example because another window is opened, the book opens too, as with `Esc`.
7. What she holds with telekinesis drops when the book opens. Everything else goes on where it stood. A hand
   sign counts again 0.35 s after the book has closed.
8. The camera never starts by itself when the page is loaded. If it was used the last time, `Enter` chooses it.
9. If the computer itself asks for less movement, that setting is on until the player chooses.
10. Low graphics have no glow around magic. The automatic lowering of sharpness works on every level.
11. A new view that is chosen in the book is seen when it closes.
