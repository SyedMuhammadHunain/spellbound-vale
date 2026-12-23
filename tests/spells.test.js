import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSpells } from '../src/spells.js';
import { createTower, createTree } from '../src/buildings.js';
import { updateStructures } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';
import { groundHeight, TOWERS } from '../src/ground.js';

const nothing = () => {};
const effects = {
  burst: nothing, puff: nothing, flame: nothing, light: nothing, bolt: nothing, smoke: { add: nothing },
};

// Real spells and real buildings; only the pictures are left out.
function setup() {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, groundHeight(0, 8) + 1.75, 8);
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  const tree = createTree(8, 0);
  const structures = [tower, tree];
  const world = { structures, burnPlants: nothing, regrowPlants: nothing, setStorm: nothing };
  const spells = createSpells({ scene: new THREE.Scene(), camera, world, effects, orb: camera });
  const physics = createPhysics(structures);
  let time = 0;
  return {
    tower,
    tree,
    spells,
    aimAt(structure, height) {
      camera.lookAt(structure.center.clone().setY(structure.center.y + height));
      camera.updateMatrixWorld();
    },
    run(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        spells.update(1 / 60, (time += 1 / 60));
        updateStructures(structures, 1 / 60);
        physics.update(1 / 60);
      }
    },
  };
}
const brokenPieces = (s) => s.pieces.filter((p) => p.state !== 'solid').length;

test('a thrown tree smashes the tower it is thrown at', () => {
  const { tower, tree, spells, aimAt, run } = setup();
  aimAt(tree, 3);
  spells.cast('telekinesis');
  run(1);
  assert.ok(tree.pieces.every((p) => p.state === 'held'));
  aimAt(tower, 4);
  run(1.5);
  spells.release(true);
  run(3);
  assert.ok(brokenPieces(tower) >= 10, `${brokenPieces(tower)} broken`);
});

test('a dropped tree falls down without smashing anything', () => {
  const { tower, tree, spells, aimAt, run } = setup();
  aimAt(tree, 3);
  spells.cast('telekinesis');
  run(1);
  spells.release(false);
  run(3);
  assert.equal(brokenPieces(tower), 0);
  assert.ok(tree.pieces.every((p) => p.state !== 'held'));
});

for (const spell of ['fireball', 'lightning', 'storm']) {
  test(`${spell} breaks the tower and heal repairs it`, () => {
    const { tower, spells, aimAt, run } = setup();
    aimAt(tower, 3);
    spells.cast(spell);
    run(9);
    assert.ok(brokenPieces(tower) >= 10, `${brokenPieces(tower)} broken`);
    spells.cast('heal');
    run(6);
    assert.equal(brokenPieces(tower), 0);
  });
}
