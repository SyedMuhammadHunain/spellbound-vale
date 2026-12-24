import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOOKS, MORE_LOOKS, NAMES, createFace } from '../src/face.js';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { SMALL, TALL } from '../src/proportions.js';
import { loadGirl } from './load-girl.js';

const hand = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
async function setup(look) {
  const girl = createGirl(await loadGirl(), look);
  const parts = ['face', 'lines'].map((name) => girl.root.getObjectByName(name));
  let time = 0;
  const live = (seconds, around = {}) => {
    for (let i = 0; i < seconds * 60; i++) girl.update(1 / 60, { feet: new THREE.Vector3(), yaw: 0, pitch: 0, velocity: new THREE.Vector3(), hand, time: time += 1 / 60, around });
  };
  // Every corner of the face, seen from her head
  const corners = () => parts.flatMap((part) => {
    const { position } = part.geometry.attributes;
    return Array.from({ length: position.count }, (_, i) => part.getVertexPosition(i, new THREE.Vector3()));
  });
  return { live, corners, parts };
}

test('there are eight looks', () => {
  assert.deepEqual(Object.keys(LOOKS), ['calm', 'glad', 'wow', 'afraid', 'angry', 'brave', 'tired', 'puzzled']);
  for (const look of Object.values({ ...LOOKS, ...MORE_LOOKS })) for (const name in look) assert.ok([...NAMES, 'blush'].includes(name), name);
});

for (const [size, look] of [['tall', TALL], ['small', SMALL]]) {
  test(`each look of the ${size} girl moves her real face, and differs from all others`, async () => {
    const { live, corners } = await setup(look);
    const faces = {};
    for (const name in LOOKS) {
      // Three pictures: she may blink in one of them, so the middle one of each corner counts
      const pictures = [0, 1, 2].map((i) => { live(i ? 0.37 : 1, { look: name }); return corners(); });
      faces[name] = pictures[0].map((_, i) => pictures.map((picture) => picture[i]).sort((a, b) => a.y - b.y)[1]);
    }
    const names = Object.keys(faces);
    for (const a of names) for (const b of names) {
      if (a >= b) continue;
      const most = Math.max(...faces[a].map((place, i) => place.distanceTo(faces[b][i])));
      assert.ok(most > 0.0035, `${a} and ${b}: ${most}`);
    }
  });
}

test('no look tears her face or pushes it far out', async () => {
  const { live, corners } = await setup(TALL);
  live(1);
  const calm = corners();
  const [LID, PART] = [0.036, 0.02]; // a lid that shuts, and the most that a brow or a cheek moves besides
  for (const look in { ...LOOKS, ...MORE_LOOKS }) {
    live(1, { look });
    corners().forEach((place, i) => {
      assert.ok(Number.isFinite(place.x) && place.distanceTo(calm[i]) < LID + PART, `${look}: ${place.distanceTo(calm[i])}`);
    });
  }
});

test('a look comes quickly, and is gone quickly when nothing calls for it', async () => {
  const { live, parts } = await setup(TALL);
  const worry = () => parts[1].morphTargetInfluences[parts[1].morphTargetDictionary.worry];
  live(0.3, { look: 'afraid' });
  assert.ok(worry() > 0.9);
  live(0.3);
  assert.ok(worry() < 0.1);
});

test('shut eyes are never wide', () => {
  const part = { morphTargetDictionary: Object.fromEntries(NAMES.map((name, i) => [name, i])), morphTargetInfluences: NAMES.map(() => 0) };
  const face = createFace([part]);
  for (let i = 0; i < 90; i++) face.update(1 / 60, { look: 'wow', isThrown: true });
  assert.ok(part.morphTargetInfluences[NAMES.indexOf('wide')] < 0.05);
});
