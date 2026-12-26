import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createBeastShape, loadBeast, PEOPLE, readBeast } from '../src/beast-shape.js';

const bytes = fs.readFileSync(new URL('../public/models/beast.bin', import.meta.url));
const file = readBeast(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const MOST = { tuva: 17000, hesk: 17000, sorrel: 17000, odran: 26000 };

for (const who of Object.keys(PEOPLE)) {
  test(`${who} is one drawing, with a tail that swings`, () => {
    const scene = new THREE.Scene();
    const shape = createBeastShape(scene, file, who);
    assert.ok(shape.triangles < MOST[who], `${shape.triangles} triangles`);
    assert.ok([...shape.mesh.geometry.attributes.position.array].every(Number.isFinite));
    assert.ok(shape.pieces.length <= 40);
    const tip = new THREE.Vector3();
    const at = new THREE.Vector3(10, 2, 5);
    shape.update(0.016, { at });
    const first = shape.jointAt('tail4', tip).x;
    let swung = 0;
    for (let i = 0; i < 40; i++) {
      shape.update(0.03, { at });
      swung = Math.max(swung, Math.abs(shape.jointAt('tail4', tip).x - first));
    }
    assert.ok(swung > 0.02, 'it has swung');
    for (const clip of Object.keys(file.clips)) shape.update(0.2, { at, clip, show: { jaw: 1, headUp: 1, ears: 1 } });
    const head = shape.jointAt('Head', tip).y;
    assert.ok(head > 2.3 && head < 5.5);
    shape.dispose();
    assert.equal(scene.children.length, 0);
  });
}

test('what Odran wears can break off him, and he has nothing left of it', () => {
  const shape = createBeastShape(new THREE.Scene(), file, 'odran');
  shape.update(0.016, { at: new THREE.Vector3() });
  assert.ok(shape.has('shield') && shape.has('bronze') && shape.has('coat'));
  const off = ['shield', 'bronze', 'coat', 'staff'].flatMap((group) => shape.breakOff(group, new THREE.Vector3(0, 2, 0)));
  assert.equal(off.length, shape.pieces.length);
  assert.ok(off.every((piece) => piece.state !== 'solid'));
  assert.ok(!shape.has('bronze'));
});

test('one of the beast people who goes takes the picture of its bones along from the graphics card', () => {
  const shape = createBeastShape(new THREE.Scene(), file, 'hesk');
  shape.mesh.skeleton.computeBoneTexture();
  let isFreed = false;
  shape.mesh.skeleton.boneTexture.addEventListener('dispose', () => { isFreed = true; });
  shape.dispose();
  assert.ok(isFreed);
});

test('their bones are read once, so that the drawings made from them are not made again at each visit', async (t) => {
  let asked = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    asked++;
    return { arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
  });
  assert.equal(await loadBeast('/once.bin'), await loadBeast('/once.bin'));
  assert.equal(asked, 1);
});
