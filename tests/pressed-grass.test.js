import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece } from '../src/debris.js';
import { groundHeight } from '../src/ground.js';
import { createPressedGrass, PRESSED_SIZE } from '../src/pressed-grass.js';

const [X, Z] = [60, 120];
const on = (x, z, up = 0) => new THREE.Vector3(x, groundHeight(x, z) + up, z);
const still = new THREE.Vector3();

function setup() {
  const grass = createPressedGrass();
  const run = (seconds, feet = on(X, Z, 100), velocity = still, structures = []) => {
    for (let t = 0; t < seconds; t += 1 / 60) grass.update(1 / 60, feet, velocity, structures);
  };
  return { grass, run };
}

test('grass bends away from her feet and rises again in 2 seconds', () => {
  const { grass, run } = setup();
  run(0.1, on(X, Z));
  assert.ok(grass.at(X + 0.2, Z) > 0.8);
  assert.equal(grass.at(X + 1.5, Z), 0);
  assert.ok(grass.sideAt(X + 0.4, Z)[0] > 0.8 && grass.sideAt(X - 0.4, Z)[0] < -0.8, 'to both sides');
  run(1);
  const half = grass.at(X + 0.2, Z);
  assert.ok(half > 0.3 && half < 0.7, `${half}`);
  run(1.1);
  assert.equal(grass.at(X + 0.2, Z), 0);
});

test('a walk leaves a short track', () => {
  const { grass } = setup();
  const speed = new THREE.Vector3(6, 0, 0);
  for (let t = 0; t < 3; t += 1 / 60) grass.update(1 / 60, on(X + t * 6, Z), speed, []);
  assert.ok(grass.at(X + 17.5, Z) > 0.8);
  assert.ok(grass.at(X + 13, Z) > 0.4);
  assert.equal(grass.at(X + 5, Z), 0);
});

test('flying low parts the grass, flying high does not', () => {
  const { grass, run } = setup();
  run(0.1, on(X, Z, 9));
  assert.equal(grass.at(X, Z), 0);
  run(0.1, on(X, Z, 1.5));
  assert.ok(grass.at(X + 0.8, Z) > 0.25);
});

test('a stone that lies there keeps it down; what still stands in a wall does not', () => {
  const { grass, run } = setup();
  const piece = createPiece({ shape: 'box', position: on(X + 5, Z, 0.3), scale: new THREE.Vector3(1, 0.6, 1), color: 'grey' });
  const structure = { center: on(X + 5, Z), pieces: [piece] };
  run(1, on(X, Z), still, [structure]);
  assert.equal(grass.at(X + 5, Z), 0);
  piece.state = 'resting';
  run(4, on(X, Z), still, [structure]);
  assert.ok(grass.at(X + 5, Z) > 0.9);
});

test('an explosion sends a ring outwards that is soon over', () => {
  const { grass, run } = setup();
  grass.wave(on(X, Z, 0.5), 4);
  run(0.2);
  assert.ok(grass.at(X + 3, Z) > 0.5);
  assert.equal(grass.at(X + 8, Z), 0);
  assert.ok(grass.sideAt(X + 3, Z)[0] > 0.8);
  run(0.3);
  assert.ok(grass.at(X + 7.5, Z) > 0.3);
  run(3);
  for (let i = 0; i < 12; i++) assert.equal(grass.at(X + i, Z), 0);
});

test('an explosion high in the air leaves the grass alone', () => {
  const { grass, run } = setup();
  grass.wave(on(X, Z, 12), 4);
  run(0.2);
  assert.equal(grass.at(X + 3, Z), 0);
});

test('bushes near her tremble when she runs past, not when she stands, and are calm a second later', () => {
  const { grass, run } = setup();
  run(0.2, on(X, Z));
  assert.equal(grass.shakesAt(X + 1, Z), 0);
  run(0.1, on(X, Z), new THREE.Vector3(9, 0, 0));
  assert.ok(grass.shakesAt(X + 1, Z) > 0.8 && grass.shakesAt(X + 2, Z) === 0);
  run(1);
  assert.equal(grass.shakesAt(X + 1, Z), 0);
});

test('the map goes on without an edge', () => {
  const { grass, run } = setup();
  const edge = Math.round(X / PRESSED_SIZE) * PRESSED_SIZE;
  run(0.1, on(edge, Z));
  assert.ok(grass.at(edge - 0.2, Z) > 0.8 && grass.at(edge + 0.2, Z) > 0.8);
});
