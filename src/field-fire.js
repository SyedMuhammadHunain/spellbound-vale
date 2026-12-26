// Fire in the fields. Dry wheat and corn burn, and the fire runs on to what stands beside it, faster with the
// wind. Tracks, water and green plants stop it. Only the rules, metre by metre; effects.js draws the flames.
import { groundHeight } from './ground.js';
import { cropAt } from './fields.js';

const BURNS = [2.6, 4.6]; // seconds
const JUMPS = 1.5; // chances to reach a place beside it, per second
const WIND = [0.86, 0.5];
const RAIN_QUENCHES = 5; // times as fast
const TOO_WET = 0.55;
const FLAMES = 6; // per second for each place
const MOST_FLAMES = 750; // per second for all
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const keyOf = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;

export function createFieldFire(meadow) {
  const burning = new Map(); // key → { x, z, tall, left, isBlack }
  const middle = { x: 0, y: 0, z: 0 };

  function light(x, z) {
    const [cx, cz] = [Math.floor(x) + 0.5, Math.floor(z) + 0.5];
    const crop = cropAt(cx, cz);
    const key = keyOf(cx, cz);
    if (!crop?.isDry || burning.has(key) || meadow.isBurnt(cx, cz) || meadow.grownAt(cx, cz) < 0.5) return;
    const lasts = BURNS[0] + Math.random() * (BURNS[1] - BURNS[0]);
    burning.set(key, { x: cx, z: cz, tall: crop.tall * meadow.heightAt(cx, cz), left: lasts, lasts });
  }

  return {
    get count() { return burning.size; },
    get places() { return burning.values(); }, // each with x and z, for their sound

    ignite(point, radius) {
      for (let x = Math.floor(point.x - radius); x <= point.x + radius; x++) for (let z = Math.floor(point.z - radius); z <= point.z + radius; z++) {
        if (Math.hypot(x + 0.5 - point.x, z + 0.5 - point.z) < radius) light(x, z);
      }
    },

    putOut(point, radius) {
      for (const [key, { x, z }] of burning) if (Math.hypot(x - point.x, z - point.z) < radius) burning.delete(key);
    },

    // weather: rain and wet of the look, see day.js. effects: draws flames, if given.
    update(dt, { rain, wet }, effects) {
      if (burning.size === 0) return;
      const flames = Math.min(FLAMES, MOST_FLAMES / burning.size) * dt;
      Object.assign(middle, { x: 0, y: 0, z: 0 });
      for (const [key, place] of [...burning]) {
        const { x, z, tall, lasts } = place;
        place.left -= dt * (1 + (RAIN_QUENCHES - 1) * rain);
        const share = place.left / lasts;
        if (share < 0.55 && !place.isBlack) {
          place.isBlack = true;
          meadow.burn({ x, z }, 0.72, true);
        }
        if (place.left <= 0) {
          burning.delete(key);
          continue;
        }
        const y = groundHeight(x, z);
        middle.x += x / burning.size; middle.y += y / burning.size; middle.z += z / burning.size;
        if (effects && Math.random() < flames) effects.fieldFlame({ x, y, z }, tall * Math.min(1, share * 1.6), burning.size);
        if (share > 0.8 || rain > 0.3 || wet > TOO_WET) continue;
        for (const [dx, dz] of BESIDE) {
          const withWind = 1 + 0.75 * (dx * WIND[0] + dz * WIND[1]);
          if (Math.random() < JUMPS * withWind * 0.28 * dt) light(x + dx, z + dz);
        }
      }
      if (effects && burning.size > 6) effects.fireLight(middle, burning.size);
    },
  };
}
