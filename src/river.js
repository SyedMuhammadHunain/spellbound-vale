// The running water: a small stream on the big mountain, the river from the pool below the waterfall to
// the lake, and the canal from there to the northern lake.
import { FALL } from './mountains.js';
import { noise, smooth } from './noise.js';

const STEP = 2; // metres between two places of a course
const REACH = 24; // further away nobody needs to know the river
const CELL = 6;
const BANK = 0.3; // metres the land beside the water is higher
const SIDE = 1.5; // metres from the edge of the canal to its full depth
const TURN_SPEED = 1; // metres per second where it is flat and wide

const onFall = (away, side = 0) => [FALL.x(away, side), FALL.z(away, side)];

// Through these places. level: how high the water is, half: half of its width; both at the places.
const STREAM = {
  places: [onFall(56, 2), onFall(63, 0), onFall(70, 1.5), onFall(78, 0), onFall(86, 0), onFall(FALL.lip, 0)],
  levels: [57.6, 55.5, 55.1, 54.6, FALL.top + 0.15, FALL.top], halves: [0.7, 1, 1.4, 1.6, 3.4, 4], depth: 0.35, edge: 3,
};
const RIVER = {
  places: [onFall(118), onFall(128, 1), [151, 195], [168, 185], [189, 187], [204, 175], [201, 156], [180, 147], [160, 137], [160, 118], [177, 106], [190, 97], [199, 86]],
  // how much of the way down it has come. It falls down a step where two places differ much.
  drops: [0, 0.03, 0.22, 0.3, 0.36, 0.44, 0.5, 0.56, 0.74, 0.8, 0.88, 0.97, 1], halves: [3.2, 2.6, 2.7, 3.4, 4, 3.6, 3, 3.7, 2.5, 3.2, 3.9, 3.6, 4.4], depth: 0.6, edge: 4,
};
// Built by people: as wide everywhere, with steep sides, and level but for two low steps.
const CANAL = {
  places: [[207, 31], [204, 15], [195, -2], [193, -6], [189, -27], [183, -44], [171, -56.5], [167.5, -60], [151, -71], [137, -80], [127, -87], [115, -95]],
  drops: [0, 0.02, 0.09, 0.36, 0.45, 0.52, 0.57, 0.84, 0.89, 0.93, 0.97, 1], halves: [3.4, 3.2, 3.1, 3.1, 3.2, 3.2, 3.2, 3.1, 3.2, 3.2, 3.2, 3.6], depth: 0.9, edge: 3, isBuilt: true,
};

// A smooth curve through the values, that never swings beyond them
function between(values, at) {
  const i = Math.min(values.length - 2, Math.floor(at));
  return values[i] + (values[i + 1] - values[i]) * smooth(at - i);
}
function curve(places, at, axis) {
  const i = Math.min(places.length - 2, Math.floor(at));
  const t = at - i;
  const p = (n) => places[Math.min(places.length - 1, Math.max(0, n))][axis];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

// The course as a row of places about STEP metres apart
function follow({ places, levels, halves, depth, edge, isBuilt = false }) {
  const row = [];
  const fine = (places.length - 1) * 60;
  let way = STEP;
  let last = null;
  for (let i = 0; i <= fine; i++) {
    const at = (i / fine) * (places.length - 1);
    const [x, z] = [curve(places, at, 0), curve(places, at, 1)];
    if (last) way += Math.hypot(x - last[0], z - last[1]);
    last = [x, z];
    if (way < STEP && i < fine) continue;
    way = 0;
    row.push({ x, z, level: between(levels, at), half: between(halves, at) * (isBuilt ? 1 : 1 + noise(x / 6, z / 6, 260) * 0.12), depth, edge, isBuilt });
  }
  let travel = 0; // seconds since the spring
  row.forEach((place, i) => {
    const [before, after] = [row[Math.max(0, i - 1)], row[Math.min(row.length - 1, i + 1)]];
    const long = Math.hypot(after.x - before.x, after.z - before.z);
    place.dx = (after.x - before.x) / long;
    place.dz = (after.z - before.z) / long;
    place.slope = (before.level - after.level) / long;
    place.speed = (TURN_SPEED + 9 * Math.min(0.35, place.slope)) * Math.min(1.5, 3.3 / place.half);
    if (i > 0) travel += Math.hypot(place.x - row[i - 1].x, place.z - row[i - 1].z) / place.speed;
    place.travel = travel;
  });
  return row;
}

function distanceTo(a, b, x, z) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

// How high the water is in the pool, in the lake below it, and in the northern lake
export function createRiver(pool, lake, north) {
  const down = (course, from, to) => follow({ ...course, levels: course.drops.map((share) => from + (to - from) * share) });
  const courses = [follow(STREAM), down(RIVER, pool, lake), down(CANAL, lake, north)];
  const near = new Map(); // square of land → pieces of water
  const keyOf = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  for (const row of courses) {
    for (let i = 1; i < row.length; i++) {
      const [a, b] = [row[i - 1], row[i]];
      const keys = new Set();
      for (let x = a.x - REACH; x <= a.x + REACH + CELL; x += CELL) for (let z = a.z - REACH; z <= a.z + REACH + CELL; z += CELL) keys.add(keyOf(x, z));
      for (const key of keys) {
        if (!near.has(key)) near.set(key, []);
        near.get(key).push([a, b, i === 1, i === row.length - 1]);
      }
    }
  }

  // In each square only those stay that can be the closest one somewhere in it.
  const [HALF_CELL, CORNER] = [CELL / 2, CELL / Math.SQRT2];
  for (const [key, pieces] of near) {
    const z = (((key % 4096) + 6144) % 4096) - 2048; // the reverse of keyOf
    const x = (key - z) / 4096;
    const far = pieces.map(([a, b]) => distanceTo(a, b, x * CELL + HALF_CELL, z * CELL + HALF_CELL));
    const least = Math.min(...far);
    if (least > REACH + CORNER) near.delete(key);
    else near.set(key, pieces.filter((_, i) => far[i] <= least + 2 * CORNER + 0.01));
  }

  // The water closest to this place, or undefined. off: metres to its middle, height: how high it is there,
  // x and z of flow: where it runs, in metres per second.
  function riverAt(x, z) {
    let best = REACH ** 2;
    let found;
    let share = 0;
    for (const piece of near.get(keyOf(x, z)) ?? []) {
      const a = piece[0];
      const b = piece[1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const along = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
      const t = Math.min(1, Math.max(0, along));
      const far = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
      if (far >= best) continue;
      const isBeyond = (piece[2] && along < 0) || (piece[3] && along > 1); // before the spring, or behind the end
      best = far;
      found = isBeyond ? undefined : piece;
      share = t;
    }
    if (!found) return undefined;
    const off = Math.sqrt(best);
    const mix = (name) => found[0][name] + (found[1][name] - found[0][name]) * share;
    const middle = { x: (mix('x') - x) / (off + 0.001), z: (mix('z') - z) / (off + 0.001) }; // the way there
    return { off, middle, half: mix('half'), height: mix('level'), depth: found[0].depth, edge: found[0].edge, isBuilt: found[0].isBuilt, flow: { x: mix('dx') * mix('speed'), z: mix('dz') * mix('speed') }, isRiver: true };
  }

  return {
    courses,
    riverAt,
    // Digs the bed into the land, and brings the land beside it to the height of the water.
    dig(x, z, height) {
      const river = riverAt(x, z);
      if (!river) return height;
      const { off, half, depth, edge, isBuilt } = river;
      let { height: level } = river;
      if (off < half) return isBuilt ? level + BANK - (BANK + depth) * smooth((half - off) / SIDE) : level - depth * (1 - (off / half) ** 2);
      if (isBuilt) level += BANK; // the edge stands on level ground
      const bank = isBuilt ? level : level + BANK * smooth(off - half);
      return bank + (height - bank) * smooth((off - half - 0.8) / Math.min(REACH - half - 1, edge + Math.abs(height - bank) * 1.6));
    },
  };
}
