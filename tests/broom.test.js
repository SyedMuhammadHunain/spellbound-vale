import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBroom, HANDLE } from '../src/broom.js';
import { createWindLines } from '../src/wind-lines.js';

test('through her own eyes the front of the broom is seen, but never covers the aiming point', () => {
  const scene = new THREE.Scene();
  const broom = createBroom(scene, { burst() {} });
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 100);
  camera.rotation.order = 'YXZ';
  const [seen] = scene.children;
  const eyes = new THREE.Vector3(4, 50, 9);
  for (const pitch of [0, 0.3, -0.3, -0.8, -1.4]) {
    for (const climb of [0, 15, -15]) {
      const velocity = new THREE.Vector3(0, climb, -20);
      for (let i = 0; i < 60; i++) broom.update(1 / 60, { isRiding: true, under: null, eyes, yaw: 0, pitch, velocity, lean: 0 });
      camera.position.copy(eyes);
      camera.rotation.set(pitch, 0, 0);
      camera.updateMatrixWorld();
      seen.updateMatrixWorld(true);
      const tip = new THREE.Vector3(0, 0.11, HANDLE.front).applyMatrix4(seen.matrixWorld).project(camera);
      assert.ok(tip.y < -0.2, `the tip is at ${tip.y} for pitch ${pitch}, climb ${climb}`);
      if (pitch <= 0) assert.ok(tip.y > -1, `out of sight at ${tip.y} for pitch ${pitch}, climb ${climb}`);
    }
  }
});

test('the broom leaves lights behind it when it flies, and none while it hovers', () => {
  let lights = 0;
  const broom = createBroom(new THREE.Scene(), { burst: () => { lights++; } });
  const eyes = new THREE.Vector3(0, 50, 0);
  const fly = (speed, isRiding = true) => {
    lights = 0;
    for (let i = 0; i < 60; i++) {
      eyes.z -= speed / 60;
      broom.update(1 / 60, { isRiding, under: null, eyes, yaw: 0, pitch: 0, velocity: new THREE.Vector3(0, 0, -speed), lean: 0 });
    }
    return lights;
  };
  assert.equal(fly(0), 0);
  assert.ok(fly(30) > 40);
  assert.equal(fly(30, false), 0);
});

test('lines of wind are seen only in fast flight, and never in the middle of the picture', () => {
  const wind = createWindLines(new THREE.Scene());
  const eyes = new THREE.Vector3(0, 50, 0);
  wind.update(0.1, eyes, new THREE.Vector3(0, 0, -11));
  assert.ok(!wind.lines.visible, 'not while she runs');
  wind.update(0.1, eyes, new THREE.Vector3(0, 0, -40));
  assert.ok(wind.lines.visible);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < wind.lines.count; i++) {
    wind.lines.getMatrixAt(i, matrix);
    const place = new THREE.Vector3().setFromMatrixPosition(matrix).sub(eyes);
    assert.ok(Math.hypot(place.x, place.y) > 2.5);
  }
});
