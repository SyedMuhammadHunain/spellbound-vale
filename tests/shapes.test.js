import { UNDERGROWTH } from '../src/dark-trees.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShapeGeometry, materialOf } from '../src/shapes.js';
import { looks } from '../src/trees.js';

test('every part of every tree and stone has a shape with colours that can be drawn', () => {
  for (const { parts } of Object.values(looks)) {
    for (const shape of new Set(parts.map((p) => p.shape))) {
      const { position, normal, color } = createShapeGeometry(shape, true).attributes;
      assert.ok(position.count > 0 && normal.count === position.count && color.count === position.count, shape);
      assert.ok([...position.array, ...normal.array].every(Number.isFinite), shape);
    }
  }
});

test('crowns are pictures of leaves, trunks are solid', () => {
  for (const [name, { parts, isStone }] of Object.entries(looks)) {
    if (name in UNDERGROWTH) continue; // ferns, thorns and mushrooms have no crown
    const crown = parts.filter((p) => p.leaf);
    assert.equal(crown.length > 0, !isStone, name);
    for (const part of parts) assert.equal(materialOf(part.shape) !== 'solid', Boolean(part.leaf), `${name}: ${part.shape}`);
  }
});

test('all corners of a bunch of leaves lie in its middle, so that it can turn to the viewer', () => {
  const { position, leaf, uv } = createShapeGeometry('leaves').attributes;
  assert.ok(position.array.every((v) => v === 0));
  for (let i = 0; i < leaf.count; i++) assert.equal(Math.sign(leaf.getX(i)), uv.getX(i) === 1 ? 1 : -1);
});
