import test from 'node:test';
import assert from 'node:assert/strict';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createSpeedWatch, limitGlow, softest } from '../src/glow.js';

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

test('in dark fog a small window keeps its glow, but a big lit wall does not flood the picture', () => {
  assert.equal(softest(2.1, 0), 2.1, 'without fog nothing changes');
  assert.ok(softest(0.1, 1) > 0.08);
  assert.ok(softest(2.1, 1) < 0.55);
  assert.ok(softest(4, 1) > softest(2.1, 1), 'what is brighter still glows more');
  const bloom = new UnrealBloomPass(undefined, 0.4, 0.5, 1.4);
  const limit = limitGlow(bloom);
  assert.equal(bloom.compositeMaterial.uniforms.limit, limit);
  assert.match(bloom.compositeMaterial.fragmentShader, /bloom \/= 1\.0 \+ limit/);
});
