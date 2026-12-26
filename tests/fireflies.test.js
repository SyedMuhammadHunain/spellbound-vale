import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundHeight, waterAt } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { wallDistance } from '../src/walls.js';
import { createFireflies, MOST_FIREFLIES } from '../src/fireflies.js';
import { createSkyLanterns, MOST_LANTERNS } from '../src/sky-lanterns.js';
import { FIELDS } from '../src/plants.js';

const storm = new THREE.Vector4();
const her = (x, z) => ({ feet: new THREE.Vector3(x, groundHeight(x, z), z), storm });
function run(what, seconds, now, each = () => {}) {
  for (let t = 0; t < seconds; t += 0.05) { what.update(0.05, now); each(); }
}
const out = (flies) => flies.list.filter((one) => one.size > 0.5);

test('at night at most 120 fireflies come, over meadows and water, and they leave again', () => {
  const flies = createFireflies();
  assert.ok(MOST_FIREFLIES <= 120 && flies.list.length === MOST_FIREFLIES);
  run(flies, 5, { ...her(30, 40), share: 0 });
  assert.equal(out(flies).length, 0);
  run(flies, 20, { ...her(30, 40), share: 1 });
  assert.ok(out(flies).length > 70, `${out(flies).length}`);
  for (const { position: { x, y, z } } of out(flies)) {
    assert.ok(y > groundHeight(x, z) && y < groundHeight(x, z) + 5);
  }
  // One may cross a path on its way.
  const liked = out(flies).filter(({ position: { x, z } }) => waterAt(x, z) || grassAt(x, z) > 0.03);
  assert.ok(liked.length > out(flies).length * 0.93, `${liked.length} of ${out(flies).length}`);
  run(flies, 6, { ...her(30, 40), share: 0 });
  assert.equal(out(flies).length, 0);
});

test('fireflies open a way for her, stay out of walls, and follow her slowly', () => {
  const flies = createFireflies();
  for (const [x, z] of [[30, 40], [-100, 120]]) {
    const now = { ...her(x, z), share: 1 };
    run(flies, 20, now);
    run(flies, 5, now, () => {
      for (const { position } of out(flies)) {
        assert.ok(Math.hypot(position.x - x, position.z - z) > 1, 'not in her face');
        assert.ok(wallDistance(position.x, position.z) > 0, 'not in a wall');
      }
    });
  }
  // She walks away a little. Those that are out come after her.
  const far = () => { const all = out(flies).map(({ home }) => Math.hypot(home.x + 100, home.z - 120)); return all.reduce((a, b) => a + b) / all.length; };
  const before = far();
  run(flies, 25, { ...her(-100, 120), share: 1 });
  assert.ok(far() < before + 1, `${before} to ${far()}`);
});

test('a blast drives fireflies away', () => {
  const flies = createFireflies();
  const now = { ...her(30, 40), share: 1 };
  run(flies, 20, now);
  const point = out(flies)[0].position.clone();
  const near = () => out(flies).filter(({ position }) => position.distanceTo(point) < 4).length;
  const before = near();
  flies.frighten(point, 5);
  run(flies, 0.9, now);
  assert.ok(near() < before);
});

test('in the evening at most 24 lanterns rise from the villages, turn away from her, and go out by night', () => {
  const lanterns = createSkyLanterns();
  const now = { ...her(-70, 100), share: 1 };
  assert.ok(MOST_LANTERNS <= 24 && lanterns.list.length === MOST_LANTERNS);
  let lowest = Infinity;
  run(lanterns, 60, now, () => { for (const one of lanterns.list) if (one.size > 0) lowest = Math.min(lowest, one.position.y - groundHeight(one.position.x, one.position.z)); });
  const up = () => lanterns.list.filter((one) => one.size > 0.5);
  assert.ok(up().length > 12 && lowest > 0.5, `${up().length} ${lowest}`);
  assert.ok(up().some(({ position: { x, y, z } }) => y - groundHeight(x, z) > 25), 'high up');

  const one = up()[0];
  const beside = { feet: one.position.clone().add(new THREE.Vector3(1.2, -1, 0)), storm, share: 1 };
  run(lanterns, 2, beside);
  assert.ok(Math.hypot(one.position.x - beside.feet.x, one.position.z - beside.feet.z) > 2.2);
  assert.ok(one.rocks > 0.05);
  run(lanterns, 140, { ...now, share: 0 });
  assert.equal(up().length, 0);
});

test('a blast carries lanterns off', () => {
  const lanterns = createSkyLanterns();
  const now = { ...her(-70, 100), share: 1 };
  run(lanterns, 40, now);
  const one = lanterns.list.find((lantern) => lantern.size > 0.9);
  const point = one.position.clone().add(new THREE.Vector3(-2, 0, 0));
  const before = one.position.x;
  lanterns.push(point, 5);
  run(lanterns, 1, now);
  assert.ok(one.position.x - before > 3, `${one.position.x - before}`);
});

test('bellflowers, lavender and mushrooms glow, and nothing else that grows', () => {
  const glowing = FIELDS.filter((field) => field.glow).map((field) => field.plant);
  assert.deepEqual(glowing.sort(), ['bellflowers', 'lavender', 'mushrooms']);
});

test('a firefly right in the middle of a blast flees as fast as the others', () => {
  const flies = createFireflies();
  run(flies, 20, { ...her(30, 40), share: 1 });
  const one = out(flies)[0];
  flies.frighten(one.position.clone(), 5);
  assert.ok(one.fleeing.length() > 6, `${one.fleeing.length()}`);
});
