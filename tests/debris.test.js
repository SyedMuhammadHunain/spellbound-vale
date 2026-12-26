import './own-story-only.js'; // the far lands bring their own pools
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTower, createHouse } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { createPiece, explode, findBroken, ignite, isDamaged, loosen, rebuild, swayOf, updateStructures } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';
import { feltHeight, groundHeight, pondAt, pondRadius, waterHeight, PONDS, TOWERS, HOUSES, TREES } from '../src/ground.js';

const engines = new Map(); // one for each building under test
function run([structure], seconds) {
  if (!engines.has(structure)) engines.set(structure, createPhysics([structure]));
  for (let t = 0; t < seconds; t += 1 / 60) {
    updateStructures([structure], 1 / 60);
    engines.get(structure).update(1 / 60);
  }
}
const loose = (s) => s.pieces.filter((p) => p.state !== 'solid').length;

function hitTower() {
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  const point = tower.center.clone().add(new THREE.Vector3(0, 2, 2.4));
  explode([tower], point, 4.2, 15, true);
  return tower;
}

test('the garden has the promised number of things', () => {
  assert.deepEqual([TOWERS, HOUSES, TREES, PONDS].map((l) => l.length), [2, 2, 3, 8]);
});

test('one fireball breaks a tower into at least 30 pieces', () => {
  assert.ok(loose(hitTower()) >= 30);
});

test('hitting the bottom brings down the top', () => {
  const tower = hitTower();
  assert.ok(tower.pieces.filter((p) => p.layer >= 14).every((p) => p.state === 'loose'));
});

test('fallen pieces come to rest on the ground, not in it', () => {
  const tower = hitTower();
  run([tower], 15);
  for (const p of tower.pieces.filter((q) => q.state !== 'solid')) {
    const height = p.position.y - feltHeight(p.position.x, p.position.z);
    assert.ok(height > 0 && height < 9, `height ${height}`); // some lie on what still stands
  }
  assert.ok(tower.pieces.filter((p) => p.state === 'loose').length < 10);
});

test('a broken tower stays broken', () => {
  const tower = hitTower();
  run([tower], 5);
  const before = loose(tower);
  run([tower], 20);
  assert.equal(loose(tower), before);
});

test('heal puts every piece back exactly', () => {
  for (const s of [hitTower(), createHouse(21, -5, '#d9743a'), createTree(9, 2)]) {
    s.pieces.forEach(ignite);
    s.pieces.slice(0, 20).forEach((p) => loosen(p, new THREE.Vector3(3, 5, 0)));
    run([s], 6);
    assert.ok(isDamaged(s));
    rebuild(s);
    run([s], 6);
    assert.ok(!isDamaged(s));
    for (const p of s.pieces) {
      assert.equal(p.state, 'solid');
      assert.ok(p.position.distanceTo(p.home.position) < 1e-6);
      assert.ok(p.scale.distanceTo(p.home.scale) < 1e-6);
      assert.equal(p.color.getHex(), p.home.color.getHex());
    }
  }
});

test('fire spreads through a tree and burns the leaves away', () => {
  const tree = createTree(9, 2);
  tree.pieces.filter((p) => p.leaf).slice(0, 3).forEach(ignite); // a single leaf sometimes goes out before others catch fire
  run([tree], 30);
  const leaves = tree.pieces.filter((p) => p.leaf);
  assert.ok(leaves.filter((p) => p.scale.x < 0.01).length > leaves.length * 0.8);
});

test('ponds hold water below their edge and above their floor', () => {
  for (const pond of PONDS) {
    assert.equal(pondAt(pond.x, pond.z), pond);
    assert.ok(groundHeight(pond.x, pond.z) < waterHeight(pond));
    assert.ok(groundHeight(pond.x + pondRadius(pond, 0) + 0.1, pond.z) > waterHeight(pond));
  }
});

test('heal finds rubble even when the player aims a little past it', () => {
  const tower = hitTower();
  const eyes = new THREE.Vector3(0, 4, 8);
  const behind = tower.center.clone().sub(eyes).multiplyScalar(1.8).add(eyes);
  assert.equal(findBroken([tower], eyes, behind), tower);
});

test('heal ignores whole buildings and rubble off to the side', () => {
  const eyes = new THREE.Vector3(0, 4, 8);
  const whole = createTower(TOWERS[1].x, TOWERS[1].z, '#3f6fd1');
  assert.equal(findBroken([whole], eyes, whole.center), undefined);
  assert.equal(findBroken([hitTower()], eyes, new THREE.Vector3(30, 0, 10)), undefined);
});

test('a standing tree sways, more at the top, and most near a storm', () => {
  const tree = createTree(9, 2);
  const trunk = tree.pieces[0];
  const crown = tree.pieces.reduce((a, b) => (a.position.y > b.position.y ? a : b));
  const widest = (piece, storm) => Math.max(...Array.from({ length: 100 }, (_, i) => swayOf(piece, tree, i / 10, storm).length()));
  const calm = new THREE.Vector4(0, 0, 0, 0);
  assert.ok(widest(crown, calm) > 0.03 && widest(crown, calm) < 0.4, `${widest(crown, calm)}`);
  assert.ok(widest(trunk, calm) < 0.01);
  assert.ok(widest(crown, new THREE.Vector4(tree.center.x + 5, tree.center.z, 0, 1)) > widest(crown, calm) * 2);
});

test('fallen pieces and buildings do not sway', () => {
  const calm = new THREE.Vector4(0, 0, 0, 0);
  const tree = createTree(9, 2);
  loosen(tree.pieces.at(-1), new THREE.Vector3());
  assert.equal(swayOf(tree.pieces.at(-1), tree, 1, calm).length(), 0);
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  assert.equal(swayOf(tower.pieces.at(-1), tower, 1, calm).length(), 0);
});

test('about half of the torn bunches of leaves fall apart at once, no wood does, and healing brings them all back', () => {
  const of = (options) => createPiece({ shape: 'box', position: new THREE.Vector3(0, 30, 0), scale: new THREE.Vector3(1, 1, 1), color: 'green', ...options });
  const leaves = Array.from({ length: 200 }, () => of({ leaf: true, shape: 'leaves' }));
  const wood = Array.from({ length: 20 }, () => of({ burns: true }));
  const tree = { kind: 'tree', center: new THREE.Vector3(0, 30, 0), pieces: [...leaves, ...wood] };
  for (const piece of tree.pieces) loosen(piece, new THREE.Vector3());
  for (let t = 0; t < 1; t += 1 / 60) updateStructures([tree], 1 / 60);
  const gone = tree.pieces.filter((p) => p.scale.x < 0.01);
  assert.ok(gone.length > 60 && gone.length < 140, `${gone.length}`);
  assert.ok(gone.every((p) => p.leaf));
  rebuild(tree);
  for (let t = 0; t < 2; t += 1 / 60) updateStructures([tree], 1 / 60);
  assert.ok(tree.pieces.every((p) => p.state === 'solid' && p.scale.x > 0.99));
});
