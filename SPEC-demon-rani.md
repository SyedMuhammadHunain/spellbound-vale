# Spec Delta: Demon Rani, the Final Boss

Status: approved

Module 28, the last of [CAPABILITY-MAP-V3.md](CAPABILITY-MAP-V3.md). The one who has stood behind the
mountains since the first minute. She is built last, on combat, creatures and bosses that do not exist
yet. **So this spec fixes what the owner decided; numbers and technique are checked again before its
plan.** Her shape far away comes much earlier, with [SPEC-living-sky.md](SPEC-living-sky.md).

## Objective

The owner said: she is the real and only final boss; hidden in clouds, very, very big behind the
mountains, and nobody can get to her at first; with powers that nobody else has; the fight is very hard
and happens on an island in the air with statues, many great and small stones, and something made in the
ground in the middle that glows.

**The moment that matters:** the clouds that hid her for the whole game tear open. For the first time
the player sees her face, and stands there no bigger than her fingertip.

## Before the fight

- Her blurred outline always stands behind the mountains, as living-sky describes: face hidden, never
  recognized, never reached. With each boss that falls, her diamond and horns glow a little brighter.
- When all other bosses are beaten, her diamond burns red through the clouds. A page of the book tells
  what it means. The player decides when to go; then she herself takes the witch to her island.
- She never fights before that, in no shape: no image, no double.

## How she looks

- Seen from the chest up behind the edge of the island, as high as a mountain. Only her hands come to it.
- Deep red skin, long white hair that turns into cloud, two great horns curved like a crown, with cracks of
  red light and golden chains, and a **diamond floating before her forehead,** with pieces of a broken
  crown turning around it. All this has been seen from afar before.
- **Clothes, which nobody else has:** black and gold armour with cracks of red light, as if lava were
  inside; shoulder plates like broken towers; a cloak that becomes clouds further down. Royal and
  dangerous. She is an adult and fully dressed, nothing sexual.
- Her own shape, not that of the picture the owner showed as an idea, nor of any known character.

## The model

- She gets the best model that can be found, and more work than anyone else. **The same one is used far
  away and in the last fight,** so that what stood in the clouds is what one meets.
- **From the model:** face, body, hands and movements. **Made by us:** horns, diamond, crown, armour, chains
  and cloak. That makes her like nobody else, and these parts really break.
- Looked for: tall, royal, dangerous, animated; an adult, fully dressed or dressed by us. License CC0; CC BY 4.0
  may be shown to the owner if it is truly excellent, and its maker is then named in `LICENSE.txt` only.
- No character of a film, an anime or another game, even if someone offers it for free.
- Two or three of the best are shown to the owner with name, maker, license, size and picture. **Downloads
  only after a yes;** then pictures of them in the sky of the game, and **the owner chooses.**
- Without a good one, the far figure is made in code, and the search goes on until the last fight is planned.

## The island

- About 90 m wide, floating high above a sea of clouds. The land of the player is seen small below.
- Around it stand old statues, some broken. Many stones, great and small; some float.
- **In the middle a huge carved sign in the ground, which glows.** Its colour tells what she does next,
  so it can be read in a fight: each power has its own colour and its own shape of light.
- Everything can be lifted, cut and broken. Whoever falls off is thrown back up and loses some life.

## Her powers

| Power | What happens | How it is announced | The answer |
|---|---|---|---|
| Meteors | Burning rocks fall on the island | Glowing rings where they land, 1.5 s | Step away, or send one back at her |
| Army | Creatures climb out of the sign | The sign turns, 2 s | Fight, or black hole |
| Living statues | Statues open their eyes and walk | Dust falls, eyes light up | Cut them, use their pieces |
| Falling hand | Her hand hits the island, and a part of it breaks off for good | A shadow grows, 2 s | Move, then Slash the hand while it lies there |
| Look of the diamond | A red ray sweeps over the island | The diamond grows bright, 2 s | Hide behind stones and statues |
| World upside down | The pull of the ground turns; stones and witch rise | Small stones rise first | Steer in the air, use what floats |

No other boss and no power of the player has any of these.

## The fight

- **Three forms.** First her powers one by one; then two at a time, and her armour breaks; at last the
  island is small, the sky burns, and the diamond is open.
- **It is very hard, but fair:** every attack is announced long enough for hand signs and for the mouse.
  With the webcam all announcements are somewhat longer. No attack hits without having been shown.
- **Losing:** she falls, and starts again at once **at the beginning of the form she had reached.**
- **Every hit is seen:** armour, chains, horns and at last the diamond break into real pieces.
- **The end:** the diamond bursts under `6`. Time stops, the world turns purple, a second of silence;
  then she falls apart into red light and clouds, and the sky over the land is clear for the first time.
  The place behind the mountains stays empty afterwards.

## Technical Approach (to be checked again before the plan)

- A region of its own, loaded alone, so that nothing of the land has to be drawn or moved.
- Model as above. Horns, crown, armour, chains and diamond are pieces that sleep until they are hit.
- Meteors, army and pieces have fixed upper limits. Rules of the fight are pure numbers, tested without
  drawing.

## Success Criteria

- [ ] Nobody can reach, hit or recognize her before all other bosses are beaten
- [ ] Six powers that nobody else has, each announced, and each with an answer
- [ ] The sign in the ground tells what comes, and can be read at a glance
- [ ] Losing leads back to the start of the same form at once
- [ ] Can be won with the webcam and with mouse and keyboard
- [ ] At least 35 FPS in the wildest moment at 1080p, 45 otherwise
- [ ] By the owner: it is the greatest and hardest moment of the game, and never unfair

## Boundaries

As in SPEC.md and the map, and:

- **Always:** soft flashes, within the limits that exist; an announcement before each attack.
- **Ask first:** every download; going below the speed above.
- **Never:** copying a boss, place or attack from an anime or another game; anything sexual.

## Out of Scope (Deferred)

- A choice of difficulty; a second end; voice and music

## Decided without asking

1. The player starts the last fight; it never begins by surprise.
2. Whoever falls off the island comes back, because falling to death would be unfair with a webcam.
3. After her end the sky behind the mountains is empty and clear, as a sign of the victory.
