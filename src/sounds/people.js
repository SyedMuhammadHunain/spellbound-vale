// Sounds: Voices of people and of the girl. See sound-list.js for how an entry looks.
// All are made in code: a soft buzz as of a throat and some breath, shaped by three formants into a vowel.
// voices.js decides when they are heard.
import { envelope, noise } from '../sound-makers.js';

// One line for each who speaks. pitch: Hz. pace: letters a second. rough: 0..1. breath: 0..1.
// size: of the body, 1 is a grown man or woman; bigger sounds darker, smaller brighter.
const voice = (pitch, pace, rough, breath, size, more = {}) => ({ pitch, pace, rough, breath, size, ...more });

export const VOICES = {
  // the town
  pim: voice(178, 22, 0.1, 0.15, 1.02), berta: voice(232, 18, 0.05, 0.2, 1.04), tomlin: voice(132, 14, 0.15, 0.2, 1),
  hilda: voice(196, 17, 0.25, 0.1, 1.1), edwin: voice(116, 12, 0.25, 0.4, 1), bram: voice(126, 15, 0.1, 0.1, 1.14),
  osk: voice(96, 16, 0.15, 0.1, 1.26), nella: voice(258, 22, 0, 0.15, 0.94), lise: voice(276, 16, 0, 0.4, 0.92),
  ivo: voice(164, 21, 0.05, 0.15, 0.96),
  // farms, lake, forest and hill
  greta: voice(222, 19, 0.15, 0.1, 1.06), hob: voice(150, 18, 0.3, 0.15, 0.95), milla: voice(208, 16, 0.2, 0.3, 1),
  sanna: voice(266, 17, 0, 0.22, 0.95), jorrit: voice(106, 13, 0.35, 0.25, 1.08), tove: voice(214, 17, 0.3, 0.15, 1),
  rolf: voice(109, 15, 0.45, 0.25, 1.04), rurik: voice(100, 18, 0.2, 0.1, 1.2), fenna: voice(244, 15, 0.05, 0.5, 0.96),
  anselm: voice(98, 11, 0.05, 0.3, 1.06), dorte: voice(188, 15, 0.2, 0.3, 1.08),
  // the regions
  'dragons-ysolde': voice(230, 16, 0, 0.3, 1), maelis: voice(292, 23, 0, 0.2, 0.9), cael: voice(122, 12, 0.15, 0.45, 0.98),
  aurelle: voice(300, 14, 0, 0.22, 0.98), 'goblin-king-nell': voice(270, 21, 0.1, 0.1, 0.9),
  'goblin-king-snib': voice(186, 19, 0.55, 0.2, 0.88), 'beast-people-tuva': voice(350, 22, 0.05, 0.2, 0.8),
  'beast-people-marok': voice(90, 11, 0.35, 0.35, 1.18), 'stone-giant-marn': voice(140, 14, 0.2, 0.2, 1.05),
  'mummy-orin': voice(146, 16, 0.15, 0.1, 1.08), 'mummy-mabel': voice(200, 20, 0.1, 0.15, 1.02),
  'mummy-fitch': voice(188, 23, 0.2, 0.15, 0.9),
  // the great fights
  raja: voice(84, 13, 0.25, 0.2, 1.36),
  hesk: voice(105, 15, 0.55, 0.3, 1.2), sorrel: voice(238, 17, 0.15, 0.45, 0.93),
  'beast-people': voice(73, 12, 0.3, 0.2, 1.42), // Odran, the lion
  dragons: voice(64, 11, 0.62, 0.3, 1.5), // Vorrak
  'goblin-king': voice(162, 19, 0.82, 0.15, 0.86, { says: ['Not the flour... NOT THE FLOUR!', 'Are you the Queen now?'] }), // Gobbo, rasps
  'mummy-king': voice(78, 10, 0.3, 0.6, 1.22), // Ossaren, dry
  orrud: voice(46, 7, 0.3, 0.2, 1.75, { silent: true }), // the lines of his fight tell of him, he does not speak them
  'demon-rani': voice(194, 12, 0.04, 0.08, 1.07), // calm and proud
};

// The same person under another name
const ALIAS = { goddess: 'aurelle', 'stone-giant': 'orrud' };
export const speakerOf = (id) => ALIAS[id] ?? id;

export const GIRL = voice(330, 20, 0, 0.3, 0.83);
export const GOBLIN = voice(315, 22, 0.6, 0.15, 0.74); // the small ones who only shout

const FORMANTS = { a: [800, 1200, 2800], e: [500, 1850, 2600], i: [330, 2250, 3000], o: [500, 900, 2500], u: [350, 720, 2400] };
const LEVELS = [1.5, 0.8, 0.3];
const SILENT = 0.0001;

// One small piece of voice. vowel, to: it glides. pitch: [from, to] as a share of the voice's own.
function piece(make, v, { at = 0, dur, vowel = 'a', to = vowel, pitch = [1, 1], breath = v.breath, voiced = 1, gain = 1, shut = false }) {
  const { context, rate, variant } = make;
  const start = make.start + at;
  const end = start + dur;
  const out = context.createGain();
  const stop = envelope(out.gain, start, { gain, attack: Math.min(0.025, dur / 3), release: Math.min(0.07, dur / 2), dur });
  out.connect(make.out);
  const mouth = context.createGain();
  // The vowel: a soft letter before it (variant 1: y, 2: m or w) bends the formants into place
  FORMANTS[vowel].forEach((freq, i) => {
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = shut ? 9 : 4 + i * 2;
    const from = shut ? [280, 900, 2200][i] : freq * (variant === 1 ? [0.75, 1.25, 1.05][i] : variant === 2 ? [0.6, 0.7, 0.95][i] : 1);
    band.frequency.setValueAtTime(from / v.size, start);
    band.frequency.exponentialRampToValueAtTime((shut ? from : freq) / v.size, start + dur * 0.35);
    if (to !== vowel) band.frequency.exponentialRampToValueAtTime(FORMANTS[to][i] / v.size, end);
    const level = context.createGain();
    level.gain.value = LEVELS[i] * (shut && i > 0 ? 0.25 : 1);
    mouth.connect(band).connect(level).connect(out);
  });
  const run = (source, from = start) => {
    source.start(from);
    source.stop(end);
    make.sources.push(source);
  };
  const slow = (freq, depth, target) => {
    const source = context.createOscillator();
    const amount = context.createGain();
    source.frequency.value = freq;
    amount.gain.value = depth;
    source.connect(amount).connect(target);
    run(source);
  };
  if (voiced > 0) {
    const f0 = v.pitch * rate;
    const throat = context.createOscillator();
    throat.type = 'sawtooth';
    throat.frequency.setValueAtTime(f0 * pitch[0], start);
    throat.frequency.exponentialRampToValueAtTime(f0 * pitch[1], end);
    slow(5.5, f0 * 0.012, throat.frequency);
    const soft = context.createBiquadFilter();
    soft.type = 'lowpass';
    soft.Q.value = 0.5;
    soft.frequency.value = Math.min(5000, 1100 + f0 * 9);
    const folds = context.createGain();
    folds.gain.value = voiced * (1 - breath * 0.5) * (1 - v.rough * 0.35);
    if (v.rough > 0) slow(28 + f0 * 0.12, folds.gain.value * v.rough * 0.85, folds.gain); // the rasp
    throat.connect(soft).connect(folds).connect(mouth);
    // Some of the deep tone goes past the mouth: a body, not only a buzz
    const chest = context.createGain();
    chest.gain.value = 0.16;
    folds.connect(chest).connect(out);
    run(throat);
  }
  if (breath > 0) noise({ ...make, out: mouth }, { at: at * rate, dur: dur * rate, gain: Math.max(SILENT, breath * 0.9), attack: 0.02, release: Math.min(0.08, dur / 2) });
  make.end = Math.max(make.end, stop);
}

const utter = (v, pieces) => (make) => { for (const one of pieces) piece(make, v, one); };

// The small sounds without words
const SMALL = {
  hm: () => [{ dur: 0.34, vowel: 'u', shut: true, pitch: [0.95, 1.12], breath: 0.05, gain: 1.6 }],
  laugh: () => [0, 1, 2, 3].map((i) => ({ at: i * 0.14, dur: 0.11, vowel: i < 3 ? 'a' : 'e', pitch: [1.4 - i * 0.09, 1.25 - i * 0.09], breath: 0.35, gain: 1 - i * 0.14 })),
  sigh: (v) => [{ dur: 0.75, vowel: 'a', to: 'o', pitch: [1.12, 0.74], breath: Math.min(1, v.breath + 0.55), voiced: 0.5, gain: 0.8 }],
  cheer: () => [{ dur: 0.5, vowel: 'i', to: 'a', pitch: [1.15, 1.6], breath: 0.25 }],
  scream: () => [{ dur: 0.42, vowel: 'i', to: 'e', pitch: [1.5, 1.85], breath: 0.3, gain: 0.9 }, { at: 0.4, dur: 0.14, vowel: 'e', pitch: [1.7, 1.3], breath: 0.3, gain: 0.6 }],
};

const entry = (recipe, more = {}) => ({ group: 'voices', recipe, vary: 0.02, loud: 0.65, reach: 30, near: 6, ...more });
const sounds = {};
const GREAT = new Set(['raja', 'hesk', 'sorrel', 'beast-people', 'dragons', 'goblin-king', 'mummy-king', 'orrud', 'demon-rani']);
for (const [id, v] of Object.entries({ ...VOICES, goblin: GOBLIN })) {
  const more = GREAT.has(id) ? { rank: 'big' } : {};
  for (const vowel of 'aeiou') sounds[`voice-${id}-${vowel}`] = entry(utter(v, [{ dur: 2.9 / v.pace, vowel }]), more);
  for (const [what, pieces] of Object.entries(SMALL)) sounds[`voice-${id}-${what}`] = entry(utter(v, pieces(v)), more);
}

// Her own: short, cute and brave
const hers = (pieces) => entry(utter(GIRL, pieces), { rank: 'big', vary: 0.05, loud: 0.65 });
Object.assign(sounds, {
  'girl-ha': hers([{ dur: 0.17, vowel: 'a', pitch: [1.18, 0.95], breath: 0.5 }]),
  'girl-breath': hers([{ dur: 0.24, vowel: 'e', voiced: 0, breath: 1, gain: 0.8 }]),
  'girl-hurt': hers([{ dur: 0.26, vowel: 'a', to: 'u', pitch: [1.35, 0.92], breath: 0.35 }]),
  'girl-laugh': hers([0, 1, 2, 3, 4].map((i) => ({ at: i * 0.13, dur: 0.1, vowel: i < 4 ? 'i' : 'a', pitch: [1.5 - i * 0.08, 1.35 - i * 0.08], breath: 0.4, gain: 1 - i * 0.12 }))),
});

// Many who cheer are one sound: several throats, not quite together
sounds['crowd-cheer'] = entry((make) => {
  [VOICES.greta, VOICES.hob, VOICES.nella, VOICES.tomlin, VOICES.maelis, VOICES.pim].forEach((v, i) => {
    piece(make, v, { at: ((i * 0.37 + make.variant * 0.21) % 1) * 0.22, dur: 0.75, vowel: i % 2 ? 'i' : 'e', to: 'a', pitch: [1.1, 1.45 + (i % 3) * 0.08], breath: 0.3, gain: 0.45 });
  });
}, { reach: 60, most: 2, loud: 0.45 });

export default sounds;
