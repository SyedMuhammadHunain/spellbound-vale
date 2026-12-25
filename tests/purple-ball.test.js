import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { magicWorld, states } from './magic-world.js';
import { createHouse, createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { createPiece, isDamaged } from '../src/debris.js';
import { groundHeight, PONDS } from '../src/ground.js';
import { cropAt } from '../src/fields.js';

const RADIUS = 2.5;

test('it grows for one second and then flies where she looks at that moment', () => {
  const world = magicWorld({ at: [0, 8] });
  world.aimAt(0, 4, -40);
  world.spells.cast('ball');
  world.run(0.9);
  assert.ok(world.spells.isGrowing && world.spells.purple > 0.5 && world.spells.purple <= 0.8);
  world.aimAt(40, 4, 8);
  world.run(1.1);
  const { position } = world.spells.ball;
  assert.ok(!world.spells.isGrowing);
  assert.ok(position.x > 12 && Math.abs(position.z - 8) < 2, `${position.toArray()}`);
  world.run(1);
  assert.equal(world.spells.purple, 0, 'the world has its colours back');
});

test('the purple world comes and goes softly', () => {
  const world = magicWorld();
  world.spells.cast('ball');
  let last = 0;
  let steepest = 0;
  world.run(3, () => {
    steepest = Math.max(steepest, Math.abs(world.spells.purple - last));
    last = world.spells.purple;
  });
  assert.ok(steepest < 0.8 / 0.3 / 60 + 0.01, `${steepest}`);
});

test('it ends after 90 m', () => {
  const world = magicWorld({ at: [0, 8], hasPhysics: false });
  world.camera.lookAt(0, 60, -20);
  world.spells.cast('ball');
  world.run(1.05);
  const from = world.spells.ball.position.clone();
  let last = from;
  world.run(7, () => { last = world.spells.ball?.position.clone() ?? last; });
  assert.equal(world.spells.ball, null);
  assert.ok(Math.abs(last.distanceTo(from) - 90) < 4, `${last.distanceTo(from)}`);
  assert.equal(world.calls.ballEnd, 1);
});

test('it goes through a house and the one behind it; round it the walls still stand; heal brings all back', () => {
  const houses = [createHouse(0, -10, '#d9743a'), createHouse(0, -28, '#8a5bc4')];
  const world = magicWorld({ at: [0, 8], structures: houses });
  world.aimAt(0, 2.5, -28);
  world.spells.cast('ball');
  const path = [];
  world.run(4.5, () => { if (world.spells.ball && !world.spells.isGrowing) path.push(world.spells.ball.position.clone()); });
  for (const house of houses) {
    assert.ok(states(house, 'gone') > 15, `${states(house, 'gone')} gone`);
    assert.ok(states(house, 'solid') > house.pieces.length * 0.25, `${states(house, 'solid')} stand`);
    for (const p of house.pieces) {
      const near = Math.min(...path.map((at) => at.distanceTo(p.home.position)));
      if (p.state === 'gone') assert.ok(near < RADIUS + p.home.scale.length() / 2, 'only what it touched');
      else assert.ok(near > RADIUS * 0.6, `${near}`);
    }
  }
  for (const house of houses) {
    world.aimAt(house.center.x, 2, house.center.z);
    world.spells.cast('heal');
    world.run(7);
  }
  assert.ok(houses.every((house) => !isDamaged(house)));
});

test('what stood on the hole falls', () => {
  const tower = createTower(0, -14, '#d1493f');
  const world = magicWorld({ at: [0, 8], structures: [tower] });
  world.aimAt(0, 4, -14);
  world.spells.cast('ball');
  world.run(5);
  const top = tower.pieces.filter((p) => p.home.position.y > tower.center.y + 9);
  assert.ok(top.every((p) => p.state !== 'solid'));
});

test('it climbs rising land and never goes into the ground', () => {
  let place = null;
  for (let x = -200; x < 200 && !place; x += 10) for (let z = -200; z < 200; z += 10) {
    if (groundHeight(x + 40, z) - groundHeight(x, z) > 9 && groundHeight(x + 40, z) - groundHeight(x + 20, z) > 3) place ??= [x, z];
  }
  const world = magicWorld({ at: place, hasPhysics: false });
  world.camera.lookAt(place[0] + 40, world.camera.position.y, place[1]);
  world.spells.cast('ball');
  world.run(4, () => {
    const { ball, isGrowing } = world.spells;
    if (ball && !isGrowing) assert.ok(ball.position.y > groundHeight(ball.position.x, ball.position.z) + 0.5);
  });
});

test('looked at the ground, it rolls on along it', () => {
  const world = magicWorld({ at: [0, 8], hasPhysics: false });
  world.camera.lookAt(0, groundHeight(0, 5), 5);
  world.spells.cast('ball');
  world.run(3);
  assert.ok(world.spells.ball.position.z < -10);
});

test('in a field it leaves a burnt track and no fire', () => {
  let at = null;
  for (let x = 200; x < 300 && !at; x++) for (let z = -60; z < 80; z++) {
    if ([0, 5, 10, 15].every((far) => cropAt(x + 0.5, z - far + 0.5)?.isDry)) at ??= [x + 0.5, z + 0.5];
  }
  const world = magicWorld({ at, hasPhysics: false });
  world.aimAt(at[0], 1, at[1] - 15);
  world.spells.cast('ball');
  world.run(3);
  const track = [at[0], at[1] - 12];
  assert.ok(world.meadow.isBurnt(...track) && world.meadow.heightAt(...track) < 0.2);
  assert.equal(world.fieldFire.count, 0);
  assert.equal(world.meadow.heightAt(at[0] + 5, at[1] - 12), 1);
});

test('on water it leaves a wake; fixed rocks stay; what she holds stays', () => {
  const pond = PONDS.reduce((a, b) => (b.r > a.r ? b : a));
  const world = magicWorld({ at: [pond.x + pond.r * 0.7, pond.z], hasPhysics: false });
  const make = (state, isFixed) => {
    const piece = createPiece({ shape: 'box', position: world.camera.position.clone().add(new THREE.Vector3(-9, 0, 0)), scale: new THREE.Vector3(1, 1, 1), color: '#888' });
    Object.assign(piece, { state, isFixed });
    world.structures.push({ kind: 'stone', center: piece.position, pieces: [piece], site: { size: 1 } });
    return piece;
  };
  const [rock, held, other] = [make('solid', true), make('held', false), make('solid', false)];
  world.camera.lookAt(world.camera.position.x - 20, world.camera.position.y, world.camera.position.z);
  world.spells.cast('ball');
  world.run(3);
  assert.ok(world.calls.addRings > 3);
  assert.deepEqual([rock.state, held.state, other.state], ['solid', 'held', 'gone']);
  assert.ok(world.heard.length > 1, 'birds fly up along its way');
});

test('a frozen tree bursts when it is touched, and the ball flies off at once when she falls', () => {
  const tree = createTree(0, -12);
  const world = magicWorld({ at: [0, 8], structures: [tree] });
  world.aimAt(0, 1.5, -12);
  world.spells.cast('ice');
  world.run(1);
  const all = tree.pieces.length;
  world.spells.cast('ball');
  world.run(0.2);
  world.spells.letGo();
  world.run(0.1);
  assert.ok(!world.spells.isGrowing && world.spells.ball);
  world.run(3);
  assert.ok(states(tree, 'gone') > all * 0.9, `${states(tree, 'gone')} of ${all}`);
});

test('a foe that keeps all its pieces is still hit, once, when it says it is whole', () => {
  const world = magicWorld({ at: [0, 8] });
  const at = new THREE.Vector3(0, groundHeight(0, -6) + 1.5, -6);
  const hits = [];
  const foe = { isAlive: true, isWhole: true, keeps: () => true, hit: (point, spell) => hits.push(spell) };
  const piece = createPiece({ position: at.clone(), scale: new THREE.Vector3(1, 1, 1), color: '#000000', shape: 'box' });
  world.structures.push({ kind: 'creature', center: at, pieces: [piece], site: {}, foe });
  world.aimAt(at.x, at.y, at.z);
  world.spells.cast('ball');
  world.run(3);
  assert.deepEqual(hits, ['ball']);
  assert.equal(piece.state, 'solid');
});
