// The forest on the mountains at the edge, and the clouds and the mist before it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDay } from '../src/day.js';
import { createFarForest, farTrees } from '../src/far-forest.js';
import { groundHeight, WALK_RADIUS } from '../src/ground.js';
import { createMountainClouds, paintVeil } from '../src/mountain-clouds.js';

test('thousands of far trees stand on the mountains, out of reach, with their feet in the ground', () => {
  const trees = farTrees();
  assert.ok(trees.length > 6000 && trees.length < 13000, `${trees.length}`);
  for (const { x, y, z } of trees) {
    assert.ok(Math.hypot(x, z) > WALK_RADIUS + 25);
    assert.ok(y <= groundHeight(x, z) - 1 && y > groundHeight(x, z) - 3);
  }
  assert.deepEqual(farTrees()[77], trees[77]);
});

test('bare rock begins above the forest', () => {
  assert.ok(farTrees().every(({ y }) => y < 95));
});

test('the far forest is cheap: few triangles, and only what lies ahead is drawn', () => {
  const { children } = createFarForest();
  const triangles = children.reduce((sum, m) => sum + (m.count * m.geometry.attributes.position.count) / 3, 0);
  assert.ok(triangles < 450000, `${triangles}`);
  assert.ok(children.length < 32 && children.every((m) => m.boundingSphere.radius < 420), `${children.map((m) => m.boundingSphere.radius | 0)}`);
});

test('clouds drift along the mountains, mist lies there in the morning only', () => {
  const day = createDay();
  const clouds = createMountainClouds(new THREE.Scene(), day.look);
  clouds.update(0);
  const before = clouds.veils.map((v) => v.position.clone());
  clouds.update(10);
  clouds.veils.forEach((v, i) => {
    const way = v.position.distanceTo(before[i]);
    assert.ok(way > 0.5 && way < 40, `${way} m in 10 s`);
    assert.ok(Math.hypot(v.position.x, v.position.z) > WALK_RADIUS + 40);
  });
  const mistAt = (times) => {
    const other = createDay();
    for (let i = 0; i < times; i++) { other.nextTime(); for (let t = 0; t < 8; t += 0.1) other.update(0.1); }
    return other.look.mist;
  };
  const all = [0, 1, 2, 3].map(mistAt);
  assert.ok(Math.max(...all) > 0.9 && Math.min(...all) < 0.05, `${all}`);
});

test('a veil is soft at all its edges', () => {
  const [wide, high] = [256, 64];
  const data = paintVeil(0);
  for (let i = 0; i < wide; i++) assert.ok(data[i * 4 + 3] < 8 && data[((high - 1) * wide + i) * 4 + 3] < 8);
  assert.ok(Math.max(...data.filter((_, n) => n % 4 === 3)) > 200);
});
