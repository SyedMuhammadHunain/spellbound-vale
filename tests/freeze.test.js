import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTower } from '../src/buildings.js';
import { crack, explode, freeze, ignite, isDamaged, join, loosen, rebuild, updateStructures, vanish } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';
import { groundHeight } from '../src/ground.js';
import { createTree } from '../src/trees.js';

const DT = 1 / 60;
const tower = () => createTower(0, 0, '#d1493f');
// Healing mixes colours, so the last digits may differ.
const near = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 1e-6;
const count = (thing, state) => thing.pieces.filter((p) => p.state === state).length;
function live(things, seconds, each = () => {}, onShatter = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    updateStructures(things, DT, 0, onShatter);
    each();
  }
}
const world = (things) => {
  const physics = createPhysics(things);
  return (seconds) => live(things, seconds, () => physics.update(DT));
};

test('a frozen piece turns blue in half a second, does not burn, and thaws in its old colour', () => {
  const thing = createTree(0, 0);
  const [piece, other] = thing.pieces;
  ignite(piece);
  live([thing], 0.3);
  const before = piece.color.clone();
  freeze(piece, 25);
  freeze(other, 25);
  assert.equal(piece.burning, 0, 'its fire goes out');
  ignite(other);
  live([thing], 0.6);
  assert.ok(!(other.burning > 0) && !other.charred);
  assert.ok(piece.color.b > piece.color.r * 1.2, 'blue');
  assert.ok(isDamaged(thing), 'heal can melt it, and it does not fall asleep');
  live([thing], 25.5);
  assert.ok(Math.abs(piece.color.r - before.r) < 1e-6 && Math.abs(piece.color.b - before.b) < 1e-6);
  assert.ok(other.color.equals(other.home.color));
  assert.ok(!(piece.frozen > 0) && piece.frost === 0 && piece.state === 'solid');
  ignite(other);
  assert.ok(other.burning > 0, 'now it burns again');
});

test('freezing twice keeps the first colour', () => {
  const thing = tower();
  const [piece] = thing.pieces;
  freeze(piece, 5);
  live([thing], 1);
  freeze(piece, 5);
  live([thing], 6);
  assert.ok(piece.color.equals(piece.home.color));
});

test('a hit runs as a crack through all the ice on one thing, and through nothing else', () => {
  const [one, two] = [tower(), tower()];
  const middle = one.pieces[100].position.clone();
  for (const thing of [one, two]) for (const p of thing.pieces) if (p.position.distanceTo(middle) < 5) freeze(p, 25);
  const ice = one.pieces.filter((p) => p.frozen > 0);
  assert.ok(ice.length > 60);
  live([one, two], 0.6);
  let burst = 0;
  explode([one], middle, 1, 5, true);
  assert.equal(count(one, 'gone'), 0, 'it takes a moment');
  live([one, two], 0.7, () => {}, () => { burst += 1; });
  assert.ok(ice.every((p) => p.state === 'gone'), 'all of it');
  assert.equal(burst, ice.length);
  assert.equal(count(two, 'gone'), 0);
  assert.ok(count(one, 'loose') > 0, 'what stood on it falls');
});

test('what is gone cannot be moved, burnt, joined or frozen, and heal brings it back', () => {
  const thing = tower();
  const piece = thing.pieces[3];
  vanish(piece);
  loosen(piece, new THREE.Vector3(1, 1, 1));
  ignite(piece);
  freeze(piece, 5);
  join([piece], { velocity: new THREE.Vector3(1, 0, 0) });
  explode([thing], piece.position, 0.01, 5, true);
  assert.equal(piece.state, 'gone');
  assert.ok(!piece.charred && !piece.frozen && piece.scale.x < 0.01);
  assert.ok(isDamaged(thing));
  rebuild(thing);
  live([thing], 6);
  assert.ok(thing.pieces.every((p) => p.state === 'solid' && p.scale.equals(p.home.scale)));
});

test('heal melts ice at once', () => {
  const thing = tower();
  for (const p of thing.pieces) freeze(p, 25);
  live([thing], 1);
  rebuild(thing);
  live([thing], 6);
  assert.ok(thing.pieces.every((p) => !p.frozen && p.frost === 0 && near(p.color, p.home.color)));
});

test('a frozen piece breaks when it falls to the ground, another does not', () => {
  const thing = tower();
  thing.pieces = thing.pieces.slice(0, 2);
  const step = world([thing]);
  thing.pieces.forEach((p, i) => {
    p.position.set(8 + i * 3, groundHeight(8 + i * 3, 0) + 4, 0);
    if (i === 0) freeze(p, 25);
    loosen(p, new THREE.Vector3());
  });
  step(2);
  assert.equal(thing.pieces[0].state, 'gone');
  assert.notEqual(thing.pieces[1].state, 'gone');
  assert.equal(thing.pieces[0].body.kind, 'none');
});

test('a frozen tree that is thrown breaks where it lands', () => {
  const tree = createTree(6, 6);
  const step = world([tree]);
  for (const p of tree.pieces) { freeze(p, 25); p.position.y += 5; }
  step(0.1);
  join(tree.pieces, { velocity: new THREE.Vector3(12, 2, 0) });
  step(3);
  assert.ok(count(tree, 'gone') > tree.pieces.length * 0.6, `${count(tree, 'gone')} of ${tree.pieces.length}`);
});

test('a frozen thing does not fall asleep, and sleeps after the thaw', () => {
  const structures = [];
  const site = { x: 0, y: 0, z: 0, reach: 3, height: 14, create: tower };
  const sleepers = createSleepers(structures, [site]);
  sleepers.wakeNear(new THREE.Vector3(), 1);
  freeze(site.structure.pieces[5], 8);
  const far = new THREE.Vector3(200, 0, 0);
  live(structures, 7, () => sleepers.update(DT, far));
  assert.ok(site.isAwake);
  live(structures, 6, () => sleepers.update(DT, far));
  assert.ok(!site.isAwake);
});

test('a crack without ice does nothing', () => {
  const thing = tower();
  crack(thing, thing.center);
  live([thing], 1);
  assert.equal(count(thing, 'solid'), thing.pieces.length);
});
