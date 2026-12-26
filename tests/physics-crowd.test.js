import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, loosen } from '../src/debris.js';
import { createPhysics, stepFor } from '../src/physics.js';
import { groundHeight } from '../src/ground.js';

// Loose pieces in rows, a little above the ground
function heap(amount, extra = {}) {
  const pieces = Array.from({ length: amount }, (_, i) => {
    const [x, z] = [(i % 10) * 0.8, (Math.floor(i / 10) % 10) * 0.8];
    const position = new THREE.Vector3(x, groundHeight(x, z) + 1 + Math.floor(i / 100) * 0.8, z);
    return Object.assign(createPiece({ shape: 'block', position, scale: new THREE.Vector3(0.5, 0.5, 0.5), color: '#557733' }), { burns: true }, extra);
  });
  return { kind: 'tree', center: new THREE.Vector3(4, groundHeight(4, 4), 4), pieces, site: {} };
}

test('the steps grow longer only when many pieces move and the pictures are slow', () => {
  assert.equal(stepFor(50, 1 / 30), 1 / 60);
  assert.equal(stepFor(150, 1 / 60), 1 / 60);
  assert.equal(stepFor(150, 1 / 30), 1 / 40);
  assert.equal(stepFor(350, 1 / 60), 1 / 40);
  assert.equal(stepFor(450, 1 / 60), 1 / 30);
});

test('with slow pictures the pieces still come to rest on the ground, not in it', () => {
  const tree = heap(250);
  const physics = createPhysics([tree]);
  for (const piece of tree.pieces) loosen(piece, new THREE.Vector3(0, 0, 0));
  // Half of the heaps lie still after 5 s; one in a hundred, in which a last block tips over late, needs up to 17 s
  for (let i = 0; i < 900 && (i < 60 || tree.pieces.some(({ state }) => state !== 'resting')); i++) physics.update(1 / 30);
  for (const { position, state } of tree.pieces) {
    assert.ok(position.y > groundHeight(position.x, position.z) + 0.1, `${state} ${position.y - groundHeight(position.x, position.z)}`);
    assert.equal(state, 'resting');
  }
});

test('a flying branch wakes the sleeping trees it comes to, a flying leaf does not', () => {
  for (const [leaf, wakes] of [[false, true], [true, false]]) {
    const tree = heap(1, { leaf });
    let woken = 0;
    const physics = createPhysics([tree], { wakeNear: () => woken++ });
    loosen(tree.pieces[0], new THREE.Vector3(6, 3, 0));
    tree.pieces[0].isBursting = false;
    for (let i = 0; i < 20; i++) physics.update(1 / 60);
    assert.equal(woken > 0, wakes, `leaf ${leaf}`);
  }
});
