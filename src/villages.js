// The villages: what stands where, and which way it is turned. Places are metres from the middle of the village.
import { putTogether } from './building-parts.js';
import { KINDS } from './buildings.js';
import { groundHeight, VILLAGES } from './ground.js';
import { THINGS } from './things.js';

const PLACES = {
  farm: [
    { kind: 'farmhouse', x: -9, z: -12, turn: 0.35, roof: '#d9743a' },
    { kind: 'farmhouse', x: 11, z: -11, turn: -0.5, roof: '#c9553f', width: 6, rise: 3.3 },
    { kind: 'farmhouse', x: 15, z: 7, turn: -1.9, roof: '#8f9f4a', width: 8, plaster: ['#eed9b0', '#e8cfa0', '#f2e0bc'] },
    { kind: 'barn', x: -14, z: 8, turn: 0.5, roof: '#5d6a78' },
    { kind: 'shed', x: 1, z: -17, turn: 0.1, roof: '#a9744a' },
    { kind: 'stall', x: -2, z: -1, turn: 0.6, roof: '#d8433b' },
    { kind: 'stall', x: 4.5, z: 3, turn: -1.3, roof: '#3f7fc4', goods: ['#f0b429', '#c86ad0', '#e2622f'] },
    { kind: 'well', x: 2, z: -8, turn: 0.4 },
    { kind: 'field', x: -2, z: 18.5, turn: 0.08 },
    { kind: 'fence', x: -2.3, z: 15.2, turn: 0.08, long: 8 }, { kind: 'fence', x: -1.7, z: 22, turn: 0.08, long: 8 },
    { kind: 'fence', x: 2.8, z: 18.2, turn: 1.65, long: 5 }, { kind: 'fence', x: -6.8, z: 19, turn: 1.65, long: 5 },
    { kind: 'haystack', x: -4.5, z: 9.5 }, { kind: 'haystack', x: -7, z: 12.2, size: 0.8 },
    { kind: 'bale', x: -6.5, z: 1, turn: 0.5 }, { kind: 'bale', x: -5.3, z: 0.2, turn: 1.1 }, { kind: 'bale', x: -20.5, z: 12, turn: 0.2 },
    { kind: 'cart', x: 5.5, z: -4, turn: 0.9 }, { kind: 'cart', x: 9.5, z: 13.5, turn: -0.4 },
    { kind: 'barrel', x: -4.6, z: -11.4 }, { kind: 'barrel', x: -4.2, z: -12.4 }, { kind: 'barrel', x: 11.3, z: 3.4 },
    { kind: 'crate', x: -4.3, z: -1.6, turn: 0.3 }, { kind: 'crate', x: 6.6, z: 4.8, turn: 0.8 }, { kind: 'crate', x: 4.3, z: -16, turn: 0.2 },
    { kind: 'fence', x: 19, z: -4, turn: 1.4, long: 6 }, { kind: 'fence', x: -17, z: -7, turn: 1.1, long: 6 },
    { kind: 'lantern', x: -3, z: -5 }, { kind: 'lantern', x: 8, z: 1 },
  ],
};

export function villageSites() {
  return Object.entries(PLACES).flatMap(([village, list]) => list.map((item, seed) => {
    const [x, z] = [VILLAGES[village].x + item.x, VILLAGES[village].z + item.z];
    const isBuilding = item.kind in KINDS;
    const site = { turn: 0, isBuilding, ...(isBuilding ? KINDS : THINGS)[item.kind], ...item, village, seed, x, z, y: groundHeight(x, z) };
    site.create = () => putTogether(site);
    return site;
  }));
}

const footprints = Object.groupBy(villageSites().filter((site) => site.width), (site) => site.village);

// Metres from here to the nearest building, well or field of a village; less than 0 inside.
export function wallDistance(x, z) {
  let nearest = Infinity;
  for (const [name, village] of Object.entries(VILLAGES)) {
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
