import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { magicWorld, states } from './magic-world.js';
import { createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { ignite, isDamaged } from '../src/debris.js';
import { groundHeight, PONDS, TOWERS } from '../src/ground.js';
import { cropAt } from '../src/fields.js';
import { isSeen } from '../src/ice.js';
import { weather } from '../src/paint.js';
import { villageSites } from '../src/villages.js';

const [spot] = TOWERS;
const crystalsOf = (places) => places.flatMap(({ thorns }) => thorns).filter((thorn) => thorn.piece && isSeen(thorn)).length;
const frozen = (thing) => thing.pieces.filter((p) => p.frozen > 0).length;
const tower = () => createTower(spot.x, spot.z, '#d1493f');

function icyTower(options) {
  const thing = tower();
  const world = magicWorld({ at: [spot.x, spot.z + 16], structures: [thing], ...options });
  world.aimAt(spot.x, 4, spot.z);
  world.spells.cast('ice');
  world.run(1.2);
  return { ...world, thing };
}

test('ice freezes a tower within 5 m of the hit, without breaking it, and puts its fire out', () => {
  const thing = tower();
  const world = magicWorld({ at: [spot.x, spot.z + 16], structures: [thing], hasPhysics: false });
  thing.pieces.filter((p) => p.position.y > thing.center.y + 9).forEach(ignite);
  world.aimAt(spot.x, 8, spot.z);
  world.spells.cast('ice');
  world.run(1);
  const share = frozen(thing) / thing.pieces.length;
  assert.ok(share > 0.3 && share < 0.95, `${share}`);
  assert.equal(states(thing, 'solid'), thing.pieces.length);
  assert.ok(thing.pieces.every((p) => !(p.frozen > 0 && p.burning > 0)));
  assert.ok(world.heard.length > 0, 'birds fly up');
});

for (const spell of ['fireball', 'lightning', 'slash']) {
  test(`${spell} lets the frozen part of a tower burst`, () => {
    const { thing, spells, camera, run, calls } = icyTower();
    const ice = thing.pieces.filter((p) => p.frozen > 0);
    if (spell === 'slash') {
      const corner = (x) => new THREE.Vector3(x, 0, 0.5).unproject(camera);
      spells.slash(corner(-0.8), corner(0.8));
      run(2);
    } else spells.cast(spell);
    run(2);
    const gone = ice.filter((p) => p.state === 'gone').length;
    assert.ok(gone > ice.length * 0.9, `${gone} of ${ice.length}`);
    assert.ok(calls.shatter >= gone * 0.9);
    spells.cast('heal');
    run(8);
    assert.equal(states(thing, 'solid'), thing.pieces.length);
    assert.ok(!isDamaged(thing));
  });
}

test('a thrown tree lets a frozen tower burst', () => {
  const tree = createTree(spot.x + 6, spot.z + 14);
  const thing = tower();
  const world = magicWorld({ at: [spot.x, spot.z + 18], structures: [thing, tree] });
  world.aimAt(spot.x, 4, spot.z);
  world.spells.cast('ice');
  world.run(1);
  world.aimAt(spot.x + 6, 3, spot.z + 14);
  world.spells.cast('telekinesis');
  world.run(1);
  world.aimAt(spot.x, 5, spot.z);
  world.run(1);
  world.spells.release(true);
  world.run(3);
  assert.ok(states(thing, 'gone') > 40, `${states(thing, 'gone')}`);
});

test('after 25 seconds the ice is gone and all is as before', () => {
  const { thing, run } = icyTower({ hasPhysics: false });
  assert.ok(weather.icy.value > 0);
  run(26);
  assert.ok(!isDamaged(thing));
  assert.ok(thing.pieces.every((p) => p.color.equals(p.home.color)));
  assert.equal(weather.icy.value, 0);
});

test('a tree freezes as a whole', () => {
  const tree = createTree(0, 0);
  const world = magicWorld({ at: [0, 12], structures: [tree] });
  world.aimAt(0, 1, 0);
  world.spells.cast('ice');
  world.run(1);
  assert.equal(frozen(tree), tree.pieces.length);
});

test('at most six places are frozen; a seventh melts the oldest', () => {
  const trees = Array.from({ length: 7 }, (_, i) => createTree(-60 + i * 14, -30));
  const world = magicWorld({ at: [0, 0], structures: trees, hasPhysics: false });
  trees.forEach((tree, i) => {
    world.camera.position.set(-60 + i * 14, groundHeight(-60 + i * 14, -18) + 1.75, -18);
    world.aimAt(-60 + i * 14, 1.5, -30);
    world.spells.cast('ice');
    world.run(1);
  });
  assert.equal(frozen(trees[0]), 0);
  assert.ok(trees.slice(1).every((tree) => frozen(tree) === tree.pieces.length));
  assert.ok(weather.frost.value.filter(({ w }) => w > 0.5).length === 6);
});

test('ice on water makes rings and spray, and freezes nothing', () => {
  weather.icy.value = 0; // of the tests before
  const pond = PONDS.reduce((a, b) => (b.r > a.r ? b : a));
  const world = magicWorld({ at: [pond.x + 12, pond.z] });
  world.camera.position.y += 5;
  world.aimAt(pond.x, 0, pond.z);
  world.spells.cast('ice');
  world.run(1.5);
  assert.ok(world.calls.splash > 0 && world.calls.addRings > 0);
  assert.equal(weather.icy.value, 0);
});

function findCrop(isRight) {
  for (let x = 200; x < 300; x += 1) for (let z = -60; z < 80; z += 1) {
    const all = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([i, j]) => cropAt(x + i + 0.5, z + j + 0.5));
    if (all.every((crop) => crop && isRight(crop))) return [x + 0.5, z + 0.5];
  }
  return null;
}

test('frozen wheat does not burn; the next blast breaks it off low, and it grows again', () => {
  const [x, z] = findCrop((crop) => crop.isDry);
  const world = magicWorld({ at: [x, z + 14] });
  world.camera.position.y += 6;
  world.aimAt(x, 0, z);
  world.spells.cast('ice');
  world.run(1);
  world.fieldFire.ignite({ x, z }, 2);
  world.run(0.1);
  assert.equal(world.fieldFire.count, 0, 'fire goes out');
  assert.equal(world.meadow.heightAt(x, z), 1);
  world.spells.cast('fireball');
  world.run(2);
  assert.equal(world.fieldFire.count, 0);
  assert.ok(!world.meadow.isBurnt(x, z));
  assert.ok(world.meadow.heightAt(x, z) < 0.3, `${world.meadow.heightAt(x, z)}`);
  world.world.regrowPlants({ x, z }, 9);
  assert.equal(world.meadow.heightAt(x, z), 1);
});

test('the sails of a frozen windmill stand still and go on without a jump', () => {
  const site = villageSites().find((one) => one.motion === 'turning');
  const world = magicWorld({ at: [site.x, site.z + 25], sites: [site], hasPhysics: false });
  world.sleepers.wake({ site });
  world.run(5);
  const { hub } = site;
  const middle = new THREE.Vector3(site.x, site.y + hub[1], site.z);
  const sail = site.structure.pieces.filter((p) => p.moves === true).sort((a, b) => b.position.distanceTo(middle) - a.position.distanceTo(middle))[0];
  world.camera.position.set(site.x + 14, site.y + 9, site.z + 14);
  world.camera.lookAt(site.x, site.y + hub[1], site.z);
  world.camera.updateMatrixWorld();
  world.spells.cast('ice');
  world.run(1);
  const still = sail.position.clone();
  world.run(3);
  assert.ok(sail.frozen > 0);
  assert.ok(sail.position.distanceTo(still) < 1e-6, 'stands');
  let last = sail.position.clone();
  let jump = 0;
  world.run(26, () => {
    jump = Math.max(jump, sail.position.distanceTo(last));
    last = sail.position.clone();
  });
  assert.ok(sail.position.distanceTo(still) > 0.1, 'turns again');
  assert.ok(jump < 0.15, `jumped ${jump} m`);
});

test('heal takes the crystals away for good', () => {
  const thing = tower();
  const world = magicWorld({ at: [spot.x, spot.z + 16], structures: [thing], hasPhysics: false });
  let shown = [];
  world.effects.showIce = (places) => { shown = places; };
  world.aimAt(spot.x, 4, spot.z);
  world.spells.cast('ice');
  world.run(1);
  assert.ok(crystalsOf(shown) > 10);
  world.spells.cast('heal');
  world.run(8);
  assert.ok(thing.pieces.every((p) => p.state === 'solid'));
  assert.equal(crystalsOf(shown), 0);
});
