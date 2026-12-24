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
