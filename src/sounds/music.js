// Sounds: Music, drums, choir, heartbeat. See sound-list.js for how an entry looks.
//
// PIECES is the music. A piece is written in code (made: a name of music-synth.js, data: what it is given) or
// recorded (files, under public/sounds/music/):
//   'walk-day': { files: 'walk-day.ogg', bpm: 92, long: 79, lufs: -18.1, bytes: 1 },   // long: seconds of one turn
// lufs, bytes: how loud the file was when it was cut, and its size, so that a test sees a file that was changed.
// A recorded theme of a boss has four layers of one length: 'soft' and 'full' are the file, the first one dull;
// 'beat' and 'choir' are made in code in its bars and chords (made: 'over'). onBeat: how much stronger its
// strokes are on the beat than on the average, so the drums may go with it.
// Names that music.js looks for: 'book', 'walk-<region>', 'walk-day' (also -2, -3), 'walk-evening', 'walk-night',
// 'fight', 'boss-<region or raja>', 'won', 'lost'. once: it does not go round.
// loops: it is heard over its end, so it is unpacked whole: a streamed file has a short hole there (66 ms in Chrome).
// Which file of the collection each one is, and by whom: public/sounds/music/LICENSE.txt.

export const PIECES = {
  book: { files: 'book.ogg', loops: true, bpm: 124, lufs: -18.0, bytes: 924272 },
  'walk-day': { files: 'walk-day.ogg', bpm: 91.98, long: 79, lufs: -18.1, bytes: 819935 },
  'walk-day-2': { files: 'walk-day-2.ogg', bpm: 110, long: 83, lufs: -19.5, bytes: 918792 },
  'walk-day-3': { files: 'walk-day-3.ogg', bpm: 110, long: 83, lufs: -19.1, bytes: 949788 },
  'walk-evening': { files: 'walk-evening.ogg', bpm: 80, long: 92, lufs: -18.0, bytes: 928898 },
  'walk-night': { files: 'walk-night.ogg', bpm: 143.94, long: 76, lufs: -18.0, bytes: 913086 },
  'walk-dragons': { files: 'walk-dragons.ogg', bpm: 88.01, long: 83, lufs: -18.1, bytes: 931045 },
  'walk-goddess': { files: 'walk-goddess.ogg', loops: true, bpm: 114.11, long: 101, lufs: -18.0, bytes: 287246 },
  'walk-goblin-king': { files: 'walk-goblin-king.ogg', bpm: 147.89, long: 60, lufs: -18.1, bytes: 757223 },
  'walk-beast-people': { files: 'walk-beast-people.ogg', bpm: 100, long: 72, lufs: -18.1, bytes: 901529 },
  'walk-stone-giant': { files: 'walk-stone-giant.ogg', bpm: 111.03, long: 73, lufs: -18.0, bytes: 913694 },
  'walk-mummy-king': { files: 'walk-mummy-king.ogg', bpm: 119.87, long: 52, lufs: -18.0, bytes: 583962 },
  'walk-demon-rani': { files: 'walk-demon-rani.ogg', bpm: 140, long: 78, lufs: -18.0, bytes: 862835 },
  won: { files: 'won.ogg', once: true, bpm: 140, lufs: -18.1, bytes: 67266 },
  lost: { files: 'lost.ogg', once: true, bpm: 67, lufs: -18.1, bytes: 106244 },
  'boss-dragons': {
    files: 'boss-dragons.ogg', made: 'over', layers: ['soft', 'full', 'beat', 'choir'], bpm: 79.995, lufs: -19.1, bytes: 854384, onBeat: 9.42,
    data: {
      bpm: 79.995, seconds: 72.004490,
      chords: 'E5 F5 F5 F5 E5 F5 E5 F5 F5 F5 E5 C5 C5 Ab5 Ab5 F5 F5 C5 E5 F5 F5 F5 E5 F5',
      drums: [[0, 48, 0.55, 0.5, 0], [1, 80, 0.2, 0.2, -0.4], [1.5, 90, 0.16, 0.18, 0.4], [2, 58, 0.4, 0.35, 0], [3, 80, 0.22, 0.2, -0.3], [3.5, 90, 0.2, 0.18, 0.3]],
    },
  },
  'boss-goblin-king': {
    files: 'boss-goblin-king.ogg', made: 'over', layers: ['soft', 'full', 'beat', 'choir'], bpm: 92.49, lufs: -19.0, bytes: 727693, onBeat: 10.92,
    data: {
      bpm: 92.49, seconds: 62.277007,
      chords: 'F5 F5 F5 C5 G5 F5 A5 C5 Bb5 C5 A5 C5 A5 C5 A5 C5 A5 C5 C5 F5 A5 C5 A5 C5',
      drums: [[0, 56, 0.5, 0.35, 0], [0.5, 100, 0.18, 0.12, -0.4], [1, 80, 0.3, 0.2, 0.3], [1.5, 100, 0.14, 0.12, -0.3], [2, 56, 0.45, 0.35, 0], [3, 80, 0.3, 0.2, 0.3], [3.5, 110, 0.2, 0.12, -0.4]],
    },
  },
  'boss-beast-people': {
    files: 'boss-beast-people.ogg', made: 'over', layers: ['soft', 'full', 'beat', 'choir'], bpm: 120.0, lufs: -19.0, bytes: 398556, onBeat: 7.55,
    data: {
      bpm: 120.0, seconds: 32.000000,
      chords: 'G5 A5 D5 A5 G5 D5 G5 A5 B5 D5 D5 A5 G5 G5 D5 D5',
      drums: [[0, 44, 0.6, 0.8, 0], [2, 50, 0.4, 0.6, 0.2]],
    },
  },
  'boss-mummy-king': {
    files: 'boss-mummy-king.ogg', made: 'over', layers: ['soft', 'full', 'beat', 'choir'], bpm: 79.995, lufs: -19.1, bytes: 900528, onBeat: 12.62,
    data: {
      bpm: 79.995, seconds: 72.004490,
      chords: 'E5 Am C Am C Am C Am Em Am C Am F Am C Am Em Am C Am C5 Am F Am',
      drums: [[0, 50, 0.55, 0.55, 0], [1.5, 86, 0.2, 0.2, -0.4], [2, 64, 0.35, 0.35, 0.2], [3, 86, 0.18, 0.2, 0.4]],
    },
  },
  'boss-demon-rani': {
    files: 'boss-demon-rani.ogg', made: 'over', layers: ['soft', 'full', 'beat', 'choir'], bpm: 79.995, lufs: -19.1, bytes: 846741, onBeat: 7.06,
    data: {
      bpm: 79.995, seconds: 72.004512,
      chords: 'Gm G5 Eb G Cm G Fm G Cm G Fm C5 Cm Gm Fm Fm G5 G5 Cm G5 Fm G5 Cm G5',
      drums: [[0, 44, 0.65, 0.7, 0], [1, 80, 0.2, 0.25, -0.4], [2, 54, 0.48, 0.5, 0.1], [2.5, 92, 0.16, 0.15, 0.4], [3, 80, 0.24, 0.25, -0.3], [3.5, 92, 0.2, 0.15, 0.3]],
    },
  },
  fight: { made: 'fight', bpm: 96 },
  'boss-raja': { made: 'raja', bpm: 76, layers: ['strings', 'drums', 'choir'] },
  'boss-goddess': { made: 'aurelle', bpm: 88, layers: ['strings', 'drums', 'choir'] },
  'boss-stone-giant': { made: 'orrud', bpm: 54, layers: ['strings', 'drums', 'choir'] },
};

// What the pieces in code sound like once they are rendered: name → { rate, layers: { name: [left, right] }, cue }
export const BANK = new Map();

export const layersOf = (piece) => piece.layers ?? (piece.files?.constructor === Object ? Object.keys(piece.files) : ['all']);
export const entryName = (name, layer) => `music:${name}:${layer}`;
// Whether a layer comes from a recording; the others are made in code
export const isFile = (piece, layer) => Boolean(piece.files) && layer !== 'beat' && layer !== 'choir';

const buffers = new WeakMap(); // the rendered piece → its AudioBuffers
function bufferOf(context, made, layer) {
  if (!buffers.has(made)) buffers.set(made, {});
  const own = buffers.get(made);
  if (!own[layer]) {
    const channels = made.layers[layer];
    own[layer] = context.createBuffer(2, channels[0].length, made.rate);
    channels.forEach((data, i) => own[layer].getChannelData(i).set(data));
    made.layers[layer] = null; // they are in the buffer now
  }
  return own[layer];
}

// Fills one layer of one piece into its buffer, so that no single picture has to do them all. True when all are.
export function prepare(context, made) {
  const next = Object.keys(made.layers).find((layer) => !buffers.get(made)?.[layer]);
  if (next === undefined) return true;
  bufferOf(context, made, next);
  return false;
}

// The recipe of one layer of a piece in code. All layers keep the time of `cue`, also one that begins later.
function fromBank(name, layer, once) {
  return (make) => {
    const made = BANK.get(name);
    if (!once) make.end = Infinity;
    if (!made) return;
    const source = make.context.createBufferSource();
    source.buffer = bufferOf(make.context, made, layer);
    source.loop = !once;
    source.connect(make.out);
    const late = Math.max(0, make.start - (made.cue ?? make.start));
    source.start(make.start, once ? 0 : late % source.buffer.duration);
    make.sources.push(source);
    if (once) make.end = make.start + source.buffer.duration;
  };
}

const SOFTENED = { lowpass: 900, loud: 0.75 }; // the first form of a recorded theme

export function entriesOf(pieces) {
  const entries = {};
  for (const [name, piece] of Object.entries(pieces)) {
    const once = Boolean(piece.once);
    for (const layer of layersOf(piece)) {
      const entry = { group: 'music', rank: 'always', ...(once ? { once } : { loop: true }) };
      if (!isFile(piece, layer)) entry.recipe = fromBank(name, layer, once);
      else {
        entry.files = [`music/${piece.files[layer] ?? piece.files}`];
        // A long file is streamed; layers must be decoded, or they would not keep time, and so must a loop
        if (layersOf(piece).length === 1 && !piece.loops) entry.stream = true;
        if (layer === 'soft') Object.assign(entry, SOFTENED);
      }
      entries[entryName(name, layer)] = entry;
    }
  }
  return entries;
}

// Two soft beats and a rest, round and round
function heart(make) {
  const { context } = make;
  make.end = Infinity;
  const rate = 8000;
  const buffer = context.createBuffer(1, Math.round(rate * 0.95), rate);
  const data = buffer.getChannelData(0);
  for (const [at, low, gain] of [[0.02, 58, 0.9], [0.27, 50, 0.6]]) {
    for (let i = 0; i < rate * 0.3; i++) {
      const t = i / rate;
      data[Math.round(at * rate) + i] += Math.sin(Math.PI * 2 * low * t) * Math.min(1, t / 0.02) * Math.exp(-t / 0.07) * gain * Math.min(1, (0.3 - t) / 0.03);
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(make.out);
  source.start(make.start);
  make.sources.push(source);
}

export default {
  ...entriesOf(PIECES),
  heartbeat: { group: 'sounds', loop: true, rank: 'always', loud: 0.8, vary: 0, recipe: heart },
};
