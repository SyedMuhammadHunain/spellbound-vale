import test from 'node:test';
import assert from 'node:assert/strict';
import { groundHeight, WALK_RADIUS } from '../src/ground.js';

const EYES = 1.75;

test('hills around the garden leave most of the sky visible', () => {
  const eyes = groundHeight(0, 8) + EYES;
  for (let angle = 0; angle < 360; angle += 5) {
    for (let r = 20; r <= 110; r += 2) {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const degrees = (Math.atan2(groundHeight(x, z) - eyes, r) * 180) / Math.PI;
      assert.ok(degrees < 12, `${degrees} degrees at distance ${r}`);
    }
  }
});

test('the land rises where the player has to stop', () => {
  for (let angle = 0; angle < 360; angle += 5) {
    const at = (r) => groundHeight(Math.cos(angle) * r, Math.sin(angle) * r);
    assert.ok(at(WALK_RADIUS + 25) > at(WALK_RADIUS));
  }
});
