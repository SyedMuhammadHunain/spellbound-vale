import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { createGoblinTown } from '../src/goblin-content.js';
import { MIDDLE, YARD } from '../src/goblin-places.js';

test('in his yard the King begins, once; beaten, he does not and nobody is after her', () => {
  const player = { feet: new THREE.Vector3(MIDDLE.x + 45, -4, MIDDLE.z), velocity: new THREE.Vector3() };
  const started = [];
  let isBeaten = false;
  const bosses = { add() {}, get isBusy() { return false; }, record: () => ({ beaten: isBeaten }), start: (id) => started.push(id) };
  const town = createGoblinTown({
    scene: new THREE.Scene(), structures: [], effects: new Proxy({}, { get: () => () => {} }), combat: { meet: () => false },
    fight: createFight(), player, camera: new THREE.PerspectiveCamera(), bosses,
  });
  const step = () => town.update(1 / 30, { feet: player.feet, velocity: player.velocity });
  step();
  assert.deepEqual(started, []);
  assert.equal(town.crowd.isCalm, false);
  player.feet.set(MIDDLE.x + YARD.x, -4, MIDDLE.z + YARD.z);
  step();
  assert.deepEqual(started, ['goblin-king']);
  assert.equal(town.crowd.isCalm, true);
  player.feet.set(MIDDLE.x + YARD.x + YARD.r + 1, -4, MIDDLE.z); // where she stands up after a fall
  step();
  assert.equal(town.crowd.isCalm, true, 'his goblins leave her be there');
  assert.equal(started.length, 1);
  player.feet.set(MIDDLE.x + YARD.x, -4, MIDDLE.z + YARD.z);
  isBeaten = true;
  step();
  assert.equal(started.length, 1);
  town.dispose();
});
