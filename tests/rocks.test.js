// The stones from the pack: light, closed, and cut into pieces that fit together, break, rise and heal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import * as THREE from 'three';
import { explode, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';
import { packRocks } from '../src/rocks.js';
import { createPlant, looks } from '../src/trees.js';

const names = Object.keys(packRocks);
const triangles = (geometry) => geometry.attributes.position.count / 3;

// The volume inside a closed surface. A hole would make it depend on where one stands.
function volume({ attributes: { position } }, from = new THREE.Vector3()) {
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  let sum = 0;
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k).sub(from));
    sum += a.dot(b.cross(c)) / 6;
  }
  return sum;
}
const away = new THREE.Vector3(5, -3, 4);

test('16 stones of the pack, at most 600 triangles near and 120 far, in a small file', () => {
  assert.equal(names.length, 16);
  for (const name of names) {
    assert.ok(triangles(packRocks[name].near) <= 600, name);
    assert.ok(triangles(packRocks[name].far) <= (name === 'great0' ? 120 : 60), name);
  }
  assert.ok(statSync('public/models/rocks.bin').size < 1.2e6);
});

test('every piece is closed, and together they are exactly the stone', () => {
  for (const name of names) {
    const { near, pieces } = packRocks[name];
    assert.ok(name.startsWith('pebble') ? pieces.length === 1 : pieces.length >= 6, name);
    const parts = pieces.map(({ geometry, size }) => {
      const own = volume(geometry);
      assert.ok(own > 0.1 && Math.abs(own - volume(geometry, away)) < 0.01, `${name}: a piece has a hole`);
      return own * size.x * size.y * size.z;
    });
    const whole = volume(near);
    assert.ok(Math.abs(parts.reduce((a, b) => a + b) / whole - 1) < 0.01, name);
    for (const { position, size } of pieces) assert.ok(position.y - size.y / 2 > -0.001 && position.y + size.y / 2 <= looks[name].height + 0.051);
  }
});

const siteOf = (look, size) => ({ look, x: 60, z: 40, y: groundHeight(60, 40), size, angle: 0.4 });

test('a stone breaks where it is hit, and heals to the same place', () => {
  for (const [look, size] of [['column0', 7], ['round0', 2.5], ['flat0', 3], ['slab1', 5], ['great0', 9]]) {
    const stone = createPlant(siteOf(look, size));
    const { x, y, z } = stone.center;
    explode([stone], new THREE.Vector3(x + 1, y + size * looks[look].height * 0.7, z), Math.max(size * 0.25, 1.6), 8, true);
    const broken = stone.pieces.filter((p) => p.state !== 'solid');
    assert.ok(broken.length > 0, `${look} does not break`);
    if (look === 'great0') assert.ok(broken.length < stone.pieces.length * 0.7, 'it breaks step by step');
    const physics = createPhysics([stone]);
    for (let t = 0; t < 1.5; t += 1 / 30) physics.update(1 / 30);
    // The low round stone may only settle by 12 cm (3 of 400 tries were under 15); a piece that hangs does not move at all.
    assert.ok(broken.some((p) => p.position.distanceTo(p.home.position) > 0.05), `${look} stays in the air`);
    for (const p of stone.pieces) assert.ok(p.position.y > groundHeight(p.position.x, p.position.z) - 0.5, `${look} sinks`);
    rebuild(stone);
    for (let t = 0; t < 5; t += 1 / 30) { updateStructures([stone], 1 / 30); physics.update(1 / 30); }
    assert.ok(stone.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6), `${look} is not whole again`);
  }
});
