// Vorrak's body: how large, how much it costs, and what comes off him.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOSS } from '../src/dragons-boss.js';
import { createVorrak, LONG, SPAN } from '../src/dragon-shape.js';

const rules = (o = {}) => ({ at: new THREE.Vector3(0, 17, 0), facing: 0, velocity: new THREE.Vector3(), state: 'roaming', attack: null, share: 0, announce: 0, age: 0, data: { drop: 0, shut: 0, roll: 0, rings: [] }, broken: new Set(), shots: [], form: 1, life: 100, ending: null, ...o });
const run = (shape, b, seconds) => { for (let t = 0; t < seconds; t += 1 / 30) shape.update(1 / 30, b); };

test('16 m long and 22 m wide, one skinned drawing of at most 12,000 triangles, and at most 24 drawings in all', () => {
  const scene = new THREE.Scene();
  const shape = createVorrak(scene);
  assert.ok(shape.triangles <= 12000, `${shape.triangles}`);
  const box = new THREE.Box3().setFromBufferAttribute(shape.mesh.geometry.attributes.position).getSize(new THREE.Vector3()).multiplyScalar(shape.scale);
  assert.ok(Math.abs(box.z - LONG) < 1 && Math.abs(box.x - SPAN) < 1.5, `${box.toArray()}`);
  assert.ok(scene.children.length - 1 <= 24);
  shape.dispose();
  assert.equal(scene.children.length, 0);
});

test('every part that the spells may break, and each whole wing, comes off as a real piece, once', () => {
  const shape = createVorrak(new THREE.Scene());
  run(shape, rules(), 0.5);
  for (const group of [...BOSS.breaks, 'wingL', 'wingR']) {
    assert.ok(shape.has(group), group);
    const [piece] = shape.breakOff(group, new THREE.Vector3(1, 1, 0));
    assert.equal(piece.state, 'loose', group);
    assert.ok(piece.position.distanceTo(new THREE.Vector3(0, 17, 0)) < 20, group);
    assert.ok(!shape.has(group) && shape.breakOff(group, new THREE.Vector3()).length === 0);
  }
});

test('spells can aim at his body, head and both wings, where they are', () => {
  const shape = createVorrak(new THREE.Scene());
  run(shape, rules(), 1);
  assert.deepEqual(shape.bodies.map((b) => b.name), ['body', 'head', 'wingL', 'wingR']);
  const middle = (name) => shape.bodies.find((b) => b.name === name).middle(new THREE.Vector3());
  assert.ok(middle('body').distanceTo(new THREE.Vector3(0, 17, 0)) < 3);
  assert.ok(middle('head').z < -3, 'facing 0 looks along -z, as everywhere in the game');
  assert.ok(middle('wingL').distanceTo(middle('wingR')) > 4);
});

test('he stands with his feet on the floor, and every state moves without breaking', () => {
  const shape = createVorrak(new THREE.Scene());
  const b = rules({ form: 2, at: new THREE.Vector3() });
  run(shape, b, 3);
  shape.mesh.updateMatrixWorld(true);
  const foot = shape.jointAt('foot0', new THREE.Vector3());
  assert.ok(foot.y > -0.8 && foot.y < 1.4, `${foot.y}`);
  b.data = { ...b.data, breath: { side: 1, yaw: 0, pitch: 0 }, dive: { from: new THREE.Vector3(0, 9, 0), to: new THREE.Vector3(0, 0, 9) }, fall: { side: 'L', land: b.at.clone() }, rings: [new THREE.Vector3()] };
  for (const attack of Object.keys(BOSS.attacks)) for (const state of ['announcing', 'attacking']) run(shape, Object.assign(b, { attack, state, share: 0.5, announce: 0.5 }), 0.2);
  for (const state of ['open', 'stunned', 'frozen', 'calm', 'changing', 'dead']) run(shape, Object.assign(b, { state, age: 3.8 }), 0.2);
  b.ending = { kind: 'bursts', share: 0.5 };
  run(shape, b, 0.3);
  assert.ok(shape.jointAt('head', new THREE.Vector3()).toArray().every(Number.isFinite));
});
