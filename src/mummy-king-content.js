// What stands and lives in the desert of Oshenne, built by the region kit when she comes near: the pyramid with its
// puzzles and traps, the living sand, and the king.
import * as THREE from 'three';
import { createDesertSand } from './desert-sand.js';
import { floorAt as landAt, groundHeight } from './ground.js';
import { BOSS } from './mummy-king-boss.js';
import { createPlay } from './pyramid-play.js';
import { PYRAMID, roomAt } from './pyramid-plan.js';
import { createPyramid } from './pyramid.js';
import { DESERT } from './region-mummy-king.js';

const SLEEPS_AT = 9; // metres from the throne: nearer, and he wakes
export const SAYS = {
  noFlying: 'The stones are too heavy with sand. You cannot fly in here.',
  caught: 'The sand has brought you back to the door.',
  solved: 'Somewhere a stone door sinks into the floor.',
};

const isSand = (x, z) => Math.hypot(x - DESERT.x, z - DESERT.z) < DESERT.bare + 6 && !roomAt(x, z);
const broken = (structure) => structure.pieces.filter((p) => p.state !== 'solid').length > structure.pieces.length / 2;

export function build(kit) {
  const floor = groundHeight(PYRAMID.x, PYRAMID.z);
  const floorUnder = landAt ?? groundHeight;
  // The kit puts away what it was given, so nothing is taken back by hand here.
  const pyramid = createPyramid({ scene: { add: kit.add, remove() {} }, structures: { push: (...all) => all.forEach(kit.structure), indexOf: () => -1 }, floor });
  const play = createPlay({ scene: { add: kit.add, remove() {} }, pyramid });
  const sand = createDesertSand({ scene: { add: kit.add, remove() {} }, floorAt: (x, z) => floorUnder(x, z), isSand });
  kit.bosses?.add(BOSS);
  let wake = 0;
  let isWoken = false;
  let wasInside = false;

  return {
    update(dt, now) {
      const { feet, night } = now;
      for (const happened of play.update(dt, { feet, night, camera: now.camera?.position ?? now.camera })) {
        if (happened.what === 'solved') kit.say(SAYS.solved, 4);
        else {
          kit.player.feet.copy(happened.back);
          kit.player.eyes.set(happened.back.x, happened.back.y + 1.4, happened.back.z);
          kit.say(SAYS.caught, 3);
        }
      }
      const isInside = pyramid.isInside(feet);
      if (isInside !== wasInside) {
        wasInside = isInside;
        kit.player.noFly = isInside; // set only when she comes or goes: a fight has its own say
        if (isInside) kit.say(SAYS.noFlying, 3);
      }
      // He sleeps until she stands before him.
      const throne = BOSS.arena.statues;
      if (!isWoken && isInside && roomAt(feet.x, feet.z)?.id === 'king' && feet.x - (PYRAMID.x - 11) < SLEEPS_AT + 8) {
        isWoken = Boolean(kit.bosses?.start(BOSS.id, {}));
      }
      wake += ((isWoken && throne ? 1 : 0) - wake) * Math.min(1, dt * 0.7);
      pyramid.update(dt, { look: kit.player.eyes, wake });
      sand.update(dt, { feet, night });
    },
    hear(point, radius, isBlast) {
      play.hear(point, radius, isBlast);
      sand.hear(point, radius);
      const wall = pyramid.structures.find((s) => s.name === 'beamwall');
      if (wall && broken(wall)) play.breakWall('statues', 'crack');
    },
    things: [{ isNear: (feet) => play.isNear(feet), use: () => play.turnNear(kit.player.feet), words: 'E: turn the mirror' }],
    dispose() {},
  };
}
