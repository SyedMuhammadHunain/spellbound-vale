// What grows on the ground, and what magic has done to it. Pure data; plants.js draws it.
import * as THREE from 'three';
import { groundHeight, HOUSES, LAND_SIZE, noise, PONDS, regionAt, shoreDistance, smooth, TOWERS, WALK_RADIUS } from './ground.js';

export const SCAR_SIZE = LAND_SIZE; // points along each side; one for every metre
const CUT_TO = 0.3; // what is left of the height of cut grass
const BURNT_TO = 0.35;
const CUT_REACH = 62; // metres from the eyes
const CUT_WIDTH = 0.75;
const GRASS = { meadow: 1, hills: 0.62, wood: 0.75, forest: 0.4, stones: 0.22 };

// How thick and high the grass is here, from 0 to 1.
export function grassAt(x, z, region = regionAt(x, z)) {
  let grass = GRASS.meadow;
  for (const [name, share] of Object.entries(region)) grass += (GRASS[name] - grass) * share;
  grass *= 0.86 + noise(x / 17, z / 17, 30) * 0.14;
  for (const pond of PONDS) {
    const shore = shoreDistance(pond, x, z);
    if (shore > -12) grass *= smooth((-shore - (pond.wobble ? 1.5 : 0.2)) / (pond.wobble ? 5 : 1));
  }
  for (const s of TOWERS) grass *= smooth(Math.hypot(x - s.x, z - s.z) - 2.4);
  for (const s of HOUSES) grass *= smooth(Math.max(Math.abs(x - s.x) - 3.4, Math.abs(z - s.z) - 2.5));
  return grass * smooth((WALK_RADIUS + 60 - Math.hypot(x, z)) / 50);
}

// Remembers for every metre how high the plants stand and whether they are burnt.
// scars holds 4 numbers for each place: height (255 is unhurt), life (0 is burnt), and two spare ones.
// onChange(start, count) is called for every changed part of a row.
export function createMeadow(onChange = () => {}) {
  const scars = new Uint8Array(SCAR_SIZE * SCAR_SIZE * 4).fill(255);
  const toCell = (value) => Math.min(SCAR_SIZE - 1, Math.max(0, Math.floor(value + LAND_SIZE / 2)));

  // Changes all places in a square for which isHit says so.
  function change({ x, z }, reach, isHit, act) {
    const [left, right] = [toCell(x - reach), toCell(x + reach)];
    for (let j = toCell(z - reach); j <= toCell(z + reach); j++) {
      let isChanged = false;
      for (let i = left; i <= right; i++) {
        if (!isHit(i + 0.5 - LAND_SIZE / 2, j + 0.5 - LAND_SIZE / 2)) continue;
        act((j * SCAR_SIZE + i) * 4);
        isChanged = true;
      }
      if (isChanged) onChange((j * SCAR_SIZE + left) * 4, (right - left + 1) * 4);
    }
  }
  const within = (point, radius) => (x, z) => Math.hypot(x - point.x, z - point.z) < radius;
  const lower = (n, share) => { scars[n] = Math.min(scars[n], share * 255); };

  return {
    scars,
    heightAt: (x, z) => scars[(toCell(z) * SCAR_SIZE + toCell(x)) * 4] / 255,
    isBurnt: (x, z) => scars[(toCell(z) * SCAR_SIZE + toCell(x)) * 4 + 1] < 128,

    burn(point, radius) {
      change(point, radius, within(point, radius), (n) => { lower(n, BURNT_TO); scars[n + 1] = 0; });
    },
    regrow(point, radius) {
      change(point, radius, within(point, radius), (n) => { scars[n] = scars[n + 1] = 255; });
    },
    cut(plane) {
      const place = new THREE.Vector3();
      const isHit = (x, z) => plane.isCrossed(place.set(x, groundHeight(x, z) + 0.25, z), CUT_WIDTH);
      change(plane.eyes, CUT_REACH, isHit, (n) => lower(n, CUT_TO));
    },
  };
}
