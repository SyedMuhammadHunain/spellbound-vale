# Spec Delta: Dragons

Status: built; a bot played its story with real spells to the end (last win in 78 s). Open: hand signs with a real webcam, the speed with the camera on, the owner's own look

Module 26 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). Good dragons live in the sky over the whole land. One bad
dragon waits on the big mountain (130, 330) and is fought on the broom, then on the ground. It builds on `region-kit`.

## Objective

The sky comes alive with dragons one wants to watch, and the first boss that is fought in the air.

**The moment that matters:** high over the mountain its wing breaks. The huge body spins past her, pieces raining off it,
and crashes onto the mountain top. Smoke. Then it lifts its head again, and she dives down to it on her broom.

## New Behavior

### 1. The good dragons

- **12 of them, six colours** (jade, sky blue, gold, rose, violet, snow white), from 1.5 m to 14 m long, three builds
  (long and thin, round and small, broad with great wings).
- They circle over mountains and lakes by themselves: a few wingbeats, then long gliding, leaning into the turn, the tail
  following. They land on shores and hill tops, fold their wings, look about, stretch, yawn, sleep, and take off again.
- **When she comes near:** a resting one lifts its head, blinks and follows her with its eyes; `E` lets her stroke its nose.
  A flying one comes beside her broom for a while and rolls. Magic nearby makes them spring into the air; Heal makes them dance.
- **Never harmed:** no spell can hit, hold, freeze or cut them. They keep away from villages' roofs, the dark cloud over
  the castle and the temple above the north lake.

### 2. Story and quest "The sky is afraid" (opens after the Raja)

1. **Ysolde, who watches the dragons** (adult, long coat, spyglass), camps where the path to the mountain begins (116, 188).
2. **Searching:** three torn scales, at a lake shore, a hill top and behind the waterfall. A good dragon circles over each.
3. **Fighting:** on the path up live two kinds: **ember lizards** (run, spit a slow spark) and **rock kites** (bat-like, dive).
4. **Little Nim,** a young dragon, hides among the rocks and is afraid. Heal calms him; he flies ahead and shows the way.
5. **The mountain top:** the bad dragon. 6. Tell Ysolde.

**Two secrets:** an old mossy dragon that looks like a ridge of rock and opens one eye when healed three times; golden
eggs on a far peak, only reached by broom, whose mother lets her look. Each gives a page of the book.

### 3. The boss: Vorrak, the Storm Wyrm

16 m long, 22 m from wing tip to wing tip, black-blue plates with glowing seams, four horns. On the top a shadow passes,
he lands, roars the clouds apart and takes off (9 s, any key goes on, short after a lost fight). She mounts the broom by herself.

| Form | Attack | Announced by | Answer |
|---|---|---|---|
| Air | Fire breath, sweeps sideways | Head drawn back, throat orange, 1.4 s | Dive under it, or dart across |
| Air | Eight ice shards | Spikes on his back turn blue, 1.2 s | Dart; burn them; catch one and throw it at a wing |
| Air | Diving rush | He climbs, folds his wings, a red line to her, 1.6 s | Dart at the last moment; he hangs open 2 s |
| Ground | Tail sweep | Tail lifted and curled, 1.1 s | Leap or fly up |
| Ground | Lightning falls in rings | Horns crackle, rings glow on the floor, 1.5 s | Leave the rings |
| Ground | Lunge and bite | Claws scrape, head low, 1 s | Leap aside; his head stays low 2 s |

- **Second form at half his life:** the wing she has hit more breaks off; the fight goes on on the mountain top, with
  lightning. Plates crack off and show soft light below, where hits count more. With the camera all warnings are 40 % longer.

| Her spell | What it does to him |
|---|---|
| Fireball | A plate glows and bursts off; melts his ice shards |
| Lightning | Runs down a wing, he drops some metres |
| Telekinesis | He is too heavy; she catches a shard or falling rock and throws it |
| Storm | In the air: the whirlwind stands where she aims and throws him off his circle. On the ground: he braces, slows |
| Heal | Light hurts him; he shuts his eyes and stops an attack |
| Slash | Cuts wing skin, horns and the tail tip for good |
| Ice | A wing freezes, he sinks; the next hit breaks more |
| Black Hole | Opens where she aims, drags him to it and tears at plates |
| Purple Ball | Goes through, strongest single blow, leaves a hole in a wing |
| Black Flame | The fire dragon winds round him; he burns black and rolls |

He learns as the Raja does; a fight takes 2 to 4 minutes. **Last blow** (`bursts`): he bursts into thousands of
scales and light, and the good dragons rise all round the mountain.

### 4. Fighting in the air

- **Flying:** her keys fly as always. With no key pressed, the broom circles him by itself at about 25 m, so that hand
  signs or the mouse alone are enough. `Q` darts; in a sky fight the right mouse button does the same.
- **Aiming:** near the aiming mark (6 degrees) a spell takes the wing, head or body there and leads it as it flies.
- **Seeing:** the view turns softly to him when she does not move the mouse. The red warning marks also show above and
  below. Both views work: in her eyes her wand hand; from behind the camera stands further back (6 m) so both are seen.
- A hit shakes her but never knocks her off the broom. With no life left she sinks softly and starts again at the top.

## Reward

No eleventh spell. **Dragon friend:** whenever she takes the broom, two good dragons fly beside her, Nim sleeps in the
garden, and the light of her wand may turn dragon gold.

## Models

**Recommended: made in code from pieces** (as the map says). Wings, plates, horns and tail must break; every colour and
size comes from one shape; far dragons cost almost nothing. A ready model has one look and fixed movements, and cannot
lose a wing unless we cut it up. No download. Only if the owner dislikes the first pictures (CC0; sizes not stated):

- "Dragon", Quaternius, FBX/glTF, animated, https://poly.pizza/m/VBvzjFIYws: fits our other packs, but simple and cute.
- "Cethiel's Dragon 3D", OpenGameArt, by Drummyfish (from a search; the page would not open), rigged and animated,
  https://opengameart.org/content/cethiels-dragon-3d: low poly, made to fly.

## Technical Approach

- New: `region-dragons.js` (lair, quest, words, people, secrets; `always` keeps the good dragons), `dragon-sky.js` (their
  rules), `dragon-view.js` (shapes and drawing), `dragons-boss.js` (rules and data, in the form of region-kit's `BOSS`),
  `dragon-shape.js`, `dragon-magic.js`, `dragon-creatures.js`, `sky-fight.js` (circling, aim, dart).
- **Good dragons** are not structures and have no physics. Two instanced meshes, near (under 70 m, about 3,000 triangles,
  at most 3) and far (about 200); wings, neck and tail bend in the shader. **At most 3 draw calls for all of them,** with
  near shadows. Beyond 250 m they move 10 times a second. Farther than 700 m they are not drawn.
- **Boss:** body in one skinned draw call as in `raja-shape.js`; at most 12,000 triangles, 24 extra draw calls, 40 loose
  pieces; loose pieces crumble after 7 s. At most 6 creatures awake. Good dragons stay far off during the fight.
- **Mountain top:** its level place is 16 m wide, too small for him (the broom reaches 57 m over it). `TOP` in `mountains.js` goes from 8 to 22 m: a 44 m wide crown, about
  17 m lower; the slopes stay, the path ends earlier.
- **Uses region-kit:** loading, `BOSS`, arena in the air, own creatures, people and secrets, the save. **Needs from it
  too:** a region hears where magic strikes; the arena says it is in the sky (no knock-off).

## Success Criteria

- [ ] In 3 minutes from the garden one sees dragons circle, land, rest and take off, in different colours and sizes
- [ ] No spell changes a good dragon (a test with all ten); all of them add at most 3 draw calls and cost at most 2 FPS
- [ ] A test for each of the six attacks: nothing hits without being announced
- [ ] A bot with human limits (as in `raja-bot.test.js`) wins in 2 to 4 minutes; no single spell is enough
- [ ] Each of the ten spells does what the table says, in the air and on the ground
- [ ] The whole fight can be won with mouse alone, and with hand signs plus mouse, in both views
- [ ] 45 FPS at 1080p with the camera outside fights, 35 in the whole fight
- [ ] Fall, restart and reload work; the quest can be finished without the other new modules
- [ ] By the owner: the dragons are alive and spectacular, and the air fight is clear and fair

## Boundaries

- **Always:** tests first; measure FPS before adding more beauty; soft flashes, at most 3 a second.
- **Ask first:** any download; changing the mountain; another key or button.
- **Never:** hurting a good dragon; blood or cruelty; a dragon, name or scene copied from an anime, film or game.

## Out of Scope (Deferred)

- Riding a dragon, more bad dragons, sound, the temple and the other regions

## Open Questions

1. **Reward:** dragons that fly beside her (recommended), or riding the golden dragon (a new way of flying, much more work)?
2. **May the mountain top become wider and lower** (recommended: yes)? Else he falls to the mountain's foot.
3. **Circling by itself and the right mouse button to dart, only in sky fights** (recommended: yes)?
