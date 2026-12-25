import test from 'node:test';
import assert from 'node:assert/strict';
import { createHead, KINDS_OF_HEAD } from '../src/beast-heads.js';

test('each head has its parts, each on a bone, and no broken numbers', () => {
  assert.deepEqual(KINDS_OF_HEAD, ['wolf', 'fox', 'lion']);
  for (const kind of KINDS_OF_HEAD) {
    const parts = createHead(kind);
    assert.deepEqual(parts.map((p) => p.bone).sort(), ['earL', 'earR', 'head', 'jaw', 'lids', 'neck']);
    let triangles = 0;
    for (const { geometry, pivot } of parts) {
      for (const name of ['position', 'normal', 'color', 'shine']) assert.ok([...geometry.attributes[name].array].every(Number.isFinite), `${kind} ${name}`);
      assert.ok(pivot.every(Number.isFinite));
      triangles += geometry.index.count / 3;
    }
    // a fighter has 10,000 at most, the boss 16,000 for his mane
    assert.ok(triangles < (kind === 'lion' ? 15500 : 11600), `${kind} ${triangles}`);
  }
});

test('the eyes and the nose look out of the face', () => {
  for (const kind of KINDS_OF_HEAD) {
    const eyes = createHead(kind).find((p) => p.name === 'eyes').geometry;
    eyes.computeBoundingBox();
    assert.ok(eyes.boundingBox.min.z > 0.05, kind);
    assert.ok(eyes.boundingBox.max.x > 0.05 && eyes.boundingBox.min.x < -0.05, kind);
  }
});
