# Spec Delta: Sound

Status: built. Open: the owner's listening (see "As built")

Comes after all modules of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md) are finished and merged. Until now the
game was silent by decision; this ends that. Everything not named here stays as it is.

## Objective

The owner said: "menu music, each and every thing sound, everything should have an audio." In the talk before
this spec they chose: soft and beautiful music while she walks, mighty music with drums and choir for each boss;
small cute voices without real words; and real recordings mixed with sounds made in code.

**The moment that matters:** with closed eyes the player knows where they stand and what happens. Birds on the
left, the river behind, wind in the broom. Then the birds fall silent, a deep drum begins, and something roars.

For the owner and everybody who plays. Success is a world that feels alive, and a boss that is felt before it is seen.

## Before this spec

No sound at all: no code, no files. Speech is text only. The clock tower's bell swings silently.

## New Behavior

### 1. Music

- **The book:** a tune of its own, calm and full of wonder. Browsers allow sound only after the first click or key,
  so it begins then, softly, and never before.
- **Walking:** soft music, one piece each for day, evening and night, and one for each region when she is in it. It comes and goes:
  after a piece there are 1 to 3 minutes with only the sounds of nature, so that it never wears out.
- **Bosses:** each of the eight (the Demon Raja, Vorrak, Aurelle, Gobbo, Odran, Orrud, Ossaren, the Demon Rani) has a theme of its own.
  - In the entrance everything falls silent, then the theme begins with the first line.
  - **It grows with the forms:** second form: more drums; third form: choir and brass too. It never starts anew.
  - Under a quarter of the player's life the music goes dull and a heartbeat is heard.
  - Victory and defeat each have a short ending of their own. Then nature comes back slowly.
- **Small fights** with creatures: only light drums, no theme.
- Pieces change with a soft crossing of 2 to 4 s, never with a cut, except in the silence before a boss.

### 2. Everything has a sound

| Group | What is heard |
|---|---|
| Spells (all ten) | Drawing the sign, the ready spell humming in the wand, the cast, the flight past the ear, the hit; each spell known by its sound alone |
| Failed sign, spell not ready | A short soft "no" |
| Her movement | Steps by ground: grass, path, stone, wood, sand, snow, shallow water, mud after rain; leap, landing, cloth, swimming |
| Broom and wings | Wind that grows with speed, a whistle in a dive |
| Weather | Rain by what it falls on, near and far thunder after its flash, storm wind, the soft hush of snow, fog that makes all dull |
| Times of day | Birds by day, more in the morning; crickets by evening; owls and frogs by night |
| Water | River, lake shore, fountain, waterfalls heard from far off, splashes by size |
| Plants and wind | Leaves and grass in gusts, a tree that creaks, cracks and falls |
| Fire | Crackling by size, the hiss when water puts it out |
| Breaking | Stone, wood, glass, roof tiles, ice, crops: by matter and size; a tower that falls is a long rumble |
| Building | Doors, bell tower that truly rings, mill, chimney; Heal runs the breaking backwards as a gentle chime |
| Animals and creatures | Each kind has a call, an attack, a hurt and an end |
| Bosses | Steps, breath, roar; **each attack has a warning sound of its own** that begins with its warning in the picture |
| Story | Quest taken, step done, secret found, colour won, gift won |
| Book and menu | Pages that turn, buttons, slider, opening and closing |

- **Where it is:** sounds come from their side and grow with nearness. In caves, halls and the pyramid there is an echo;
  under water all is dull.
- **Never the same twice:** each sound that repeats has at least three variants and changes a little in pitch.
- **Not a mess:** at most 32 sounds at once. Near and important ones win; a boss warning and her own spell are never dropped.
  Many equal things (a hundred pieces of rubble, an army) become one bigger sound.

### 3. Voices

- Each person has a small voice that babbles along with the letters of the text, without words: pitch, pace and
  roughness by character. Glad, sad and afraid sound different. Gobbo rasps, Aurelle is soft and clear, Orrud is very deep and slow.
- Small sounds without text: "hm", a laugh, a sigh, a cheer when a crowd dances, a scream when a goblin runs.
- **Bosses** growl, laugh, roar and are heard when hurt. The Demon Rani is calm and proud, never seductive.
- **The girl:** a short breath or "ha" with a spell, a small sound when hurt, a laugh when she dances or flies fast.
  Not at every cast: at most one in three.

### 4. Settings

- In the book: three sliders, **Music**, **Sounds**, **Voices** (0 to 100), and one switch **Sound on**. Key `M` turns all sound off and on.
- Kept like the other settings. Normal: on, music 60, sounds 80, voices 70.
- Everything falls silent when the page is hidden; in the pause only the soft music goes on.
- **Whoever cannot hear loses nothing:** every warning is still seen. No sound carries something the picture does not show.

## Where the sounds come from

| Real recordings (downloaded) | Made in code |
|---|---|
| Music, drums and choir | Spells: hum, cast, flight, much of the hit |
| Rain, wind, water, thunder, fire, birds, night animals | Buttons, quest and gift chimes |
| Steps, stone, wood, glass, cloth, pages, doors, bell | Babbling voices |
| Roars, growls, breaths and laughs | Heartbeat, echo, dullness, pitch and variants |

- **Only CC0.** The licence is read on the page of each single file and noted; "free" or "royalty free" is not enough.
- **Before any download the owner gets a list** with name, place and size of every file, and says yes to it.
- CC0 orchestral music, boss loops, footsteps, rain and park sounds were found by a first search. **Not found: one CC0 set with walking music,
  choir and boss themes in one manner.** So themes will come from several makers, and are brought together by
  equal loudness, one common echo, and our own drums and choir on top. The owner listens to the candidates before they are built in.
- If no good piece exists for a boss, a simple theme made of drums, low strings and choir samples is written in code for it.

## Technical Approach

- The browser's own Web Audio. **No library.**
- `src/sound.js`: one place for all: `sound.play('stone-breaks', { at, size })`, `sound.loop(...)`. Three groups (music, sounds, voices) behind one limiter,
  so nothing is ever painfully loud.
- `src/sound-list.js`: plain data: every sound with its files or recipe, loudness, reach, variants and rank.
- `src/music.js`: which piece plays when. A pure function of what happens, tested without sound. Drums and choir
  run in time with the piece, by its beats per minute in the list.
- `src/sound-makers.js`: recipes for sounds made in code. `src/voices.js`: the babble. `src/nature.js`: weather, day, water and animals around her.
- Game code says only what happened. Where `effects`, `physics`, `combat`, `boss-world`, `quests` and the book already tell of an event, sound listens there,
  so few files change. A region may bring its own sounds in its folder and data.
- Files: `public/sounds/`, small (music as Ogg Opus or MP3, whichever each browser plays). Music is streamed; sounds of a region
  are loaded with the region. A file that is missing or late is silent and breaks nothing.
- Makers' names stand only in `public/sounds/LICENSE.txt`, never in the game.
- Nothing is asked from another site while playing. The microphone is never used.

```js
// Game code says what happened; the list knows how it sounds.
sound.play('blast', { at: point, size: strength });
```

## As built

Where it differs from what is written above:

| Above | What is there |
|---|---|
| Swimming | There is no swimming in the game. Splashes and steps in deep water are heard |
| Steps on grass and wood | Made in code, as no fitting recording came; so are leap, landing, broom, wings and much of the animals |
| Every creature: call, attack, hurt, end | Creatures that can be fought have all of them. Parrots, deer, camels and stone birds only call: nothing can hurt them |
| Variants | Recordings have several; a sound made in code is one recipe in three pitches |
| Boss themes | Demon Raja, Aurelle and Orrud: made in code. The other five: a recording with our drums and choir on top |
| Music as Ogg Opus or MP3 | Ogg only. Pieces that loop or have layers are unpacked whole, the others streamed |
| Files | `src/sound-makers.js`, recipes per group in `src/sounds/`, and beside `music.js` and `nature.js` also `steps.js`, `spell-sounds.js`, `breaking-sounds.js`, `creature-sounds.js`, `town-sounds.js`, `voices.js`, `sound-menu.js`, `music-synth.js` |
| Silent on purpose | Chimney smoke, sky lanterns, stars, meteors, rainbow and sky lights, butterflies and fireflies, falling leaves and petals, water lilies, the golden guide light, castle torches, the pyramid's colossi, falling rim of the Demon Rani's island (her own sounds cover it). The reasons stand in `tests/sound-all.test.js` |

The sizes hold: 18.9 MB of files in all; before the game begins only the book's tune (0.9 MB) is fetched.

**Not yet shown:** the frames with and without sound, and everything that only ears can judge. The owner has not listened.

## Commands

`npm run dev`, `npm test`, `npm run build`, as before.

## What must not change

- Rules, damage, timing and pictures of the game; all old tests pass unchanged.
- The game plays the same with sound off, and in a browser that has none.

## Testing Strategy

- **Unit, with a silent stand-in for Web Audio:** the right music for every state, and no cut between two; the forms add layers in time;
  at most 32 sounds, and warnings are never dropped; side and distance; variants do not repeat; settings hold and are kept.
- **Nothing is forgotten:** tests go through the game's own lists: every spell, ground, matter, creature, boss attack, person and
  button has a sound in the list, every file in the list exists, and every file has its line in LICENSE.txt. Something new without a sound makes a test fail.
- **In a real browser:** no errors, no request to other sites, no sound before the first click; the output is recorded and measured: not silent
  when it should not be, never above the limit, no clicks at loops.
- **Speed:** with and without sound by turns, 1080p, in the town and in a boss fight.
- I can measure sound, but I cannot hear it. **How it feels is judged by the owner**, at three stops: after the first five sounds and one theme,
  after nature and spells, and at the end.

## Success Criteria

- [ ] The book has its tune after the first click, and every button and page a sound
- [ ] With closed eyes one can tell garden, forest, waterfall, village, temple and pyramid apart
- [ ] All ten spells are told apart by sound alone
- [ ] Eight bosses, eight themes, and each grows with the forms without starting anew
- [ ] Each boss attack is heard at least as early as it is seen
- [ ] Every person who speaks has a voice of their own
- [ ] The test of "nothing is forgotten" passes for all lists
- [ ] At most 2 FPS less than before; still 45 FPS, and 35 in fights
- [ ] At most 60 MB of files in all, and at most 8 MB before the game can begin
- [ ] By the owner: it sounds beautiful, and nothing gets on one's nerves after an hour

## Boundaries

As in SPEC.md, and:

- **Always:** licence read and noted before a file goes in; soft beginnings and ends; the limiter stays on.
- **Ask first:** every download, by list; a library; more than 60 MB.
- **Never:** music, voices or sounds copied from a game, film or anime, or made to sound like a real person; files without clear CC0;
  sudden very loud sounds; seductive voices; the microphone.

## Out of Scope (Deferred)

- Spoken words in any language, songs with text, spells by voice
- Music that the player chooses; sound for playing together
- Special sound for headphones beyond left, right and distance

## Decided without asking

1. Music pauses between pieces. Without it, it would be tiring after half an hour.
2. `M` for sound off, since no other key has it.
3. The girl makes a sound at most at every third cast.
4. Three sliders and not one, because music and sounds are matters of taste.

Speed at 1080p, with and without sound: six of the seven boss fights within 2 pictures a second of each other, and in
Vorrak's, measured in 84 pairs by chance, 0.9 fewer with sound (42 to 47 a second).
