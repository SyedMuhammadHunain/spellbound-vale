import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPhysics } from '../src/physics.js';
import { createHouse, createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { createPiece, explode, join, loosen, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, HOUSES, PONDS, TOWERS, WALK_RADIUS, waterHeight } from '../src/ground.js';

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
  const pile = heap({ y: 0.5 }, { y: 1.9 });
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
  const throwOnce = (burns) => {
    const pile = heap({ y: 0.6, burns });
    const { pieces: [piece] } = pile;
    explode([pile], piece.position.clone().add(new THREE.Vector3(-1.5, 0, 0)), 4, 12, false);
    play([pile])(4);
    return piece.position.x;
  };
  // Every blast is a little different, so compare many.
  const travel = (burns) => Array.from({ length: 10 }, () => throwOnce(burns)).reduce((a, b) => a + b) / 10;
  const [wood, stone] = [travel(true), travel(false)];
  assert.ok(wood > stone * 1.2, `${wood} and ${stone}`);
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

const broken = (s) => s.pieces.filter((p) => p.state !== 'solid').length;
const EAST = new THREE.Vector3(1, 0, 0);

test('a tower that falls on a house breaks the house, and heal repairs both', () => {
  const tower = redTower();
  const house = createHouse(TOWERS[0].x + 8, TOWERS[0].z, '#d9743a');
  const run = play([tower, house]);
  join(tower.pieces.filter((p) => p.position.y - tower.center.y > 3), { direction: EAST });
  run(6);
  assert.ok(broken(house) >= 10, `${broken(house)} broken`);
  [tower, house].forEach(rebuild);
  run(6);
  assert.ok([tower, house].every((s) => s.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6)));
});

test('a block set down gently on a house breaks nothing, one from high up does', () => {
  const drop = (height) => {
    const house = createHouse(HOUSES[0].x, HOUSES[0].z, '#d9743a');
    const roof = Math.max(...house.pieces.filter((p) => p.layer === 7 && p.burns).map((p) => p.position.y));
    const position = house.center.clone().setY(roof + 0.75 + height);
    const stone = createPiece({ shape: 'box', position, scale: new THREE.Vector3(1, 1, 1), color: '#888' });
    loosen(stone, STILL);
    stone.spin.set(0, 0, 0);
    play([house, { kind: 'heap', center: position, pieces: [stone] }])(4);
    return broken(house);
  };
  assert.equal(drop(0), 0);
  assert.ok(drop(14) > 0);
});

test('the game hears about hard hits, to make dust', () => {
  const pile = heap({ y: 14 });
  loosen(pile.pieces[0], STILL);
  const hits = [];
  const physics = createPhysics([pile], { onHit: (point, strength) => hits.push(strength) });
  for (let i = 0; i < 240; i++) physics.update(1 / 60);
  assert.ok(hits.length >= 1 && hits.length < 6, `${hits.length} hits`);
});

function dropInPond(options) {
  const [pond] = PONDS;
  const surface = waterHeight(pond);
  const center = new THREE.Vector3(pond.x, surface, pond.z);
  const piece = createPiece({
    shape: 'box', position: center.clone().setY(surface + 3), scale: new THREE.Vector3(0.6, 0.6, 0.6), color: '#888', ...options,
  });
  loosen(piece, STILL);
  const splashes = [];
  const physics = createPhysics([{ kind: 'heap', center, pieces: [piece] }], { onSplash: (point, speed) => splashes.push({ point, speed }) });
  for (let i = 0; i < 480; i++) physics.update(1 / 60);
  return { depth: surface - piece.position.y, floor: piece.position.y - groundHeight(piece.position.x, piece.position.z), splashes, surface };
}

test('wood floats on a pond, and stone sinks to the bottom', () => {
  const wood = dropInPond({ burns: true });
  assert.ok(Math.abs(wood.depth) < 0.25, `wood is ${wood.depth} deep`);
  const stone = dropInPond({});
  // Lying flat its middle is 0.5 above the ground there; now and then it comes to rest on an edge, 0.12 higher
  assert.ok(stone.floor < 0.65 && stone.depth > 0.6, `stone is ${stone.depth} deep, ${stone.floor} above the ground`);
});

test('falling into a pond makes a splash at the surface', () => {
  const { splashes, surface } = dropInPond({});
  assert.equal(splashes.length, 1);
  assert.ok(Math.abs(splashes[0].point.y - surface) < 0.1 && splashes[0].speed > 3);
});

test('a felled tree floats', () => {
  const [pond] = PONDS;
  const tree = createTree(pond.x, pond.z);
  for (const p of tree.pieces) p.position.y += 3;
  join(tree.pieces, {});
  play([tree])(8);
  const top = Math.max(...tree.pieces.map((p) => p.position.y));
  const wet = tree.pieces.filter((p) => p.position.y < waterHeight(pond)).length;
  assert.ok(top > waterHeight(pond) + 0.5 && wet > 0, `top ${top - waterHeight(pond)}, ${wet} pieces in the water`);
});

// Walks for some seconds in one direction and returns the place of the feet.
function walk(structures, from, direction, seconds, before = 0, watch = () => {}) {
  const physics = createPhysics(structures);
  const walker = physics.addWalker(new THREE.Vector3(from.x, groundHeight(from.x, from.z), from.z));
  for (let i = 0; i < before * 60; i++) physics.update(1 / 60);
  for (let i = 0; i < seconds * 60; i++) {
    walker.move(direction.x * 0.1, direction.z * 0.1, 1 / 60);
    physics.update(1 / 60);
    watch(walker.feet);
  }
  return walker.feet;
}
const block = (x, y, z, size, options) => createPiece({
  shape: 'box', position: new THREE.Vector3(x, groundHeight(x, z) + y, z), scale: new THREE.Vector3(...size), color: '#888', ...options,
});
const group = (...pieces) => ({ kind: 'heap', center: pieces[0].position.clone(), pieces });

test('the player follows the land up and down', () => {
  const feet = walk([], { x: 0, z: 0 }, EAST, 3);
  assert.ok(Math.abs(feet.x - 18) < 1.5, `walked to ${feet.x}`);
  assert.ok(Math.abs(feet.y - groundHeight(feet.x, feet.z)) < 0.25);
});

test('the player steps onto something low, and stops at something high', () => {
  const low = walk([group(block(3, 0, 0, [3, 0.4, 3]))], { x: 0, z: 0 }, EAST, 0.6);
  assert.ok(low.x > 2 && low.y > groundHeight(low.x, low.z) + 0.15, `at ${low.x}, ${low.y - groundHeight(low.x, low.z)} high`);
  const high = walk([group(block(3, 0.7, 0, [1, 1.6, 6]))], { x: 0, z: 0 }, EAST, 2);
  assert.ok(high.x < 2.4, `went through, to ${high.x}`);
});

test('the player cannot walk through a tower', () => {
  const { x, z } = TOWERS[0];
  const feet = walk([redTower()], { x: x - 6, z }, EAST, 3);
  assert.ok(feet.x < x - 2, `at ${feet.x - x}`);
});

test('the player pushes light things aside', () => {
  const log = block(2, 0.4, 0, [0.5, 0.5, 0.5], { burns: true });
  loosen(log, STILL);
  let high = 0;
  const feet = walk([group(log)], { x: 0, z: 0 }, EAST, 1.5, 1, (now) => { high = Math.max(high, now.y - groundHeight(now.x, now.z)); });
  assert.ok(feet.x > 5, `held up by it, at ${feet.x.toFixed(1)}`); // well past where it lay
  // It is lower than a step, so now and then she walks up over it: then it is shoved less far, but still shoved
  // (by itself, tumbling as it settles, it gets no farther than 0.2 m).
  const moved = Math.hypot(log.position.x - 2, log.position.z);
  assert.ok(moved > (high > 0.3 ? 0.3 : 0.8), `moved ${moved.toFixed(2)}, she rose ${high.toFixed(2)}`);
});

test('a wall that closes around the player does not hold them', () => {
  const inside = group(block(0, 0.9, 0, [2, 2, 2]));
  const feet = walk([inside], { x: 0, z: 0 }, EAST, 2);
  assert.ok(feet.x > 3, `still at ${feet.x}`);
});

test('the player stays inside the garden', () => {
  const feet = walk([], { x: WALK_RADIUS - 7, z: 0 }, EAST, 4);
  assert.ok(feet.x < WALK_RADIUS + 1);
});

test('a wall or roof overhead keeps the rain off, leaves do not', () => {
  const roof = group(block(0, 4, 0, [4, 0.3, 4]));
  const crown = group(block(20, 4, 0, [4, 1, 4], { leaf: true, shape: 'leaves' }));
  const physics = createPhysics([roof, crown]);
  physics.update(1 / 60);
  const under = (x) => physics.isUnderRoof(new THREE.Vector3(x, groundHeight(x, 0) + 1.7, 0));
  assert.deepEqual([under(0), under(10), under(20)], [true, false, false]);
});

test('a crack between two pieces of a roof lets no rain in', () => {
  const half = (x) => block(x, 4, 0, [2, 0.3, 4]);
  const physics = createPhysics([group(half(-1.02), half(1.02))]);
  physics.update(1 / 60);
  const under = (x) => physics.isUnderRoof(new THREE.Vector3(x, groundHeight(x, 0) + 1.7, 0));
  assert.deepEqual([under(0), under(1), under(3)], [true, true, false]);
});

test('what is joined may shrink away or have waited to fall, and its part still moves on', () => {
  const box = (x) => createPiece({ shape: 'box', position: new THREE.Vector3(x, groundHeight(x, 90) + 12, 90), scale: new THREE.Vector3(1, 1, 1) });
  for (const change of [(p) => p.scale.setScalar(0.001), (p) => { p.delay = 0.3; }]) {
    const pile = group(box(0), box(1), box(2));
    const physics = createPhysics([pile]);
    join(pile.pieces, { velocity: new THREE.Vector3(3, 0, 0) });
    physics.update(1 / 60);
    change(pile.pieces[1]);
    const from = pile.pieces[0].position.y;
    for (let i = 0; i < 40; i++) physics.update(1 / 60);
    assert.ok(pile.pieces[0].position.y < from - 0.5, 'it falls');
  }
});

test('a structure can be forgotten while a part of it still flies', () => {
  const box = (x) => createPiece({ shape: 'box', position: new THREE.Vector3(x, groundHeight(x, 90) + 12, 90), scale: new THREE.Vector3(1, 1, 1) });
  const pile = group(box(0), box(1));
  const structures = [pile];
  const physics = createPhysics(structures);
  join(pile.pieces, { velocity: new THREE.Vector3(3, 0, 0) });
  physics.update(1 / 60);
  structures.length = 0;
  physics.forget(pile);
  for (let i = 0; i < 10; i++) physics.update(1 / 60);
  assert.equal(pile.pieces[0].body, null);
});

test('a cut part that is struck again in the same moment falls apart, without an error', () => {
  for (const hit of [0, 1, 2]) {
    const pile = heap({ y: 2 }, { y: 3 }, { y: 4 });
    const physics = createPhysics([pile]);
    join(pile.pieces, { velocity: new THREE.Vector3(1, 0, 0) });
    loosen(pile.pieces[hit], STILL); // the second blow, before the physics has seen the first
    for (let t = 0; t < 3; t += 0.05) physics.update(0.05);
    for (const p of pile.pieces) {
      assert.notEqual(p.state, 'joined', `struck ${hit}`);
      assert.ok(above(p) < 3 && above(p) > 0.2, `struck ${hit}: ${above(p)} above the land`);
    }
  }
});
