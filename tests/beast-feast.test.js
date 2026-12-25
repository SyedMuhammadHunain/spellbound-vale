import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCampFloor, createFeast } from '../src/beast-feast.js';
import { ARENAS } from '../src/beast-places.js';
import { shove } from '../src/beast-rules.js';

test('a howl or a roar pushes her its metres away, and then no more', () => {
  const data = {};
  const feet = new THREE.Vector3(0, 0, 3);
  const player = { feet, carry: (way) => feet.add(way) };
  shove.begin(data, new THREE.Vector3(), feet, 5);
  for (let i = 0; i < 60; i++) shove.update(data, player, 1 / 30);
  assert.ok(Math.abs(feet.z - 8) < 0.05 && feet.x === 0, `${feet.z}`);
  assert.equal(data.shove, null);
});

test('the feast and the camp floor are a few drawings, and the fires flicker', () => {
  for (const made of [createFeast(), createCampFloor(ARENAS.camp)]) {
    let drawings = 0;
    made.look.traverse((part) => {
      if (!part.isMesh) return;
      drawings++;
      assert.ok([...part.geometry.attributes.position.array].every(Number.isFinite));
    });
    assert.ok(drawings >= 1 && drawings <= 5, `${drawings}`);
    made.update(0.1, 1);
  }
  const box = new THREE.Box3().setFromObject(createFeast().look);
  assert.ok(box.max.y - box.min.y > 4, 'the banners stand high');
});
