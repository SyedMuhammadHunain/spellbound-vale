import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, loosen } from '../src/debris.js';
import { createLandBlocks } from '../src/land-blocks.js';
import { groundHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';

test('a square of land is ready in less than 8 ms', () => {
  createPhysics([]); // wakes the engine up
  const land = createLandBlocks(() => ({}), () => {});
  const times = Array.from({ length: 30 }, (_, i) => {
    const start = performance.now();
    land.need(100 + i * 16, 200, 0);
    return performance.now() - start;
  });
  times.sort((a, b) => a - b);
  assert.ok(times[15] < 8, `${times[15]} ms`);
});

test('land nobody needs is taken away', () => {
  let standing = 0;
  const land = createLandBlocks(() => ++standing, () => { standing--; });
  land.need(200, 200, 20);
  assert.ok(standing > 0);
  for (let i = 0; i < 10; i++) { land.update(1); land.need(0, 0, 1); land.tidy(); }
  assert.ok(land.count <= 4);
});

test('she runs through the whole land without falling through it', () => {
  const physics = createPhysics([]);
  const walker = physics.addWalker(new THREE.Vector3(-300, groundHeight(-300, -300), -300));
  for (let i = 0; i < 60 * 75; i++) {
    walker.move(0.8 * 11 / 60, 0.6 * 11 / 60, 1 / 60);
    physics.update(1 / 60);
    const height = walker.feet.y - groundHeight(walker.feet.x, walker.feet.z);
    assert.ok(height > -0.15 && height < 0.6, `${height} at ${walker.feet.x}, ${walker.feet.z}`);
  }
  assert.ok(walker.feet.x > 300, `came to ${walker.feet.x}`);
});

test('a stone far from everything falls onto the land and stays there, also when she is away', () => {
  const [x, z] = [-330, 150];
  const stone = createPiece({ shape: 'box', position: new THREE.Vector3(x, groundHeight(x, z) + 5, z), scale: new THREE.Vector3(1, 1, 1), color: 'grey' });
  const physics = createPhysics([{ kind: 'house', center: stone.position.clone(), pieces: [stone] }]);
  const walker = physics.addWalker(new THREE.Vector3(0, groundHeight(0, 8), 8));
  loosen(stone, new THREE.Vector3());
  for (let i = 0; i < 60 * 20; i++) { walker.move(0, 0, 1 / 60); physics.update(1 / 60); }
  const height = stone.position.y - groundHeight(stone.position.x, stone.position.z);
  assert.ok(height > 0.2 && height < 1, `height ${height}`);
  assert.equal(stone.state, 'resting');
});
