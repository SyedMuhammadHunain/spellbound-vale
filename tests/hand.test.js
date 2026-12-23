import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkin, placeBones } from '../src/hand-skin.js';
import { createHand, POSES } from '../src/hand-model.js';

const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
const DOWN = new THREE.Vector3(0, -0.1, 0);

// Where the skin really is after the bones have moved it
function skinPoints(mesh, joints, elbow = DOWN) {
  placeBones(mesh, joints, elbow);
  mesh.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  const count = mesh.geometry.attributes.position.count;
  return Array.from({ length: count }, (_, i) => mesh.getVertexPosition(i, point).clone());
}
const nearest = (points, joint) => Math.min(...points.map((p) => p.distanceTo(joint)));

test('the hand is one closed skin', () => {
  const { index } = createSkin().geometry;
  const edges = new Map();
  for (let i = 0; i < index.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const pair = [index.getX(i + k), index.getX(i + ((k + 1) % 3))].sort((a, b) => a - b).join();
      edges.set(pair, (edges.get(pair) ?? 0) + 1);
    }
  }
  assert.ok(index.count / 3 > 2000 && index.count / 3 < 30000, `${index.count / 3} triangles`);
  assert.ok([...edges.values()].every((n) => n % 2 === 0), 'has holes');
});

for (const [name, joints] of Object.entries(POSES)) {
  test(`the skin follows every joint: ${name}`, () => {
    const points = skinPoints(createSkin(), joints);
    joints.forEach((joint, i) => {
      const gap = nearest(points, joint);
      assert.ok(gap < 0.026, `joint ${i} is ${gap.toFixed(3)} from the skin`);
    });
    for (const p of points) {
      const away = Math.min(...joints.map((j) => j.distanceTo(p)));
      assert.ok(away < 0.095, `a piece of skin is ${away.toFixed(3)} away from the hand`);
    }
  });
}

test('in a pinch thumb and index finger touch', () => {
  assert.ok(POSES.pinch[4].distanceTo(POSES.pinch[8]) < 0.02);
  assert.ok(POSES.rest[4].distanceTo(POSES.rest[8]) > 0.04);
});

test('a cast makes the matching move and goes back to rest', () => {
  const hand = createHand(new THREE.PerspectiveCamera());
  hand.isSlash = true; // with a bare hand
  const play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) hand.update(1 / 60, NO_HAND, false, t); };
  const isIndexCurled = () => hand.joints[8].distanceTo(hand.joints[0]) < hand.joints[6].distanceTo(hand.joints[0]);
  play(1);
  const resting = hand.joints[8].clone();
  hand.castMotion('telekinesis');
  play(1.5);
  assert.ok(isIndexCurled(), 'stays a fist while something is held');
  hand.castMotion('release');
  play(2);
  assert.ok(hand.joints[8].distanceTo(resting) < 0.01);
});

test('spells start in front of her, at the lower right', () => {
  const camera = new THREE.PerspectiveCamera();
  const hand = createHand(camera);
  hand.update(1 / 60, NO_HAND, false, 0);
  camera.updateMatrixWorld(true);
  const tip = hand.fingertip.getWorldPosition(new THREE.Vector3());
  assert.ok(tip.z < -0.8 && tip.x > 0.05 && tip.y < 0);
});

test('the light sits on the index fingertip, and between the tips in a pinch', () => {
  const hand = createHand(new THREE.PerspectiveCamera());
  const play = (seen) => { for (let i = 0; i < 90; i++) hand.update(1 / 60, seen, false, i / 60); };
  hand.setMagic({ spell: 'lightning', color: '#59b8ff' });
  hand.isSlash = true;
  play(NO_HAND);
  assert.ok(hand.fingertip.position.distanceTo(hand.joints[8]) < 0.03);
  assert.equal(hand.light.material.color.getHexString(), '59b8ff');
  const small = hand.light.scale.x;
  play({ ...NO_HAND, gesture: 'Pinch', fingertips: { x: 0, y: 0 } });
  const middle = hand.joints[4].clone().add(hand.joints[8]).multiplyScalar(0.5);
  assert.ok(hand.fingertip.position.distanceTo(middle) < 0.03);
  assert.equal(hand.light.material.color.getHexString(), 'ffd24a', 'a pinch is always gold');
  assert.ok(hand.light.scale.x > small * 1.5, 'and burns brighter');
});
