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
