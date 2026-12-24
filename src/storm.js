// The storm that rain grows into. Only rules and numbers, no drawing.
import { smooth } from './noise.js';

const STEPS = 4;
const RISES = 0.7; // of a step; then it rests
export const GROWS_IN = 60; // seconds
export const FADES_IN = 50;

const LONG_RAIN = 240; // seconds; a rain longer than this has a storm in it
const STARTS_AT = 50; // seconds after the rain
const ENDS_BEFORE = 20; // seconds before the rain does

// How strong it is when this share of its growing is over. Both go from 0 to 1.
export function stormCurve(grown) {
  const step = Math.min(Math.floor(grown * STEPS), STEPS - 1);
  return (step + smooth((grown * STEPS - step) / RISES)) / STEPS;
}

// When the wind rises and when it calms down again, in seconds since the rain began; null for a rain without a storm.
export function stormIn(rainLasts) {
  return rainLasts > LONG_RAIN ? { from: STARTS_AT, until: rainLasts - ENDS_BEFORE - FADES_IN - 1 } : null;
}

// Which way the wind of the weather blows, as over the grass in ground-shader.js
export const WIND_WAY = { x: 0.86, z: 0.5 };
// How trees lean in it. steady and swing: metres at 6 m of height. most: a tall tree leans no further than this many times as much.
export const LEAN = { steady: 0.24, swing: 0.3, quick: 1.3, most: 3 };

// The strength of a gust now. wind: from 0 to 1, see day.js
export const gustPower = (wind, time) => wind * (0.7 + 0.2 * Math.sin(time * 0.7) + 0.1 * Math.sin(time * 1.9 + 1));
