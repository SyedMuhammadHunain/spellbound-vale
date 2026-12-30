import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { airAt, createNature, MOST_LOOPS, WATERS } from '../src/nature.js';
import { DARK } from '../src/dark-places.js';
import { groundHeight } from '../src/ground.js';
import { REGIONS } from '../src/region-list.js';
import { checkList, PARTS, SOUNDS } from '../src/sound-list.js';
import { keepBed, makeBeds } from '../src/sounds/nature.js';
import { fakeContext } from './web-audio.js';

const place = (x, z, up = 0) => ({ x, y: groundHeight(x, z) + up, z });
const MEADOW = place(40, 60);
const here = (more = {}) => {
  const feet = more.feet ?? MEADOW;
  return { feet, head: { x: feet.x, y: feet.y + 1.5, z: feet.z }, time: 'day', rain: 0, snow: 0, storm: 0, wind: 0, fog: 0, flash: 0, isAway: false, underRoof: false, trees: 0.6, isBehindFall: false, ...more };
};
const loops = (h) => airAt(h).loops;
const calls = (h) => airAt(h).calls.map((call) => call.name);
const loud = (h, name) => loops(h)[name]?.loud ?? 0;

test('the list of nature is well made, and all it wants is in it', () => {
  assert.deepEqual(checkList(PARTS), []);
  for (const h of [here(), here({ time: 'night', rain: 1, storm: 1, underRoof: true }), here({ snow: 1, time: 'morning' })]) {
    for (const [name] of Object.entries(loops(h))) assert.ok(SOUNDS[name]?.loop, `${name} is a loop`);
    for (const name of calls(h)) assert.ok(SOUNDS[name], name);
  }
});

test('each hour has its own voices', () => {
  assert.ok(loud(here({ time: 'morning' }), 'birds') > loud(here(), 'birds'));
  assert.ok(loud(here(), 'birds') > 0 && loud(here(), 'wind-soft') > 0 && loud(here(), 'leaves') > 0);
  assert.equal(loud(here(), 'crickets'), 0);
  assert.ok(loud(here({ time: 'evening' }), 'crickets') > 0);
  assert.equal(loud(here({ time: 'night' }), 'birds'), 0);
  assert.ok(calls(here({ time: 'night' })).includes('owl') && !calls(here()).includes('owl'));
  assert.ok(calls(here({ time: 'morning' })).includes('chirp'));
  const atPond = place(-15, 24);
  assert.ok(loud(here({ time: 'night', feet: atPond }), 'frogs') > 0);
  assert.equal(loud(here({ feet: atPond }), 'frogs'), 0);
});

test('rain: light and heavy, under a roof, on water and on leaves', () => {
  const light = here({ rain: 1, trees: 0 });
  const heavy = here({ rain: 1, storm: 1, wind: 1, trees: 0 });
  assert.ok(loud(light, 'rain-light') > 0.4 && loud(light, 'rain-heavy') === 0);
  assert.ok(loud(heavy, 'rain-heavy') > 0.6 && loud(heavy, 'wind-strong') > loud(light, 'wind-strong'));
  const roof = here({ rain: 1, underRoof: true, trees: 0 });
  assert.ok(loud(roof, 'rain-roof') > 0 && loud(roof, 'rain-light') < loud(light, 'rain-light') / 2);
  assert.equal(loud(light, 'rain-roof'), 0);
  assert.ok(loud(here({ rain: 1, trees: 1 }), 'rain-leaves') > 0);
  assert.equal(loud(light, 'rain-leaves'), 0);
  assert.ok(loud(here({ rain: 1, feet: place(95, -80) }), 'rain-water') > 0, 'by the lake');
  assert.equal(loud(light, 'rain-water'), 0);
  assert.ok(loud(light, 'birds') < loud(here(), 'birds') / 3, 'birds are quiet in the rain');
});

test('snow and fog make the world hushed', () => {
  for (const hush of [{ snow: 1 }, { fog: 1 }]) {
    for (const name of ['birds', 'leaves']) assert.ok(loud(here(hush), name) < loud(here(), name) * 0.7, `${name} ${Object.keys(hush)}`);
  }
  assert.ok(loud(here({ snow: 1 }), 'snow-hush') > 0);
});

test('every water sounds at its own place, and the river at its nearest point', () => {
  const near = (at, side = 6) => here({ feet: place(at.x + side, at.z) });
  for (const [name, at] of [['fountain', WATERS.fountain], ['fall-big', WATERS.bigFall], ['fall-small', WATERS.smallFalls[0]]]) {
    const one = loops(near(at))[name];
    assert.ok(one, name);
    assert.ok(Math.hypot(one.at.x - at.x, one.at.z - at.z) < 0.1, `${name} at its place`);
    assert.equal(loops(here({ feet: place(-200, -100) }))[name], undefined, `${name} not heard from across the land`);
  }
  const shore = loops(here({ feet: place(95, -74) })).lake; // the lake at 95, -130, r 48
  assert.ok(Math.hypot(shore.at.x - 95, shore.at.z + 74) < 20);
  const [one, two] = [[186, 190], [155, 130]].map(([x, z]) => loops(here({ feet: place(x, z) })).river);
  assert.ok(Math.hypot(one.at.x - 186, one.at.z - 190) < 8 && Math.hypot(two.at.x - 155, two.at.z - 130) < 8);
  assert.equal(loops(here({ feet: place(-200, -100) })).river, undefined);
});

test('every region has an air of its own', () => {
  const airs = (h) => [...Object.keys(loops(h)), ...calls(h)].filter((name) => name.startsWith('air-') || name.startsWith('call-')).sort().join();
  const up = (r) => (r.id === 'goddess' ? { x: r.x, y: 107, z: r.z + 30 } : place(r.x + 8, r.z + 8)); // the temple is in the clouds
  const all = REGIONS.filter((r) => r.id !== 'demon-rani').map((r) => airs(here({ feet: up(r) })));
  all.push(airs(here({ isAway: true, feet: { x: 0, y: 500, z: 0 } }))); // the island of the Demon Rani, with her last castle
  all.push(airs(here({ feet: place(DARK.x - 30, DARK.z + 20) }))); // the dark forest
  for (const one of all) assert.ok(one, 'an air');
  assert.equal(new Set(all).size, all.length, all.join(' | '));
  assert.equal(airs(here()), '', 'the meadow is just the meadow');
});

test('no birds in the desert or the dark forest', () => {
  assert.equal(loud(here({ feet: place(-340, 220) }), 'birds'), 0);
  assert.equal(loud(here({ feet: place(DARK.x, DARK.z) }), 'birds'), 0);
});

// A sound that only notes what is asked of it
function fakeSound() {
  const sound = {
    now: 0, played: [], live: new Set(), stopped: [], echo: 0, dull: 0,
    loop(name, options) {
      const voice = { name, ...options, set: (change) => Object.assign(voice, change), stop: () => { sound.live.delete(voice); sound.stopped.push(voice); } };
      sound.live.add(voice);
      return voice;
    },
    play(name, options = {}) { sound.played.push({ name, when: sound.now, ...options }); return {}; },
    setEcho: (v) => { sound.echo = v; },
    setDull: (v) => { sound.dull = v; },
  };
  return sound;
}
function living(state, random) {
  const sound = fakeSound();
  const nature = createNature({ sound, listen: () => state.h, random });
  const run = (seconds, each) => {
    for (let t = 0; t < seconds; t += 0.05) {
      sound.now += 0.05;
      nature.update(0.05);
      each?.();
    }
  };
  return { sound, nature, run, voice: (name) => [...sound.live].find((v) => v.name === name) };
}

test('nothing starts or stops with a jump', () => {
  const state = { h: here() };
  const { run, voice, sound } = living(state);
  run(8);
  assert.ok(voice('birds').loud > 0.2);
  let last = new Map();
  const smooth = () => {
    const now = new Map([...sound.live].map((v) => [v.name, v.loud]));
    for (const [name, value] of now) assert.ok(Math.abs(value - (last.get(name) ?? 0)) < 0.09, `${name} jumps`);
    for (const [name, value] of last) if (!now.has(name)) assert.ok(value < 0.09, `${name} is cut off at ${value}`);
    last = now;
  };
  last = new Map([...sound.live].map((v) => [v.name, v.loud]));
  state.h = here({ time: 'night', rain: 1, storm: 1, wind: 1 });
  run(1, smooth);
  assert.ok(voice('birds'), 'still fading');
  run(8, smooth);
  assert.equal(voice('birds'), undefined, 'gone, and not only silent');
  assert.ok(voice('rain-heavy').loud > 0.5);
});

test(`never more than ${MOST_LOOPS} loops at once, and far ones are stopped`, () => {
  const state = { h: here({ time: 'night', rain: 1, storm: 0.5, wind: 1, trees: 1, feet: place(180, 150) }) };
  const { run, sound } = living(state);
  run(10);
  assert.equal(MOST_LOOPS, 8);
  assert.ok(sound.live.size <= MOST_LOOPS && sound.live.size > 4, `${sound.live.size}`);
  state.h = here({ trees: 0, feet: place(-200, -100) });
  run(10);
  assert.ok(![...sound.live].some((v) => ['river', 'frogs', 'rain-heavy'].includes(v.name)));
});

test('a call comes now and then, never in a rhythm', () => {
  const state = { h: here({ time: 'night' }) };
  let n = 7;
  const { run, sound } = living(state, () => (n = (n * 16807) % 2147483647) / 2147483647);
  run(900);
  const times = sound.played.filter((p) => p.name === 'owl').map((p) => p.when);
  assert.ok(times.length > 12 && times.length < 120, `${times.length}`);
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  const mean = gaps.reduce((a, b) => a + b) / gaps.length;
  const spread = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length);
  assert.ok(spread > mean * 0.3, `never in a rhythm: ${spread} of ${mean}`);
  assert.ok(Math.min(...gaps) > 3, `${Math.min(...gaps)}`);
  assert.ok(new Set(sound.played.filter((p) => p.name === 'owl').map((p) => Math.round(p.at.x))).size > 3);
});

test('thunder comes after its flash, later the farther it is', () => {
  const state = { h: here({ rain: 1, storm: 1 }) };
  const { run, sound, nature } = living(state);
  run(1);
  const { head } = state.h;
  nature.thunder({ x: head.x + 68.6, y: head.y, z: head.z });
  nature.thunder({ x: head.x, y: head.y, z: head.z - 280 });
  const [close, away] = sound.played.filter((p) => p.name.startsWith('thunder'));
  assert.equal(close.name, 'thunder-near');
  assert.equal(away.name, 'thunder-far');
  assert.ok(Math.abs(close.delay - 0.2) < 0.01 && Math.abs(away.delay - 280 / 343) < 0.01);
  assert.ok(close.loud > away.loud);
  assert.ok(close.at.x > head.x && Math.abs(close.at.x - head.x) < 10, 'from its side');
  // a flash in the clouds, without a bolt
  run(5);
  sound.played.length = 0;
  state.h = here({ rain: 1, storm: 1, flash: 0.8 });
  run(0.3);
  state.h = here({ rain: 1, storm: 1 });
  run(0.3);
  const [cloud, ...more] = sound.played.filter((p) => p.name.startsWith('thunder'));
  assert.equal(cloud.name, 'thunder-far');
  assert.ok(cloud.delay > 1.4 && more.length === 0);
});

test('what is fetched at the start of a walk is small', () => {
  const files = new Set(Object.keys(loops(here())).flatMap((name) => SOUNDS[name].files ?? []));
  let size = 0;
  for (const file of files) size += statSync(`public/sounds/${file}`).size;
  assert.ok(files.size > 0 && size < 1e6, `${size}`);
  let all = 0;
  for (const entry of Object.values(PARTS.nature)) for (const file of entry.files ?? []) all += statSync(`public/sounds/${file}`).size;
  assert.ok(all < 6e6);
});

test('in a fight the living voices fall silent, but not the wind and the weather', () => {
  const fight = here({ time: 'night', feet: place(-15, 24), isFighting: true });
  assert.equal(loud(fight, 'frogs'), 0);
  assert.ok(loud(fight, 'wind-soft') > 0);
  assert.deepEqual(calls(fight), []);
  assert.equal(loud(here({ isFighting: true }), 'birds'), 0);
});

test('the loops made in code are made away from the game after the first click, once', () => {
  const sound = { now: 0, loop: () => null, play: () => null, setEcho() {}, setDull() {} };
  let asked = 0;
  const nature = createNature({ sound, listen: here, prepare: () => asked++ });
  nature.update(0.1);
  assert.equal(asked, 0);
  sound.now = 1;
  nature.update(0.1);
  nature.update(0.1);
  assert.equal(asked, 1);
});

test('a loop that is ready is only put into the sound, not made again', () => {
  const make = (context) => ({ context, out: context.createGain(), start: 0, rate: 1, sources: [] });
  const [first, second] = [fakeContext(), fakeContext()];
  SOUNDS['rain-roof'].recipe(make(first));
  const own = first.nodes.at(-1).buffer.getChannelData(0);
  assert.ok(own.some((v) => v !== 0));
  const beds = [];
  makeBeds((seed, data) => beds.push([seed, data]));
  assert.ok(beds.length >= 13);
  keepBed(12, Float32Array.from(beds.find(([seed]) => seed === 12)[1]).fill(0.5));
  SOUNDS['rain-roof'].recipe(make(second));
  assert.ok(second.nodes.at(-1).buffer.getChannelData(0).every((v) => v === 0.5));
});
