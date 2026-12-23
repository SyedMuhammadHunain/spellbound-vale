// The villages: what stands where, and which way it is turned. Places are metres from the middle of the village.
import { createBuilding, KINDS } from './buildings.js';
import { groundHeight, VILLAGES } from './ground.js';

const PLACES = {
  farm: [
    { kind: 'farmhouse', x: 0, z: 0, turn: 0.4, roof: '#d9743a' },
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
