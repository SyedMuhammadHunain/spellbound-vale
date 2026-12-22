# Spec Delta: Spell Menu

Status: approved

Changes how spells are chosen in [SPEC.md](SPEC.md). The world comes from
[SPEC-green-garden.md](SPEC-green-garden.md). Everything else is inherited.

## Objective

Let the player see all spells at the top left, pick one with the mouse or a key,
and then cast the picked spell.

## Current Behavior (as specified, not built yet)

Each gesture casts its own spell. Keys `1` to `5` cast directly. There is only a
small spell list to read.

## New Behavior

### Menu

Five buttons at the top left. Each shows an icon, the spell's name, its key and
its gesture. The selected one glows, and a cooldown visibly refills. The staff
tip takes the selected spell's colour.

| Key | Spell | Shortcut gesture | Colour |
|---|---|---|---|
| `1` | Fireball | — (selected at the start) | Orange |
| `2` | Lightning | Victory sign | Blue |
| `3` | Telekinesis | Closed fist | Purple |
| `4` | Storm | Pointing up | Grey-white |
| `5` | Heal | Thumbs up | Green |

### Selecting

- Press `1` to `5`, or turn the mouse wheel for next and previous.
- Or press `Tab`: the mouse stops turning the view and becomes a pointer. Click
  a spell, and the mouse goes back to looking around. `Tab` again cancels.

`Tab` is needed because the mouse normally turns the view, so there is no
pointer to click with.

### Casting

- **Open palm, left click or `Space`** casts the selected spell.
- Holding a gesture or button casts again each time the cooldown ends.
- **A shortcut gesture** casts its own spell at once and leaves the selection
  unchanged, so the open palm always does what the menu shows.
- **Telekinesis** holds the object while the palm, fist, click or `Space` is
  held, and throws it on release. If the camera loses the hand, the object drops
  gently instead.
- Opening a fist to throw does not also cast the selected spell.
- The click that picks a spell in the menu does not cast it.

## Success Criteria

- [ ] All five spells can be selected by key, by wheel and by clicking the menu
- [ ] The glowing button always matches what the open palm casts
- [ ] After clicking a spell, the mouse turns the view again with no extra step
- [ ] A shortcut gesture does not change the selected spell
- [ ] Every spell can be selected and cast without a camera
- [ ] The menu does not cover the centre of the view at 1280×720
- [ ] Unit tests cover selecting, casting and the shortcut rule

## Boundaries

No changes.

## Out of Scope (Deferred)

- Changing keys or gestures in a settings screen
- Choosing a spell by pointing the real hand at the menu
