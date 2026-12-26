import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choose, createListener, createMusic, themeOf, MISSING } from '../src/music.js';
import { PIECES, entriesOf, layersOf, BANK } from '../src/sounds/music.js';
import { render } from '../src/music-synth.js';
import { REGIONS } from '../src/region-list.js';
import { checkList, SOUNDS } from '../src/sound-list.js';
import { createSound } from '../src/sound.js';
import { fakeAudio } from './web-audio.js';

const walking = { region: null, time: 'day', life: 100 };
const raja = (more = {}) => ({ ...walking, fight: true, boss: { id: 'raja', phase: 'fight', form: 1, forms: 2, life: 1, ...more } });
const levels = (state) => choose(state).layers;

test('every state gives the right music', () => {
  assert.equal(choose({ ...walking, menu: true }).piece, 'walk');
  assert.equal(choose(walking).piece, 'walk');
  assert.ok(choose(walking).rests);
  assert.equal(choose({ ...walking, time: 'night', region: 'dragons' }).piece, 'walk');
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

test('every boss has a theme or is named as still missing', () => {
  for (const id of ['raja', ...REGIONS.map((region) => region.id)]) {
    assert.ok(Boolean(themeOf(id)) !== MISSING.includes(id), id);
  }
  assert.ok(themeOf('raja'));
});

test('the entries keep the rules of the list, and a recorded file takes one line', () => {
  assert.deepEqual(checkList({ music: entriesOf(PIECES) }), []);
  const filed = entriesOf({ 'walk-day': { files: 'walk-day.ogg', bpm: 80, long: 150 }, 'boss-x': { files: { strings: 'a.ogg', drums: 'b.ogg' }, bpm: 76 } });
  assert.deepEqual(checkList({ music: filed }), []);
  assert.equal(filed['music:walk-day:all'].stream, true);
  assert.equal(filed['music:boss-x:drums'].files[0], 'b.ogg');
  assert.ok(SOUNDS.heartbeat && SOUNDS['music:boss-raja:choir']);
});

// The player, with a silent Web Audio and pieces that are already made
function make() {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  audio.context.currentTime = 1;
  for (const [name, piece] of Object.entries(PIECES)) {
    BANK.set(name, { rate: 8000, layers: Object.fromEntries(layersOf(piece).map((layer) => [layer, [new Float32Array(8000), new Float32Array(8000)]])) });
  }
  let state = walking;
  const music = createMusic({ sound, listen: () => state, render: async () => {}, random: () => 0 });
  const run = (next, seconds = 0.1) => {
    state = next;
    for (let t = 0; t < seconds - 1e-9; t += 0.1) {
      audio.context.currentTime += 0.1;
      sound.update();
      music.update();
    }
  };
  // Every buffer that was ever started, and those that still sound
  const started = () => audio.context.nodes.filter((n) => n.kind === 'buffer' && n.startedAt !== null);
  return { audio, sound, music, run, started };
}

test('no piece starts anew between forms, and the layers start together', () => {
  const { run, started, music } = make();
  run(raja(), 2);
  const first = started();
  assert.equal(first.length, 3);
  assert.equal(new Set(first.map((n) => n.startedAt)).size, 1);
  run(raja({ phase: 'changing', form: 2, life: 0.5 }), 4);
  run(raja({ form: 2, life: 0.4 }), 20);
  run(raja({ form: 2, life: 0.1 }), 20);
  run({ ...raja({ form: 2, life: 0.1 }), paused: true }, 3);
  run(raja({ form: 2, life: 0.1 }), 3);
  assert.equal(started().length, 3);
  assert.deepEqual(music.playing, ['boss-raja']);
});

test('nothing plays twice: a piece wanted again while it fades goes on', () => {
  const { run, started, audio, music } = make();
  run(walking, 2);
  assert.equal(started().length, 1);
  run({ ...walking, fight: true }, 1);
  run(walking, 5);
  assert.equal(started().length, 2); // walk once, fight once
  assert.deepEqual(music.playing, ['walk']);
  assert.equal(audio.playing().length, 1);
});

test('walking pieces rest for one to three minutes', () => {
  const { run, started, music } = make();
  run(walking, 2);
  run(walking, PIECES.walk.long * PIECES.walk.plays - 10);
  run(walking, 20);
  assert.deepEqual(music.playing, []);
  run(walking, 30);
  assert.deepEqual(music.playing, []);
  run(walking, 200);
  assert.ok(started().length >= 2);
});

test('the silence before a boss, the theme, the ending once, then nature for a while', () => {
  const { run, started, music, audio } = make();
  run(walking, 2);
  run(raja({ phase: 'before', age: 0, quiet: 4 }), 3);
  assert.deepEqual(music.playing, []);
  assert.equal(audio.playing().length, 0);
  run(raja(), 5);
  run(raja({ phase: 'won' }), 8);
  assert.deepEqual(music.playing, ['won']);
  const count = started().length;
  run(walking, 10);
  assert.deepEqual(music.playing, []);
  assert.equal(started().length, count);
});

test('a heartbeat while her life is low', () => {
  const { run, music, sound } = make();
  run(raja(), 1);
  const before = sound.count;
  run({ ...raja(), life: 10 }, 1);
  assert.equal(sound.count, before + 1);
  assert.ok(music.heart);
  run(raja(), 2);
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

test('the theme of the Raja: about a minute, three layers, soft seam, never past the limit', () => {
  const made = render('raja', PIECES['boss-raja']);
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
