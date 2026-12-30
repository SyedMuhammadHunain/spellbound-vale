import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { createSound } from '../src/sound.js';
import { checkSound, SOUNDS } from '../src/sound-list.js';
import { ANIMALS, createTownSounds, HOUSE_PARTS, KIND_SOUNDS, MOTION_SOUNDS, SILENT, WATCHED } from '../src/town-sounds.js';
import { KINDS } from '../src/buildings.js';
import { THINGS } from '../src/things.js';
import { createTownLife } from '../src/clock.js';
import { createParrots } from '../src/parrots.js';
import { fakeAudio } from './web-audio.js';

// A sound that writes down what is asked for, and when
function ears() {
  const ear = {
    now: 0, played: [], loops: new Set(),
    play(name, options = {}) {
      assert.ok(SOUNDS[name], `${name} is not in the list`);
      ear.played.push({ name, t: ear.now, ...options });
      return {};
    },
    loop(name, options = {}) {
      assert.ok(SOUNDS[name]?.loop, `${name} is no loop`);
      const one = { name, ...options };
      ear.loops.add(one);
      return { set: (change) => Object.assign(one, change), stop: () => ear.loops.delete(one) };
    },
    names: () => ear.played.map(({ name }) => name),
    looping: (name) => [...ear.loops].filter((one) => one.name === name),
  };
  return ear;
}
const DAY = { sun: { y: 0.6 }, rain: 0, snow: 0, stars: 0 };
const NIGHT = { sun: { y: -0.5 }, rain: 0, snow: 0, stars: 1 };
const HERE = { x: 0, y: 0, z: 0 };
const STILL = { x: 0, y: 0, z: 0, w: 0 };
const piece = (more = {}) => {
  const position = new THREE.Vector3(1, 2, 1);
  return { state: 'solid', charred: false, burning: 0, position, home: { position }, ...more };
};
const step = (ear, town, seconds = 1 / 60, at = {}) => {
  ear.now += seconds;
  town.update({ feet: HERE, look: DAY, ...at });
};

test('every sound of the town is in the list and is well made', () => {
  const needed = [...Object.values(KIND_SOUNDS), ...Object.values(MOTION_SOUNDS), ...Object.values(HOUSE_PARTS), ...Object.values(ANIMALS), ...Object.values(WATCHED)]
    .filter(Array.isArray).flat();
  for (const name of needed) assert.ok(SOUNDS[name], `${name} is not in the list`);
  const own = Object.keys(SOUNDS).filter((name) => name.startsWith('town-') || name.startsWith('animal-'));
  for (const name of own) assert.deepEqual(checkSound(name, SOUNDS[name]), []);
  assert.deepEqual(own.filter((name) => !needed.includes(name)), [], 'a sound that nothing plays');
});

test('every recipe of the town can be made and comes to an end', () => {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page, load: async () => ({ seconds: 1 }) });
  audio.click();
  for (const [name, entry] of Object.entries(SOUNDS)) {
    if (!/^(town|animal)-/.test(name) || !entry.recipe) continue;
    const voice = entry.loop ? sound.loop(name) : sound.play(name);
    assert.ok(voice?.isOn, name);
    assert.ok(audio.context.nodes.every((n) => n.stoppedAt == null || Number.isFinite(n.stoppedAt)), name);
    voice.stop(0.1);
    audio.context.currentTime += 20;
    sound.update();
    assert.equal(audio.playing().length, 0, `${name} goes on`);
  }
});

test('every building and thing has a sound, or is silent for a reason', () => {
  for (const kind of [...Object.keys(KINDS), ...Object.keys(THINGS)]) {
    assert.ok(Boolean(KIND_SOUNDS[kind]) !== Boolean(SILENT[kind]), `${kind}: a sound or a reason, one of both`);
    if (SILENT[kind]) assert.ok(SILENT[kind].length > 10, kind);
  }
  for (const { motion } of [...Object.values(KINDS), ...Object.values(THINGS)]) {
    if (motion) assert.ok(MOTION_SOUNDS[motion] || SILENT[motion], `motion ${motion}`);
  }
});

test('every living part of a house has a sound or a reason', () => {
  const source = readFileSync('src/building-parts.js', 'utf8');
  const parts = new Set([...source.matchAll(/part: '([a-z]+)'/g)].map((m) => m[1]));
  assert.ok(parts.size > 6);
  for (const part of parts) assert.ok(HOUSE_PARTS[part] || SILENT[part], part);
});

test('every animal of the game has a sound or a reason', () => {
  for (const animal of ['parrot', 'white-deer', 'camel', 'dragon', 'stone-bird', 'butterfly', 'firefly']) {
    assert.ok(Boolean(ANIMALS[animal]) !== Boolean(SILENT[animal]), animal);
  }
});

function tower(more = {}) {
  return { kind: 'clockTower', motion: 'telling', x: 5, y: 0, z: 0, turn: 0, height: 26, isAwake: false, isBuilding: true, create: () => ({ pieces: [] }), ...more };
}

test('the bell sounds exactly when it swings, at each end of a swing', () => {
  const site = tower();
  const life = createTownLife([site]);
  const ear = ears();
  const town = createTownSounds({ sound: ear, sites: [site] });
  for (let i = 0; i < 60; i++) { life.update(1 / 60, { clock: 100, feet: HERE, storm: STILL }); step(ear, town); }
  assert.deepEqual(ear.names().filter((n) => n === 'town-bell'), [], 'a bell that hangs still is silent');
  life.hit({ x: 5, y: 3, z: 0 }, 2);
  const angles = [];
  for (let i = 0; i < 900; i++) {
    life.update(1 / 60, { clock: 100, feet: HERE, storm: STILL });
    step(ear, town);
    angles.push({ t: ear.now, angle: site.angles.bell });
  }
  const ends = angles.filter((a, i) => i > 0 && i < angles.length - 1 && Math.abs(a.angle) > 0.12
    && Math.abs(a.angle) >= Math.abs(angles[i - 1].angle) && Math.abs(a.angle) > Math.abs(angles[i + 1].angle));
  const strikes = ear.played.filter((p) => p.name === 'town-bell');
  assert.ok(strikes.length >= 3, `${strikes.length} strikes`);
  assert.equal(strikes.length, ends.length);
  strikes.forEach((strike, i) => assert.ok(Math.abs(strike.t - ends[i].t) < 0.04, `strike ${i}`));
});

test('the sails of the mill creak in time with their turning, and a broken mill is silent', () => {
  const pieces = [piece()];
  const site = { kind: 'windmill', motion: 'turning', x: 4, y: 0, z: 0, turn: 0, clock: 0, hub: [0, 7.7, 2.9], isAwake: false, create: () => ({ pieces: [] }) };
  const ear = ears();
  const town = createTownSounds({ sound: ear, sites: [site] });
  const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) { site.clock += 1 / 60; step(ear, town); } };
  run(20);
  const creaks = ear.played.filter((p) => p.name === 'town-mill');
  const quarter = Math.PI / 2 / 0.55; // seconds in which a quarter turn is made
  assert.equal(creaks.length, Math.floor(20 / quarter));
  creaks.slice(1).forEach((one, i) => assert.ok(Math.abs(one.t - creaks[i].t - quarter) < 0.05));
  Object.assign(site, { isAwake: true, structure: { pieces: [piece({ state: 'loose' })] }, clock: 0 });
  ear.played.length = 0;
  run(8);
  Object.assign(site, { structure: { pieces: [{ ...pieces[0], charred: true }] } });
  run(8);
  assert.deepEqual(ear.names(), []);
});

function house({ part = 'door', ...lives } = {}) {
  const own = piece({ lives: { part, n: 0, ...lives } });
  const state = { doors: [{ open: 0 }], windows: [{ closed: 0 }], lamp: 0, swing: 0, wind: 0.3 };
  return { own, state, home: { center: { x: 2, y: 0, z: 0 }, state, asleep: { pieces: [own] }, structure: null } };
}

test('a door is heard when it opens and when it is shut again, a burnt one is not', () => {
  const { own, state, home } = house();
  const ear = ears();
  const town = createTownSounds({ sound: ear, houses: [home] });
  step(ear, town);
  for (const open of [0.1, 0.6, 1, 1, 0.5]) { state.doors[0].open = open; step(ear, town); }
  assert.deepEqual(ear.names(), ['town-door-open']);
  state.doors[0].open = 0;
  step(ear, town);
  assert.deepEqual(ear.names(), ['town-door-open', 'town-door-shut']);
  own.charred = true;
  state.doors[0].open = 0.3;
  step(ear, town);
  assert.equal(ear.played.length, 2);
});

test('shutters, a lantern that lights up, and washing in the wind', () => {
  const shutter = house({ part: 'shutter' });
  const lantern = house({ part: 'lantern' });
  const cloth = house({ part: 'cloth' });
  const ear = ears();
  const town = createTownSounds({ sound: ear, houses: [shutter.home, lantern.home, cloth.home] });
  step(ear, town);
  shutter.state.windows[0].closed = 0.2;
  lantern.state.lamp = 0.1;
  step(ear, town);
  shutter.state.windows[0].closed = 1;
  step(ear, town);
  assert.deepEqual(ear.names().sort(), ['town-lamp', 'town-shutter', 'town-shutter-shut']);
  const calm = ear.looping('town-flags')[0]?.loud ?? 0;
  cloth.state.wind = 1.2;
  step(ear, town);
  assert.ok(ear.looping('town-flags')[0].loud > calm + 0.3);
  cloth.own.state = 'loose';
  step(ear, town);
  assert.deepEqual(ear.looping('town-flags'), [], 'washing that is torn off');
});

test('the murmur of the market follows the hour, and ends with its stalls', () => {
  const stall = (x) => ({ kind: 'stall', x, y: 0, z: 0, isAwake: false, create: () => ({ pieces: [] }) });
  const sites = [stall(6), stall(12)];
  const ear = ears();
  const town = createTownSounds({ sound: ear, sites });
  const loud = (look) => { step(ear, town, 1, { look }); return ear.looping('town-market')[0]?.loud ?? 0; };
  const noon = loud(DAY);
  const dusk = loud({ ...DAY, sun: { y: 0.12 } });
  assert.ok(noon > 0.7 && dusk > 0 && dusk < noon, `${noon} ${dusk}`);
  assert.equal(loud(NIGHT), 0);
  assert.equal(ear.looping('town-market').length, 0);
  assert.ok(loud(DAY) > 0.7);
  for (const site of sites) Object.assign(site, { isAwake: true, structure: { pieces: [piece({ charred: true })] } });
  assert.equal(loud(DAY), 0);
});

const gaps = (times) => times.slice(1).map((t, i) => t - times[i]);
const spread = (list) => {
  const mean = list.reduce((a, b) => a + b, 0) / list.length;
  return Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length) / mean;
};

test('calls of animals never follow a regular rhythm', () => {
  const bird = () => ({ isFlying: false, position: new THREE.Vector3(3, 4, 0) });
  const flock = { isFlying: false, birds: [bird(), bird()] };
  const deer = { x: 4, y: 0, z: 3, mode: 'waits', alpha: 1 };
  const ear = ears();
  const town = createTownSounds({ sound: ear, parrots: { flocks: [flock] }, deer });
  town.watch('camels', () => [{ x: 5, y: 0, z: 5 }]);
  for (let i = 0; i < 6000; i++) step(ear, town, 0.1);
  for (const name of ['animal-parrot', 'animal-deer', 'animal-camel']) {
    const times = ear.played.filter((p) => p.name === name).map((p) => p.t);
    assert.ok(times.length > 12, `${name}: ${times.length}`);
    assert.ok(spread(gaps(times)) > 0.25, `${name}: ${spread(gaps(times))}`);
    assert.ok(Math.min(...gaps(times)) > 1, name);
  }
});

test('parrots flap and cry as they fly up, at the place where they are', () => {
  const parrots = createParrots([]);
  const flock = parrots.flocks[0];
  flock.birds.forEach((b, i) => b.position.set(2 + i * 0.1, 3, 0));
  const ear = ears();
  const town = createTownSounds({ sound: ear, parrots });
  step(ear, town);
  ear.played.length = 0;
  flock.isFlying = true;
  for (const b of flock.birds) b.isFlying = true;
  step(ear, town);
  assert.ok(ear.names().includes('animal-parrot-flap') && ear.names().includes('animal-parrot'), ear.names().join());
  assert.ok(ear.played[0].at.y === 3);
});

test('a deer that flees starts up and cries, one that is gone is silent', () => {
  const deer = { x: 4, y: 0, z: 3, mode: 'waits', alpha: 1 };
  const ear = ears();
  const town = createTownSounds({ sound: ear, deer });
  step(ear, town);
  deer.mode = 'flees';
  step(ear, town);
  assert.deepEqual(ear.names().sort(), ['animal-deer', 'animal-deer-flees']);
  deer.mode = 'gone';
  deer.alpha = 0;
  ear.played.length = 0;
  for (let i = 0; i < 600; i++) step(ear, town, 0.1);
  assert.deepEqual(ear.names(), []);
});

test('the gate of the castle sounds as it swings, not when a saved game opens it at once', () => {
  const gate = { part: 'gate', x: 0, y: 0, z: 10, angles: { left: 0 } };
  const run = (angles) => {
    const ear = ears();
    gate.angles.left = angles[0];
    const town = createTownSounds({ sound: ear, gate });
    for (const angle of angles) { gate.angles.left = angle; step(ear, town); }
    return ear.names();
  };
  assert.deepEqual(run([0, 0.02, 0.2, 1.2, 1.9]), ['town-gate-open', 'town-thorns']);
  assert.deepEqual(run([0, 1.9, 1.9]), []);
  assert.deepEqual(run([1.9, 1.9, 0]), ['town-gate-shut']);
});

test('what the regions show: stone doors, drums in step, birds of the hill, dragons, things that shimmer', () => {
  const ear = ears();
  const town = createTownSounds({ sound: ear });
  const door = { share: 0, at: { x: 1, y: 0, z: 1 } };
  const goblin = { id: 1, kind: 'drummer', clip: 'drum', clipTime: 0, at: new THREE.Vector3(3, 0, 0) };
  const hill = { up: false, at: { x: 0, y: 10, z: 0 } };
  const dragon = { number: 0, x: 10, y: 5, z: 0, state: 'circle', beat: 0, clock: 0, act: 'idle', pose: { flap: 0 } };
  let lying = [{ x: 2, y: 1, z: 2 }];
  town.watch('stone-doors', () => [door]);
  town.watch('goblins', () => [goblin]);
  town.watch('stone-birds', () => hill);
  town.watch('dragons', () => [dragon]);
  town.watch('shimmer:test', () => lying);
  step(ear, town);
  assert.equal(ear.looping('town-shimmer').length, 1);
  door.share = 0.1;
  hill.up = true;
  for (let i = 0; i < 186; i++) { // three seconds
    goblin.clipTime += 1 / 62;
    dragon.beat += 0.1;
    dragon.pose.flap = 0.62 * Math.sin(dragon.beat);
    lying = [];
    step(ear, town, 1 / 62);
  }
  const count = (name) => ear.names().filter((n) => n === name).length;
  assert.equal(count('town-stone-door'), 1);
  assert.equal(count('town-goblin-drum'), Math.floor(3 / 0.31));
  assert.equal(count('animal-dragon-wing'), Math.floor((0.1 * 186 - Math.PI / 2) / (2 * Math.PI)) + 1);
  assert.ok(count('animal-stone-birds-up') === 1);
  assert.equal(ear.looping('town-shimmer').length, 0);
});

test('the goblin market murmurs higher, by the stalls that still stand', () => {
  const ear = ears();
  const town = createTownSounds({ sound: ear });
  const stalls = [{ x: 5, y: 0, z: 0 }, { x: 9, y: 0, z: 0 }];
  town.watch('market', () => stalls);
  step(ear, town);
  const [murmur] = ear.looping('town-market');
  assert.ok(murmur.pitch > 1 && murmur.loud > 0.9);
  Object.assign(stalls[0], { isAwake: true, structure: { pieces: [piece({ state: 'loose' })] } });
  step(ear, town);
  assert.ok(Math.abs(ear.looping('town-market')[0].loud - 0.5) < 0.01);
});

test('the recordings are fetched as soon as there is sound, so that the first bell is not silent', () => {
  const ear = ears();
  const asked = [];
  ear.load = (names) => asked.push(names);
  const town = createTownSounds({ sound: ear });
  town.update({ feet: HERE, look: DAY });
  assert.equal(asked.length, 0, 'no sound yet');
  step(ear, town, 1 / 60, { isPlaying: false });
  assert.equal(asked.length, 0, 'the game has not begun');
  step(ear, town);
  step(ear, town);
  assert.equal(asked.length, 1);
  for (const name of ['town-bell', 'town-door-open', 'town-door-shut', 'animal-parrot']) assert.ok(asked[0].includes(name), name);
});

test('away from the land the town is silent', () => {
  const stall = { kind: 'stall', x: 6, y: 0, z: 0, isAwake: false, create: () => ({ pieces: [] }) };
  const ear = ears();
  const town = createTownSounds({ sound: ear, sites: [stall] });
  step(ear, town);
  assert.equal(ear.loops.size, 1);
  step(ear, town, 1, { isAway: true });
  assert.equal(ear.loops.size, 0);
});
