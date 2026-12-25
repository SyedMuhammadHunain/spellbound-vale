// What lives in the dark forest: eyes, ravens and boughs.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { her } from '../src/dark-glow.js';
import { creak, createEyes, createRavens } from '../src/dark-life.js';

const STEP = 1 / 60;

test('eyes are there while she looks past them, and gone when she looks at them', () => {
  const eyes = createEyes([{ x: 0, y: 1, z: -20 }]);
  const [one] = eyes.list;
  const from = new THREE.Vector3(0, 1.6, 0);
  const past = new THREE.Vector3(1, 0, -1).normalize();
  const at = new THREE.Vector3(0, -0.03, -1).normalize();
  let most = 0;
  let shut = 0;
  for (let i = 0; i < 600; i++) {
    eyes.update(STEP, from, past);
    most = Math.max(most, one.open);
    if (i > 120 && one.open < 0.5) shut++;
  }
  assert.equal(most, 1);
  assert.ok(shut > 0 && shut < 120, 'they blink');
  for (let i = 0; i < 20; i++) eyes.update(STEP, from, at);
  assert.equal(one.open, 0);
  for (let i = 0; i < 100; i++) eyes.update(STEP, from, past);
  assert.equal(one.open, 0, 'they stay away a while');
  for (let i = 0; i < 400; i++) eyes.update(STEP, from, past);
  assert.ok(one.open > 0.9);
  for (let i = 0; i < 60; i++) eyes.update(STEP, new THREE.Vector3(0, 1.6, -15), past);
  assert.equal(one.open, 0, 'up close there is nothing');
});

test('ravens fly up when she comes, and sit there again once she is gone', () => {
  const ravens = createRavens([{ x: 30, y: 0.2, z: 0 }]);
  const [one] = ravens.list;
  const feet = new THREE.Vector3();
  const run = (seconds) => { for (let t = 0; t < seconds; t += STEP) ravens.update(STEP, feet); };
  run(2);
  assert.equal(one.state, 'sits');
  feet.set(22, 0, 0);
  run(1.5);
  assert.equal(one.state, 'flies');
  assert.ok(one.position.y > 3 && one.position.x > 30, 'up and away from her');
  run(4);
  assert.equal(one.state, 'gone');
  run(60);
  assert.equal(one.state, 'gone', 'not while she is there');
  feet.set(-40, 0, 0);
  run(1);
  assert.equal(one.state, 'sits');
  assert.ok(one.position.distanceTo(one.home) === 0);
});

test('a bough turns softly after her, the more the nearer; far away nothing moves', () => {
  const center = new THREE.Vector3(0, 0, 0);
  const piece = { position: new THREE.Vector3(6, 12, 0) };
  const bent = (x, z) => { her.set(x, 0, z); return creak(new THREE.Vector3(), piece, center, 0); };
  assert.equal(bent(40, 40).length(), 0);
  const [left, right] = [bent(0, -4), bent(0, 4)];
  assert.ok(left.z < right.z, 'towards her');
  assert.ok(right.length() < 1, `${right.length()} m`);
  her.set(1e6, 0, 0);
});

