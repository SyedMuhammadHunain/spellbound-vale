import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFlight, HIGHEST } from '../src/flight.js';
import { groundHeight, WALK_RADIUS } from '../src/ground.js';

const NORTH = new THREE.Vector3(0, 0, -1);
const NOWHERE = new THREE.Vector3();

// Flies through empty air for some seconds. Returns the place.
function fly(flight, seconds, { wish = NOWHERE, isFast = false, from = new THREE.Vector3(0, 60, 0) } = {}) {
  const place = from.clone();
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    const height = place.y - groundHeight(place.x, place.z);
    place.addScaledVector(flight.update(1 / 60, { wish, isFast, place, height }), 1 / 60);
  }
  return place;
}
function inMode(mode) {
  const flight = createFlight();
  while (flight.mode !== mode) flight.next();
  return flight;
}

test('F goes from walking to flying, to the broom, and down again', () => {
  const flight = createFlight();
  assert.equal(flight.mode, 'walk');
  const modes = Array.from({ length: 3 }, () => { flight.next(); return flight.mode; });
  assert.deepEqual(modes, ['fly', 'broom', 'land']);
  flight.next();
  assert.equal(flight.mode, 'fly', 'while she comes down, F lifts her again');
});

test('taking off lifts her about 2 m, and there she stays', () => {
  const from = new THREE.Vector3(0, groundHeight(0, 0), 0);
  const flight = inMode('fly');
  const soon = fly(flight, 1.5, { from });
  assert.ok(Math.abs(soon.y - from.y - 2) < 0.3, `${soon.y - from.y} m`);
  const later = fly(flight, 10, { from: soon });
  assert.ok(later.distanceTo(soon) < 0.3);
});

for (const [mode, isFast, speed] of [['fly', false, 10], ['fly', true, 20], ['broom', false, 22], ['broom', true, 40]]) {
  test(`${mode}${isFast ? ' with Shift' : ''} goes ${speed} m/s`, () => {
    const flight = inMode(mode);
    const from = fly(flight, 4, { wish: NORTH, isFast });
    const to = fly(flight, 2, { wish: NORTH, isFast, from });
    assert.ok(Math.abs(from.distanceTo(to) / 2 - speed) < 0.4, `${from.distanceTo(to) / 2}`);
  });
}

test('a kilometre on the broom takes 23 to 28 seconds', () => {
  const flight = inMode('broom');
  const place = new THREE.Vector3(0, 90, 490);
  let time = 0;
  for (; place.z > -480; time += 1 / 60) {
    place.addScaledVector(flight.update(1 / 60, { wish: NORTH, isFast: true, place, height: 50 }), 1 / 60);
  }
  assert.ok(time * (1000 / 970) > 23 && time < 28, `${time} s`);
});

test('she stops softly: in about 1 s in free flight, in about 2 s on the broom', () => {
  for (const [mode, seconds] of [['fly', 1], ['broom', 2]]) {
    const flight = inMode(mode);
    const from = fly(flight, 4, { wish: NORTH, isFast: true });
    const full = flight.velocity.length();
    const halfway = fly(flight, seconds / 4, { from });
    assert.ok(flight.velocity.length() > full * 0.25, `${mode} stops too hard`);
    fly(flight, (seconds * 3) / 4, { from: halfway });
    assert.ok(flight.velocity.length() < full * 0.05, `${mode} is still at ${flight.velocity.length()}`);
  }
});

test('she is slowed softly below the highest place and at the mountains', () => {
  for (const wish of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0.6, 0.5, 0.6).normalize()]) {
    const flight = inMode('broom');
    const place = new THREE.Vector3(0, 60, 0);
    let last = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const motion = flight.update(1 / 60, { wish, isFast: true, place, height: 50 });
      assert.ok(last - motion.length() < 2, `a jolt of ${last - motion.length()} m/s`);
      last = motion.length();
      place.addScaledVector(motion, 1 / 60);
      assert.ok(place.y <= HIGHEST + 0.3 && Math.hypot(place.x, place.z) <= WALK_RADIUS);
    }
  }
});

test('the broom skims over the ground', () => {
  const flight = inMode('broom');
  const place = new THREE.Vector3(-300, groundHeight(-300, -300) + 3, -300);
  const wish = new THREE.Vector3(0.7, -0.3, 0.6).normalize();
  for (let i = 0; i < 60 * 12; i++) {
    place.addScaledVector(flight.update(1 / 60, { wish, isFast: true, place, height: 1 }), 1 / 60);
    const height = place.y - groundHeight(place.x, place.z);
    assert.ok(height > 0, `${height} m at ${place.x}, ${place.z}`);
  }
  assert.equal(flight.mode, 'broom');
});

test('the broom leans into a turn, to the side she turns to', () => {
  for (const side of [1, -1]) {
    const flight = inMode('broom');
    const from = fly(flight, 3, { wish: NORTH });
    assert.ok(Math.abs(flight.lean) < 0.02);
    fly(flight, 0.4, { wish: new THREE.Vector3(side, 0, 0), from });
    assert.ok(flight.lean * side > 0.25 && flight.lean * side < 0.9, `${flight.lean}`);
    fly(flight, 4, { wish: new THREE.Vector3(side, 0, 0), from });
    assert.ok(Math.abs(flight.lean) < 0.05, 'and rises again');
  }
});
