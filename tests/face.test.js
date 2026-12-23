import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFace } from '../src/face.js';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { loadGirl } from './load-girl.js';

const mesh = () => ({ morphTargetDictionary: { blink: 0, open: 1 }, morphTargetInfluences: [0, 0] });
function setup() {
  const parts = [mesh(), mesh()];
  const face = createFace(parts);
  const play = (seconds, state = {}, each = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) { face.update(1 / 60, state); each(...parts[0].morphTargetInfluences); }
  };
  return { parts, play };
}

test('she blinks every few seconds, quickly, with all parts of the face', () => {
  const { parts, play } = setup();
  let blinks = 0;
  let shut = 0;
  let wasShut = false;
  play(60, {}, (blink) => {
    const isShut = blink > 0.8;
    if (isShut && !wasShut) blinks++;
    if (blink > 0.05) shut += 1 / 60;
    wasShut = isShut;
    assert.deepEqual(parts[0].morphTargetInfluences, parts[1].morphTargetInfluences);
  });
  assert.ok(blinks >= 10 && blinks <= 30, `${blinks} times a minute`);
  assert.ok(shut / blinks < 0.35, `${shut / blinks} s each`);
});

test('her eyes are shut while she is thrown, and open again after', () => {
  const { parts, play } = setup();
  play(0.3, { isThrown: true });
  play(5, { isThrown: true }, (blink) => assert.ok(blink > 0.9));
  let open = 0;
  play(3, {}, (blink) => { if (blink < 0.05) open++; });
  assert.ok(open > 100);
  assert.ok(parts[0].morphTargetInfluences[1] < 0.05);
});

test('her mouth opens a little when she casts', () => {
  const { play } = setup();
  let most = 0;
  play(0.3, { isCasting: true }, (_, open) => { most = Math.max(most, open); });
  assert.ok(most > 0.3 && most < 0.8);
  let last = 1;
  play(1, {}, (_, open) => { last = open; });
  assert.ok(last < 0.03);
});

test('her face sits on her head, looks forward and moves with it', async () => {
  const girl = createGirl(await loadGirl());
  const feet = new THREE.Vector3();
  const hand = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
  for (const yaw of [0, 2]) {
    for (let i = 0; i < 30; i++) girl.update(1 / 60, { feet, yaw, pitch: 0, velocity: new THREE.Vector3(), hand, time: i / 60 });
    const head = girl.bone.Head.getWorldPosition(new THREE.Vector3());
    const ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    for (const name of ['face', 'lines']) {
      const part = girl.root.getObjectByName(name);
      const middle = new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3()).sub(head);
      assert.ok(middle.length() < 0.2, `${name} is ${middle.length()} m from her head`);
      if (name === 'lines') assert.ok(middle.dot(ahead) > 0.04, 'her eyes are in front');
      assert.ok('blink' in part.morphTargetDictionary && 'open' in part.morphTargetDictionary);
    }
  }
});

test('her hat does not cover her eyes, seen from the front at eye height', async () => {
  const girl = createGirl(await loadGirl());
  const hand = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
  const feet = new THREE.Vector3(0, 40, 0);
  const lines = girl.root.getObjectByName('lines');
  const hat = girl.clothes.getObjectByName('hat');
  for (const mode of ['walk', 'fly', 'broom']) {
    for (let i = 0; i < 90; i++) girl.update(1 / 60, { feet, yaw: 0, pitch: 0, velocity: new THREE.Vector3(), hand, mode, time: i / 60 });
    girl.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(lines, true); // brows, lashes and eyes
    const eyes = box.getCenter(new THREE.Vector3());
    hat.geometry.computeBoundingSphere();
    for (const height of [0, 0.35]) { // the camera level with her, and a little above
      const camera = eyes.clone().add(new THREE.Vector3(0, height, -3.6));
      const ray = new THREE.Raycaster(camera, eyes.clone().sub(camera).normalize());
      ray.far = eyes.distanceTo(camera); // the back of the hat does not count
      assert.equal(ray.intersectObject(hat).length, 0, `covered: ${mode}, camera ${height} m higher`);
    }
  }
});
