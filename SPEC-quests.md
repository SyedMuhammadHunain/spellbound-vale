# Spec Delta: Quests

Status: built; the owner's own look is open

Module 23 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). People who talk and give quests, goals on the screen,
secrets, and saved progress. Uses the book of [SPEC-spell-book.md](SPEC-spell-book.md).

## Objective

The world gets people, and the player always has something wonderful to do, without ever being pushed.

**The moment that matters:** an old man in the village points at the mountains and lowers his voice: "Look up
there. She has been standing there since I was a child." And the player looks.

## Current Behavior

Villages and town have houses, light and smoke, but no people. There are no goals, and nothing is saved but settings.

## New Behavior

### 1. People

- About 20: farmers, fishers, traders, an old story teller, a smith, a baker, a watchman. All adults, each with
  colours, hat or tools, and a name of their own.
- They live: work, walk, sit, talk to each other, go home in rain and at night. They look at the witch, wave, and
  wonder at her magic. **From dangerous magic they run away and hide; they are never hurt.** Repairing their house
  makes them happy.
- **`E` near them: talk.** Their words stand on a strip of parchment, two short lines at a time, simple English.
  `E` goes on, walking away ends it.

### 2. Quests

- Shown as a page **"Quests"** in the book, and as one small line at the edge of the screen. A soft golden light in the
  distance shows the way; it can be turned off.
- **The first five,** each with searching, a little story, and magic that is used in a new way:
  1. *The lost hat:* the wind has carried a hat onto the clock tower.
  2. *Bread for the bridge:* the miller's wheel is stuck; free it by magic.
  3. *Lights on the lake:* bring back five lanterns before the night is over.
  4. *The ring of stones:* the watchman hears howling; the first fight (combat).
  5. *The one behind the mountains:* the story teller sends her to the great forest. It leads to the next module.
- Quests cannot be spoiled: whatever is broken or burnt, there is always a way to go on.

### 3. Secrets

- Twelve hidden things (ten here, two came with the dark forest): behind a waterfall, on a mountain top, under a lake, in a cave of ice.
  Each gives a drawing in the book, some a new colour for hat or wand light.

### 4. Saving

- Quests, secrets and found colours are saved by themselves, on the player's own computer only. In the book:
  "Start the story again", asked twice. A broken save never stops the game.

## Models and downloads

- Clothes and bodies from CC0 packs that fit the bodies and movements we already use. Best find so far: *Modular
  Character Outfits - Fantasy [Standard]* by Quaternius, CC0, free, 256 MB to download; about 3 MB of it would go into the game.
  **Nothing is downloaded before the owner's yes to that file.** Faces and hats are painted and made by us.

## Technical Approach

- `src/quests.js` (new): steps and goals as plain data with pure rules. `src/story.js`: all their words.
  `src/people.js`: what they want and where they walk. `src/people-view.js`: drawing, simple from afar.
  `src/save.js`: like `settings.js`.
- People far away are not moved. At most 12 are near at once.

## Success Criteria

- [ ] All five quests can be finished by mouse and by hand signs, also after the village was destroyed
- [x] After a reload the story goes on where it was; a broken save starts a new one
- [x] People are never hurt, never stand in walls or water
- [x] All ten secrets can be reached, and none is needed for the story
- [x] At least 45 FPS at 1080p in the town with people; at most 4 MB more to load
- [ ] By the owner: the villages feel alive, and one wants to know what comes next

## Boundaries

- **Ask first:** every download; another key than `E`.
- **Never:** hurting people; children in danger; story or figures from an anime or another game; sending progress anywhere.

## Out of Scope (Deferred)

- Voices, trading and money, choosing answers, quests of the regions (they come with them)

## Decided without asking

- The secrets are lost pages of her book. Five of them bring a new colour for the light of her wand; a colour for
  the hat is left out, the spec lets us choose.
- While a chosen wand light is on, the tip no longer shows the colour of the spell; the menu still does.
- "Golden light" on and off is a new entry in the settings.
- On the last page Edwin points, and his words stay until she has really looked; then he goes on by himself.
- Somebody whose words a quest needs stays outside, also at night and in the rain.
- The five lanterns can be woken in any night; the quest has no end of time.
- A broken wheel or tower counts as freed, so that no quest can be spoiled.
