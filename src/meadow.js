// What grows on the ground, and what magic has done to it. Pure data; plants.js draws it.
import * as THREE from 'three';
import { castleAt, chance, groundHeight, HOUSES, LAND_SIZE, noise, pondAt, PONDS, regionAt, riverAt, isNearPond, shoreDistance, smooth, TOWERS, WALK_RADIUS } from './ground.js';
import { HOLLOW } from './dark-places.js';
import { besideFields, cropAt, fieldAt } from './fields.js';
import { pathAt, pathDistance } from './paths.js';
import { ringAt, ringDaisiesAt, ringFernsAt } from './ring-place.js';
import { wallDistance } from './walls.js';

const COVER_TIME = 30; // seconds until snow has covered a bare place
const SETTLE_EVERY = 0.5;
export const SCAR_SIZE = LAND_SIZE; // points along each side; one for every metre
const CUT_TO = 0.3; // what is left of the height of cut grass
const BURNT_TO = 0.35;
const MOWN_TO = 0.17; // plants of a field
const GREEN_TO = 0.75; // when they are only black
const CUT_REACH = 62; // metres from the eyes
const CUT_WIDTH = 0.75;
export const PICTURED = 5; // the first kinds are drawn from a picture: peach, violet, pink, red, yellow
export const FLOWER_NAMES = ['peach', 'violet', 'pink', 'red', 'yellow', 'daisies', 'tulips', 'bellflowers', 'lavender'];
const DAISIES = FLOWER_NAMES.indexOf('daisies');
const PATCH = 29; // metres from one patch of flowers to the next
const LONELY = 0.05; // flowers between the patches
const FLOWERS = { meadow: [0, 5, 2, 6, 3, 5, 4, 6, 1], hills: [8, 3, 5, 8, 4], wood: [2, 7, 0, 7, 1], forest: [7, 1, 0], stones: [8, 4], slopes: [7, 3, 8, 5], peak: [8, 3] };
const GRASS = { meadow: 1, hills: 0.62, wood: 0.75, forest: 0.4, stones: 0.22, slopes: 0.55, peak: 0 };

// How thick and high the grass is here, from 0 to 1.
export function grassAt(x, z, region = regionAt(x, z)) {
  let grass = GRASS.meadow;
  for (const [name, share] of Object.entries(region)) grass += (GRASS[name] - grass) * share;
  grass *= 0.86 + noise(x / 17, z / 17, 30) * 0.14;
  for (const pond of PONDS) {
    if (!isNearPond(pond, x, z, 12)) continue;
    const shore = shoreDistance(pond, x, z);
    if (shore > -12) grass *= smooth((-shore - (pond.wobble ? 1.5 : 0.2)) / (pond.wobble ? 5 : 1));
  }
  const river = riverAt(x, z);
  if (river) grass *= smooth((river.off - river.half - (river.isBuilt ? 0.5 : 1.1 + noise(x / 4, z / 4, 31) * 0.6)) / (river.isBuilt ? 1 : 2));
  for (const s of TOWERS) grass *= smooth(Math.hypot(x - s.x, z - s.z) - 2.4);
  for (const s of HOUSES) grass *= smooth(Math.max(Math.abs(x - s.x) - 3.4, Math.abs(z - s.z) - 2.5));
  grass *= besideFields(x, z);
  grass *= 1 - 0.45 * ringAt(x, z); // short and mossy
  grass *= smooth(wallDistance(x, z)) * (1 - pathAt(x, z)) * (1 - castleAt(x, z));
  return grass * smooth((WALK_RADIUS + 60 - Math.hypot(x, z)) / 50);
}

// How many flowers stand here, from 0 to 1, and of which kind.
export function flowersAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  if (ringAt(x, z) > 0.4) return { share: ringDaisiesAt(x, z) * smooth(grass * 6 - 0.3), kind: DAISIES };
  const place = Object.entries(region).find(([, share]) => share > 0.5)?.[0] ?? 'meadow';
  const [ci, cj] = [Math.round(x / PATCH), Math.round(z / PATCH)];
  const best = { near: -Infinity, pick: 0 };
  for (let i = ci - 1; i <= ci + 1; i++) {
    for (let j = cj - 1; j <= cj + 1; j++) {
      if (chance(i, j, 40) > 0.75) continue;
      const away = Math.hypot(x - (i + (chance(i, j, 41) - 0.5) * 0.8) * PATCH, z - (j + (chance(i, j, 42) - 0.5) * 0.8) * PATCH);
      const radius = 6 + chance(i, j, 43) * 9 + (noise(x / 5, z / 5, 44) - 0.5) * 6;
      const near = radius - away;
      if (near > best.near) Object.assign(best, { near, pick: chance(i, j, 45) });
    }
  }
  const kinds = FLOWERS[place];
  const kind = kinds[Math.floor(best.pick * kinds.length)];
  const lonely = kind < PICTURED ? LONELY : 0; // the others are drawn only where a patch is near
  const beside = fieldAt(x, z) ? smooth(0.55 + noise(x / 4, z / 4, 46) * 1.4) * 0.9 : 0; // the strips between the fields are full of them
  return { share: Math.max(lonely, beside, smooth(best.near / 4)) * smooth(grass * 6 - 0.3), kind };
}

// Tall grass with ears stands in patches of the open land, fine short grass on the hills.
export function earsAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  const open = Math.max(0, 1 - 1.6 * (region.forest + region.stones + region.slopes + region.wood * 0.6) - region.hills * 0.6);
  return smooth(grass * 6 - 3) * offPath(x, z) * smooth(noise(x / 13, z / 13, 63) * 4 - 1.5) * open * (1 - ringAt(x, z));
}

export function fineAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  return smooth(grass * 5) * smooth((region.hills + region.slopes * 0.5) * 1.6 - 0.2);
}

// Rolf's tree is bare inside, or the leaves hide him
const inHollow = (x, z) => Math.hypot(x - HOLLOW.x, z - HOLLOW.z) < HOLLOW.r + 1;

export function fernsAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  const wild = smooth(noise(x / 9, z / 9, 50) * 2.4 - 0.7) * (region.forest * 0.9 + region.slopes * 0.6 + region.wood * 0.35);
  return inHollow(x, z) ? 0 : smooth(grass * 5) * Math.max(wild, ringFernsAt(x, z));
}

export function bushesAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  const edge = 4 * region.forest * (1 - region.forest);
  const wild = 0.2 * (1 - region.stones) + 0.7 * region.wood + 0.4 * region.slopes + 0.7 * edge;
  return inHollow(x, z) ? 0 : smooth(grass * 5 - 0.5) * smooth(noise(x / 14, z / 14, 51) * 2.6 - 0.9) * Math.min(1, wild);
}

// Bushes of one kind stand together.
export const BUSH_NAMES = ['bushes', 'berries', 'broad', 'low'];
const BUSH_PATCH = 26; // metres
const BUSHES = { meadow: [3, 0, 1], hills: [3, 3, 1], wood: [1, 2, 0, 2], forest: [2, 1, 2], stones: [0, 3], slopes: [3, 1, 2, 3], peak: [3] };
export function bushKindAt(x, z, region = regionAt(x, z)) {
  const place = Object.entries(region).find(([, share]) => share > 0.5)?.[0] ?? 'meadow';
  const [ci, cj] = [Math.round(x / BUSH_PATCH), Math.round(z / BUSH_PATCH)];
  const best = { away: Infinity, pick: 0 };
  for (let i = ci - 1; i <= ci + 1; i++) {
    for (let j = cj - 1; j <= cj + 1; j++) {
      const away = Math.hypot(x / BUSH_PATCH - i - (chance(i, j, 54) - 0.5) * 0.8, z / BUSH_PATCH - j - (chance(i, j, 55) - 0.5) * 0.8);
      if (away < best.away) Object.assign(best, { away, pick: chance(i, j, 56) });
    }
  }
  return BUSHES[place][Math.floor(best.pick * BUSHES[place].length)];
}

const offPath = (x, z) => 1 - smooth(pathAt(x, z) * 2);

export function cloverAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  const open = Math.max(0, 1 - 2 * (region.forest + region.stones) - region.wood * 0.7);
  return smooth(grass * 5 - 1) * offPath(x, z) * smooth(noise(x / 8, z / 8, 60) * 4 - 2.2) * open;
}

export function mushroomsAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  return smooth(grass * 6) * offPath(x, z) * smooth(noise(x / 5, z / 5, 61) * 3 - 1.5) * Math.min(1, region.forest + region.slopes * 0.5 + region.wood * 0.25) * 0.6;
}

// Small stones on both edges of the paths
export function pebblesAt(x, z, region = regionAt(x, z), grass = grassAt(x, z, region)) {
  const path = pathAt(x, z);
  return smooth(grass * 12) * smooth(path * 4 - 1.2) * smooth((0.95 - path) * 8) * (0.4 + 0.8 * noise(x / 7, z / 7, 62));
}

// Reeds at the edge of the lakes, and here and there in the slow water beside the river. The small ponds of the garden stay clear.
export function reedsAt(x, z) {
  for (const pond of PONDS) {
    if (!pond.wobble || !isNearPond(pond, x, z, 0.8)) continue;
    const shore = shoreDistance(pond, x, z); // more than 0 is in the water
    if (shore < -0.8 || shore > 3) continue;
    return smooth(noise(x / 11, z / 11, 52) * 5 - 1.7) * smooth((3 - shore) / 1.5);
  }
  const river = riverAt(x, z);
  if (river?.isBuilt) { // in the water along its wall, but not under the bridges
    const off = river.off - river.half;
    return off < -1.5 || off > -0.8 || pondAt(x, z) || pathDistance(x, z) < 4 ? 0 : smooth(noise(x / 7, z / 7, 53) * 5 - 1.2);
  }
  if (!river || river.edge < 4 || pondAt(x, z) || Math.abs(river.off - river.half) > 1.2) return 0;
  return smooth(noise(x / 9, z / 9, 53) * 5 - 1);
}

// Remembers for every metre how high the plants stand and whether they are burnt.
// scars holds 4 numbers for each place: height (255 is unhurt), life (0 is burnt),
// snow (0 where fire has melted it), and how far plants of a field have grown again (255 is full).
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
        act((j * SCAR_SIZE + i) * 4, i + 0.5 - LAND_SIZE / 2, j + 0.5 - LAND_SIZE / 2);
        isChanged = true;
      }
      if (isChanged) onChange((j * SCAR_SIZE + left) * 4, (right - left + 1) * 4);
    }
  }
  const within = (point, radius) => (x, z) => Math.hypot(x - point.x, z - point.z) < radius;
  const lower = (n, share) => { scars[n] = Math.min(scars[n], share * 255); };
  let bare = []; // places without snow: { x, z, radius }
  let untilSettle = SETTLE_EVERY;
  let fallen = 0; // seconds of snowfall since the last look

  function melt(point, radius) {
    change(point, radius, within(point, radius), (n) => { scars[n + 2] = 0; });
    const known = bare.find((place) => Math.hypot(place.x - point.x, place.z - point.z) < 1);
    if (known) known.radius = Math.max(known.radius, radius + 1);
    else bare.push({ x: point.x, z: point.z, radius: radius + 1 });
  }

  const GROWS_IN = 4; // seconds
  let growing = []; // places in fields that have been healed: { x, z, radius, left }

  return {
    scars,
    grownAt: (x, z) => scars[(toCell(z) * SCAR_SIZE + toCell(x)) * 4 + 3] / 255,
    grow(dt) {
      if (growing.length === 0) return;
      for (const place of growing) {
        place.left -= dt;
        const share = place.left > 0 ? 255 * (1 - 0.95 * (place.left / GROWS_IN)) : 255;
        change(place, place.radius, within(place, place.radius), (n) => { scars[n + 3] = Math.max(scars[n + 3], share); });
      }
      growing = growing.filter(({ left }) => left > 0);
    },

    heightAt: (x, z) => scars[(toCell(z) * SCAR_SIZE + toCell(x)) * 4] / 255,
    snowAt: (x, z) => scars[(toCell(z) * SCAR_SIZE + toCell(x)) * 4 + 2] / 255,
    isBurnt: (x, z) => scars[(toCell(z) * SCAR_SIZE + toCell(x)) * 4 + 1] < 128,

    // Frozen plants break off where a blast (point, radius) meets the ice (middle, reach). fieldTo: what is left in fields
    breakOff(point, radius, middle, reach, fieldTo) {
      const isIcy = within(middle, reach);
      const isNear = within(point, radius);
      change(point, radius, (x, z) => isIcy(x, z) && isNear(x, z), (n, x, z) => lower(n, cropAt(x, z) ? fieldTo : CUT_TO));
    },

    // A plant of a field has lost its vegetable. Nobody sees it here, but healing lets it grow again.
    hurt(x, z) {
      change({ x, z }, 0, () => true, (n) => lower(n, 0.98));
    },

    // Dry plants of a field catch fire instead, see field-fire.js; isFire: they have burnt now. Green ones get black and stand.
    burn(point, radius, isFire = false) {
      change(point, radius, within(point, radius), (n, x, z) => {
        const crop = cropAt(x, z);
        if (crop?.isDry && !isFire) return;
        lower(n, crop && !crop.isDry ? GREEN_TO : BURNT_TO);
        scars[n + 1] = 0;
      });
      melt(point, radius * 1.3 + 0.5);
    },
    // Nothing is left but black ground, also of dry plants. No fire starts.
    erase(point, radius) {
      change(point, radius, within(point, radius), (n, x, z) => {
        lower(n, cropAt(x, z) ? MOWN_TO * 0.5 : BURNT_TO * 0.6);
        scars[n + 1] = 0;
      });
      melt(point, radius);
    },
    regrow(point, radius) {
      let isHurt = false;
      change(point, radius, within(point, radius), (n, x, z) => {
        if (cropAt(x, z) && (scars[n] < 255 || scars[n + 1] < 255)) {
          scars[n + 3] = 15;
          isHurt = true;
        }
        scars[n] = scars[n + 1] = 255;
      });
      if (isHurt) growing.push({ x: point.x, z: point.z, radius, left: GROWS_IN });
    },
    melt,
    // Snow covers the bare places again. snow: how strongly it falls, from 0 to 1.
    settle(dt, snow) {
      if (bare.length === 0) return;
      fallen += dt * snow;
      if ((untilSettle -= dt) > 0 || fallen === 0) return;
      const more = Math.ceil((255 * fallen) / COVER_TIME);
      untilSettle = SETTLE_EVERY;
      fallen = 0;
      bare = bare.filter((place) => {
        let isBare = false;
        change(place, place.radius, within(place, place.radius), (n) => {
          scars[n + 2] = Math.min(255, scars[n + 2] + more);
          isBare ||= scars[n + 2] < 255;
        });
        return isBare;
      });
    },
    // Returns the plants of fields that have been mown: { x, z, kind, age, tall }. heard(x, z): for each place of grass
    cut(plane, heard) {
      const place = new THREE.Vector3();
      const mown = [];
      const isHit = (x, z) => {
        const half = (cropAt(x, z)?.tall ?? 0) / 2;
        return plane.isCrossed(place.set(x, groundHeight(x, z) + Math.max(0.25, half), z), Math.max(CUT_WIDTH, half));
      };
      change(plane.eyes, CUT_REACH, isHit, (n, x, z) => {
        const crop = cropAt(x, z);
        if (crop && scars[n] > 200) mown.push({ x, z, ...crop });
        else if (heard && !crop && scars[n] > 200 && grassAt(x, z) > 0.25) heard(x, z);
        lower(n, crop ? MOWN_TO : CUT_TO);
      });
      return mown;
    },
  };
}
