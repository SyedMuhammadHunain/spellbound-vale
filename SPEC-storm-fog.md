# Spec Delta: Storm and Fog

Status: built, waits for the look of the owner

Module 16 of [CAPABILITY-MAP.md](CAPABILITY-MAP.md). Lets rain grow into a storm with lightning
of its own, and adds fog. Builds on [SPEC-day-weather.md](SPEC-day-weather.md) and on the slow
rain and snow of [SPEC-living-nature.md](SPEC-living-nature.md). Everything not named here stays
as it is.

## Objective

The owner wishes: "when it rains it should grow very heavy into a storm, with lightning too",
and "add fog".

**The moments that matter:** It rains. The clouds get darker, the grass lies down in the gusts,
she holds her hat, and far away a bolt splits a tall tree. Next morning white fog lies over the
lake. Only roofs and tree tops look out of it, lanterns glow in it, and her fireball tears a
round hole into it that slowly closes.

## Current Behavior

Read in the code on 2026-12-24:

- Weather is clear, rain or snow. Rain is always equally strong. There is no strong wind but
  the whirlwind of the storm spell, which reaches about 13 m.
- Lightning comes only from the spell. The land brightens at most 3 times in a second.
- `scene.fog` makes the haze: one colour and one thickness, more in forest and at lakes, three
  times as much in rain. It only knows how far a thing is, not how low it lies. Three.js puts it
  into every painted material. Sky, clouds and magic strokes do not take part.
- Mist lies only in the valleys of the far mountains, in the morning.

## New Behavior

### 1. The storm

- **It grows by steps.** Rain gets stronger in 4 soft steps, about 60 s together, and dies down
  to rain in about 50 s. Nothing jumps.
- **By itself:** long rains (more than 4 of their 3 to 5 minutes, about every second one) have a
  storm in their middle. It is at its full strength for 1 to 2 minutes and ends before the rain.

| What | In a full storm |
|---|---|
| Clouds | Dark, heavy, quicker; some light stays at the horizon. Never so dark that playing gets hard |
| Rain | About twice as many strokes, longer, and more slanted in a gust |
| Wind | Strong gusts run over grass, fields and trees; crowns lean and swing; her hair and robe blow |
| Water | Waves up to about 40 cm (25 in rain) with white crests; boats rock harder |
| Loose things | Many leaves fly past; fruit and vegetables that lie on the ground roll. Nothing is torn off buildings |
| Ground | Puddles get wider, and shrink slowly afterwards |
| She | Holds her hat and leans into it when she stands, as in the storm spell |

- **One number for all: `day.look.storm`, 0 to 1.** 0 is no storm, 1 its full strength. It is
  never higher than `day.look.rain`. The module "houses" reads it for washing and shutters.
- Fire goes out as soon as in rain. Snow brings a light wind, about a third of the storm, and
  never lightning.

### 2. Lightning of its own

From about half of the strength on:

- **Distant flashes:** every 8 to 16 s a part of the clouds lights up from inside.
- **Bolts:** every 20 to 40 s one strikes the land, 50 to 300 m away, mostly where she looks. It
  has the look of the spell. It chooses tall trees, mountain sides and open ground.
- **What it does:** a tree splits and burns, and the rain puts it out. The ground gets the black
  mark. On water, bright branches run over the surface. Birds nearby fly up.
- **What it never does:** come nearer to her than 12 m, with its branches and also while she
  flies; strike a tree that could fall on her; push or throw her; strike within 20 m of a
  building, well, bridge or boat.
- **Trees do not run out:** at most 8 trees hurt by weather at once. The oldest grows back when she
  is more than 60 m away. Heal works on them too.

**Kind to the eyes:** a flash swells in 0.1 s and fades in 0.6 s. At most 2 follow each other,
at least 0.5 s apart, then at least 6 s of calm. The land gets at most 25% brighter by day and
the sky never turns white; at night both are weaker. Spell and storm share the present limit.

### 3. Fog

- **Where:** it lies low. Lakes, canal, fields and hollows fill up, about 3 to 5 m deep. Hills,
  roofs and tree tops look out of it. From the air it is a white sea with islands.
- **How it looks:** three clear painted layers with soft, wavy edges that drift slowly, in the
  colours of the time: pale gold in the morning, white by day, rose in the evening, blue at
  night. Never plain grey. A pale sky stays above it, and the sun is a soft disc.
- **How far she sees:** things up to 40 m stay clear, then they get paler. Far mountains fade
  almost away.
- **Thickest in the morning,** thinnest by day, in between in the evening and at night.
- **Light in it:** windows, lanterns and fire shine through and get a wider glow. A fireball or a
  bolt lights up the fog around it.
- **It answers her:**

| What she does | What the fog does |
|---|---|
| Blast, fireball, lightning | A round hole opens, about 12 m wide, and closes in 6 s |
| Storm spell | It keeps a turning hole open as long as it lasts |
| Flies fast through it | A lane opens behind her and closes again |
| Walks | It stays thin around her feet |

- Fog comes and goes in 25 s, by itself for 3 to 5 minutes.
- **Mist after rain:** if it has rained in the evening or night before, a light mist, about a
  third of the fog, lies over water and fields in the next morning and goes by day. No key is needed.

### 4. Key and words

- `G` goes round: **clear, rain, storm, snow, fog**, and clear again. Rain, storm and snow each
  follow from the one before; clear, rain and snow do what they do today.
- The line says: `Saaf mausam`, `Baarish`, `Toofani baarish`, `Barf`, `Dhund`. Not only `Toofan`,
  because the spell on key `4` has that name.
- After `G`, a storm begins at once with its first step and takes its minute to grow. It stays for
  at least 3 minutes, then dies down to rain, and the sky clears.
- `T` works in every weather: 4 times and 5 weathers give 20 mixes.
- By itself, clear is followed by rain (40%), snow (30%) or fog (30%).
- The start page says: `G agla mausam (baarish, toofan, barf, dhund)`.

## Technical Approach

- **`src/storm.js` (new), pure:** the curve in steps, when a rain has a storm, when it flashes,
  where a bolt may strike. Chance comes in as a function, so tests can choose it.
- **`src/storm-strikes.js` (new):** carries a bolt out with what exists: `effects.lightning`,
  `effects.mark`, `explode`, `parrots.frighten`. `spells.js` is not touched. It does not call the
  push of the player.
- **`src/fog.js` (new), pure:** how thick it is, how high its top lies, the holes and how they close.
- **`src/fog-shader.js` (new): fog without a new pass.** Three.js puts the same small piece of
  code (`fog_fragment`) into every painted material. We add to that one piece: how low the seen
  place lies, three wavy edges, the holes, one light. So all land, plants, houses and water get it
  at once, in the picture that is drawn anyway.
  - The land lies between -5 and +7 m almost everywhere, so one height for the whole world is
    enough to fill the low places.
  - All materials share one list of numbers, a `Float32Array`: Three.js hands it on without a copy.
    This was read in the code of version 0.188; slice 4 tries it first.
  - Without fog, one question (`if`) for each point is all it costs. Near things are left out early.
- **Sky, painted clouds and mountain clouds** get two numbers more: fog at the horizon, and a flash.
- **Veils:** at most 8 thin drifting veils over the nearest water, with the painter of
  `mountain-clouds.js`. They fade out near the camera and are the first thing to go if speed is short.
- **The wind** uses a free place: `wind.storm` has four numbers, and the third is unused. Grass,
  trees, crops and strokes already read it. The sway of trees is reckoned twice, in
  `foliage.js` and `debris.js`; both change together, so that nobody sees a tree wake up.
- **Wider glow in fog** is the strength of the present glow in `glow.js`, no new pass.
- `day.js` gets small changes only: `look.storm`, `look.wind`, `look.fog`, `look.flood` (wider
  puddles), and colours for storm and fog.
- No download, no new library, no second lamp.

## What must not change

- Clear, rain and snow look and last as today, but for the storm inside long rains.
- Range, force and aim of all spells. Files of the builder "spells" (`spells.js`, `debris.js` but
  for its sway, `menu.js`) are left alone.
- She, her body and her clothes. Villages stay whole unless she breaks them.
- The same world on every start; both views; `T`; all gestures.

## Testing Strategy

- **Unit:** the curve has 4 steps, no jump, and stays below the rain; when a storm comes and how long;
  20 mixes by key; by itself all weathers come; in 10,000 bolts none is nearer than 12 m, near a
  building or in a village, on foot and in the air; never more than 2 flashes in a row and 3 in a
  second, spell included; no lightning in snow; at most 8 hurt trees; fog is thicker low and in
  the morning; at 40 m a thing keeps at least 60% of its colour in every mix; holes open,
  close, and are never more than 6; mist only after rain; a sleeping and a waking tree lean the same.
- **Old tests that must be adapted,** because they count key presses or weathers: about 6 in
  `day.test.js`. They will press until the weather they mean is there, and keep all their numbers.
- **Pictures:** all 20 mixes of time and weather in several places.
- **Speed:** this copy and port 5173 by turns, at 1080p with the camera.

## Success Criteria

- [x] Rain grows into a storm in about a minute, by steps, and dies down again; no jump
- [x] `day.look.storm` goes from 0 to 1 and is 0 in clear weather, snow and fog
- [x] Grass, trees, fields, water, leaves and puddles all show the storm
- [x] Bolts strike by themselves, trees split and burn, and no bolt ever harms her or a building
- [x] The limits for flashes hold, also when she casts lightning in the storm
- [x] Fog fills low places, drifts in clear layers, and hills and roofs look out of it
- [x] At 40 m things are still clear; windows and magic shine in the fog
- [x] Blasts, the storm spell and fast flight open holes that close again
- [x] After a rainy night there is light mist in the morning
- [x] All 20 mixes of time and weather look right, in both views
- [x] At least 45 FPS in fog, 35 in a full storm; clear weather as fast as before
- [x] All old tests pass, but for the adapted ones named in the report
- [ ] By the owner: the storm is exciting, and the fog is beautiful

## Boundaries

As in SPEC.md, and:

- **Always:** test and picture before each commit; keep the limits for flashes.
- **Ask first:** any new key; going below the speed above.
- **Never:** a new full-screen pass; lightning that hurts her; fog in which playing gets hard;
  sound; pictures or files from an anime or another game.

## Decided without asking

1. A storm that comes by itself is a part of rain: `day.weather` stays `rain`, and `look.storm`
   tells how strong it is. After `G`, `day.weather` is `storm`.
2. `G` during such a storm goes on to snow, because storm would change nothing.
3. In the storm nothing breaks by wind alone. Only lightning breaks trees.
4. Trees hurt by weather grow back by themselves when she is far away. What she breaks stays broken.
5. Fog and rain do not come together; the storm has a little more haze instead.

## Out of Scope (Deferred)

- Washing, shutters and lanterns that answer the storm: the module "houses", with `day.look.storm`
- Thunder and all sound, hail, rainbows after rain, floods, broken roofs by wind
- Lightning in snow; fog as a spell
