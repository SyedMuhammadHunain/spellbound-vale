// Sounds made in code, from small building blocks: tone, noise, filter, envelope and sweep.
//
// Most recipes are only data, a list of layers that sound together:
//   { wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise',
//     freq: 440 or [from, to],   // Hz; two numbers sweep from one to the other (not for noise)
//     at: 0, dur: 0.3,           // seconds; no dur: it goes on until stopped (loops)
//     gain: 0.5, attack: 0.005, release: 0.1,
//     filter: { type: 'lowpass' | 'highpass' | 'bandpass', freq: 900 or [from, to], q: 1 },
//     wobble: { rate: 6, depth: 0.02 } }   // the pitch trembles; depth is a share of freq
// What data cannot say can be a function instead: recipe: (make) => { tone(make, {...}); noise(make, {...}); }
// make.variant is 0, 1, 2 ...: every variant is a little higher or lower, a function may do more with it.

const SILENT = 0.0001;

// Rises to gain in attack seconds, holds, and falls to nothing at the end. Returns the end, or Infinity.
export function envelope(param, start, { gain = 0.5, attack = 0.005, dur, release = 0.1 }) {
  param.setValueAtTime(SILENT, start);
  param.linearRampToValueAtTime(gain, start + attack);
  if (dur === undefined) return Infinity;
  param.setValueAtTime(gain, start + Math.max(attack, dur - release));
  param.exponentialRampToValueAtTime(SILENT, start + Math.max(attack, dur));
  return start + Math.max(attack, dur);
}

export function sweep(param, value, start, dur = 1, times = 1) {
  const [from, to] = [value].flat();
  param.setValueAtTime(from * times, start);
  if (to !== undefined) param.exponentialRampToValueAtTime(to * times, start + dur);
}

export function filter({ context }, { type = 'lowpass', freq, q = 1 }, start, dur, times = 1) {
  const node = context.createBiquadFilter();
  node.type = type;
  node.Q.value = q;
  sweep(node.frequency, freq, start, dur, times);
  return node;
}

const hiss = new WeakMap(); // two seconds of noise for each context
function hissOf(context) {
  if (!hiss.has(context)) {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hiss.set(context, buffer);
  }
  return hiss.get(context);
}

// Connects a source through filter and envelope to make.out, and starts it
function sound(make, source, layer, ...startArgs) {
  const { context, out, rate } = make;
  const start = make.start + (layer.at ?? 0) / rate;
  const dur = layer.dur === undefined ? undefined : layer.dur / rate;
  const gain = context.createGain();
  const end = envelope(gain.gain, start, { ...layer, dur });
  let last = source;
  if (layer.filter) last = last.connect(filter(make, layer.filter, start, dur, rate));
  last.connect(gain).connect(out);
  source.start(start, ...startArgs);
  if (end < Infinity) source.stop(end);
  make.sources.push(source);
  make.end = Math.max(make.end, end);
}

export function tone(make, layer) {
  const { context, rate } = make;
  const start = make.start + (layer.at ?? 0) / rate;
  const source = context.createOscillator();
  source.type = layer.wave ?? 'sine';
  sweep(source.frequency, layer.freq, start, layer.dur && layer.dur / rate, rate);
  if (layer.wobble) {
    const shake = context.createOscillator();
    const depth = context.createGain();
    shake.frequency.value = layer.wobble.rate;
    depth.gain.value = [layer.freq].flat()[0] * rate * layer.wobble.depth;
    shake.connect(depth).connect(source.frequency);
    shake.start(start);
    if (layer.dur !== undefined) shake.stop(start + layer.dur / rate);
    make.sources.push(shake);
  }
  sound(make, source, layer);
}

export function noise(make, layer) {
  const source = make.context.createBufferSource();
  source.buffer = hissOf(make.context);
  source.loop = true;
  source.playbackRate.value = make.rate;
  sound(make, source, layer, make.variant * 0.37 % 2); // each variant from its own place
}

export function playRecipe(recipe, make) {
  if (typeof recipe === 'function') return recipe(make);
  for (const layer of recipe) (layer.wave === 'noise' ? noise : tone)(make, layer);
}
