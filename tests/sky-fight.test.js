// Fighting in the air: the broom circles by itself, the aim helps a little, the view turns to him.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIM, aimAssist, circleWish, ROUND, softTurn } from '../src/sky-fight.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const degrees = (d) => (d * Math.PI) / 180;

test('with no key pressed the broom goes round him at about 25 m, from near and from far', () => {
  for (const start of [V(8, 20, 0), V(60, 5, 0), V(0, 20, 25)]) {
    const feet = start.clone();
    const him = V(0, 20, 0);
    const wish = V();
    let turned = 0;
    let last = Math.atan2(feet.z, feet.x);
    for (let i = 0; i < 60 * 20; i++) {
      circleWish(feet, him, wish);
      assert.ok(wish.length() <= 1.001);
      feet.addScaledVector(wish, 22 / 60);
      const now = Math.atan2(feet.z, feet.x);
      turned += Math.abs(Math.atan2(Math.sin(now - last), Math.cos(now - last)));
      last = now;
    }
    assert.ok(Math.abs(Math.hypot(feet.x, feet.z) - ROUND.far) < 6, `${Math.hypot(feet.x, feet.z)}`);
    assert.ok(Math.abs(feet.y - (him.y + ROUND.above)) < 3, `${feet.y}`);
    assert.ok(turned > Math.PI * 2);
  }
});

const piece = (x, y, z) => ({ position: V(x, y, z), radius: 2, state: 'solid' });

test('near the aiming mark a spell takes the part of him there, and leads it as it flies', () => {
  const wing = piece(0, 0, -40);
  const head = piece(12, 0, -40);
  const targets = [{ structure: 'him', pieces: [wing, head], velocity: V(10, 0, 0) }];
  const found = aimAssist(V(), V(0, 0, -1).applyAxisAngle(V(0, 1, 0), degrees(AIM.degrees - 1)), targets);
  assert.equal(found.piece, wing);
  assert.equal(found.structure, 'him');
  assert.ok(found.point.x > 4 && found.point.x < 20, `led by ${found.point.x}`);
  assert.equal(aimAssist(V(), V(0, 1, 0), targets), null);
});

test('the view turns softly to him, a little in each picture, and not past him', () => {
  let view = { yaw: 0, pitch: 0 };
  const eyes = V();
  const him = V(30, 15, 0); // to her right and up
  for (let i = 0; i < 240; i++) {
    const [dyaw, dpitch] = softTurn(view, eyes, him, 1 / 60);
    assert.ok(Math.abs(dyaw) < 0.05);
    view = { yaw: view.yaw + dyaw, pitch: view.pitch + dpitch };
  }
  assert.ok(Math.abs(view.yaw + Math.PI / 2) < 0.1, `${view.yaw}`);
  assert.ok(view.pitch > 0.3);
});

test('with him down on the floor the broom still circles high over the rocks round it', () => {
  const feet = V(25, 1, 0);
  const wish = V();
  for (let i = 0; i < 600; i++) feet.addScaledVector(circleWish(feet, V(0, 0, 0), wish, 11), 22 / 60);
  assert.ok(feet.y > 9, `${feet.y}`);
});
