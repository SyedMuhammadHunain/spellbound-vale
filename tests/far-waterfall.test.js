// The far waterfall: high and thin, between two peaks at the edge, for the eyes only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDay } from '../src/day.js';
import { farTrees } from '../src/far-forest.js';
import { createFarWaterfall, farFallAt, FAR_FALL_TIME } from '../src/far-waterfall.js';
import { groundHeight, WALK_RADIUS } from '../src/ground.js';
import { FAR_FALL, PEAKS } from '../src/mountains.js';

const top = farFallAt(0, 0);
const foot = farFallAt(FAR_FALL_TIME, 0);

test('it is about 100 m high and stands between two peaks, out of her reach', () => {
  assert.ok(top.y - foot.y > 90 && top.y - foot.y < 110, `${top.y - foot.y} m`);
  assert.ok(Math.hypot(foot.x, foot.z) > WALK_RADIUS + 60);
  const beside = PEAKS.filter((p) => Math.hypot(p.x - top.x, p.z - top.z) < 110);
  assert.ok(beside.length >= 2);
});

test('it leaves a cliff and falls free in front of it', () => {
  assert.ok(Math.abs(groundHeight(top.x, top.z) - top.y) < 6, `${groundHeight(top.x, top.z)} and ${top.y}`);
  for (let age = 0.8; age < FAR_FALL_TIME; age += 0.2) {
    for (const side of [-5, 0, 5]) {
      const { x, y, z } = farFallAt(age, side);
      assert.ok(y > groundHeight(x, z) - 1, `${age} s: ${y} in ${groundHeight(x, z)}`);
    }
  }
});

const isFree = (eyes, goal) => {
  for (let share = 0.02; share < 0.97; share += 0.01) {
    const { x, y, z } = eyes.clone().lerp(goal, share);
    if (groundHeight(x, z) > y) return false;
  }
  return true;
};

test('it is seen from the air and from high ground, and the forest hides its foot', () => {
  const middle = farFallAt(FAR_FALL_TIME * 0.5, 0);
  assert.ok(isFree(new THREE.Vector3(0, 90, 0), middle), 'from the air');
  assert.ok(isFree(new THREE.Vector3(130, groundHeight(130, 330) + 1.7, 330), middle), 'from the top of the mountain');
  const before = farTrees().filter(({ x, z }) => Math.hypot(x - foot.x, z - foot.z) < 90 && Math.hypot(x, z) < Math.hypot(foot.x, foot.z));
  assert.ok(before.length > 40, `${before.length} trees`);
  assert.ok(farTrees().every(({ x, z }) => Math.hypot(x - foot.x, z - foot.z) > 8), 'no tree in the water');
});

test('it has mist at its foot and costs few triangles', () => {
  const { water, mist, update } = createFarWaterfall(new THREE.Scene(), {}, createDay().look);
  update();
  assert.ok(water.geometry.index.count / 3 < 400);
  assert.ok(mist.geometry.instanceCount <= 12);
  assert.equal(FAR_FALL.top, top.y);
});
