// The good dragons as the content of a region: what it takes from the kit and gives back.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import region from '../src/region-dragons.js';

test('the good dragons live as long as the game, move and are drawn, and are taken back', async () => {
  const { build } = await region.always();
  const scene = new THREE.Scene();
  const feet = new THREE.Vector3(0, 2, 8);
  const content = build({ add: (o) => scene.add(o), player: { yaw: 0, flightMode: 'walk', feet } });
  for (let i = 0; i < 90; i++) content.update(1 / 30, { feet, camera: { position: feet } });
  assert.equal(scene.children.length, 5); // two of dragons, three of the lair
  assert.equal(scene.children.reduce((sum, mesh) => sum + (mesh.isInstancedMesh ? mesh.count : 0), 0), 12);
  assert.equal(content.things[0].isNear(new THREE.Vector3(2000, 0, 0)), false);
  content.hear(new THREE.Vector3(-48, 3, 7), 4, true);
  content.dispose(); // the kit itself removes what it added
});
