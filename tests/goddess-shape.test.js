// Her body, robes and gear. Nothing is drawn: the shape is made and its points are looked at.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCloth, createGoddessShape, jointsOf, pushOut, readGoddess, SIZE } from '../src/goddess-shape.js';
import { updateStructures } from '../src/debris.js';

const bytes = fs.readFileSync(new URL('../public/models/goddess.bin', import.meta.url));
const file = readGoddess(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const GROUPS = ['crown', 'shoulderL', 'shoulderR', 'staff', 'wingL', 'wingR', 'breast', 'collar', 'bracers', 'belt'];

function stand(pose = {}, seconds = 1) {
  const scene = new THREE.Scene();
  const shape = createGoddessShape(scene, file);
  const at = new THREE.Vector3(0, 0, 0);
  for (let t = 0; t < seconds; t += 1 / 60) shape.update(1 / 60, { at, floor: 0, time: t, wings: 1, ...pose });
  return { scene, shape, at };
}

test('of the body only head, neck and hands are in the file: there is nothing under the robes', () => {
  const joints = jointsOf(file);
  for (let i = 0; i < file.region.length; i++) {
    const [x, y] = [file.position[i * 3] / 16000, file.position[i * 3 + 1] / 16000];
    if (file.region[i] !== 0) continue;
    const isHand = Math.abs(x) * SIZE > Math.abs(joints.hand_l.x) - 0.08;
    assert.ok(y > 1.46 || isHand, `skin at ${x}, ${y}`);
  }
});

test('she is about 3 m tall and has at most 12,000 triangles', () => {
  const { shape } = stand();
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const { position } = shape.mesh.geometry.attributes;
  for (let i = 0; i < position.count; i += 3) box.expandByPoint(shape.mesh.getVertexPosition(i, point));
  const head = shape.jointAt('Head', new THREE.Vector3());
  assert.ok(head.y > 2.3 && head.y < 2.8, `head at ${head.y}`);
  assert.ok(shape.triangles <= 12000, `${shape.triangles} triangles`);
});

test('her cloth hangs to the floor, never through it and never into her', () => {
  for (const pose of [{}, { up: 1 }, { clip: 'walk' }, { spread: 1, lift: 0.5 }]) {
    const { shape } = stand(pose, 2);
    const places = shape.cloth.mesh.geometry.attributes.position.array;
    let lowest = Infinity;
    for (let i = 1; i < places.length; i += 3) lowest = Math.min(lowest, places[i]);
    assert.ok(lowest >= 0 && lowest < 0.25, `hem at ${lowest}`);
    const skirt = shape.cloth.sheets[0];
    const copy = places.slice();
    for (let i = skirt.first + skirt.across; i < skirt.first + skirt.across * skirt.down; i++) {
      for (const capsule of shape.capsules.slice(0, 4)) { // her legs
        pushOut(copy, i * 3, { ...capsule, r: capsule.r * 0.8 });
      }
      assert.ok(Math.hypot(copy[i * 3] - places[i * 3], copy[i * 3 + 2] - places[i * 3 + 2]) < 0.02, `a leg through the skirt, ${pose.clip ?? ''}`);
    }
  }
});

test('cloth lags behind when she moves, and comes to rest again', () => {
  const sheet = { across: 3, down: 5, long: 1, color: () => '#ffffff', anchor: (u, out) => out.set(x + u, 2, 0), flare: (u, t, out) => out.set(0, 0, 0) };
  let x = 0;
  const cloth = createCloth([sheet]);
  const hem = () => cloth.mesh.geometry.attributes.position.getX(sheet.across * (sheet.down - 1));
  cloth.update(1 / 60, {});
  for (let i = 0; i < 3; i++) { x += 0.1; cloth.update(1 / 60, {}); }
  assert.ok(hem() < x - 0.08, `the hem is at ${hem()}, she at ${x}`);
  for (let i = 0; i < 300; i++) cloth.update(1 / 60, {});
  assert.ok(Math.abs(hem() - x) < 0.1);
});

test('every piece of her gear can break off and falls', () => {
  const { shape } = stand();
  for (const group of GROUPS) {
    assert.ok(shape.has(group), group);
    const off = shape.breakOff(group, new THREE.Vector3(1, 2, 0));
    assert.ok(off.length > 0 && off.every((p) => p.state === 'loose' && !p.worn), group);
    assert.ok(!shape.has(group));
  }
  updateStructures([{ kind: 'thing', center: new THREE.Vector3(), pieces: shape.pieces }], 1 / 60);
  shape.update(1 / 60, { at: new THREE.Vector3(), floor: 0 });
  shape.staffTip(new THREE.Vector3());
  shape.dispose();
});

test('when she is put away the picture of her bones leaves the graphics card too', () => {
  const { scene, shape } = stand({}, 0.1);
  let mesh = null;
  scene.traverse((part) => { if (part.isSkinnedMesh) mesh = part; });
  mesh.skeleton.computeBoneTexture();
  let isFreed = false;
  mesh.skeleton.boneTexture.addEventListener('dispose', () => { isFreed = true; });
  shape.dispose();
  assert.ok(isFreed);
});
