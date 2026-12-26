// Standing on him: she goes where the deck goes, slides when it is steep, and falls off its edge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { kneelPose, mixPose, POSES, risePose, solve } from '../src/stone-giant-pose.js';
import { createRider, decksOf, freeWay, PATH, placeOn, pushOut, seenOn, shapesOf, slopeOf } from '../src/stone-giant-walk.js';

const root = new THREE.Matrix4();
const at = (pose, more = {}) => decksOf({ pose: solve(pose), root, facing: 0, ...more }).list;
const rider = () => {
  let decks = [];
  const one = createRider(() => decks);
  return { one, set: (list) => { decks = list; } };
};
const middleOf = (list, id) => placeOn(list.find((d) => d.id === id), 0.5, 0);
function stand(r, list, id) {
  r.set(list);
  const feet = middleOf(list, id);
  assert.notEqual(r.one.land(feet.clone().setY(feet.y - 0.01), feet.y + 0.1), null);
  return feet;
}

test('she stands on the garden of the sleeping hill, and rises 40 m with him without moving on it', () => {
  const r = rider();
  const feet = stand(r, at(POSES.sleep, { isAsleep: true }), 'plateau');
  const low = feet.y;
  const pose = {};
  for (let i = 0; i <= 360; i++) {
    const list = at(risePose(i / 360, pose));
    r.set(list);
    feet.add(r.one.carry(feet, 0, 0, 1 / 60));
    assert.ok(feet.distanceTo(middleOf(list, 'plateau')) < 0.2, `moved at ${i}`);
  }
  assert.ok(low > 12 && low < 20, `hill ${low}`);
  assert.ok(feet.y > 37, `high ${feet.y}`);
});

test('carried through every pose, she keeps her place on each deck within 0.2 m', () => {
  const poses = [POSES.stand, kneelPose(-1), kneelPose(1), POSES.crouch, POSES.push, POSES.sleep];
  for (const from of poses) {
    for (const to of poses) {
      const first = at(from);
      for (const { id } of first) {
        const r = rider();
        const feet = stand(r, first, id);
        const mine = r.one.deck; // a higher deck may lie over the middle
        const spot = seenOn(first.find((d) => d.id === mine), feet.x, feet.z);
        const pose = {};
        for (let i = 1; i <= 60; i++) {
          const list = at(mixPose(from, to, i / 60, pose));
          const deck = list.find((d) => d.id === mine);
          if (!deck || slopeOf(deck) > 40) break; // too steep now: she slides, tested below
          r.set(list);
          const step = r.one.carry(feet, 0, 0, 1 / 60);
          feet.add(step);
          if (r.one.deck !== mine) break; // another deck has come up under her
          assert.ok(feet.distanceTo(placeOn(deck, spot.share, spot.across)) < 0.2, `${mine} at ${i}`);
        }
      }
    }
  }
});

const flat = (y = 10) => [{ id: 'a', a: new THREE.Vector3(0, y, 0), b: new THREE.Vector3(0, y, -10), half: 2 }];

test('she walks on it, and off its edge she falls', () => {
  const r = rider();
  const feet = stand(r, flat(), 'a');
  for (let i = 0; i < 20; i++) feet.add(r.one.carry(feet, 0.05, 0, 1 / 60));
  assert.ok(r.one.isOn && Math.abs(feet.x - 1) < 1e-6 && feet.y === 10);
  for (let i = 0; i < 40; i++) feet.add(r.one.carry(feet, 0.05, 0, 1 / 60) ?? new THREE.Vector3());
  assert.equal(r.one.isOn, false);
  assert.ok(feet.x > 2);
});

test('a joint between two decks is no gap and no step that stops her', () => {
  const r = rider();
  const two = [...flat(), { id: 'b', a: new THREE.Vector3(0, 10.4, -9.5), b: new THREE.Vector3(0, 13, -16), half: 2 }];
  const feet = stand(r, two, 'a');
  for (let i = 0; i < 180; i++) {
    feet.add(r.one.carry(feet, 0, -0.06, 1 / 60));
    assert.ok(r.one.isOn, `fell at ${feet.z}`);
  }
  assert.equal(r.one.deck, 'b');
});

test('steeper than 40 degrees she slides down', () => {
  const r = rider();
  const feet = stand(r, [{ id: 's', a: new THREE.Vector3(0, 0, 0), b: new THREE.Vector3(0, 12, -10), half: 2 }], 's');
  const high = feet.y;
  for (let i = 0; i < 30; i++) feet.add(r.one.carry(feet, 0, 0, 1 / 60));
  assert.ok(feet.y < high - 1);
});

test('from the air she comes down on him, and not through him', () => {
  const r = rider();
  r.set(flat());
  const feet = new THREE.Vector3(0, 9.7, -5);
  assert.ok(Math.abs(r.one.land(feet, 10.2) - 0.3) < 1e-6);
  r.one.drop();
  assert.equal(r.one.land(new THREE.Vector3(0, 7, -5), 7.1), null, 'far below it nothing lifts her');
});

test('knee broken, his arm is a ramp under 40 degrees from the grass to his shoulder', () => {
  const list = at(kneelPose(-1));
  for (const id of ['handL', 'forearmL', 'upperArmL']) {
    const deck = list.find((d) => d.id === id);
    assert.ok(deck && slopeOf(deck) < 40, `${id} ${deck && slopeOf(deck)}`);
  }
  const r = rider();
  r.set(list);
  const hand = list.find((d) => d.id === 'handL');
  const feet = placeOn(hand, 0.97, 0).setY(0);
  assert.notEqual(r.one.land(feet, 0), null, 'she steps onto the fingers from the grass');
  const arm = list.find((d) => d.id === 'upperArmL');
  for (const goal of [hand.a, arm.b, arm.a]) { // wrist, elbow, shoulder
    for (let i = 0; i < 900 && Math.hypot(goal.x - feet.x, goal.z - feet.z) > 0.6; i++) {
      const to = goal.clone().sub(feet).setY(0).setLength(0.1);
      const step = r.one.carry(feet, to.x, to.z, 1 / 60);
      assert.ok(step && r.one.isOn, `fell off at height ${feet.y}`);
      feet.add(step);
    }
  }
  assert.ok(feet.y > 12, `only ${feet.y}`);
});

test('the goat path leads from the grass to the garden', () => {
  const list = at(POSES.sleep, { isAsleep: true });
  const r = rider();
  r.set(list);
  const feet = new THREE.Vector3(...PATH[0]).setY(0);
  assert.notEqual(r.one.land(feet, 0), null);
  const goals = [...PATH.slice(1).map((p) => new THREE.Vector3(...p)), middleOf(list, 'plateau')];
  for (const goal of goals) {
    for (let i = 0; i < 600 && Math.hypot(goal.x - feet.x, goal.z - feet.z) > 0.3; i++) {
      const to = goal.clone().sub(feet).setY(0).setLength(0.1);
      feet.add(r.one.carry(feet, to.x, to.z, 1 / 60));
      assert.ok(r.one.isOn, `fell at ${feet.toArray().map(Math.round)}`);
    }
  }
  assert.ok(feet.y > 14, `${feet.y}`);
});

test('his sides stop her and the camera, but not somebody on top', () => {
  const shapes = shapesOf({ pose: solve(POSES.stand), root });
  assert.ok(shapes.length <= 24);
  const inLeg = new THREE.Vector3(-5.6, 7, -1);
  const push = pushOut(shapes, inLeg);
  assert.ok(push && push.length() > 1);
  assert.equal(pushOut(shapes, inLeg.clone().add(push)) === null || pushOut(shapes, inLeg.clone().add(push)).length() < 0.3, true);
  assert.equal(pushOut(shapes, new THREE.Vector3(30, 0, 0)), null);
  const from = new THREE.Vector3(-6, 8, 30);
  assert.ok(freeWay(shapes, from, new THREE.Vector3(0, 0, -1), 40) < 29);
  assert.equal(freeWay(shapes, from, new THREE.Vector3(0, 0, 1), 10), 10);
});

test('up the goat path and then straight to the garden, she never leaves it, even a little wide at the bends', () => {
  const list = at(POSES.sleep, { isAsleep: true });
  const garden = middleOf(list, 'plateau');
  for (const wide of [0, -2.2, 2.2]) {
    const r = rider();
    r.set(list);
    const feet = new THREE.Vector3(...PATH[0]);
    assert.notEqual(r.one.land(feet, feet.y + 0.1), null);
    const bends = PATH.slice(1).map(([x, y, z]) => new THREE.Vector3(x + wide, y, z));
    for (const goal of [...bends, garden]) {
      for (let i = 0; i < 1000 && Math.hypot(goal.x - feet.x, goal.z - feet.z) > 0.2; i++) {
        const way = new THREE.Vector3(goal.x - feet.x, 0, goal.z - feet.z).setLength(0.1);
        feet.add(r.one.carry(feet, way.x, way.z, 1 / 60));
        assert.ok(r.one.isOn, `${wide}: fell at ${feet.toArray().map(Math.round)}`);
      }
    }
    assert.ok(feet.distanceTo(garden) < 1, `${wide}: ${feet.toArray()}`);
  }
});
