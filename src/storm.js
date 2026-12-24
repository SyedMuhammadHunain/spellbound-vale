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

// Lightning of its own. Flickering light can make people ill, so these limits must stay.
const LIGHTS_FROM = 0.45; // strength of the storm
const CLOUD_WAIT = [8, 16]; // seconds between two flashes in the clouds
const BOLT_WAIT = [20, 40];
const CALM = 6; // seconds without a flash after each
const AGAIN = [0.5, 0.8]; // seconds to the second one of a pair; never a third
const PAIRS = 0.45;
const [SWELLS, SINKS] = [0.1, 0.6]; // seconds
const AT_NIGHT = 0.6; // so strong by night, compared with day

export function createThunder(random = Math.random) {
  const between = ([least, most]) => least + random() * (most - least);
  let clock = 0;
  let nextCloud = between(CLOUD_WAIT);
  let nextBolt = between(BOLT_WAIT);
  let calmUntil = 0;
  let second = null; // when the second flash of a pair comes
  let flashes = []; // when they began
  return {
    way: { x: 0, y: 0.3, z: -1 }, // where in the clouds
    power: 0, // how bright it is now, from 0 to 1

    // now: { storm, night: from 0 to 1 }. mayFlash() is asked before each flash. Returns whether a bolt strikes now.
    update(dt, { storm, night }, mayFlash) {
      clock += dt;
      let isBolt = false;
      if (storm < LIGHTS_FROM) {
        nextCloud = Math.max(nextCloud, clock + 1);
        nextBolt = Math.max(nextBolt, clock + 2);
      } else if (clock >= calmUntil && second === null) {
        isBolt = clock >= nextBolt;
        if (isBolt || clock >= nextCloud) {
          if (mayFlash()) flashes.push(clock);
          if (random() < PAIRS) second = clock + between(AGAIN);
          calmUntil = (second ?? clock) + CALM;
          nextCloud = clock + between(CLOUD_WAIT);
          if (isBolt) nextBolt = clock + between(BOLT_WAIT);
          else {
            const angle = random() * Math.PI * 2;
            this.way = { x: Math.cos(angle), y: 0.2 + 0.3 * random(), z: Math.sin(angle) };
          }
        }
      }
      if (second !== null && clock >= second) {
        if (mayFlash()) flashes.push(clock);
        second = null;
      }
      flashes = flashes.filter((from) => clock - from < SWELLS + SINKS);
      const shine = (age) => (age < SWELLS ? age / SWELLS : 1 - smooth((age - SWELLS) / SINKS));
      this.power = Math.max(0, ...flashes.map((from) => shine(clock - from))) * (1 + (AT_NIGHT - 1) * night);
      return isBolt;
    },
  };
}

// How dark it is, from 0 to 1. The stars cannot tell, because the clouds of a storm hide them.
export const darkness = (look) => look.windows;
