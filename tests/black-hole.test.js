import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { magicWorld, states } from './magic-world.js';
import { createHouse, createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { ignite, isDamaged, loosen } from '../src/debris.js';
import { groundHeight, PONDS } from '../src/ground.js';
import { villageSites } from '../src/villages.js';

const REACH = 15;

test('it swallows most of a garden house in 5 seconds, and heal brings it back', () => {
  const house = createHouse(0, -14, '#d9743a');
  const world = magicWorld({ at: [0, 8], structures: [house] });
  world.aimAt(0, 3, -14);
  world.spells.cast('hole');
  world.run(5.6);
  assert.equal(world.spells.hole, null, 'it is closed');
  const share = states(house, 'gone') / house.pieces.length;
  assert.ok(share > 0.6, `${share}`);
  assert.ok(world.calls.holeEnd === 1 && world.heard.length > 0);
  world.run(4);
  world.spells.cast('heal');
  world.run(8);
  assert.ok(!isDamaged(house));
});

test('nothing beyond 15 m is touched, and its limits hold in the densest village', () => {
  const world = magicWorld({ at: [-102, 140], sites: villageSites() });
  world.camera.position.y += 5;
  world.aimAt(-102, 1, 119);
  world.spells.cast('hole');
  let { position } = world.spells.hole;
  position = position.clone();
  const states0 = new Map();
  let most = 0;
  let air = 0;
  world.run(5.5, () => {
    let torn = 0;
    let flying = 0;
    for (const { pieces } of world.structures) for (const p of pieces) {
      if (p.state === 'loose' && !['loose', 'resting', 'swallowed'].includes(states0.get(p))) torn += 1;
      if (p.state === 'loose') flying += 1;
      states0.set(p, p.state);
    }
    if (world.spells.hole) [most, air] = [Math.max(most, torn), Math.max(air, flying)];
  });
  const all = world.structures.flatMap(({ pieces }) => pieces);
  assert.ok(all.length > 800, `${all.length}`);
  assert.ok(most <= 12, `${most} at once`);
  assert.ok(air <= 150, `${air} in the air`);
  const gone = all.filter((p) => p.state === 'gone');
  assert.ok(gone.length > 150, `${gone.length} gone`);
  assert.ok(gone.every((p) => p.home.position.distanceTo(position) < REACH + 1));
});

test('it opens 6 m above the ground, never nearer to her than 6 m', () => {
  const world = magicWorld({ at: [0, 8] });
  world.aimAt(0, 0, -20);
  world.spells.cast('hole');
  const { position } = world.spells.hole;
  assert.ok(Math.abs(position.y - groundHeight(position.x, position.z) - 6) < 0.5);
  const near = magicWorld({ at: [0, 8] });
  near.aimAt(0, 0, 6);
  near.spells.cast('hole');
  assert.ok(near.spells.hole.position.distanceTo(near.camera.position) >= 5.9);
});

test('it does not pull what she holds, puts fire out and swallows a fireball', () => {
  const [held, burning] = [createTree(3, -2), createTree(0, -14)];
  const world = magicWorld({ at: [0, 8], structures: [held, burning] });
  world.aimAt(3, 2, -2);
  world.spells.cast('telekinesis');
  assert.ok(held.pieces.every((p) => p.state === 'held'));
  burning.pieces.forEach(ignite);
  world.aimAt(0, 0, -14);
  world.spells.cast('hole');
  world.run(1.5);
  assert.ok(held.pieces.every((p) => p.state === 'held'));
  assert.ok(burning.pieces.every((p) => !(p.burning > 0)));
  world.camera.lookAt(world.spells.hole.position);
  world.camera.updateMatrixWorld();
  world.spells.cast('fireball');
  world.run(1.5);
  assert.ok(!world.calls.explosion);
});

test('grass, leaves and birds follow it like the whirlwind, also while a storm runs', () => {
  const world = magicWorld({ at: [0, 8] });
  world.aimAt(-15, 0, -10);
  world.spells.cast('storm');
  world.aimAt(0, 0, -20);
  world.spells.cast('hole');
  world.run(1.5);
  const { position } = world.spells.hole;
  assert.ok(world.storm.w > 0.9 && world.storm.x === position.x && world.storm.y === position.z);
  world.run(4.5);
  assert.ok(world.storm.x !== position.x, 'now the storm has the wind again');
  world.run(3);
  assert.equal(world.storm.w, 0);
});

test('loose things go first; what is still in the air at the end falls down', () => {
  const house = createHouse(0, -14, '#d9743a');
  const world = magicWorld({ at: [0, 8], structures: [house] });
  const stones = house.pieces.slice(0, 12);
  for (const [i, p] of stones.entries()) {
    p.position.set(-6 + i, groundHeight(-6 + i, -8) + 0.6, -8);
    loosen(p, new THREE.Vector3());
  }
  world.run(2);
  world.aimAt(0, 3, -14);
  world.spells.cast('hole');
  world.run(2.4);
  assert.ok(stones.filter((p) => p.state === 'gone' || p.state === 'swallowed').length >= 9);
  world.run(9);
  assert.equal(states(house, 'swallowed'), 0);
  assert.ok(states(house, 'loose') < 6);
});

test('over water it draws up a column', () => {
  const pond = PONDS.reduce((a, b) => (b.r > a.r ? b : a));
  const world = magicWorld({ at: [pond.x + 20, pond.z] });
  world.camera.position.y += 6;
  world.aimAt(pond.x, 0, pond.z);
  world.spells.cast('hole');
  world.run(2);
  assert.ok(world.calls.waterspout > 50);
});

test('its limit in the air also holds at a tower, which flying pieces would smash', () => {
  for (let round = 0; round < 4; round++) {
    const tower = createTower(-9, -20, '#d1493f');
    const world = magicWorld({ at: [-3, -2], structures: [tower] });
    world.aimAt(-9, 5, -20);
    world.spells.cast('hole');
    let most = 0;
    world.run(4.9, () => { most = Math.max(most, states(tower, 'loose') + states(tower, 'joined')); });
    assert.ok(most <= 150, `${most} in the air`);
    world.run(1);
    assert.ok(!tower.hangs);
    assert.ok(states(tower, 'gone') > tower.pieces.length * 0.6, `${states(tower, 'gone')} gone`);
  }
});
