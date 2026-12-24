// Fog and mist. Only rules and numbers; fog-shader.js draws them.
import { smooth } from './noise.js';

export const COMES_IN = 25; // seconds
const MIST = 0.33; // of the full fog

// The light mist of a morning after rain. dew: what is left of the rain. inValleys: the mist of this time, see day.js
export const mistAfterRain = (dew, inValleys) => MIST * smooth((dew - 0.1) / 0.3) * smooth((inValleys - 0.5) * 2.5);
