import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
import { SMALL } from '../src/proportions.js';
import { POSES } from '../src/hand-model.js';
import { loadGirl } from './load-girl.js';
import { throughCloth } from './covered.js';

const DT = 1 / 60;
const HAND = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
const [tallModel, smallModel] = [await loadGirl(), await loadGirl()];

function setup(isSmall = true, height = 5) {
  const girl = isSmall ? createGirl(smallModel, SMALL) : createGirl(tallModel);
  const feet = new THREE.Vector3(0, height, 0);
  let time = 0;
  const live = (seconds, { velocity = [0, 0, 0], spin = 0, each = () => {}, dt = DT, ...more } = {}) => {
    for (let t = 0; t < seconds; t += dt) {
      const yaw = spin * Math.sin(t * 2);
      const move = new THREE.Vector3(...velocity).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      feet.addScaledVector(move, dt);
      girl.update(dt, { feet, yaw, pitch: 0, velocity: move, hand: HAND, time: (time += dt), floorAt: () => 5, ...more });
      each();
    }
  };
  const at = (name) => girl.bone[name].getWorldPosition(new THREE.Vector3());
  const box = (thing) => new THREE.Box3().setFromObject(thing, true);
  return { girl, feet, live, at, box };
}

test('the small witch is three and a half to four and a half heads tall, and clearly smaller', () => {
  const sizes = [false, true].map((isSmall) => {
    const she = setup(isSmall);
    she.live(1);
    const { min, max } = she.box(she.girl.root.getObjectByName('face'));
    const hair = she.box(she.girl.root.getObjectByName('hair')).max.y;
    const top = Math.max(max.y, hair);
    return { tall: top - she.feet.y, heads: (top - she.feet.y) / (top - min.y), eyes: she.box(she.girl.root.getObjectByName('lines')).getCenter(new THREE.Vector3()).y - 5 };
  });
  assert.ok(sizes[0].heads > 5.8, `the tall one: ${sizes[0].heads}`);
  assert.ok(sizes[1].heads > 3.5 && sizes[1].heads < 4.5, `${sizes[1].heads} heads`);
  assert.ok(sizes[1].tall < sizes[0].tall * 0.8, `${sizes[1].tall} m`);
});

test('she stands on the ground, and her steps fit her speed', () => {
  for (const speed of [0, 1.6, 6]) {
    const { live, at, feet } = setup();
    live(1, { velocity: [0, 0, -speed] });
    const slips = [];
    let lowest = Infinity;
    let before = null;
    live(2, { velocity: [0, 0, -speed], each() {
      const now = ['ball_l', 'ball_r'].map(at).sort((a, b) => a.y - b.y)[0];
      lowest = Math.min(lowest, now.y - feet.y);
      if (before && now.distanceTo(before) < 0.2) slips.push(now.clone().sub(before).setY(0).length() * 60);
      before = now;
    } });
    slips.sort((a, b) => a - b);
    assert.ok(lowest > -0.06 && lowest < 0.1, `lowest foot ${lowest}`);
    assert.ok(slips[Math.floor(slips.length * 0.2)] <= speed * 0.4 + 0.02, `at ${speed}: ${slips[Math.floor(slips.length * 0.2)]}`);
  }
});

const MOVES = {
  standing: {}, 'a slow walk': { velocity: [0, 0, -1.6] }, 'an easy run': { velocity: [0, 0, -6] }, running: { velocity: [0, 0, -11] },
  'running fast': { velocity: [0, 0, -14] }, sideways: { velocity: [6, 0, 0] }, back: { velocity: [0, 0, 6] },
  'round and round': { velocity: [0, 0, -11], spin: 3 }, flying: { velocity: [8, 0, -16], mode: 'fly', spin: 3 }, hovering: { mode: 'fly' },
  'on the broom': { velocity: [0, 5, -30], mode: 'broom', spin: 2, turnLean: 0.5 },
  'in the storm': { velocity: [0, 0, -1.6], wind: { time: 0, storm: new THREE.Vector4(6, -2, 0, 1) } },
};
for (const [name, now] of Object.entries(MOVES)) {
  test(`the small witch is fully dressed: ${name}`, () => {
    const { girl, live } = setup(true, now.mode ? 600 : 5);
    live(1, now);
    const seen = {};
    let step = 0;
    live(1.5, { ...now, each() {
      if (step++ % 5) return;
      for (const cloth of ['robe', 'cape', 'sleeve_l', 'sleeve_r']) {
        const sum = (seen[cloth] ??= { all: 0, through: 0, deepest: 0 });
        const found = throughCloth(girl, cloth);
        sum.all += found.all;
        sum.through += found.through.length;
        sum.deepest = Math.max(sum.deepest, found.deepest);
      }
    } });
    for (const [cloth, { all, through, deepest }] of Object.entries(seen)) {
      assert.ok(through / all < 0.015 && deepest < 0.035, `${cloth}: ${through} of ${all}, up to ${(deepest * 100).toFixed(1)} cm`);
    }
  });
}

test('her hands reach the broom and the hat, and she holds the wand', () => {
  const she = setup();
  const near = (bone, a, b) => new THREE.Line3(a, b).closestPointToPoint(she.at(bone), true, new THREE.Vector3()).distanceTo(she.at(bone));
  she.live(1);
  const wand = () => [she.girl.wand.object.getWorldPosition(new THREE.Vector3()), she.girl.wand.tip.getWorldPosition(new THREE.Vector3())];
  assert.ok(near('middle_02_r', ...wand()) < 0.045, 'the wand');
  she.live(1.5, { velocity: [0, 0, -20], mode: 'broom' });
  const { from, to } = she.girl.handle();
  assert.ok(near('hand_l', from, to) < 0.14, `the broom: ${near('hand_l', from, to)}`);
  assert.ok(near('middle_02_r', ...wand()) < 0.045, 'the wand on the broom');
  const storm = setup();
  storm.live(1.5, { wind: { time: 0, storm: new THREE.Vector4(0, -2, 0, 1) } });
  assert.ok(storm.at('middle_03_l').y > storm.at('Head').y + 0.05, 'the hat');
});

test('her hat is large and sinks towards her eyes, but does not cover them', () => {
  const { girl, live, box } = setup();
  for (const mode of ['walk', 'fly', 'broom']) {
    live(1.5, { mode });
    girl.root.updateMatrixWorld(true);
    const hat = girl.clothes.getObjectByName('hat');
    const eyes = box(girl.root.getObjectByName('lines')).getCenter(new THREE.Vector3());
    hat.geometry.computeBoundingSphere();
    for (const height of [0, 0.35]) {
      const camera = eyes.clone().add(new THREE.Vector3(0, height, -3.6));
      const ray = new THREE.Raycaster(camera, eyes.clone().sub(camera).normalize());
      ray.far = eyes.distanceTo(camera);
      assert.equal(ray.intersectObject(hat).length, 0, `covered: ${mode}, camera ${height} m higher`);
    }
  }
});

test('the tall girl is as she was, and one model is not shaped twice', () => {
  const { girl } = setup(false);
  assert.ok(Math.abs(girl.bone.calf_l.position.length() - 0.41) < 0.002);
  const [one, two] = [setup(), setup()];
  assert.equal(one.girl.bone.calf_l.position.length(), two.girl.bone.calf_l.position.length());
  assert.throws(() => createGirl(tallModel, SMALL) && createGirl(tallModel, { ...SMALL, name: 'other' }));
});
