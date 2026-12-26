import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { armour, GEM } from '../src/rani-armour.js';
import { createRaniShape, readRani, SCALE } from '../src/rani-shape.js';

const bytes = fs.readFileSync(new URL('../public/models/rani.bin', import.meta.url));
const file = readRani(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const at = new THREE.Vector3(0, 0, -75);
const make = () => {
  const shape = createRaniShape(new THREE.Scene(), file);
  shape.update(0.1, { at, look: new THREE.Vector3(0, 2, 0) });
  return shape;
};
const triangles = (geometry) => (geometry.index ?? geometry.attributes.position).count / 3;

test('the file and her near body are within the limits of the spec', () => {
  assert.ok(bytes.length <= 500_000, `${bytes.length}`);
  assert.ok(file.bones.length <= 40);
  const shape = make();
  assert.ok(triangles(shape.body.geometry) <= 30_000, `${triangles(shape.body.geometry)}`);
  assert.ok(shape.parts.length <= 40 && shape.parts.length >= 25, `${shape.parts.length} parts`);
});

test('she is 90 times a human, and her head stands high above the island', () => {
  const shape = make();
  const head = shape.jointAt('Head', new THREE.Vector3());
  assert.equal(shape.root.scale.x, SCALE);
  assert.ok(head.y > 25 && head.y < 50, `${head.y}`);
});

test('crown and diamond sit on her head, not before it', () => {
  let front = 0; // of the skin at the height of the diamond
  for (let i = 0; i < file.region.length; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => file.position[i * 3 + k] / 16000);
    if (file.region[i] === 0 && Math.abs(y - GEM.y) < 0.012 && Math.abs(x) < 0.012) front = Math.max(front, z);
  }
  assert.ok(front > 0 && GEM.z - front < 0.02, `skin ${front}, stone ${GEM.z}`);
  const joints = Object.fromEntries(file.bones.map((name, i) => [name, new THREE.Vector3(...file.joints[i])]));
  const crown = armour(joints).find((part) => part.name === 'crown').geometry;
  crown.computeBoundingBox();
  assert.ok(crown.boundingBox.max.z < 0.13 && crown.boundingBox.min.y > 1.66);
});

test('she is covered from every side from the throat down to the clouds', () => {
  const shape = make();
  const solid = new THREE.Mesh(shape.body.geometry.clone(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const matter = shape.body.geometry.attributes.matter;
  const ray = new THREE.Raycaster();
  for (let y = 0.96; y < 1.47; y += 0.03) {
    for (let turn = 0; turn < 16; turn++) {
      const way = new THREE.Vector3(Math.sin((turn / 16) * Math.PI * 2), 0, Math.cos((turn / 16) * Math.PI * 2));
      ray.set(way.clone().multiplyScalar(0.24).setY(y), way.clone().negate()); // from within the reach of her arms
      const [hit] = ray.intersectObject(solid);
      assert.ok(hit, `open at ${y}, turn ${turn}`);
      assert.notEqual(matter.getX(hit.face.a), 0, `skin at ${y}, turn ${turn}`);
    }
  }
});

test('pieces come off as real pieces of the world, and she can be whole again as she was', () => {
  const shape = make();
  assert.ok(shape.has('horn_l'));
  const off = shape.breakOff('horn_l', new THREE.Vector3(0, 0, 5));
  assert.ok(off.length >= 1 && off.every((piece) => piece.state === 'loose'));
  assert.ok(off[0].scale.length() > 5, 'large as she is');
  assert.ok(!shape.has('horn_l'));
  shape.wear(new Set());
  assert.ok(shape.has('horn_l'));
  shape.wear(new Set(['crown']));
  assert.ok(!shape.has('crown') && shape.has('horn_l'));
});

test('every spell that is seen on her runs without harm, and her hand goes where it is asked', () => {
  const shape = make();
  const point = shape.jointAt('heart', new THREE.Vector3());
  for (const spell of ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame']) shape.react(spell, point);
  const to = new THREE.Vector3(14, 3, -45);
  for (let i = 0; i < 60; i++) shape.update(0.1, { at, look: new THREE.Vector3(), hand_l: { at: to } });
  assert.ok(shape.jointAt('hand_l', new THREE.Vector3()).distanceTo(to) < 6, `${shape.jointAt('hand_l', new THREE.Vector3()).distanceTo(to)}`);
});

test('her arm grows to reach what she strikes, so that the hand lands where the warning was', () => {
  const shape = make();
  const target = new THREE.Vector3(0, 2, 23); // where her own arm would end thirty metres short
  for (let i = 0; i < 80; i++) shape.update(0.1, { at, look: new THREE.Vector3(0, 2, 30), hand_l: { at: target, curl: 0.2, fast: 20 }, lean: new THREE.Vector3(0, 0, 34) });
  const wrist = shape.jointAt('hand_l', new THREE.Vector3());
  assert.ok(wrist.distanceTo(target) < 4, `${wrist.toArray().map(Math.round)}`);
});
