import test from 'node:test';
import assert from 'node:assert/strict';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Color } from 'three';
import { createSharpness, createSpeedWatch, LEVELS, limitGlow, mixColors, softest } from '../src/glow.js';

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

test('high graphics are as before: as sharp as the screen, and lower by itself on a slow computer', () => {
  const sharpness = createSharpness(1);
  assert.equal(sharpness.value, 1);
  assert.deepEqual([sharpness.lower(), sharpness.lower(), sharpness.lower()], [0.75, 0.6, 0.6]);
  const fine = createSharpness(2);
  assert.equal(fine.value, 1.5);
  assert.equal(fine.lower(), 1);
});

test('lower graphics begin lower, still go down by themselves, and high begins anew', () => {
  const sharpness = createSharpness(1);
  const at = {};
  for (const level of ['high', 'medium', 'low']) at[level] = sharpness.choose(level);
  assert.ok(at.high > at.medium && at.medium > at.low, JSON.stringify(at));
  assert.ok(sharpness.lower() < at.low);
  sharpness.choose('medium');
  assert.ok(sharpness.lower() < at.medium);
  assert.equal(sharpness.choose('high'), 1);
});

test('lower graphics cost less in every part', () => {
  const { low, medium, high } = LEVELS;
  assert.ok(low.shadows <= medium.shadows && medium.shadows < high.shadows);
  assert.ok(low.shadowsEvery > high.shadowsEvery);
  assert.deepEqual([low.hasGlow, medium.hasGlow, high.hasGlow], [false, true, true]);
});

test('the purple of the slash is as before, and mixes softly with the colour of a scene', () => {
  const [dark, light] = [new Color(), new Color()];
  const look = { amount: 0, dark: new Color('#00020c'), light: new Color('#1b46a8') };
  assert.equal(mixColors(0.7, look, dark, light), 0.7);
  assert.deepEqual([dark.toArray(), light.toArray()], [[0.012, 0, 0.035], [0.27, 0.045, 0.6]]);
  assert.equal(mixColors(0, { ...look, amount: 0.9 }, dark, light), 0.9);
  assert.deepEqual(light.toArray(), look.light.toArray());
  assert.equal(mixColors(0.5, { ...look, amount: 0.5 }, dark, light), 0.5);
  assert.ok(light.r > look.light.r && light.r < 0.27, 'half of each');
});
