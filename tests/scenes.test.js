import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createScenes, MOST_LATE, SCENES, SHORT_TIME } from '../src/scenes.js';
import { SPELLS } from '../src/gestures.js';

const DT = 1 / 60;
const NAMES = Object.keys(SPELLS);
const places = () => ({ from: new THREE.Vector3(0, 1, 0), at: new THREE.Vector3(0, 0, -20) });

// Runs it and writes down every picture.
function watch(scenes, seconds, each = () => {}) {
  const seen = [];
  for (let t = 0; t < seconds; t += DT) {
    each(t);
    scenes.update(DT);
    seen.push({ t, world: scenes.world, magic: scenes.magic, ...scenes.look, pull: scenes.pull, shake: scenes.shake });
  }
  return seen;
}
// How many seconds the world has lost
const lost = (seen, until = Infinity) => seen.reduce((sum, { t, world }) => sum + (t < until ? (1 - world) * DT : 0), 0);
const lastTime = (seen) => seen.findLast(({ world, amount, pull }) => world < 0.99 || amount > 0.01 || Math.abs(pull) > 0.02)?.t ?? 0;

test('all nine spells have a scene with a colour of its own', () => {
  assert.deepEqual(Object.keys(SCENES).sort(), [...NAMES].sort());
  const colors = NAMES.map((name) => SCENES[name].light);
  assert.equal(new Set(colors).size, NAMES.length);
});

test('the full scene comes after 10 seconds without this spell, a short one of 0.2 s in between', () => {
  const drawn = [];
  const scenes = createScenes({ draw: (spell, part, isFull) => drawn.push(isFull) });
  scenes.cast('storm', places());
  watch(scenes, 9);
  scenes.cast('storm', places());
  const short = watch(scenes, 5);
  scenes.cast('lightning', places()); // another spell has its own time
  watch(scenes, 5.5);
  scenes.cast('storm', places());
  assert.deepEqual(drawn, [true, false, true, true]);
  assert.ok(lastTime(short) <= SHORT_TIME + 0.02, `${lastTime(short)} s`);
  assert.equal(SHORT_TIME, 0.2);
});

test('the last blow at a boss has the full scene, whatever was cast before', () => {
  const drawn = [];
  const scenes = createScenes({ draw: (spell, part, isFull) => drawn.push([spell, part, isFull]) });
  scenes.cast('fireball', places());
  watch(scenes, 1);
  for (const name of NAMES) {
    drawn.length = 0;
    scenes.full(name, places().at);
    const seen = watch(scenes, 1.5);
    assert.equal(drawn.length, 1, name);
    assert.deepEqual([drawn[0][0], drawn[0][2]], [name, true]);
    assert.ok(Math.max(...seen.map(({ amount }) => amount)) > 0.5, name);
  }
});

for (const isFull of [true, false]) {
  test(`${isFull ? 'full' : 'short'}: no spell comes more than 0.15 s later, and every scene is over in time`, () => {
    for (const name of NAMES) {
      const scenes = createScenes();
      if (!isFull) {
        scenes.cast(name, places());
        watch(scenes, 2);
      }
      const wait = scenes.cast(name, places());
      const seen = watch(scenes, 3);
      // Healing and the storm go on in the time of the world, so all of what it loses counts.
      const late = wait + (['heal', 'storm'].includes(name) ? lost(seen) : 0);
      assert.ok(late <= MOST_LATE, `${name}: ${late}`);
      if (!isFull) assert.equal(wait, 0, name);
      assert.ok(lastTime(seen) <= (isFull ? 1.05 : SHORT_TIME + 0.02), `${name}: ${lastTime(seen)}`);
      assert.ok(lost(seen) < 0.5, name);
    }
    assert.equal(MOST_LATE, 0.15);
  });
}

test('the time of the world never stands quite still, and runs as always while something is on its way', () => {
  const scenes = createScenes({ isOnWay: () => true });
  for (const name of NAMES) {
    scenes.cast(name, places());
    scenes.hit(name, places().at);
    for (const { world, magic } of watch(scenes, 1.2)) assert.deepEqual([world, magic], [1, 1], name);
  }
  const free = createScenes();
  for (const name of NAMES) {
    free.cast(name, places());
    free.hit(name, places().at);
    for (const { world, magic } of watch(free, 1.2)) assert.ok(world >= 0.02 && world <= 1 && magic >= 0.02 && magic <= 1, name);
  }
});

test('ice and a fireball have their great moment where they hit', () => {
  for (const name of ['fireball', 'ice']) {
    const scenes = createScenes();
    scenes.cast(name, places());
    watch(scenes, 1.5);
    scenes.hit(name, places().at);
    const seen = watch(scenes, 1);
    assert.ok(seen.some(({ world }) => world < 0.06), name);
    assert.ok(seen.some(({ amount }) => amount > 0.8), name);
  }
});

test('colours come and go softly, at most 3 times in a second, however fast she casts', () => {
  const flashes = [];
  let clock = 0;
  const mayFlash = () => {
    const free = flashes.filter((at) => clock - at < 1).length < 3;
    if (free) flashes.push(clock);
    return free;
  };
  const scenes = createScenes({ mayFlash });
  let n = 0;
  const seen = watch(scenes, 12, (t) => {
    clock = t;
    if (Math.floor(t / 0.11) > n) scenes[n % 4 === 3 ? 'hit' : 'cast'](NAMES[++n % 9], n % 4 === 0 ? places().at : places());
  });
  const rises = [];
  let [low, high, isUp] = [0, 0, false];
  for (const { t, amount } of seen) {
    [low, high] = [Math.min(low, amount), Math.max(high, amount)];
    if (!isUp && amount > low + 0.1) {
      rises.push(t);
      [isUp, high] = [true, amount];
    } else if (isUp && amount < high - 0.1) [isUp, low] = [false, amount];
  }
  assert.ok(rises.length > 5);
  for (const at of rises) assert.ok(rises.filter((other) => other >= at && other < at + 1).length <= 3, `${rises}`);
  for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i].amount - seen[i - 1].amount) < 0.4, `jump at ${seen[i].t}`);
});

test('a scene only darkens the picture: its lightest colour is never near white', () => {
  for (const [name, { dark, light }] of Object.entries(SCENES)) {
    const bright = ({ r, g, b }) => 0.21 * r + 0.72 * g + 0.07 * b;
    assert.ok(bright(new THREE.Color(light)) < 0.45, `${name}: ${bright(new THREE.Color(light))}`);
    assert.ok(bright(new THREE.Color(dark)) < 0.03, name);
  }
});

test('"Less movement" keeps the colours but stills the camera, the lines and the bent light', () => {
  const [calm, wild] = [createScenes(), createScenes()];
  calm.isCalm = true;
  let moved = 0;
  for (const name of NAMES) {
    const seen = [calm, wild].map((scenes) => {
      scenes.full(name, places().at);
      return watch(scenes, 1.2);
    });
    for (const picture of seen[0]) assert.deepEqual([picture.pull, picture.shake, picture.bend, picture.lines], [0, 0, 0, 0], name);
    assert.deepEqual(seen[0].map(({ amount }) => amount), seen[1].map(({ amount }) => amount), name);
    for (const { pull, shake } of seen[1]) {
      moved = Math.max(moved, Math.abs(pull));
      assert.ok(Math.abs(pull) <= 5 && shake <= 0.012, `${name}: only a little`);
    }
  }
  assert.ok(moved > 1);
});

test('a newer scene takes over softly', () => {
  const scenes = createScenes();
  scenes.cast('ice', places());
  scenes.hit('ice', places().at);
  watch(scenes, 0.2);
  scenes.cast('heal', places());
  const seen = watch(scenes, 0.3);
  const [first] = seen;
  assert.ok(first.world < 0.6, 'not at once');
  for (let i = 1; i < seen.length; i++) {
    for (const key of ['amount', 'frost', 'world']) assert.ok(Math.abs(seen[i][key] - seen[i - 1][key]) < 0.4, `${key}: ${seen[i - 1][key]} to ${seen[i][key]}`);
  }
  assert.ok(seen.at(-1).frost === 0);
});

test('letting go of what is held gives the world its time back at once', () => {
  const scenes = createScenes();
  scenes.cast('telekinesis', places());
  watch(scenes, 0.1);
  scenes.letGo();
  assert.ok(lost(watch(scenes, 1)) < 0.05);
});
