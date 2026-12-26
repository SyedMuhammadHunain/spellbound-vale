import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLand, MAP_SIZE } from '../src/land.js';

const flat = () => createLand({ heights: new Float32Array(MAP_SIZE * MAP_SIZE) }, new THREE.MeshBasicMaterial());
// How many triangles each tile is drawn with just now
const triangles = (land) => Array.from({ length: land.instanceCount }, (_, i) => land.getGeometryRangeAt(land.getGeometryIdAt(i)).count / 3);

test('the whole land is one thing to draw, fine where she stands and coarse far away', () => {
  const land = flat();
  assert.ok(land.isBatchedMesh && land.receiveShadow);
  assert.equal(land.instanceCount, 100);
  land.update({ x: 0, z: 0 });
  const near = triangles(land);
  assert.equal(Math.max(...near), 64 * 64 * 2 + 64 * 16); // with the skirt, which has two faces
  assert.equal(Math.min(...near), 8 * 8 * 2 + 8 * 16);
  land.update({ x: 600, z: 600 });
  assert.notDeepEqual(triangles(land), near);
});
