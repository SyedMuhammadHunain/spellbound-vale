// The villages: what stands where, and which way it is turned. Places are metres from the middle of the village.
import { putTogether } from './building-parts.js';
import { KINDS } from './buildings.js';
import { groundHeight, VILLAGES, WATER_DROP, waterHeight } from './ground.js';
import { THINGS } from './things.js';

const PLACES = {
  farm: [
    { kind: 'farmhouse', smokes: true, x: -9, z: -12, turn: 0.35, roof: '#d9743a' },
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
    { kind: 'cart', x: 6, z: -6, turn: 0.9 }, { kind: 'cart', x: 9.5, z: 13.5, turn: -0.4 },
    { kind: 'barrel', x: -4.6, z: -11.4 }, { kind: 'barrel', x: -4.2, z: -12.4 }, { kind: 'barrel', x: 11.3, z: 3.4 },
    { kind: 'crate', x: -4.3, z: -1.6, turn: 0.3 }, { kind: 'crate', x: 6.6, z: 4.8, turn: 0.8 }, { kind: 'crate', x: 4.3, z: -16, turn: 0.2 },
    { kind: 'fence', x: 19, z: -4, turn: 1.4, long: 6 }, { kind: 'fence', x: -17, z: -7, turn: 1.1, long: 6 },
    { kind: 'lantern', x: -3, z: -5 }, { kind: 'lantern', x: 8, z: 1 },
  ],
  lake: [
    { kind: 'stiltHouse', x: -21, z: -5.5, turn: 1.57, roof: '#d8a24a' },
    { kind: 'stiltHouse', x: -27, z: 11.5, turn: 1.2, roof: '#4f8f8a', shutters: '#d9743a', boards: ['#8fa9ad', '#84a0a5', '#9ab3b6'] },
    { kind: 'stiltHouse', x: -23, z: -20, turn: 1.9, roof: '#b5533f', shutters: '#f0e2c0', rise: 2.7 },
    { kind: 'stiltHouse', x: -35, z: -30, turn: 2.2, roof: '#7a8f4a', shutters: '#c9553f', boards: ['#c9a06a', '#bf9660', '#d3aa75'] },
    { kind: 'smokehouse', smokes: true, x: -2, z: -11, turn: -0.9, roof: '#4a4f5c' },
    { kind: 'shed', x: -4, z: 12, turn: 2.3, roof: '#5f8f96', boards: ['#6f97a0', '#668d96', '#7aa3ab'] },
    { kind: 'jetty', x: -14.5, z: 2.8, long: 7.4 }, { kind: 'jetty', x: -21.9, z: 2.8, long: 7.4 }, { kind: 'jetty', x: -29.3, z: 2.8, long: 7.4 },
    { kind: 'jetty', x: -14.4, z: -5.5, long: 6 }, { kind: 'jetty', x: -20, z: 14.2, turn: 1.2 - 1.57, long: 6 },
    { kind: 'jetty', x: -16.4, z: -22.3, turn: 0.33, long: 6 }, { kind: 'jetty', x: -29.4, z: -34, turn: 0.63, long: 6 },
    { kind: 'boat', x: -26, z: 5.3, turn: 0.1, paint: '#c9553f' }, { kind: 'boat', x: -32, z: 0.4, turn: 2.9, paint: '#3f7fc4', sail: '#e2622f' },
    { kind: 'boat', x: -20.5, z: 5.2, turn: -0.15, paint: '#f0b429' }, { kind: 'boat', x: -31.5, z: -16, turn: 1.9, paint: '#5f9f6a' },
    { kind: 'fishRack', x: -6, z: -3.5, turn: 1.4 }, { kind: 'fishRack', x: -2.5, z: -4.2, turn: 1.4 }, { kind: 'fishRack', x: -8, z: -14, turn: 0.5 },
    { kind: 'barrel', x: -8.5, z: 5.2 }, { kind: 'barrel', x: -7.7, z: 5.9 }, { kind: 'barrel', x: -0.3, z: 9.2 },
    { kind: 'crate', x: -8.8, z: 6.6, turn: 0.4 }, { kind: 'crate', x: -4.6, z: -8.2, turn: 0.9 }, { kind: 'crate', x: -7.2, z: 7.6, turn: 0.1 },
    { kind: 'lantern', x: -9.4, z: 1 }, { kind: 'lantern', x: -9.2, z: -7.6 }, { kind: 'well', x: 5, z: 1, turn: 1, roof: '#5f8f96' },
    { kind: 'cart', x: 9.5, z: 6, turn: 2.4 },
  ],
  forest: [
    { kind: 'cabin', smokes: true, x: -14, z: -7, turn: 1.05, roof: '#5f7f3f', porch: true },
    { kind: 'cabin', x: 10, z: -13, turn: -0.65, roof: '#6d5a3c', width: 5, depth: 4.4, rise: 2.9, logs: ['#7a4a30', '#6f432b', '#855336'] },
    { kind: 'cabin', smokes: true, x: 15.5, z: 7, turn: -1.95, roof: '#7a9448', width: 7, depth: 5, porch: true, logs: ['#a8784a', '#9c6e43', '#b38352'] },
    { kind: 'cabin', x: -9, z: 14.5, turn: 2.6, roof: '#4f6f45', width: 5.4, rise: 2.2 },
    { kind: 'lookout', x: -3, z: -18, turn: 0.15, roof: '#c9483a' },
    { kind: 'well', x: 1.5, z: 1, turn: 0.7, roof: '#5f7f3f' },
    { kind: 'woodPile', x: -13, z: 1.8, turn: 1.4 }, { kind: 'woodPile', x: 4.5, z: -9, turn: -0.7 }, { kind: 'woodPile', x: 9.3, z: 14, turn: -2.6 },
    { kind: 'lantern', x: -6, z: -4, turn: 0.4 }, { kind: 'lantern', x: 6, z: 7.5, turn: 2.6 }, { kind: 'lantern', x: 6, z: -4, turn: 1.8 }, { kind: 'lantern', x: -5, z: 8.5, turn: 5 },
    { kind: 'barrel', x: -9.2, z: -11.6 }, { kind: 'barrel', x: 16.8, z: 1 }, { kind: 'crate', x: -4, z: 12, turn: 0.5 }, { kind: 'crate', x: 14, z: -9.4, turn: 0.2 },
    { kind: 'cart', x: 3.5, z: 12.5, turn: 0.6 },
    { kind: 'fence', x: 21, z: -11, turn: 1.3, long: 6 }, { kind: 'fence', x: -20.5, z: 5, turn: 1.7, long: 6 },
  ],
  hill: [
    { kind: 'windmill', x: 12, z: 12, turn: 0.75, roof: '#a8503a' },
    { kind: 'chapel', x: -9, z: -10.5, turn: -0.75, roof: '#4f6a94' },
    { kind: 'stoneHouse', x: -14, z: 8, turn: 2.05, roof: '#5d6f8f', smokes: true },
    { kind: 'stoneHouse', x: 6, z: -16, turn: -0.2, roof: '#8a5648', width: 7, shutters: '#6f8f4a', smokes: true },
    { kind: 'stoneHouse', x: 17, z: -4.5, turn: -1.5, roof: '#6d7f6a', width: 5.4, depth: 4.4, rise: 3, shutters: '#c98f3a' },
    { kind: 'well', x: 1, z: -1, turn: 0.3, roof: '#5d6f8f' },
    { kind: 'stoneWall', x: 1, z: 21.5, turn: 0.1, long: 8 }, { kind: 'stoneWall', x: -8.5, z: 19, turn: -0.5, long: 7 }, { kind: 'stoneWall', x: -21.5, z: -3, turn: 1.4, long: 7 },
    { kind: 'stoneWall', x: 18, z: -14, turn: -0.9, long: 7 }, { kind: 'stoneWall', x: 21.5, z: 5, turn: 1.75, long: 6 },
    { kind: 'bench', x: -2.5, z: 2.6, turn: 2.2 }, { kind: 'bench', x: 4.6, z: 1.4, turn: -1.9 }, { kind: 'bench', x: -1, z: 19, turn: 0.1 },
    { kind: 'lantern', x: -4, z: -3.5, turn: 0.6 }, { kind: 'lantern', x: 6, z: 6, turn: 2 }, { kind: 'lantern', x: 10, z: -7, turn: 3 },
    { kind: 'barrel', x: 7, z: 13.6 }, { kind: 'barrel', x: 7.4, z: 14.6 }, { kind: 'crate', x: 14.2, z: 6.8, turn: 0.4 },
    { kind: 'cart', x: -3, z: 11, turn: 2.6 }, { kind: 'fence', x: 12, z: 20, turn: -0.3, long: 6 }, { kind: 'woodPile', x: -9, z: 13, turn: 2.4 },
  ],
  fort: [
    { kind: 'gate', x: -16, z: 0, turn: -1.57 },
    { kind: 'ruinedTower', x: -12, z: -16, turn: 0.6, tall: 15, height: 15.4, ruin: [2.4, 4], flag: '#b03a3a' },
    { kind: 'ruinedTower', x: 15, z: -13, turn: -0.8, tall: 10, height: 9.1, ruin: [1, 5] },
    { kind: 'ruinedTower', x: 13, z: 15.5, turn: -2.4, tall: 6, height: 5.6, ruin: [4, 3.5] },
    { kind: 'hall', x: 3, z: 1, turn: 0.15 },
    { kind: 'fallenWall', x: -15.6, z: -9.2, turn: 1.75, long: 6 }, { kind: 'fallenWall', x: -14.6, z: 9.8, turn: 1.4, long: 8 },
    { kind: 'fallenWall', x: 1.5, z: -17, turn: -0.08, long: 10 }, { kind: 'fallenWall', x: 17, z: 2, turn: 1.6, long: 9 },
    { kind: 'fallenWall', x: -1, z: 18, turn: 0.1, long: 10 },
    { kind: 'crate', x: -9, z: -4.2, turn: 0.3 }, { kind: 'crate', x: -8.2, z: -5.2, turn: 0.9 }, { kind: 'crate', x: 9.5, z: -9, turn: 0.2 }, { kind: 'crate', x: 7.4, z: 12.4, turn: 1.2 },
    { kind: 'barrel', x: -9.8, z: 5.4 }, { kind: 'barrel', x: 11, z: 9.6 }, { kind: 'cart', x: -7, z: 10.4, turn: 0.5 },
  ],
};

// One building or thing at x, z. item says what it is, see PLACES.
export function siteOf(item) {
  const isBuilding = item.kind in KINDS;
  const site = { turn: 0, isBuilding, ...(isBuilding ? KINDS : THINGS)[item.kind], ...item, y: groundHeight(item.x, item.z) };
  if (site.motion) site.clock = 0;
  site.create = () => putTogether(site);
  return site;
}

export function villageSites() {
  return Object.entries(PLACES).flatMap(([village, list]) => list.map((item, seed) => {
    const site = siteOf({ ...item, village, seed, x: VILLAGES[village].x + item.x, z: VILLAGES[village].z + item.z });
    if (site.floats || site.isOnWater) site.y = waterHeight(VILLAGES[village].shore) + (site.floats ? 0 : WATER_DROP);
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
