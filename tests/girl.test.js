import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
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
  for (const mesh of ['skin', 'clothes', 'boots', 'hair', 'eyes']) assert.ok(nodes.includes(mesh), mesh);
  assert.deepEqual(model.animations.map((clip) => clip.name).sort(), ['crouch', 'jog', 'run', 'stand', 'walk']);
  assert.ok(file.length < 5e6);
});

test('the model loads nothing from elsewhere, and its license is next to it', () => {
  assert.ok([...model.images, ...model.buffers].every((part) => !part.uri));
  assert.match(readFileSync(new URL('../public/models/LICENSE.txt', import.meta.url), 'utf8'), /CC0 1\.0/);
});

const gltf = await loadGirl();
const REST = { joints: null, wrist: null, isRaised: false };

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
    assert.ok(at('Head').y - feet.y > 1.4);
    const ahead = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const right = at('upperarm_r').sub(at('upperarm_l')).normalize();
    assert.ok(right.cross(ahead).y > 0.75, 'her right shoulder is on the right');
  }
});

for (const [name, velocity] of [['forward', [0, -6]], ['running', [0, -11]], ['backward', [0, 6]], ['sideways', [6, 0]]]) {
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

test('standing for long does not twist her', () => {
  const { at, live } = setup();
  live(1, { yaw: 0.5, pitch: 0.4 });
  const before = at('Head');
  live(20, { yaw: 0.5, pitch: 0.4 });
  assert.ok(at('Head').distanceTo(before) < 0.1);
});
