// The look of the grass: calm, in wide soft patches of colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundHeight, regionAt } from '../src/ground.js';
import { groundColor } from '../src/land.js';
import { pathAt } from '../src/paths.js';
import { FIELDS } from '../src/plants.js';

const difference = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
const at = (x, z) => groundColor(x, z, groundHeight(x, z), new THREE.Color());
const isMeadow = (x, z) => Object.values(regionAt(x, z)).every((share) => share === 0) && pathAt(x, z) === 0;

test('the meadow has wide patches of colour with soft edges', () => {
  const [near, far] = [[], []];
  for (let x = -200; x < 200; x += 9) {
    for (let z = -200; z < 200; z += 9) {
      if (!isMeadow(x, z) || !isMeadow(x + 2, z) || !isMeadow(x + 16, z)) continue;
      near.push(difference(at(x, z), at(x + 2, z)));
      far.push(difference(at(x, z), at(x + 16, z)));
    }
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(near.length > 200);
  assert.ok(mean(far) > 0.065, `${mean(far)}`);
  assert.ok(mean(near) < mean(far) / 3, `${mean(near)}`);
});

test('the grass has fewer, wider blades', () => {
  const [close, wide] = FIELDS.filter((field) => !field.plant).map((field) => field.count * field.geometry().index.count / 3);
  assert.ok(close + wide < 360_000, `${close + wide} triangles`);
});
