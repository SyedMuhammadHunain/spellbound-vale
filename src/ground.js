// The shape of the land. Everything asks groundHeight() where the floor is.

export const WALK_RADIUS = 52;
const EDGE_HILL = 11; // height of the hills around the garden
export const WATER_DROP = 0.4; // water surface below the pond's edge

export const TOWERS = [{ x: -9, z: -20, r: 5 }, { x: 13, z: -27, r: 5 }];
export const HOUSES = [{ x: 21, z: -5, r: 6 }, { x: -23, z: 0, r: 6 }];
export const PONDS = [{ x: 3, z: -11, r: 4 }, { x: -15, z: 17, r: 5 }, { x: 19, z: 19, r: 4.5 }];
export const TREES = [{ x: -4, z: -31, r: 1 }, { x: 9, z: -3.5, r: 1 }, { x: -13, z: -7, r: 1 }];

function hills(x, z) {
  const t = Math.min(1, Math.max(0, (Math.hypot(x, z) - 46) / 34));
  const edge = t * t * (3 - 2 * t) * EDGE_HILL;
  return Math.sin(x * 0.09) * 1.5 + Math.cos(z * 0.08) * 1.5
    + Math.sin((x + z) * 0.05) * 1.3 + edge;
}

const flatSites = [...TOWERS, ...HOUSES, ...PONDS].map((s) => ({ ...s, height: hills(s.x, s.z) }));

export function groundHeight(x, z) {
  let height = hills(x, z);
  for (const site of flatSites) {
    const distance = Math.hypot(x - site.x, z - site.z);
    const t = Math.min(1, Math.max(0, (distance - site.r) / 6));
    const blend = t * t * (3 - 2 * t);
    height = site.height + (height - site.height) * blend;
  }
  const pond = pondAt(x, z);
  if (pond) {
    const d = Math.hypot(x - pond.x, z - pond.z) / pond.r;
    height -= 1.8 * (1 - d * d);
  }
  return height;
}

export function pondAt(x, z) {
  return PONDS.find((p) => Math.hypot(x - p.x, z - p.z) < p.r);
}

export const waterHeight = (pond) => hills(pond.x, pond.z) - WATER_DROP;

// The water goes up and down a little
export const waveHeight = (pond, time) => waterHeight(pond) + Math.sin(time * 1.3 + pond.x) * 0.04;

export function isUnderwater(x, y, z) {
  const pond = pondAt(x, z);
  return Boolean(pond) && y <= waterHeight(pond);
}
