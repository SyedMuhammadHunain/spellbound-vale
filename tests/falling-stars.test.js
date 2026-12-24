import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFallingStars } from '../src/falling-stars.js';
import { createSkyEvents } from '../src/sky-events.js';

const NIGHT = { stars: 1, cover: 0, rain: 0, snow: 0, storm: 0, fog: 0, white: 0, sun: { x: 0.35, y: -0.55, z: 0.75 }, clock: 610 };

test('all that falls is drawn in one go, far away, and only while something falls', () => {
  const scene = new THREE.Scene();
  const events = createSkyEvents();
  const { mesh, update } = createFallingStars(scene);
  update(events);
  update(events);
  assert.equal(mesh.visible, false);
  let seen = 0;
  for (let t = 0; t < 400; t += 0.05) {
    events.update(0.05, NIGHT, 0);
    update(events);
    assert.equal(mesh.visible, events.shooting.length + events.meteors.length > 0);
    if (!mesh.visible) continue;
    seen++;
    const { array } = mesh.geometry.attributes.position;
    const { start, count } = mesh.geometry.drawRange;
    assert.equal(start, 0);
    assert.ok(count > 0 && count <= mesh.geometry.index.count);
    for (let i = 0; i < count; i++) {
      const n = mesh.geometry.index.array[i] * 3;
      const far = Math.hypot(array[n], array[n + 1], array[n + 2]);
      assert.ok(far > 1700 && far < 1900, `${far}`);
    }
  }
  assert.ok(seen > 100);
  assert.equal(scene.children.length, 1);
});
