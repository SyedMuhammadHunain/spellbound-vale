import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGreatHand, FINGERS, joints } from '../src/demon-rani-hand.js';

test('the great hand has four fingers of their own lengths and a thumb, each with three bends that curl up', () => {
  assert.equal(FINGERS.length, 5);
  assert.equal(new Set(FINGERS.map((f) => f.long)).size, 5);
  for (const spec of FINGERS) {
    const points = joints(spec);
    const rises = [1, 2, 3].map((i) => (points[i].y - points[i - 1].y) / points[i].distanceTo(points[i - 1]));
    assert.ok(rises[0] < rises[1] && rises[1] < rises[2], `${spec.name} bends further at each joint`);
  }
});

test('she stands in the middle of the cupped palm, and it is cheap to draw', () => {
  const hand = createGreatHand();
  assert.equal(hand.children.length, 3);
  const [skin] = hand.children;
  const p = skin.geometry.attributes.position;
  let middle = -Infinity;
  let rim = -Infinity;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (Math.hypot(x, z) < 0.4) middle = Math.max(middle, y);
    else if (Math.abs(x) > 2 && Math.abs(z) < 0.5) rim = Math.max(rim, y);
  }
  assert.ok(Math.abs(middle) < 0.15, `her feet are on the palm, not ${middle} off it`);
  assert.ok(rim > 0.25, 'the edges stand up round her');
  const triangles = hand.children.reduce((sum, m) => sum + m.geometry.index.count / 3, 0);
  assert.ok(triangles < 12000, `${triangles} triangles`);
});
