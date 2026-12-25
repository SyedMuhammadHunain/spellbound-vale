// The lair on the big mountain: cheap, and open in the middle for the fight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLair, LAIR } from '../src/dragon-lair.js';

test('three drawings of few triangles, and nothing high stands where the fight is', () => {
  const added = [];
  const lair = createLair((...meshes) => added.push(...meshes), () => 100);
  assert.equal(added.length, 3);
  assert.ok(lair.triangles < 4000, `${lair.triangles}`);
  for (const mesh of added) {
    const at = mesh.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const far = Math.hypot(at.getX(i) - LAIR.x, at.getZ(i) - LAIR.z);
      assert.ok(far < LAIR.far + 3, `${far}`);
      if (at.getY(i) > 100.5) assert.ok(far > LAIR.open - 1, `${at.getY(i)} at ${far}`);
    }
  }
});
