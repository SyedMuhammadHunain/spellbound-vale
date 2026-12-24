import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { loadGirl } from './load-girl.js';

const file = readFileSync(new URL('../public/models/girl.glb', import.meta.url));
const model = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));

test('the model has everything the game needs, and is small', () => {
  const nodes = model.nodes.map((node) => node.name);
  for (const side of ['l', 'r']) {
    for (const bone of ['upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot']) assert.ok(nodes.includes(`${bone}_${side}`), bone);
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      for (const part of [1, 2, 3]) assert.ok(nodes.includes(`${finger}_0${part}_${side}`), finger);
    }
  }
  for (const mesh of ['skin', 'clothes', 'boots', 'hair', 'face', 'lines']) assert.ok(nodes.includes(mesh), mesh);
  assert.deepEqual(model.animations.map((clip) => clip.name).sort(), ['crouch', 'flinch', 'jog', 'land', 'run', 'stand', 'stroll']);
  assert.ok(file.length < 5e6);
});

test('the model loads nothing from elsewhere, and its license is next to it', () => {
  assert.ok([...model.images, ...model.buffers].every((part) => !part.uri));
  assert.match(readFileSync(new URL('../public/models/LICENSE.txt', import.meta.url), 'utf8'), /CC0 1\.0/);
});

const gltf = await loadGirl();
const REST = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false }; // as in hand-model.js

// She walks on flat ground at height 5.
function setup() {
  const girl = createGirl(gltf);
  const feet = new THREE.Vector3(3, 5, -2);
  let time = 0;
  const at = (name) => girl.root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const live = (seconds, { velocity = [0, 0], yaw = 0, pitch = 0, hand = REST, each = () => {} } = {}) => {
    const move = new THREE.Vector3(velocity[0], 0, velocity[1]);
    for (let t = 0; t < seconds; t += 1 / 60) {
      feet.addScaledVector(move, 1 / 60);
      girl.update(1 / 60, { feet, yaw, pitch, velocity: move, hand, time: (time += 1 / 60) });
      girl.root.updateMatrixWorld(true);
      each();
    }
  };
  return { girl, feet, at, live };
}

test('she stands on the ground and looks where the player looks', () => {
  const { at, live, feet } = setup();
  for (const yaw of [0, 1.3, -2.5]) {
    live(1, { yaw });
    const low = Math.min(at('ball_l').y, at('ball_r').y) - feet.y;
    assert.ok(low > -0.02 && low < 0.08, `foot at ${low}`);
    assert.ok(at('Head').y - feet.y > 0.95);
    const ahead = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const right = at('upperarm_r').sub(at('upperarm_l')).normalize();
    assert.ok(right.cross(ahead).y > 0.75, 'her right shoulder is on the right');
  }
});

for (const [name, velocity] of [['strolling', [0, -1.6]], ['forward', [0, -6]], ['running', [0, -11]], ['as fast as she can', [0, -14]], ['backward', [0, 6]], ['sideways', [6, 0]]]) {
  test(`her steps fit her speed: ${name}`, () => {
    const { at, live, feet } = setup();
    live(1, { velocity });
    const slips = [];
    let before = null;
    let lowest = Infinity;
    live(2, {
      velocity,
      each() {
        const now = ['ball_l', 'ball_r'].map(at).sort((a, b) => a.y - b.y)[0];
        lowest = Math.min(lowest, now.y - feet.y);
        if (before && now.distanceTo(before) < 0.3) slips.push(now.clone().sub(before).setY(0).length() * 60);
        before = now;
      },
    });
    slips.sort((a, b) => a - b);
    const speed = Math.hypot(...velocity);
    assert.ok(slips[Math.floor(slips.length * 0.2)] < speed * 0.4, `the foot on the ground slips at ${slips[Math.floor(slips.length * 0.2)]}`);
    assert.ok(lowest > -0.06 && lowest < 0.1, `lowest foot ${lowest}`);
  });
}

test('in the fast run she runs, and does not stroll with very quick feet', () => {
  const { at, live } = setup();
  live(1, { velocity: [0, -14] });
  let [steps, wasLeft] = [0, false];
  live(2, { velocity: [0, -14], each() {
    const isLeft = at('ball_l').y < at('ball_r').y;
    if (isLeft && !wasLeft) steps++;
    wasLeft = isLeft;
  } });
  assert.ok(steps / 2 < 6, `${steps / 2} double steps in a second`);
});

test('standing for long does not twist her', () => {
  const { at, live } = setup();
  live(1, { yaw: 0.5, pitch: 0.4 });
  const before = at('Head');
  live(20, { yaw: 0.5, pitch: 0.4 });
  assert.ok(at('Head').distanceTo(before) < 0.1);
});

// Her hand as the webcam shows it: x and y as in hand-model.js
const raise = (pose, x = 0.3, y = -0.2) => ({ isRaised: true, isBare: true, wrist: new THREE.Vector3(x, y, -1.25), joints: POSES[pose].map((j) => j.clone().multiplyScalar(2.1)) });
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const isStretched = ({ at }, finger) => {
  const [root, middle, tip] = [1, 2, 3].map((i) => at(`${finger}_0${i}_r`));
  return middle.clone().sub(root).normalize().dot(tip.clone().sub(middle).normalize()) > 0.9;
};

test('her arm hangs down, and comes up in front of her when the hand is used', () => {
  const her = setup();
  her.live(1);
  assert.ok(her.at('hand_r').y - her.feet.y < 0.7);
  her.live(1, { hand: raise('fireball') });
  const hand = her.at('hand_r').sub(her.feet);
  assert.ok(hand.y > 0.8 && hand.y < 1.3, `hand at height ${hand.y}`);
  assert.ok(hand.z < -0.2, 'in front of her');
  her.live(1);
  assert.ok(her.at('hand_r').y - her.feet.y < 0.7, 'and goes down again');
});

test('her hand goes where the hand of the player goes', () => {
  const her = setup();
  const place = (x, y, yaw = 0) => { her.live(1, { yaw, hand: raise('fireball', x, y) }); return her.at('hand_r').sub(her.feet); };
  const middle = place(0, 0);
  assert.ok(place(-0.6, 0).x < middle.x - 0.12, 'left');
  assert.ok(place(0.6, 0).x > middle.x + 0.12, 'right');
  assert.ok(place(0, 0.5).y > middle.y + 0.1, 'up');
  assert.ok(place(0, -0.5).y < middle.y - 0.1, 'down');
  assert.ok(place(0, 0, Math.PI / 2).x < -0.2, 'she turned to the left, and her hand with her');
});

for (const [pose, stretched] of [
  ['fireball', ['index', 'middle', 'ring', 'pinky']], ['lightning', ['index', 'middle']], ['telekinesis', []], ['storm', ['index']], ['heal', []],
]) {
  test(`her fingers copy the player's: ${pose}`, () => {
    const her = setup();
    her.live(1, { hand: raise(pose) });
    assert.deepEqual(FINGERS.slice(1).filter((finger) => isStretched(her, finger)), stretched);
    const [palm, tip] = [her.at('hand_r'), her.at('index_03_r')];
    if (stretched.includes('index')) assert.ok(tip.y > palm.y + 0.1, 'the index finger points up');
    assert.ok(her.girl.fingertip.position.distanceTo(tip) < 0.06, 'the light is on it');
  });
}

test('in a pinch her thumb and index finger meet', () => {
  const her = setup();
  her.live(1, { hand: raise('pinch') });
  const gap = her.at('thumb_04_leaf_r').distanceTo(her.at('index_04_leaf_r'));
  assert.ok(gap < 0.045, `${gap} m apart`);
});

test('as fast as she can, she leans forward with her arms behind her', () => {
  const { girl, at, live, feet } = setup();
  live(0.1);
  const rest = girl.bone.Head.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  const look = () => {
    const sum = { lean: 0, hand: 0 };
    live(1, { velocity: [0, -14] });
    live(1.2, { velocity: [0, -14], each() { sum.lean -= (at('neck_01').z - at('pelvis').z) / 72; sum.hand += (at('hand_l').z - at('upperarm_l').z) / 72; } });
    return sum;
  };
  const { lean, hand } = look();
  assert.ok(lean > 0.14, `her neck is ${lean} m ahead of her hips`);
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(girl.bone.Head.getWorldQuaternion(new THREE.Quaternion()).multiply(rest));
  assert.ok(Math.abs(face.y) < 0.35, `she looks ahead, not down: ${face.y}`);
  assert.ok(hand > 0.13, `her hand is ${hand} m behind her shoulder`);
  assert.ok(at('Head').y - feet.y > 0.7);
});
