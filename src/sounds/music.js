// Sounds: Music, drums, choir, heartbeat. See sound-list.js for how an entry looks.
//
// PIECES is the music. A piece is written in code (made: a name of music-synth.js) or recorded:
//   'walk-day': { files: 'walk-day.ogg', bpm: 80, long: 150 },                          // long: seconds of one turn
//   'boss-goddess': { files: { strings: 'a.ogg', drums: 'b.ogg', choir: 'c.ogg' }, bpm: 76 },  // layers of equal length
// Names that music.js looks for: 'book', 'walk-<region>', 'walk-morning|day|evening|night', 'walk', 'fight',
// 'boss-<region or raja>', 'won', 'lost'. plays: turns before a walking piece rests. once: it does not go round.

export const PIECES = {
  walk: { made: 'walk', bpm: 72, long: 40, plays: 2 },
  fight: { made: 'fight', bpm: 96 },
  'boss-raja': { made: 'raja', bpm: 76, layers: ['strings', 'drums', 'choir'] },
  won: { made: 'won', bpm: 72, once: true },
  lost: { made: 'lost', bpm: 56, once: true },
};

// What the pieces in code sound like once they are rendered: name → { rate, layers: { name: [left, right] }, cue }
export const BANK = new Map();

export const layersOf = (piece) => piece.layers ?? (piece.files?.constructor === Object ? Object.keys(piece.files) : ['all']);
export const entryName = (name, layer) => `music:${name}:${layer}`;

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

export function entriesOf(pieces) {
  const entries = {};
  for (const [name, piece] of Object.entries(pieces)) {
    const once = Boolean(piece.once);
    for (const layer of layersOf(piece)) {
      const entry = { group: 'music', rank: 'always', ...(once ? { once } : { loop: true }) };
      if (piece.made) entry.recipe = fromBank(name, layer, once);
      else {
        entry.files = [piece.files[layer] ?? piece.files];
        // A long file is streamed; layers must be decoded, or they would not keep time
        if (layersOf(piece).length === 1) entry.stream = true;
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
