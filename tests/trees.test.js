// Trees: a smooth trunk with roots and branches, a crown that is light on top, and petals that drift down.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { collapse, explode, ignite, loosen, rebuild, updateStructures } from '../src/debris.js';
import { createPetals } from '../src/falling-leaves.js';
import { createShapeGeometry } from '../src/shapes.js';
import { KINDS } from '../src/tree-kinds.js';
import { createPlant, createTree, looks } from '../src/trees.js';

const TREES = Object.keys(KINDS);
const plant = (look, more = {}) => createPlant({ look, x: 0, y: 0, z: 0, size: 1, angle: 0, ...more });
const trunkOf = (pieces) => pieces.filter((p) => p.shape === 'trunk' || (p.shape === 'log' && p.layer === 1));
const end = (piece, side) => new THREE.Vector3(0, side / 2, 0).multiply(piece.scale).applyQuaternion(piece.rotation).add(piece.position);

test('a trunk is one smooth pole: each part goes on where the last one ended, as wide as it was there', () => {
  for (const look of TREES) {
    const parts = trunkOf(plant(look).pieces);
    assert.ok(parts.length >= (look === 'small' ? 2 : 4), look);
    for (let i = 1; i < parts.length; i++) {
      const [below, above] = [parts[i - 1], parts[i]];
      assert.ok(end(below, 1).distanceTo(end(above, -1)) < 0.06, `${look} ${i}: gap ${end(below, 1).distanceTo(end(above, -1))}`);
      const top = below.scale.x * (below.shape === 'log' ? 0.84 : 0.94);
      assert.ok(Math.abs(top - above.scale.x) < 0.02, `${look} ${i}: ${top} and ${above.scale.x}`);
    }
  }
});

test('roots reach into the ground, and 2 or 3 branches into the crown', () => {
  for (const look of TREES) {
    const { pieces } = plant(look);
    const roots = pieces.filter((p) => p.layer === 0);
    assert.ok(roots.length >= 3 && roots.every((p) => Math.min(end(p, 1).y, end(p, -1).y) < 0.05), look);
    if (['pine', 'palm', 'small'].includes(look)) continue;
    const branches = pieces.filter((p) => p.shape === 'log' && p.layer > 1);
    const leaves = pieces.filter((p) => p.leaf);
    assert.ok(branches.length >= 2 && branches.length <= 3, look);
    for (const b of branches) {
      const tip = end(b, 1);
      assert.ok(Math.min(...leaves.map((l) => l.position.distanceTo(tip) - l.scale.x * 0.72)) < 0, `${look}: the tip is hidden in leaves`);
    }
  }
});

test('a crown is lighter and warmer on top, darker and cooler below', () => {
  for (const look of TREES) {
    const leaves = plant(look).pieces.filter((p) => p.leaf).sort((a, b) => a.position.y - b.position.y);
    const mean = (list) => list.reduce((sum, p) => sum.add(p.home.color), new THREE.Color(0, 0, 0)).multiplyScalar(1 / list.length);
    const n = Math.floor(leaves.length / 3);
    const [low, high] = [mean(leaves.slice(0, n)), mean(leaves.slice(-n))];
    assert.ok(high.g > low.g * 1.3, `${look} lighter`);
    assert.ok(high.r / high.b > (low.r / low.b) * 1.15, `${look} warmer`);
  }
});

test('without its trunk the crown comes down, branches and roots do not hold it', () => {
  for (const [look, layer] of TREES.flatMap((name) => [[name, 1], [name, 2]])) {
    const tree = createTree(9, 2, look);
    tree.pieces.filter((p) => p.layer === layer).forEach((p) => loosen(p, new THREE.Vector3()));
    collapse(tree, new THREE.Vector3());
    assert.ok(tree.pieces.filter((p) => p.leaf || (p.shape === 'log' && p.layer > layer)).every((p) => p.state === 'loose'), `${look} ${layer}`);
  }
});

test('every kind of tree burns, and Heal puts it back as it was', () => {
  for (const look of TREES) {
    const tree = createTree(9, 2, look);
    tree.pieces.filter((p) => p.leaf).forEach((p) => ignite(p));
    for (let t = 0; t < 25; t += 0.05) updateStructures([tree], 0.05);
    assert.ok(tree.pieces.some((p) => p.charred || p.state !== 'solid'), `${look} burns`);
    rebuild(tree);
    for (let t = 0; t < 8; t += 0.05) updateStructures([tree], 0.05);
    assert.ok(tree.pieces.every((p) => p.state === 'solid' && !p.charred && p.position.distanceTo(p.home.position) < 0.01), `${look} is healed`);
  }
});

test('petals fall from blossom trees nearby, not from others, and not from broken ones', () => {
  const site = (look, x) => ({ look, x, y: 0, z: 0, size: 1, angle: 0, height: looks[look].height, reach: looks[look].reach });
  const fallen = (sites) => {
    const seen = [];
    const petals = createPetals(sites, { add: (place) => seen.push(place.clone()) });
    for (let i = 0; i < 300; i++) petals.update(1 / 60, new THREE.Vector3());
    return seen;
  };
  const seen = fallen([site('blossom', 8)]);
  assert.ok(seen.length >= 5 && seen.length <= 40, `${seen.length} in 5 seconds`);
  for (const p of seen) assert.ok(Math.hypot(p.x - 8, p.z) < 3.4 && p.y > 2 && p.y < 6);
  assert.equal(fallen([site('oak', 8), site('blossom', 200)]).length, 0);
  const broken = site('blossom', 8);
  Object.assign(broken, { isAwake: true, structure: createPlant(broken) });
  explode([broken.structure], new THREE.Vector3(8, 2, 0), 5, 10, false);
  assert.equal(fallen([broken]).length, 0);
});

test('the hidden ends of the logs of a whole tree are not drawn', () => {
  for (const shape of ['log', 'trunk']) {
    assert.ok(createShapeGeometry(shape, true).attributes.position.count <= createShapeGeometry(shape).attributes.position.count / 2);
  }
});
