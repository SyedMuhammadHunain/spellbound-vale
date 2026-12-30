import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkList, checkSound, PARTS, SOUNDS } from '../src/sound-list.js';
import { createSound, MOST } from '../src/sound.js';
import { fakeAudio, reaches } from './web-audio.js';

const beep = [{ wave: 'sine', freq: 440, dur: 0.5 }];
const LIST = {
  beep: { group: 'sounds', recipe: beep, reach: 50 },
  many: { group: 'sounds', recipe: beep, reach: 50, most: 100 },
  step: { group: 'sounds', recipe: beep, rank: 'small', reach: 50 },
  roar: { group: 'voices', recipe: beep, rank: 'big', reach: 200 },
  warning: { group: 'sounds', recipe: beep, rank: 'always', reach: 200 },
  hum: { group: 'sounds', recipe: [{ wave: 'noise' }], loop: true, reach: 30 },
  drums: { group: 'music', recipe: [{ wave: 'sine', freq: 60 }], loop: true, rank: 'always' },
  page: { group: 'sounds', recipe: beep, ui: true },
  file: { group: 'sounds', files: ['a.ogg', 'b.ogg', 'c.ogg'] },
  theme: { group: 'music', files: ['theme.ogg'], stream: true, loop: true },
};

function make(options = {}) {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page, list: LIST, ...options });
  return { audio, sound, later: (seconds) => { audio.context.currentTime += seconds; sound.update(); } };
}
function ready(options) {
  const made = make(options);
  made.audio.click();
  return made;
}
const origin = { x: 0, y: 0, z: 0 };

test('silent until the first click or key, and no context before it', () => {
  const { audio, sound } = make();
  assert.equal(sound.play('beep'), null);
  sound.update();
  assert.equal(audio.made, 0);
  audio.window.tell('keydown', { code: 'Escape', isTrusted: true }); // the browser does not count it
  audio.window.tell('pointerdown', { isTrusted: false });
  assert.equal(audio.made, 0);
  audio.window.tell('keydown', { code: 'KeyW', isTrusted: true });
  audio.click();
  assert.equal(audio.made, 1);
  assert.ok(sound.play('beep').isOn);
  assert.equal(audio.playing().length, 1);
});

test('a loop asked for before the first click begins after it', () => {
  const { audio, sound } = make();
  const hum = sound.loop('hum');
  assert.equal(hum.isOn, false);
  audio.click();
  sound.update();
  assert.ok(hum.isOn);
});

test('every sound goes through the limiter', () => {
  const { audio, sound } = ready();
  sound.play('beep');
  const { nodes, destination } = audio.context;
  const [limiter] = nodes.filter((n) => n.kind === 'compressor');
  const [shaper] = nodes.filter((n) => n.kind === 'shaper');
  assert.ok(reaches(audio.playing()[0], limiter));
  assert.ok(reaches(limiter, shaper) && reaches(shaper, destination));
  assert.ok(Math.max(...shaper.curve.map(Math.abs)) < 1, 'never above the limit');
});

test('at most 32 at once: near and important ones win', () => {
  const { audio, sound } = ready();
  const far = [];
  for (let i = 0; i < MOST; i++) far.push(sound.play('many', { at: { x: 0, y: 0, z: -40 - i * 0.1 }, merge: false }));
  assert.equal(far.filter((v) => v?.isOn).length, MOST);
  assert.equal(audio.playing().length, MOST);
  assert.equal(sound.play('step', { at: { x: 0, y: 0, z: -49 } }), null, 'small and far is left out');
  const near = sound.play('many', { at: { x: 0, y: 0, z: -1 }, merge: false });
  assert.ok(near.isOn);
  assert.equal(far.at(-1).isOn, false, 'the farthest has gone');
  assert.ok(sound.play('roar', { at: { x: 0, y: 0, z: -60 } }).isOn, 'important though far');
  assert.equal(sound.count, MOST);
});

test('a boss warning and her own spell are never dropped', () => {
  const { sound } = ready();
  const warnings = [];
  for (let i = 0; i < MOST + 5; i++) warnings.push(sound.play('warning', { at: { x: 0, y: 0, z: -150 }, merge: false }));
  for (let i = 0; i < MOST; i++) sound.play('roar', { at: origin, merge: false });
  assert.ok(warnings.every((v) => v.isOn));
  assert.ok(sound.play('beep', { rank: 'always' }).isOn, 'the game can lift the rank of one call');
});

test('many equal sounds in one moment become one bigger one', () => {
  const { sound, later } = ready();
  const first = sound.play('beep', { at: { x: 0, y: 0, z: -10 } });
  const alone = first.level;
  for (let i = 0; i < 99; i++) assert.equal(sound.play('beep', { at: { x: 1, y: 0, z: -10 } }), first);
  assert.equal(sound.count, 1);
  assert.ok(first.level > alone * 1.5 && first.level < alone * 3);
  later(0.2);
  assert.notEqual(sound.play('beep', { at: { x: 0, y: 0, z: -10 } }), first, 'a later one is its own');
  assert.notEqual(sound.play('beep', { at: { x: 30, y: 0, z: 0 } }), first, 'one far off is its own');
});

test('one name has not more than a few voices: the oldest gives way', () => {
  const { sound, later } = ready();
  const all = [];
  for (let i = 0; i < 12; i++) { all.push(sound.play('beep')); later(0.07); }
  assert.ok(sound.count <= 6);
  assert.equal(all[0].isOn, false);
  assert.ok(all.at(-1).isOn);
});

test('a sound ends by itself and frees its place', () => {
  const { sound, later } = ready();
  const voice = sound.play('beep');
  later(2);
  assert.equal(voice.isOn, false);
  assert.equal(sound.count, 0);
});

test('side and distance are heard', () => {
  const { sound } = ready();
  sound.setListener(origin, 0); // looking to -z, so -x is on the left
  const left = sound.play('beep', { at: { x: -8, y: 0, z: 0 } });
  const right = sound.play('step', { at: { x: 8, y: 0, z: 0 } });
  assert.ok(left.pan < -0.5 && right.pan > 0.5);
  const near = sound.play('roar', { at: { x: 0, y: 0, z: -2 } });
  const far = sound.play('warning', { at: { x: 0, y: 0, z: -150 } });
  assert.equal(near.pan, 0);
  assert.ok(near.level > far.level && far.level > 0);
  assert.equal(sound.play('beep', { at: { x: 0, y: 0, z: -80 }, merge: false }), null, 'beyond its reach');
  sound.setListener(origin, Math.PI); // turned round
  sound.update();
  assert.ok(left.pan > 0.5);
});

test('a loop: change it, lose it far off, get it back, stop it softly', () => {
  const { audio, sound, later } = ready();
  const hum = sound.loop('hum', { at: { x: 0, y: 0, z: -5 } });
  assert.ok(hum.isOn);
  const full = hum.level;
  hum.set({ loud: 0.5 });
  assert.ok(Math.abs(hum.level - full / 2) < 1e-6);
  hum.set({ at: { x: -5, y: 0, z: 0 }, pitch: 2 });
  assert.ok(hum.pan < -0.5);
  assert.ok(audio.playing()[0].detune.value > 0);
  hum.set({ at: { x: 0, y: 0, z: -100 } });
  later(1);
  assert.equal(hum.isOn, false, 'too far to be heard: it takes no place');
  hum.set({ at: origin });
  later(0.1);
  assert.ok(hum.isOn);
  const source = audio.playing().at(-1); // the old one is still on its way out
  hum.stop(2);
  assert.ok(source.stoppedAt >= audio.context.currentTime + 2, 'it fades, it is not cut');
  later(3);
  assert.equal(hum.isOn, false);
  assert.equal(sound.count, 0);
});

test('a loop of rank always runs even when silent, so that layers stay in time', () => {
  const { sound } = ready();
  const drums = sound.loop('drums', { loud: 0 });
  assert.ok(drums.isOn);
  assert.equal(drums.level, 0);
});

test('variants: never the same twice in a row, and the pitch changes a little', async () => {
  const load = async (url) => ({ seconds: 1, url });
  const { sound, later, audio } = ready({ load });
  await sound.load(['file']);
  const urls = [], rates = [];
  for (let i = 0; i < 60; i++) {
    sound.play('file');
    const source = audio.playing().at(-1);
    urls.push(audio.context.nodes.filter((n) => n.kind === 'buffer').at(-1).buffer);
    rates.push(source.playbackRate.value);
    later(2);
  }
  assert.ok(urls.every((u, i) => u !== urls[i - 1]));
  assert.equal(new Set(urls).size, 3);
  assert.ok(new Set(rates).size > 10 && rates.every((r) => r > 0.9 && r < 1.1));
});

test('a file that is late or missing is silent and breaks nothing', async () => {
  let give;
  const late = ready({ load: () => new Promise((r) => { give = r; }) });
  assert.equal(late.sound.play('file'), null);
  await new Promise((r) => setImmediate(r));
  give({ seconds: 1 });
  const missing = ready({ load: async () => { throw new Error('404'); } });
  assert.equal(missing.sound.play('file'), null);
  await missing.sound.load(['file', 'no-such-sound']);
  assert.equal(missing.sound.play('file'), null);
  const broken = ready({ load: async () => ({}) }); // not a sound file
  await broken.sound.load(['file']);
  assert.equal(broken.sound.play('file'), null);
  assert.equal(late.sound.play('no-such-sound'), null);
});

test('a streamed piece plays through an element and rests while the page is hidden', () => {
  const elements = [];
  const media = (url) => {
    const element = { url, paused: true, ended: false, error: null, loop: false, play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; } };
    elements.push(element);
    return element;
  };
  const { audio, sound, later } = ready({ media });
  const theme = sound.loop('theme');
  assert.ok(theme.isOn);
  assert.equal(elements[0].url, '/sounds/theme.ogg');
  assert.ok(elements[0].loop && !elements[0].paused);
  audio.hide();
  assert.ok(elements[0].paused);
  audio.hide(false);
  assert.ok(!elements[0].paused);
  theme.stop(1);
  later(2);
  assert.ok(elements[0].paused);
});

test('silent while the page is hidden', () => {
  const { audio, sound } = ready();
  audio.hide();
  assert.equal(audio.context.state, 'suspended');
  assert.equal(sound.play('beep'), null);
  audio.click();
  assert.equal(audio.context.state, 'suspended', 'a click does not wake a hidden page');
  audio.hide(false);
  assert.equal(audio.context.state, 'running');
  assert.ok(sound.play('beep'));
});

test('three groups, on and off, pause, dull and echo', () => {
  const { audio, sound } = make();
  sound.setVolume('music', 30); // kept until there is sound
  audio.click();
  const { groups, out, echoIn, echoOut } = sound.graph();
  assert.ok(Math.abs(groups.music.volume.gain.value - 0.09) < 1e-9);
  assert.ok(Math.abs(groups.sounds.volume.gain.value - 0.64) < 1e-9);
  assert.ok(Math.abs(groups.voices.volume.gain.value - 0.49) < 1e-9);
  sound.setVolume('sounds', 0);
  assert.equal(groups.sounds.volume.gain.value, 0);
  sound.setOn(false);
  assert.equal(out.gain.value, 0);
  sound.setOn(true);
  assert.equal(out.gain.value, 1);

  sound.play('beep');
  const beeping = audio.playing().at(-1);
  sound.play('page');
  const turning = audio.playing().at(-1);
  sound.setPaused(true);
  assert.equal(groups.sounds.hush.gain.value, 0);
  assert.equal(groups.voices.hush.gain.value, 0);
  assert.equal(groups.music.hush.gain.value, 1, 'the soft music goes on');
  assert.ok(reaches(beeping, groups.sounds.hush));
  assert.ok(!reaches(turning, groups.sounds.hush) && reaches(turning, out), 'the book is heard in the pause');
  sound.setPaused(false);
  assert.equal(groups.sounds.hush.gain.value, 1);

  sound.setDull(1);
  assert.ok(groups.sounds.dull.frequency.value < 1000 && groups.music.dull.frequency.value > 15000);
  sound.setDull(1, ['music']);
  assert.ok(groups.music.dull.frequency.value < 1000);
  sound.setDull(0);
  assert.ok(groups.sounds.dull.frequency.value > 15000);

  assert.equal(echoIn.gain.value, 0);
  sound.setEcho(0.5);
  assert.equal(echoIn.gain.value, 0.5);
  assert.ok(reaches(groups.sounds.hush, echoIn) && reaches(echoOut, out));
});

test('with no Web Audio every call does nothing', async () => {
  for (const context of [() => null, () => { throw new Error('no'); }]) {
    const audio = fakeAudio();
    const sound = createSound({ context, target: audio.window, page: audio.page, list: LIST });
    audio.click();
    assert.equal(sound.play('beep'), null);
    const hum = sound.loop('hum');
    hum.set({ loud: 1 });
    sound.update(origin, 1);
    sound.setVolume('music', 5);
    sound.setOn(false);
    sound.setPaused(true);
    sound.setDull(1);
    sound.setEcho(1);
    await sound.load(['file']);
    hum.stop();
    audio.hide();
    assert.equal(sound.graph(), null);
  }
  const sound = createSound(); // no window, no document: in a test of the game
  assert.equal(sound.play('ui-button'), null);
});

test('a recipe that is wrong does not stop the game', (t) => {
  t.mock.method(console, 'warn', () => {});
  const { sound } = ready({ list: { bad: { group: 'sounds', recipe: () => { throw new Error('oh'); } } } });
  assert.equal(sound.play('bad'), null);
  assert.equal(sound.play('bad'), null);
  assert.equal(console.warn.mock.callCount(), 1);
  assert.equal(sound.count, 0);
});

test('checkSound says plainly what is wrong', () => {
  const good = { group: 'sounds', recipe: beep };
  assert.deepEqual(checkSound('a', good), []);
  const says = (entry, word) => assert.ok(checkSound('a', entry).some((w) => w.includes(word)), `${word}: ${checkSound('a', entry)}`);
  says({ ...good, group: 'noise' }, 'group');
  says({ group: 'sounds' }, 'files or a recipe');
  says({ ...good, files: ['a.ogg'] }, 'files or a recipe');
  says({ group: 'sounds', files: ['a.ogg', 'b.ogg'] }, 'three');
  says({ ...good, variants: 2 }, 'three');
  says({ ...good, loud: 3 }, 'loud');
  says({ ...good, reach: -1 }, 'reach');
  says({ ...good, rank: 'high' }, 'rank');
  says({ ...good, loudness: 1 }, 'loudness');
  says({ group: 'sounds', recipe: [{ wave: 'sin' }] }, 'wave');
  says({ group: 'sounds', recipe: [{ wave: 'sine', dur: 1 }] }, 'freq');
  says({ group: 'sounds', recipe: [{ wave: 'noise' }] }, 'dur');
  says({ group: 'sounds', files: ['a.ogg'], stream: true }, 'stream');
  assert.deepEqual(checkSound('a', { group: 'sounds', files: ['a.ogg'], once: true }), []);
});

test('the list is put together from parts, and all of it is right', () => {
  assert.deepEqual(checkList(PARTS), []);
  assert.deepEqual(Object.keys(PARTS), ['spells', 'nature', 'breaking', 'steps', 'people', 'town', 'creatures', 'bosses', 'book', 'music']);
  assert.ok(checkList({ one: { x: LIST.beep }, two: { x: LIST.beep } }).some((w) => w.includes('twice')));
  assert.ok(SOUNDS['ui-button']);
});

test('a sound of the list made in code plays', () => {
  const { audio, sound } = ready({ list: SOUNDS });
  assert.ok(sound.play('ui-start').isOn);
  assert.ok(audio.playing().length > 1);
});

test('a loop that is stopped while it still swells grows no louder: it fades from where it is', () => {
  const { audio, sound, later } = ready();
  const hum = sound.loop('hum', { fadeIn: 0.8 });
  later(0.2);
  const { gain } = audio.context.nodes.find((n) => n.gain?.events.some((e) => e.name === 'linearRampToValueAtTime')); // its fade
  const now = audio.context.currentTime;
  hum.stop(0.6);
  assert.ok(!gain.events.some((e) => e.at > now && e.name === 'linearRampToValueAtTime'), 'the swelling is called off');
  const held = gain.events.findLast((e) => e.name === 'setValueAtTime');
  assert.ok(held.at === now && Math.abs(held.value - 0.25) < 0.01, `held at ${held.value}`);
  assert.equal(gain.events.at(-1).value, 0);
});
