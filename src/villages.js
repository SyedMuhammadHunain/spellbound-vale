// The villages: what stands where, and which way it is turned. Places are metres from the middle of the village.
import { createBuilding, KINDS } from './buildings.js';
import { groundHeight, VILLAGES } from './ground.js';

const PLACES = {
  farm: [
    { kind: 'farmhouse', x: -9, z: -12, turn: 0.35, roof: '#d9743a' },
    { kind: 'farmhouse', x: 11, z: -11, turn: -0.5, roof: '#c9553f', width: 6, rise: 3.3 },
    { kind: 'farmhouse', x: 15, z: 7, turn: -1.9, roof: '#8f9f4a', width: 8, plaster: ['#eed9b0', '#e8cfa0', '#f2e0bc'] },
    { kind: 'barn', x: -14, z: 8, turn: 0.5, roof: '#5d6a78' },
    { kind: 'shed', x: 1, z: -17, turn: 0.1, roof: '#a9744a' },
    { kind: 'stall', x: -2, z: -1, turn: 0.6, roof: '#d8433b' },
    { kind: 'stall', x: 4.5, z: 3, turn: -1.3, roof: '#3f7fc4', goods: ['#f0b429', '#c86ad0', '#e2622f'] },
  ],
};

export function villageSites() {
  return Object.entries(PLACES).flatMap(([village, list]) => list.map((item, seed) => {
    const [x, z] = [VILLAGES[village].x + item.x, VILLAGES[village].z + item.z];
    const { build, ...traits } = KINDS[item.kind];
    const site = { turn: 0, isBuilding: true, ...traits, ...item, village, seed, x, z, y: groundHeight(x, z) };
    site.create = () => createBuilding(site);
    return site;
  }));
}

const footprints = Object.groupBy(villageSites().filter((site) => site.width), (site) => site.village);

// Metres from here to the nearest wall of a village; less than 0 inside.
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
