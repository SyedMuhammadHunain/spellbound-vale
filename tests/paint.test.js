import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPaint, SKY_LIGHT, toneAt } from '../src/paint.js';

test('there are two tones with a short soft edge between them', () => {
  const steps = Array.from({ length: 101 }, (_, i) => toneAt(i / 100));
  const [dark, light] = [steps[0], steps[100]];
  assert.ok(light > dark * 4);
  const between = steps.filter((t) => t > dark + 0.02 && t < light - 0.02).length;
  assert.ok(between > 3 && between < 15, `${between} steps between the tones`);
});

test('shadows are bluish, not black', () => {
  const { r, b } = new THREE.Color(SKY_LIGHT);
  assert.ok(b > r * 1.2 && r > 0.3);
});

test('everything painted shares one table of tones', () => {
  assert.equal(createPaint({ color: 'red' }).gradientMap, createPaint({}).gradientMap);
});
