import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, ignite, isDamaged, updateStructures } from '../src/debris.js';
import { fieldSites } from '../src/field-things.js';
import { belongs, gardenSites } from '../src/house-gardens.js';
import { createHouseLife } from '../src/house-life.js';
import { createSpells } from '../src/spells.js';
import { villageSites } from '../src/villages.js';

const sites = [...villageSites(), ...fieldSites()];

// A house and its garden; only what is woken is awake
function setup(rain = 0) {
  const garden = gardenSites().find((g) => g.home.kind === 'farmhouse');
  const house = sites.find((site) => site.x === garden.home.x && site.z === garden.home.z);
  const structures = [];
  const wake = (site) => {
    if (site.isAwake) return;
    site.structure = site.create();
    site.isAwake = true;
    structures.push(site.structure);
  };
  for (const site of [garden, house]) site.isAwake = false;
  const life = createHouseLife([house, garden], [], { look: { sun: { y: 0.5 }, rain, snow: 0 }, wake });
  const far = new THREE.Vector3(house.x + 40, house.y, house.z);
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.05) { updateStructures(structures, 0.05, rain); life.update(0.05, far); } };
  return { garden, house, structures, wake, run };
}
const hasBurnt = (site) => Boolean(site.structure?.pieces.some((p) => p.burning > 0 || p.charred));
const light = (site, near) => {
  const pieces = site.structure.pieces.filter((p) => p.burns).sort((a, b) => a.position.distanceTo(near) - b.position.distanceTo(near));
  pieces.slice(0, 12).forEach(ignite);
};

test('fire jumps from a house to its garden and from a garden to its house, also when the other sleeps', () => {
  for (const [from, to] of [['house', 'garden'], ['garden', 'house']]) {
    let jumps = 0; // it is a matter of luck, so it may take some tries
    for (let i = 0; i < 24 && jumps < 2; i++) {
      const town = setup();
      town.wake(town[from]);
      light(town[from], new THREE.Vector3(town[to].x, town[to].y, town[to].z));
      town.run(25);
      if (hasBurnt(town[to])) jumps++;
    }
    assert.ok(jumps === 2, `${from} to ${to}: ${jumps}`);
  }
});

test('where nothing burns, nothing catches fire, and nothing wakes up', () => {
  const town = setup();
  town.wake(town.house);
  town.run(10);
  assert.ok(!hasBurnt(town.house) && !town.garden.isAwake);
});

test('the heal spell on a house heals its garden too, and no other garden', () => {
  const { garden, house, structures, wake, run } = setup();
  const other = gardenSites().find((g) => g.home.x !== house.x);
  for (const site of [house, garden, other]) { site.isAwake = false; wake(site); explode([site.structure], site.structure.center.clone(), 4, 6, false); }
  assert.ok(belongs(house.structure, garden.structure) && isDamaged(garden.structure));
  const nothing = () => {};
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(house.x + 8, house.y + 2, house.z + 8);
  camera.lookAt(house.structure.center);
  camera.updateMatrixWorld();
  const world = { structures, regrowPlants: nothing, sleepers: { asleepNear: () => [], wake: nothing, wakeNear: nothing, wakeWhere: nothing } };
  const effects = new Proxy({}, { get: () => () => [] });
  createSpells({ camera, aimStart: (point) => point.copy(camera.position), world, effects, hand: { palm: camera, fingertip: camera } }).cast('heal');
  run(8);
  assert.ok(!isDamaged(house.structure) && !isDamaged(garden.structure));
  assert.ok(isDamaged(other.structure));
});
