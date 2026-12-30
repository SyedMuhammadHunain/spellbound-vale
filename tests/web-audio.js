// A silent stand-in for Web Audio, for tests of anything that makes sound. No test sounds here.
//
//   const audio = fakeAudio();                 // audio.context is made only when the game asks for it
//   const sound = createSound({ context: audio.make, target: audio.window, page: audio.page, list });
//   audio.click();                             // the first click: now there is sound
//   audio.context.currentTime = 2; sound.update();
//   audio.playing()                            // the sources that are started and have not yet come to their end
// A param keeps its last target in .value and every call in .events.

function param(value) {
  const made = { value, events: [] };
  for (const name of ['setValueAtTime', 'setTargetAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) {
    made[name] = (to, at, tau) => { made.value = to; made.events.push({ name, value: to, at, tau }); };
  }
  made.cancelScheduledValues = (from) => { made.events = made.events.filter(({ at }) => at < from); };
  return made;
}

export function fakeContext() {
  const context = { currentTime: 0, sampleRate: 8000, state: 'running', nodes: [], decoded: [] };
  const node = (kind, params = {}, more = {}) => {
    const made = { kind, out: [], connect(to) { made.out.push(to); return to; }, disconnect() { made.out.length = 0; }, ...more };
    for (const [name, value] of Object.entries(params)) made[name] = param(value);
    context.nodes.push(made);
    return made;
  };
  const source = (kind, params, more) => node(kind, params, {
    startedAt: null, stoppedAt: null,
    start(at = 0) { this.startedAt = at; }, stop(at = context.currentTime) { this.stoppedAt = at; }, ...more,
  });
  context.destination = node('destination');
  context.createGain = () => node('gain', { gain: 1 });
  context.createStereoPanner = () => node('panner', { pan: 0 });
  context.createBiquadFilter = () => node('filter', { frequency: 350, Q: 1, gain: 0 }, { type: 'lowpass' });
  context.createDynamicsCompressor = () => node('compressor', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 });
  context.createWaveShaper = () => node('shaper', {}, { curve: null });
  context.createConvolver = () => node('convolver', {}, { buffer: null, normalize: true });
  context.createOscillator = () => source('oscillator', { frequency: 440, detune: 0 }, { type: 'sine' });
  context.createBufferSource = () => source('buffer', { playbackRate: 1, detune: 0 }, { buffer: null, loop: false });
  context.createMediaElementSource = (element) => node('media', {}, { element });
  context.createBuffer = (channels, length, rate) => {
    const data = new Float32Array(length);
    return { duration: length / rate, getChannelData: () => data };
  };
  context.decodeAudioData = async (bytes) => {
    if (!bytes?.seconds) throw new Error('not a sound file');
    context.decoded.push(bytes);
    return { duration: bytes.seconds };
  };
  context.resume = async () => { context.state = 'running'; };
  context.suspend = async () => { context.state = 'suspended'; };
  return context;
}

// A thing with events, like window and document
function listened() {
  const all = {};
  return {
    addEventListener: (name, run) => (all[name] ??= []).push(run),
    tell: (name, event = {}) => (all[name] ?? []).forEach((run) => run(event)),
  };
}

export function fakeAudio() {
  const window = listened();
  const page = Object.assign(listened(), { hidden: false });
  const audio = {
    window, page, context: null, made: 0,
    make() {
      audio.made++;
      return (audio.context = fakeContext());
    },
    click: () => window.tell('pointerdown', { isTrusted: true }),
    hide(isHidden = true) {
      page.hidden = isHidden;
      page.tell('visibilitychange');
    },
    playing: () => (audio.context?.nodes ?? []).filter((n) => n.startedAt != null && (n.stoppedAt === null || n.stoppedAt > audio.context.currentTime)),
  };
  return audio;
}

// Whether sound from one node arrives at another
export function reaches(from, to, seen = new Set()) {
  if (from === to) return true;
  if (seen.has(from) || !from.out) return false;
  seen.add(from);
  return from.out.some((next) => reaches(next, to, seen));
}
