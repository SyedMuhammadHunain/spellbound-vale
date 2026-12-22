import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeedWatch } from '../src/glow.js';

function play(watch, fps, seconds) {
  for (let i = 0; i < fps * seconds; i++) watch(1 / fps);
}

test('a slow computer gets a lighter picture, one step at a time', () => {
  let steps = 0;
  const watch = createSpeedWatch(() => steps++);
  play(watch, 25, 2.5);
  assert.equal(steps, 1);
  play(watch, 25, 2);
  assert.equal(steps, 2);
});

test('a fast computer, or one short hiccup, changes nothing', () => {
  let steps = 0;
  const watch = createSpeedWatch(() => steps++);
  play(watch, 60, 5);
  watch(0.05);
  watch(0.05);
  play(watch, 60, 5);
  assert.equal(steps, 0);
});
