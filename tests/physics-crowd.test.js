import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, loosen } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';

// A tree-like heap high in the air: branches, and leaves round them
function crown(branches, leaves) {
  const pieces = Array.from({ length: branches + leaves }, (_, i) => {
    const isLeaf = i >= branches;
    const position = new THREE.Vector3((i % 12) * 1.5, 30 + Math.floor(i / 144) * 1.5, (Math.floor(i / 12) % 12) * 1.5);
    const piece = createPiece({ shape: isLeaf ? 'leaf' : 'block', position, scale: new THREE.Vector3(0.5, 0.5, 0.5), color: '#557733' });
    Object.assign(piece, { leaf: isLeaf, burns: true });
    return piece;
  });
  return { kind: 'tree', center: new THREE.Vector3(8, 30, 8), pieces, site: {} };
}

function tearAll(branches, leaves) {
  const tree = crown(branches, leaves);
  const physics = createPhysics([tree]);
  for (const piece of tree.pieces) loosen(piece, new THREE.Vector3(0, 1, 0));
  for (const piece of tree.pieces) piece.isBursting = false;
  physics.update(1 / 60);
  return tree.pieces;
}

test('in a crowd of falling pieces, leaves that are torn off are gone at once, branches fall', () => {
  const pieces = tearAll(100, 300);
  const falling = pieces.filter((p) => p.body?.kind === 'moving');
  assert.equal(falling.filter((p) => !p.leaf).length, 100);
  assert.ok(falling.length <= 121, `${falling.length}`);
  assert.ok(pieces.filter((p) => p.leaf && p.state === 'gone').length >= 279);
});

test('while few pieces are falling, every leaf falls', () => {
  const pieces = tearAll(10, 90);
  assert.ok(pieces.every((p) => p.body.kind === 'moving'));
});
