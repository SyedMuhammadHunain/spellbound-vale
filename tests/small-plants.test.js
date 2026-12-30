// The small things on the ground: flowers with leaves, round bushes, clover, mushrooms and pebbles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, LAND_CELL, LAND_SIZE, noise, pondAt, PONDS, regionAt, shoreDistance, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { createLandMap, MAP_SIZE } from '../src/land.js';
import { bushesAt, cloverAt, earsAt, fineAt, FLOWER_NAMES, flowersAt, mushroomsAt, pebblesAt, PICTURED } from '../src/meadow.js';
import { pathAt } from '../src/paths.js';
import { createGrowthTexture, createPresence, FIELDS, findPlant, hasGrass, isLeftOut, keepGrowing, shareAt } from '../src/plants.js';
import { wallDistance } from '../src/walls.js';

const places = [];
for (let x = -WALK_RADIUS; x <= WALK_RADIUS; x += 5) for (let z = -WALK_RADIUS; z <= WALK_RADIUS; z += 5) if (Math.hypot(x, z) < WALK_RADIUS) places.push([x, z]);
const KINDS = { bushesAt, cloverAt, mushroomsAt, pebblesAt, earsAt, fineAt, newFlowersAt: (x, z) => { const { share, kind } = flowersAt(x, z); return kind >= PICTURED ? share : 0; } };

test('bushes, clover, mushrooms, pebbles, new grasses and new flowers never stand in water, in buildings or in the middle of a path', () => {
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
  assert.ok(triangles < 3_900_000, `${triangles}`);
});

test('a field is only drawn where one of its plants is near', () => {
  const shares = new Float32Array(MAP_SIZE * MAP_SIZE);
  const at = (x, z) => Math.round((z + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + Math.round((x + LAND_SIZE / 2) / LAND_CELL);
  shares[at(100, -40)] = 0.5;
  const isNear = createPresence(shares);
  assert.ok(isNear(100, -40, 10) && isNear(80, -40, 25) && isNear(100, -20, 25));
  assert.ok(!isNear(0, 0, 45) && !isNear(100, 60, 45) && !isNear(-400, -400, 45));
});

test('what is kept of the maps tells how much grows at a place as closely as the shader sees it', () => {
  const shares = new Float32Array(MAP_SIZE * MAP_SIZE);
  const at = (x, z) => Math.round((z + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + Math.round((x + LAND_SIZE / 2) / LAND_CELL);
  shares[at(100, -40)] = 0.5;
  shares[at(0, 20)] = 1;
  const growth = createGrowthTexture(shares, new Uint8Array(shares.length).fill(3));
  assert.ok(Math.abs(shareAt(growth, 100, -40) - 0.5) < 1 / 255);
  assert.equal(shareAt(growth, 0, 20), 1);
  assert.equal(shareAt(growth, 40, 40), 0);
  assert.equal(shareAt(growth, 0, LAND_SIZE * 2), 0, 'outside the land nothing grows');
  assert.equal(growth.image.data[at(100, -40) * 2 + 1], 3);
});

test('three grasses: ears in patches of the open land, fine grass on the hills, and only ears reach above the knee', () => {
  const here = (isHere, at) => { const list = places.filter(([x, z]) => isHere(regionAt(x, z))); return list.reduce((sum, [x, z]) => sum + at(x, z), 0) / list.length; };
  const isOpen = (r) => Object.values(r).every((share) => share < 0.2);
  assert.ok(here(isOpen, earsAt) > 0.08 && here(isOpen, earsAt) < 0.5, `${here(isOpen, earsAt)}`);
  assert.ok(here((r) => r.forest > 0.8, earsAt) < 0.01);
  assert.ok(here((r) => r.hills > 0.8, fineAt) > 0.6);
  assert.ok(here(isOpen, fineAt) < 0.1);
  const heightOf = (plant) => FIELDS.find((f) => f.plant === plant).height;
  assert.ok(heightOf(undefined) < 0.5 && heightOf('fine') < 0.3 && heightOf('ears') < 1.1);
});

test('each of the four new flowers has green parts and petals, and fills its height', () => {
  for (const plant of FLOWER_NAMES.slice(PICTURED)) {
    const { uv, position } = FIELDS.find((f) => f.plant === plant).geometry().attributes;
    const parts = new Set(uv.array.filter((_, i) => i % 2 === 0));
    assert.ok(parts.has(0) && parts.has(1), plant);
    const top = Math.max(...position.array.filter((_, i) => i % 3 === 1));
    assert.ok(top > 0.9 && top < 1.15, `${plant}: ${top}`);
  }
});

test('the bush she touches is found where the shader puts it, and only if it grows there', () => {
  const spots = new Float32Array([3, 5, 0, 1]); // x, z, angle, size
  const middle = { x: 100, y: 40 };
  const [x, z] = [83, 45]; // the place of that spot in the field of 20 m around the middle, that is 3 + 80 and 5 + 40
  const find = (place, share) => findPlant(spots, middle, 20, place, 1, () => share);
  assert.deepEqual(find({ x: x + 0.5, z }, 1), { x, z, size: 1 });
  assert.equal(find({ x: x + 1.5, z }, 1), null);
  assert.equal(find({ x, z }, 0.1), null);
});

test('the new bushes have their own shapes: berries on one, one broad, one three times as wide as high', () => {
  const field = (plant) => FIELDS.find((f) => f.plant === plant);
  const sizeOf = (plant) => {
    const { height, geometry } = field(plant);
    const { position, leaf } = geometry().attributes;
    const [xs, ys] = [0, 1].map((n) => Array.from({ length: position.count }, (_, i) => position.array[i * 3 + n] + (leaf?.array[i * 2 + n] ?? 0)));
    return { wide: (Math.max(...xs) - Math.min(...xs)) * height, high: Math.max(...ys) * height };
  };
  const low = sizeOf('low');
  assert.ok(low.wide > 2.5 * low.high && low.high < 0.75, JSON.stringify(low));
  for (const plant of ['berries', 'broad']) assert.ok(sizeOf(plant).high > 0.8 && sizeOf(plant).high < 1.7, plant);
  const { uv } = field('berries').geometry().attributes;
  assert.ok(uv.array.filter((_, i) => i % 2 === 0 && uv.array[i] === -2).length === 18 * 18);
});

test('only plants that grow where they stand are sent to the graphics chip', () => {
  const spots = new Float32Array([3, 5, 0, 1, 13, 5, 0, 1, 23, 5, 0, 1]); // their luck is 0.3
  const kept = new Float32Array(12);
  const middle = { x: 100, y: 40 };
  const seen = [];
  const count = keepGrowing(spots, kept, middle, 20, (x, z) => { seen.push([x, z]); return x > 90 && x < 100 ? 0.5 : 0.1; });
  assert.deepEqual(seen, [[83, 45], [93, 45], [103, 45]]);
  assert.equal(count, 1);
  assert.deepEqual([...kept.slice(0, 4)], [13, 5, 0, 1]);
});

test('no blade is drawn outside the round field or where no grass is, and fewer far from the eyes', () => {
  const middle = { x: 100, y: 0 };
  const eyes = { x: 100, z: -25 };
  const thin = { from: 20, to: 40, share: 0.4 };
  const reach = 46;
  const spots = new Float32Array(20000 * 4);
  for (let i = 0; i < spots.length; i += 4) spots.set([Math.random() * reach * 2, Math.random() * reach * 2, 0, 0.65 + Math.random() * 0.5], i);
  const kept = new Float32Array(spots.length);
  const count = keepGrowing(spots, kept, middle, reach, () => 1, (x, z, size) => isLeftOut(x, z, size, middle, reach, eyes, thin));
  const places = Array.from({ length: count }, (_, i) => [kept[i * 4], kept[i * 4 + 1]]);
  // findPlant tells where a spot stands in the world
  const all = Array.from({ length: 20000 }, (_, i) => findPlant(spots.subarray(i * 4, i * 4 + 4), middle, reach, { x: 100, z: 0 }, 100, () => 2));
  const near = all.filter(({ x, z }) => Math.hypot(x - eyes.x, z - eyes.z) < 20 && Math.hypot(x - 100, z) < reach);
  const isNearKept = keepGrowing(spots, new Float32Array(spots.length), middle, reach, () => 1, (x, z, size) => Math.hypot(x - eyes.x, z - eyes.z) >= 20 || isLeftOut(x, z, size, middle, reach, eyes, thin));
  assert.ok(isNearKept >= near.length, 'none near her is missing');
  assert.ok(places.length < 20000 * 0.7 && places.length > 20000 * 0.4, `${places.length}`);
  const bare = new Float32Array(MAP_SIZE * MAP_SIZE);
  assert.ok(!hasGrass(bare, 100, 0));
  bare[Math.floor((0 + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + Math.floor((100 + LAND_SIZE / 2) / LAND_CELL) + 1] = 0.2;
  assert.ok(hasGrass(bare, 100, 0));
});
