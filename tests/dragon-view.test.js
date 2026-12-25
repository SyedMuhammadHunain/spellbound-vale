// The good dragons as they are drawn: many builds and colours, few drawings.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DETAIL, dragonBody, TAIL_BONES, NECK_BONES } from '../src/dragon-body.js';
import { BUILD_NAMES, COLOR_NAMES, createDragonView, createPose, FAR_MOST, NEAR, NEAR_MOST } from '../src/dragon-view.js';

const dragon = (o = {}) => ({ x: 0, y: 10, z: 0, yaw: 0, pitch: 0, roll: 0, size: 6, build: 0, color: 0, pose: createPose(), ...o });
const twelve = () => Array.from({ length: 12 }, (_, i) => dragon({ x: i * 30, build: i % 3, color: i % 6 }));

test('there are three builds and six colours', () => {
  assert.equal(BUILD_NAMES.length, 3);
  assert.equal(COLOR_NAMES.length, 6);
});

test('every build and both poses have the same points, so that one drawing can show them all', () => {
  for (const detail of Object.values(DETAIL)) {
    const counts = new Set();
    for (const name of BUILD_NAMES) for (const pose of ['open', 'folded']) counts.add(dragonBody(name, detail, pose).points.length);
    assert.equal(counts.size, 1);
  }
});

test('near ones have about 3,500 triangles and far ones a few hundred', () => {
  const view = createDragonView(new THREE.Scene());
  assert.ok(view.triangles.near > 2500 && view.triangles.near < 4000, `${view.triangles.near}`);
  assert.ok(view.triangles.far < 450, `${view.triangles.far}`);
});

test('all of them are two drawings, and only the near one casts a shadow', () => {
  const scene = new THREE.Scene();
  const view = createDragonView(scene);
  view.draw(twelve(), new THREE.Vector3(0, 10, 5));
  assert.equal(scene.children.length, 2);
  const [near, far] = view.meshes;
  assert.equal(near.count + far.count, 12);
  assert.ok(near.count <= NEAR_MOST && near.count > 0);
  assert.ok(near.castShadow && !far.castShadow);
});

test('the nearest three within 70 m are fine ones, and none farther than 700 m is drawn', () => {
  const view = createDragonView(new THREE.Scene());
  const [near, far] = view.meshes;
  view.draw([dragon({ x: NEAR + 1 }), dragon({ x: FAR_MOST + 1 })], new THREE.Vector3(0, 10, 0));
  assert.deepEqual([near.count, far.count], [0, 1]);
  assert.ok(!near.visible);
  view.draw([1, 2, 3, 4, 5].map((i) => dragon({ x: i * 5 })), new THREE.Vector3(0, 10, 0));
  assert.deepEqual([near.count, far.count], [3, 2]);
});

test('every point of the body hangs on bones that exist, and they share it out in full', () => {
  const { points } = dragonBody('storm', DETAIL.great);
  const known = new Set(['body', 'head', 'jaw', ...Array.from({ length: TAIL_BONES }, (_, i) => `tail${i}`), ...Array.from({ length: NECK_BONES }, (_, i) => `neck${i}`)]);
  for (const side of ['L', 'R']) for (const name of ['arm', 'fore', 'finger0', 'finger1', 'finger2', 'finger3']) known.add(name + side);
  for (let i = 0; i < 4; i++) for (const name of ['hip', 'knee', 'foot']) known.add(name + i);
  for (const p of points) {
    let sum = 0;
    for (const [name, weight] of p.bones) {
      assert.ok(known.has(name), name);
      sum += weight;
    }
    assert.ok(Math.abs(sum - 1) < 1e-6, `${p.part} ${sum}`);
  }
});

test('the nose moves with the neck, and stands before the head', () => {
  const view = createDragonView(new THREE.Scene());
  const d = dragon({ pose: { ...createPose(), stand: 1 }, y: 0, size: 10 });
  const nose = view.placeOf(d, 'nose', new THREE.Vector3()).clone();
  const head = view.placeOf(d, 'head', new THREE.Vector3()).clone();
  assert.ok(nose.z > head.z + 0.5 && nose.y > 2, `${nose.toArray()}`);
  d.pose.neckPitch = 0.5;
  assert.ok(view.placeOf(d, 'nose', new THREE.Vector3()).y > nose.y + 0.3);
  d.pose.neckPitch = 0;
  d.pose.neckYaw = 0.5;
  assert.ok(view.placeOf(d, 'nose', new THREE.Vector3()).x > nose.x + 0.3);
});
