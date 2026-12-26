import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BONES, bonePicture, CLIPS, FACES, goblinGeometry, HATS, KINDS, poseOf, PROPS } from '../src/goblin-shapes.js';
import { createGoblinView, MOST_NEAR } from '../src/goblin-view.js';

const triangles = (geometry) => geometry.attributes.position.count / 3;
// Triangles that a goblin in this outfit really shows
function worn(geometry, outfit) {
  const { tag } = geometry.attributes;
  let count = 0;
  for (let i = 0; i < tag.count; i += 3) if (tag.getY(i) === 0 || outfit.includes(tag.getY(i))) count += 1;
  return count;
}

export function goblin(kind, x, z, more = {}) {
  const colour = new THREE.Color('#77aa55');
  return {
    kind, at: new THREE.Vector3(x, 0, z), up: 0, facing: 0, roll: 0, pitch: 0, size: 1, clip: 'run', clipTime: 0,
    hat: HATS.pot, face: FACES.grin, prop: PROPS.weapon, looks: [1, 1, 1, 1], skin: colour, cloth: colour, second: colour, ...more,
  };
}

test('72 goblins stay within the triangles of the spec', () => {
  for (const kind of KINDS) {
    const [near, far] = [goblinGeometry(kind, true), goblinGeometry(kind, false)];
    const most = Math.max(...Object.values(HATS).map((hat) => Math.max(...Object.values(FACES).map((face) => worn(near, [hat, face, PROPS.weapon])))));
    assert.ok(most <= 950, `${kind} near shows ${most}`);
    assert.ok(triangles(far) <= 300, `${kind} far has ${triangles(far)}`);
  }
  const near = Math.max(...KINDS.map((kind) => worn(goblinGeometry(kind, true), [HATS.pot, FACES.grin, PROPS.weapon])));
  const far = Math.max(...KINDS.map((kind) => worn(goblinGeometry(kind, false), [HATS.pot, FACES.grin, PROPS.weapon])));
  assert.ok(near * 16 + far * 56 <= 30000, `all goblins ${near * 16 + far * 56}`);
});

test('a goblin is about 1.1 m, stands on its feet and has big ears', () => {
  const geometry = goblinGeometry('grubber', true);
  const { position, tag, bone } = geometry.attributes;
  const box = new THREE.Box3();
  const ears = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (tag.getY(i) !== 0) continue;
    point.fromBufferAttribute(position, i);
    box.expandByPoint(point);
    if (bone.getX(i) === 3 || bone.getX(i) === 4) ears.expandByPoint(point);
  }
  assert.ok(box.min.y > -0.02 && box.min.y < 0.03, `${box.min.y}`);
  assert.ok(box.max.y > 0.98 && box.max.y < 1.2, `${box.max.y}`);
  assert.ok(ears.max.x - ears.min.x > 1, 'ears from tip to tip');
});

test('the movements are in one small picture, and no bone leaves the goblin', () => {
  const { data, width, height } = bonePicture();
  assert.equal(width, BONES.length * 3);
  assert.equal(height, Object.keys(CLIPS).length * 16);
  assert.ok(data.every(Number.isFinite));
  assert.ok(data.byteLength <= 110000, `${data.byteLength}`);
  const head = new THREE.Vector3();
  for (const name of Object.keys(CLIPS)) {
    for (let t = 0; t < 1; t += 1 / 16) {
      head.set(0, 0.83, 0).applyMatrix4(poseOf(name, t)[2]);
      assert.ok(head.y > 0.4 && head.y < 1.25 && Math.hypot(head.x, head.z) < 0.5, `${name} ${t}: ${head.toArray()}`);
    }
  }
});

test('72 goblins are 6 drawings, and only 3 of them throw shadows', () => {
  const scene = new THREE.Scene();
  const view = createGoblinView(scene, 72);
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 500);
  camera.position.set(0, 4, 14);
  camera.lookAt(0, 0, -6);
  camera.updateMatrixWorld();
  const all = Array.from({ length: 72 }, (_, i) => goblin(KINDS[i % 3], (i % 9) * 1.6 - 6.4, -Math.floor(i / 9) * 2));
  view.draw(all, camera, 1 / 60);
  const meshes = scene.children;
  assert.equal(meshes.length, 6);
  assert.equal(meshes.filter((mesh) => mesh.castShadow).length, 3);
  assert.equal(meshes.reduce((sum, mesh) => sum + mesh.count, 0), view.drawn);
  assert.ok(view.drawn >= 60, `${view.drawn}`);
  assert.equal(view.near, MOST_NEAR);
  view.dispose();
  assert.equal(scene.children.length, 0);
});
