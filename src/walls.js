// How far it is from a place to the nearest building.
import { fieldSites } from './field-things.js';
import { gardenSites } from './house-gardens.js';
import { VILLAGES } from './ground.js';
import { TOWN, townSites } from './town.js';
import { villageSites } from './villages.js';

const footprints = Object.groupBy([...villageSites(), ...fieldSites(), ...townSites(), ...gardenSites()].filter((site) => site.width), (site) => site.village);
const areas = [...Object.entries(VILLAGES), ['fields', { x: 262, z: 29, r: 60 }], ['town', TOWN], ['garden', { x: 0, z: -2, r: 24 }]]; // the last one is the garden where the game begins

// Metres from here to the nearest building, well or field of a village; less than 0 inside.
export function wallDistance(x, z) {
  let nearest = Infinity;
  for (const [name, village] of areas) {
    if (Math.hypot(x - village.x, z - village.z) > village.r + 12) continue;
    for (const { x: sx, z: sz, turn, width, depth } of footprints[name] ?? []) {
      const [dx, dz] = [x - sx, z - sz];
      const across = Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) - width / 2;
      const along = Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) - depth / 2;
      nearest = Math.min(nearest, Math.max(across, along));
    }
  }
  return nearest;
}
