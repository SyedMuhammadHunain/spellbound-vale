// Trodden paths: from the garden to every village and up the big mountain, and from its middle to every door.
import * as THREE from 'three';
import { TRAIL_PLACES } from './mountains.js';
import { noise, pondAt, smooth, VILLAGES } from './ground.js';
import { villageSites } from './villages.js';

const HALF = 1.5; // metres from the middle of a path to its edge
const REACH = 6; // further away nobody needs to know the distance
const CELL = 12;

// Through these places. A path may begin on another one.
export const PATHS = {
  farm: [[0, 5], [-3, 24], [-20, 44], [-47, 64], [-68, 90], [-80, 111], [-87, 117], [-98, 118]],
  forest: [[-47, 64], [-88, 60], [-145, 74], [-205, 60], [-262, 66], [-281, 67], [-295, 73]],
  hill: [[0, 5], [-14, 7], [-34, 8], [-54, -12], [-66, -52], [-120, -84], [-178, -128], [-212, -186], [-247, -224], [-255, -241], [-260, -258]],
  lake: [[0, 5], [16, 6], [34, 6], [54, -14], [76, -44], [120, -58], [154, -80], [168, -102], [161, -121]],
  mountain: [[34, 6], [52, 34], [74, 74], [88, 122], [105, 158], [109, 184], ...TRAIL_PLACES],
  fort: [[34, 6], [84, 6], [134, -14], [190, -28], [250, -52], [292, -60], [316, -60]],
};

const segments = Object.values(PATHS).flatMap((places) => {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const points = curve.getSpacedPoints(Math.round(curve.getLength() / 4));
  return points.slice(1).map((to, i) => [points[i].x, points[i].z, to.x, to.z]);
});

// From the end of the long path to the doors
for (const { village, isBuilding, kind, long, x, z, turn, depth = 0, door = [0, depth / 2] } of villageSites()) {
  if (!isBuilding && kind !== 'jetty') continue;
  const [dx, dz] = kind === 'jetty' ? [long / 2 + 0.6, 0] : door;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [doorX, doorZ] = [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
  if (!pondAt(doorX, doorZ)) segments.push([doorX, doorZ, ...PATHS[village].at(-1)]);
}

// Which pieces of path are near each square of land
const near = new Map();
const keyOf = (i, j) => i * 4096 + j;
for (const segment of segments) {
  const [x0, z0, x1, z1] = segment;
  const cell = (value) => Math.floor(value / CELL);
  for (let i = cell(Math.min(x0, x1) - REACH); i <= cell(Math.max(x0, x1) + REACH); i++) {
    for (let j = cell(Math.min(z0, z1) - REACH); j <= cell(Math.max(z0, z1) + REACH); j++) {
      const key = keyOf(i, j);
      if (!near.has(key)) near.set(key, []);
      near.get(key).push(segment);
    }
  }
}

// Metres to the middle of the nearest path; Infinity when it is far away.
export function pathDistance(x, z) {
  let best = Infinity;
  for (const [x0, z0, x1, z1] of near.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const [dx, dz] = [x1 - x0, z1 - z0];
    const share = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - x0 - dx * share, z - z0 - dz * share));
  }
  return best;
}

// How much a place belongs to a path, from 0 to 1. The edges are not straight.
export function pathAt(x, z) {
  const distance = pathDistance(x, z);
  return distance > HALF + 2 ? 0 : smooth((HALF + 0.7 + noise(x / 4, z / 4, 60) * 0.5 - distance) / 1.3);
}
