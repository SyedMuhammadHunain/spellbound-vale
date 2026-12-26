// Sounds: The bosses: steps, breath, roar, a warning for each attack. See sound-list.js for how an entry looks.
// creature-sounds.js decides when. Their words are not here, see people.js. Warnings and blows are made in code; the
// living voices are CC0 recordings (public/sounds/bosses/LICENSE.txt), some go with a blow as its `cry`.
// hazard-*: what stays on the floor after an attack.
import { playRecipe } from '../sound-makers.js';
import { pulsed } from './creatures.js';

const tone = (wave, freq, dur, more) => ({ wave, freq, dur, gain: 0.35, attack: 0.02, release: 0.1, ...more });
const air = (type, freq, dur, more, q = 1) => ({ wave: 'noise', dur, gain: 0.35, attack: 0.02, release: 0.1, filter: { type, freq, q }, ...more });
const low = (freq) => ({ type: 'lowpass', freq });
const band = (freq, q = 3) => ({ type: 'bandpass', freq, q });
const clicks = (count, apart, freq, more = {}) => Array.from({ length: count }, (_, i) =>
  air('bandpass', freq * (1 + ((i * 7) % 5 - 2) * 0.12), 0.035, { at: i * apart, attack: 0.002, release: 0.025, gain: 0.5, ...more }, 6));
const ring = (freq, dur, more = {}) => [1, 2.76, 5.4].filter((times) => freq * times < 10000).map((times, i) =>
  tone('sine', freq * times, dur / (1 + i * 0.5), { gain: 0.3 / (i + 1), attack: 0.004, release: dur / (1.5 + i), ...more }));
const thud = (freq, dur = 0.35, more = {}) => [tone('sine', [freq, freq * 0.5], dur, { gain: 0.8, attack: 0.005, release: dur * 0.7, ...more }), air('lowpass', freq * 6, dur * 0.7, { gain: 0.4, attack: 0.004, ...more })];
const whoosh = (from, to, dur, more = {}) => air('bandpass', [from, to], dur, { attack: dur * 0.3, release: dur * 0.5, gain: 0.6, ...more }, 1.4);
const throat = (freq, dur, mouth, more) => tone('sawtooth', freq, dur, { filter: band(mouth), gain: 0.6, ...more });
// Several notes together, as a choir or a bright hall
const chord = (notes, dur, more = {}) => notes.map((freq) => tone('sine', freq, dur, { gain: 0.3, wobble: { rate: 5, depth: 0.006 }, ...more }));

// The warning of each attack: a tone [from, to] in Hz of one wave, `beat` times a second, and air over it. Within one
// boss no two are near each other both in pitch and in beat. All have something high, so that the music does not
// hide them.
const sign = (wave, from, to, beat, breeze) => ({ wave, tone: [from, to], beat, air: breeze });
export const WARNINGS = {
  // dark fire and a blade
  raja: {
    cuts: sign('sawtooth', 220, 330, 12, [2800, 4200]), lines: sign('triangle', 147, 294, 24, [1200, 2600]),
    arrows: sign('triangle', 660, 990, 6, [3000, 3600]), star: sign('sine', 131, 523, 4, [500, 2400]), sun: sign('sine', 92, 98, 1.8, [900, 1800]),
  },
  // Vorrak, a dragon in the air
  dragons: {
    breath: sign('sawtooth', 87, 175, 18, [500, 2200]), shards: sign('sine', 1175, 1568, 9, [4500, 6000]),
    dive: sign('triangle', 1760, 587, 3, [1800, 500]), sweep: sign('sawtooth', 139, 165, 5.5, [300, 700]),
    rings: sign('sine', 523, 523, 2.2, [2400, 2400]), lunge: sign('sawtooth', 330, 740, 27, [1500, 3000]),
  },
  // Aurelle, radiant: clear tones and bells
  goddess: {
    lance: sign('sine', 1047, 1568, 14, [5000, 6500]), wind: sign('sine', 392, 587, 1.6, [600, 2400]),
    statues: sign('triangle', 196, 196, 5, [700, 700]), ring: sign('sine', 659, 988, 8, [3000, 4000]),
    halos: sign('sine', 1319, 1319, 2.8, [6000, 6000]), mornings: sign('sine', 523, 1047, 0.8, [1500, 5000]),
  },
  // Gobbo, the wild goblin king: kazoo, bubbles, pots
  'goblin-king': {
    cabbages: sign('sawtooth', 440, 660, 7, [1200, 1800]), charge: sign('sawtooth', 165, 392, 13, [400, 1400]),
    porridge: sign('sine', 247, 370, 4.3, [500, 500]), brave: sign('sawtooth', 523, 784, 2.2, [2500, 2500]),
    stomp: sign('triangle', 98, 123, 9, [800, 800]), junk: sign('triangle', 880, 740, 21, [3200, 2200]),
  },
  // Odran, a proud beast man: horn and lion
  'beast-people': {
    sweep: sign('triangle', 196, 262, 9, [1200, 2000]), ring: sign('triangle', 440, 440, 3.6, [2000, 3400]),
    roar: sign('sawtooth', 87, 131, 27, [600, 1100]), paws: sign('sine', 131, 165, 5.5, [900, 900]),
    leap: sign('triangle', 262, 784, 14, [700, 3000]), circles: sign('sine', 659, 988, 2, [4000, 5000]),
  },
  hesk: { swings: sign('triangle', 370, 440, 10, [1600, 1600]), spring: sign('triangle', 220, 660, 19, [900, 2800]), howl: sign('sine', 330, 622, 2, [1100, 1500]) },
  sorrel: { images: sign('sine', 880, 1175, 6, [4200, 4200]), change: sign('triangle', 1397, 1397, 20, [2600, 5200]), 'false-fire': sign('sawtooth', 330, 294, 11, [1800, 3600]) },
  // Ossaren, dry: sand, cloth, a hollow hall
  'mummy-king': {
    sink: sign('sine', 131, 87, 3, [3500, 1500]), bandage: sign('triangle', 311, 523, 16, [1400, 1400]),
    scarabs: sign('sawtooth', 196, 233, 36, [4200, 4800]), statues: sign('triangle', 165, 165, 6, [600, 1200]),
    hidden: sign('sine', 740, 494, 1.4, [2000, 900]), eclipse: sign('sine', 98, 65, 0.6, [2600, 800]),
  },
  // Orrud, 48 m of stone: deep and slow, with rock grinding above
  'stone-giant': {
    stomp: sign('triangle', 55, 65, 1.4, [700, 700]), sweep: sign('sine', 82, 131, 4.8, [400, 1500]),
    boulder: sign('triangle', 110, 147, 9, [1100, 1900]), shake: sign('sine', 46, 46, 14, [500, 800]),
    clap: sign('triangle', 65, 196, 3, [900, 2600]), heart: sign('sine', 98, 98, 1, [1400, 1400]),
  },
  // the Demon Rani, calm and proud: pure and slow
  'demon-rani': {
    meteors: sign('sine', 988, 330, 5, [2500, 900]), army: sign('triangle', 147, 196, 1.6, [1200, 1200]),
    statues: sign('triangle', 220, 220, 7.5, [800, 1600]), hand: sign('sine', 110, 87, 3.2, [1800, 1800]),
    ray: sign('sine', 330, 1319, 24, [3000, 6000]), upside: sign('sine', 523, 131, 0.7, [500, 4000]),
  },
};

const warningOf = ({ wave, tone: [from, to], beat, air: [a, b] }) => pulsed(beat, 0.85, [
  tone(wave, [from, to], undefined, { gain: wave === 'sawtooth' ? 0.55 : 0.45, attack: 0.015, ...(wave === 'sawtooth' ? { filter: low(to * 5) } : {}) }),
  tone('sine', [from * 2, to * 2], undefined, { gain: 0.16, attack: 0.015 }),
  air('bandpass', [a, b], undefined, { gain: 0.4, attack: 0.015 }, 2),
]);

// The blow of each attack, and when in its course it falls (share of `lasts`)
const at = (hit, ...layers) => ({ hit, layers: layers.flat() });
export const BLOWS = {
  raja: {
    cuts: at(0.5, whoosh(600, 4000, 0.3), ring(440, 0.4, { at: 0.12 })),
    lines: at(0, whoosh(300, 2600, 0.9), air('highpass', 2400, 0.9, { gain: 0.25 }), thud(80, 0.5)),
    arrows: at(0, [0, 1, 2, 3].map((i) => tone('triangle', [1400, 700], 0.18, { at: i * 0.22, gain: 0.3 })), [0, 1, 2, 3].map((i) => whoosh(2000, 800, 0.2, { at: i * 0.22 }))),
    star: at(0.9, thud(55, 1.1), air('lowpass', [3000, 200], 1, { gain: 0.6 }), ring(131, 1.2)),
    sun: at(0.9, thud(46, 1.4), air('lowpass', [4000, 150], 1.6, { gain: 0.6, release: 1 }), chord([196, 233, 277], 1.4, { gain: 0.2 })),
  },
  dragons: {
    breath: at(0, air('lowpass', [700, 2600], 1.6, { gain: 0.8, attack: 0.15, release: 0.5 }), pulsed(23, 0.7, [air('bandpass', 420, 1.5, { gain: 0.6 })])),
    shards: at(0, [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => ring(1568 + (i % 4) * 196, 0.2, { at: i * 0.13 })), whoosh(3000, 1200, 1)),
    dive: at(0.7, whoosh(3200, 300, 0.9), thud(70, 0.6, { at: 0.5 })),
    sweep: at(0.45, whoosh(120, 900, 0.6), thud(95, 0.4, { at: 0.35 })),
    rings: at(0.25, chord([262, 330, 392], 0.9, { attack: 0.01 }), thud(65, 0.7), whoosh(800, 3000, 0.6)),
    lunge: at(0.2, throat([220, 120], 0.5, [900, 500], { wobble: { rate: 28, depth: 0.1 } }), air('highpass', 1800, 0.1, { at: 0.25 }), thud(120, 0.25, { at: 0.25 })),
  },
  goddess: {
    lance: at(0, whoosh(1500, 6000, 0.4), ring(1568, 0.7)),
    wind: at(0, whoosh(300, 1800, 1.8, { gain: 0.8 }), chord([587, 880], 1.8, { gain: 0.12, attack: 0.4, release: 0.6 })),
    statues: at(0, thud(90, 0.6), ring(196, 1.2), clicks(6, 0.06, 900)),
    ring: at(0, [0, 1, 2, 3, 4].flatMap((i) => ring([659, 784, 880, 988, 1319][i], 0.6, { at: i * 0.2 }))),
    halos: at(0, [0, 1, 2].flatMap((i) => ring(1319 - i * 165, 0.9, { at: i * 0.7 })), whoosh(2000, 4500, 2.4, { gain: 0.3 })),
    mornings: at(0.5, chord([523, 659, 784, 1047], 1.6, { attack: 0.03, release: 1 }), air('highpass', 4000, 1, { gain: 0.3, release: 0.7 })),
  },
  'goblin-king': {
    cabbages: at(0.1, [0, 1, 2].map((i) => tone('sine', [220, 520], 0.14, { at: i * 0.28, gain: 0.55 })), [0, 1, 2].flatMap((i) => thud(130, 0.2, { at: 0.45 + i * 0.28 }))),
    charge: at(0, [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => thud(110 + (i % 2) * 20, 0.16, { at: i * 0.19 })), throat([330, 520], 1.4, [1100, 1600], { gain: 0.3, wobble: { rate: 13, depth: 0.1 } })),
    porridge: at(0.3, air('lowpass', [2200, 300], 0.6, { gain: 0.7 }), [0, 1, 2, 3].map((i) => tone('sine', [260 - i * 30, 420 - i * 40], 0.09, { at: 0.1 + i * 0.1 }))),
    brave: at(0.1, [392, 523, 659].map((freq, i) => tone('sawtooth', freq, i === 2 ? 0.6 : 0.16, { at: i * 0.18, filter: band(freq * 3, 2), wobble: { rate: 7, depth: 0.02 }, gain: 0.55 }))),
    stomp: at(0.5, thud(72, 0.7), ring(233, 0.5), clicks(5, 0.06, 1400)),
    junk: at(0, [0, 1, 2, 3, 4, 5].flatMap((i) => ring([311, 740, 466, 1047, 587, 370][i], 0.35, { at: i * 0.27 })), clicks(10, 0.17, 1100)),
  },
  'beast-people': {
    sweep: at(0.45, whoosh(250, 1800, 0.45), ring(294, 0.4, { at: 0.2 })),
    ring: at(0.5, ring(147, 1.4), thud(75, 0.6), whoosh(500, 2500, 0.7)),
    roar: at(0.25, throat([150, 85], 1.1, [700, 420], { wobble: { rate: 26, depth: 0.12 }, gain: 0.9, release: 0.4 }), air('lowpass', [1600, 400], 1.1, { gain: 0.5 })),
    paws: at(0.6, whoosh(400, 1400, 0.22), thud(115, 0.25, { at: 0.12 }), clicks(3, 0.025, 2000)),
    leap: at(0.85, thud(60, 0.8), air('lowpass', [2000, 200], 0.7, { gain: 0.6 }), clicks(5, 0.07, 700)),
    circles: at(0.3, chord([392, 494, 587, 784], 1, { attack: 0.01, release: 0.7 }), whoosh(1000, 5000, 0.5)),
  },
  hesk: {
    swings: at(0.7, whoosh(500, 2200, 0.25), thud(160, 0.18, { at: 0.12 })),
    spring: at(0.85, whoosh(900, 250, 0.3), thud(95, 0.4, { at: 0.1 })),
    howl: at(0.3, tone('triangle', [330, 660], 0.45, { attack: 0.08, gain: 0.45 }), tone('triangle', [660, 440], 0.8, { at: 0.42, wobble: { rate: 6, depth: 0.03 }, release: 0.4, gain: 0.45 }), whoosh(300, 1500, 0.8, { gain: 0.3 })),
  },
  sorrel: {
    images: at(0.3, [0, 1, 2, 3].flatMap((i) => ring(988 + i * 165, 0.35, { at: i * 0.07 })), whoosh(900, 2800, 0.5)),
    change: at(0.2, clicks(14, 0.02, 3600), whoosh(2600, 900, 0.3)),
    'false-fire': at(0.4, air('lowpass', [800, 3000], 0.7, { gain: 0.7, attack: 0.05 }), pulsed(31, 0.8, [air('bandpass', 1800, 0.7)])),
  },
  'mummy-king': {
    sink: at(0, air('bandpass', [2800, 400], 0.7, { gain: 0.8, attack: 0.05 }), thud(100, 0.35, { at: 0.2 })),
    bandage: at(0, whoosh(500, 3000, 0.35), air('highpass', 1800, 0.08, { at: 0.32, attack: 0.002, gain: 0.6 }), thud(180, 0.14, { at: 0.32 })),
    scarabs: at(0, pulsed(44, 0.9, [tone('sawtooth', [240, 170], 1.2, { filter: band(1800, 2), gain: 0.45 })]), clicks(18, 0.06, 3600)),
    statues: at(0.5, thud(68, 0.8), air('lowpass', [1500, 200], 0.8, { gain: 0.5 }), clicks(8, 0.07, 620)),
    hidden: at(0.35, whoosh(2200, 200, 0.6), tone('sine', [300, 75], 0.55, { gain: 0.6 })),
    eclipse: at(0.5, chord([73, 110, 147, 175], 1.8, { attack: 0.05, release: 1.2, gain: 0.35 }), thud(52, 1), air('highpass', 3000, 1.2, { gain: 0.15 })),
  },
  'stone-giant': {
    stomp: at(1, thud(44, 1.6), air('lowpass', [900, 70], 1.8, { gain: 0.7, release: 1.2 }), clicks(14, 0.09, 430)),
    sweep: at(0.4, air('lowpass', [150, 900], 1.4, { gain: 0.8, attack: 0.5, release: 0.6 }), thud(52, 0.9, { at: 0.7 })),
    boulder: at(0, air('lowpass', [1200, 180], 1.2, { gain: 0.6 }), tone('sine', [130, 62], 1.2, { gain: 0.4, attack: 0.2 }), thud(70, 0.5)),
    shake: at(0.4, pulsed(9, 0.9, [air('lowpass', 420, 1.2, { gain: 0.8 }), tone('sine', 41, 1.2, { gain: 0.6 })])),
    clap: at(0.9, thud(58, 1.3), air('highpass', 700, 0.25, { attack: 0.002, gain: 0.7 }), ring(98, 1.6)),
    heart: at(0, thud(48, 0.5), thud(48, 0.5, { at: 0.32 }), chord([587, 740, 880], 1.2, { gain: 0.16, release: 0.9 })),
  },
  'demon-rani': {
    meteors: at(0, whoosh(3500, 500, 1.4), tone('sine', [700, 180], 1.3, { gain: 0.25 }), thud(64, 0.8, { at: 1.1 })),
    army: at(0, tone('sawtooth', [147, 147], 1.4, { filter: low(900), attack: 0.15, release: 0.6 }), tone('sawtooth', [220, 220], 1.2, { at: 0.25, filter: low(1100), attack: 0.15, release: 0.6, gain: 0.25 })),
    statues: at(0, thud(80, 0.7), air('bandpass', [300, 900], 0.9, { gain: 0.6 }), ring(220, 1.1, { at: 0.2 })),
    hand: at(0.6, thud(40, 1.4), air('lowpass', [1800, 100], 1.3, { gain: 0.7, release: 0.9 }), clicks(9, 0.08, 520)),
    ray: at(0, pulsed(34, 0.6, [tone('triangle', [660, 880], 2.4, { gain: 0.3 }), tone('sine', [1320, 1760], 2.4, { gain: 0.2 }), air('highpass', 3000, 2.4, { gain: 0.35, release: 0.4 })])),
    upside: at(0, air('bandpass', [200, 3000], 2.5, { gain: 0.6, attack: 1.2, release: 1 }), chord([131, 196, 311], 3, { attack: 0.8, release: 1.5, gain: 0.22 })),
  },
};
// The layers of a blow may hold pulsed parts, which are functions
const mixed = (layers) => (layers.every((one) => typeof one !== 'function') ? layers : (make) => {
  playRecipe(layers.filter((one) => typeof one !== 'function'), make);
  for (const one of layers) if (typeof one === 'function') one(make);
});

// The bodies. step: metres from one step to the next, wing: seconds from one beat to the next. high: metres of the
// middle above the feet. reach: how far they are heard.
export const BODIES = {
  raja: { step: 1.8, laugh: true, high: 2, reach: 90 },
  dragons: { wing: 1.15, high: 2.5, reach: 160 },
  goddess: { wing: 1.9, high: 2, reach: 90 },
  'goblin-king': { step: 1.4, laugh: true, high: 2, reach: 90 },
  'beast-people': { step: 1.7, high: 2, reach: 80 },
  hesk: { step: 1.5, high: 1.3, reach: 60 },
  sorrel: { step: 1.3, laugh: true, high: 1.3, reach: 60 },
  'mummy-king': { step: 2, high: 2.5, reach: 90 },
  'stone-giant': { step: 11, high: 24, reach: 320 },
  'demon-rani': { high: 26, reach: 320 },
};

// A breath in and out, `rate` times a second, through a throat as wide as `freq`
const breath = (rate, freq, gain = 0.5) => pulsed(rate, 0.95, [air('bandpass', freq, undefined, { gain, attack: 0.5 }, 1.5), air('lowpass', freq * 0.6, undefined, { gain: gain * 0.6, attack: 0.5 })]);
const step = (freq, dur, more = []) => mixed([...thud(freq, dur), ...more]);
const laugh = (freq, mouth, count, apart) => Array.from({ length: count }, (_, i) =>
  throat([freq * (1.15 - i * 0.05), freq * (1 - i * 0.05)], apart * 0.7, [mouth, mouth * 0.8], { at: i * apart, gain: 0.7 - i * 0.07 }));
// Sinking and growing still: no scream, only an end
const end = (freq, mouth, dur) => [throat([freq, freq * 0.45], dur, [mouth, mouth * 0.4], { attack: 0.15, release: dur * 0.6, gain: 0.6 }),
  air('lowpass', [mouth * 3, 120], dur, { gain: 0.35, attack: 0.2, release: dur * 0.6 }), ...ring(freq * 4, dur * 0.8, { at: dur * 0.4, gain: 0.08 })];

const some = (name) => [1, 2, 3].map((i) => `${name}-${i}.ogg`);
const BODY_SOUNDS = {
  raja: { step: step(65, 0.35, ring(110, 0.3)), breath: breath(0.35, 320), roar: ['raja-roar.ogg'], hurt: some('raja-hurt'), end: ['raja-end.ogg'], laugh: some('raja-laugh') },
  dragons: { breath: ['vorrak-breath.ogg'], roar: ['vorrak-roar.ogg'], hurt: some('vorrak-hurt'), end: ['vorrak-end.ogg'], wing: some('vorrak-wing') },
  goddess: { breath: pulsed(0.3, 0.8, [...chord([392, 588], undefined, { gain: 0.14, attack: 0.8 }), air('highpass', 5000, undefined, { gain: 0.1, attack: 0.8 })]),
    roar: [...chord([392, 494, 587, 784], 2.2, { attack: 0.4, release: 1.2 }), whoosh(600, 4000, 2)], hurt: [...ring(880, 0.6), ...ring(622, 0.6, { at: 0.08 })],
    end: [...chord([523, 392, 330], 3.5, { attack: 0.5, release: 2.5 }), ...ring(1568, 2, { at: 1, gain: 0.1 })], wing: [whoosh(900, 2600, 0.7, { gain: 0.35 }), ...ring(2093, 0.6, { at: 0.2, gain: 0.07 })] },
  'goblin-king': { step: step(95, 0.22, ring(196, 0.25)), breath: breath(0.55, 650, 0.4), roar: ['gobbo-roar.ogg'], hurt: some('gobbo-hurt'), end: ['gobbo-end.ogg'], laugh: some('gobbo-laugh') },
  'beast-people': { step: step(85, 0.25), breath: ['odran-breath.ogg'], roar: some('odran-roar'), hurt: some('odran-hurt'), end: ['odran-end.ogg'] },
  hesk: { step: step(120, 0.16), breath: breath(0.7, 700, 0.35), roar: ['hesk-roar.ogg'], hurt: some('hesk-hurt'), end: ['hesk-end.ogg'] },
  sorrel: { step: step(150, 0.12), breath: breath(0.8, 900, 0.25), roar: [0, 1, 2].map((i) => throat([520 + i * 90, 760 + i * 90], 0.12, [1600, 2000], { at: i * 0.18 })), hurt: some('sorrel-hurt'), end: end(350, 1100, 1.6), laugh: laugh(440, 1800, 4, 0.13) },
  'mummy-king': { step: step(70, 0.35, [air('bandpass', 2200, 0.4, { gain: 0.3 }, 1)]), breath: ['ossaren-breath.ogg'], roar: ['ossaren-roar.ogg'], hurt: some('ossaren-hurt'), end: ['ossaren-end.ogg'] },
  'stone-giant': { step: step(36, 1.3, [air('lowpass', [600, 80], 1.4, { gain: 0.5, release: 1 }), ...clicks(8, 0.1, 380)]), breath: breath(0.13, 190, 0.8), roar: ['orrud-groan.ogg'],
    hurt: some('orrud-hurt'), end: ['orrud-end.ogg'] },
  'demon-rani': { breath: breath(0.16, 520, 0.4), roar: mixed([...chord([110, 165, 220, 262], 3, { attack: 0.6, release: 1.6 }), air('bandpass', [300, 900], 3, { gain: 0.3, attack: 1 })]),
    hurt: [...ring(233, 0.9), ...clicks(6, 0.04, 1500), tone('sine', [330, 262], 0.6, { gain: 0.2 })], end: [...chord([220, 196, 147, 110], 6, { attack: 0.5, release: 4 }), ...ring(880, 3, { at: 2, gain: 0.08 })] },
};

const HOW = {
  step: { loud: 0.55, rank: 'normal', most: 3, vary: 0.08 },
  wing: { loud: 0.45, rank: 'normal', most: 2, vary: 0.08 },
  breath: { loud: 0.3, rank: 'small', loop: true },
  roar: { loud: 0.8, rank: 'big', most: 2, once: true },
  hurt: { loud: 0.55, rank: 'big', most: 2 },
  laugh: { loud: 0.55, rank: 'big', most: 1 },
  end: { loud: 0.7, rank: 'always', most: 1, once: true },
};

const sounds = {};
const isFiles = (made) => Array.isArray(made) && typeof made[0] === 'string';
for (const [id, parts] of Object.entries(BODY_SOUNDS)) {
  const { reach } = BODIES[id];
  for (const [part, made] of Object.entries(parts)) {
    const how = isFiles(made) ? { files: made.map((file) => `bosses/${file}`) } : { recipe: Array.isArray(made) ? mixed(made) : made };
    sounds[`boss-${id}-${part}`] = { group: 'sounds', ...how, reach, near: reach / 5, ...HOW[part] };
  }
}
for (const [id, attacks] of Object.entries(WARNINGS)) {
  const { reach } = BODIES[id];
  for (const [attack, spec] of Object.entries(attacks)) {
    sounds[`boss-${id}-${attack}-warn`] = { group: 'sounds', recipe: warningOf(spec), loop: true, rank: 'always', loud: 0.75, reach, near: reach / 3 };
    sounds[`boss-${id}-${attack}-blow`] = { group: 'sounds', recipe: mixed(BLOWS[id][attack].layers), rank: 'big', loud: 0.75, reach, near: reach / 4, once: true, most: 3 };
  }
}

// Recordings that go with the code of a blow
const CRIES = {
  dragons: { breath: 'vorrak-breath-cry', lunge: 'vorrak-lunge-cry' },
  'goblin-king': { charge: 'gobbo-charge-cry' },
  'beast-people': { roar: 'odran-roar-cry' },
  hesk: { howl: 'hesk-howl-cry' },
  'stone-giant': { stomp: 'orrud-stomp-cry', clap: 'orrud-clap-cry', boulder: 'orrud-boulder-cry' },
};
for (const [id, cries] of Object.entries(CRIES)) {
  const { reach } = BODIES[id];
  for (const [attack, file] of Object.entries(cries)) {
    sounds[`boss-${id}-${attack}-cry`] = { group: 'sounds', files: [`bosses/${file}.ogg`], rank: 'big', loud: 0.5, reach, near: reach / 4, once: true, most: 2 };
  }
}

// What stays on the floor after an attack, one soft loop each
const trail = (rate, depth, layers) => ({ group: 'sounds', recipe: pulsed(rate, depth, layers), loop: true, rank: 'small', loud: 0.3, reach: 45, near: 6 });
const hum = (freq, gain = 0.3) => tone('sine', freq, undefined, { gain, attack: 0.3 });
const hiss = (type, freq, gain, q = 1) => air(type, freq, undefined, { gain, attack: 0.3 }, q);
Object.assign(sounds, {
  'hazard-walker': trail(1.6, 0.9, [hiss('bandpass', 260, 0.9, 3), hum(62, 0.35)]), // stone that grinds as it goes
  'hazard-porridge': trail(5.3, 0.8, [hiss('bandpass', 380, 0.7, 6), hum(150, 0.2)]), // it bubbles
  'hazard-runner': trail(9, 1, [hiss('bandpass', 750, 0.8, 2), hum(190, 0.15)]), // small feet
  'hazard-sink': trail(0.7, 0.5, [hiss('highpass', 2600, 0.35), hiss('lowpass', 300, 0.4)]), // sand runs
  'hazard-held': trail(2.4, 0.8, [hiss('bandpass', 1100, 0.5, 4), hum(233, 0.2)]), // cloth creaks
  'hazard-ball': trail(31, 0.85, [tone('sawtooth', 190, undefined, { gain: 0.35, filter: band(1700, 2) }), hiss('bandpass', 3600, 0.25)]), // many small wings
  'hazard-mirror': trail(0.9, 0.5, [hum(880, 0.2), hum(1318, 0.12)]),
  'hazard-image': trail(3.7, 0.7, [hum(660, 0.18), hiss('highpass', 4200, 0.2)]), // a shimmer
  'hazard-wave': trail(12, 0.6, [hiss('lowpass', 500, 0.8), hum(55, 0.3)]), // a ring that rolls
});

// Those that came out above the ceiling when measured alone are turned down: the measured peak, then where to
const down = (peaks, to) => {
  for (const [name, peak] of Object.entries(peaks)) sounds[`boss-${name}`].loud *= to / peak;
};
down({ 'goddess-roar': 1.13, 'demon-rani-roar': 0.96 }, 0.9);
down({
  'raja-star-blow': 1.35, 'sorrel-images-blow': 0.86, 'raja-lines-blow': 0.92, 'dragons-lunge-blow': 0.88, 'mummy-king-statues-blow': 0.9,
  'demon-rani-statues-blow': 0.89, 'demon-rani-meteors-blow': 0.83, 'hesk-swings-blow': 0.84, 'raja-sun-blow': 1.34, 'dragons-rings-blow': 1.33, 'goddess-statues-blow': 1.05,
  'goddess-mornings-blow': 1.03, 'goblin-king-stomp-blow': 1.1, 'beast-people-ring-blow': 1.05, 'beast-people-leap-blow': 0.99,
  'beast-people-circles-blow': 0.96, 'mummy-king-sink-blow': 1.05, 'mummy-king-bandage-blow': 1.04,
  'mummy-king-eclipse-blow': 1.55, 'stone-giant-stomp-blow': 0.98, 'stone-giant-boulder-blow': 0.99,
  'stone-giant-heart-blow': 0.96, 'stone-giant-clap-blow': 1.62, 'demon-rani-hand-blow': 1.09,
}, 0.72);

export default sounds;
