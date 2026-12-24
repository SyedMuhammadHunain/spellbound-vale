import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNearMiss } from '../src/near-miss.js';

const feet = new THREE.Vector3(0, 0, 0);
// A piece that flies from a place with a speed; it stops at the ground.
function fly(from, velocity, { size = 0.8, wasHit = false, ...more } = {}) {
  const piece = { state: 'loose', position: new THREE.Vector3(...from), velocity: new THREE.Vector3(...velocity), scale: new THREE.Vector3(size, size, size), ...more };
  const misses = createNearMiss();
  let count = 0;
  for (let t = 0; t < 2; t += 1 / 60) {
    piece.position.addScaledVector(piece.velocity, 1 / 60);
    if (piece.position.y < 0.3) { piece.position.y = 0.3; piece.velocity.set(0, 0, 0); }
    if (wasHit && piece.position.length() < 1.5) misses.hit();
    if (misses.update(1 / 60, [{ center: feet, pieces: [piece] }], feet)) count++;
  }
  return count;
}

test('a heavy piece that flies or falls just past her is a near miss, once', () => {
  assert.equal(fly([-8, 1, 1.2], [12, 0, 0]), 1, 'past her');
  assert.equal(fly([1.3, 9, 0], [0, -11, 0]), 1, 'down beside her');
});

test('what is far, slow, light, a leaf or hits her is none', () => {
  assert.equal(fly([-8, 1, 5], [12, 0, 0]), 0, 'far');
  assert.equal(fly([-2, 1, 1.2], [2, 0, 0]), 0, 'slow');
  assert.equal(fly([-8, 1, 1.2], [12, 0, 0], { size: 0.15 }), 0, 'light');
  assert.equal(fly([-8, 1, 1.2], [12, 0, 0], { leaf: true }), 0, 'a leaf');
  assert.equal(fly([-8, 1, 0.5], [12, 0, 0], { wasHit: true }), 0, 'it hits her');
  assert.equal(fly([1, 1, 0], [12, 0, 0]), 0, 'it flies away from her');
});
