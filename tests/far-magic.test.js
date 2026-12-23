// Every spell on a tree and a stone that slept until then, 400 m from the start.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSpells } from '../src/spells.js';
import { updateStructures } from '../src/debris.js';
import { forestSites } from '../src/forest.js';
import { createSleepers } from '../src/sleepers.js';
import { createPhysics } from '../src/physics.js';
import { groundHeight } from '../src/ground.js';
import { createTree, looks } from '../src/trees.js';

const nothing = () => {};
const effects = { burst: nothing, puff: nothing, flame: nothing, blaze: nothing, light: nothing, lightning: nothing, sparks: nothing, grip: nothing, heal: nothing, leaves: nothing, mark: () => [], healMarks: nothing, fireLight: nothing, explosion: nothing, fireball: () => ({ fly: nothing, end: nothing }), whirl: nothing, fireLight: nothing };
const all = forestSites();
const isAlone = (site) => all.every((s) => s === site || Math.hypot(s.x - site.x, s.z - site.z) > 11);
const isFar = (site) => Math.hypot(site.x, site.z) > 400 && Math.hypot(site.x, site.z) < 480;
// No hill between the place 10 m to the east and this one
const isSeen = (site) => {
  const eyes = groundHeight(site.x + 10, site.z) + 1.75;
  const aim = site.y + (looks[site.look].isStone ? 0.3 * site.size : 1.6);
  return Array.from({ length: 19 }, (_, i) => (i + 1) / 20)
    .every((t) => groundHeight(site.x + 10 - 10 * t, site.z) < eyes + (aim - eyes) * t - (t < 0.95 ? 0.1 : 0));
};
const farTree = all.find((s) => isFar(s) && !looks[s.look].isStone && isAlone(s) && isSeen(s));
const farStone = all.find((s) => isFar(s) && looks[s.look].isStone && s.size > 1 && s.size < 1.9 && isAlone(s) && isSeen(s));
const farBoulder = all.find((s) => isFar(s) && looks[s.look].isStone && s.size > 2.2 && isAlone(s) && isSeen(s));

function setup(site) {
  const structures = [];
  let physics;
  const forest = createSleepers(structures, forestSites(), { onSleep: (s) => physics.forget(s) });
  physics = createPhysics(structures, { wakeNear: forest.wakeNear });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(site.x + 10, 0, site.z);
  camera.position.y = groundHeight(camera.position.x, camera.position.z) + 1.75;
  const middle = new THREE.Vector3(site.x, site.y + (looks[site.look].isStone ? site.size * 0.3 : 1.6), site.z);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  const world = { structures, sleepers: forest, burnPlants: nothing, regrowPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, cutPlants: nothing };
  const spells = createSpells({ camera, aimStart: (p) => p.copy(camera.position), world, effects, hand: { palm: camera, fingertip: camera } });
  let time = 0;
  const far = new THREE.Vector3(0, groundHeight(0, 8), 8); // she is not here, only her magic is
  const find = () => structures.find((s) => s.site?.x === site.x && s.site.z === site.z);
  const across = (up) => [-4, 4].map((z) => middle.clone().add(new THREE.Vector3(0, up, z)));
  return {
    camera, spells, find, across,
    run(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        spells.update(1 / 60, (time += 1 / 60));
        updateStructures(structures, 1 / 60);
        physics.update(1 / 60);
        forest.update(1 / 60, far);
      }
    },
  };
}
const moved = (s) => s.pieces.filter((p) => p.position.distanceTo(p.home.position) > 0.3).length;

for (const [name, site] of [['tree', farTree], ['stone', farStone]]) {
  test(`a far ${name}: the fireball breaks it`, () => {
    const { spells, find, run } = setup(site);
    spells.cast('fireball');
    run(3);
    assert.ok(moved(find()) >= 3, `${moved(find())} pieces`);
    const isBurnt = find().pieces.some((p) => p.charred || p.burning > 0);
    assert.ok(isBurnt, 'black or burning');
    if (name === 'stone') assert.ok(find().pieces.every((p) => p.burning === 0), 'stone never burns');
  });

  test(`a far ${name}: lightning strikes it`, () => {
    const { spells, find, run } = setup(site);
    spells.cast('lightning');
    run(2);
    assert.ok(moved(find()) >= 2, `${moved(find())} pieces`);
  });

  test(`a far ${name}: it can be lifted whole and thrown`, () => {
    const { spells, find, run } = setup(site);
    spells.cast('telekinesis');
    run(1);
    assert.ok(find().pieces.every((p) => p.state === 'held'));
    spells.release(true);
    run(3);
    assert.equal(moved(find()), find().pieces.length);
  });

  test(`a far ${name}: the storm tears it out`, () => {
    const { spells, find, run } = setup(site);
    spells.cast('storm');
    run(5);
    assert.ok(moved(find()) >= 2, `${moved(find())} pieces`);
  });

  test(`a far ${name}: the slash cuts it, heal puts it back, and it sleeps again`, () => {
    const { spells, find, run, across } = setup(site);
    spells.slash(...across(0));
    run(4);
    const cut = moved(find());
    assert.ok(cut >= 1 && cut <= find().pieces.length, `${cut} pieces`);
    spells.cast('heal');
    run(4);
    assert.ok(!find() || moved(find()) === 0, 'healed');
    run(5);
    assert.equal(find(), undefined);
  });
}

test('the slash cuts a big stone in two: the lower part stays', () => {
  const { spells, find, run, across } = setup(farBoulder);
  spells.slash(...across(0));
  run(5);
  const stays = find().pieces.filter((p) => p.state === 'solid').length;
  assert.ok(stays >= 2 && stays < 11, `${stays} of 12 stay`);
});


test('a tree that heal has grown is no sleeper, and aiming at it is no mistake', () => {
  const structures = [];
  const forest = createSleepers(structures, [], { onSleep: nothing });
  const grown = createTree(4, 0);
  structures.push(grown);
  assert.doesNotThrow(() => forest.wake(grown));
  assert.deepEqual([forest.awake, structures.length], [0, 1]);
});
