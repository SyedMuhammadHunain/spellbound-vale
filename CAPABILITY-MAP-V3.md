# Capability Map: Spellbound Vale V3, the Adventure

Status: all modules, 18 to 28, are built. Open: the owner's own play, and the hand signs with a real webcam

What the owner asked for in the interview of 2026-12-24. V2 ([CAPABILITY-MAP.md](CAPABILITY-MAP.md),
modules 1 to 17) made a world that is alive. V3 gives her something to do in it.

**The game in one line:** someone in a village gives a quest → she searches the wide world, finds
secrets and fights on the way → she beats a boss → she gets a new power and a new region opens.

## The modules

| # | Module id | Responsibility | Depends on |
|---|---|---|---|
| 18 | living-sky | Many kinds of stars, shooting stars, meteors; each time of day and weather gets a beauty of its own; a huge shape hides in the clouds behind the mountains | storm-fog |
| 19 | spell-book | Menus as her old book of magic, new icons, settings, everything in English | new-spells |
| 20 | little-witch | A small, very cute witch who reacts to everything, and a real magic wand | new-spells |
| 21 | power-scenes | Every power gets a short scene as strong as the one of Slash (`6`) | little-witch |
| 22 | combat | Life bar, hits and dodging, creatures that fight, falling and trying again | little-witch |
| 23 | quests | People who talk and give quests, goals on the screen, secrets, saved progress | living-town, spell-book |
| 24 | dark-forest | A region: a huge old forest and the black ruined castle in it | combat, quests |
| 25 | demon-raja | The first boss, his scenes, and the new power he leaves behind | power-scenes, dark-forest |
| 26 | dragons | Good dragons that live in the sky over the land; then the bad dragon, a boss fought in the air | demon-raja |
| 27 | more-regions | One region after the other, each with its boss, people, creatures and secrets | dragons |
| 28 | demon-rani | The final boss, on her island in the air | more-regions |

Build order: 18 to 28. Modules that do not touch each other may be built at the same time by several
agents (18 with 19 and 20, then 21 with 23). Each gets its own `SPEC-<id>.md` and plan, and **the owner says yes
to each spec and each plan before it is built.** After 25 the owner plays the first whole adventure.

## Decided with the owner

**Playing**
- Boss fights, searching and story are equally important; every quest has all three.
- She has a life bar. When it is empty she falls, and starts again at once at the door of the boss
  (in the final fight: at the form she had reached).
  Nothing is lost. The webcam sometimes reads a sign wrongly, so hard punishment would be unfair.
- Hand signs, and mouse and keyboard, both work for everything.

**Models**
- They must be excellent: beautiful, creative, animated, and matching this game. Each one is put
  into the game and looked at first; one that does not match is not used, free or not.
- People and creatures: ready animated models, CC0. Name, maker, license and size are shown to the
  owner before each download, and nothing is downloaded without a yes.
- **Bosses in human shape** (Demon Rani, Goddess, Demon Raja): body, face and movements from a good
  animated model; armour, horns, crown and wings on it from pieces that really break off.
- **Giants and dragons:** mostly from pieces, so that arms, wings and plates can be cut off.

**Her and the menus**
- The player is a small, grown-up, very cute witch, between anime and chibi, who reacts to everything.
  She belongs to this game alone; the owner chooses her from pictures.
- Menus are an old book of magic. All words on the screen are English, and no maker of a model is
  named there; `public/models/LICENSE.txt` names them.

**The first adventure**
- A quest giver in the village; the great forest; 2 or 3 kinds of creatures; one secret; the black
  ruined castle; the Demon Raja; one new power. Good dragons fly over the land.
- **Demon Raja:** big, proud, in black armour with great horns. He serves the one behind the mountains.
  - Entrance: the torches turn purple one after the other, and he rises from his throne.
  - First form: a fight in the throne room, with black fire and magic arrows.
  - Every hit can be seen: horns, crown and armour break.
  - Second form, at half his life: the armour breaks, the roof flies off, he fights in the open.
  - The last blow: time stops, the world turns purple, the golden line of `6`, a second of silence,
    then he bursts into thousands of pieces. His fire goes into the wand as the new power.
  - Then, far behind the mountains, something red lights up in the clouds for a moment.
- No region or castle may be a copy of one from an anime or another game.

**After it,** in this order unless the owner changes it: bad Dragon, Goddess in a temple in the
clouds, Goblin King with his army, Beast people (wolf warrior, fox
mage, lion king), Stone Giant who stands up out of a mountain, Mummy King in a pyramid.
Their regions bring pyramids, great stone faces, castles, palaces, big shops and more forests.

**The final boss is the Demon Rani, and she alone** ([SPEC-demon-rani.md](SPEC-demon-rani.md)). From the
first minute her huge, blurred outline always stands behind the mountains, her face hidden in clouds, and
nobody can reach her, not even by flying. The same excellent model is used there and in the last fight. When all others are beaten she
takes the player to an island in the air. She has powers that nobody else has.

**Good dragons** circle over mountains and lakes by themselves, land to rest, answer when she comes
near, and fly up from magic. Many colours and sizes. They are never harmed.
**Bad dragons** are bosses with fire, ice or lightning. With a broken wing they fall to the ground.

## Holds for every module of V3

- All of "Holds for every module" and "Holds for modules 11 to 17" in the first map still holds:
  simple code, anime manner, everything answers her, no copies, no camera picture leaves the computer.
- At least 45 FPS at 1080p with the camera, 35 for a short time in big fights. Regions are loaded
  one by one, so that a bigger world does not make the game slower.
- All characters are adults and fully dressed. Nothing sexual.
- Flashes stay soft: the limits of [SPEC-day-weather.md](SPEC-day-weather.md) and storm-fog hold.

## Not in V3

Four real seasons (spring, summer, autumn, winter), playing online. Sound was not part of V3; it was
built after it, after talking with the owner: [SPEC-sound.md](SPEC-sound.md).

## Open, to be settled in their own specs

- quests: progress has to be saved on the player's own computer; V2 saved nothing.
- demon-raja: what the new power does.
