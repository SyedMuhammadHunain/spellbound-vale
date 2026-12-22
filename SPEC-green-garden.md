# Spec Delta: Green Garden World

Status: approved

Changes the world and models in [SPEC.md](SPEC.md). Everything not mentioned
here (spells, gestures, controls, privacy, code style, tests) is inherited.

## Objective

Replace the realistic-looking island with a small, stylized green garden.
Everything is built in code, so every brick, plank and leaf can react to magic.
This answers both open questions in SPEC.md.

## Current Behavior (as specified, not built yet)

An island with about 60 trees, 6 houses and 3 towers, all modelled in code.

## New Behavior

### World

| Thing | Amount | Made from |
|---|---|---|
| Ground | One smooth, rolling green land with soft hills | Code |
| Grass | Thick, over the whole land except ponds, swaying gently | Code (instanced) |
| Trees | 3 | Code |
| Towers | 2 | Code, brick by brick |
| Flowers | About 80, in small colourful groups | Code |
| Ponds | 3 small ones, in the low spots | Code |
| Sun, sky, shadows | 1 bright cartoon sun | Code |
| Clouds | A few | Code |
| Staff | 1, held in the player's hand | Code |
| Hand and sleeve | 1 | Code, so each finger can follow the real one |
| Houses | 2 | Code, piece by piece |

The player walks up and down the hills. The land ends in a soft rise of hills
that the player cannot cross, not in a sea.

### Breaking things

Towers and houses are made of separate pieces from the start. An explosion
throws only the pieces near it, and pieces left without support fall. Fire
blackens pieces, and trees burn. Heal moves every piece back to its place.

## Success Criteria

- [ ] The world shows exactly 2 towers, 2 houses, 3 trees and 3 ponds, plus flowers and sun
- [ ] The ground is visibly hilly, smooth, and covered in grass
- [ ] The player and fallen pieces follow the ground height, never sinking or floating
- [ ] Houses break, burn and heal the same way towers do
- [ ] The two towers are visible from the starting point
- [ ] Unchanged: all five spells, keyboard keys, 30 FPS and privacy criteria

## Boundaries

- **Ask first:** downloading any 3D model.

## Out of Scope (Deferred)

- Downloaded CC0 models: code gives full control over every piece
- Realistic graphics: the owner does not want them
