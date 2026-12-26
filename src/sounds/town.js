// Sounds: doors, mill, bell, market and the animals. See sound-list.js for how an entry looks, town-sounds.js for when.
// Doors, bell, mill, stone door, gate, market, parrots and deer are CC0 recordings; all else is made in code.

import { noise, tone } from '../sound-makers.js';

const files = (name, count) => Array.from({ length: count }, (_, i) => `town/${name}-${i + 1}.ogg`);
const band = (freq, q = 1) => ({ type: 'bandpass', freq, q });
const low = (freq, q = 0.7) => ({ type: 'lowpass', freq, q });

// Wood or iron that rubs: a rough, low voice through a narrow band, in a few small jerks
const creak = (freq, dur, gain, at = 0) => [0, 0.34, 0.62].map((share, i) => ({
  wave: 'sawtooth', freq: [freq * (1 + i * 0.12), freq * (1.18 + i * 0.1)], at: at + share * dur, dur: dur * 0.42, gain: 3 * gain * (1 - i * 0.2),
  attack: dur * 0.12, release: dur * 0.2, filter: band(freq * 6, 5), wobble: { rate: 23 + i * 7, depth: 0.09 },
}));
// A knock on wood
const knock = (freq, at, gain) => [
  { wave: 'sine', freq: [freq, freq * 0.75], at, dur: 0.14, gain, attack: 0.006, release: 0.12 },
  { wave: 'noise', at, dur: 0.05, gain: gain * 0.7, attack: 0.004, release: 0.04, filter: band(freq * 4, 2) },
];
// A short push of air: wings, cloth
const air = (at, dur, gain, from, to) => ({ wave: 'noise', at, dur, gain, attack: dur * 0.4, release: dur * 0.55, filter: band([from, to], 0.9) });

const sound = (loud, reach, more, ...layers) => ({ group: 'sounds', rank: 'small', loud, reach, recipe: layers.flat(), ...more });
const recorded = (loud, reach, name, count, more) => ({ group: 'sounds', loud, reach, files: files(name, count), ...more });

// A loop of noise that comes and goes, as cloth does in the wind: two slow waves that never meet the same way twice
function flutter(make, { freq, q, rates, gain }) {
  const node = make.context.createGain();
  node.gain.value = gain;
  node.connect(make.out);
  for (const [rate, depth] of rates) {
    const wave = make.context.createOscillator();
    const amount = make.context.createGain();
    wave.frequency.value = rate * make.rate;
    amount.gain.value = gain * depth;
    wave.connect(amount).connect(node.gain);
    wave.start(make.start);
    make.sources.push(wave);
  }
  noise({ ...make, out: node }, { gain: 1, attack: 0.05, filter: band(freq, q) });
  make.end = Infinity;
}

export default {
  // ---- The town ----
  'town-door-open': recorded(0.55, 20, 'door-open', 3, { rank: 'small' }),
  'town-door-shut': recorded(0.6, 22, 'door-shut', 3, { rank: 'small' }),
  'town-shutter': sound(0.25, 22, { most: 3 }, creak(150, 0.4, 0.45)),
  'town-shutter-shut': sound(0.3, 22, { most: 3 }, knock(230, 0, 0.45), knock(190, 0.09, 0.25)),
  'town-lamp': sound(0.25, 18, { most: 3 },
    { wave: 'noise', dur: 0.5, gain: 0.6, attack: 0.12, release: 0.35, filter: low([300, 1400]) },
    { wave: 'sine', freq: 2093, at: 0.08, dur: 0.5, gain: 0.24, release: 0.45 }),
  'town-creak': sound(0.3, 20, { most: 3 }, creak(210, 0.45, 0.5)),
  'town-flags': { group: 'sounds', rank: 'small', loud: 0.35, reach: 28, loop: true,
    recipe: (make) => flutter(make, { freq: 650, q: 0.8, rates: [[5.3, 0.55], [8.9, 0.4]], gain: 0.4 }) },
  'town-boat': sound(0.3, 25, {}, creak(80, 0.9, 0.4), air(0.3, 0.5, 0.25, 500, 250)),
  'town-well': sound(0.4, 22, {}, creak(170, 0.6, 0.45), knock(300, 0.55, 0.2)),
  'town-well-bucket': sound(0.4, 22, {},
    { wave: 'sine', freq: [240, 520], dur: 0.14, gain: 0.4, attack: 0.008, release: 0.1 },
    { wave: 'noise', at: 0.04, dur: 0.45, gain: 0.3, attack: 0.02, release: 0.4, filter: band([1800, 700]) }),
  'town-forge': { group: 'sounds', rank: 'small', loud: 0.4, reach: 18, loop: true,
    recipe: (make) => {
      flutter(make, { freq: 420, q: 0.6, rates: [[3.1, 0.3], [7.7, 0.25]], gain: 0.35 });
      flutter(make, { freq: 2600, q: 3, rates: [[11.3, 0.9], [17.9, 0.9]], gain: 0.08 }); // the crackle
    } },
  // The clock tower. Its bell also serves the small one of the temple, a good deal higher.
  'town-bell': recorded(0.85, 220, 'bell', 3, { rank: 'big', near: 18, vary: 0.004, most: 4 }),
  'town-mill': recorded(0.4, 55, 'mill', 3, { vary: 0.04, most: 2 }),
  'town-wheel': sound(0.4, 30, { most: 2 }, creak(52, 1.1, 0.55), knock(95, 0.75, 0.3)),
  'town-wheel-stuck': sound(0.45, 30, { most: 2 }, creak(66, 0.5, 0.6), creak(61, 0.7, 0.5, 0.45), knock(80, 1.05, 0.35)),
  // Many voices far off, blurred so that no word is understood
  'town-market': { group: 'sounds', rank: 'small', loud: 0.55, reach: 45, near: 10, loop: true, files: ['town/market.ogg'] },
  'town-goblin-drum': sound(0.4, 45, { most: 4 },
    { wave: 'sine', freq: [125, 72], dur: 0.22, gain: 0.7, attack: 0.006, release: 0.18 },
    { wave: 'noise', dur: 0.05, gain: 0.3, attack: 0.003, release: 0.04, filter: low(900) }),
  'town-goblin-hammer': sound(0.3, 30, { most: 3 },
    { wave: 'sine', freq: 830, dur: 0.18, gain: 0.25, attack: 0.004, release: 0.16 },
    knock(260, 0, 0.45)),
  // ---- The castle and the pyramid ----
  'town-gate-open': { group: 'sounds', rank: 'big', loud: 0.7, reach: 90, once: true, files: ['town/gate.ogg'] },
  'town-gate-shut': sound(0.7, 90, { rank: 'big' },
    knock(62, 0, 0.8), knock(140, 0.02, 0.4),
    { wave: 'noise', dur: 0.9, gain: 0.35, attack: 0.01, release: 0.8, filter: low([1200, 150]) },
    creak(58, 0.6, 0.3, 0.1)),
  'town-thorns': sound(0.45, 60, {},
    air(0, 1.4, 0.35, 900, 300), [0.1, 0.32, 0.55, 0.7, 0.96].flatMap((at, i) => knock(420 - i * 45, at, 0.12))),
  'town-stone-door': recorded(0.75, 40, 'stone-door', 3, { rank: 'big', vary: 0.03 }),
  // ---- Things that lie in the world and shimmer ----
  'town-shimmer': { group: 'sounds', rank: 'small', loud: 0.22, reach: 16, near: 3, loop: true,
    recipe: (make) => {
      for (const [freq, rate] of [[1760, 0.7], [2217, 1.1], [2637, 1.7]]) tone(make, { freq, gain: 0.07, attack: 0.4, wobble: { rate, depth: 0.004 } });
      flutter(make, { freq: 7000, q: 4, rates: [[1.3, 0.9], [2.9, 0.8]], gain: 0.03 });
    } },
  'town-lantern-fly': sound(0.45, 45, {},
    air(0, 1.2, 0.2, 500, 2600),
    [784, 988, 1319].map((freq, i) => ({ wave: 'sine', freq, at: i * 0.16, dur: 0.9, gain: 0.2, attack: 0.02, release: 0.85 }))),

  // ---- Small things of the world ----
  // Water that jumps up: a slap and the drops that fall back; larger things are deeper and louder
  'town-splash': sound(0.55, 45, { most: 4, vary: 0.12 },
    { wave: 'noise', dur: 0.45, gain: 0.7, attack: 0.012, release: 0.38, filter: low([2600, 600]) },
    { wave: 'sine', freq: [210, 90], dur: 0.18, gain: 0.3, attack: 0.008, release: 0.14 },
    [0.16, 0.27, 0.35, 0.46].map((at, i) => ({ wave: 'sine', freq: [620 + i * 170, 1100 + i * 170], at, dur: 0.07, gain: 0.12, attack: 0.008, release: 0.05 }))),
  'town-grass-cut': sound(0.35, 30, { most: 3, vary: 0.1 }, air(0, 0.22, 0.7, 5200, 2400), air(0.08, 0.3, 0.35, 2600, 1500)),
  // The purple flames: a low, strange breath of fire
  'town-flame': { group: 'sounds', rank: 'small', loud: 0.35, reach: 24, near: 4, loop: true,
    recipe: (make) => {
      flutter(make, { freq: 380, q: 1.2, rates: [[4.1, 0.4], [6.7, 0.35]], gain: 0.3 });
      for (const [freq, rate] of [[196, 0.6], [294, 0.9]]) tone(make, { freq, gain: 0.05, attack: 0.5, wobble: { rate, depth: 0.01 } });
    } },
  'town-flame-flare': sound(0.45, 45, { rank: 'normal' }, { wave: 'noise', dur: 0.8, gain: 0.8, attack: 0.15, release: 0.6, filter: band([250, 1100], 1) },
    { wave: 'sine', freq: [196, 294], dur: 0.7, gain: 0.15, attack: 0.1, release: 0.55 }),
  'town-flame-out': sound(0.55, 60, { rank: 'big' }, { wave: 'noise', dur: 1.4, gain: 0.5, attack: 0.03, release: 1.3, filter: band([4200, 700], 0.8) },
    [392, 294, 196].map((freq, i) => ({ wave: 'sine', freq, at: 0.1 + i * 0.22, dur: 0.9, gain: 0.18, attack: 0.03, release: 0.8 }))),
  // The signs of the old ring shine
  'town-ring-stone': { group: 'sounds', rank: 'small', loud: 0.3, reach: 20, near: 5, loop: true,
    recipe: (make) => {
      for (const [freq, rate] of [[110, 0.4], [165, 0.55], [330, 0.8]]) tone(make, { freq, gain: 0.1, attack: 0.8, wobble: { rate, depth: 0.004 } });
    } },
  // ---- The pyramid ----
  'town-mirror': sound(0.45, 30, {}, knock(520, 0, 0.3), { wave: 'sine', freq: 1568, at: 0.06, dur: 0.4, gain: 0.18, attack: 0.008, release: 0.35 }),
  // The sign of a trap, 1.2 s before it can do anything
  'town-trap-warn': sound(0.5, 30, { rank: 'big' }, air(0, 1.2, 0.45, 600, 2400), knock(160, 0.1, 0.25), knock(175, 0.6, 0.3)),
  'town-trap-sand': sound(0.5, 30, {}, { wave: 'noise', dur: 1.1, gain: 0.7, attack: 0.15, release: 0.6, filter: band([2800, 1600], 0.7) }),
  'town-trap-weight': sound(0.55, 35, {}, { wave: 'noise', dur: 1.3, gain: 1.2, attack: 0.6, release: 0.65, filter: low([150, 600]) }, creak(70, 0.7, 0.3)),

  // ---- Animals ----
  // The golden scarab of the gift, when it knows of a lost page
  'animal-scarab': sound(0.4, 20, { rank: 'normal' }, [2093, 2637, 3136].map((freq, i) => ({ wave: 'sine', freq, at: i * 0.09, dur: 0.5, gain: 0.16, attack: 0.01, release: 0.45 }))),
  'animal-parrot': recorded(0.45, 45, 'parrot', 5, { vary: 0.1, most: 3 }),
  'animal-parrot-flap': sound(0.4, 30, { most: 4, vary: 0.15 }, [0, 1, 2, 3, 4].map((i) => air(i * 0.085, 0.07, 0.5 - i * 0.06, 700, 1800))),
  'animal-deer': recorded(0.45, 45, 'deer', 3, { vary: 0.04, most: 1 }),
  'animal-deer-flees': sound(0.35, 40, {}, air(0, 0.35, 0.45, 2200, 900), knock(150, 0.05, 0.3), knock(130, 0.2, 0.25), knock(120, 0.33, 0.15)),
  'animal-camel': sound(0.4, 30, {},
    { wave: 'sawtooth', freq: [105, 72], dur: 0.9, gain: 0.45, attack: 0.15, release: 0.45, filter: band([520, 300], 2.5), wobble: { rate: 9, depth: 0.05 } },
    { wave: 'noise', dur: 0.7, gain: 0.12, attack: 0.2, release: 0.4, filter: band(700, 1) }),
  // The dark birds that live on the sleeping hill
  'animal-stone-birds': sound(0.35, 70, { most: 3, vary: 0.12 }, [0, 0.19].map((at) => (
    { wave: 'sawtooth', freq: [980, 690], at, dur: 0.16, gain: 0.8, attack: 0.02, release: 0.08, filter: band(1700, 3), wobble: { rate: 55, depth: 0.1 } }))),
  'animal-stone-birds-up': sound(0.55, 80, {}, Array.from({ length: 11 }, (_, i) => air(i * 0.07 + (i % 3) * 0.02, 0.09, 0.4, 500, 1500))),
  // The good dragons over the land
  'animal-dragon-wing': sound(0.5, 110, { most: 3 }, { wave: 'noise', dur: 0.75, gain: 1.7, attack: 0.28, release: 0.45, filter: low([180, 520]) }),
  'animal-dragon-yawn': sound(0.5, 70, {},
    { wave: 'sawtooth', freq: [88, 148], dur: 1.2, gain: 0.3, attack: 0.5, release: 0.3, filter: band([320, 750], 2) },
    { wave: 'sawtooth', freq: [148, 64], at: 1.1, dur: 1.2, gain: 0.3, attack: 0.1, release: 0.8, filter: band([750, 260], 2) },
    air(0, 2.2, 0.2, 400, 900)),
  'animal-dragon-breath': sound(0.35, 40, { most: 2 }, { wave: 'noise', dur: 1.9, gain: 1.2, attack: 0.9, release: 0.9, filter: band([260, 420], 1.6) }),
  'animal-dragon-purr': sound(0.5, 40, {},
    Array.from({ length: 26 }, (_, i) => ({ wave: 'sine', freq: [68, 60], at: i * 0.085, dur: 0.08, gain: 0.5 * Math.sin(((i + 1) / 27) * Math.PI), attack: 0.02, release: 0.04 }))),
};
