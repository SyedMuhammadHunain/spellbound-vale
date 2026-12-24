import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWand, GRIP, MOVES, WAND_LENGTH } from '../src/wand.js';
import { createHand, POSES } from '../src/hand-model.js';
import { createGirl } from '../src/girl.js';
import { SPELLS } from '../src/gestures.js';
import { loadGirl } from './load-girl.js';
import { isCut } from './covered.js';

const DT = 1 / 60;
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
const place = (thing) => thing.getWorldPosition(new THREE.Vector3());
// How far a point is from the straight line of the wand
function fromWand(wand, point) {
  const line = new THREE.Line3(place(wand.object), place(wand.tip));
  return line.closestPointToPoint(point, false, new THREE.Vector3()).distanceTo(point);
}

test('it is about 35 cm long, thin, and of few triangles', () => {
  const { object } = createWand();
  const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.y - 0.35) < 0.02 && Math.abs(WAND_LENGTH - size.y) < 0.02, `${size.y} m`);
  assert.ok(size.x < 0.04 && size.z < 0.03);
  let triangles = 0;
  object.traverse(({ geometry }) => { if (geometry) triangles += (geometry.index ?? geometry.attributes.position).count / 3; });
  assert.ok(triangles < 900, `${triangles}`);
});

test('the fingers close around it', () => {
  const wand = createWand();
  wand.layIn(GRIP.slice(5, 9), GRIP.slice(17, 21));
  for (const finger of [5, 9, 13, 17]) {
    for (let i = finger; i < finger + 4; i++) {
      const away = fromWand(wand, GRIP[i]);
      assert.ok(away > 0.01 && away < 0.035, `joint ${i} is ${(away * 100).toFixed(1)} cm from it`);
    }
  }
});

function eyes() {
  const camera = new THREE.PerspectiveCamera(70, 16 / 9);
  const hand = createHand(camera);
  hand.isSlash = false;
  let time = 0;
  const live = (seconds, seen = NO_HAND, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      hand.update(DT, seen, false, (time += DT));
      camera.updateMatrixWorld(true);
      each(t);
    }
  };
  return { camera, hand, live, tip: () => place(hand.fingertip) };
}

test('through her eyes it points ahead, and spells start at its tip', () => {
  const { hand, live, tip } = eyes();
  live(1);
  assert.ok(tip().distanceTo(place(hand.wand.tip)) < 0.001);
  const way = tip().sub(place(hand.wand.object)).normalize();
  assert.ok(way.z < -0.35 && way.y > 0.2 && way.x < 0, way.toArray().join());
  const seen = tip();
  assert.ok(seen.z < -1 && Math.abs(seen.x / seen.z) < 0.6, 'in the picture');
  assert.ok(Math.hypot(seen.x, seen.y) / -seen.z > 0.06, 'beside the aiming point');
});

test('it follows the place and the turn of the player\'s hand, not the fingers', () => {
  const { hand, live, tip } = eyes();
  // An open hand before the camera, turned by an angle, as hand.js gives it
  const open = (x, angle) => {
    const joints = Array.from({ length: 21 }, (_, i) => {
      const finger = Math.floor((i - 1) / 4);
      const point = i === 0 ? new THREE.Vector3() : new THREE.Vector3(-0.04 + finger * 0.025, 0.05 + 0.03 * ((i - 1) % 4), 0);
      point.applyAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      return { x: -point.x, y: -point.y, z: point.z };
    });
    return { ...NO_HAND, gesture: 'Open_Palm', wrist: { x, y: 0.5 }, joints };
  };
  live(1, open(0.5, 0));
  const [middle, straight] = [tip(), tip().sub(place(hand.wand.object))];
  live(1, open(0.3, 0));
  assert.ok(tip().x > middle.x + 0.25);
  live(1, open(0.5, 0.6));
  const turned = tip().sub(place(hand.wand.object));
  assert.ok(turned.angleTo(straight) > 0.35, `turned by ${turned.angleTo(straight)}`);
  for (const i of [8, 12, 16, 20]) assert.ok(hand.joints[i].distanceTo(hand.joints[0]) < 0.1 * 2.1, 'the fingers stay closed');
});

test('each of the five spells has its own short move, which ends where it began', () => {
  const ways = [];
  for (const spell of Object.keys(SPELLS).filter((id) => id !== 'slash')) {
    const { hand, live, tip } = eyes();
    live(1);
    const rest = tip();
    const way = [];
    let before = rest;
    hand.castMotion(spell);
    live(0.6, NO_HAND, () => {
      assert.ok(tip().distanceTo(before) < 0.25, `${spell}: jumps ${tip().distanceTo(before)}`);
      before = tip();
      way.push(tip().sub(rest));
    });
    assert.ok(Math.max(...way.map((p) => p.length())) > 0.12, `${spell} hardly moves`);
    live(0.6);
    assert.ok(tip().distanceTo(rest) < 0.12, `${spell} ends ${tip().distanceTo(rest)} away`);
    ways.push([spell, way]);
  }
  assert.equal(ways.length, Object.keys(MOVES).length);
  for (const [a, one] of ways) {
    for (const [b, other] of ways) {
      if (a < b) assert.ok(Math.max(...one.map((p, i) => p.distanceTo(other[i]))) > 0.1, `${a} looks like ${b}`);
    }
  }
});

const gltf = await loadGirl();
function herself() {
  const girl = createGirl(gltf);
  const feet = new THREE.Vector3(0, 5, 0);
  const { hand, live: move } = eyes();
  let time = 0;
  const live = (seconds, { velocity = [0, 0, 0], ...more } = {}, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      move(DT);
      const way = new THREE.Vector3(...velocity);
      feet.addScaledVector(way, DT);
      girl.update(DT, { feet, yaw: 0, pitch: 0, velocity: way, hand, time: (time += DT), floorAt: () => 5, ...more });
      each();
    }
  };
  return { girl, hand, live };
}

test('seen from behind she holds it in every movement', () => {
  const { girl, live } = herself();
  const holds = (name) => {
    for (const bone of ['index_02_r', 'middle_02_r', 'ring_02_r', 'index_03_r', 'pinky_02_r']) {
      const away = fromWand(girl.wand, place(girl.bone[bone]));
      assert.ok(away < 0.04, `${name}: ${bone} is ${(away * 100).toFixed(1)} cm away from it`);
    }
    assert.ok(girl.fingertip.position.distanceTo(place(girl.wand.tip)) < 0.001, `${name}: spells start at the tip`);
  };
  for (const [name, now] of Object.entries({
    standing: {}, strolling: { velocity: [0, 0, -1.6] }, running: { velocity: [0, 0, -11] }, 'the fast run': { velocity: [0, 0, -14] },
    flying: { velocity: [0, 0, -20], mode: 'fly' }, 'on the broom': { velocity: [0, 0, -30], mode: 'broom' }, 'getting up': { fall: { body: null, rise: 0.4 } },
  })) {
    live(1, now);
    holds(name);
  }
});

test('it does not go through her robe', () => {
  for (const [name, now, most] of [
    ['standing', {}, 0], ['strolling', { velocity: [0, 0, -1.6] }, 0.05], ['running', { velocity: [0, 0, -6] }, 0.12],
    ['flying', { velocity: [0, 0, -20], mode: 'fly' }, 0.05], ['on the broom', { velocity: [0, 0, -30], mode: 'broom' }, 0.05],
  ]) {
    const { girl, live } = herself();
    live(1, now);
    let [cut, all] = [0, 0];
    live(1, now, () => { all++; cut += isCut(girl, 'robe', place(girl.wand.object), place(girl.wand.tip)); });
    assert.ok(cut / all <= most, `${name}: in ${cut} of ${all} pictures`);
  }
});

test('she keeps hold of it when she is thrown over', () => {
  const { girl, live } = herself();
  live(1);
  const limbs = girl.limbs().map(({ from, to }) => ({
    position: from.clone().lerp(to, 0.5).add(new THREE.Vector3(1, 0.3, 0)),
    rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.2),
  }));
  live(0.5, { fall: { body: { limbs }, rise: 0 } });
  assert.ok(fromWand(girl.wand, place(girl.bone.middle_02_r)) < 0.04);
  assert.ok(place(girl.wand.object).distanceTo(place(girl.bone.hand_r)) < 0.15);
});

test('with a spell she raises it and points ahead', () => {
  const { girl, hand, live } = herself();
  live(1);
  hand.castMotion('fireball');
  live(0.25);
  const way = place(girl.wand.tip).sub(place(girl.wand.object)).normalize();
  assert.ok(way.z < -0.3, way.toArray().join());
  assert.ok(place(girl.wand.tip).y > 6, 'above her hips');
});

const PINCH = { ...NO_HAND, gesture: 'Pinch', fingertips: { x: 0, y: 0 } };
test('for the slash it is gone within 0.2 seconds, and comes back after it', () => {
  for (const [name, begin, end, seen] of [
    ['key 6', (hand) => { hand.isSlash = true; }, (hand) => { hand.isSlash = false; }, NO_HAND],
    ['a pinch', () => {}, () => {}, PINCH],
  ]) {
    const { hand, live } = eyes();
    live(1);
    assert.equal(hand.wandShare, 1);
    begin(hand);
    let before = 1;
    live(0.21, seen, () => { assert.ok(hand.wandShare <= before); before = hand.wandShare; });
    assert.equal(hand.wandShare, 0, name);
    assert.ok(!hand.wand.object.visible && hand.isBare);
    live(1, seen);
    assert.ok(hand.fingertip.position.distanceTo(hand.joints[8]) < 0.1, `${name}: the light is at her finger`);
    end(hand);
    live(0.8);
    assert.equal(hand.wandShare, 1, `${name}: it is back`);
    assert.ok(hand.wand.object.visible && !hand.isBare);
  }
});

test('while it dissolves it stays where it was in her hand, in both views', () => {
  const { girl, hand, live } = herself();
  live(1);
  hand.isSlash = true;
  const own = () => [hand.wand.object.position.clone(), place(girl.wand.object).sub(place(girl.bone.hand_r))];
  const [first, hers] = own();
  live(0.12, {}, () => {
    const [now, herNow] = own();
    assert.ok(now.distanceTo(first) < 0.02 && herNow.distanceTo(hers) < 0.04);
    assert.ok(girl.wand.object.visible && girl.wand.share < 1);
  });
  live(0.2);
  assert.ok(!girl.wand.object.visible);
});

test('a pinch that is lost for a moment does not bring it back', () => {
  const { hand, live } = eyes();
  live(0.5, PINCH);
  live(0.2, NO_HAND, () => assert.equal(hand.wandShare, 0));
});

test('while she casts, up, ahead or down, standing or running, the wand does not go through her hat', () => {
  const [ray, tip, from] = [new THREE.Raycaster(), new THREE.Vector3(), new THREE.Vector3()];
  for (const speed of [0, 6]) {
    for (const pitch of [-0.6, 0, 0.4, 0.9]) {
      const girl = createGirl(gltf);
      const feet = new THREE.Vector3();
      const hand = { joints: POSES.fireball.map((joint) => joint.clone().multiplyScalar(2.1)), wrist: new THREE.Vector3(0.3, -0.2, -1.25), isRaised: true };
      const hat = girl.clothes.getObjectByName('hat');
      let cuts = 0;
      for (let i = 0; i < 120; i++) {
        feet.z -= speed / 60;
        girl.update(1 / 60, { feet, yaw: 0, pitch, velocity: new THREE.Vector3(0, 0, -speed), hand, time: i / 60, floorAt: () => 0, isCasting: true });
        if (i < 50 || i % 5) continue;
        girl.clothes.updateMatrixWorld(true);
        girl.wand.findTip(tip);
        girl.bone.hand_r.getWorldPosition(from);
        const way = tip.clone().sub(from);
        ray.set(from, way.clone().normalize());
        ray.far = way.length();
        hat.geometry.computeBoundingSphere();
        if (ray.intersectObject(hat, false).length) cuts++;
      }
      assert.ok(cuts <= 1, `speed ${speed}, looking ${pitch}: ${cuts} of 14 pictures`);
    }
  }
});
