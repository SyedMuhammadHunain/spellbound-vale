// The storm cloud over the castle brings her down to the gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CLOUD_REACH, createCloudPush } from '../src/dark-cloud.js';
import { LANDING, setLifted } from '../src/dark-forest.js';
import { CASTLE, GATE, HALL } from '../src/dark-places.js';
import { groundHeight } from '../src/ground.js';

const STEP = 1 / 60;

// Flies her at a place with a speed until the cloud has set her down. Returns what happened.
function pushFrom(x, height, z, moving = new THREE.Vector3(), dt = STEP) {
  const push = createCloudPush();
  const place = new THREE.Vector3(x, groundHeight(x, z) + height, z);
  const last = moving.clone();
  let most = 0;
  let high = place.y;
  for (let t = 0; t < 40; t += dt) {
    const carried = push.update(dt, place, true, moving);
    if (!carried) return { push, isDown: false, seconds: t };
    most = Math.max(most, carried.velocity.distanceTo(last));
    last.copy(carried.velocity);
    place.addScaledVector(carried.velocity, dt);
    assert.ok(place.y > groundHeight(place.x, place.z) - 0.4, 'never under the ground');
    high = Math.max(high, place.y);
    if (carried.isDown) return { push, place, isDown: true, seconds: t, most, high };
  }
  return { push, isDown: false, seconds: Infinity };
}

test('flying near the cloud she is pushed softly down and lands before the gate, from everywhere', () => {
  assert.ok(Math.hypot(LANDING.x - GATE.x, LANDING.z - GATE.z) < 8 && LANDING.z > GATE.z);
  for (let i = 0; i < 40; i++) {
    const angle = (i / 40) * Math.PI * 2;
    const far = (i % 4) * (CLOUD_REACH - 1) / 3;
    const height = [1, 8, 30, 90][i % 4 === 0 ? 1 : (i >> 2) % 4];
    const moving = new THREE.Vector3(-Math.cos(angle) * 20, 0, -Math.sin(angle) * 20);
    const { isDown, place, seconds, most } = pushFrom(CASTLE.x + Math.cos(angle) * far, height, CASTLE.z + Math.sin(angle) * far, moving, i % 7 === 0 ? 1 / 30 : STEP);
    assert.ok(isDown, `from ${far.toFixed(0)} m at ${height} m`);
    assert.ok(Math.hypot(place.x - LANDING.x, place.z - LANDING.z) < 0.7 && place.y - groundHeight(LANDING.x, LANDING.z) < 0.4);
    assert.ok(seconds < 22, `${seconds} s`);
    assert.ok(most < 2.5, `no jerk: ${most} m/s in one picture`);
  }
});

test('the cloud leaves alone who walks or flies far off, and goes away with the boss', () => {
  const push = createCloudPush();
  const near = new THREE.Vector3(CASTLE.x, 40, CASTLE.z);
  assert.equal(push.update(STEP, near, false, new THREE.Vector3()), null);
  assert.equal(push.update(STEP, new THREE.Vector3(CASTLE.x, 40, CASTLE.z + CLOUD_REACH + 1), true, new THREE.Vector3()), null);
  setLifted(1);
  assert.equal(push.update(STEP, near, true, new THREE.Vector3()), null);
  setLifted(0);
  assert.ok(push.update(STEP, near, true, new THREE.Vector3()));
  assert.ok(push.isOn);
  push.update(STEP, near, false, new THREE.Vector3()); // she fell
  assert.ok(!push.isOn);
});

test('who has walked in through the gate may fly there: the cloud keeps only those away who come by air', () => {
  const push = createCloudPush();
  const still = new THREE.Vector3();
  const hall = new THREE.Vector3(HALL.x, 3, HALL.z);
  assert.equal(push.update(STEP, hall, false, still), null);
  assert.equal(push.update(STEP, hall, true, still), null, 'she is in the castle already, as in the fight in the hall');
  assert.equal(push.update(STEP, new THREE.Vector3(CASTLE.x, 40, CASTLE.z + CLOUD_REACH + 5), true, still), null);
  assert.ok(push.update(STEP, hall, true, still), 'after she has left, it is as before');
  const atGate = createCloudPush();
  atGate.update(STEP, new THREE.Vector3(LANDING.x, 3, LANDING.z), false, still);
  assert.ok(atGate.update(STEP, new THREE.Vector3(LANDING.x, 5, LANDING.z), true, still), 'before the gate is not inside');
});
