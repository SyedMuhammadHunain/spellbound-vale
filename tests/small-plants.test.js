// The small things on the ground: flowers with leaves, round bushes, clover, mushrooms and pebbles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, LAND_CELL, LAND_SIZE, noise, pondAt, PONDS, regionAt, shoreDistance, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { createLandMap, MAP_SIZE } from '../src/land.js';
import { cloverAt, mushroomsAt, pebblesAt } from '../src/meadow.js';
import { pathAt } from '../src/paths.js';
import { createPresence, FIELDS } from '../src/plants.js';
import { wallDistance } from '../src/villages.js';

const places = [];
for (let x = -WALK_RADIUS; x <= WALK_RADIUS; x += 5) for (let z = -WALK_RADIUS; z <= WALK_RADIUS; z += 5) if (Math.hypot(x, z) < WALK_RADIUS) places.push([x, z]);
const KINDS = { cloverAt, mushroomsAt, pebblesAt };

test('clover, mushrooms and pebbles never stand in water, in buildings or in the middle of a path', () => {
  for (const [name, at] of Object.entries(KINDS)) {
    let found = 0;
    for (const [x, z] of places) {
      if (at(x, z) < 0.05) continue;
      found++;
      assert.ok(!pondAt(x, z), `${name} in water at ${x}, ${z}`);
      assert.ok(pathAt(x, z) < 0.95, `${name} on a path at ${x}, ${z}`);
      assert.ok(wallDistance(x, z) > 0, `${name} in a village house at ${x}, ${z}`);
      assert.ok(TOWERS.every((t) => Math.hypot(t.x - x, t.z - z) > 2.4), name);
      assert.ok(HOUSES.every((h) => Math.abs(h.x - x) > 3.4 || Math.abs(h.z - z) > 2.5), name);
    }
    assert.ok(found > 50, `${name}: ${found} places`);
  }
});

test('mushrooms grow in the forest, clover in the open, pebbles along paths', () => {
  const mean = (at, isHere) => {
    const here = places.filter(isHere);
    return here.reduce((sum, [x, z]) => sum + at(x, z), 0) / here.length;
  };
  const inForest = ([x, z]) => regionAt(x, z).forest > 0.8;
  const inOpen = ([x, z]) => Object.values(regionAt(x, z)).every((share) => share < 0.2);
  assert.ok(mean(mushroomsAt, inForest) > 10 * mean(mushroomsAt, inOpen) && mean(mushroomsAt, inForest) > 0.05);
  assert.ok(mean(cloverAt, inOpen) > 10 * mean(cloverAt, inForest) && mean(cloverAt, inOpen) > 0.05);
  const byPath = ([x, z]) => pathAt(x, z) > 0.4 && pathAt(x, z) < 0.9;
  assert.ok(mean(pebblesAt, byPath) > 10 * mean(pebblesAt, ([x, z]) => pathAt(x, z) === 0));
});

test('grass is lower where clover grows, so that it can be seen', () => {
  const { grass, clover } = createLandMap();
  let checked = 0;
  for (let n = 0; n < grass.length; n++) if (clover[n] > 0.9) { checked++; assert.ok(grass[n] < 0.6, `${grass[n]}`); }
  assert.ok(checked > 100, `${checked}`);
});

test('a flower has several blossoms, stems and leaves, and all fields together stay cheap', () => {
  const flower = FIELDS.find((f) => f.plant === 'flowers').geometry();
  const { uv, position } = flower.attributes;
  const isLeaf = (i) => uv.getX(i) < -2.5;
  const isStem = (i) => uv.getX(i) < -1.5 && !isLeaf(i);
  const all = Array.from({ length: uv.count }, (_, i) => i);
  const centers = all.filter((i) => uv.getX(i) === 0 && uv.getY(i) === 0);
  assert.ok(centers.length >= 3, `${centers.length} blossoms`);
  assert.ok(all.some(isStem) && all.filter(isLeaf).length >= 12);
  assert.ok(all.filter(isLeaf).every((i) => position.getY(i) < 0.75), 'leaves are below the blossoms');
  const triangles = FIELDS.reduce((sum, f) => sum + (f.geometry().index.count / 3) * f.count, 0);
  assert.ok(triangles < 1_600_000, `${triangles}`);
});

test('a field is only drawn where one of its plants is near', () => {
  const shares = new Float32Array(MAP_SIZE * MAP_SIZE);
  const at = (x, z) => Math.round((z + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + Math.round((x + LAND_SIZE / 2) / LAND_CELL);
  shares[at(100, -40)] = 0.5;
  const isNear = createPresence(shares);
  assert.ok(isNear(100, -40, 10) && isNear(80, -40, 25) && isNear(100, -20, 25));
  assert.ok(!isNear(0, 0, 45) && !isNear(100, 60, 45) && !isNear(-400, -400, 45));
});
