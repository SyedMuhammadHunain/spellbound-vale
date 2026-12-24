# Spec Delta: Living Sky

Status: built; the owner's own look is open

Module 18 of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). Each time of day and each weather gets
something beautiful that only it has. Builds on [SPEC-day-weather.md](SPEC-day-weather.md) and on
storm-fog (module 16), and is built after that is merged. Everything not named here stays as it is.

## Objective

The owner said: "every season, day and night, should have its own fun and its own beauty; all of it
should look unique", with different kinds of stars in the sky, two or three meteors that pass above,
and one or two stars that shoot past very fast. And the final boss of the game shall be seen from the
player's own land: very big, behind the mountains, blurred, hidden by clouds, and out of reach.

**The moment that matters:** it is night and it stops snowing. The clouds open, green and violet
lights move over the white land, a star shoots past, and the player stands still to look.

## Current Behavior

- Four times of day and five weathers can be mixed freely (keys `T` and `G`).
- The night has one kind of star in two sizes, with four rays, and a moon with a soft ring.
- Clouds are painted and drift. They throw no shadows on the land.
- The only rainbow is the one at the waterfall. Nothing in the land shines at night but windows,
  lanterns and magic.

## New Behavior

### 1. The night sky

- **Four kinds of stars:** many tiny points; middle ones with four rays that twinkle, in white, blue,
  gold and rose; a few great ones with a soft ring; and small clusters of stars close together.
- **A band of stars** (Milky Way) goes across the whole sky, painted in two or three clear tones of
  blue and violet, with darker gaps. It turns slowly through the night.
- **Shooting stars:** every 10 to 25 s one, sometimes two shortly after each other, very fast
  (under 1 s), with a long thin line that fades. Mostly in the part of the sky where she looks.
- **Meteors:** every 2 to 4 minutes two or three great ones cross the sky slowly (6 to 9 s), one
  behind the other, with burning heads, long tails in gold and turquoise, and small sparks that fall
  off. A soft light moves over the land and lakes with them. They go down behind the mountains and
  hit nothing.
- Stars, band and meteors are also seen in the lakes, as soft streaks of light.

### 2. What only this time or weather has

| When | Its own beauty | How it answers her |
|---|---|---|
| Morning | Broad, soft rays of the sun between trees and mountains; dew that sparkles on the grass | Dew sprays from the grass where she walks |
| Day | Great clouds whose shadows run over hills and fields | From the broom she flies through light and shadow |
| Evening | Burning sky; paper lanterns rise from the villages and drift away | They rock and turn away from her, and a gust carries them off |
| Night | Fireflies in the meadows, at water and at the edge of the forest; some flowers and mushrooms glow | Fireflies open a way for her and follow her slowly; glowing plants grow brighter near her |
| Rain | Drops that sparkle against the light; the sky shines in the puddles | As today |
| **After rain,** by day | A wide **rainbow** opposite the sun, with a paler second one; it stays about 90 s | It moves with her and can never be reached |
| Snow | Fine glitter on the snow in sun and moon | Glitter flies up from her steps and from blasts |
| **Clear night after snow** | **Lights in the sky** (aurora): two or three curtains in green, turquoise and violet that move slowly and colour the snow a little | They ripple when she casts a spell |
| Storm | As in storm-fog, and between two flashes a tear in the clouds with one ray of light | As in storm-fog |
| Fog | As in storm-fog, and by day a pale ring around the sun | As in storm-fog |

- No two mixes may look the same: each has at least one thing by which it is known in a picture.
- Everything fades in and out in at least 3 s. Nothing jumps when `T` or `G` is pressed.

### 3. To be seen soon

Rare things would be missed. So after a change to night by `T`, the first shooting star comes within
5 s and the first meteors within 40 s; after rain by day the rainbow always comes, and after snow at
night, once the clouds have gone, the lights always do.

### 4. Something behind the mountains

- Behind the highest peaks stands a huge, blurred figure, seen from the chest up, several times as high as
  they are. **It is always there** when one looks that way.
- **Its outline can be seen, its face never.** Horns, hair, chains and shoulders have fine edges; slow
  clouds always cover the face and most of the body, now more, now less. No eyes, nose or mouth, so one
  cannot tell who it is.
- **It belongs to the sky:** above it has the darker colour of the sky, further down it glows with the light
  and melts into it. A small peak in front of it shows how big it is.
- **Its own design:** two great horns, curved like a crown, with cracks in which red light flows; a diamond
  floating before the forehead, with pieces of a broken crown turning slowly around it; shoulders like
  broken towers, with tiny birds around them; hair and cloak that turn into cloud at their ends.
- **It lives:** it breathes slowly, hair and chains sway, clouds pass in front of it. Every few minutes the
  head turns a little towards the player. Rarely a hand comes to rest on a peak and is lost in cloud again.
- By the time: golden in the evening; at night an outline against the stars, with a faint red diamond; a
  black outline for an instant in the flash of a storm. Only thick fog, rain and snow hide it.
- **Nobody gets there.** However far one walks or flies, it stays equally far. At the edge of the land
  clouds and wind get denser and slow her softly, as flying does there today. No spell reaches it.
- One number, 0 to 1, says how brightly diamond and horns glow. It is low now; each boss of the later
  modules raises it. The face stays hidden until the last fight.
- The pictures the owner showed give the mood only. Their character is not copied.

## Technical Approach

- `src/sky-events.js` (new): pure numbers: when a shooting star, meteors, rainbow and sky lights come,
  where they are, how bright. Tested without drawing.
- Stars, band, rainbow, halo and sky lights are drawn in the shader of the sky dome that exists. It is
  drawn last, so only the sky that is seen costs time, and each part is skipped when it is off. The
  band is painted once into a small picture.
- `src/far-shape.js` (new): the figure in a plain, light form (at most 15,000 triangles), drawn in the
  colours of the sky without shadows, with cloud pictures moving in front of it. The sky moves along with
  the camera, so it can never come nearer.
- **Its model:** the same as for the last fight, see "The model" in [SPEC-demon-rani.md](SPEC-demon-rani.md). Until the
  owner has chosen one, or if none is good enough, body and head are made in code; far away and in cloud
  that is enough. Horns, diamond, crown, shoulders, chains and cloak are made in code in any case.
- Meteors, tails and sparks: a few strokes of the kind that magic already uses (`strokes.js`).
  Their light is the present light of the spells, moved along; no new light with shadows.
- Shadows of clouds: one slow, soft pattern in the shader of land and plants, only by day.
- Rays of the sun: a few flat, soft strips near her, at most 12, only in the morning.
- `src/fireflies.js` and `src/sky-lanterns.js` (new): one instanced drawing each, only around her:
  at most 120 fireflies and 24 lanterns.
- Glow of flowers and mushrooms, dew and glitter: in the shaders that draw them, by numbers of the day.
- No new full-screen pass and no library. No model, picture or download but for the figure, and that only
  after the owner's yes.

## What must not change

- Times, weathers, their keys and lengths; colours of the land by day; brightness of the night, which
  stays easy to play in.
- Moon, sun, clouds, storm, lightning and fog of the modules before.
- All spells; the same world on every start.

## Testing Strategy

- **Unit:** shooting stars and meteors come in their times, never by day or under clouds; meteors stay
  above the mountains until they go down behind them; the rainbow is opposite the sun, only after rain
  and only by day; sky lights only on a clear night while snow lies; every beauty fades, none jumps;
  clouds always cover the face, at every moment of a long run; the figure stays equally far from everywhere;
  the limits for numbers hold; fireflies keep away from her and stay out of walls.
- **In a real browser:** a sheet of all 20 mixes, and the two "after" moments; from the ground, over a
  lake, from the air; both views; no errors; only `localhost` is asked for anything.
- **Speed:** old and new by turns, 1080p with the camera: a clear night in the garden, forest and
  fields, the lights over snow, a morning in the forest.

## Success Criteria

- [x] Four kinds of stars and the band can be told apart in a picture of the night
- [x] Shooting stars are fast, meteors are great and slow, and both come often enough to be seen
- [x] The light of the meteors moves over the land
- [x] A rainbow stands in the sky after rain, and lights move over the snow at night
- [x] The figure behind the mountains is seen at once, looks alive and as big as intended, its face is
      never seen, and it cannot be reached
- [x] Every one of the 20 mixes has a beauty of its own, as in the table
- [x] Fireflies, lanterns, dew, glitter, glowing plants and sky lights answer her
- [ ] At least 45 FPS everywhere, and at most 3 FPS less than before
- [x] All old tests pass
- [ ] By the owner: each time and weather makes one want to stop and look

## Boundaries

As in SPEC.md, and:

- **Always:** test and picture before each commit; soft light, no flicker.
- **Ask first:** any download; going below the speed above; a new key.
- **Never:** pictures, skies or characters copied from an anime or another game.

## Out of Scope (Deferred)

- Four real seasons: the owner decided against them, because it would get too big
- Meteors that hit the land; eclipses; more than one moon; sound
- A key that calls shooting stars or stops the time

## Decided without asking

1. Meteors only pass and hit nothing, so that a village is never destroyed by chance.
2. Lanterns rise from the villages every evening, without people, until people exist.
3. The lights in the sky come after snow only, so that they stay something special.
4. Fireflies are gone in rain, storm and snow.
5. The shape stands on one side of the world only, where it is seen from garden and town.
6. Stars are drawn as points and not in the shader of the sky, because small stars stay sharp that way.
   The band and all else in the sky are in the shader of the dome (`sky-wonders.js`).
7. Meteors have their own small drawing (`falling-stars.js`) instead of the strokes of magic: their tails
   are far longer. Their light on the land uses the lamp of the spells, and a spell goes first.
8. The middle of the rainbow is raised a little, so that it stands well above the mountains.
9. Under a cover of clouds sun and moon shine through softly: warm by day, silver in rain, lilac over
   falling snow. In the evening and morning a strip of light burns below the clouds. Without it, rain and
   snow looked much alike.
10. In fog there are fireflies and lanterns too, but fewer stars. Lanterns go out sooner when rain comes.
11. At the edge of the world torn clouds blow against her.
