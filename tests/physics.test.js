import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPhysics } from '../src/physics.js';
import { createHouse, createTower, createTree } from '../src/buildings.js';
import { createPiece, explode, loosen, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, HOUSES, TOWERS } from '../src/ground.js';

const redTower = () => createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');

function play(structures) {
  const physics = createPhysics(structures);
  return (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      updateStructures(structures, 1 / 60);
      physics.update(1 / 60);
    }
  };
}

function heap(...boxes) {
  const center = new THREE.Vector3(0, groundHeight(0, 0), 0);
  const pieces = boxes.map(({ x = 0, y, burns = false }) => createPiece({
    shape: 'box', position: new THREE.Vector3(x, center.y + y, 0), scale: new THREE.Vector3(1, 1, 1), color: '#888', burns,
  }));
  return { kind: 'heap', center, pieces };
}

const above = (p) => p.position.y - groundHeight(p.position.x, p.position.z);
const STILL = new THREE.Vector3();

test('standing buildings do not move by themselves', () => {
  const all = [redTower(), createHouse(HOUSES[0].x, HOUSES[0].z, '#d9743a'), createTree(9, 2)];
  play(all)(3);
  assert.ok(all.every((s) => s.pieces.every((p) => p.state === 'solid' && p.position.equals(p.home.position))));
});

test('a falling block lands on another block instead of passing through it', () => {
  const pile = heap({ y: 0.6 }, { y: 3 });
  pile.pieces.forEach((p) => { loosen(p, STILL); p.spin.set(0, 0, 0); });
  play([pile])(4);
  const [low, high] = pile.pieces.map((p) => p.position.y);
  assert.ok(high - low > 0.9, `only ${high - low} above`);
});

test('loose blocks land on a standing wall', () => {
  const pile = heap({ y: 0.5 }, { y: 3 });
  loosen(pile.pieces[1], STILL);
  pile.pieces[1].spin.set(0, 0, 0);
  play([pile])(3);
  assert.ok(pile.pieces[1].position.y - pile.pieces[0].position.y > 0.9);
});

test('a broken tower ends as a quiet pile on the ground', () => {
  const tower = redTower();
  explode([tower], tower.center.clone().add(new THREE.Vector3(0, 2, 2.4)), 4.2, 15, false);
  play([tower])(20);
  const broken = tower.pieces.filter((p) => p.state !== 'solid');
  assert.ok(broken.length >= 30);
  assert.ok(broken.every((p) => above(p) > -0.2), 'nothing is under the ground');
  assert.ok(broken.filter((p) => p.state === 'resting').length > broken.length * 0.9, 'nearly all rest');
  const onTop = broken.filter((p) => broken.some((q) => q !== p && p.position.y - q.position.y > 0.25
    && Math.hypot(p.position.x - q.position.x, p.position.z - q.position.z) < 0.5));
  assert.ok(onTop.length >= 5, `${onTop.length} rest on others`);
});

test('pieces that come loose without a push do not jump', () => {
  for (const s of [redTower(), createHouse(HOUSES[0].x, HOUSES[0].z, '#d9743a'), createTree(9, 2)]) {
    const highest = Math.max(...s.pieces.map((p) => p.position.y));
    s.pieces.forEach((p) => loosen(p, STILL));
    const run = play([s]);
    for (let i = 0; i < 10; i++) {
      run(0.1);
      const fastest = Math.max(...s.pieces.map((p) => p.velocity.y));
      assert.ok(fastest < 5, `${s.kind} jumps up at ${fastest}`);
      assert.ok(Math.max(...s.pieces.map((p) => p.position.y)) < highest + 0.5);
    }
  }
});

test('the same blast throws wood further than stone', () => {
  const travel = (burns) => {
    const pile = heap({ y: 0.6, burns });
    const { pieces: [piece] } = pile;
    explode([pile], piece.position.clone().add(new THREE.Vector3(-1.5, 0, 0)), 4, 12, false);
    play([pile])(4);
    return piece.position.x;
  };
  assert.ok(travel(true) > travel(false) * 1.2, `${travel(true)} and ${travel(false)}`);
});

test('the result does not depend on the speed of the computer', () => {
  const fall = (dt) => {
    const pile = heap({ y: 12 });
    loosen(pile.pieces[0], new THREE.Vector3(2, 0, 0));
    pile.pieces[0].spin.set(0, 0, 0);
    const physics = createPhysics([pile]);
    for (let i = 0; i < Math.round(1 / dt); i++) physics.update(dt);
    return pile.pieces[0].position;
  };
  assert.ok(fall(1 / 144).distanceTo(fall(1 / 30)) < 0.3);
});

test('heal puts a fallen tower back exactly, also when rubble is in the way', () => {
  const tower = redTower();
  const run = play([tower]);
  explode([tower], tower.center.clone().add(new THREE.Vector3(0, 2, 2.4)), 4.2, 15, true);
  run(5);
  rebuild(tower);
  run(6);
  assert.ok(tower.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6));
});
