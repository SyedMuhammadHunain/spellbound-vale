// Trodden paths: from the garden to every village and up the big mountain, and from its middle to every door.
import * as THREE from 'three';
import { TRAIL_PLACES } from './mountains.js';
import { REGIONS } from './region-list.js';
import { noise, pondAt, smooth, VILLAGES } from './ground.js';
import { LANE_HALF, LANES, MARKET } from './town.js';
import { villageSites } from './villages.js';

const HALF = 1.5; // metres from the middle of a path to its edge
const NEAR = 6; // further away nobody needs to know the distance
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

// Narrow tracks of earth between the fields. One begins and one ends on the path to the fort.
export const TRACKS = {
  toFarmstead: [[228.2, -43.8], [228.2, -30], [228.2, -16], [228.25, -5.5], [229.6, -1.7], [234, -1.25], [241, -1.25], [247, -0.6], [251, 3], [254, 8]],
  yard: [[254, 8], [255.4, 11.5], [256.5, 14.5], [257, 18], [259, 20.6], [262, 20]],
  toHouse: [[250.6, 17.3], [253.6, 17], [256.9, 17]],
  toBarn: [[259.4, 8.6], [255, 10]],
  toShed: [[266.4, 18.9], [264, 20], [261.5, 20.3]],
  toGreenhouse: [[255.7, 22.6], [256.4, 20.4], [257.4, 18.6]],
  east: [[247, -0.6], [256, -1.25], [268, -1.25], [284, -1.25], [297, -1.25]],
  north: [[273.25, -1.25], [273.25, -14], [273.25, -27], [273, -34], [271, -45], [269, -57]],
  south: [[262, 20], [267, 26], [271, 29], [272.6, 33], [272.75, 44], [272.75, 57], [272.75, 70], [272.75, 88]],
  middle: [[253.5, 58.25], [262, 58.25], [284, 58.25], [316, 58.25]],
  back: [[295.25, 58.25], [295.25, 44], [295.25, 31], [296.6, 22], [297.2, 10], [297, -1.25]],
};
const TRACK_HALF = 0.75;
// The ways of the regions, see `path` in region-list.js
const OWN = REGIONS.filter((region) => region.path).map((region) => region.path.map(({ x, z }) => [x, z]));

const segments = [...Object.values(PATHS), ...OWN, ...Object.values(TRACKS)].flatMap((places, n) => {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const points = curve.getSpacedPoints(Math.round(curve.getLength() / 4));
  const narrower = n < Object.keys(PATHS).length + OWN.length ? 0 : HALF - TRACK_HALF;
  return points.slice(1).map((to, i) => [points[i].x, points[i].z, to.x, to.z, narrower]);
});

// From the end of the long path to the doors
for (const { village, isBuilding, kind, long, x, z, turn, depth = 0, door = [0, depth / 2] } of villageSites()) {
  if (!isBuilding && kind !== 'jetty') continue;
  const [dx, dz] = kind === 'jetty' ? [long / 2 + 0.6, 0] : door;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [doorX, doorZ] = [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
  if (!pondAt(doorX, doorZ)) segments.push([doorX, doorZ, ...PATHS[village].at(-1), 0]);
}

// The lanes of the town and its market place. Less than 0 at the end means wider than a path.
for (const places of Object.values(LANES)) for (let i = 1; i < places.length; i++) segments.push([...places[i - 1], ...places[i], HALF - LANE_HALF]);
segments.push([MARKET.x, MARKET.z, MARKET.x + 0.01, MARKET.z, HALF - MARKET.r]);

// Which pieces of path are near each square of land
const near = new Map();
const keyOf = (i, j) => i * 4096 + j;
for (const segment of segments) {
  const [x0, z0, x1, z1, narrower] = segment;
  const reach = NEAR - Math.min(0, narrower);
  const cell = (value) => Math.floor(value / CELL);
  for (let i = cell(Math.min(x0, x1) - reach); i <= cell(Math.max(x0, x1) + reach); i++) {
    for (let j = cell(Math.min(z0, z1) - reach); j <= cell(Math.max(z0, z1) + reach); j++) {
      const key = keyOf(i, j);
      if (!near.has(key)) near.set(key, []);
      near.get(key).push(segment);
    }
  }
}

// Metres to the middle of the nearest path; Infinity when it is far away. A narrow track counts as further away.
export function pathDistance(x, z) {
  let best = Infinity;
  for (const [x0, z0, x1, z1, narrower] of near.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const [dx, dz] = [x1 - x0, z1 - z0];
    const share = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - x0 - dx * share, z - z0 - dz * share) + narrower);
  }
  return best;
}

// How much a place belongs to a path, from 0 to 1. The edges are not straight.
export function pathAt(x, z) {
  const distance = pathDistance(x, z);
  return distance > HALF + 2 ? 0 : smooth((HALF + 0.7 + noise(x / 4, z / 4, 60) * 0.5 - distance) / 1.3);
}

// The tracks for shaders: how much of one is here. The map of the land is too coarse for something so narrow.
const lines = Object.values(TRACKS).flatMap((places) => {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const points = places.length < 9 && places.every(([x, z]) => x === places[0][0] || z === places[0][1]) ? [curve.getPoint(0), curve.getPoint(1)] : curve.getSpacedPoints(Math.round(curve.getLength() / 6));
  return points.slice(1).map((to, i) => [points[i].x, points[i].z, to.x, to.z]);
});
const edge = (n, pick) => pick(...lines.flatMap((line) => [line[n], line[n + 2]])) + (pick === Math.min ? -2 : 2);
export const TRACK = `
  const vec4 TRACK_LINE[${lines.length}] = vec4[](${lines.map((line) => `vec4(${line.map((v) => v.toFixed(2))})`)});
  float trackAt(vec2 place) {
    if (place.x < ${edge(0, Math.min).toFixed(1)} || place.y < ${edge(1, Math.min).toFixed(1)} || place.x > ${edge(0, Math.max).toFixed(1)} || place.y > ${edge(1, Math.max).toFixed(1)}) return 0.0;
    float away = 9.0;
    for (int i = 0; i < ${lines.length}; i++) {
      vec2 way = TRACK_LINE[i].zw - TRACK_LINE[i].xy;
      vec2 from = place - TRACK_LINE[i].xy;
      away = min(away, distance(from, way * clamp(dot(from, way) / dot(way, way), 0.0, 1.0)));
    }
    return smoothstep(0.95, 0.55, away + 0.16 * sin(place.x * 2.3 + sin(place.y * 1.7)) + 0.12 * sin(place.y * 3.7));
  }`;
