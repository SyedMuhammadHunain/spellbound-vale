// The shape of the land and what grows where. Everything asks groundHeight() where the floor is.
import { bigAt, edgeAt, FALL } from './mountains.js';
import { chance, noise, smooth } from './noise.js';
import { createRiver } from './river.js';

export { chance, noise, smooth };

export const WALK_RADIUS = 500;
export const LAND_SIZE = 1280; // metres, with the mountains around
export const LAND_CELL = 2; // the land is drawn, and felt, as triangles of this size
export const WATER_DROP = 0.4; // water surface below the pond's edge
const LAKE_DEPTH = 1.8; // below its edge; she can wade through every lake
const LAKE_SHORE = 9; // metres from the edge to the full depth
const SITE_EDGE = 6; // from a flat place to the land around it

export const TOWERS = [{ x: -9, z: -20, r: 5 }, { x: 13, z: -27, r: 5 }];
export const HOUSES = [{ x: 21, z: -5, r: 6 }, { x: -23, z: 0, r: 6 }];
export const TREES = [{ x: -4, z: -31, r: 1 }, { x: 9, z: -3.5, r: 1 }, { x: -13, z: -7, r: 1 }];
// level: how high the water is, if not as high as the land there. beach: metres of level land around it.
// wobble: how far the shore is from being a circle. edge: how far around it the land is made flat.
export const PONDS = [
  { x: 3, z: -11, r: 4 }, { x: -15, z: 17, r: 5 }, { x: 19, z: 19, r: 4.5 },
  { x: 95, z: -130, r: 48, wobble: 0.22, edge: 50 },
  { x: 205, z: 60, r: 42, wobble: 0.25, edge: 50 },
  { x: -150, z: 215, r: 44, wobble: 0.2, edge: 50 },
  { x: -95, z: -335, r: 36, wobble: 0.24, edge: 45 },
  { x: FALL.x(FALL.pool), z: FALL.z(FALL.pool), r: 11, level: FALL.level, beach: 4 }, // below the waterfall
];
// Level places for the villages. What stands there is in villages.js. shore: it is as high as the land around this lake.
export const VILLAGES = {
  farm: { x: -100, z: 120, r: 27, edge: 26 },
  lake: { x: 161, z: -124, r: 19, edge: 24, shore: PONDS[3] },
  forest: { x: -300, z: 70, r: 26, edge: 22 },
  hill: { x: -262, z: -262, r: 25, edge: 30 },
  fort: { x: 325, z: -60, r: 25, edge: 24 },
};
const HILLS = [{ x: -260, z: -265, r: 175, height: 38 }, { x: 320, z: 235, r: 155, height: 32 }, { x: 60, z: -405, r: 105, height: 20 }];
const REGIONS = {
  forest: [{ x: -285, z: 85, r: 130 }, { x: 235, z: -320, r: 115 }],
  wood: [{ x: -100, z: -150, r: 72 }, { x: 70, z: 190, r: 80 }, { x: -200, z: 330, r: 80 }],
  stones: [{ x: 335, z: -75, r: 92 }, { x: -30, z: 395, r: 75 }],
  hills: HILLS.map((hill) => ({ ...hill, r: hill.r * 0.85 })),
};

function hills(x, z) {
  let height = Math.sin(x * 0.09) * 1.5 + Math.cos(z * 0.08) * 1.5 + Math.sin((x + z) * 0.05) * 1.3
    + noise(x / 130, z / 130, 1) * 6 * smooth((Math.hypot(x, z) - 50) / 90);
  for (const hill of HILLS) {
    const distance = Math.hypot(x - hill.x, z - hill.z);
    if (distance < hill.r) height += smooth(1 - distance / hill.r) * hill.height * (1 + noise(x / 60, z / 60, 2) * 0.12);
  }
  return height + edgeAt(x, z).height + bigAt(x, z).height;
}

const flatSites = [...TOWERS, ...HOUSES, ...PONDS, ...Object.values(VILLAGES)].map((s) => (
  { ...s, r: s.r * (1 + (s.wobble ?? 0)) + (s.beach ?? 0), edge: s.edge ?? SITE_EDGE, height: s.level ? s.level + WATER_DROP : hills((s.shore ?? s).x, (s.shore ?? s).z) }));
PONDS.forEach((pond) => { pond.height = pond.level ?? hills(pond.x, pond.z) - WATER_DROP; });

const river = createRiver(PONDS.at(-1).height, PONDS[4].height); // from the pool to a lake
export const { courses, riverAt } = river;

export function groundHeight(x, z) {
  let height = hills(x, z);
  for (const site of flatSites) {
    const distance = Math.hypot(x - site.x, z - site.z);
    if (distance < site.r + site.edge) height = site.height + (height - site.height) * smooth((distance - site.r) / site.edge);
  }
  const pond = pondAt(x, z);
  if (!pond) return river.dig(x, z, height);
  height -= LAKE_DEPTH * (pond.wobble ? smooth(shoreDistance(pond, x, z) / LAKE_SHORE) : 1 - ((pond.r - shoreDistance(pond, x, z)) / pond.r) ** 2);
  const running = riverAt(x, z);
  return running?.off < running?.half ? Math.min(height, river.dig(x, z, height)) : height; // no bar where the river comes in
}

// How far the edge of a pond is from its middle, in a direction
export function pondRadius({ x, z, r, wobble = 0 }, angle) {
  return r * (1 + wobble * (Math.sin(angle * 2 + x) * 0.5 + Math.sin(angle * 3 + z) * 0.35 + Math.sin(angle * 7 + x) * 0.15));
}

// Metres from a place in the pond to its edge; less than 0 outside
export function shoreDistance(pond, x, z) {
  const dx = x - pond.x;
  const dz = z - pond.z;
  return pondRadius(pond, Math.atan2(dz, dx)) - Math.hypot(dx, dz);
}

export function pondAt(x, z) {
  for (const pond of PONDS) {
    const reach = pond.r * (1 + (pond.wobble ?? 0));
    if (Math.abs(x - pond.x) < reach && Math.abs(z - pond.z) < reach && shoreDistance(pond, x, z) > 0) return pond;
  }
  return undefined;
}

// All water: a pond, a lake or the river. undefined on land
export function waterAt(x, z) {
  const pond = pondAt(x, z);
  if (pond) return pond;
  const running = riverAt(x, z);
  return running?.off < running?.half ? running : undefined;
}

// Which way the water carries things here, in metres per second; null where it stands still.
// The river also draws them away from its banks.
const POOL_PULL = 0.9;
const TO_MIDDLE = 0.8;
export function flowAt(x, z) {
  const pond = pondAt(x, z);
  const running = riverAt(x, z);
  if (running?.off < running?.half) {
    const { flow, middle, off, half } = running;
    const back = TO_MIDDLE * smooth((off / half - 0.4) / 0.5);
    return { x: flow.x + middle.x * back, z: flow.z + middle.z * back };
  }
  if (!pond?.level) return null;
  const { x: outX, z: outZ } = courses[1][2]; // the pool below the waterfall runs out here
  const far = Math.hypot(outX - x, outZ - z);
  return { x: ((outX - x) / far) * POOL_PULL, z: ((outZ - z) / far) * POOL_PULL };
}

export const waterHeight = (pond) => pond.height;

// The water goes up and down a little
export const waveHeight = (pond, time) => waterHeight(pond) + (pond.isRiver ? 0 : Math.sin(time * 1.3 + pond.x) * 0.04);

export function isUnderwater(x, y, z) {
  const pond = waterAt(x, z);
  return Boolean(pond) && y <= waterHeight(pond);
}

// How much a place belongs to each region, from 0 to 1. Where all are 0, there is meadow.
export function regionAt(x, z) {
  const bend = noise(x / 45, z / 45, 4) * 0.2;
  const share = {};
  for (const [name, circles] of Object.entries(REGIONS)) {
    share[name] = 0;
    for (const circle of circles) {
      const distance = Math.hypot(x - circle.x, z - circle.z) / circle.r + bend;
      share[name] = Math.max(share[name], smooth((1.14 - distance) / 0.28));
    }
  }
  const { plain } = bigAt(x, z);
  const [onSlopes, peak] = [smooth((plain - 2) / 9), smooth((plain - 58 + bend * 30) / 18)];
  for (const name of Object.keys(share)) share[name] *= 1 - onSlopes;
  share.slopes = onSlopes * (1 - peak); // the wooded sides of the big mountain
  share.peak = onSlopes * peak; // its bare rock
  return share;
}

export function regionName(x, z) {
  if (pondAt(x, z)?.wobble) return 'lake';
  const [name, share] = Object.entries(regionAt(x, z)).sort((a, b) => b[1] - a[1])[0];
  return share > 0.5 ? name : 'meadow';
}
