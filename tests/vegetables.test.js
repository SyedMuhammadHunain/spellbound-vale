import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { patchesOf } from '../src/crops.js';
import { updateStructures } from '../src/debris.js';
import { FIELDS } from '../src/fields.js';
import { groundHeight, waterAt, waterHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';
import { createShapeGeometry } from '../src/shapes.js';
import { createVegetables, VEGETABLES } from '../src/vegetables.js';

const DT = 1 / 60;
function setup(options = {}) {
  const structures = [];
  const patches = patchesOf();
  patches.forEach((patch) => { patch.changes = 0; });
  const burst = [];
  const vegetables = createVegetables(patches, structures, { forget: (s) => physics.forget(s), onBurst: (point, kind) => burst.push(kind), ...options });
  const physics = createPhysics(structures);
  const run = (seconds, storm, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      vegetables.update(DT, storm);
      physics.update(DT);
      updateStructures(structures, DT, () => {});
      each();
    }
  };
  // The middle of a patch with ripe plants of this kind
  const spot = (kind) => {
    const { x, z } = patches.find((p) => p.kind === kind && p.age === 2 && p.places.length > 40).center;
    return new THREE.Vector3(x, groundHeight(x, z), z);
  };
  const sum = () => patches.reduce((all, { places }) => all + places.reduce((s, v, i) => s + (i % 4 === 3 ? v : 0), 0), 0);
  return { structures, vegetables, patches, burst, run, spot, sum };
}

test('a blast throws ripe vegetables up; they come down, roll and lie still on the ground', () => {
  for (const kind of ['pumpkin', 'carrot', 'cabbage']) {
    const { vegetables, structures, run, spot, burst } = setup();
    vegetables.blow(spot(kind), 5, 9);
    const { length } = vegetables.lying;
    assert.ok(length >= 4 && length <= 16, `${length} ${kind}`);
    assert.equal(structures.length, length);
    let highest = 0;
    run(1, null, () => { for (const { center } of vegetables.lying) highest = Math.max(highest, center.y - groundHeight(center.x, center.z)); });
    assert.ok(highest > 0.8, `${kind} only flew ${highest} m high`);
    run(7);
    assert.ok(vegetables.lying.length + burst.length === length);
    for (const { center, pieces } of vegetables.lying) {
      const above = center.y - groundHeight(center.x, center.z);
      assert.ok(above > -0.15 && above < 0.7, `${kind} lies ${above} m over the ground`);
      assert.ok(pieces[0].velocity.length() < 1.5);
    }
  }
});

test('pulled-out ones are gone from the field, and healing brings every one back', () => {
  const { vegetables, spot, sum, patches } = setup();
  const before = sum();
  const place = spot('tomato');
  vegetables.blow(place, 5, 9);
  assert.ok(sum() < before);
  assert.ok(patches.some(({ changes }) => changes > 0), 'the picture is told');
  vegetables.regrow({ x: place.x + 100, z: place.z }, 9);
  assert.ok(sum() < before);
  vegetables.regrow(place, 9);
  assert.ok(Math.abs(sum() - before) < 1e-3);
});

test('young, mown and burnt plants give nothing', () => {
  const { vegetables, spot } = setup({ isThere: () => false });
  vegetables.blow(spot('pumpkin'), 5, 9);
  assert.equal(vegetables.lying.length, 0);
  const young = setup();
  young.patches.forEach((patch) => { if (patch.age < 2) young.vegetables.blow(patch.center, 0.1, 9); });
  for (const patch of young.patches) if (patch.age < 2) assert.equal(patch.changes, 0);
});

test('never too many lie there, however often it bangs', () => {
  const { vegetables, structures, patches } = setup();
  for (const patch of patches.filter(({ age }) => age === 2)) vegetables.blow(patch.center, 6, 9);
  assert.ok(vegetables.lying.length === 48 && structures.length === 48);
});

test('a tomato bursts on a hard hit, a soft landing and a carrot do not', () => {
  const drop = (kind, speed) => {
    const { vegetables, run, spot, burst } = setup();
    vegetables.blow(spot(kind), 3, 0);
    for (const { pieces: [piece] } of vegetables.lying) {
      piece.position.y += 0.5;
      piece.velocity.set(0, -speed, 0);
    }
    const count = vegetables.lying.length;
    assert.ok(count > 0);
    run(2);
    return burst.length / count;
  };
  assert.ok(drop('tomato', 16) > 0.8);
  assert.ok(drop('tomato', 0.5) < 0.2);
  assert.equal(drop('carrot', 16), 0);
});

test('a whirlwind pulls them out one after the other and only while it blows', () => {
  const { vegetables, run, spot } = setup();
  const { x, z } = spot('cabbage');
  run(1, { x, y: z, w: 0 });
  assert.equal(vegetables.lying.length, 0);
  run(1, { x, y: z, w: 1 });
  assert.ok(vegetables.lying.length >= 4 && vegetables.lying.length <= 12, `${vegetables.lying.length}`);
});

test('they float in water and do not burst on it', () => {
  const { vegetables, run, spot, burst } = setup();
  vegetables.blow(spot('pumpkin'), 4, 5);
  const lake = { x: 208, z: 64 };
  const surface = waterHeight(waterAt(lake.x, lake.z));
  vegetables.lying.forEach(({ pieces: [piece] }, i) => { piece.position.set(lake.x + (i % 4) * 1.2, surface + 3, lake.z + Math.floor(i / 4) * 1.2); piece.velocity.set(0, -9, 0); });
  run(6);
  assert.equal(burst.length, 0);
  assert.ok(vegetables.lying.length > 3);
  for (const { center } of vegetables.lying) assert.ok(Math.abs(center.y - surface) < 0.45, `${center.y - surface} m from the surface`);
});

test('every kind has a small shape in its own colours, and all of them grow somewhere', () => {
  for (const kind of Object.keys(VEGETABLES)) {
    const { position, color } = createShapeGeometry(`crop-${kind}`).attributes;
    assert.ok(position.count / 3 < 900 && color.count === position.count);
    assert.ok(Math.max(...position.array) < 0.51 && Math.min(...position.array) > -0.51);
    assert.ok(FIELDS.some(({ crops }) => crops.includes(kind)));
  }
});
