import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, ignite, loosen, rebuild, updateStructures } from '../src/debris.js';
import { forestSites } from '../src/forest.js';
import { createFruit } from '../src/fruit.js';
import { groundHeight, pondAt, PONDS, waterHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';
import { looks } from '../src/trees.js';

const FRUITFUL = ['apple', 'orange', 'mango', 'plum', 'palm'];
const far = new THREE.Vector3(9999, 0, 9999);

function setup(look = 'apple') {
  const site = forestSites().find((s) => s.look === look && Math.hypot(s.x, s.z) < 400);
  const structures = [];
  const sleepers = createSleepers(structures, [site]);
  const gone = [];
  const fruit = createFruit([site], structures, { forget: (s) => { physics.forget(s); gone.push(s); } });
  const physics = createPhysics(structures);
  const wait = (seconds) => { for (let t = 0; t < seconds; t += 0.05) fruit.update(0.05, far, 0); }; // without physics, which is slow
  const run = (seconds, feet = far, speed = 0) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      fruit.update(1 / 60, feet, speed);
      physics.update(1 / 60);
    }
  };
  return { site, structures, sleepers, fruit, run, wait, gone, hanging: () => fruit.trees[0].fruits.filter((f) => f.hangs).length };
}

test('every fruit tree and palm carries 8 to 14 fruits inside its own reach, and no other tree does', () => {
  const sites = forestSites();
  const { trees } = createFruit(sites, []);
  assert.deepEqual([...new Set(trees.map((t) => t.site.look))].sort(), [...FRUITFUL].sort());
  assert.equal(trees.length, sites.filter((s) => FRUITFUL.includes(s.look)).length);
  for (const { site, fruits } of trees) {
    assert.ok(fruits.length >= 8 && fruits.length <= 14, `${fruits.length} on ${site.look}`);
    for (const { position, scale } of fruits) {
      assert.ok(Math.hypot(position.x - site.x, position.z - site.z) < site.reach + 0.3);
      assert.ok(position.y > site.y + 1.2 && position.y < site.y + site.height, site.look);
      assert.ok(Math.min(scale.x, scale.y) >= 0.2, 'large enough to be seen from 40 m');
    }
  }
});

test('each fruit hangs on a bunch of leaves close to it', () => {
  for (const look of FRUITFUL) {
    for (const { position, holder } of looks[look].fruit.places) {
      const part = looks[look].parts[holder];
      assert.ok(part.leaf);
      assert.ok(part.position.distanceTo(position) < 2, look);
    }
  }
});

test('fruit falls when its leaves are torn off, bounces and comes to rest on the ground', () => {
  const { site, sleepers, fruit, run, hanging } = setup();
  const before = hanging();
  sleepers.wake({ site });
  run(0.1);
  assert.equal(hanging(), before, 'it stays while nothing happens');
  for (const p of site.structure.pieces) if (p.leaf) loosen(p, new THREE.Vector3());
  run(6);
  assert.equal(hanging(), 0);
  assert.equal(fruit.lying.length, before);
  for (const { pieces: [p] } of fruit.lying) {
    const high = p.position.y - groundHeight(p.position.x, p.position.z);
    assert.ok(high > 0 && high < 0.6, `lies ${high} m high`);
  }
});

test('an explosion beside the crown shakes fruit off, one far away does not', () => {
  const { fruit, hanging } = setup();
  const before = hanging();
  const [first] = fruit.trees[0].fruits;
  fruit.shake(first.position.clone().add(new THREE.Vector3(30, 0, 0)), 4);
  assert.equal(hanging(), before);
  fruit.shake(first.position.clone(), 4);
  assert.ok(hanging() < before);
});

test('running into the trunk shakes one or two off, walking none', () => {
  const { site, sleepers, run, hanging } = setup();
  const before = hanging();
  sleepers.wake({ site });
  const feet = new THREE.Vector3(site.x + 0.7, site.y, site.z);
  run(1, feet, 6);
  assert.equal(hanging(), before);
  run(1, feet, 11);
  assert.ok(before - hanging() === 1 || before - hanging() === 2, `${before - hanging()} fell`);
});

test('never more than 40 lie on the ground', () => {
  const sites = forestSites().filter((s) => FRUITFUL.includes(s.look)).slice(0, 12);
  const structures = [];
  const gone = [];
  const fruit = createFruit(sites, structures, { forget: (s) => gone.push(s) });
  for (const { fruits } of fruit.trees) for (const f of fruits) fruit.shake(f.position, 1);
  assert.equal(fruit.lying.length, 40);
  assert.equal(structures.length, 40);
  assert.ok(gone.length > 40);
});

test('fruit floats', () => {
  const pond = PONDS.find((p) => p.wobble);
  const { site, structures, fruit, run } = setup();
  fruit.shake(fruit.trees[0].fruits[0].position, 0.3);
  const [piece] = structures[0].pieces;
  piece.position.set(pond.x, waterHeight(pond) + 1, pond.z);
  assert.ok(pondAt(pond.x, pond.z) && site);
  run(5);
  assert.ok(Math.abs(piece.position.y - waterHeight(pond)) < 0.35, `${piece.position.y - waterHeight(pond)}`);
});

test('a blast throws fallen fruit', () => {
  const { fruit, structures, run } = setup();
  fruit.shake(fruit.trees[0].fruits[0].position, 0.3);
  run(4);
  const [piece] = structures[0].pieces;
  const from = piece.position.clone();
  explode(structures, from.clone().add(new THREE.Vector3(1, -0.3, 0)), 4, 11, false);
  run(1);
  assert.ok(piece.position.distanceTo(from) > 2);
});

test('fallen fruit is gone after a minute', () => {
  const { fruit, structures, wait, gone } = setup();
  fruit.shake(fruit.trees[0].fruits[0].position, 0.3);
  const count = structures.length;
  wait(58);
  assert.equal(structures.length, count);
  wait(4);
  assert.equal(structures.length, 0);
  assert.equal(gone.length, count);
});

test('three minutes later new fruit grows, slowly', () => {
  const { fruit, wait, hanging } = setup();
  const before = hanging();
  for (const f of fruit.trees[0].fruits) fruit.shake(f.position, 0.3);
  wait(175);
  assert.equal(hanging(), 0);
  wait(6);
  assert.equal(hanging(), before);
  assert.ok(fruit.trees[0].fruits[0].grown < 0.6);
  wait(6);
  assert.equal(fruit.trees[0].fruits[0].grown, 1);
});

test('nothing grows on a broken tree; Heal brings its fruit back at once', () => {
  const { site, sleepers, structures, fruit, wait, hanging } = setup();
  const before = hanging();
  sleepers.wake({ site });
  for (const p of site.structure.pieces) loosen(p, new THREE.Vector3());
  wait(200);
  assert.equal(hanging(), 0);
  fruit.regrow(new THREE.Vector3(site.x + 100, 0, site.z), 9);
  rebuild(site.structure);
  fruit.regrow(site, 9);
  for (let t = 0; t < 4; t += 0.05) updateStructures(structures, 0.05);
  wait(1);
  assert.equal(hanging(), before);
});

test('Heal far away does not hurry the fruit', () => {
  const { site, fruit, wait, hanging } = setup();
  const before = hanging();
  fruit.shake(fruit.trees[0].fruits[0].position, 0.3);
  fruit.regrow(new THREE.Vector3(site.x + 100, 0, site.z), 9);
  wait(1);
  assert.ok(hanging() < before);
  fruit.regrow(new THREE.Vector3(site.x + 8, 0, site.z), 9);
  wait(1);
  assert.equal(hanging(), before);
});

test('fruit burns, and nothing is left of it', () => {
  const { fruit, structures, wait } = setup();
  fruit.shake(fruit.trees[0].fruits[0].position, 0.3);
  for (const { pieces } of structures) ignite(pieces[0]);
  for (let t = 0; t < 4; t += 0.05) updateStructures(structures, 0.05);
  wait(0.1);
  assert.equal(structures.length, 0);
});

test('fruit that is held does not vanish', () => {
  const { fruit, structures, wait } = setup();
  fruit.shake(fruit.trees[0].fruits[0].position, 0.3);
  const [piece] = structures[0].pieces;
  piece.state = 'held';
  wait(70);
  assert.ok(structures.some((s) => s.pieces[0] === piece));
});
