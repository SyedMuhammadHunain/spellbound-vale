import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, loosen } from '../src/debris.js';
import { createFallingLeaves, quietCorners } from '../src/falling-leaves.js';
import { groundHeight, PONDS, riverAt, waterAt, waterHeight } from '../src/ground.js';
import { createPlant, looks } from '../src/trees.js';

const calm = new THREE.Vector4(0, 0, 0, 0);
const still = new THREE.Vector3();
const GREEN = new THREE.Color('#5fae3d');
const [X, Z] = [120, 60]; // open land

function siteOf(look, x = X, z = Z) {
  const { height, reach } = looks[look];
  return { look, x, y: groundHeight(x, z), z, size: 1, angle: 0, height, reach };
}

function setup(...looksHere) {
  const sites = looksHere.map((look, i) => siteOf(look, X + i * 8));
  const falling = createFallingLeaves(sites);
  const feet = new THREE.Vector3(X, groundHeight(X, Z), Z);
  const run = (seconds, { velocity = still, storm = calm, at = feet } = {}) => {
    for (let t = 0; t < seconds; t += 1 / 60) falling.update(1 / 60, at, velocity, storm);
  };
  return { sites, falling, feet, run };
}

test('leaves fall one by one from a leafy tree near her, in its colours', () => {
  const { falling, run } = setup('maple');
  run(8);
  assert.ok(falling.leaves.length >= 8 && falling.leaves.length < 45, `${falling.leaves.length}`);
  for (const { color } of falling.leaves) assert.ok(color.r > color.g * 1.5, 'red like the maple');
});

test('pines lose very few, blossom trees and stones none', () => {
  const pine = setup('pine');
  pine.run(8);
  assert.ok(pine.falling.leaves.length < 10);
  const other = setup('blossom', 'stone0');
  other.run(8);
  assert.equal(other.falling.leaves.length, 0);
});

test('nothing falls from trees far away', () => {
  const { falling, run } = setup('oak');
  run(8, { at: new THREE.Vector3(X + 100, 0, Z) });
  assert.equal(falling.leaves.length, 0);
});

test('a leaf swings down, lies on the ground for some seconds and is gone', () => {
  const { falling, run } = setup();
  falling.add(new THREE.Vector3(X, groundHeight(X, Z) + 3, Z), GREEN);
  const [leaf] = falling.leaves;
  run(1);
  assert.ok(!leaf.isLying);
  run(6);
  assert.ok(leaf.isLying);
  assert.ok(Math.abs(leaf.position.y - groundHeight(leaf.position.x, leaf.position.z)) < 0.15);
  run(9);
  assert.equal(falling.leaves.length, 0);
});

test('on a pond it floats', () => {
  const pond = PONDS.find((p) => p.wobble);
  const { falling, run } = setup();
  falling.add(new THREE.Vector3(pond.x, waterHeight(pond) + 1, pond.z), GREEN);
  run(4);
  const [leaf] = falling.leaves;
  assert.ok(leaf.isAfloat);
  assert.ok(Math.abs(leaf.position.y - waterHeight(pond)) < 0.3);
});

test('running through lying leaves whirls them up, walking does not', () => {
  const { falling, feet, run } = setup();
  for (let i = 0; i < 10; i++) falling.add(feet.clone().setY(feet.y + 0.1), GREEN);
  run(0.5);
  assert.ok(falling.leaves.every((leaf) => leaf.isLying));
  run(0.3, { velocity: new THREE.Vector3(6, 0, 0) });
  assert.ok(falling.leaves.every((leaf) => leaf.isLying));
  run(0.3, { velocity: new THREE.Vector3(11, 0, 0) });
  assert.ok(falling.leaves.every((leaf) => !leaf.isLying && leaf.position.y > feet.y + 0.2));
});

test('an explosion and the storm whirl them up', () => {
  const { falling, feet, run } = setup();
  const lay = () => { falling.leaves.length = 0; falling.add(feet.clone().setY(feet.y + 0.1), GREEN); run(0.5); return falling.leaves[0]; };
  const blown = lay();
  falling.blow(feet.clone().add(new THREE.Vector3(2, 0, 0)), 4);
  run(0.3);
  assert.ok(blown.position.y > feet.y + 0.5 && blown.position.x < feet.x);
  const swirled = lay();
  run(1, { storm: new THREE.Vector4(feet.x + 3, feet.z, 0, 1) });
  assert.ok(swirled.position.y > feet.y + 1.5, `${swirled.position.y - feet.y} m`);
});

test('a tree that is hit loses a cloud of leaves at once', () => {
  const { sites: [site], falling, run } = setup('oak');
  Object.assign(site, { isAwake: true, structure: createPlant(site) });
  run(0.1);
  const before = falling.leaves.length;
  explode([site.structure], new THREE.Vector3(site.x, site.y + 5, site.z), 4, 11, false);
  run(0.05);
  assert.ok(falling.leaves.length - before >= 20, `${falling.leaves.length - before}`);
});

test('there are never more than 200', () => {
  const { sites, falling, run } = setup(...Array(12).fill('oak'));
  for (const site of sites) Object.assign(site, { isAwake: true, structure: createPlant(site) });
  run(0.1);
  for (const { structure } of sites) for (const p of structure.pieces) if (p.leaf) loosen(p, still);
  run(0.1);
  assert.equal(falling.leaves.length, 200);
});

test('an explosion tears petals from the flowers there, in their colour, and none where no flowers are', () => {
  const { falling, feet } = setup();
  const colors = [new THREE.Color('#ff0000')];
  falling.tearPetals(feet, 4, () => ({ share: 0, kind: 0 }), colors);
  assert.equal(falling.leaves.length, 0);
  falling.tearPetals(feet, 4, () => ({ share: 1, kind: 0 }), colors);
  assert.ok(falling.leaves.length > 20);
  assert.ok(falling.leaves.every(({ color }) => color.r > 0.9 && color.g === 0));
});

test('a bush she runs through loses a few leaves of its colour', () => {
  const { falling, feet } = setup();
  falling.brush({ x: feet.x, z: feet.z, height: 1, color: new THREE.Color('#00ff00') }, new THREE.Vector3(9, 0, 0));
  assert.ok(falling.leaves.length >= 2 && falling.leaves.length <= 5);
  assert.ok(falling.leaves.every(({ color, velocity }) => color.g > 0.9 && color.r === 0 && velocity.y > 1));
});

test('leaves on the canal and the river gather in quiet corners, stay a while and drift on', () => {
  assert.ok(quietCorners.length > 8, `${quietCorners.length} corners`);
  for (const { x, z } of quietCorners) assert.ok(waterAt(x, z), `${x}, ${z} is dry`);
  const { falling, run } = setup();
  const corner = quietCorners[Math.floor(quietCorners.length / 2)];
  const { flow } = riverAt(corner.x, corner.z);
  const speed = Math.hypot(flow.x, flow.z);
  for (let i = 0; i < 12; i++) falling.add(new THREE.Vector3(corner.x - (flow.x / speed) * (2 + i * 0.3), waterHeight(riverAt(corner.x, corner.z)) + 0.05, corner.z - (flow.z / speed) * (2 + i * 0.3)), GREEN);
  const gathered = () => falling.leaves.filter(({ position }) => Math.hypot(position.x - corner.x, position.z - corner.z) < 1.1).length;
  run(9);
  assert.ok(gathered() >= 5, `${gathered()} lie there`);
  run(24);
  assert.ok(gathered() <= 3, `${gathered()} still lie there`);
});
