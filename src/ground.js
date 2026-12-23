// The shape of the land and what grows where. Everything asks groundHeight() where the floor is.

export const WALK_RADIUS = 500;
export const LAND_SIZE = 1280; // metres, with the mountains around
export const LAND_CELL = 2; // the land is drawn, and felt, as triangles of this size
const MOUNTAINS = 62; // their height
export const WATER_DROP = 0.4; // water surface below the pond's edge
const LAKE_DEPTH = 1.8; // below its edge; she can wade through every lake
const LAKE_SHORE = 9; // metres from the edge to the full depth
const SITE_EDGE = 6; // from a flat place to the land around it

export const TOWERS = [{ x: -9, z: -20, r: 5 }, { x: 13, z: -27, r: 5 }];
export const HOUSES = [{ x: 21, z: -5, r: 6 }, { x: -23, z: 0, r: 6 }];
export const TREES = [{ x: -4, z: -31, r: 1 }, { x: 9, z: -3.5, r: 1 }, { x: -13, z: -7, r: 1 }];
// wobble: how far the shore is from being a circle. edge: how far around it the land is made flat.
export const PONDS = [
  { x: 3, z: -11, r: 4 }, { x: -15, z: 17, r: 5 }, { x: 19, z: 19, r: 4.5 },
  { x: 95, z: -130, r: 48, wobble: 0.22, edge: 50 },
  { x: 205, z: 60, r: 42, wobble: 0.25, edge: 50 },
  { x: -150, z: 215, r: 44, wobble: 0.2, edge: 50 },
  { x: -95, z: -335, r: 36, wobble: 0.24, edge: 45 },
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
  wood: [{ x: -100, z: -150, r: 72 }, { x: 105, z: 245, r: 92 }, { x: -200, z: 330, r: 80 }],
  stones: [{ x: 335, z: -75, r: 92 }, { x: -30, z: 395, r: 75 }],
  hills: HILLS.map((hill) => ({ ...hill, r: hill.r * 0.85 })),
};

const clamp = (value) => Math.min(1, Math.max(0, value));
export const smooth = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };

// The same number between 0 and 1 for the same place, every time
export function chance(i, j, seed = 0) {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Soft bumps from -1 to 1, one about every metre
export function noise(x, z, seed = 0) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = smooth(x - i);
  const v = smooth(z - j);
  const top = chance(i, j, seed) * (1 - u) + chance(i + 1, j, seed) * u;
  const bottom = chance(i, j + 1, seed) * (1 - u) + chance(i + 1, j + 1, seed) * u;
  return (top * (1 - v) + bottom * v) * 2 - 1;
}

function hills(x, z) {
  let height = Math.sin(x * 0.09) * 1.5 + Math.cos(z * 0.08) * 1.5 + Math.sin((x + z) * 0.05) * 1.3
    + noise(x / 130, z / 130, 1) * 6 * smooth((Math.hypot(x, z) - 50) / 90);
  for (const hill of HILLS) {
    const distance = Math.hypot(x - hill.x, z - hill.z);
    if (distance < hill.r) height += smooth(1 - distance / hill.r) * hill.height * (1 + noise(x / 60, z / 60, 2) * 0.12);
  }
  const far = Math.hypot(x, z) - WALK_RADIUS;
  if (far > -10) height += smooth((far + 10) / 150) * MOUNTAINS * (1 + noise(x / 70, z / 70, 3) * 0.45);
  return height;
}

const flatSites = [...TOWERS, ...HOUSES, ...PONDS, ...Object.values(VILLAGES)].map((s) => (
  { ...s, r: s.r * (1 + (s.wobble ?? 0)), edge: s.edge ?? SITE_EDGE, height: hills((s.shore ?? s).x, (s.shore ?? s).z) }));
PONDS.forEach((pond) => { pond.height = hills(pond.x, pond.z) - WATER_DROP; });

export function groundHeight(x, z) {
  let height = hills(x, z);
  for (const site of flatSites) {
    const distance = Math.hypot(x - site.x, z - site.z);
    if (distance < site.r + site.edge) height = site.height + (height - site.height) * smooth((distance - site.r) / site.edge);
  }
  const pond = pondAt(x, z);
  if (pond) height -= LAKE_DEPTH * (pond.wobble ? smooth(shoreDistance(pond, x, z) / LAKE_SHORE) : 1 - ((pond.r - shoreDistance(pond, x, z)) / pond.r) ** 2);
  return height;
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

export const waterHeight = (pond) => pond.height;

// The water goes up and down a little
export const waveHeight = (pond, time) => waterHeight(pond) + Math.sin(time * 1.3 + pond.x) * 0.04;

export function isUnderwater(x, y, z) {
  const pond = pondAt(x, z);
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
  return share;
}

export function regionName(x, z) {
  if (pondAt(x, z)?.wobble) return 'lake';
  const [name, share] = Object.entries(regionAt(x, z)).sort((a, b) => b[1] - a[1])[0];
  return share > 0.5 ? name : 'meadow';
}
