// The pieces of music that are written in code, rendered once into plain samples, so that they cost nothing while
// they play. No Web Audio here: music-worker.js calls render() off the main thread, and tests call it too.
//
//   render('raja', { bpm }) → { rate, layers: { strings: [left, right], ... } }
//
// Every piece is made as loud as the others: LOUD in LUFS, measured as broadcasters do (loudnessOf).
//
// A piece that goes round is written into a ring: what rings on past its end comes in at its beginning, and so does
// the echo of the hall. So there is no seam. All melodies are our own.

export const RATE = 32000;
export const LOUD = -18;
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

// A breathy flute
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
// A struck piece of glass: a clear tone with two high ones that die away first
function bell(to, at, note, { gain = 0.1, pan = 0 } = {}) {
  put(to, at, 2.4, pan, gain, `bell ${note}`, () => {
    let phase = 0;
    return (t) => {
      phase += (TAU * hz(note)) / RATE;
      return (Math.sin(phase) * Math.exp(-t / 0.8) + 0.3 * Math.sin(phase * 2.76) * Math.exp(-t / 0.22) + 0.14 * Math.sin(phase * 5.4) * Math.exp(-t / 0.08))
        * Math.min(1, t / 0.006) * Math.min(1, (2.4 - t) / 0.3);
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
  return { layers: { strings: low, drums, choir: high } };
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
  return { layers: { all }, loud: LOUD - 2 }; // only light drums
}

// ---- Themes of bosses that have no good recording. Each has its own melody; strings, drums and choir as the Raja.
// score: bars: [kind, bass, held chord], kind: 'wait', 'walk', 'climb' or 'rest'; drums: kind → [beat, low, gain,
// ring, pan] of one bar; tread: kind → beats of the short strings; melody: [beat where it begins, notes]
function theme(score, bpm) {
  const beat = 60 / bpm;
  const length = Math.round(score.bars.length * 4 * beat * RATE);
  const random = dice(score.seed);
  const [low, drums, high] = [track(length, true), track(length, true), track(length, true)];
  score.bars.forEach(([kind, bass, held], bar) => {
    const at = bar * 4 * beat;
    const root = midi(bass);
    const notes = held.split(' ').map(midi);
    strings(low, random, at, 4 * beat * 0.97, root + 12, { gain: 0.08, attack: 0.9, release: 1, bright: 700 });
    strings(low, random, at, 4 * beat * 0.97, root + 19, { gain: 0.045, attack: 1.1, release: 1, bright: 800, pan: 0.25 });
    for (const step of score.tread[kind] ?? []) {
      strings(low, random, at + step * beat, beat * 0.3, root + 12, { gain: 0.055, attack: 0.07, release: 0.2, bright: 900, pan: -0.25 });
    }
    for (const [step, deep, gain, ring, pan] of score.drums[kind] ?? []) drum(drums, random, at + step * beat, { low: deep, gain, ring, pan });
    score.extra?.({ kind, bar, at, beat, notes, root, low, drums, high, random });
    for (const [i, note] of notes.entries()) {
      choir(high, random, at, 4 * beat * 0.93, note - (kind === 'climb' ? 0 : 12), { gain: { climb: 0.048, walk: 0.038 }[kind] ?? 0.028, pan: (i - 1) * 0.5 });
    }
    if (kind === 'climb' || kind === 'walk') {
      for (const [i, note] of [root + 12, root + 19, notes[1] - 12].entries()) {
        brass(high, random, at, beat * (kind === 'climb' ? 3.4 : 2), note, { gain: kind === 'climb' ? 0.048 : 0.03, attack: 0.3, bright: kind === 'climb' ? 1100 : 750, pan: (i - 1) * 0.35 });
      }
    }
  });
  for (const [from, text] of score.melody) {
    for (const { note, at, long } of line(text, from)) score.lead({ at: at * beat, long: long * beat, note, low, high, random });
  }
  echo(low, { wet: score.wet ?? 0.25 });
  echo(drums, { wet: 0.2, long: 0.75 });
  echo(high, { wet: 0.38, long: 0.85 });
  return { layers: { strings: low, drums, choir: high } };
}

const bars = (kind, text) => text.split(' | ').map((one) => {
  const [bass, ...held] = one.split(' ');
  return [kind, bass, held.join(' ')];
});

// Aurelle: radiant and dangerous. E with a raised fourth; glass over the strings, and two chords that do not belong.
function aurelle({ bpm = 88 }) {
  return theme({
    seed: 2012,
    bars: [
      ...bars('wait', 'E2 E4 G#4 B4 | E2 E4 A#4 B4 | E2 F#4 A#4 C#5 | E2 E4 G#4 B4'),
      ...bars('walk', 'E2 E4 G#4 B4 | F#2 F#4 A#4 C#5 | C#2 E4 G#4 C#5 | B1 D#4 F#4 B4 | E2 E4 G#4 B4 | F#2 F#4 A#4 C#5 | A1 E4 A4 C#5 | B1 D#4 F#4 B4'),
      ...bars('climb', 'C#2 E4 G#4 C#5 | A1 E4 A4 C#5 | F#2 F#4 A4 C#5 | D2 F#4 A4 D5 | C2 E4 G4 C5 | B1 D#4 F#4 B4'),
      ...bars('rest', 'B1 E4 F#4 B4 | B1 D#4 F#4 B4'),
    ],
    drums: {
      wait: [[0, 50, 0.28, 0.7, 0]],
      walk: [[0, 48, 0.5, 0.55, 0], [1.5, 92, 0.14, 0.2, -0.4], [2, 62, 0.3, 0.35, 0.2], [3.5, 92, 0.16, 0.2, 0.4]],
      climb: [[0, 46, 0.6, 0.6, 0], [1, 82, 0.2, 0.25, -0.4], [1.5, 92, 0.18, 0.2, 0.4], [2, 56, 0.42, 0.4, 0], [2.75, 92, 0.18, 0.2, -0.4], [3, 72, 0.26, 0.25, 0.3], [3.5, 84, 0.22, 0.25, -0.3]],
      rest: [[0, 44, 0.45, 0.9, 0]],
    },
    tread: { walk: [0, 1, 2, 3], climb: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
    // Glass goes up and down the chord, all the time
    extra({ kind, at, beat, notes, low }) {
      if (kind === 'rest') return;
      const round = [0, 1, 2, 1, 0, 1, 2, 1];
      round.forEach((n, i) => bell(low, at + (i / 2) * beat, notes[n] + 12, { gain: i % 4 ? 0.022 : 0.034, pan: (n - 1) * 0.6 }));
    },
    melody: [
      [16, 'B4:3 A#4:0.5 B4:0.5 C#5:3 A#4:1 G#4:2 E5:2 D#5:4 B4:1.5 E5:1.5 G#5:1 F#5:3 A#4:1 C#5:2 E5:1 A5:1 F#5:4'],
      [48, 'G#5:2 E5:1 C#5:1 A5:3 E5:1 F#5:1.5 G#5:0.5 A5:2 A5:1.5 F#5:0.5 D5:2 G5:2 E5:2 F#5:3 D#5:1 E5:1.5 F#5:0.5 B4:6'],
    ],
    lead({ at, long, note, low, high, random }) {
      strings(low, random, at, long * 0.95, note - 12, { gain: 0.085, attack: Math.min(0.25, long * 0.4), release: 0.4, bright: 2000 });
      flute(low, random, at, long * 0.9, note, { gain: 0.05, pan: 0.15 });
      choir(high, random, at, long * 0.92, note - 12, { gain: 0.045, attack: 0.25, release: 0.6 });
    },
  }, bpm);
}

// Orrud: a hill that wakes. Very slow, very low, C with a flat second; stone knocks under long horns.
function orrud({ bpm = 54 }) {
  return theme({
    seed: 305,
    bars: [
      ...bars('wait', 'C2 C4 Eb4 G4 | C2 C4 Eb4 G4'),
      ...bars('walk', 'C2 C4 Eb4 G4 | Ab1 C4 Eb4 Ab4 | Db2 Db4 F4 Ab4 | C2 C4 Eb4 G4 | F2 C4 F4 Ab4 | Db2 Db4 F4 Ab4'),
      ...bars('climb', 'Ab1 C4 Eb4 Ab4 | Bb1 D4 F4 Bb4 | C2 Eb4 G4 C5 | Db2 F4 Ab4 Db5'),
      ...bars('rest', 'G1 D4 G4 B4'),
    ],
    drums: {
      wait: [[0, 40, 0.45, 1.1, 0]],
      walk: [[0, 40, 0.7, 1, 0], [1.75, 120, 0.1, 0.08, -0.3], [2, 48, 0.42, 0.7, 0.15], [3.5, 100, 0.12, 0.1, 0.35]],
      climb: [[0, 38, 0.75, 1.1, 0], [1, 56, 0.3, 0.5, -0.3], [2, 42, 0.6, 0.9, 0.15], [3, 56, 0.3, 0.5, 0.3], [3.5, 66, 0.26, 0.4, -0.3]],
      rest: [[0, 40, 0.6, 1.2, 0], [2, 50, 0.2, 0.4, 0], [2.5, 50, 0.26, 0.4, 0], [3, 50, 0.32, 0.4, 0], [3.5, 50, 0.4, 0.4, 0]],
    },
    tread: { walk: [0, 2], climb: [0, 1, 2, 3] },
    melody: [
      [8, 'C3:3 G3:1 Ab3:4 F3:2 Db3:2 Eb3:3 C3:1 F3:2 Ab3:2 Db4:3 C4:1'],
      [32, 'Eb4:3 C4:1 D4:2 F4:2 G4:4 F4:3 Db4:1 D4:4'],
    ],
    lead({ at, long, note, low, high, random }) {
      brass(low, random, at, long * 0.96, note, { gain: 0.13, attack: 0.4, release: 0.7, bright: 1000 });
      strings(low, random, at, long * 0.96, note - 12, { gain: 0.07, attack: 0.5, release: 0.8, bright: 800 });
      brass(high, random, at, long * 0.96, note + 12, { gain: 0.06, attack: 0.45, release: 0.7, bright: 1100 });
    },
  }, bpm);
}

// Drums, choir and horns over a recorded theme, exactly as long as it and in its chords.
// data: bpm, seconds (of the recording), chords (one for each bar, such as 'F Am C5'), drums: [beat, low, gain, ring, pan]
function over({ bpm, seconds, chords: text, drums: pattern }) {
  const chords = text.split(' ');
  const beat = 60 / bpm;
  const length = Math.round(seconds * RATE);
  const bar = seconds / chords.length; // the recording is cut to whole bars
  const random = dice(3 + chords.length);
  const [drums, high] = [track(length, true), track(length, true)];
  chords.forEach((chord, n) => {
    const at = n * bar;
    const [, name, kind] = /^([A-G][#b]?)(m|5)?$/.exec(chord); // 5: only the root and the fifth, where the file does not say more
    const root = midi(`${name}3`);
    for (const [step, low, gain, ring, pan] of pattern) drum(drums, random, at + step * beat, { low, gain, ring, pan });
    const third = { m: 15, 5: 24 }[kind] ?? 16;
    const held = [root + 12, root + third, root + 19].map((note) => (note > 70 ? note - 12 : note));
    for (const [i, note] of held.entries()) choir(high, random, at, bar * 0.92, note, { gain: 0.04, attack: Math.min(0.5, bar * 0.2), pan: (i - 1) * 0.5 });
    for (const note of [root - 12, root - 5]) brass(high, random, at, bar * 0.8, note, { gain: 0.035, attack: 0.25, bright: 800 });
  });
  echo(drums, { wet: 0.18, long: 0.72 });
  echo(high, { wet: 0.35, long: 0.84 });
  return { layers: { beat: drums, choir: high }, loud: LOUD - 4 }; // the recording stays in front
}

// ---- How loud (ITU-R BS.1770): the ear's weighting, then the mean of blocks of 0.4 s without the silent ones
function weigh(data, rate) {
  const stage = (b0, b1, b2, a1, a2) => {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => {
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2 + 1e-18;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      return y;
    };
  };
  let K = Math.tan((Math.PI * 1681.974450955533) / rate);
  let Q = 0.7071752369554196;
  const high = 10 ** (3.999843853973347 / 20);
  const mid = high ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf = stage((high + (mid * K) / Q + K * K) / a0, (2 * (K * K - high)) / a0, (high - (mid * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  K = Math.tan((Math.PI * 38.13547087602444) / rate);
  Q = 0.5003270373238773;
  a0 = 1 + K / Q + K * K;
  const rumble = stage(1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  const out = new Float64Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = rumble(shelf(data[i])) ** 2;
  return out;
}
export function loudnessOf(channels, rate) {
  const squares = channels.map((data) => weigh(data, rate));
  const long = Math.min(Math.round(0.4 * rate), squares[0].length);
  const blocks = [];
  for (let from = 0; from + long <= squares[0].length; from += Math.round(long / 4)) {
    let sum = 0;
    for (const data of squares) for (let i = from; i < from + long; i++) sum += data[i];
    blocks.push(sum / long);
  }
  const level = (power) => -0.691 + 10 * Math.log10(power);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const heard = blocks.filter((power) => level(power) > -70);
  const gate = level(mean(heard)) - 10;
  return level(mean(heard.filter((power) => level(power) > gate)));
}

const MADE = { raja, fight, aurelle, orrud, over };
const CEILING = 0.9;

export function render(name, data = {}) {
  made = new Map();
  const { layers, loud = LOUD } = MADE[name](data);
  made.clear();
  // All layers by the same: as loud as wanted on the whole, and never past the ceiling when they sound together
  const all = Object.values(layers);
  const whole = ['left', 'right'].map((side) => {
    const sum = new Float32Array(all[0].length);
    for (const layer of all) for (let i = 0; i < sum.length; i++) sum[i] += layer[side][i];
    return sum;
  });
  let peak = 0;
  for (const side of whole) for (const value of side) peak = Math.max(peak, Math.abs(value));
  const times = Math.min(CEILING / peak, 10 ** ((loud - loudnessOf(whole, RATE)) / 20));
  for (const layer of all) for (const data_ of [layer.left, layer.right]) for (let i = 0; i < data_.length; i++) data_[i] *= times;
  return { rate: RATE, layers: Object.fromEntries(Object.entries(layers).map(([key, { left, right }]) => [key, [left, right]])) };
}
