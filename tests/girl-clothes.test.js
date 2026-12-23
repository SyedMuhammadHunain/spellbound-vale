import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { windAt } from '../src/girl-clothes.js';
import { loadGirl } from './load-girl.js';
import { throughRobe } from './covered.js';

const FLOOR = 5;
const HAND = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
const gltf = await loadGirl();

function setup() {
  const girl = createGirl(gltf);
  const feet = new THREE.Vector3(3, FLOOR, -2);
  let time = 0;
  const live = (seconds, { velocity = [0, 0], yaw = 0, wind, each = () => {}, dt = 1 / 60 } = {}) => {
    const move = new THREE.Vector3(velocity[0], 0, velocity[1]);
    for (let t = 0; t < seconds; t += dt) {
      feet.addScaledVector(move, dt);
      girl.update(dt, { feet, yaw, pitch: 0, velocity: move, hand: HAND, time: (time += dt), wind, floorAt: () => FLOOR });
      each();
    }
  };
  const cornersOf = (name) => {
    const { array } = girl.clothes.getObjectByName(name).geometry.attributes.position;
    return Array.from({ length: array.length / 3 }, (_, i) => new THREE.Vector3().fromArray(array, i * 3));
  };
  const hem = () => { // the middle of the lowest edge of the robe
    const corners = cornersOf('robe').slice(-40);
    return corners.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(corners.length).sub(feet);
  };
  const at = (name) => girl.root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  return { girl, feet, live, cornersOf, hem, at };
}
const PARTS = ['robe', 'cape', 'hat', 'hair', 'sleeve_l', 'sleeve_r'];

test('she wears a robe down to her boots, a cape, a pointed hat, sleeves and long hair', () => {
  const { live, cornersOf, at, feet } = setup();
  live(3);
  const heights = (name) => cornersOf(name).map((p) => p.y - feet.y);
  assert.ok(Math.min(...heights('robe')) < 0.3 && Math.max(...heights('robe')) > 1);
  assert.ok(Math.max(...heights('hat')) > 2, 'the hat is tall');
  assert.ok(Math.min(...heights('hair')) < 1.25, 'the hair is long');
  const wrist = at('hand_r');
  assert.ok(Math.min(...cornersOf('sleeve_r').map((p) => p.distanceTo(wrist))) < 0.2);
});

for (const [name, velocity] of [['standing', [0, 0]], ['walking', [0, -6]], ['running', [0, -11]], ['going sideways', [6, 0]], ['going back', [0, 6]]]) {
  test(`her clothes stay on her, and off her legs and the ground: ${name}`, () => {
    const { live, cornersOf, at, feet } = setup();
    live(1, { velocity });
    const line = new THREE.Line3();
    const near = new THREE.Vector3();
    let inside = 0;
    let all = 0;
    live(2, {
      velocity,
      each() {
        for (const part of PARTS) {
          for (const p of cornersOf(part)) {
            assert.ok(p.distanceTo(feet) < 2.6, `${part} flew away: ${p.distanceTo(feet)}`);
            assert.ok(p.y > FLOOR - 0.01, `${part} in the ground`);
          }
        }
        for (const side of ['l', 'r']) {
          for (const [from, to] of [['thigh', 'calf'], ['calf', 'foot']]) {
            line.set(at(`${from}_${side}`), at(`${to}_${side}`));
            for (const p of cornersOf('robe').slice(120)) {
              all++;
              if (line.closestPointToPoint(p, true, near).distanceTo(p) < 0.055) inside++;
            }
          }
        }
      },
    });
    assert.ok(inside / all < 0.003, `${inside} of ${all} corners were inside a leg`);
  });
}

for (const [name, velocity] of [['walking', [0, -6]], ['running', [0, -11]], ['going sideways', [6, 0]], ['going back', [0, 6]]]) {
  test(`her knees and shins stay inside the robe: ${name}`, () => {
    const { girl, live, at, cornersOf } = setup();
    live(1, { velocity });
    const ray = new THREE.Raycaster();
    let seen = 0;
    let all = 0;
    live(1, {
      velocity,
      each() {
        const robe = girl.clothes.getObjectByName('robe');
        robe.geometry.computeBoundingSphere(); // the corners have moved
        const middle = at('pelvis');
        const hemCorners = cornersOf('robe').slice(-40);
        for (const side of ['l', 'r']) {
          const knee = at(`calf_${side}`);
          for (const place of [knee, knee.clone().lerp(at(`foot_${side}`), 0.5)]) {
            const outward = place.clone().sub(middle).setY(0).normalize();
            const towards = (p) => p.clone().sub(middle).setY(0).normalize().dot(outward);
            const edge = hemCorners.reduce((best, p) => (towards(p) > towards(best) ? p : best));
            if (edge.y > place.y) continue; // it shows under the edge of the robe, not through it
            all++;
            ray.set(place, outward);
            if (ray.intersectObject(robe).length === 0) seen++;
          }
        }
      },
    });
    assert.ok(all > 60, `only ${all} looked at`);
    assert.ok(seen / all < 0.03, `out of the robe in ${seen} of ${all}`);
  });
}

// velocity: to the right, up, back. change: what is different at each moment
const STORM = { time: 0, storm: new THREE.Vector4(6, -2, 0, 1) };
const MOVES = {
  standing: {}, 'a slow walk': { velocity: [0, 0, -1.6] }, 'an easy run': { velocity: [0, 0, -6] }, running: { velocity: [0, 0, -11] },
  'running fast': { velocity: [0, 0, -14] }, sideways: { velocity: [6, 0, 0] }, back: { velocity: [0, 0, 6] }, across: { velocity: [4, 0, -4] },
  'round and round': { velocity: [0, 0, -11], spin: 3 }, 'stop and go': { velocity: [0, 0, -11], stops: true },
  'in the storm': { velocity: [0, 0, -6], wind: STORM }, uphill: { velocity: [0, 0, -6], slope: -0.45 }, downhill: { velocity: [0, 0, -6], slope: 0.45 },
  'on a slow computer': { velocity: [0, 0, -11], spin: 2, dt: 0.05 },
  flying: { velocity: [8, 0, -16], mode: 'fly', spin: 3 }, hovering: { mode: 'fly' }, landing: { velocity: [0, -20, 0], mode: 'land' },
  'on the broom': { velocity: [0, 5, -30], mode: 'broom', spin: 2, turnLean: 0.5 },
};
for (const [name, { velocity = [0, 0, 0], mode = 'walk', spin = 0, slope = 0, stops = false, dt = 1 / 60, wind, turnLean = 0 }] of Object.entries(MOVES)) {
  test(`nothing of her legs comes through the robe: ${name}`, () => {
    const girl = createGirl(gltf);
    const floorAt = (x, z) => (mode === 'walk' ? z * slope : 0);
    const feet = new THREE.Vector3(3, mode === 'walk' ? -2 * slope : 600, -2);
    let [all, through, deepest] = [0, 0, 0];
    for (let step = 0; step * dt < 2.5; step++) {
      const time = step * dt;
      const yaw = spin * Math.sin(time * 2);
      const move = new THREE.Vector3(...velocity).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      if (stops && time % 0.8 > 0.4) move.set(0, 0, 0);
      feet.addScaledVector(move, dt);
      if (mode === 'walk') feet.y = floorAt(feet.x, feet.z);
      const storm = wind && { time, storm: wind.storm.clone().add(new THREE.Vector4(feet.x, feet.z, 0, 0)) };
      girl.update(dt, { feet, yaw, pitch: 0, velocity: move, hand: HAND, time, mode, turnLean, wind: storm, floorAt });
      if (time < 1 || step % 5) continue;
      const seen = throughRobe(girl);
      all += seen.all;
      through += seen.through.length;
      deepest = Math.max(deepest, seen.deepest);
    }
    assert.ok(all > 1500, `only ${all} looked at`);
    assert.ok(through / all < 0.015 && deepest < 0.03, `${through} of ${all}, up to ${deepest * 100} cm`);
  });
}

test('the robe stays behind when she starts, and swings on when she stops', () => {
  const { live, hem } = setup();
  live(2);
  const still = hem().z;
  live(0.3, { velocity: [0, -11] });
  assert.ok(hem().z > still + 0.05, `behind her by ${hem().z - still}`);
  live(1, { velocity: [0, -11] });
  let furthest = Infinity;
  live(0.6, { each: () => { furthest = Math.min(furthest, hem().z); } });
  assert.ok(furthest < still - 0.01, `ahead of her by ${still - furthest}`);
  live(3);
  assert.ok(Math.abs(hem().z - still) < 0.07, `comes to rest ${hem().z - still} away`);
});

test('the storm blows her clothes more than the wind, and more when it is near', () => {
  const calm = { time: 1, storm: new THREE.Vector4(0, 0, 0, 0) };
  const storm = { time: 1, storm: new THREE.Vector4(6, -2, 0, 1) };
  const place = new THREE.Vector3(3, FLOOR, -2);
  const strength = (wind, where = place) => windAt(where, wind, new THREE.Vector3()).length();
  assert.ok(strength(storm) > strength(calm) * 3);
  assert.ok(strength(storm, new THREE.Vector3(40, 0, 40)) < strength(storm) / 2);
  const moved = [calm, storm].map((wind) => {
    const { live, hem } = setup();
    live(2);
    const before = hem();
    live(1.5, { wind });
    return hem().distanceTo(before);
  });
  assert.ok(moved[1] > moved[0] + 0.03, moved.join(' and '));
});

test('on a slope her robe lies on the ground, not in it', () => {
  const girl = createGirl(gltf);
  const slope = (x, z) => FLOOR + z * 0.3;
  const feet = new THREE.Vector3(0, FLOOR, 0);
  const still = new THREE.Vector3();
  for (let time = 0; time < 2; time += 1 / 60) {
    girl.update(1 / 60, { feet, yaw: 0, pitch: 0, velocity: still, hand: HAND, time, floorAt: slope });
  }
  const { array } = girl.clothes.getObjectByName('robe').geometry.attributes.position;
  for (let i = 0; i < array.length; i += 3) assert.ok(array[i + 1] > slope(0, array[i + 2]) - 0.01);
});

test('a jump to another place, a fast turn and a slow computer do not tear her clothes', () => {
  const { live, cornersOf, feet } = setup();
  live(1);
  feet.x += 30;
  live(0.1);
  live(0.2, { yaw: 3 });
  live(3, { yaw: 1, velocity: [5, 0], dt: 0.25 });
  for (const part of PARTS) assert.ok(cornersOf(part).every((p) => p.distanceTo(feet) < 2.6), part);
});
