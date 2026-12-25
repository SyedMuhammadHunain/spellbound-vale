// His body: 16 parts, about 420 stones, 48 m high standing and a low hill asleep, and few draw calls.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { kneelPose, PARTS, PLATE_NAMES, POSES, solve } from '../src/stone-giant-pose.js';
import { buildStones, createStoneGiantShape, MOST_STONES } from '../src/stone-giant-shape.js';

const materials = { solid: new THREE.MeshToonMaterial() };
const make = () => createStoneGiantShape(new THREE.Scene(), materials);
const origin = new THREE.Vector3();

function boxOf(pose) {
  const shape = make();
  shape.setPose(pose, origin, 0);
  shape.draw(1 / 60, {});
  const box = new THREE.Box3();
  for (const { piece } of shape.stones) box.expandByPoint(piece.position.clone().addScalar(piece.scale.y / 2)).expandByPoint(piece.position.clone().addScalar(-piece.scale.y / 2));
  return { box, shape };
}

test('16 parts and some 420 stones, every part no longer than 20 m', () => {
  const stones = buildStones();
  assert.equal(PARTS.length, 16);
  assert.ok(stones.length >= 380 && stones.length <= MOST_STONES, `${stones.length}`);
  for (const part of PARTS) {
    const own = stones.filter((s) => s.part === part && !s.isTurf);
    assert.ok(own.length >= 5, part);
    const box = new THREE.Box3().setFromPoints(own.map((s) => s.at));
    assert.ok(Math.max(...box.getSize(new THREE.Vector3()).toArray()) < 20, part);
  }
  for (const name of PLATE_NAMES) assert.equal(stones.filter((s) => s.plate === name).length, 5, name);
});

test('standing he is about 48 m high, asleep a hill about 17 m high', () => {
  const up = boxOf(POSES.stand).box;
  assert.ok(up.max.y > 45 && up.max.y < 53, `${up.max.y}`);
  assert.ok(up.min.y > -2.5, `${up.min.y}`);
  const asleep = boxOf(POSES.sleep).box;
  assert.ok(asleep.max.y > 14 && asleep.max.y < 23, `${asleep.max.y}`);
  assert.ok(asleep.max.x - asleep.min.x > 30);
});

test('16 draw calls at most, with shadows', () => {
  const { group } = make();
  let calls = 0;
  group.traverse((o) => { if (o.isMesh) calls += o.castShadow ? 2 : 1; });
  assert.ok(calls <= 16, `${calls}`);
});

test('no stone has a body while it is on him; broken off, it meets only the ground and crumbles', () => {
  const { shape } = boxOf(POSES.stand);
  for (const { piece } of shape.stones) assert.ok(piece.lives && piece.worn && piece.passes);
  const piece = shape.platePieces('kneeL')[0];
  assert.ok(shape.breakOff(piece, new THREE.Vector3(1, 0, 0)));
  assert.equal(piece.state, 'loose');
  for (let i = 0; i < 60 * 7; i++) shape.draw(1 / 60, {});
  assert.equal(piece.state, 'gone');
  shape.mend();
  assert.equal(piece.state, 'solid');
});

test('never more than 100 loose stones', () => {
  const { shape } = boxOf(POSES.stand);
  for (const { piece } of shape.stones.slice(0, 160)) shape.breakOff(piece, new THREE.Vector3());
  for (let i = 0; i < 90; i++) shape.draw(1 / 60, {});
  assert.ok(shape.stones.filter(({ piece }) => piece.state === 'loose').length <= 100);
});

test('the parts stay joined: no limb is pulled apart in any pose', () => {
  for (const pose of [...Object.values(POSES), kneelPose(-1), kneelPose(1)]) {
    const { joints } = solve(pose);
    for (const s of ['L', 'R']) {
      assert.ok(Math.abs(joints[`elbow${s}`].distanceTo(joints[`shoulder${s}`]) - 11) < 0.01);
      assert.ok(Math.abs(joints[`wrist${s}`].distanceTo(joints[`elbow${s}`]) - 10.5) < 0.6);
      assert.ok(Math.abs(joints[`knee${s}`].distanceTo(joints[`hip${s}`]) - 11.2) < 0.01);
    }
  }
});
