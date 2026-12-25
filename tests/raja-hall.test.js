// The fight in his hall: what is broken off it does not stay. Nothing is drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { crosses, flareHeight, sweepHall } from '../src/raja-boss.js';

const piece = (state) => ({ state, velocity: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1) });
const structure = (foe, ...states) => ({ foe, pieces: states.map(piece) });

test('what was broken in the fight is gone by the second sweep, so that the game stays fast', () => {
  const wall = structure(null, 'solid', 'loose', 'resting', 'joined');
  const armour = structure({}, 'loose');
  const seen = new Set();
  sweepHall([wall, armour], seen);
  assert.deepEqual(wall.pieces.map((p) => p.state), ['solid', 'loose', 'resting', 'joined']);
  sweepHall([wall, armour], seen);
  assert.deepEqual(wall.pieces.map((p) => p.state), ['solid', 'gone', 'gone', 'gone']);
  assert.equal(armour.pieces[0].state, 'loose');
});

test('a pillar stands between two places when the way goes through it', () => {
  const at = (x, z) => ({ x, z });
  assert.ok(crosses(at(0, 0), at(10, 0), { x: 5, z: 0.4, r: 0.85 }));
  assert.ok(!crosses(at(0, 0), at(10, 0), { x: 5, z: 2, r: 0.85 }));
  assert.ok(!crosses(at(0, 0), at(3, 0), { x: 5, z: 0, r: 0.85 }));
});

test('the red light is set higher than the wall of the hall that stands before it', () => {
  const eyes = new THREE.Vector3(255, 4.6, -382);
  const way = new THREE.Vector3(-1, 0, 0);
  const up = flareHeight(eyes, way, 15.8); // 11 m to the wall, which is 11.2 m above her eyes
  assert.ok(up > 11.2 / 11 + 0.15 && up < 1.6, `${up}`);
  assert.equal(flareHeight(eyes.setX(245), way, 15.8), 2);
});
