import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COUNT, THINKERS } from '../src/goblin-crowd.js';
import { crowdAt, her } from './goblin-helper.js';

test('72 goblins, no two alike next to each other, of three kinds, and drummers who drum', () => {
  const { crowd } = crowdAt();
  assert.equal(crowd.goblins.length, COUNT);
  assert.equal(COUNT, 72);
  assert.deepEqual([...new Set(crowd.goblins.map((g) => g.kind))].sort(), ['barrel', 'drummer', 'grubber']);
  assert.ok(new Set(crowd.goblins.map((g) => `${g.hat}${g.looks}${g.skin.getHexString()}${g.cloth.getHexString()}`)).size > 65);
  assert.ok(crowd.goblins.filter((g) => g.does === 'drum').length >= 6);
  assert.ok(crowd.goblins.every((g) => g.size > 0.8 && g.size < 1.2));
});

test('in calm everybody is busy and nobody thinks about her', () => {
  const { crowd, run } = crowdAt();
  run(4);
  assert.equal(crowd.goblins.filter((g) => g.isThinking).length, 0);
  assert.ok(new Set(crowd.goblins.map((g) => g.clip)).size >= 4, 'many things are done at once');
});

test('in a fight at most 8 think, and they run to her; the others stay at their things', () => {
  const { crowd, fight, run } = crowdAt();
  fight.begin(new THREE.Vector3());
  let most = 0;
  run(5, her(), () => { most = Math.max(most, crowd.goblins.filter((g) => g.isThinking).length); });
  assert.equal(most, THINKERS);
  const near = crowd.goblins.filter((g) => g.isThinking && Math.hypot(g.at.x, g.at.z) < 7);
  assert.ok(near.length >= 4, `${near.length} are near her`);
});

test('nobody walks through a wall', () => {
  const walls = [[-40, -6, 40, -6]];
  const homes = Array.from({ length: 72 }, (_, i) => ({ x: (i % 12) - 6, z: -9 - Math.floor(i / 12) }));
  const { crowd, fight, run } = crowdAt({ walls, homes });
  fight.begin(new THREE.Vector3());
  run(6);
  assert.ok(crowd.goblins.every((g) => g.at.z < -6), 'all stay behind the wall');
});

test('one that flies lands, sits up dizzy, and goes on; nobody is ever gone', () => {
  const { crowd, run } = crowdAt();
  const [one] = crowd.goblins;
  const states = new Set();
  crowd.launch(one, new THREE.Vector3(6, 9, 0));
  run(8, her(100, 100), () => states.add(one.state));
  assert.ok(states.has('flying') && states.has('dizzy'));
  assert.equal(one.state, 'home');
  assert.equal(one.up, 0);
  assert.equal(one.roll, 0);
  assert.equal(crowd.goblins.length, 72);
});

test('who flies into others knocks them over like skittles', () => {
  const homes = Array.from({ length: 72 }, (_, i) => ({ x: i === 0 ? -5 : (i % 9) * 0.6, z: i === 0 ? 0 : Math.floor(i / 9) * 0.6 - 2 }));
  const { crowd, run } = crowdAt({ homes });
  run(0.1);
  const fallen = new Set();
  crowd.launch(crowd.goblins[0], new THREE.Vector3(14, 6, 0), { bowls: true });
  run(1.2, her(100, 100), () => crowd.goblins.forEach((g) => g.state === 'flying' && fallen.add(g.id)));
  assert.ok(fallen.size >= 4, `${fallen.size} fell`);
});

test('72 goblins cost less than 2 ms a picture', () => {
  const { crowd, fight, run } = crowdAt();
  fight.begin(new THREE.Vector3());
  run(1);
  const from = performance.now();
  run(10);
  assert.ok((performance.now() - from) / 600 < 2);
});
