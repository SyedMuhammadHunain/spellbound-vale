// Fog and mist. Only rules and numbers; fog-shader.js draws them.
import { smooth } from './noise.js';

export const COMES_IN = 25; // seconds
const MIST = 0.33; // of the full fog

// The light mist of a morning after rain. dew: what is left of the rain. inValleys: the mist of this time, see day.js
export const mistAfterRain = (dew, inValleys) => MIST * smooth((dew - 0.1) / 0.3) * smooth((inValleys - 0.5) * 2.5);

// It lies in the low places of the whole world: the land is between -5 and 7 m high almost everywhere.
export const TOP = { full: 3.4, thin: -0.4 }; // metres, for thick fog and for a light mist
export const LAYERS = { count: 3, deep: 1.5, edge: 0.45, most: [0.4, 0.3, 0.2] }; // metres from one to the next; most: how much each hides
export const CLEAR = [14, 85]; // metres: nothing is hidden nearer than the first, all of it from the second on
export const NEAR = 0.1; // of it is there from 12 m on already
const smoothstep = (from, to, value) => smooth((value - from) / (to - from));

export const topOf = (fog) => TOP.thin + (TOP.full - TOP.thin) * smooth(fog);

// How much of a thing the layers hide, from 0 to 1. high: metres above zero, far: metres from the eyes. The shader reckons the same.
export function hiddenAt(high, far, fog, wave = 0) {
  if (fog === 0) return 0;
  const low = topOf(fog) - high + wave;
  const thick = LAYERS.most.reduce((sum, most, n) => sum + most * smoothstep(0, LAYERS.edge, low - n * LAYERS.deep), 0);
  return thick * Math.min(1, fog * 1.4) * (NEAR * smoothstep(8, 16, far) + (1 - NEAR) * smoothstep(...CLEAR, far));
}

// Holes that magic and fast flight tear into the fog. They close again.
export const MOST_HOLES = 6;
export const HOLE_WIDE = 6; // metres from the middle of a blast
const [OPENS_IN, CLOSES_IN] = [0.3, 6]; // seconds
const STORM_WIDE = 9;
const LANE = { speed: 14, wide: 7, every: 9 }; // metres per second and metres
const ABOVE = 6; // metres over the fog; what is higher does not touch it

export function createFogHoles() {
  const list = []; // { x, z, radius, age, strength }, oldest first
  let whirl = null; // the one of the storm spell
  const last = { x: Infinity, z: Infinity }; // where the lane was opened last

  function add(x, z, radius) {
    if (list.length >= MOST_HOLES) list.splice(list.findIndex((hole) => hole !== whirl), 1);
    const hole = { x, z, radius, age: 0, strength: 0 };
    list.push(hole);
    return hole;
  }
  return {
    list,
    open({ x, y, z }, radius = HOLE_WIDE) { if (y < TOP.full + ABOVE) add(x, z, radius); },

    // storm: x, y (= z in the world) and w: strength of the storm spell
    update(dt, { storm, feet, velocity }) {
      if (storm.w > 0) {
        whirl ??= add(storm.x, storm.y, STORM_WIDE);
        Object.assign(whirl, { x: storm.x, z: storm.y, age: Math.min(whirl.age, OPENS_IN) });
      } else whirl = null;
      if (Math.hypot(velocity.x, velocity.z) > LANE.speed && feet.y < TOP.full + ABOVE && Math.hypot(feet.x - last.x, feet.z - last.z) > LANE.every) {
        Object.assign(last, { x: feet.x, z: feet.z });
        add(feet.x, feet.z, LANE.wide);
      }
      for (const hole of list) {
        hole.age += dt;
        hole.strength = smooth(hole.age / OPENS_IN) * (1 - smooth((hole.age - OPENS_IN) / (CLOSES_IN - OPENS_IN)));
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].age >= CLOSES_IN) list.splice(i, 1);
    },
  };
}
