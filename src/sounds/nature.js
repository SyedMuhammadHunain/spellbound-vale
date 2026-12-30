// Sounds: Weather, times of day, water, plants and wind, animals far off, the air of each region. See sound-list.js for
// how an entry looks; when each one is heard is in nature.js.
// Recordings where one fits. The rest is made here: a "bed" is a loop of many seconds, written sample by sample once.

import { noise, tone } from '../sound-makers.js';

const RATE = 22050;
const LONG = 11; // seconds of a bed; the last one is blended into the first
const TAU = Math.PI * 2;

// Luck that is the same every time, so that a bed can be listened to and measured
function luckFrom(seed) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

// Noise through a band (or below / above f), swelling slowly. swell: 0..1, how deep the breathing is.
function wind(data, luck, { f, q = 1, gain, type = 'band', swell = 0, slow = 3 }) {
  const g = Math.tan(Math.PI * f / RATE);
  const k = 1 / q;
  const a = 1 / (1 + g * (g + k));
  let s1 = 0, s2 = 0, from = luck(), to = luck(), age = 0;
  const step = Math.floor(slow * RATE);
  for (let i = -RATE; i < data.length; i++) {
    const x = luck() * 2 - 1;
    const v1 = a * (s1 + g * (x - s2));
    const v2 = s2 + g * v1;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    if (++age >= step) { age = 0; from = to; to = luck(); }
    if (i < 0) continue;
    const share = age / step;
    const breath = 1 - swell + swell * (from + (to - from) * share * share * (3 - 2 * share));
    data[i] += gain * breath * (type === 'band' ? v1 * k : type === 'low' ? v2 : x - k * v1 - v2);
  }
}

// A held note. It makes whole turns in the length of the bed, so that the loop has no seam. beat: swells per bed.
function hum(data, f, gain, beat = 0) {
  const length = data.length - RATE;
  const turns = Math.round(f * length / RATE);
  for (let i = 0; i < data.length; i++) {
    const share = i / length;
    data[i] += gain * (beat ? 0.6 + 0.4 * Math.sin(TAU * beat * share) : 1) * Math.sin(TAU * turns * share);
  }
}

// Many short drops, each at a moment of its own. rise: how much the pitch goes up, as a drop in water does.
function drops(data, luck, { each, from, to, decay, gain, rise = 0, hiss = 0 }) {
  const length = data.length - RATE;
  for (let n = 0; n < (each * length) / RATE; n++) {
    const start = Math.floor(luck() * length);
    const f = from * (to / from) ** luck();
    const loud = gain * (0.25 + 0.75 * luck() ** 2);
    const long = Math.floor(decay * 5 * RATE);
    for (let i = 0; i < long; i++) {
      const t = i / RATE;
      const value = loud * Math.exp(-t / decay) * Math.min(1, i / 12) * ((1 - hiss) * Math.sin(TAU * f * (1 + rise * t / decay) * t) + hiss * (luck() * 2 - 1));
      const at = start + i;
      data[at] += value;
      if (at < RATE) data[length + at] += value; // the blended second keeps it
    }
  }
}

// Making a bed takes up to 80 ms, so nature-worker.js makes all of them away from the game. One that is wanted before
// that is made on the spot.
const writers = new Map(); // seed -> what writes the bed
const ready = new Map(); // seed -> its samples, until they are in the sound
const beds = new WeakMap(); // context -> { seed: buffer }

function samplesOf(seed) {
  const length = LONG * RATE;
  const data = new Float32Array(length + RATE);
  writers.get(seed)(data, luckFrom(seed));
  if (seed > 20) for (let i = 0; i < data.length; i++) data[i] *= 2.2; // the airs: heard under the soft wind, not over it
  for (let i = 0; i < RATE; i++) { // blend the second after the end into the beginning
    const share = i / RATE;
    data[i] = data[i] * Math.sqrt(share) + data[length + i] * Math.sqrt(1 - share);
  }
  return data.slice(0, length);
}
export const makeBeds = (tell) => writers.forEach((_, seed) => tell(seed, samplesOf(seed)));
export const keepBed = (seed, samples) => ready.set(seed, samples);

function bed(seed, write) {
  writers.set(seed, write);
  return (make) => {
    const { context } = make;
    if (!beds.has(context)) beds.set(context, new Map());
    let buffer = beds.get(context).get(seed);
    if (!buffer) {
      const samples = ready.get(seed) ?? samplesOf(seed);
      ready.delete(seed);
      buffer = context.createBuffer(1, samples.length, RATE);
      buffer.getChannelData(0).set?.(samples);
      beds.get(context).set(seed, buffer);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = make.rate;
    source.connect(make.out);
    source.start(make.start, (seed % 7) * 1.3);
    make.sources.push(source);
    make.end = Infinity;
  };
}

const loop = (file, more) => ({ group: 'sounds', loop: true, files: [`nature/${file}.ogg`], ...more });
const made = (seed, write, more) => ({ group: 'sounds', loop: true, recipe: bed(seed, write), ...more });
const call = (recipe, more) => ({ group: 'sounds', recipe, rank: 'small', reach: 70, near: 8, ...more });
const thunder = (files, more) => ({ group: 'sounds', files: files.map((f) => `nature/${f}.ogg`), rank: 'big', near: 10, vary: 0.05, ...more });

export default {
  'wind-soft': loop('wind-soft', { loud: 0.45 }),
  'wind-strong': loop('wind-strong', { loud: 0.9 }),
  leaves: loop('leaves', { loud: 0.6 }),
  'rain-light': loop('rain-light', { loud: 0.7 }),
  'rain-heavy': loop('rain-heavy', { loud: 0.9 }),
  birds: loop('birds', { loud: 1 }), // the recording is quiet: single clear calls
  crickets: loop('crickets', { loud: 0.45 }),
  frogs: loop('frogs', { loud: 0.7, reach: 60, near: 8 }),
  river: loop('river', { loud: 1, reach: 45, near: 5 }),
  lake: loop('lake', { loud: 0.7, reach: 40, near: 4 }),
  fountain: loop('fountain', { loud: 0.8, reach: 30, near: 4 }),
  'fall-big': loop('fall-big', { loud: 1, reach: 220, near: 15 }),
  'fall-small': loop('fall-small', { loud: 0.8, reach: 55, near: 5 }),
  underwater: loop('underwater', { loud: 0.7 }),
  drips: loop('drips', { loud: 1 }),

  'rain-roof': made(12, (d, r) => {
    wind(d, r, { f: 350, q: 0.7, gain: 0.1, type: 'low', swell: 0.3 });
    drops(d, r, { each: 110, from: 160, to: 700, decay: 0.012, gain: 0.25, hiss: 0.35 });
  }, { loud: 0.8 }),
  'rain-water': made(13, (d, r) => drops(d, r, { each: 45, from: 600, to: 1700, decay: 0.018, gain: 0.16, rise: 0.35 }),
    { loud: 0.7, reach: 30, near: 4 }),
  'rain-leaves': made(14, (d, r) => drops(d, r, { each: 60, from: 700, to: 2600, decay: 0.008, gain: 0.3, hiss: 0.75 }), { loud: 0.6 }),
  'snow-hush': made(15, (d, r) => {
    wind(d, r, { f: 500, q: 0.5, gain: 0.12, type: 'low', swell: 0.6, slow: 3 });
    wind(d, r, { f: 5000, q: 2, gain: 0.006, swell: 0.9, slow: 2 });
  }, { loud: 0.7 }),

  // The air of each region
  'air-dark': made(21, (d, r) => { // a low moan among the old trees
    wind(d, r, { f: 190, q: 6, gain: 0.3, swell: 0.8, slow: 2.6 });
    wind(d, r, { f: 410, q: 14, gain: 0.12, swell: 1, slow: 2 });
    hum(d, 55, 0.03, 2);
  }, { loud: 1 }),
  'air-dragons': made(22, (d, r) => { // high wind that whistles over bare hills
    wind(d, r, { f: 900, q: 9, gain: 0.2, swell: 0.9, slow: 2.2 });
    wind(d, r, { f: 1350, q: 16, gain: 0.1, swell: 1, slow: 1.7 });
  }, { loud: 0.9 }),
  'air-temple': made(23, (d, r) => { // thin air among the clouds, and a shimmer
    wind(d, r, { f: 2600, q: 1.5, gain: 0.04, swell: 0.6 });
    [[523.25, 0.022, 2], [783.99, 0.016, 3], [1174.66, 0.008, 5]].forEach(([f, gain, beat]) => hum(d, f, gain, beat));
  }, { loud: 1 }),
  'air-market': made(24, (d, r) => { // pots that bubble and a murmur of many, without words
    wind(d, r, { f: 320, q: 3, gain: 0.14, swell: 0.9, slow: 0.35 });
    wind(d, r, { f: 620, q: 4, gain: 0.08, swell: 1, slow: 0.28 });
    drops(d, r, { each: 9, from: 180, to: 480, decay: 0.025, gain: 0.14, rise: 0.5 });
  }, { loud: 1 }),
  'air-jungle': made(25, (d, r) => { // insects in the warm green
    wind(d, r, { f: 4300, q: 22, gain: 0.07, swell: 0.7, slow: 1.3 });
    wind(d, r, { f: 6100, q: 30, gain: 0.04, swell: 1, slow: 0.9 });
    drops(d, r, { each: 14, from: 2800, to: 3400, decay: 0.012, gain: 0.05 });
  }, { loud: 1 }),
  'air-hills': made(26, (d, r) => { // the stone itself, very deep
    wind(d, r, { f: 90, q: 2, gain: 0.55, swell: 0.7 });
    wind(d, r, { f: 700, q: 2, gain: 0.04, swell: 0.8 });
  }, { loud: 1 }),
  'air-desert': made(27, (d, r) => { // dry wind that carries sand
    wind(d, r, { f: 1800, q: 1.2, gain: 0.09, swell: 0.85, slow: 2.4 });
    wind(d, r, { f: 4800, q: 0.8, gain: 0.025, type: 'high', swell: 1, slow: 1.6 });
  }, { loud: 1 }),
  'air-pyramid': made(28, (d, r) => { // the stillness of a great stone room
    wind(d, r, { f: 130, q: 3, gain: 0.14, swell: 0.6 });
    hum(d, 73.4, 0.035, 2);
    hum(d, 110, 0.015, 3);
  }, { loud: 1 }),
  'air-rani': made(29, (d, r) => { // high above all, cold and wide
    [[98, 0.05, 1], [146.8, 0.03, 2], [196.5, 0.016, 3], [622.25, 0.005, 5]].forEach(([f, gain, beat]) => hum(d, f, gain, beat));
    wind(d, r, { f: 750, q: 5, gain: 0.12, swell: 0.9, slow: 2.8 });
  }, { loud: 1 }),

  // Calls, now and then
  owl: { group: 'sounds', files: ['nature/owl-1.ogg', 'nature/owl-2.ogg', 'nature/owl-3.ogg'], rank: 'small', loud: 0.6, reach: 70, near: 10, vary: 0.05 },
  chirp: call((make) => {
    const [base, notes] = [2400 + (make.variant % 3) * 500, 3 + (make.variant % 3)];
    for (let i = 0; i < notes; i++) {
      const f = base * (i % 2 ? 1.18 : 1);
      tone(make, { freq: i % 2 ? [f * 1.2, f] : [f, f * 1.3], at: i * 0.11, dur: 0.08, gain: 0.22, attack: 0.02, release: 0.04 });
    }
  }, { variants: 6, loud: 0.5 }),
  'call-eagle': call((make) => {
    for (const at of [0, 0.75]) {
      tone(make, { wave: 'triangle', freq: [2100 - at * 300, 1100], at, dur: 0.6, gain: 0.2, attack: 0.08, release: 0.3, wobble: { rate: 28, depth: 0.03 } });
      noise(make, { at, dur: 0.6, gain: 0.05, attack: 0.1, release: 0.3, filter: { type: 'bandpass', freq: [2400, 1200], q: 4 } });
    }
  }, { loud: 0.4 }),
  'call-chime': call((make) => {
    const scale = [880, 987.8, 1174.7, 1318.5, 1568];
    for (let i = 0; i < 3; i++) {
      const freq = scale[(make.variant + i * 2) % scale.length];
      tone(make, { freq, at: i * 0.35, dur: 2.2, gain: 0.14, attack: 0.02, release: 2 });
      tone(make, { freq: freq * 2.76, at: i * 0.35, dur: 0.9, gain: 0.03, attack: 0.01, release: 0.8 });
    }
  }, { loud: 0.45 }),
  'call-clink': call((make) => {
    const f = 1300 + (make.variant % 3) * 340;
    for (const at of [0, 0.17 + 0.04 * (make.variant % 2)]) {
      tone(make, { wave: 'triangle', freq: f, at, dur: 0.35, gain: 0.14, attack: 0.004, release: 0.32 });
      tone(make, { freq: f * 2.41, at, dur: 0.2, gain: 0.05, attack: 0.004, release: 0.18 });
      noise(make, { at, dur: 0.06, gain: 0.08, release: 0.05, filter: { type: 'bandpass', freq: 700, q: 2 } });
    }
  }, { loud: 0.45 }),
  'call-whoop': call((make) => {
    const f = 520 + (make.variant % 3) * 90;
    for (let i = 0; i < 3; i++) tone(make, { freq: [f, f * 1.9], at: i * 0.42, dur: 0.3, gain: 0.2 - i * 0.04, attack: 0.08, release: 0.1, wobble: { rate: 14, depth: 0.04 } });
  }, { loud: 0.45 }),
  'call-pebbles': call((make) => {
    let at = 0;
    for (let i = 0; i < 7; i++) {
      at += 0.05 + ((i * 7 + make.variant * 3) % 5) * 0.035;
      noise(make, { at, dur: 0.07, gain: 0.8 * (1 - i / 9), attack: 0.003, release: 0.06, filter: { type: 'bandpass', freq: 600 + ((i * 5 + make.variant) % 7) * 230, q: 5 } });
    }
  }, { loud: 0.6 }),
  'call-creak': call((make) => {
    const f = 150 + (make.variant % 3) * 40;
    tone(make, { wave: 'sawtooth', freq: [f, f * 0.72], dur: 1.1, gain: 0.5, attack: 0.3, release: 0.5, wobble: { rate: 23, depth: 0.09 }, filter: { type: 'bandpass', freq: [650, 420], q: 6 } });
  }, { loud: 0.6 }),
  'call-toll': call((make) => {
    const f = 196 * (1 - 0.06 * (make.variant % 3));
    [[1, 0.2, 4], [2.01, 0.08, 3], [2.98, 0.04, 2], [4.2, 0.02, 1.2]].forEach(([times, gain, dur]) => tone(make, { freq: f * times, dur, gain, attack: 0.03, release: dur * 0.9 }));
  }, { loud: 0.45, reach: 90 }),

  'thunder-near': thunder(['thunder-near'], { once: true, loud: 1, reach: 40 }),
  'thunder-far': thunder(['thunder-far-1', 'thunder-far-2', 'thunder-far-3'], { loud: 0.9, reach: 40 }),
};
