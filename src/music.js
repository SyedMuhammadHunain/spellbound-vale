// The mind of the music: which piece plays when, which of its layers, and how loud. Three parts:
//   createListener(game)  what happens, told from the game's own objects
//   choose(happens)       a pure function: the music for that
//   createMusic(...)      plays it through `sound`, with soft changes and rests
// happens: { menu, paused, talking, region, time, fight, life, boss }
//   life: of her, 0..100. fight: a fight is on. region: its id or null. time: 'morning' ... 'night'
//   boss: null or { id, phase, form, forms, life (0..1 of his), age, quiet }
//   phase: 'before' | 'fight' | 'changing' | 'lastBlow' | 'won' | 'lost' | 'spent' (the ending is over, he is not)
//   In 'before' the theme begins at age quiet.
import { BANK, PIECES, entryName, layersOf, prepare } from './sounds/music.js';
import { REGIONS } from './region-list.js';
import { CASTLE } from './ground.js';

export const MISSING = ['dragons', 'goddess', 'goblin-king', 'beast-people', 'stone-giant', 'mummy-king', 'demon-rani']; // bosses with no theme yet
export const themeOf = (id) => (PIECES[`boss-${id}`] ? `boss-${id}` : null);

const LITTLE = 25; // of her life: the music goes dull
const DULL = 0.55;
const SOFT = 3; // seconds of a crossing
const HUSH = 1; // into the silence before a boss
const HOLD = 8; // seconds that an ending is remembered
const RESTS = [60, 180]; // seconds of only nature after a walking piece
const AFTER = 30; // and at least after the end of a boss

const SILENCE = { piece: null, layers: {}, fade: SOFT, dull: 0, heart: false, rests: false };
const first = (...names) => names.find((name) => PIECES[name]) ?? null;

// How much there is of each layer in step 1, 2 and 3 of a boss
const STEPS = { strings: [1, 1, 1], drums: [0.35, 1, 1], choir: [0, 0, 1] };
// A boss of fewer than three forms has the third step in the last half of his last form
function stepOf({ form = 1, forms = 1, life = 1 }) {
  if (forms < 3 && form >= forms && life < 0.5 / forms) return 3;
  return Math.min(3, form);
}

export function choose({ menu = false, paused = false, talking = false, region = null, time = 'day', fight = false, life = 100, boss = null }) {
  const isWeak = fight && life < LITTLE && !paused;
  const quiet = (share) => share * (talking ? 0.5 : 1);
  const made = (piece, share, more = {}) => {
    if (!piece) return { ...SILENCE, ...more };
    const layers = Object.fromEntries(layersOf(PIECES[piece]).map((layer) => [layer, quiet(typeof share === 'function' ? share(layer) : share)]));
    return { ...SILENCE, piece, layers, ...more };
  };
  if (boss?.phase === 'spent') return SILENCE;
  if (boss?.phase === 'won' || boss?.phase === 'lost') return made(first(boss.phase), paused ? 0.4 : 1);
  if (boss) {
    const { phase } = boss;
    if (phase === 'before' && boss.age < boss.quiet) return made(null, 0, { fade: HUSH });
    const theme = themeOf(boss.id);
    const weak = isWeak && phase !== 'before' && phase !== 'lastBlow';
    const dull = weak ? DULL : phase === 'lastBlow' ? 0.5 : 0;
    if (!theme) return made(first('fight'), paused ? 0 : 0.8, { dull, heart: weak });
    const step = stepOf(boss) - 1;
    const share = (layer) => {
      const full = (STEPS[layer] ?? [1, 1, 1])[step];
      if (paused) return layer === 'strings' || layer === 'all' ? 0.4 : 0;
      if (phase === 'lastBlow') return layer === 'strings' || layer === 'all' ? 0.45 : 0;
      return phase === 'before' && layer === 'drums' ? 0.2 : full;
    };
    return made(theme, share, { dull, heart: weak });
  }
  if (fight) return paused ? made(null) : made(first('fight'), 1, { dull: isWeak ? DULL : 0, heart: isWeak });
  if (menu) return made(first('book', 'walk'), 1);
  return made(first(`walk-${region}`, `walk-${time}`, 'walk'), paused ? 0.5 : 1, { rests: true });
}

// What happens, from the game. raja and bosses tell `heard`, see raja-boss.js and boss-world.js.
export function createListener({ pause, day, combat, raja, bosses, story, player }) {
  let last = null; // the boss of the picture before
  let ended = null; // { id, phase, until }
  const regionAt = ({ x, z }) => REGIONS.find((r) => Math.hypot(r.x - x, r.z - z) < r.r)?.id ?? null;

  function bossNow() {
    const { fight } = combat;
    const now = pause.now();
    const heard = raja.heard ?? bosses.heard ?? null;
    let boss = null;
    if (heard) {
      const { entrance, end, ...rest } = heard;
      const phase = end != null ? (end < 3.3 ? 'lastBlow' : 'won') // there he bursts or sinks
        : entrance ? 'before' : heard.isChanging ? 'changing' : 'fight';
      boss = { ...rest, ...entrance, phase };
    }
    const fell = last && fight.hasFallen && last.phase !== 'won' && last.phase !== 'lastBlow';
    if (fell && (!boss || boss.phase !== 'won')) ended = { id: last.id, phase: 'lost', until: now + HOLD };
    else if (boss?.phase === 'won' && ended?.phase !== 'won') ended = { id: boss.id, phase: 'won', until: now + HOLD };
    else if (!boss && last?.phase === 'lastBlow') ended = { id: last.id, phase: 'won', until: now + HOLD };
    else if (boss && boss.phase !== 'won' && !fight.hasFallen) ended = null; // a new fight
    last = fell ? null : boss;
    if (ended && now >= ended.until) {
      const isOver = ended;
      ended = null;
      if (boss?.phase === 'won') ended = { ...isOver, until: Infinity, isSpent: true }; // he is still ending
    }
    if (ended) return ended.isSpent ? (boss ? { ...boss, phase: 'spent' } : (ended = null)) : { id: ended.id, phase: ended.phase };
    return boss;
  }

  return () => {
    const boss = bossNow();
    const { feet } = player;
    const region = regionAt(feet);
    return {
      menu: !pause.isPlaying,
      paused: pause.isPlaying && pause.isOpen,
      talking: story.talk.shown !== null,
      region,
      // whose theme may soon be wanted
      near: region ?? (Math.hypot(feet.x - CASTLE.x, feet.z - CASTLE.z) < 150 ? 'raja' : null),
      time: day.time,
      fight: combat.fight.isOn && combat.boss?.isAlive !== false, // not for a boss that has just gone
      life: combat.fight.life,
      boss,
    };
  };
}

// Renders in a worker of its own, one piece after the other
function inWorker() {
  if (!globalThis.Worker) return async () => {};
  let worker = null;
  const waiting = new Map();
  let id = 0;
  return (name, piece) => new Promise((done, fail) => {
    if (!worker) {
      worker = new Worker(new URL('./music-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        BANK.set(waiting.get(data.id).name, data.piece);
        waiting.get(data.id).done();
        waiting.delete(data.id);
      };
      worker.onerror = (error) => waiting.forEach((one) => one.fail(error));
    }
    waiting.set(++id, { name, done, fail });
    worker.postMessage({ id, made: piece.made, data: { bpm: piece.bpm } });
  });
}

// listen(): see createListener. render(name, piece): makes a piece in code ready. random: from 0 to 1.
export function createMusic({ sound, listen, render = inWorker(), random = Math.random }) {
  const live = new Map(); // piece → { voices, wanted, dies }
  const asked = new Map(); // piece → isReady
  let heart = null;
  let dull = 0;
  let restUntil = 0;
  let turn = null; // of a walking piece: { piece, until }
  let spent = null; // the ending that has been played

  // Whether a piece can sound now; the first call starts to make it ready
  function isReady(name) {
    if (!asked.has(name)) {
      const piece = PIECES[name];
      asked.set(name, false);
      if (piece.made && BANK.has(name)) asked.set(name, true);
      else {
        const work = piece.made ? render(name, piece) : sound.load(layersOf(piece).map((layer) => entryName(name, layer)));
        Promise.resolve(work).then(() => asked.set(name, true)).catch((error) => console.warn(`The music ${name} could not be made:`, error));
      }
    }
    const made = BANK.get(name);
    return asked.get(name) && (!made || prepare(sound.graph().context, made));
  }

  function begin(name) {
    const piece = PIECES[name];
    if (piece.once) {
      const layer = layersOf(piece)[0];
      return { voices: { [layer]: sound.play(entryName(name, layer), { merge: false }) }, wanted: {}, dies: null };
    }
    const delay = 0.05;
    const bank = BANK.get(name);
    if (bank) bank.cue = sound.now + delay;
    const voices = Object.fromEntries(layersOf(piece).map((layer) => [layer, sound.loop(entryName(name, layer), { loud: 0, delay })]));
    return { voices, wanted: {}, dies: null };
  }

  function play(want, now) {
    for (const [name, one] of live) {
      if (name === want.piece) continue;
      if (one.dies === null) {
        one.dies = now + want.fade;
        one.wanted = {};
        for (const voice of Object.values(one.voices)) voice?.set({ loud: 0 }, want.fade);
      } else one.dies = Math.min(one.dies, now + want.fade);
      if (now < one.dies) continue;
      for (const voice of Object.values(one.voices)) voice?.stop(0.2);
      live.delete(name);
    }
    if (!want.piece || !isReady(want.piece)) return;
    let one = live.get(want.piece);
    if (!one) live.set(want.piece, one = begin(want.piece));
    one.dies = null; // wanted again while it faded: it goes on
    for (const [layer, voice] of Object.entries(one.voices)) {
      const loud = want.layers[layer];
      if (one.wanted[layer] === loud) continue;
      one.wanted[layer] = loud;
      voice?.set({ loud }, want.fade);
    }
  }

  // A walking piece has its turn, and then there is only nature for a while
  function rested(want, now) {
    if (!want.rests) {
      turn = null;
      return want;
    }
    if (now < restUntil) return { ...want, piece: null, fade: 4 };
    const { long = 120, plays = 1 } = PIECES[want.piece];
    if (turn?.piece !== want.piece) turn = isReady(want.piece) ? { piece: want.piece, until: now + long * plays } : null;
    else if (now >= turn.until) {
      turn = null;
      restUntil = now + RESTS[0] + random() * (RESTS[1] - RESTS[0]);
      return { ...want, piece: null, fade: 4 };
    }
    return want;
  }

  return {
    // The pieces that are heard or fading, for tests and scripts
    get playing() { return [...live.keys()]; },
    get heart() { return heart !== null; },
    get voices() { return live; },
    update() {
      const now = sound.now;
      if (!now) return; // nothing sounds before the first click
      const happens = listen();
      // All that may be wanted at any time. The Raja's theme takes some seconds, so it is made at the start too.
      for (const name of ['walk', 'fight', 'boss-raja', 'won', 'lost']) isReady(name);
      const near = happens.boss?.id ?? happens.near;
      if (near && themeOf(near)) isReady(themeOf(near));

      let want = choose(happens);
      const phase = happens.boss?.phase;
      // An ending is played once
      if (phase === 'won' || phase === 'lost') {
        restUntil = Math.max(restUntil, now + HOLD + AFTER);
        if (spent === phase && !live.has(want.piece)) want = { ...want, piece: null };
        else if (live.has(phase)) spent = phase;
      } else spent = null;
      play(rested(want, now), now);

      if (want.dull !== dull) sound.setDull(dull = want.dull, ['music']);
      if (want.heart && !heart) heart = sound.loop('heartbeat', { fadeIn: 0.6 });
      else if (!want.heart && heart) {
        heart.stop(0.8);
        heart = null;
      }
    },
  };
}
