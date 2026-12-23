// The mountains around the land: many pointed peaks in rows, seen from everywhere, in nobody's way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFarLand } from '../src/far-land.js';
import { groundHeight, LAND_SIZE, WALK_RADIUS } from '../src/ground.js';
import { edgeAt, PEAKS } from '../src/mountains.js';

const degrees = (radians) => (radians * 180) / Math.PI;

test('peaks have different heights, from about 90 to 190 m, and those behind are higher', () => {
  const heights = PEAKS.map(({ x, z }) => groundHeight(x, z));
  assert.ok(Math.min(...heights) > 80 && Math.max(...heights) < 200, `${Math.min(...heights)} to ${Math.max(...heights)}`);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 80);
  const mean = (list) => list.reduce((sum, p) => sum + p.height, 0) / list.length;
  const isNear = ({ x, z }) => Math.hypot(x, z) < 700;
  assert.ok(mean(PEAKS.filter((p) => !isNear(p))) > mean(PEAKS.filter(isNear)) + 25);
});

test('peaks are pointed, and there are valleys between them', () => {
  for (const { x, z, height, r } of PEAKS) {
    let sum = 0;
    for (let a = 0; a < 8; a++) sum += groundHeight(x + Math.cos(a * 0.785) * r * 0.25, z + Math.sin(a * 0.785) * r * 0.25);
    assert.ok(groundHeight(x, z) - sum / 8 > (height - 34) * 0.22, `round at ${x}, ${z}`);
  }
  const around = Array.from({ length: 360 }, (_, a) => groundHeight(Math.cos(a / 57.3) * 640, Math.sin(a / 57.3) * 640));
  assert.ok(Math.max(...around) - Math.min(...around) > 55);
});

test('from the garden at least five peaks stand against the sky on every side', () => {
  const eyes = groundHeight(0, 30) + 1.75;
  const skyline = Array.from({ length: 360 }, (_, a) => {
    let most = -90;
    for (let r = 20; r < 1200; r += 8) most = Math.max(most, degrees(Math.atan2(groundHeight(Math.cos(a / 57.3) * r, 30 + Math.sin(a / 57.3) * r) - eyes, r)));
    return most;
  });
  const tops = skyline.flatMap((up, a) => {
    const near = [-3, -2, -1, 1, 2, 3].map((d) => skyline[(a + d + 360) % 360]);
    return up > 5 && near.every((other) => other < up) ? [a] : [];
  });
  for (let side = 0; side < 360; side += 90) assert.ok(tops.filter((a) => a >= side && a < side + 90).length >= 5, `${side}: ${tops}`);
});

test('the land where she can go is as it was', () => {
  for (let a = 0; a < 360; a += 3) assert.equal(edgeAt(Math.cos(a) * 490, Math.sin(a) * 490).height, 0);
});

test('the far mountains join the land without a gap, and need few triangles', () => {
  const far = createFarLand();
  const half = LAND_SIZE / 2;
  let triangles = 0;
  for (const tile of far.children) {
    const { position } = tile.geometry.attributes;
    triangles += tile.geometry.index.count / 3;
    for (let i = 0; i < 65 * 65; i += 7) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) >= half, 'not where the land is');
      assert.ok(Math.abs(y - groundHeight(x, z)) < 0.001);
    }
  }
  assert.ok(triangles < 120000, `${triangles}`);
  far.update(new THREE.Vector3(WALK_RADIUS, 0, 0));
  const shown = far.children.reduce((sum, tile) => sum + tile.geometry.index.count / 3, 0);
  assert.ok(shown < 90000, `${shown}`);
});
