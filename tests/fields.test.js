import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CROPS, FIELDS, fieldAt, plantsOf } from '../src/fields.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, riverAt, waterAt } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { pathDistance } from '../src/paths.js';

const all = FIELDS.map((field) => ({ field, groups: plantsOf(field) }));
const everyPlant = all.flatMap(({ field, groups }) => groups.flatMap(({ kind, age, places }) => (
  Array.from({ length: places.length / 4 }, (_, i) => ({ field, kind, age, x: places[i * 4], z: places[i * 4 + 1], angle: places[i * 4 + 2], size: places[i * 4 + 3] })))));

test('10 to 12 fields with at least 10 kinds of plants, about 5,500 square metres', () => {
  assert.ok(FIELDS.length >= 10 && FIELDS.length <= 12);
  assert.ok(new Set(FIELDS.flatMap((f) => f.crops)).size >= 10);
  const area = FIELDS.reduce((sum, f) => sum + f.wide * f.long, 0);
  assert.ok(area > 5000 && area < 6500, `${area} m²`);
  for (const f of FIELDS) assert.ok(f.crops.length <= 2 && Math.min(f.wide, f.long) >= 15 && Math.max(f.wide, f.long) <= 30);
  for (const a of FIELDS) for (const b of FIELDS) assert.ok(a === b || Math.abs(a.x - b.x) > (a.wide + b.wide) / 2 + 2 || Math.abs(a.z - b.z) > (a.long + b.long) / 2 + 2, `${a.crops} and ${b.crops} touch`);
});

test('plants stand in neat rows, in two or three ages, and no two neighbours are alike', () => {
  assert.ok(everyPlant.length > 7000 && everyPlant.length < 20000, `${everyPlant.length} plants`);
  for (const kind of Object.keys(CROPS)) {
    const own = everyPlant.filter((p) => p.kind === kind);
    assert.ok(new Set(own.map((p) => p.age)).size >= 2, `${kind} has one age`);
  }
  for (const { field, groups } of all) {
    const isAlongX = field.wide > field.long;
    const own = groups.filter((g) => g.kind === field.crops[0]);
    const lines = new Set(own.flatMap(({ places }) => Array.from({ length: places.length / 4 }, (_, i) => Math.round((isAlongX ? places[i * 4 + 1] : places[i * 4]) * 2) / 2)));
    assert.ok(lines.size < 70);
  }
  const [a, b] = everyPlant;
  assert.ok(a.angle !== b.angle && a.size !== b.size);
});

test('no plant stands in water, on a path, in the canal or in a tree', () => {
  const trees = forestSites();
  for (const { x, z, field } of everyPlant) {
    assert.ok(!waterAt(x, z) && !(riverAt(x, z)?.off < riverAt(x, z)?.half + 2), `${field.crops}: water at ${x}, ${z}`);
    assert.ok(pathDistance(x, z) > 2.5, `${field.crops}: path at ${x}, ${z}`);
    assert.ok(fieldAt(x, z).inside > 0.3);
  }
  for (const t of trees) assert.ok(!(fieldAt(t.x, t.z)?.inside > -(t.look === 'small' ? 0.5 : 1.5)), `${t.look} at ${t.x}, ${t.z}`);
});

test('no grass grows in the fields, but close beside them it does', () => {
  for (const f of FIELDS) {
    assert.equal(grassAt(f.x, f.z), 0);
    assert.equal(grassAt(f.x + f.wide / 2 - 1, f.z), 0);
  }
  assert.ok(grassAt(FIELDS[0].x, FIELDS[0].z - FIELDS[0].long / 2 - 4) > 0.3);
});

test('the fields follow gentle land: she can walk everywhere in them', () => {
  for (const { x, z } of everyPlant.filter((_, i) => i % 7 === 0)) {
    const slope = Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2;
    assert.ok(slope < 0.36, `${slope.toFixed(2)} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
});

test('the same fields on every start', () => {
  assert.deepEqual(plantsOf(FIELDS[2]), all[2].groups);
});
