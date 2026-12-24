import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { cropShapes } from '../src/crop-shapes.js';
import { createCrops, patchesOf } from '../src/crops.js';
import { AGES, CROPS, FIELDS, plantsOf } from '../src/fields.js';

const triangles = ({ index }) => index.length / 3;

test('every kind has a shape for each age, simpler the further away it is', () => {
  for (const kind of Object.keys(CROPS)) {
    for (let age = 0; age < AGES; age++) {
      const looks = cropShapes[`${kind}-${age}`];
      const [near, further, far] = looks.map(triangles);
      assert.ok(near <= 700 && further <= 260 && far <= 40 && further <= near && far <= further, `${kind}-${age}: ${near}, ${further}, ${far}`);
      for (const { points, normals, parts, index } of looks) {
        assert.ok(Math.max(...index) < parts.length && points.length === parts.length * 3 && normals.length === points.length);
        assert.ok(points.every(Number.isFinite) && normals.every(Number.isFinite));
      }
    }
    assert.ok(cropShapes[`${kind}-0`][0].high < cropShapes[`${kind}-2`][0].high, `${kind} does not grow`);
  }
});

test('what is loaded for the fields is small, and its makers are named', () => {
  assert.ok(fs.statSync('public/models/crops.bin').size < 300_000);
  assert.match(fs.readFileSync('public/models/LICENSE.txt', 'utf8'), /crops\.bin[^]*Quaternius/); // and nowhere on the screen, see words.test.js
});

test('patches hold every plant once', () => {
  const patches = patchesOf();
  const inFields = FIELDS.flatMap(plantsOf).reduce((sum, { places }) => sum + places.length, 0);
  assert.equal(patches.reduce((sum, { places }) => sum + places.length, 0), inFields);
  for (const { places, center, radius } of patches) for (let i = 0; i < places.length; i += 4) assert.ok(Math.hypot(places[i] - center.x, places[i + 1] - center.z) < radius);
});

test('only what is seen is drawn, with all leaves only near her', () => {
  const crops = createCrops(new THREE.Scene(), {}, { value: new THREE.Vector4() });
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 900);
  const look = (from, to) => {
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    crops.draw(camera);
    return [0, 1, 2].map((n) => crops.groups.reduce((sum, { looks }) => sum + (looks[n].mesh.visible ? looks[n].geometry.instanceCount : 0), 0));
  };
  for (let i = 0; i < 3; i++) look([0, 2, 0], [-10, 2, 0]); // behind the menu everything is drawn once
  assert.deepEqual(look([0, 2, 0], [-10, 2, 0]), [0, 0, 0]);
  const [near, further, far] = look([262, 0, -24], [262, -2, 0]);
  assert.ok(near > 100 && near < 2500 && further > 200 && far > 500, `${near}, ${further}, ${far}`);
});
