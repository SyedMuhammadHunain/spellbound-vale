import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HINT } from '../src/demon-rani-words.js';
import { REGIONS } from '../src/region-list.js';
import { checkList, PARTS, SOUNDS } from '../src/sound-list.js';
import { createSound } from '../src/sound.js';
import { PEOPLE_NAMES } from '../src/story.js';
import { GIRL, speakerOf, VOICES } from '../src/sounds/people.js';
import { babble, createVoices } from '../src/voices.js';
import { fakeAudio } from './web-audio.js';

// Every fight of the game with somebody in it: the files that write an entrance
async function bosses() {
  const src = new URL('../src/', import.meta.url);
  const found = new Set(['raja']); // he has no BOSS, his words are in words.js
  for (const file of readdirSync(src).filter((name) => name.endsWith('.js'))) {
    if (!file.endsWith('-boss.js') && !/entrance:\s*\{/.test(readFileSync(new URL(file, src), 'utf8'))) continue;
    for (const one of Object.values(await import(new URL(file, src)))) {
      if (one?.id && one.entrance && one.forms) [...(one.before ?? []), one].forEach((boss) => found.add(boss.id));
    }
  }
  return [...found];
}

test('everybody who speaks has a voice', async () => {
  const fights = await bosses();
  assert.ok(fights.length >= 10, `only ${fights}`);
  const speakers = [...Object.keys(PEOPLE_NAMES), ...REGIONS.flatMap((region) => Object.keys(region.people ?? {})), ...fights];
  assert.deepEqual(speakers.filter((id) => !VOICES[speakerOf(id)]), []);
  for (const id of speakers.map(speakerOf)) {
    for (const what of ['a', 'e', 'i', 'o', 'u', 'hm', 'laugh', 'sigh', 'cheer', 'scream']) assert.ok(SOUNDS[`voice-${id}-${what}`], `${id} ${what}`);
  }
  assert.deepEqual(checkList(PARTS), []);
});

test('no two people have the same voice', () => {
  const all = Object.entries(VOICES).map(([id, v]) => [id, v]);
  for (const [i, [id, a]] of all.entries()) {
    for (const [other, b] of all.slice(i + 1)) {
      const apart = Math.abs(a.pitch / b.pitch - 1) + Math.abs(a.pace / b.pace - 1) + Math.abs(a.size - b.size) + Math.abs(a.rough - b.rough) + Math.abs(a.breath - b.breath);
      assert.ok(apart >= 0.08, `${id} sounds like ${other}: ${apart.toFixed(3)}`);
    }
  }
});

test('the characters of the spec', () => {
  const { orrud, aurelle, 'goblin-king': gobbo, 'demon-rani': rani } = VOICES;
  for (const [id, v] of Object.entries(VOICES)) {
    if (id === 'orrud') continue;
    assert.ok(orrud.pitch < v.pitch && orrud.pace < v.pace, `Orrud is deeper and slower than ${id}`);
  }
  assert.ok(gobbo.rough >= 0.7);
  assert.equal(aurelle.rough, 0);
  assert.ok(rani.breath <= 0.1, 'no breathy whisper: she is never seductive');
});

const times = (plan) => plan.map((s) => s.t);
const plain = VOICES.pim;

test('the babble follows the letters, rests at the stops, and the tune follows the sentence', () => {
  const short = babble('Come here now', plain);
  const long = babble('Come here now and look at the old clock tower with me', plain);
  assert.equal(short.length, 3);
  assert.ok(long.at(-1).t > short.at(-1).t * 3);
  const gap = (text) => { const [a, b] = times(babble(text, plain)); return b - a; };
  assert.ok(gap('so, so') > gap('so so') + 0.1, 'a comma');
  assert.ok(gap('so. so') > gap('so, so') + 0.08, 'a full stop');
  const tune = (text) => babble(text, plain).map((s) => s.pitch);
  assert.ok(tune('Will you go there?').at(-1) > 1.2);
  assert.ok(tune('You will go there.').at(-1) < 1);
  assert.ok(tune('You will go there!')[0] > tune('You will go there.')[0]);
  assert.ok(babble('Run!', plain)[0].loud > babble('Run.', plain)[0].loud);
});

test('glad, sad and afraid sound different', () => {
  const of = (mood) => babble('I saw it over the hill today.', plain, mood);
  const [calm, glad, sad, afraid] = [undefined, 'glad', 'sad', 'afraid'].map(of);
  assert.ok(glad[0].pitch > calm[0].pitch && sad[0].pitch < calm[0].pitch && afraid[0].pitch > glad[0].pitch);
  assert.ok(sad.at(-1).t > calm.at(-1).t && afraid.at(-1).t < calm.at(-1).t);
});

function make({ random = () => 0 } = {}) {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  const played = [];
  const spy = Object.create(sound, { now: { get: () => sound.now } });
  spy.play = (name, options) => {
    const handle = sound.play(name, options);
    if (handle) {
      const note = { name, at: audio.context.currentTime + (options?.delay ?? 0), stopped: false };
      const stop = handle.stop;
      handle.stop = (fade) => { note.stopped = true; stop(fade); };
      played.push(note);
    }
    return handle;
  };
  let shown = null;
  const person = { id: 'pim', x: 0, y: 0, z: 0, feels: null, gesture: null, mode: 'work', isNear: true, mood: 'calm' };
  const people = { list: [person], by: { pim: person } };
  const girl = { reactions: { now: { name: null } } };
  const player = { flightMode: 'walk', velocity: { length: () => 0 } };
  const voices = createVoices({ sound: spy, shown: () => shown, people, girl: () => girl, player, random });
  const run = (seconds, state) => {
    for (let t = 0; t < seconds; t += 0.05) {
      audio.context.currentTime += 0.05;
      sound.update();
      voices.update(state);
    }
  };
  return { voices, sound, run, played, person, people, girl, player, show(text, id = 'pim') { shown = text && { id, text }; } };
}
const syllables = (played, id) => played.filter((p) => new RegExp(`^voice-${id}-[aeiou]$`).test(p.name));
const TEXT = 'The wind took my hat. My good one, with the feather!';

test('the babble starts with the text and ends with it', () => {
  const { run, played, show, voices } = make();
  show(TEXT);
  run(0.6);
  assert.ok(syllables(played, 'pim').length > 0);
  assert.ok(voices.speaking);
  run(8);
  const count = syllables(played, 'pim').length;
  assert.equal(count, babble(TEXT, VOICES.pim).length);
  assert.equal(voices.speaking, false);
  run(3);
  assert.equal(syllables(played, 'pim').length, count, 'and it does not begin again');
});

for (const [name, then] of [['skipped', 'Now it sits on the tower.'], ['closed', null]]) {
  test(`the text is ${name}: the old babble stops at once`, () => {
    const { run, played, show } = make();
    show(TEXT);
    run(1.2);
    const before = [...played];
    show(then);
    run(0.05);
    const waiting = before.filter((p) => p.at > 1.25);
    assert.ok(waiting.every((p) => p.stopped), 'what was not yet heard is taken back');
    const count = played.length;
    run(6);
    if (!then) assert.equal(played.length, count);
    else assert.equal(syllables(played, 'pim').length - syllables(before, 'pim').length, babble(then, VOICES.pim).length);
  });
}

test('the book open stops it, and nothing begins anew when it closes', () => {
  const { run, played, show } = make();
  show(TEXT);
  run(1);
  run(0.2, { isOpen: true });
  const count = played.length;
  run(5);
  assert.equal(played.length, count);
});

test('the girl: a sound at no more than every third cast', () => {
  for (const random of [() => 0, Math.random]) {
    const { voices, played, run } = make({ random });
    const heard = [];
    for (let i = 0; i < 60; i++) {
      const before = played.length;
      voices.cast();
      run(1);
      if (played.length > before) heard.push(i);
    }
    assert.ok(heard.length > 0 && heard.length <= 20);
    assert.ok(heard.every((cast, i) => i === 0 || cast - heard[i - 1] >= 3), heard.join(' '));
  }
});

test('she is heard when hurt, when she dances and when she flies fast, not all the time', () => {
  const { voices, played, run, girl, player } = make();
  const count = (name) => played.filter((p) => p.name === name).length;
  voices.hurt();
  voices.hurt();
  assert.equal(count('girl-hurt'), 1);
  girl.reactions.now.name = 'dance';
  run(2);
  assert.equal(count('girl-laugh'), 1);
  girl.reactions.now.name = null;
  run(30);
  player.flightMode = 'broom';
  player.velocity = { length: () => 35 };
  run(5);
  assert.equal(count('girl-laugh'), 2);
  assert.equal(GIRL.pitch > 260, true);
});

test('small sounds: hm at a talk, a cheer of a dancing crowd, a scream of a goblin that runs', () => {
  const { voices, played, run, show, person, people } = make();
  show('Hello there.');
  run(0.1);
  assert.equal(played[0].name, 'voice-pim-hm');
  show(null);
  for (let i = 0; i < 3; i++) people.list.push({ ...person, id: `x${i}`, gesture: null });
  run(0.1);
  for (const one of people.list) one.gesture = 'cheer';
  run(0.1);
  assert.equal(played.filter((p) => p.name === 'crowd-cheer').length, 1);
  const goblin = { state: 'home', at: { x: 2, y: 0, z: 0 } };
  voices.watch('goblins', [goblin]);
  run(0.1);
  goblin.state = 'scatter';
  run(0.1);
  assert.equal(played.filter((p) => p.name === 'voice-goblin-scream').length, 1);
  run(2);
  goblin.state = 'hiding'; // had enough: creature-sounds.js says its end, one voice is enough
  run(0.1);
  assert.equal(played.filter((p) => p.name === 'voice-goblin-scream').length, 1);
});

test('a boss is heard with his own lines, and not with what the story tells', () => {
  const { voices, played, run } = make();
  voices.speak('beast-people', 'From every hill the wolves howl.', 4);
  voices.speak('demon-rani', HINT.cut, 6);
  voices.speak('stone-giant', 'The hill is breathing... it stands up!', 3);
  run(5);
  assert.equal(played.length, 0);
  voices.speak('goddess', 'Enough of morning.', 3);
  run(4);
  assert.ok(syllables(played, 'aurelle').length > 2);
  voices.speak('dragons', 'This sky is mine.', 3);
  run(0.2);
  voices.speak('dragons', '');
  const count = played.length;
  run(4);
  assert.equal(played.length, count, 'skipped');
});

test('words of somebody that stand in the line at the bottom', () => {
  const { voices, played, run } = make();
  voices.heard('One war drum is quiet. (1 of 3)', 3);
  run(2);
  assert.equal(played.length, 0);
  voices.heard('Snib: I will keep the drum for you.', 4);
  run(4);
  assert.ok(syllables(played, 'goblin-king-snib').length > 2);
  voices.heard('Are you the Queen now?', 6);
  run(4);
  assert.ok(syllables(played, 'goblin-king').length > 2);
});

test('the lines of the King that voices.js knows are the ones of his scene', async () => {
  const { WORDS } = await import('../src/goblin-king-scenes.js');
  assert.deepEqual(VOICES['goblin-king'].says, [WORDS.last, WORDS.queen]);
});
