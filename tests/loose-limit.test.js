import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, isDamaged, loosen, rebuild, updateStructures } from '../src/debris.js';
import { createLooseLimit, MOST_LOOSE } from '../src/loose-limit.js';

const one = new THREE.Vector3(1, 1, 1);
function thing(kind, count, extra = {}) {
  const pieces = Array.from({ length: count }, (_, i) => createPiece({ shape: 'box', position: new THREE.Vector3(i, 1, 0), scale: one, color: '#888888' }));
  return { kind, center: new THREE.Vector3(), pieces, ...extra };
}
const drop = (pieces, state = 'resting') => pieces.forEach((p) => {
  loosen(p, new THREE.Vector3());
  p.state = state;
});
const loose = (structures) => structures.flatMap((s) => s.pieces).filter((p) => p.state === 'loose' || p.state === 'resting').length;

function setup(structures) {
  const dust = [];
  const limit = createLooseLimit(structures, { onCrumble: (point) => dust.push(point) });
  const run = (seconds) => { for (let t = 0; t < seconds - 1e-6; t += 0.05) limit.update(0.05); };
  return { limit, dust, run };
}

test('at most 120 pieces stay loose, and the oldest crumble into dust', () => {
  const [old, young] = [thing('house', 100), thing('tree', 100)];
  const { run, dust } = setup([old, young]);
  drop(old.pieces);
  run(2);
  assert.equal(loose([old]), 100, 'nothing happens under the limit');
  drop(young.pieces);
  run(2);
  assert.equal(loose([old, young]), MOST_LOOSE);
  assert.equal(loose([young]), 100, 'the old rubble went first');
  assert.ok(dust.length > 0 && dust.length <= 16, `${dust.length} puffs`);
});

test('heal brings the crumbled pieces back', () => {
  const house = thing('house', 200);
  const { run } = setup([house]);
  drop(house.pieces);
  run(2);
  assert.ok(isDamaged(house));
  rebuild(house);
  for (let i = 0; i < 100; i++) updateStructures([house], 0.05);
  assert.ok(house.pieces.every((p) => p.state === 'solid' && p.scale.equals(one)));
});

test('what still flies is left a moment, but not for ever', () => {
  const house = thing('house', 200);
  const { run } = setup([house]);
  drop(house.pieces, 'loose');
  for (const p of house.pieces) p.velocity.set(0, -4, 0);
  run(1.2);
  assert.equal(loose([house]), 200);
  run(2);
  assert.equal(loose([house]), MOST_LOOSE);
});

test('when far too much comes down at once, it is thinned at once, here and there', () => {
  const house = thing('house', 600);
  const { run } = setup([house]);
  drop(house.pieces, 'loose');
  for (const p of house.pieces) p.velocity.set(0, -12, 0);
  run(0.1);
  assert.equal(loose([house]), 2 * MOST_LOOSE);
  for (let from = 0; from < 600; from += 100) assert.ok(loose([{ pieces: house.pieces.slice(from, from + 100) }]) > 20, `part ${from}`);
});

test('creatures, fruit, standing pieces, what she holds and what is thrown stay', () => {
  const creature = thing('creature', 150, { foe: {} });
  const fruit = thing('fruit', 150);
  const tree = thing('tree', 150);
  const thrown = thing('house', 150);
  const { run } = setup([creature, fruit, tree, thrown]);
  drop(creature.pieces);
  drop(fruit.pieces);
  tree.pieces.forEach((p) => { p.state = 'held'; });
  drop(thrown.pieces, 'loose');
  for (const p of thrown.pieces) p.velocity.set(20, 0, 0); // fewer than would cram it
  run(5);
  assert.equal(loose([creature, fruit, thrown]), 450);
  assert.ok(tree.pieces.every((p) => p.state === 'held'));
});

test('pieces burnt to nothing are not counted', () => {
  const tree = thing('tree', 200);
  const { run } = setup([tree]);
  drop(tree.pieces);
  for (const p of tree.pieces.slice(0, 100)) p.scale.setScalar(0.001);
  run(2);
  assert.equal(tree.pieces.filter((p) => p.state === 'gone').length, 0);
});

test('a region may raise the limit for itself, to 160 at most', () => {
  const house = thing('house', 300);
  const { limit, run } = setup([house]);
  limit.most = 500;
  drop(house.pieces);
  run(2);
  assert.equal(loose([house]), 160);
});
