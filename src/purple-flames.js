// The three purple flames that keep the gate of the black castle shut. Each is put out in another way: one with ice,
// one with the storm, and one only by winning a fight. Only rules here; purple-flames-view.js draws them.
import { FLAMES } from './dark-places.js';
import { groundHeight } from './ground.js';

export const BOWL_HIGH = 1.15; // metres from the ground to the foot of the flame
const MIDDLE = 0.6; // metres above that, there one aims
const RIGHT = { ice: 'ice', wind: 'storm' }; // the third one has no spell
const AIMS = 1.3; // metres beside it she may aim
const REACH = 30; // metres; further away a spell is not meant for it
const ARRIVES = 0.8; // seconds until a spell that she aimed is there
const STORM_REACH = 6;
const BLAST_REACH = 1.5;
const FLARE_TIME = 1.2; // seconds; so it flares at most once in this time
const HINT_AGAIN = 5;

// isOut(id), canPut(): is the time for it. isFighting(). onOut(id). onWrong(id, or 'early'): for the hint
export function createPurpleFlames({ isOut, canPut, isFighting, onOut, onWrong }) {
  const list = Object.entries(FLAMES).map(([id, { x, z }]) => ({ id, x, z, y: groundHeight(x, z) + BOWL_HIGH, flare: 0, wait: null, sawStorm: false, sawIce: false }));
  let untilHint = 0;

  function resolve(flame, spell) {
    if (isOut(flame.id) || (flame.id === 'fight' && isFighting())) return;
    if (canPut() && spell === RIGHT[flame.id]) return onOut(flame.id);
    if (flame.flare === 0) flame.flare = 1;
    if (untilHint > 0) return;
    untilHint = HINT_AGAIN;
    onWrong(canPut() ? flame.id : 'early');
  }

  return {
    list,

    // She casts; eyes and way, 1 long, are hers.
    cast(spell, eyes, way) {
      for (const flame of list) {
        const [x, y, z] = [flame.x - eyes.x, flame.y + MIDDLE - eyes.y, flame.z - eyes.z];
        const ahead = x * way.x + y * way.y + z * way.z;
        if (ahead < 0 || ahead > REACH) continue;
        if (Math.hypot(x - way.x * ahead, y - way.y * ahead, z - way.z * ahead) < AIMS) flame.wait = { spell, left: ARRIVES };
      }
    },
    // A fireball or lightning bursts here.
    blast(point, radius) {
      for (const flame of list) if (Math.hypot(point.x - flame.x, point.y - flame.y - MIDDLE, point.z - flame.z) < radius + BLAST_REACH) resolve(flame, 'fireball');
    },

    // storm: see world.wind. isFrozenAt(place): see spells.js
    update(dt, { storm, isFrozenAt }) {
      untilHint -= dt;
      for (const flame of list) {
        flame.flare = Math.max(0, flame.flare - dt / FLARE_TIME);
        if (flame.wait && (flame.wait.left -= dt) <= 0) {
          const { spell } = flame.wait;
          flame.wait = null;
          resolve(flame, spell);
        }
        // Once for each storm that comes near, and once for each time the ground freezes
        const isStorm = storm.w > 0.2 && Math.hypot(storm.x - flame.x, storm.y - flame.z) < STORM_REACH;
        const isIce = isFrozenAt(flame);
        if (isStorm && !flame.sawStorm) resolve(flame, 'storm');
        if (isIce && !flame.sawIce) resolve(flame, 'ice');
        [flame.sawStorm, flame.sawIce] = [isStorm, isIce];
      }
    },

    // The one that still burns nearest to here, or null
    nearest(feet) {
      const away = (f) => Math.hypot(f.x - feet.x, f.z - feet.z);
      return list.filter((f) => !isOut(f.id)).reduce((best, f) => (!best || away(f) < away(best) ? f : best), null);
    },
  };
}
