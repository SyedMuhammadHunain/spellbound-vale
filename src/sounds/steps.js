// Sounds: Her steps, leaps, cloth, broom and wings, see steps.js for when. See sound-list.js for how an entry looks.
// She is small, so all of it is light. Stone, sand, path, snow, mud, water and cloth are recordings; none of wood or grass came, so those and the rest are
// made in code: a knock and a soft hiss.
import { noise } from '../sound-makers.js';

const low = (freq, q) => ({ type: 'lowpass', freq, q });
const high = (freq, q) => ({ type: 'highpass', freq, q });
const band = (freq, q) => ({ type: 'bandpass', freq, q });
const soft = (wave, gain, dur, more = {}) => ({ wave, gain, dur, attack: 0.006, release: dur * 0.8, ...more });
// Many tiny grains one after the other, for what crunches and rustles. Each variant lays them elsewhere.
const grains = (make, { count, over, freq, gain, q = 1.5 }) => {
  for (let i = 0; i < count; i++) {
    const at = ((i * 0.618 + make.variant * 0.29) % 1) * over;
    noise(make, { at, dur: 0.018, gain: gain * (0.5 + ((i * 0.37 + make.variant * 0.17) % 1)), attack: 0.003, release: 0.014, filter: band(freq * (0.7 + ((i * 0.53) % 1) * 0.7), q) });
  }
};

const step = (recipe, loud) => ({ group: 'sounds', recipe, loud, rank: 'small', variants: 4, vary: 0.08, most: 4 });

// Four variants cut from recordings, see sounds/steps/LICENSE.txt
const recorded = (name, loud) => ({ group: 'sounds', files: [1, 2, 3, 4].map((i) => `steps/${name}-${i}.ogg`), loud, rank: 'small', vary: 0.08, most: 4 });

export default {
  'step-grass': step((make) => {
    noise(make, soft('noise', 0.2, 0.12, { attack: 0.018, filter: band([2600, 1400], 0.8) }));
    noise(make, soft('noise', 0.35, 0.07, { filter: low(320) }));
    grains(make, { count: 4, over: 0.07, freq: 3600, gain: 0.1 });
  }, 0.5),
  'step-path': recorded('gravel', 0.45),
  'step-stone': recorded('stone', 0.45),
  'step-wood': step([ // a small knock that rings a moment
    soft('sine', 0.3, 0.13, { freq: [215, 185], attack: 0.003 }),
    soft('sine', 0.1, 0.08, { freq: [520, 470], attack: 0.002 }),
    soft('noise', 0.5, 0.06, { attack: 0.002, filter: band(650, 5) }),
  ], 0.55),
  'step-sand': recorded('sand', 0.45),
  'step-snow': recorded('snow', 0.5),
  'step-mud': recorded('mud', 0.5),
  'step-water': recorded('water', 0.8),
  'step-deep': step((make) => { // a slow push through the water
    noise(make, soft('noise', 0.35, 0.42, { attack: 0.11, filter: low([350, 1300]) }));
    grains(make, { count: 5, over: 0.3, freq: 1400, gain: 0.08, q: 6 });
  }, 0.5),
  'step-leaves': step((make) => {
    noise(make, soft('noise', 0.25, 0.07, { filter: low(350) }));
    noise(make, soft('noise', 0.08, 0.14, { attack: 0.02, filter: high(2500) }));
    grains(make, { count: 12, over: 0.14, freq: 4200, gain: 0.17, q: 2 });
  }, 0.5),
  'step-wet': step([soft('noise', 0.2, 0.09, { attack: 0.008, filter: band([3500, 6000], 0.9) })], 0.35),

  leap: { group: 'sounds', loud: 0.45, variants: 3, most: 2, recipe: [soft('noise', 0.3, 0.34, { attack: 0.09, release: 0.22, filter: band([350, 1500], 1.3) })] },
  land: {
    group: 'sounds', loud: 0.7, variants: 3, most: 2,
    recipe: [soft('sine', 0.3, 0.14, { freq: [120, 55] }), soft('noise', 0.4, 0.16, { filter: low([900, 200]) })],
  },
  cloth: { ...recorded('cloth', 0.3), vary: 0.12, most: 2 },
  'flight-start': { group: 'sounds', loud: 0.45, variants: 3, most: 1, recipe: [
    soft('noise', 0.3, 0.9, { attack: 0.45, release: 0.45, filter: band([250, 1400], 1.4) }),
    soft('sine', 0.05, 0.8, { freq: [330, 660], attack: 0.3, release: 0.4 }),
  ] },
  'flight-end': { group: 'sounds', loud: 0.4, variants: 3, most: 1, recipe: [
    soft('noise', 0.26, 0.7, { attack: 0.15, release: 0.5, filter: band([1100, 250], 1.4) }),
  ] },
  'flight-wind': { group: 'sounds', loud: 0.55, loop: true, vary: 0.02, recipe: [
    { wave: 'noise', gain: 0.22, attack: 0.3, filter: band(520, 0.7) },
    { wave: 'noise', gain: 0.3, attack: 0.3, filter: low(230) },
    { wave: 'noise', gain: 0.03, attack: 0.3, filter: band(2400, 1.5) },
  ] },
  'flight-whistle': { group: 'sounds', loud: 0.3, loop: true, vary: 0.02, recipe: [
    { wave: 'noise', gain: 0.5, attack: 0.2, filter: band(1750, 18) },
    { wave: 'sine', freq: 1750, gain: 0.015, attack: 0.3, wobble: { rate: 5, depth: 0.02 } },
  ] },
  'wing-beat': { group: 'sounds', loud: 0.45, variants: 3, most: 2, recipe: [
    soft('noise', 0.45, 0.34, { attack: 0.11, release: 0.2, filter: low([1100, 260], 1) }),
    soft('noise', 0.07, 0.25, { attack: 0.1, release: 0.14, filter: band([2800, 1800], 1) }),
  ] },
};
