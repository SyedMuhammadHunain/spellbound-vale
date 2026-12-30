// The one place for all sound. Game code says what happened; the list knows how it sounds.
//
// TO ADD A SOUND: one entry in the file of your part, sounds/<part>.js (the form is at the top of sound-list.js).
// TO CALL IT (`sound` is in main.js, in `kit`, and in scripts it is window.game.sound):
//   const voice = sound.play('blast', { at: point, size: 2 });   // null when it is not heard
//     options: at {x,y,z} (none: in her own ears), size 1 (louder, farther, deeper), loud 1, pitch 1,
//              delay 0 (seconds), rank (instead of the entry's), merge false (never melt into another)
//   const loop = sound.loop('river', { at, loud: 0.5 });          // always gives a handle
//   voice.set({ at, loud, pitch, size }, ramp);  voice.stop(fade);  voice.isOn  voice.level  voice.pan
//   sound.load(['roar']);                  // fetches files early; else the first call is silent and starts it
//   sound.forget(['roar']);                // and lets go of them
//   sound.now                              // seconds of the sound's own clock, 0 before there is sound
//   sound.setVolume('music', 0..100)  sound.setOn(bool)  sound.setPaused(bool)   // pause: only music and ui
//   sound.setDull(0..1, ['music'])  sound.setEcho(0..1)  sound.graph()           // for echo places and measuring
// Layers that must stay in time (drums on a theme): load them, start them together as loops of rank 'always'
// (they run also at loud 0), and change only their loud.
//
// Nothing sounds before the first click or key, nor while the page is hidden. With no Web Audio, or with a file
// that is missing or late, a call does nothing.

import { GROUPS, SOUNDS } from './sound-list.js';
import { playRecipe } from './sound-makers.js';

export const MOST = 32; // voices at once
const WORTH = { small: 0, normal: 0.4, big: 0.8, always: 10 }; // added to how loud it is heard, to see who wins
const START_VOLUME = { music: 60, sounds: 80, voices: 70 };
const UNHEARD = 0.001;
const TOGETHER = 0.06; // seconds and
const CLOSE = 8; // metres within which equal sounds become one
const CEILING = 0.95; // nothing is ever louder than this
const FOLDER = '/sounds/';
const MAKEUP = 0.854; // 1 / 1.171, the make-up gain of the limiter as measured in Chrome

function browserContext() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Context ? new Context() : null;
}
async function fetchBytes(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} ${url}`);
  return answer.arrayBuffer();
}

// Straight up to 0.8, then bending, and never above CEILING
function ceilingCurve() {
  const curve = new Float32Array(2049);
  const knee = 0.8;
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    const far = Math.abs(x);
    curve[i] = far <= knee ? x : Math.sign(x) * (knee + (CEILING - knee) * Math.tanh((far - knee) / (CEILING - knee)));
  }
  return curve;
}

// The echo of a stone room, made here: noise that dies away, duller than the sound itself
function echoOf(context) {
  const [long, before] = [1.4, 0.02]; // seconds
  const length = Math.floor(long * context.sampleRate);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let soft = 0;
    for (let i = Math.floor(before * context.sampleRate); i < length; i++) {
      soft += 0.35 * (Math.random() * 2 - 1 - soft);
      data[i] = soft * Math.exp((-4.5 * i) / length);
    }
  }
  return buffer;
}

export function createSound({
  context: makeContext = browserContext, list = SOUNDS, load = fetchBytes, media = (url) => new Audio(url),
  random = Math.random, target = globalThis.window, page = globalThis.document,
} = {}) {
  let context = null;
  let graph = null;
  let isDead = false; // no Web Audio here
  const voices = new Set(); // every handle that is wanted: sounding, or a loop that waits
  const files = new Map(); // url -> { buffer, ready }
  const lastVariant = new Map();
  const warned = new Set();
  const volumes = { ...START_VOLUME };
  const dull = { music: 0, sounds: 0, voices: 0 };
  let isOn = true;
  let isPaused = false;
  let echo = 0;
  let convolver = null; // only while a place echoes
  let quietAt = Infinity; // when its tail has rung out
  const ears = { x: 0, y: 0, z: 0, yaw: 0 };

  const sounding = () => [...voices].filter((voice) => voice.node);
  const set = (param, value, ramp = 0.05) => {
    if (param.wanted === value) return;
    param.wanted = value;
    param.setTargetAtTime(value, context.currentTime, ramp / 3 + 0.001);
  };

  function build() {
    const gain = (value = 1) => {
      const node = context.createGain();
      node.gain.value = value;
      return node;
    };
    const mix = gain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    const trim = gain(MAKEUP); // the browser's compressor makes all a little louder, this takes it back
    const ceiling = context.createWaveShaper();
    ceiling.curve = ceilingCurve();
    const out = gain(isOn ? 1 : 0);
    mix.connect(limiter).connect(trim).connect(ceiling).connect(out).connect(context.destination);
    // The echo lies between these two, see setEcho
    const echoIn = gain(echo);
    const echoOut = gain();
    echoOut.connect(mix);
    const groups = {};
    for (const name of GROUPS) {
      const input = gain();
      const muffle = context.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.Q.value = 0.5;
      muffle.frequency.value = dullFrequency(dull[name]);
      const hush = gain(isPaused && name !== 'music' ? 0 : 1);
      const volume = gain((volumes[name] / 100) ** 2);
      input.connect(muffle).connect(hush).connect(volume).connect(mix);
      if (name !== 'music') volume.connect(echoIn);
      groups[name] = { input, dull: muffle, hush, volume };
    }
    graph = { context, groups, out, echoIn, echoOut };
    wireEcho();
  }
  function wireEcho() {
    if (convolver || echo <= 0) return;
    convolver = context.createConvolver();
    convolver.buffer = echoOf(context);
    graph.echoIn.connect(convolver).connect(graph.echoOut);
  }
  const dullFrequency = (amount) => 20000 * (400 / 20000) ** amount;

  // The first click or key. Only then does a browser let a page sound.
  function unlock(event) {
    if (isDead || event.isTrusted === false || event.code === 'Escape' || page?.hidden) return;
    if (globalThis.navigator?.userActivation?.hasBeenActive === false) return; // else the console gets a warning
    if (!context) {
      try {
        context = makeContext();
        if (!context) throw new Error('no Web Audio');
        build();
      } catch {
        context = graph = null;
        isDead = true;
        return;
      }
    }
    if (context.state === 'suspended') context.resume()?.catch?.(() => {});
  }
  for (const name of ['pointerdown', 'keydown', 'click']) target?.addEventListener(name, unlock, true);
  page?.addEventListener('visibilitychange', () => {
    if (!context) return;
    (page.hidden ? context.suspend() : context.resume())?.catch?.(() => {});
    for (const { element } of voices) {
      if (element && !element.ended) page.hidden ? element.pause() : element.play()?.catch?.(() => {});
    }
  });

  function fileAt(url) {
    let file = files.get(url);
    if (!file) {
      file = { buffer: null };
      file.ready = Promise.resolve().then(() => load(url)).then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => { file.buffer = buffer; }).catch(() => {}); // missing: silent for ever
      files.set(url, file);
    }
    return file;
  }

  // How loud a voice is where her ears are, and from which side
  function hear(voice) {
    const { entry, at, size, loud } = voice;
    let level = (entry.loud ?? 1) * loud * Math.min(2, Math.max(0.3, Math.sqrt(size))) * Math.min(2, Math.sqrt(voice.count));
    let pan = 0;
    if (at) {
      const [x, y, z] = [at.x - ears.x, at.y - ears.y, at.z - ears.z];
      const far = Math.hypot(x, y, z);
      const reach = (entry.reach ?? 40) * Math.max(1, Math.sqrt(size));
      const near = entry.near ?? reach / 10;
      if (far > near) level *= far >= reach ? 0 : ((reach - far) / (reach - near)) ** 2;
      pan = 0.9 * (x * Math.cos(ears.yaw) - z * Math.sin(ears.yaw)) / Math.max(2, far);
    }
    voice.level = level;
    voice.pan = pan;
  }
  const score = (voice) => WORTH[voice.rank] + voice.level;

  // Whether there is a place among the 32; the weakest one gives way to a stronger one
  function makeRoom(voice) {
    const all = sounding();
    if (all.length < MOST) return true;
    let weakest = null;
    for (const other of all) if (other.rank !== 'always' && (!weakest || score(other) < score(weakest))) weakest = other;
    if (voice.rank !== 'always' && !(weakest && score(voice) > score(weakest) + 0.01)) return false;
    if (weakest) drop(weakest);
    return true;
  }

  // Takes the sound away from a voice. A loop that is still wanted waits; all else is gone.
  function release(voice, fade = 0.03) {
    const { node, sources, element } = voice;
    if (!node) return;
    const now = context.currentTime;
    if (now < voice.fullAt) { // it still swells: from here on it does not
      node.fade.gain.cancelScheduledValues(now);
      node.fade.gain.setValueAtTime(Math.max(0, 1 - (voice.fullAt - now) / voice.fadeIn), now);
    }
    node.fade.gain.setTargetAtTime(0, now, fade / 4);
    for (const source of sources) source.stop(now + fade);
    if (element) fading.push({ element, until: now + fade }); // paused when it has faded, see update
    voice.node = voice.element = null;
    voice.sources = [];
  }
  const fading = []; // streamed pieces on their way out
  function drop(voice, fade) {
    release(voice, fade);
    if (!voice.isLoop || fade !== undefined) voices.delete(voice);
  }

  function pickVariant(voice) {
    const { name, entry } = voice;
    const count = entry.files?.length ?? entry.variants ?? 3;
    const last = lastVariant.get(name);
    let next = Math.floor(random() * (last === undefined || count < 2 ? count : count - 1));
    if (count > 1 && last !== undefined && next >= last) next++;
    lastVariant.set(name, next);
    return next;
  }

  // Builds the nodes of a voice and starts it. False when it cannot sound now.
  function start(voice) {
    const { entry, delay } = voice;
    const count = entry.files?.length ?? entry.variants ?? 3;
    const variant = pickVariant(voice);
    let file = null;
    if (entry.files && !entry.stream) {
      file = entry.files.map((url) => fileAt(FOLDER + url))[variant]; // all of them are asked for at once
      if (!file.buffer) return false; // late or missing: this time it is silent
    }
    if (!makeRoom(voice)) return false;
    const now = context.currentTime;
    const at = now + delay;
    const fade = context.createGain();
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    gain.gain.value = gain.gain.wanted = voice.level;
    pan.pan.value = pan.pan.wanted = voice.pan;
    fade.connect(gain).connect(pan).connect(entry.ui ? graph.groups[entry.group].volume : graph.groups[entry.group].input);
    voice.fullAt = voice.isLoop ? at + voice.fadeIn : 0;
    if (voice.isLoop) {
      fade.gain.setValueAtTime(0, at);
      fade.gain.linearRampToValueAtTime(1, at + voice.fadeIn);
    }
    const vary = entry.vary ?? (entry.group === 'music' ? 0 : 0.06);
    voice.rate ??= (1 + (random() * 2 - 1) * vary) * voice.size ** -0.12;
    const rate = voice.rate * voice.pitch;
    voice.startRate = rate;
    voice.node = { fade, gain, pan };
    voice.sources = [];
    voice.born = now;
    voice.end = Infinity;
    try {
      if (entry.stream) {
        const element = media(FOLDER + entry.files[0]);
        element.loop = voice.isLoop;
        context.createMediaElementSource(element).connect(fade);
        element.play()?.catch?.(() => {});
        voice.element = element;
      } else if (file) {
        const source = context.createBufferSource();
        source.buffer = file.buffer;
        source.loop = voice.isLoop;
        source.playbackRate.value = rate;
        if (entry.lowpass) {
          const dark = context.createBiquadFilter();
          dark.type = 'lowpass';
          dark.frequency.value = entry.lowpass;
          source.connect(dark).connect(fade);
        } else source.connect(fade);
        source.start(at);
        voice.sources.push(source);
        if (!voice.isLoop) voice.end = at + file.buffer.duration / rate;
      } else {
        const apart = count > 1 ? variant / (count - 1) - 0.5 : 0; // a quarter tone from the first to the last
        const make = { context, out: fade, start: at, rate: rate * 2 ** (apart / 24), variant, sources: voice.sources, end: at };
        playRecipe(entry.recipe, make);
        voice.end = make.end;
      }
    } catch (error) {
      if (!warned.has(voice.name)) console.warn(`The sound ${voice.name} could not be made:`, error);
      warned.add(voice.name);
      release(voice);
      voices.delete(voice);
      return false;
    }
    return true;
  }

  function apply(voice, ramp) {
    hear(voice);
    if (!voice.node) return;
    set(voice.node.gain.gain, voice.level, ramp);
    set(voice.node.pan.pan, voice.pan, ramp);
  }

  function create(name, isLoop, { at, size = 1, loud = 1, pitch = 1, delay = 0, rank, fadeIn = 0.2 } = {}) {
    const entry = list[name];
    const voice = {
      name, entry, isLoop, at: at && { x: at.x, y: at.y, z: at.z }, size, loud, pitch, delay, fadeIn,
      rank: rank ?? entry?.rank ?? 'normal', count: 1, level: 0, pan: 0, node: null, sources: [], element: null,
      get isOn() { return voice.node !== null; },
      set(change, ramp) {
        for (const key of ['size', 'loud', 'pitch']) if (change[key] !== undefined) voice[key] = change[key];
        if (change.at) voice.at = { x: change.at.x, y: change.at.y, z: change.at.z };
        if (!context) return;
        apply(voice, ramp);
        if (change.pitch !== undefined) {
          for (const source of voice.sources) {
            if (source.detune) set(source.detune, 1200 * Math.log2((voice.rate * voice.pitch) / voice.startRate), ramp);
          }
        }
      },
      stop(fade = 0.5) {
        voices.delete(voice);
        if (context) release(voice, fade);
      },
    };
    return voice;
  }

  // A loop takes a place only while it can be heard
  function tend(voice) {
    const isWanted = voice.level > UNHEARD || voice.rank === 'always';
    if (voice.node && !isWanted) release(voice, 0.2);
    else if (!voice.node && isWanted) start(voice);
  }

  function update() {
    if (!context || page?.hidden) return;
    const now = context.currentTime;
    if (convolver && now >= quietAt) {
      graph.echoIn.disconnect();
      convolver.disconnect();
      convolver = null;
    }
    for (let i = fading.length - 1; i >= 0; i--) {
      if (now >= fading[i].until) fading.splice(i, 1)[0].element.pause();
    }
    for (const voice of voices) {
      if (voice.node && (now >= voice.end || voice.element?.ended || voice.element?.error)) {
        voice.node.pan.disconnect();
        voice.node = voice.element = null;
        voice.sources = [];
        voices.delete(voice);
        continue;
      }
      apply(voice);
      if (voice.isLoop) tend(voice);
    }
  }

  return {
    get now() { return context?.currentTime ?? 0; },
    get count() { return sounding().length; },
    graph: () => graph,

    play(name, options = {}) {
      if (!context || page?.hidden || !list[name]) return null;
      update(); // the places of those that have ended are free
      const voice = create(name, false, options);
      hear(voice);
      if (voice.level <= UNHEARD && voice.rank !== 'always') return null;
      const same = sounding().filter((other) => other.name === name && !other.isLoop);
      if (options.merge !== false) {
        const twin = same.find((other) => context.currentTime - other.born < TOGETHER && (!voice.at || !other.at
          ? voice.at === other.at
          : Math.hypot(voice.at.x - other.at.x, voice.at.y - other.at.y, voice.at.z - other.at.z) < CLOSE));
        if (twin) {
          twin.count++;
          twin.size = Math.max(twin.size, voice.size);
          if (voice.rank === 'always') twin.rank = 'always';
          apply(twin);
          return twin;
        }
      }
      const oldest = same.find((other) => other.rank !== 'always');
      if (voice.rank !== 'always' && same.length >= (voice.entry.most ?? 6) && oldest) drop(oldest);
      if (!start(voice)) return null;
      voices.add(voice);
      return voice;
    },

    loop(name, options = {}) {
      const voice = create(name, true, options);
      if (!voice.entry || isDead) return voice;
      voices.add(voice);
      if (context && !page?.hidden) {
        hear(voice);
        tend(voice);
      }
      return voice;
    },

    load(names) {
      if (!context) return Promise.resolve();
      return Promise.all(names.flatMap((name) => (list[name]?.stream ? [] : list[name]?.files ?? []))
        .map((url) => fileAt(FOLDER + url).ready));
    },

    // Lets go of decoded files that are not needed now; the next call fetches them again
    forget(names) {
      for (const name of names) for (const url of list[name]?.files ?? []) files.delete(FOLDER + url);
    },

    setListener(position, facing) {
      ears.x = position.x;
      ears.y = position.y;
      ears.z = position.z;
      ears.yaw = facing; // as player.yaw: 0 looks to -z
    },
    // Once for each picture: moves the ears, ends what is over, starts loops that have become near
    update(position, facing) {
      if (position) this.setListener(position, facing);
      update();
    },

    setVolume(group, value) {
      volumes[group] = Math.min(100, Math.max(0, value));
      if (graph) set(graph.groups[group].volume.gain, (volumes[group] / 100) ** 2);
    },
    setOn(value) {
      isOn = value;
      if (graph) set(graph.out.gain, isOn ? 1 : 0);
    },
    setPaused(value) {
      isPaused = value;
      if (graph) for (const name of ['sounds', 'voices']) set(graph.groups[name].hush.gain, value ? 0 : 1, 0.2);
    },
    setDull(amount, groups = ['sounds', 'voices']) {
      for (const name of groups) {
        dull[name] = amount;
        if (graph) set(graph.groups[name].dull.frequency, dullFrequency(amount), 1);
      }
    },
    setEcho(amount) {
      if (amount === echo) return;
      echo = amount;
      quietAt = echo > 0 ? Infinity : (context?.currentTime ?? 0) + 3;
      if (!graph) return;
      wireEcho();
      set(graph.echoIn.gain, echo, 1);
    },
  };
}
