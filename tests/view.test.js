import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createView } from '../src/view.js';
import { createPhysics } from '../src/physics.js';
import { createTower } from '../src/buildings.js';
import { groundHeight, TOWERS } from '../src/ground.js';

function setup(structures = []) {
  const camera = new THREE.PerspectiveCamera();
  const physics = createPhysics(structures);
  physics.update(1 / 60);
  const view = createView(camera, physics);
  const look = (x, z, yaw, pitch, seconds = 1) => {
    const eyes = new THREE.Vector3(x, groundHeight(x, z) + 1.75, z);
    for (let t = 0; t < seconds; t += 1 / 60) view.update(1 / 60, eyes, yaw, pitch);
    return eyes;
  };
  return { camera, view, look };
}
const forward = (camera) => camera.getWorldDirection(new THREE.Vector3());

test('the game begins in her eyes, and V goes behind her and back', () => {
  const { camera, view, look } = setup();
  const eyes = look(0, 8, 0.4, -0.1);
  assert.ok(camera.position.distanceTo(eyes) < 1e-6);
  view.toggle();
  look(0, 8, 0.4, -0.1);
  assert.ok(camera.position.distanceTo(eyes) > 3 && camera.position.distanceTo(eyes) < 4.2);
  assert.ok(camera.position.clone().sub(eyes).dot(forward(camera)) < -3, 'behind her');
  assert.ok(view.isBehind);
  view.toggle();
  look(0, 8, 0.4, -0.1);
  assert.ok(camera.position.distanceTo(eyes) < 1e-6);
});

test('changing the view takes about 0.3 seconds', () => {
  const { camera, view, look } = setup();
  look(0, 8, 0, 0);
  view.toggle();
  const eyes = look(0, 8, 0, 0, 0.1);
  const half = camera.position.distanceTo(eyes);
  assert.ok(half > 0.2 && half < 3, `${half} after 0.1 s`);
  look(0, 8, 0, 0, 0.3);
  assert.ok(camera.position.distanceTo(eyes) > 3.2);
});

test('the camera never goes into the ground or into a tower', () => {
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  const { camera, view, look } = setup([tower]);
  view.toggle();
  for (let i = 0; i < 40; i++) {
    const angle = i * 0.7;
    const [x, z] = [tower.center.x + Math.sin(angle) * 3, tower.center.z + Math.cos(angle) * 3];
    look(x, z, angle * 1.9, Math.sin(i) * 1.3, 0.5);
    const { position } = camera;
    assert.ok(position.y > groundHeight(position.x, position.z) + 0.1, `under the ground at ${i}`);
    const inside = tower.pieces.find((p) => {
      const local = position.clone().sub(p.position).applyQuaternion(p.rotation.clone().invert());
      return ['x', 'y', 'z'].every((axis) => Math.abs(local[axis]) < p.scale[axis] / 2);
    });
    assert.ok(!inside, `inside the tower at ${i}`);
  }
});

test('aiming begins next to her, not at the camera', () => {
  const { camera, view, look } = setup();
  const start = new THREE.Vector3();
  const eyes = look(0, 8, 0.3, -0.2);
  assert.ok(view.aimStart(start).distanceTo(eyes) < 1e-6);
  view.toggle();
  look(0, 8, 0.3, -0.2);
  view.aimStart(start);
  assert.ok(start.distanceTo(eyes) < 1.1);
  const ray = new THREE.Ray(camera.position, forward(camera));
  assert.ok(ray.distanceToPoint(start) < 1e-6, 'on the line through the middle of the screen');
});

test('fast flight moves the camera back and widens the picture, but not in her eyes', () => {
  const { camera, view } = setup();
  const eyes = new THREE.Vector3(0, 80, 0);
  const fly = (speed) => { for (let i = 0; i < 180; i++) view.update(1 / 60, eyes, 0, 0, { speed }); };
  const { fov } = camera;
  fly(40);
  assert.equal(camera.fov, fov);
  view.toggle();
  fly(0);
  const near = camera.position.distanceTo(eyes);
  assert.equal(camera.fov, fov);
  fly(40);
  assert.ok(camera.position.distanceTo(eyes) > near + 0.8);
  assert.ok(camera.fov > fov + 4 && camera.fov < fov + 12);
  fly(0);
  assert.ok(Math.abs(camera.position.distanceTo(eyes) - near) < 0.05 && Math.abs(camera.fov - fov) < 0.1);
});

test('with less movement a blast does not shake the picture, and fast flight does not widen it', () => {
  const { camera, view } = setup();
  const eyes = new THREE.Vector3(0, 80, 0);
  const { fov } = camera;
  view.isCalm = true;
  view.shake(20);
  view.update(1 / 60, eyes, 0.3, 0.1);
  assert.deepEqual([camera.rotation.x, camera.rotation.y], [0.1, 0.3]);
  view.toggle();
  for (let i = 0; i < 180; i++) view.update(1 / 60, eyes, 0, 0, { speed: 40 });
  assert.equal(camera.fov, fov);
});

test('for a giant the camera goes back and up, also from her eyes, and comes again', () => {
  const camera = new THREE.PerspectiveCamera(70, 1.6);
  const view = createView(camera, { freeWay: (from, way, far) => far });
  const eyes = new THREE.Vector3(0, 1.6, 0);
  const run = (away) => { for (let i = 0; i < 300; i++) view.update(1 / 60, eyes, 0, 0, { away }); return camera.position; };
  assert.ok(run(0).distanceTo(eyes) < 0.01);
  const far = run(14);
  assert.ok(far.z > 16 && far.y > 5, `${far.z} back, ${far.y} up`);
  assert.ok(view.isGirlVisible && !view.isInEyes);
  assert.ok(run(0).distanceTo(eyes) < 0.01 && view.isInEyes);
});
