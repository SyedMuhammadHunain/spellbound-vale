import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { choose, createListener, createMusic, themeOf } from '../src/music.js';
import { PIECES, entriesOf, entryName, isFile, layersOf, BANK } from '../src/sounds/music.js';
import { LOUD, loudnessOf, render } from '../src/music-synth.js';
import { REGIONS } from '../src/region-list.js';
import { checkList, SOUNDS } from '../src/sound-list.js';
import { createSound } from '../src/sound.js';
import { fakeAudio } from './web-audio.js';

const walking = { region: null, time: 'day', life: 100 };
const raja = (more = {}) => ({ ...walking, fight: true, boss: { id: 'raja', phase: 'fight', form: 1, forms: 2, life: 1, ...more } });
const levels = (state) => choose(state).layers;
const recorded = (more = {}) => ({ ...walking, fight: true, boss: { id: 'dragons', phase: 'fight', form: 1, forms: 2, life: 1, ...more } });
const FOLDER = 'public/sounds/music/';

test('every state gives the right music', () => {
  assert.equal(choose({ ...walking, menu: true }).piece, 'book');
  assert.equal(choose(walking).piece, 'walk-day');
  assert.ok(choose(walking).rests);
  for (const [time, piece] of [['dawn', 'walk-day'], ['morning', 'walk-day'], ['evening', 'walk-evening'], ['dusk', 'walk-evening'], ['night', 'walk-night']]) {
    assert.equal(choose({ ...walking, time }).piece, piece, time);
  }
  assert.equal(choose({ ...walking, time: 'night', region: 'dragons' }).piece, 'walk-dragons');
  assert.deepEqual([0, 1, 2, 3].map((turn) => choose({ ...walking, turn }).piece), ['walk-day', 'walk-day-2', 'walk-day-3', 'walk-day']);
  assert.equal(choose({ ...walking, fight: true }).piece, 'fight');
  assert.equal(choose(raja({ phase: 'before', age: 1, quiet: 4 })).piece, null);
  assert.equal(choose(raja({ phase: 'before', age: 4.1, quiet: 4 })).piece, 'boss-raja');
  assert.equal(choose(raja()).piece, 'boss-raja');
  assert.equal(choose(raja({ phase: 'lastBlow' })).piece, 'boss-raja');
  assert.equal(choose(raja({ phase: 'won' })).piece, 'won');
  assert.equal(choose(raja({ phase: 'lost' })).piece, 'lost');
});

test('the forms add drums, then choir and brass; a boss of two forms has them in the last quarter', () => {
  const one = levels(raja());
  const two = levels(raja({ form: 2, life: 0.5 }));
  const late = levels(raja({ form: 2, life: 0.2 }));
  assert.equal(one.strings, 1);
  assert.ok(one.drums > 0 && one.drums < two.drums);
  assert.equal(two.choir, 0);
  assert.equal(late.choir, 1);
  assert.equal(levels(raja({ forms: 3, form: 2, life: 0.4 })).choir, 0);
  assert.equal(levels(raja({ forms: 3, form: 3, life: 0.3 })).choir, 1);
  const end = levels(raja({ phase: 'lastBlow', form: 2, life: 0 }));
  assert.ok(end.strings > 0 && end.drums === 0 && end.choir === 0);
});

test('little life: dull and a heartbeat; talking and the book make it soft', () => {
  assert.equal(choose(raja()).heart, false);
  assert.equal(choose(raja()).dull, 0);
  const weak = choose({ ...raja(), life: 20 });
  assert.ok(weak.heart && weak.dull > 0.3);
  assert.ok(levels({ ...walking, talking: true }).all < 1);
  const paused = choose({ ...raja({ form: 2 }), paused: true, life: 10 });
  assert.equal(paused.heart, false);
  assert.ok(paused.layers.strings > 0 && paused.layers.strings < 1);
  assert.equal(paused.layers.drums, 0);
  assert.equal(choose({ ...walking, fight: true, paused: true }).piece, null);
});

test('changes are soft: 2 to 4 s, quicker only into the silence before a boss', () => {
  for (const state of [walking, { ...walking, fight: true }, raja(), raja({ phase: 'won' }), raja({ phase: 'lost' }), raja({ form: 2 })]) {
    const { fade } = choose(state);
    assert.ok(fade >= 2 && fade <= 4, `${fade}`);
  }
  assert.ok(choose(raja({ phase: 'before', age: 0, quiet: 4 })).fade <= 1.5);
});

test('every boss and every region of the game has its music', () => {
  for (const id of ['raja', ...REGIONS.map((region) => region.id)]) assert.ok(themeOf(id), id);
  for (const { id } of REGIONS) assert.ok(PIECES[`walk-${id}`], `walk-${id}`);
  for (const name of ['book', 'walk-day', 'walk-evening', 'walk-night', 'fight', 'won', 'lost']) assert.ok(PIECES[name], name);
});

test('every theme grows with the forms: more in each step, nothing that was there is lost', () => {
  for (const id of ['raja', ...REGIONS.map((region) => region.id)]) {
    const step = (more) => levels({ ...walking, fight: true, boss: { id, phase: 'fight', form: 1, forms: 2, life: 1, ...more } });
    const all = [step(), step({ form: 2, life: 0.5 }), step({ form: 2, life: 0.2 })];
    const sum = all.map((one) => Object.values(one).reduce((a, b) => a + b, 0));
    assert.ok(sum[0] < sum[1] && sum[1] < sum[2], `${id}: ${sum}`);
  }
});

test('a recorded theme: soft first, then full with drums, then choir and brass', () => {
  assert.deepEqual(levels(recorded()), { soft: 1, full: 0, beat: 0, choir: 0 });
  assert.deepEqual(levels(recorded({ form: 2, life: 0.5 })), { soft: 0, full: 1, beat: 1, choir: 0 });
  assert.deepEqual(levels(recorded({ form: 2, life: 0.2 })), { soft: 0, full: 1, beat: 1, choir: 1 });
  assert.deepEqual(levels(recorded({ phase: 'lastBlow', form: 2, life: 0 })), { soft: 0.45, full: 0, beat: 0, choir: 0 });
});

test('the entries keep the rules of the list', () => {
  assert.deepEqual(checkList({ music: entriesOf(PIECES) }), []);
  const filed = entriesOf(PIECES);
  assert.equal(filed['music:walk-day:all'].stream, true);
  // a streamed file has a hole where it goes round: what is heard over its end is unpacked whole
  for (const [name, piece] of Object.entries(PIECES)) {
    if (piece.loops) assert.ok(!filed[entryName(name, 'all')].stream, name);
  }
  assert.ok(PIECES['walk-goddess'].loops && PIECES.book.loops);
  assert.deepEqual(filed['music:boss-dragons:soft'].files, filed['music:boss-dragons:full'].files);
  assert.ok(filed['music:boss-dragons:soft'].lowpass < 2000 && !filed['music:boss-dragons:full'].lowpass);
  assert.ok(!filed['music:boss-dragons:full'].stream, 'layers are decoded, else they would not keep time');
  assert.ok(filed['music:boss-dragons:beat'].recipe && filed['music:boss-dragons:choir'].recipe);
  assert.ok(SOUNDS.heartbeat && SOUNDS['music:boss-raja:choir']);
});

test('all music is at most 32 MB, the tune of the book at most 2.5 MB, and no file has changed since it was measured', () => {
  let size = 0;
  for (const [name, piece] of Object.entries(PIECES)) {
    if (!piece.files) continue;
    assert.ok(existsSync(FOLDER + piece.files), name);
    assert.equal(statSync(FOLDER + piece.files).size, piece.bytes, `${name}: measure it again`);
  }
  for (const file of readdirSync(FOLDER)) size += statSync(FOLDER + file).size;
  assert.ok(size <= 32e6, `${size}`);
  assert.ok(PIECES.book.bytes <= 2.5e6);
});

test('all pieces are equally loud, within 2 dB', () => {
  // recorded: measured when cut (lufs in the list); made in code: measured here
  for (const [name, piece] of Object.entries(PIECES)) {
    let lufs = piece.lufs;
    if (!piece.files) {
      const made = render(piece.made, { bpm: piece.bpm });
      const all = Object.values(made.layers);
      const whole = [0, 1].map((side) => Float32Array.from(all[0][side], (_, i) => all.reduce((sum, layer) => sum + layer[side][i], 0)));
      lufs = loudnessOf(whole, made.rate);
    }
    assert.ok(Math.abs(lufs - LOUD) <= 2.001, `${name}: ${lufs}`);
  }
});

test('what is added to a recording is as long as it, stays behind it and goes in its beat', () => {
  for (const [name, piece] of Object.entries(PIECES)) {
    if (piece.made !== 'over') continue;
    assert.ok(piece.onBeat >= 2, name);
    assert.equal(piece.data.chords.split(' ').length, Math.round((piece.data.seconds * piece.data.bpm) / 240), name);
    const made = render('over', piece.data);
    assert.deepEqual(Object.keys(made.layers), ['beat', 'choir']);
    const [drums] = made.layers.beat;
    assert.equal(drums.length, Math.round(piece.data.seconds * made.rate), name);
    // the strokes are strongest where the beats are
    const beat = (60 / piece.data.bpm) * made.rate;
    const level = (off) => {
      let sum = 0;
      for (let n = 0; n + 1 < drums.length / beat; n += 4) for (let i = 0; i < 1600; i++) sum += Math.abs(drums[Math.round((n + off) * beat) + i] ?? 0);
      return sum;
    };
    assert.ok(level(0) > 1.5 * level(-0.12), name);
  }
});

// The player, with a silent Web Audio; pieces in code are already made, files "load" at once
function make() {
  const audio = fakeAudio();
  const fetched = [];
  const elements = [];
  const sound = createSound({
    context: audio.make, target: audio.window, page: audio.page,
    load: async (url) => { fetched.push(url); return { seconds: 1 }; },
    media: (url) => {
      const element = { url, play: async () => {}, pause() {} };
      elements.push(element);
      return element;
    },
  });
  audio.click();
  audio.context.currentTime = 1;
  const bank = () => ({ rate: 8000, layers: { strings: null, drums: null, choir: null, all: null, beat: null } });
  const ready = async (name, piece) => {
    const layers = layersOf(piece).filter((layer) => !isFile(piece, layer));
    BANK.set(name, { ...bank(), layers: Object.fromEntries(layers.map((layer) => [layer, [new Float32Array(8000), new Float32Array(8000)]])) });
  };
  BANK.clear();
  let state = walking;
  const music = createMusic({ sound, listen: () => state, render: ready, random: () => 0 });
  const run = async (next, seconds = 0.1) => {
    state = next;
    for (let t = 0; t < seconds - 1e-9; t += 0.1) {
      audio.context.currentTime += 0.1;
      sound.update();
      music.update();
      await new Promise(setImmediate);
    }
  };
  // Every buffer and every streamed file that was ever started
  const started = () => [...audio.context.nodes.filter((n) => n.kind === 'buffer' && n.startedAt !== null), ...elements];
  return { audio, sound, music, run, started, fetched, elements };
}

test('no piece starts anew between forms, and the layers start together', async () => {
  for (const [state, piece, layers] of [[raja, 'boss-raja', 3], [recorded, 'boss-dragons', 4]]) {
    const { run, started, music } = make();
    await run(state(), 2);
    const first = started();
    assert.equal(first.length, layers, piece);
    assert.equal(new Set(first.map((n) => n.startedAt)).size, 1, piece);
    await run(state({ phase: 'changing', form: 2, life: 0.5 }), 4);
    await run(state({ form: 2, life: 0.4 }), 20);
    await run(state({ form: 2, life: 0.1 }), 20);
    await run({ ...state({ form: 2, life: 0.1 }), paused: true }, 3);
    await run(state({ form: 2, life: 0.1 }), 3);
    assert.equal(started().length, layers, piece);
    assert.deepEqual(music.playing, [piece]);
  }
});

test('before the game begins only the tune of the book is fetched', async () => {
  const { run, fetched, elements, music } = make();
  await run({ ...walking, menu: true, near: 'dragons' }, 2);
  assert.deepEqual(music.playing, ['book']);
  assert.deepEqual(elements, []);
  assert.deepEqual(fetched, ['/sounds/music/book.ogg']);
});

test('the theme of a region is fetched when she comes near, and let go when she is far for long', async () => {
  const { run, fetched } = make();
  await run(walking, 1);
  assert.ok(!fetched.some((url) => url.includes('boss-')));
  await run({ ...walking, near: 'dragons' }, 1);
  assert.equal(fetched.filter((url) => url.endsWith('boss-dragons.ogg')).length, 1);
  await run(walking, 40);
  assert.ok(!BANK.has('boss-dragons'));
  await run({ ...walking, near: 'dragons' }, 1);
  assert.equal(fetched.filter((url) => url.endsWith('boss-dragons.ogg')).length, 2);
});

test('nothing plays twice: a piece wanted again while it fades goes on', async () => {
  const { run, started, music } = make();
  await run(walking, 2);
  assert.equal(started().length, 1);
  await run({ ...walking, fight: true }, 1);
  await run(walking, 5);
  assert.equal(started().length, 2); // walk once, fight once
  assert.deepEqual(music.playing, ['walk-day']);
});

test('walking pieces rest for one to three minutes, and then comes the next of the day', async () => {
  const { run, started, music } = make();
  await run(walking, 2);
  await run(walking, PIECES['walk-day'].long - 10);
  await run(walking, 20);
  assert.deepEqual(music.playing, []);
  await run(walking, 30);
  assert.deepEqual(music.playing, []);
  await run(walking, 40);
  assert.deepEqual(music.playing, ['walk-day-2']);
  assert.equal(started().length, 2);
});

test('the silence before a boss, the theme, the ending once, then nature for a while', async () => {
  const { run, started, music } = make();
  await run(walking, 2);
  await run(raja({ phase: 'before', age: 0, quiet: 4 }), 3);
  assert.deepEqual(music.playing, []);
  await run(raja(), 5);
  await run(raja({ phase: 'won' }), 8);
  assert.deepEqual(music.playing, ['won']);
  const count = started().length;
  await run(walking, 10);
  assert.deepEqual(music.playing, []);
  assert.equal(started().length, count);
});

test('a heartbeat while her life is low', async () => {
  const { run, music, sound } = make();
  await run(raja(), 1);
  const before = sound.count;
  await run({ ...raja(), life: 10 }, 1);
  assert.equal(sound.count, before + 1);
  assert.ok(music.heart);
  await run(raja(), 2);
  assert.equal(sound.count, before);
});

test('the listener hears from the game: before, won by the last blow, lost by a fall', () => {
  let heard = null;
  let clock = 0;
  const fight = { isOn: false, hasFallen: false, life: 100 };
  const combat = { fight };
  const listen = createListener({
    pause: { isPlaying: true, isOpen: false, now: () => clock }, day: { time: 'evening' }, player: { feet: { x: 0, y: 0, z: 0 } },
    combat, story: { talk: { shown: null } }, raja: { get heard() { return heard; } }, bosses: { heard: null },
  });
  assert.equal(listen().boss, null);
  assert.equal(listen().time, 'evening');
  Object.assign(fight, { isOn: true });
  heard = { id: 'raja', entrance: { age: 1, quiet: 4 }, form: 1, forms: 2, life: 1, end: null };
  assert.equal(listen().boss.phase, 'before');
  heard = { ...heard, entrance: null };
  assert.equal(listen().boss.phase, 'fight');
  heard = { ...heard, end: 1 };
  assert.equal(listen().boss.phase, 'lastBlow');
  heard = { ...heard, end: 4 };
  assert.equal(listen().boss.phase, 'won');
  clock += 20;
  assert.equal(listen().boss.phase, 'spent'); // he still kneels, but the ending has been played
  assert.equal(choose(listen()).piece, null);
  // In the last picture he is gone and the fight not yet over: no drums of a small fight
  heard = null;
  combat.boss = { isAlive: false };
  assert.equal(listen().fight, false);
  delete combat.boss;
  assert.equal(listen().boss, null);

  heard = { id: 'raja', entrance: null, form: 1, forms: 2, life: 1, end: null };
  listen();
  heard = null;
  Object.assign(fight, { isOn: false, hasFallen: true, life: 0 });
  assert.equal(listen().boss.phase, 'lost');
  clock += 20;
  fight.hasFallen = false;
  assert.equal(listen().boss, null);
});

for (const name of ['boss-raja', 'boss-goddess', 'boss-stone-giant']) test(`the theme in code of ${name}: about a minute, three layers, soft seam, never past the limit`, () => {
  const made = render(PIECES[name].made, PIECES[name]);
  assert.deepEqual(Object.keys(made.layers), ['strings', 'drums', 'choir']);
  const [first] = made.layers.strings;
  const seconds = first.length / made.rate;
  assert.ok(seconds > 50 && seconds < 75, `${seconds}`);
  let peak = 0;
  for (const channel of [0, 1]) {
    for (let i = 0; i < first.length; i++) {
      peak = Math.max(peak, Math.abs(made.layers.strings[channel][i] + made.layers.drums[channel][i] + made.layers.choir[channel][i]));
    }
  }
  assert.ok(peak > 0.4 && peak <= 0.92, `${peak}`);
  for (const [name, channels] of Object.entries(made.layers)) {
    for (const data of channels) {
      assert.equal(data.length, first.length, name);
      let steepest = 0;
      for (let i = 1; i < data.length; i++) steepest = Math.max(steepest, Math.abs(data[i] - data[i - 1]));
      assert.ok(Math.abs(data[0] - data[data.length - 1]) <= steepest, `${name}: a click at the seam`);
      assert.ok(data.some((v) => Math.abs(v) > 0.02), `${name} is silent`);
    }
  }
});
