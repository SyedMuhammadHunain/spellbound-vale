// The good dragons as the content of a region: what it takes from the kit and gives back.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import region from '../src/region-dragons.js';
import { checkBoss } from '../src/boss.js';
import { BOSS } from '../src/dragons-boss.js';
import { checkRegion, REGIONS } from '../src/region-list.js';

test('the good dragons live as long as the game, move and are drawn, and are taken back', async () => {
  const { build } = await region.always();
  const scene = new THREE.Scene();
  const feet = new THREE.Vector3(0, 2, 8);
  const content = build({ add: (o) => (scene.add(o), o), player: { yaw: 0, flightMode: 'walk', feet } });
  for (let i = 0; i < 90; i++) content.update(1 / 30, { feet, camera: { position: feet } });
  assert.equal(scene.children.length, 7); // two of dragons, three of the lair, the scales and the eggs
  assert.equal(scene.children.reduce((sum, mesh) => sum + (mesh.isInstancedMesh ? mesh.count : 0), 0), 15); // twelve, the old ridge, the mother and Nim
  assert.equal(content.things[0].isNear(new THREE.Vector3(2000, 0, 0)), false);
  content.hear(new THREE.Vector3(-48, 3, 7), 4, true);
  content.dispose(); // the kit itself removes what it added
});

test('its data keeps the rules, and on the top she can wake him, once the kit brings bosses into the world', async () => {
  assert.deepEqual(checkRegion(region), []);
  assert.deepEqual(checkBoss(BOSS), []);
  assert.ok(REGIONS.includes(region));
  const { build, WAKE_WORDS } = await region.always();
  const added = [];
  const started = [];
  const bosses = { add: (boss) => added.push(boss), start: (id) => started.push(id), isBusy: false, current: null, shape: null };
  const feet = new THREE.Vector3(130, 103, 340);
  const content = build({ add: (o) => o, player: { yaw: 0, flightMode: 'walk', feet }, bosses });
  content.update(1 / 30, { feet, camera: { position: feet } });
  const wake = content.things.find((thing) => thing.words === WAKE_WORDS);
  assert.ok(wake.isNear(feet) && !wake.isNear(new THREE.Vector3(130, 2, 340)));
  wake.use();
  assert.deepEqual([added, started], [[BOSS], ['dragons']]);
});
