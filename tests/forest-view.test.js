// The sleeping forest is drawn from lists that are kept as long as they are still right.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createForestView } from '../src/forest-view.js';
import { looks } from '../src/trees.js';

const look = Object.keys(looks).find((name) => !looks[name].isStone && !looks[name].whole);
const tree = (x, z) => ({ look, x, y: 0, z, size: 1, angle: 0, tint: new THREE.Color(1, 1, 1), height: 6, reach: 3, isAwake: false });

function setup(sites) {
  const scene = new THREE.Scene();
  const material = () => new THREE.MeshBasicMaterial();
  const view = createForestView(scene, sites, new Proxy({}, { get: (kept, name) => (kept[name] ??= material()) }));
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const draw = () => { camera.updateMatrixWorld(true); view.draw(camera); };
  const isDrawn = ({ x, z }) => scene.children.some((mesh) => Array.from({ length: mesh.count }, (_, i) => mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16)).some((m) => Math.hypot(m[12] - x, m[14] - z) < 0.001));
  return { camera, draw, isDrawn, uploads: () => scene.children.reduce((sum, mesh) => sum + mesh.instanceMatrix.version, 0) };
}

test('while she stands still nothing is sent to the graphics card again', () => {
  const { draw, uploads } = setup([tree(0, -100), tree(5, -30)]);
  draw();
  const before = uploads();
  for (let i = 0; i < 20; i++) draw();
  assert.equal(uploads(), before);
});

test('a tree that wakes or falls asleep is drawn right at once', () => {
  const site = tree(0, -100);
  const { draw, isDrawn } = setup([site, tree(5, -30)]);
  draw();
  assert.ok(isDrawn(site));
  site.isAwake = true;
  draw();
  assert.ok(!isDrawn(site));
  site.isAwake = false;
  draw();
  assert.ok(isDrawn(site));
});

test('whatever she sees is always drawn, however she walks, turns and pulls the picture nearer', () => {
  const sites = Array.from({ length: 700 }, (_, i) => tree(Math.sin(i * 2.4) * (20 + i * 0.6), Math.cos(i * 2.4) * (20 + i * 0.6)));
  const { camera, draw, isDrawn } = setup(sites);
  const frustum = new THREE.Frustum();
  const ball = new THREE.Sphere();
  for (let i = 0; i < 60; i++) {
    camera.position.set(i * 0.4, 1.4, i * -0.3);
    camera.rotation.set(0.05 * Math.sin(i / 4), i * 0.021, 0, 'YXZ');
    camera.fov = 60 + 2 * Math.sin(i / 5);
    camera.updateProjectionMatrix();
    draw();
    frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const site of sites) {
      ball.set(new THREE.Vector3(site.x, 3, site.z), 3);
      if (frustum.intersectsSphere(ball)) assert.ok(isDrawn(site), `picture ${i}: a tree is missing at ${site.x.toFixed()}, ${site.z.toFixed()}`);
    }
  }
});
