// Ripe vegetables that wind and blasts pull out of the fields. They fly, roll, burst when they hit hard, and float.
// In the field they are only a picture, see crops.js. Pulled out, one is a loose piece like fallen fruit.
import * as THREE from 'three';
import { cropShapes } from './crop-shapes.js';
import { createPiece, loosen } from './debris.js';
import { AGES } from './fields.js';
import { groundHeight, waterAt, waterHeight } from './ground.js';
import { createLying } from './lying.js';

const MOST_LYING = 48;
const MOST_AT_ONCE = 16; // for one blast
const REACH = 0.9; // times the radius of a blast
const STORM_REACH = 4; // metres
const STORM_PULLS = 9; // per second
const SOFTENS = 0.6; // share of the speed that must be lost in a hit

// size: compared with its plant. up: metres above the ground, where it hangs. stays: its plant is left. bursts: metres per second
export const VEGETABLES = {
  corn: { size: 1.1, up: 1.2, stays: true },
  tomato: { size: 1.25, up: 0.8, stays: true, bursts: 6 },
  aubergine: { size: 1.2, up: 0.4, stays: true, bursts: 10 },
  pumpkin: { size: 0.85, up: 0.35, stays: true, bursts: 8 },
  watermelon: { size: 1.1, up: 0.3, stays: true, bursts: 7 },
  cabbage: { size: 0.85, up: 0.25, bursts: 13 },
  lettuce: { size: 1, up: 0.25, bursts: 11 },
  beet: { size: 1, up: 0.3 },
  carrot: { size: 0.8, up: 0.3 },
  onion: { size: 1.2, up: 0.2 },
};

const LOW = ['cabbage', 'lettuce', 'pumpkin', 'watermelon', 'onion', 'carrot'];

const random = (size) => (Math.random() - 0.5) * 2 * size;

// patches: see crops.js. isThere(x, z): the plants there are neither mown nor burnt nor still small.
// onPull(x, z) and onBurst(point, kind, size) are called for the picture.
export function createVegetables(patches, structures, { isThere = () => true, forget = () => {}, onPull = () => {}, onBurst = () => {} } = {}) {
  const ripe = patches.filter(({ kind, age }) => age === AGES - 1 && VEGETABLES[kind]);
  const lying = createLying(structures, MOST_LYING, forget);
  const pulled = []; // { patch, i, size, x, z }
  let untilPull = 0;

  // All that can be pulled out here: { patch, i, x, z, away }
  function near(point, radius) {
    const found = [];
    for (const patch of ripe) {
      if (Math.hypot(patch.center.x - point.x, patch.center.z - point.z) > radius + patch.radius) continue;
      for (let i = 0; i < patch.places.length; i += 4) {
        const [x, z, , size] = patch.places.subarray(i, i + 4);
        const away = Math.hypot(x - point.x, z - point.z);
        if (size > 0 && away < radius && isThere(x, z)) found.push({ patch, i, x, z, away });
      }
    }
    return found;
  }

  function pull({ patch, i, x, z }, velocityAt) {
    const { kind, places } = patch;
    const look = VEGETABLES[kind];
    const size = places[i + 3];
    pulled.push({ patch, i, size, x, z });
    places[i + 3] = look.stays ? -size : 0;
    patch.changes++;
    const scale = cropShapes[`${kind}-loose`].size.clone().multiplyScalar(size * look.size);
    const position = new THREE.Vector3(x, groundHeight(x, z) + Math.max(look.up, scale.y / 2 + 0.05), z);
    const piece = createPiece({ shape: `crop-${kind}`, position, scale, rotation: new THREE.Euler(random(1), random(3), random(1)), color: '#ffffff', burns: true, dry: true });
    loosen(piece, velocityAt(position));
    piece.spin.set(random(7), random(7), random(7));
    Object.assign(lying.add(piece), { crop: kind, before: piece.velocity.clone() });
    onPull(x, z);
  }

  // Did it lose much speed at once? Water is soft.
  function isBurst({ crop, pieces: [piece], before }) {
    const { bursts } = VEGETABLES[crop];
    if (!bursts || piece.state !== 'loose' || before.length() < bursts || piece.velocity.length() > before.length() * SOFTENS + 2) return false;
    if (before.distanceTo(piece.velocity) < bursts) return false;
    const water = waterAt(piece.position.x, piece.position.z);
    return !water || piece.position.y > waterHeight(water) + 0.6;
  }

  // Where parrots peck in the fields: some places between low plants
  const pecks = ripe.filter(({ kind }) => LOW.includes(kind)).map(({ places }) => {
    const [x, z] = places;
    return { center: new THREE.Vector3(x + 0.4, groundHeight(x + 0.4, z), z), pieces: [{ state: 'resting', burning: 0 }] };
  });

  return {
    lying: lying.list,
    pecks,

    // A blast throws up what is ripe around it, the nearest first.
    blow(point, radius, force) {
      const reach = radius * REACH;
      const low = Math.max(0, point.y - groundHeight(point.x, point.z));
      if (low > reach) return;
      const found = near(point, Math.sqrt(reach ** 2 - low ** 2)).sort((a, b) => a.away - b.away);
      for (const plant of found.slice(0, MOST_AT_ONCE)) {
        pull(plant, (position) => {
          const share = 1 - plant.away / reach;
          return position.clone().sub(point).setY(0).normalize().multiplyScalar(force * (0.25 + 0.5 * share)).setY(3 + force * (0.2 + 0.35 * Math.random()));
        });
      }
    },

    // storm: x and z of the whirlwind, w is its strength, see spells.js
    update(dt, storm) {
      lying.update(dt);
      for (const structure of [...lying.list]) {
        const [piece] = structure.pieces;
        if (isBurst(structure)) {
          onBurst(piece.position, structure.crop, piece.scale.y);
          lying.remove(structure);
        } else structure.before.copy(piece.velocity);
      }
      if (!(storm?.w > 0)) return;
      untilPull -= dt * STORM_PULLS;
      if (untilPull > 0) return;
      untilPull = 1;
      const found = near({ x: storm.x, z: storm.y }, STORM_REACH);
      if (found.length > 0) pull(found[Math.floor(Math.random() * found.length)], () => new THREE.Vector3(random(2), 6, random(2)));
    },

    // Heal: plants here carry vegetables again.
    regrow(point, radius) {
      for (let n = pulled.length - 1; n >= 0; n--) {
        const { patch, i, size, x, z } = pulled[n];
        if (Math.hypot(x - point.x, z - point.z) > radius) continue;
        patch.places[i + 3] = size;
        patch.changes++;
        pulled.splice(n, 1);
      }
    },
  };
}
