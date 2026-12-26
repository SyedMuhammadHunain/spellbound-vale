// Sounds: Animals and creatures. See sound-list.js for how an entry looks. creature-sounds.js decides when.
// Each kind has: call (wakes), warn (a loop, as long as the sign), blow, hurt, end; the big ones also breath (a
// loop) and step. The voices are CC0 recordings (public/sounds/creatures/LICENSE.txt), pitched for size; warnings,
// blows, breath and steps are made in code, and `cry` is a recording that goes with the code of a blow.
// Nothing of it is disgusting: this is a painted fairy tale.
import { playRecipe } from '../sound-makers.js';

// The same layers, but they pulse: `rate` times a second, `depth` 0..1. It makes growls, buzzes and rattles.
export function pulsed(rate, depth, layers) {
  return (make) => {
    const { context } = make;
    const beat = context.createGain();
    beat.gain.value = 1 - depth / 2;
    const lfo = context.createOscillator();
    const much = context.createGain();
    lfo.frequency.value = rate;
    much.gain.value = depth / 2;
    lfo.connect(much).connect(beat.gain);
    beat.connect(make.out);
    const inner = { ...make, out: beat };
    playRecipe(layers, inner);
    make.end = Math.max(make.end, inner.end);
    lfo.start(make.start);
    if (Number.isFinite(inner.end)) lfo.stop(inner.end);
    make.sources.push(lfo);
  };
}

// freq: Hz, or [from, to]. more: at, attack, release, gain, wobble, filter
const tone = (wave, freq, dur, more) => ({ wave, freq, dur, gain: 0.35, attack: 0.02, release: 0.1, ...more });
const air = (type, freq, dur, more, q = 1) => ({ wave: 'noise', dur, gain: 0.35, attack: 0.02, release: 0.1, filter: { type, freq, q }, ...more });
const low = (freq, q = 1) => ({ type: 'lowpass', freq, q });
const band = (freq, q = 2) => ({ type: 'bandpass', freq, q });
// A throat: a soft saw through one mouth
const throat = (freq, dur, mouth, more) => tone('sawtooth', freq, dur, { filter: band(mouth, 3), gain: 0.6, ...more });
// Short knocks one after the other: bones, pebbles, chitter
const clicks = (count, apart, freq, more = {}) => Array.from({ length: count }, (_, i) =>
  air('bandpass', freq * (1 + ((i * 7) % 5 - 2) * 0.12), 0.035, { at: i * apart, attack: 0.002, release: 0.025, gain: 0.5, ...more }, 6));
// Ringing iron or glass
const ring = (freq, dur, more = {}) => [1, 2.76, 5.4].filter((times) => freq * times < 10000).map((times, i) =>
  tone('sine', freq * times, dur / (1 + i * 0.5), { gain: 0.22 / (i + 1), attack: 0.004, release: dur / (1.5 + i), ...more }));
const thud = (freq, dur = 0.35, more = {}) => [tone('sine', [freq, freq * 0.5], dur, { gain: 0.8, attack: 0.005, release: dur * 0.7, ...more }), air('lowpass', 420, dur * 0.7, { gain: 0.4, attack: 0.004, ...more })];
const whoosh = (from, to, dur, more = {}) => air('bandpass', [from, to], dur, { attack: dur * 0.4, release: dur * 0.5, gain: 0.6, ...more }, 1.4);

// recipes: what each kind sounds like. warn and breath have no dur: they go on until stopped.
const KINDS = {
  // thorns and dry roots, on four legs
  wolf: {
    warn: pulsed(27, 0.85, [tone('sawtooth', [85, 105], undefined, { filter: low(520), gain: 0.6, release: 0.05 }), air('bandpass', 600, undefined, { gain: 0.3 })]),
    blow: [air('highpass', 1400, 0.08, { attack: 0.002, gain: 0.5 }), throat([330, 180], 0.22, 800, { wobble: { rate: 30, depth: 0.08 } }), ...clicks(3, 0.05, 1900)],
  },
  // a sheet with a lantern
  ghost: {
    warn: pulsed(7, 0.7, [tone('sine', [520, 880], undefined, { gain: 0.45 }), tone('sine', [780, 1320], undefined, { gain: 0.25 }), air('bandpass', [1400, 2600], undefined, { gain: 0.15 })]),
    blow: [whoosh(500, 2400, 0.6), ...ring(880, 0.6, { at: 0.05 })],
  },
  // a hill of moss and stones
  giant: {
    warn: pulsed(9, 0.6, [tone('sawtooth', [44, 66], undefined, { filter: low(300), gain: 0.7 }), air('bandpass', [240, 520], undefined, { gain: 0.6 })]),
    blow: [...thud(75, 0.8), air('lowpass', [900, 120], 0.9, { gain: 0.5 }), ...clicks(6, 0.08, 500)],
    breath: pulsed(0.34, 0.9, [air('lowpass', 260, undefined, { gain: 0.55, attack: 0.4 }), tone('sine', 52, undefined, { gain: 0.3 })]),
    step: [...thud(58, 0.4), ...clicks(2, 0.06, 600, { gain: 0.25 })],
  },
  // empty iron with a purple fire
  knight: {
    call: [throat([120, 96], 0.9, [520, 430], { attack: 0.15, release: 0.4 }), ...ring(210, 1.1, { at: 0.05 }), air('bandpass', 420, 0.9, { gain: 0.3, attack: 0.3 }, 6)],
    warn: pulsed(13, 0.75, [tone('triangle', [310, 392], undefined, { gain: 0.35 }), tone('triangle', [857, 1082], undefined, { gain: 0.2 }), air('bandpass', [1500, 3200], undefined, { gain: 0.3 })]),
    blow: [whoosh(400, 2200, 0.35, { at: 0.08 }), ...ring(520, 0.5, { at: 0.3 }), ...thud(120, 0.2, { at: 0.3 })],
    breath: pulsed(0.45, 0.9, [air('bandpass', 380, undefined, { gain: 0.45, attack: 0.4 })]),
    step: [...ring(180, 0.16), ...thud(90, 0.18)],
  },
  // under the dune, only a fin
  'sand-eel': {
    warn: pulsed(21, 0.95, [air('bandpass', [3200, 4600], undefined, { gain: 0.6 }), air('lowpass', 500, undefined, { gain: 0.35 })]),
    blow: [whoosh(600, 3800, 0.4), air('highpass', 3200, 0.3, { at: 0.2, gain: 0.45 }), ...thud(130, 0.25, { at: 0.45 })],
  },
  // many little golden backs, one sound
  'scarab-swarm': {
    warn: pulsed(38, 0.9, [tone('sawtooth', [180, 260], undefined, { filter: band(1600, 2), gain: 0.55 }), air('bandpass', 4200, undefined, { gain: 0.3 })]),
    blow: [whoosh(1800, 5200, 0.5), ...clicks(16, 0.028, 4000)],
  },
  // old linen with a staff
  'wrapped-guard': {
    warn: pulsed(11, 0.9, [tone('triangle', [233, 277], undefined, { gain: 0.3, wobble: { rate: 3, depth: 0.02 } }), air('bandpass', 1250, undefined, { gain: 0.55 })]),
    blow: [whoosh(350, 1500, 0.4, { at: 0.05 }), ...clicks(2, 0.06, 820, { gain: 0.9 }), tone('sine', [240, 150], 0.14, { at: 0.3 })],
    breath: pulsed(0.4, 0.9, [air('bandpass', 720, undefined, { gain: 0.3, attack: 0.5 })]),
    step: [air('bandpass', 1100, 0.14, { gain: 0.35, attack: 0.02 }), tone('sine', [130, 80], 0.14, { gain: 0.4 })],
  },
  // small, quick, warm
  'ember-lizard': {
    warn: pulsed(15, 0.8, [air('highpass', [2200, 3600], undefined, { gain: 0.45 }), tone('triangle', [340, 510], undefined, { gain: 0.3 })]),
    blow: [air('bandpass', [2800, 900], 0.3, { attack: 0.01, gain: 0.7 }), tone('sine', [700, 320], 0.2, { gain: 0.3 })],
  },
  // bat wings of stone
  'rock-kite': {
    warn: pulsed(5, 0.8, [tone('triangle', [900, 1900], undefined, { gain: 0.3, wobble: { rate: 40, depth: 0.04 } }), air('bandpass', 520, undefined, { gain: 0.55 })]),
    blow: [whoosh(2600, 400, 0.8), tone('triangle', [1900, 1100], 0.35, { gain: 0.22 }), ...thud(150, 0.2, { at: 0.75 })],
  },
  // a statue that wakes
  'stone-guardian': {
    warn: pulsed(6, 0.85, [air('bandpass', [300, 700], undefined, { gain: 0.9 }), tone('sine', [147, 196], undefined, { gain: 0.4 }), tone('sine', [294, 392], undefined, { gain: 0.2 })]),
    blow: [whoosh(200, 900, 0.3), ...thud(68, 0.6, { at: 0.2 }), ...clicks(5, 0.06, 800)],
    breath: pulsed(0.25, 0.9, [air('bandpass', 210, undefined, { gain: 0.5, attack: 0.6 }, 4)]),
    step: [...thud(70, 0.35), air('bandpass', 700, 0.12, { gain: 0.25 })],
  },
  // bright wings, a swarm that is one
  'mirror-moths': {
    call: [...ring(1568, 0.6), ...ring(2093, 0.5, { at: 0.12 }), ...ring(1760, 0.6, { at: 0.24 })],
    warn: pulsed(17, 0.8, [tone('sine', [1568, 2350], undefined, { gain: 0.25 }), tone('sine', [1976, 2960], undefined, { gain: 0.18 }), air('highpass', 5200, undefined, { gain: 0.2 })]),
    blow: [...ring(2637, 0.3), ...ring(2349, 0.3, { at: 0.09 }), ...ring(1976, 0.4, { at: 0.18 }), whoosh(2400, 6000, 0.4)],
    hurt: [...ring(3136, 0.18), air('highpass', 4000, 0.1, { gain: 0.25 })],
    end: [...ring(2093, 0.8), ...ring(1568, 0.9, { at: 0.2 }), ...ring(1047, 1.4, { at: 0.4 })],
  },
  // a ram of cloud: light and windy
  'cloud-ram': {
    warn: pulsed(4, 1, [air('bandpass', [500, 1100], undefined, { gain: 0.8 }), tone('triangle', [220, 294], undefined, { gain: 0.3 })]),
    blow: [whoosh(250, 1600, 0.8), ...thud(105, 0.35, { at: 0.75 })],
  },
  // the ram of the southern hills, all stone
  'stone-ram': {
    warn: pulsed(3.4, 1, [air('bandpass', [380, 900], undefined, { gain: 0.9 }), air('lowpass', 500, undefined, { gain: 0.5 }), tone('sawtooth', [98, 147], undefined, { filter: low(600), gain: 0.4 })]),
    blow: [whoosh(200, 1000, 0.7), ...thud(82, 0.45, { at: 0.65 }), ...clicks(4, 0.04, 1000)],
    breath: pulsed(0.6, 0.95, [air('lowpass', 620, undefined, { gain: 0.45, attack: 0.3 })]),
    step: [...thud(100, 0.2), ...clicks(1, 0, 900, { gain: 0.3 })],
  },
  // a spin of dry grass and pebbles
  'dust-whirler': {
    call: [whoosh(400, 2000, 0.6), whoosh(2000, 600, 0.6, { at: 0.45 }), ...clicks(6, 0.12, 2200, { gain: 0.25 })],
    warn: pulsed(8, 0.9, [air('bandpass', [700, 2400], undefined, { gain: 0.8 }), tone('sine', [392, 784], undefined, { gain: 0.25 })]),
    blow: [whoosh(3200, 500, 0.55), ...clicks(8, 0.03, 2600)],
    hurt: [whoosh(1800, 800, 0.2), ...clicks(3, 0.03, 1700)],
    end: [whoosh(1600, 200, 1.3, { gain: 0.45 }), ...clicks(8, 0.11, 1400, { gain: 0.25 })],
  },
  // a flat boulder on six short legs
  'stone-giant-crawler': {
    warn: pulsed(24, 1, [air('bandpass', [620, 860], undefined, { gain: 1 }), tone('triangle', [175, 233], undefined, { gain: 0.3 })]),
    blow: [air('lowpass', [500, 1500], 0.75, { gain: 0.6, attack: 0.15 }), ...clicks(9, 0.075, 520)],
  },
  // the small ones of Clatterburg: cheeky, never cruel
  goblin: {
    warn: pulsed(8, 0.95, [tone('sawtooth', [380, 620], undefined, { filter: band(1500, 3), gain: 0.55, wobble: { rate: 37, depth: 0.05 } })]),
    blow: [whoosh(500, 1800, 0.2), tone('sine', [310, 210], 0.18, { at: 0.14, gain: 0.6, attack: 0.003 }), ...clicks(1, 0, 900, { gain: 0.8 })],
  },
  'goblin-barrel': {
    warn: pulsed(6, 0.95, [tone('sawtooth', [120, 210], undefined, { filter: low(700), gain: 0.6, wobble: { rate: 25, depth: 0.05 } }), air('bandpass', 400, undefined, { gain: 0.5 })]),
    blow: [air('lowpass', 700, 1.3, { gain: 0.45, attack: 0.1 }), ...Array.from({ length: 7 }, (_, i) => tone('sine', [150, 90], 0.12, { at: i * 0.18, gain: 0.55, attack: 0.004 }))],
  },
};
// A pulsed part inside a list is played beside the other layers
for (const kind of Object.values(KINDS)) {
  for (const [part, recipe] of Object.entries(kind)) {
    if (!Array.isArray(recipe)) continue;
    const layers = recipe.filter((one) => typeof one !== 'function');
    const others = recipe.filter((one) => typeof one === 'function');
    if (others.length === 0) continue;
    kind[part] = (make) => {
      playRecipe(layers, make);
      for (const other of others) other(make);
    };
  }
}

const HOW = {
  cry: { loud: 0.5, reach: 45, near: 8, rank: 'big', most: 3 },
  call: { loud: 0.55, reach: 55, near: 8, most: 3 },
  warn: { loud: 0.7, reach: 70, near: 14, rank: 'always', loop: true },
  blow: { loud: 0.65, reach: 45, near: 8, rank: 'big', most: 4 },
  hurt: { loud: 0.45, reach: 35, near: 6, most: 3 },
  end: { loud: 0.6, reach: 45, near: 8, rank: 'big', most: 3 },
  breath: { loud: 0.3, reach: 22, near: 4, rank: 'small', loop: true },
  step: { loud: 0.35, reach: 30, near: 5, rank: 'small', most: 3, vary: 0.1 },
};

const sounds = {
  // many goblins are one murmur
  'creature-goblin-crowd': {
    group: 'sounds', loop: true, loud: 0.45, reach: 55, near: 8,
    recipe: (make) => {
      pulsed(3.1, 0.6, [tone('sawtooth', 240, undefined, { filter: band(900, 3), gain: 0.25, wobble: { rate: 7, depth: 0.09 } })])(make);
      pulsed(4.7, 0.7, [tone('sawtooth', 330, undefined, { filter: band(1350, 4), gain: 0.2, wobble: { rate: 11, depth: 0.12 } })])(make);
      pulsed(2.3, 0.5, [air('bandpass', 700, undefined, { gain: 0.3 })])(make);
    },
  },
};
for (const [kind, parts] of Object.entries(KINDS)) {
  for (const [part, recipe] of Object.entries(parts)) sounds[`creature-${kind}-${part}`] = { group: 'sounds', recipe, ...HOW[part] };
}

// Which parts of each kind are recorded, three of each
const RECORDED = {
  wolf: ['call', 'hurt', 'end', 'cry'],
  ghost: ['call', 'hurt', 'end'],
  giant: ['call', 'hurt', 'end', 'cry'],
  knight: ['cry', 'hurt', 'end'],
  'sand-eel': ['call', 'hurt', 'end'],
  'scarab-swarm': ['call', 'hurt', 'end', 'cry'],
  'wrapped-guard': ['call', 'hurt', 'end'],
  'ember-lizard': ['call', 'hurt', 'end', 'cry'],
  'rock-kite': ['call', 'hurt', 'end'],
  'stone-guardian': ['call', 'hurt', 'end', 'cry'],
  'cloud-ram': ['call', 'hurt', 'end'],
  'stone-ram': ['call', 'hurt', 'end'],
  'stone-giant-crawler': ['call', 'hurt', 'end'],
  goblin: ['call', 'hurt', 'end', 'cry'],
  'goblin-barrel': ['call', 'hurt', 'end', 'cry'],
};
const three = (name, count = 3) => Array.from({ length: count }, (_, i) => `creatures/${name}-${i + 1}.ogg`);
for (const [kind, parts] of Object.entries(RECORDED)) {
  for (const part of parts) sounds[`creature-${kind}-${part}`] = { group: 'sounds', files: three(`${kind}-${part}`), ...HOW[part] };
}
// one of the crowd, now and then
sounds['creature-giant-blow'].loud = 0.5; // its thud came out above 0.8
sounds['creature-goblin-chatter'] = { group: 'sounds', files: three('goblin-chatter', 6), loud: 0.4, reach: 45, near: 8, most: 3, vary: 0.12 };

export default sounds;
