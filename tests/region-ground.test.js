import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS } from '../src/region-list.js';
import testRegion from './region-test.js';

// The land without the region, from a second copy of the files
const plain = await import('../src/ground.js?plain');
REGIONS.push(testRegion);
const ground = await import('../src/ground.js');
const { forestSites } = await import('../src/forest.js');
const { groundColor } = await import('../src/land.js');
const { looks } = await import('../src/trees.js');

const around = (x, z, r, each) => { for (let a = -r; a <= r; a += 2) for (let b = -r; b <= r; b += 2) if (Math.hypot(a, b) <= r) each(x + a, z + b); };

test('outside the region the land is as before', () => {
  for (let x = -500; x <= 500; x += 23) {
    for (let z = -500; z <= 500; z += 23) {
      if (Math.hypot(x - 120, z - 150) < 75) continue;
      assert.equal(ground.groundHeight(x, z), plain.groundHeight(x, z), `${x} ${z}`);
    }
  }
});

test('its level places are flat', () => {
  const height = ground.groundHeight(120, 150);
  around(120, 150, 22, (x, z) => assert.ok(Math.abs(ground.groundHeight(x, z) - height) < 1e-9));
});

test('dunes rise, and are never too steep to walk', () => {
  let most = 0;
  let steepest = 0;
  around(120, 150, 48, (x, z) => {
    most = Math.max(most, Math.abs(ground.duneAt(x, z)));
    steepest = Math.max(steepest, Math.abs(ground.duneAt(x + 1, z) - ground.duneAt(x, z)));
  });
  assert.ok(most > 2 && most <= 2.5, `${most}`);
  assert.ok(steepest < 0.45, `${steepest}`);
  assert.equal(ground.duneAt(0, 0), 0);
});

test('the pond is water, and the pool of the waterfall is still the last', () => {
  assert.ok(ground.waterAt(160, 150));
  assert.equal(ground.PONDS.at(-1).level !== undefined, true);
  assert.equal(ground.PONDS.length, plain.PONDS.length + 1);
});

test('no tree or stone in the level and clear places, fewer where less grows', () => {
  const sites = forestSites();
  const inside = (x, z, r) => sites.filter((s) => Math.hypot(s.x - x, s.z - z) < r);
  assert.equal(inside(120, 150, 22).length, 0);
  assert.equal(inside(120, 190, 10).length, 0);
  const trees = inside(120, 150, 55).filter((s) => !looks[s.look].isStone);
  assert.ok(trees.length < 3, `${trees.map((s) => s.look)}`);
});

test('dry, grows and floors', () => {
  assert.equal(ground.dryAt(120, 150), 1);
  assert.equal(ground.dryAt(0, 0), 0);
  assert.equal(ground.growAt(120, 150, 'grass'), 0);
  assert.equal(ground.growAt(160, 150, 'grass'), 1);
  assert.equal(ground.growAt(0, 0, 'trees'), 1);
  const land = ground.groundHeight(120, 150);
  assert.equal(ground.floorAt(120, 150), land); // no floor before the region is here
  const floor = testRegion.floor[0];
  ground.FLOORS.add(floor);
  assert.equal(ground.floorAt(120, 150), 60);
  assert.equal(ground.floorAt(120, 150, 59.8), 60);
  assert.equal(ground.floorAt(120, 150, 30), land); // under it
  assert.equal(ground.floorAt(140, 150), ground.groundHeight(140, 150)); // beside it
  ground.FLOORS.delete(floor);
});

test('the colour of the region is on the land', () => {
  const color = groundColor(105, 135, ground.groundHeight(105, 135));
  assert.ok(color.r > color.b * 1.3 && color.r > color.g, color.getHexString());
});
