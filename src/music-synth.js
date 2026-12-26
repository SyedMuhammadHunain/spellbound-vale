// The pieces of music that are written in code, rendered once into plain samples, so that they cost nothing while
// they play. No Web Audio here: music-worker.js calls render() off the main thread, and tests call it too.
//
//   render('raja', { bpm }) → { rate, layers: { strings: [left, right], ... } }
//
// A piece that goes round is written into a ring: what rings on past its end comes in at its beginning, and so does
// the echo of the hall. So there is no seam. All melodies are our own.

export const RATE = 32000;
const TAU = Math.PI * 2;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'Bb3' → 58
function midi(name) {
  const [, note, sign, octave] = /^([A-G])(#|b)?(\d)$/.exec(name);
  return NOTES[note] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) + 12 * (Number(octave) + 1);
}
// 'D3:2 A3:1.5 -:0.5' → [{ note, at, long }] in beats, from `at`
function line(text, at = 0) {
  return text.split(' ').map((part) => {
    const [name, long] = part.split(':');
    const made = { note: name === '-' ? null : midi(name), at, long: Number(long) };
    at += made.long;
    return made;
  }).filter((one) => one.note !== null);
}

// The same numbers every time, so that a piece is always the same
function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function track(length, isRing) {
  return { length, isRing, left: new Float32Array(length), right: new Float32Array(length) };
}
// Many notes and strokes come again and again: each kind is made once and then only added
let made = new Map();
// Adds one note to a track. kind: what it sounds like; start() gives the sample at t seconds.
function put(to, at, seconds, pan, gain, kind, start) {
  let note = made.get(kind);
  if (!note) {
    const of = start();
    made.set(kind, note = new Float32Array(Math.round(seconds * RATE)));
    for (let i = 0; i < note.length; i++) note[i] = of(i / RATE, i);
  }
  const from = Math.round(at * RATE);
  const left = Math.cos((pan + 1) * Math.PI / 4) * gain;
  const right = Math.sin((pan + 1) * Math.PI / 4) * gain;
  for (let i = 0; i < note.length; i++) {
    let place = from + i;
    if (to.isRing) place %= to.length;
    else if (place >= to.length) break;
    to.left[place] += note[i] * left;
    to.right[place] += note[i] * right;
  }
}

// A sawtooth without the hard edge (polyBLEP)
function saw(freq, phase) {
  let at = phase;
  return (bend = 1) => {
    const step = (freq * bend) / RATE;
    at += step;
    if (at >= 1) at -= 1;
    let value = 2 * at - 1;
    if (at < step) value -= (at / step) * 2 - (at / step) ** 2 - 1;
    else if (at > 1 - step) value -= ((at - 1) / step) ** 2 + ((at - 1) / step) * 2 + 1;
    return value;
  };
}

function filter(type, freq, q) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  const tune = (f) => {
    const w = TAU * Math.min(f, RATE * 0.45) / RATE;
    const alpha = Math.sin(w) / (2 * q);
    const cos = Math.cos(w);
    const a0 = 1 + alpha;
    if (type === 'low') [b0, b1, b2] = [(1 - cos) / 2 / a0, (1 - cos) / a0, (1 - cos) / 2 / a0];
    else [b0, b1, b2] = [alpha / a0, 0, -alpha / a0]; // band
    [a1, a2] = [(-2 * cos) / a0, (1 - alpha) / a0];
  };
  tune(freq);
  const run = (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2 + 1e-18; // the 1e-18 keeps it from slowing down
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
  run.tune = tune;
  return run;
}

// Rises softly, holds, falls softly
const bow = (t, long, attack, release) => {
  if (t < attack) return 0.5 - 0.5 * Math.cos((Math.PI * t) / attack);
  if (t < long) return 1;
  return Math.max(0, 1 - (t - long) / release) ** 2;
};

// ---- The instruments. long: seconds the note is held ----
// Low strings: three saws a little apart, the bow opens the sound slowly. (The hall gives the two sides.)
function strings(to, dice_, at, long, note, { gain = 0.1, attack = 0.35, release = 0.6, bright = 1400, pan = 0 } = {}) {
  put(to, at, long + release, pan, gain, `strings ${note} ${long} ${attack} ${release} ${bright}`, () => {
    const [a, b, c] = [-9, 0, 8].map((cents) => saw(hz(note) * 2 ** (cents / 1200), dice_()));
    const soft = filter('low', 500, 0.7);
    const late = dice_() * TAU;
    let shake = 1;
    return (t, i) => {
      const level = bow(t, long, attack, release);
      if (i % 64 === 0) {
        soft.tune(260 + bright * level * (0.8 + 0.2 * Math.sin((TAU * t) / (long + release))));
        shake = 1 + 0.004 * Math.min(1, t / 0.8) * Math.sin(TAU * 5.1 * t + late);
      }
      return soft(a(shake) + b(shake) + c(shake)) * level;
    };
  });
}

// Dark brass: the filter follows the breath, so it swells; a little rough
function brass(to, dice_, at, long, note, { gain = 0.1, attack = 0.14, release = 0.35, bright = 1300, pan = 0 } = {}) {
  put(to, at, long + release, pan, gain, `brass ${note} ${long} ${attack} ${release} ${bright}`, () => {
    const [a, b] = [-5, 4].map((cents) => saw(hz(note) * 2 ** (cents / 1200), dice_()));
    const soft = filter('low', 300, 1.1);
    return (t, i) => {
      const level = bow(t, long, attack, release);
      if (i % 64 === 0) soft.tune(180 + bright * level * level * (0.75 + 0.25 * Math.min(1, t / Math.max(0.1, long))));
      return Math.tanh(soft((a() + b()) * 0.8) * 1.3) * level;
    };
  });
}

// A choir "ah": three voices through the three formants of an open mouth
function choir(to, dice_, at, long, note, { gain = 0.1, attack = 0.5, release = 0.9, pan = 0 } = {}) {
  put(to, at, long + release, pan, gain, `choir ${note} ${long} ${attack} ${release}`, () => {
    const voices = [-13, 2, 12].map((cents) => ({ wave: saw(hz(note) * 2 ** (cents / 1200), dice_()), late: dice_() * TAU, rate: 4.6 + dice_(), shake: 1 }));
    const [a, b, c] = voices;
    const first = filter('band', 720, 7);
    const second = filter('band', 1120, 9);
    const third = filter('band', 2600, 10);
    const body = filter('low', 500, 0.7);
    return (t, i) => {
      if (i % 64 === 0) for (const v of voices) v.shake = 1 + 0.009 * Math.min(1, t / 0.6) * Math.sin(TAU * v.rate * t + v.late);
      const sung = a.wave(a.shake) + b.wave(b.shake) + c.wave(c.shake) + 0.1 * (dice_() - 0.5);
      return (0.18 * body(sung) + 2.4 * first(sung) + 1.3 * second(sung) + 0.4 * third(sung)) * bow(t, long, attack, release);
    };
  });
}

// A big drum: the body is a falling tone with a second one over it, the skin a short soft noise
function drum(to, dice_, at, { low = 52, gain = 0.5, ring = 0.5, pan = 0 } = {}) {
  put(to, at, ring * 4, pan, gain, `drum ${low} ${ring}`, () => {
    const skin = filter('band', low * 5, 0.8);
    const dull = filter('low', 1400, 0.7);
    let body = 0;
    let over = 0;
    return (t) => {
      const fall = 1 + 1.1 * Math.exp(-t / 0.035);
      body += (TAU * low * fall) / RATE;
      over += (TAU * low * 1.59 * fall) / RATE;
      const start = t < 0.006 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.006) : 1; // no click
      const end = Math.min(1, (ring * 4 - t) / 0.1);
      const tone = Math.sin(body) * Math.exp(-t / ring) + 0.4 * Math.sin(over) * Math.exp(-t / (ring * 0.4));
      return (tone + 2.2 * dull(skin(dice_() * 2 - 1)) * Math.exp(-t / 0.08)) * start * end;
    };
  });
}

// For the walking piece: a breathy flute and a plucked string
function flute(to, dice_, at, long, note, { gain = 0.1, pan = 0 } = {}) {
  put(to, at, long + 0.5, pan, gain, `flute ${note} ${long}`, () => {
    const air = filter('band', hz(note) * 2, 3);
    let phase = 0;
    return (t) => {
      phase += (TAU * hz(note) * (1 + 0.005 * Math.min(1, t) * Math.sin(TAU * 4.8 * t))) / RATE;
      return (Math.sin(phase) + 0.16 * Math.sin(phase * 2) + 0.5 * air(dice_() * 2 - 1)) * bow(t, long, 0.12, 0.5);
    };
  });
}
function pluck(to, at, note, { gain = 0.1, pan = 0 } = {}) {
  put(to, at, 2.2, pan, gain, `pluck ${note}`, () => {
    let phase = 0;
    return (t) => {
      phase += (TAU * hz(note)) / RATE;
      return (Math.sin(phase) * Math.exp(-t / 0.6) + 0.35 * Math.sin(phase * 2) * Math.exp(-t / 0.25) + 0.12 * Math.sin(phase * 3) * Math.exp(-t / 0.12))
        * Math.min(1, t / 0.008) * Math.min(1, (2.2 - t) / 0.2);
    };
  });
}

// ---- The hall: four combs and two all-passes for each side ----
function echo(to, { wet = 0.25, long = 0.8 } = {}) {
  for (const [data, spread] of [[to.left, 0], [to.right, 23]]) {
    const own = (d) => new Float32Array(Math.round(((d + spread) * RATE) / 44100));
    const combs = [1116, 1188, 1277, 1356].map(own);
    const passes = [556, 441].map(own);
    const tail = new Float32Array(data.length);
    const at = new Int32Array(6);
    const kept = new Float64Array(4);
    // A ring goes once round first, so that the echo of its end is there at its beginning
    for (let round = to.isRing ? 0 : 1; round < 2; round++) {
      for (let i = 0; i < data.length; i++) {
        let sum = 0;
        for (let c = 0; c < 4; c++) {
          const comb = combs[c];
          const out = comb[at[c]];
          kept[c] = out * 0.6 + kept[c] * 0.4 + 1e-18; // never so small that the processor slows down
          comb[at[c]] = data[i] + kept[c] * long;
          if (++at[c] === comb.length) at[c] = 0;
          sum += out;
        }
        for (let p = 0; p < 2; p++) {
          const pass = passes[p];
          const out = pass[at[4 + p]];
          pass[at[4 + p]] = sum + out * 0.5;
          if (++at[4 + p] === pass.length) at[4 + p] = 0;
          sum = out - sum * 0.5;
        }
        tail[i] = sum / 4;
      }
    }
    for (let i = 0; i < data.length; i++) data[i] += tail[i] * wet;
  }
}

// ---- The pieces ----

// The theme of the Demon Raja, D minor with a flat second, 20 bars: 4 of waiting, 8 of his melody, 6 that climb,
// 2 of rest before it comes round again.
const RAJA_CHORDS = [ // for each bar: the bass, and what the choir holds
  ['D2', 'D4 F4 A4'], ['D2', 'D4 F4 A4'], ['Bb1', 'D4 F4 Bb4'], ['A1', 'C#4 E4 A4'],
  ['D2', 'D4 F4 A4'], ['D2', 'D4 F4 A4'], ['Bb1', 'D4 F4 Bb4'], ['G1', 'D4 G4 Bb4'],
  ['D2', 'D4 F4 A4'], ['Eb2', 'Eb4 G4 Bb4'], ['A1', 'C#4 E4 A4'], ['A1', 'C#4 E4 A4'],
  ['G1', 'D4 G4 Bb4'], ['Bb1', 'F4 Bb4 D5'], ['F2', 'F4 A4 C5'], ['C2', 'E4 G4 C5'], ['Eb2', 'Eb4 G4 Bb4'], ['A1', 'E4 A4 C#5'],
  ['D2', 'D4 F4 A4'], ['A1', 'C#4 E4 A4'],
];
const RAJA_MELODY = [
  ...line('D3:2 A3:1.5 Bb3:0.5 A3:3 F3:1 Bb3:1.5 C4:0.5 D4:2 Bb3:1 A3:1 G3:2 A3:1.5 D4:0.5 F4:2 Eb4:3 D4:0.5 Bb3:0.5 C#4:2 E4:1 D4:1 C#4:3 A3:1', 16),
  ...line('D4:1.5 G4:0.5 Bb4:2 A4:2 F4:1 D4:1 C5:3 A4:1 G4:1.5 E4:0.5 C4:2 Eb4:1 G4:1 Bb4:1.5 A4:0.5 A4:1 C#5:3 D4:4', 48),
];

function raja({ bpm = 76 }) {
  const beat = 60 / bpm;
  const length = Math.round(RAJA_CHORDS.length * 4 * beat * RATE);
  const random = dice(1977);
  const [low, drums, high] = [track(length, true), track(length, true), track(length, true)];
  RAJA_CHORDS.forEach(([bass, held], bar) => {
    const at = bar * 4 * beat;
    const root = midi(bass);
    const isClimb = bar >= 12 && bar < 18;
    const isRest = bar >= 18;
    // Strings: the bass and its fifth with a slow bow, and under the melody a slow tread on the bass
    strings(low, random, at, 4 * beat * 0.97, root + 12, { gain: 0.085, attack: 0.9, release: 1, bright: 700 });
    strings(low, random, at, 4 * beat * 0.97, root + 19, { gain: 0.05, attack: 1.1, release: 1, bright: 800, pan: 0.25 });
    if (bar >= 4 && !isRest) {
      for (const step of isClimb ? [0, 1, 1.5, 2, 3, 3.5] : [0, 1.5, 2, 3.5]) {
        strings(low, random, at + step * beat, beat * 0.3, root + 12, { gain: 0.06, attack: 0.07, release: 0.2, bright: 900, pan: -0.25 });
      }
    }
    // Drums: one stroke a bar while it waits, then a heavy walk, then more; a roll leads back
    if (bar < 4) {
      drum(drums, random, at, { low: 46, gain: 0.5, ring: 0.7 });
      if (bar === 3) drum(drums, random, at + 3 * beat, { low: 70, gain: 0.3, ring: 0.3, pan: 0.3 });
    } else if (!isRest) {
      drum(drums, random, at, { low: 46, gain: 0.62, ring: 0.6 });
      drum(drums, random, at + 1.5 * beat, { low: 70, gain: 0.24, ring: 0.3, pan: -0.35 });
      drum(drums, random, at + 2 * beat, { low: 56, gain: 0.45, ring: 0.45, pan: 0.15 });
      if (bar % 2) drum(drums, random, at + 3.5 * beat, { low: 78, gain: 0.25, ring: 0.25, pan: 0.4 });
      if (isClimb) for (const step of [1, 2.75, 3, 3.5]) drum(drums, random, at + step * beat, { low: step === 3 ? 62 : 84, gain: 0.26, ring: 0.25, pan: step % 1 ? -0.4 : 0.4 });
    } else if (bar === 18) {
      drum(drums, random, at, { low: 44, gain: 0.55, ring: 0.9 });
    } else {
      for (let i = 0; i < 12; i++) drum(drums, random, at + (1 + i / 4) * beat, { low: 68, gain: 0.07 + 0.022 * i, ring: 0.2, pan: i % 2 ? 0.3 : -0.3 });
    }
    // Choir and brass
    const notes = held.split(' ').map(midi);
    if (!isRest) {
      for (const [i, note] of notes.entries()) choir(high, random, at, 4 * beat * 0.95, note - (isClimb ? 0 : 12), { gain: isClimb ? 0.05 : 0.04, pan: (i - 1) * 0.5 });
      for (const [i, note] of [root + 12, root + 19, notes[1] - 12].entries()) {
        brass(high, random, at, beat * (isClimb ? 1.7 : 2.6), note, { gain: 0.05, attack: 0.25, bright: isClimb ? 1100 : 750, pan: (i - 1) * 0.35 });
        if (isClimb) brass(high, random, at + 2 * beat, beat * 1.7, note, { gain: 0.045, bright: 1200, pan: (i - 1) * 0.35 });
      }
    } else {
      choir(high, random, at, 4 * beat * 0.8, notes[0] - 12, { gain: 0.03, attack: 1.2 });
    }
  });
  for (const { note, at, long } of RAJA_MELODY) {
    strings(low, random, at * beat, long * beat * 0.95, note, { gain: 0.12, attack: Math.min(0.28, long * beat * 0.4), release: 0.35, bright: 1900 });
    brass(high, random, at * beat, long * beat * 0.92, note, { gain: 0.075, bright: 1500, pan: -0.1 });
  }
  echo(low, { wet: 0.22 });
  echo(drums, { wet: 0.2, long: 0.75 });
  echo(high, { wet: 0.35, long: 0.84 });
  return { layers: { strings: low, drums, choir: high }, loud: 0.17 };
}

// A soft walking piece in G: plucked chords and a flute, 12 bars
function walk({ bpm = 72 }) {
  const beat = 60 / bpm;
  const chords = ['G2 D3 B3 D4', 'E2 B2 G3 B3', 'C3 G3 E4 G4', 'D3 A3 F#4 A4', 'G2 D3 B3 D4', 'B2 F#3 D4 F#4', 'C3 G3 E4 G4', 'D3 A3 F#4 A4', 'E2 B2 G3 B3', 'C3 G3 E4 G4', 'A2 E3 C4 E4', 'D3 A3 F#4 A4'];
  const length = Math.round(chords.length * 4 * beat * RATE);
  const random = dice(41);
  const all = track(length, true);
  chords.forEach((chord, bar) => {
    const notes = chord.split(' ').map(midi);
    [0, 1, 2, 3, 2, 1].forEach((n, i) => pluck(all, (bar * 4 + [0, 0.5, 1, 1.5, 2.5, 3][i]) * beat, notes[n], { gain: 0.09, pan: (n - 1.5) * 0.25 }));
    strings(all, random, bar * 4 * beat, 4 * beat * 0.95, notes[1], { gain: 0.022, attack: 1.4, release: 1.4, bright: 500 });
  });
  for (const { note, at, long } of line('B4:1.5 D5:0.5 G5:2 -:1 E5:1 D5:2 -:4 A4:1.5 B4:0.5 D5:2 -:1 D5:1 B4:2 -:4 G5:1.5 F#5:0.5 D5:2 -:1 E5:1 B4:2 -:8 G4:1 B4:1 E5:2 D5:1.5 B4:0.5 G4:2 C5:1.5 B4:0.5 A4:2 A4:3', 0)) {
    flute(all, random, at * beat, long * beat * 0.9, note, { gain: 0.085, pan: 0.15 });
  }
  echo(all, { wet: 0.3 });
  return { layers: { all }, loud: 0.07 };
}

// Small fights: only light drums, 4 bars
function fight({ bpm = 96 }) {
  const beat = 60 / bpm;
  const length = Math.round(16 * beat * RATE);
  const random = dice(7);
  const all = track(length, true);
  for (let bar = 0; bar < 4; bar++) {
    const at = bar * 4 * beat;
    drum(all, random, at, { low: 62, gain: 0.45, ring: 0.3 });
    drum(all, random, at + 2 * beat, { low: 68, gain: 0.34, ring: 0.28 });
    for (const [step, gain] of [[0.75, 0.13], [1.5, 0.2], [2.75, 0.13], [3, 0.2], [3.5, 0.16]]) drum(all, random, at + step * beat, { low: 96, gain, ring: 0.14, pan: step < 2 ? -0.35 : 0.35 });
  }
  echo(all, { wet: 0.18, long: 0.7 });
  return { layers: { all }, loud: 0.08 };
}

// The endings: one that opens into the major, and one that sinks
function won({ bpm = 72 }) {
  const beat = 60 / bpm;
  const random = dice(11);
  const all = track(Math.round(9 * RATE), false);
  drum(all, random, 0, { low: 46, gain: 0.55, ring: 0.8 });
  drum(all, random, 2 * beat, { low: 58, gain: 0.35, ring: 0.6 });
  for (const [notes, at, long] of [['G2 D3 B3 D4 G4', 0, 2 * beat], ['D2 A2 F#3 A3 D4 F#4 A4', 2 * beat, 4.2]]) {
    for (const note of notes.split(' ').map(midi)) {
      strings(all, random, at, long, note, { gain: 0.045, attack: 0.5, release: 2, bright: 1500 });
      if (note >= 55) choir(all, random, at, long, note, { gain: 0.03, attack: 0.6, release: 2 });
      else brass(all, random, at, long, note, { gain: 0.05, attack: 0.3, release: 1.6, bright: 1100 });
    }
  }
  for (const { note, at, long } of line('B4:1 C#5:1 D5:4', 0)) brass(all, random, at * beat, long * beat, note, { gain: 0.07, release: 1.4 });
  echo(all, { wet: 0.35, long: 0.84 });
  return { layers: { all }, loud: 0.13 };
}
function lost({ bpm = 56 }) {
  const beat = 60 / bpm;
  const random = dice(13);
  const all = track(Math.round(9 * RATE), false);
  drum(all, random, 0, { low: 42, gain: 0.4, ring: 0.9 });
  for (const { note, at, long } of line('D4:1 C4:1 Bb3:1 A3:3', 0)) strings(all, random, at * beat, long * beat, note, { gain: 0.09, attack: 0.3, release: 1.6, bright: 900 });
  for (const note of ['D2', 'A2', 'F3']) strings(all, random, 0, 5.5, midi(note), { gain: 0.05, attack: 1.2, release: 2, bright: 500 });
  echo(all, { wet: 0.35, long: 0.84 });
  return { layers: { all }, loud: 0.09 };
}

const MADE = { raja, walk, fight, won, lost };
const CEILING = 0.9;

export function render(name, data = {}) {
  made = new Map();
  const { layers, loud } = MADE[name](data);
  made.clear();
  // All layers by the same: as loud as wanted on the whole, and never past the ceiling when they sound together
  const all = Object.values(layers);
  let peak = 0;
  let sum = 0;
  for (const side of ['left', 'right']) {
    for (let i = 0; i < all[0].length; i++) {
      let value = 0;
      for (const layer of all) value += layer[side][i];
      peak = Math.max(peak, Math.abs(value));
      sum += value * value;
    }
  }
  const times = Math.min(CEILING / peak, loud / Math.sqrt(sum / (2 * all[0].length)));
  for (const layer of all) for (const data_ of [layer.left, layer.right]) for (let i = 0; i < data_.length; i++) data_[i] *= times;
  return { rate: RATE, layers: Object.fromEntries(Object.entries(layers).map(([key, { left, right }]) => [key, [left, right]])) };
}
