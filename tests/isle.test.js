import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createIsle, ISLE } from '../src/isle.js';
import { createIsleView, isleStructures } from '../src/isle-view.js';
import { SIGNS } from '../src/isle-sign.js';

const middle = new THREE.Vector3(10, 200, -20);

test('the island has 10 statues, 4 of them broken, about 40 great stones and 12 floating ones, within the limits', () => {
  const isle = createIsle(middle);
  assert.equal(isle.statues.length, 10);
  assert.equal(isle.statues.filter((one) => one.isBroken).length, 4);
  assert.ok(isle.stones.length >= 30 && isle.stones.length <= 40, `${isle.stones.length}`);
  assert.equal(isle.floating.length, 12);
  const structures = isleStructures(isle);
  const pieces = structures.flatMap((s) => s.pieces);
  assert.ok(pieces.length <= 1400 && pieces.length > 100, `${pieces.length}`);
  for (const piece of pieces) assert.ok(isle.isOn(piece.position.x, piece.position.z), 'all stand on the island');
});

test('the floor is there on it and far below beside it; bites and the fall of the ring take parts away for good', () => {
  const isle = createIsle(middle);
  const at = (r, angle) => [middle.x + Math.cos(angle) * r, middle.z + Math.sin(angle) * r];
  assert.equal(isle.floorAt(...at(0, 0)), 200);
  assert.equal(isle.floorAt(...at(44, 1)), 200);
  assert.equal(isle.floorAt(...at(46, 1)), 140);
  assert.ok(isle.bite(1));
  assert.equal(isle.floorAt(...at(40, 1)), 140);
  assert.equal(isle.floorAt(...at(30, 1)), 200);
  assert.equal(isle.bite(1.1), null, 'the same place breaks only once');
  const safe = isle.safeNear(...at(52, 1));
  assert.ok(isle.isOn(safe.x, safe.z));
  const saved = isle.snapshot();
  assert.ok(isle.shrink());
  assert.equal(isle.floorAt(...at(30, 3)), 140);
  assert.ok(isle.isOn(...at(24, 3)));
  assert.equal(isle.bite(3), null);
  isle.restore(saved);
  assert.equal(isle.radius, ISLE.radius);
  assert.equal(isle.bites.length, 1);
});

test('a statue between her diamond and the witch hides her, the open ground does not', () => {
  const isle = createIsle(middle);
  const eye = new THREE.Vector3(middle.x, middle.y + 55, middle.z - 70);
  const one = isle.statues.find((s) => !s.isBroken && s.z > middle.z);
  const away = new THREE.Vector3(one.x - eye.x, 0, one.z - eye.z).normalize();
  assert.ok(isle.hides(eye, new THREE.Vector3(one.x + away.x * 3, middle.y, one.z + away.z * 3)));
  assert.ok(!isle.hides(eye, new THREE.Vector3(middle.x, middle.y, middle.z - 40)));
  assert.ok(!isle.hides(eye, new THREE.Vector3(one.x - away.x * 4, middle.y, one.z - away.z * 4)), 'not before it');
});

test('each power has a colour and a shape of its own', () => {
  const list = Object.values(SIGNS);
  assert.equal(list.length, 7);
  assert.equal(new Set(list.map((s) => s.color)).size, 7);
  assert.equal(new Set(list.map((s) => s.kind)).size, 7);
});

test('the view follows the island: parts that break off fall and are gone', () => {
  const isle = createIsle(middle);
  const scene = new THREE.Scene();
  const view = createIsleView(scene, isle);
  const count = () => { let n = 0; view.group.traverse(() => n++); return n; };
  view.update(0.1);
  const before = count();
  isle.bite(1);
  view.update(0.1);
  assert.equal(count(), before + 1);
  for (let i = 0; i < 40; i++) view.update(0.1);
  assert.equal(count(), before);
  isle.shrink();
  view.update(0.1, { form: 3 });
  assert.equal(count(), before + 10);
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('the view from the place where she arrives to the Demon Rani is free', () => {
  const isle = createIsle(new THREE.Vector3(0, 400, 0));
  for (const stone of [...isle.stones, ...isle.floating]) assert.ok(Math.abs(stone.x) >= 8 || stone.z <= 8, `${stone.x} ${stone.z}`);
});
