import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAMES, GLADE } from '../src/dark-places.js';
import { waterAt } from '../src/ground.js';
import { createWhiteDeer, DEER_PATH } from '../src/white-deer.js';

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function make() {
  const arrived = [];
  const deer = createWhiteDeer({ onArrive: () => arrived.push(true) });
  const feet = { x: 0, y: 0, z: 0 };
  const run = (seconds, speed = 0) => { for (let t = 0; t < seconds; t += 0.1) deer.update(0.1, { feet, speed }); };
  // She walks to 6 m from it, again and again
  const follow = (times, speed = 6) => {
    for (let i = 0; i < times; i++) {
      Object.assign(feet, { x: deer.x + 6, z: deer.z });
      run(1, speed);
    }
  };
  return { deer, arrived, feet, run, follow };
}

test('its way leads from near the path to the hidden glade, on dry land and past the flames', () => {
  assert.ok(away(DEER_PATH.at(-1), GLADE) < GLADE.r / 2);
  for (const place of DEER_PATH) {
    assert.ok(!waterAt(place.x, place.z));
    for (const flame of Object.values(FLAMES)) assert.ok(away(place, flame) > 10, JSON.stringify(place));
  }
});

test('it stands until she comes, walks before her while she follows slowly, and ends in the glade', () => {
  const m = make();
  const start = { x: m.deer.x, z: m.deer.z };
  Object.assign(m.feet, { x: start.x + 40, z: start.z });
  m.run(5);
  assert.deepEqual([m.deer.x, m.deer.z], [start.x, start.z]);
  m.follow(60);
  assert.ok(away(m.deer, DEER_PATH.at(-1)) < 0.5);
  assert.deepEqual(m.arrived, [true]);
});

test('from running it flees and is gone, and comes back to where it began a while later', () => {
  const m = make();
  m.follow(3);
  Object.assign(m.feet, { x: m.deer.x + 8, z: m.deer.z });
  const before = away(m.deer, m.feet);
  m.run(0.8, 11);
  assert.ok(away(m.deer, m.feet) > before + 4);
  m.run(2, 11);
  assert.equal(m.deer.alpha, 0);
  Object.assign(m.feet, { x: 0, z: 0 });
  m.run(30);
  assert.equal(m.deer.alpha, 1);
  assert.ok(away(m.deer, DEER_PATH[0]) < 0.1);
});

test('magic near it frightens it too, magic far away does not', () => {
  const m = make();
  m.deer.scare({ x: m.deer.x + 60, z: m.deer.z }, 4);
  m.run(1);
  assert.equal(m.deer.mode, 'waits');
  m.deer.scare({ x: m.deer.x + 5, z: m.deer.z }, 4);
  assert.equal(m.deer.mode, 'flees');
});

test('it does not come back right before her eyes', () => {
  const m = make();
  Object.assign(m.feet, { x: DEER_PATH[0].x + 10, z: DEER_PATH[0].z });
  m.run(3, 11);
  m.run(40);
  assert.equal(m.deer.alpha, 0);
});
