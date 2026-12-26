// Sounds: Breaking, falling, fire, Heal. See sound-list.js for how an entry looks, breaking-sounds.js for when.
// Each matter has its own body: stone is low and dull, plaster dry dust, wood knocks and splinters, tiles clack like
// clay, glass tinkles high, ice rings longer, leaves rustle, crops squelch, cloth is a soft flap, metal rings.
// Recordings where one fits (public/sounds/breaking/), else made in code.

import { noise, tone } from '../sound-makers.js';

const low = (freq, q) => ({ type: 'lowpass', freq, q });
const high = (freq, q) => ({ type: 'highpass', freq, q });
const band = (freq, q) => ({ type: 'bandpass', freq, q });

// The same numbers for the same variant, and others for the next
function dice(seed) {
  let n = seed * 7919 + 17;
  return () => (n = (n * 48271) % 2147483647) / 2147483647;
}
// count small things at chance moments within `over` seconds, more at the beginning
function scatter(make, count, over, one) {
  const random = dice(make.variant + 1);
  for (let i = 0; i < count; i++) one((i / count) ** 1.5 * over + random() * (over / count), 1 - (0.7 * i) / count, random);
}
const click = (make, at, gain, freq, dur = 0.03, q = 1) => noise(make, { at, dur, gain, attack: 0.002, release: dur * 0.8, filter: band(freq, q) });
const thud = (make, gain, from, to, dur, at = 0) => tone(make, { wave: 'sine', freq: [from, to], at, dur, gain, attack: 0.006, release: dur * 0.8 });
const ring = (make, freq, at, dur, gain, attack = 0.003) => tone(make, { wave: 'sine', freq, at, dur, gain, attack, release: dur * 0.9 });

// Noise that goes on, its loudness trembling: rate times a second, depth 0..0.5
function uneven(make, filter, gain, rate, depth) {
  const node = make.context.createGain();
  node.gain.value = 1 - depth;
  const lfo = make.context.createOscillator();
  const amount = make.context.createGain();
  lfo.type = 'triangle';
  lfo.frequency.value = rate * make.rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(node.gain);
  lfo.start(make.start);
  make.sources.push(lfo);
  node.connect(make.out);
  noise({ ...make, out: node }, { gain, attack: 0.1, filter });
  make.end = Infinity;
}

// A list is files, a function is a recipe
const of = (name) => [1, 2, 3].map((i) => `breaking/${name}-${i}.ogg`);
const made = (sound, more) => ({ group: 'sounds', reach: 60, near: 6, most: 3, [Array.isArray(sound) ? 'files' : 'recipe']: sound, ...more });
const strike = (sound, loud) => made(sound, { loud, rank: 'small' });
const breaks = (sound, loud) => made(sound, { loud, reach: 80, near: 8 });
const big = (sound, loud, more) => made(sound, { loud, reach: 140, near: 14, rank: 'big', most: 2, ...more });

export default {
  'stone-strike': strike(of('stone-strike'), 0.6),
  'stone-break': breaks(of('stone-break'), 0.9),

  'plaster-strike': strike((make) => {
    noise(make, { dur: 0.18, gain: 0.55, attack: 0.008, release: 0.13, filter: band(800, 0.7) });
    thud(make, 0.25, 140, 90, 0.1);
  }, 0.45),
  'plaster-break': breaks((make) => {
    noise(make, { dur: 0.8, gain: 0.6, attack: 0.02, release: 0.55, filter: band([1500, 500], 0.6) });
    thud(make, 0.3, 120, 60, 0.25);
    scatter(make, 14, 0.5, (at, loud, random) => click(make, at, 0.3 * loud, 900 + random() * 1500, 0.035));
  }, 0.65),

  'wood-strike': strike(of('wood-strike'), 0.5),
  'wood-break': breaks(of('wood-break'), 0.8),

  'tiles-strike': strike((make) => {
    ring(make, 1120 + make.variant * 90, 0, 0.09, 0.3);
    ring(make, 1780 + make.variant * 60, 0.004, 0.06, 0.2);
    click(make, 0, 0.45, 2400, 0.04, 2);
  }, 0.45),
  'tiles-break': breaks((make) => {
    scatter(make, 10, 0.55, (at, loud, random) => {
      const freq = 800 + random() * 1300;
      ring(make, freq, at, 0.07, 0.22 * loud);
      click(make, at, 0.45 * loud, freq * 2, 0.035, 2);
    });
    noise(make, { dur: 0.35, gain: 0.25, attack: 0.01, release: 0.25, filter: low(900) });
  }, 0.65),

  'glass-strike': strike(of('glass-strike'), 0.4),
  'glass-break': breaks(of('glass-break'), 0.55),

  'ice-strike': strike((make) => {
    ring(make, 1900 + make.variant * 210, 0, 0.3, 0.3);
    ring(make, 3150 + make.variant * 140, 0.01, 0.2, 0.15);
    click(make, 0, 0.3, 3500, 0.03);
  }, 0.45),
  'ice-break': breaks(of('ice-break'), 0.65),
  // Something freezes: a thin shimmer that grows
  'ice-ring': made((make) => {
    [1568, 2093, 2794, 3729].forEach((freq, i) => ring(make, freq + make.variant * 20, i * 0.09, 0.9, 0.13, 0.06));
    noise(make, { dur: 0.6, gain: 0.07, attack: 0.3, release: 0.25, filter: high(5000) });
    scatter(make, 7, 0.5, (at) => click(make, at, 0.2, 5200, 0.012, 3));
  }, { loud: 0.45 }),

  'leaves-strike': strike((make) => {
    noise(make, { dur: 0.2, gain: 0.4, attack: 0.03, release: 0.14, filter: band(3400, 0.7) });
  }, 0.25),
  'leaves-break': breaks(of('leaves-break'), 0.45),

  'crops-strike': strike((make) => {
    noise(make, { dur: 0.1, gain: 0.5, attack: 0.005, release: 0.08, filter: low(900) });
    thud(make, 0.35, 170, 110, 0.09);
  }, 0.4),
  'crops-break': breaks((make) => {
    noise(make, { dur: 0.3, gain: 0.45, attack: 0.01, release: 0.2, filter: low([1600, 500]) });
    thud(make, 0.3, 160, 90, 0.14);
    scatter(make, 8, 0.3, (at, loud, random) => click(make, at, 0.35 * loud, 1400 + random() * 1800, 0.025, 1.5));
  }, 0.5),

  'cloth-strike': strike(of('cloth-strike'), 0.35),
  'cloth-break': breaks((make) => {
    noise(make, { dur: 0.4, gain: 0.5, attack: 0.05, release: 0.3, filter: band([1800, 500], 0.8) });
    scatter(make, 5, 0.18, (at, loud) => click(make, at, 0.35 * loud, 1900, 0.025, 1.5)); // the tear
  }, 0.45),

  'metal-strike': strike(of('metal-strike'), 0.45),
  'metal-break': breaks(of('metal-break'), 0.55),

  // Many pieces in one moment
  'rubble-pile': big(of('rubble'), 0.75),

  // A heavy piece that slides
  scrape: made(['breaking/scrape.ogg'], { loop: true, loud: 0.45, most: 2 }),

  // It begins with the lean and lasts until it lies
  'tower-rumble': made(['breaking/tower-rumble.ogg'], { loop: true, loud: 0.8, reach: 160, near: 16, rank: 'big', most: 2 }),
  'tower-crash': big(['breaking/tower-crash.ogg'], 0.95, { once: true }),

  // Slow groans of the wood that come faster
  'tree-creak': big(['breaking/tree-creak.ogg'], 0.7, { once: true }),
  'tree-thud': big(['breaking/tree-thud.ogg'], 0.85, { once: true }),

  'fire-crackle': made(['breaking/fire.ogg'], { loop: true, loud: 0.6, reach: 45, near: 4, most: 4 }),
  'fire-hiss': made((make) => {
    noise(make, { dur: 1.3, gain: 0.45, attack: 0.04, release: 1, filter: high([5200, 2400]) });
    noise(make, { dur: 0.5, gain: 0.2, attack: 0.02, release: 0.4, filter: band(1200, 0.8) });
    scatter(make, 6, 0.6, (at, loud, random) => click(make, at, 0.25 * loud, 2000 + random() * 2000, 0.015));
  }, { loud: 0.55, reach: 50 }),

  // The pieces click back into place, higher and higher, and end in a soft chime. The spell has its own sound.
  'heal-gather': made((make) => {
    const random = dice(make.variant + 5);
    for (let i = 0; i < 13; i++) {
      const at = i * 0.085 + random() * 0.04;
      ring(make, 620 * 1.11 ** i, at, 0.09, 0.09 + i * 0.004);
      click(make, at, 0.16, 900 + i * 160, 0.025, 3);
    }
    [784, 988, 1175].forEach((freq) => ring(make, freq, 1.15, 0.9, 0.08, 0.14));
  }, { loud: 0.45, most: 2 }),
};
