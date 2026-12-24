import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bridgeSites, canalSites } from '../src/canal.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, riverAt, waterAt } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { pathAt, pathDistance, PATHS } from '../src/paths.js';
import { LANES, MARKET, ROAD, TOWN, townSites } from '../src/town.js';

const sites = townSites();
const buildings = sites.filter((s) => s.isBuilding);
const paving = sites.filter((s) => s.kind === 'paving');
const inWater = (s) => s.isOnWater;

// A place dx, dz from the middle of a site, seen from its front
const placeOn = ({ x, z, turn }, dx, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
const floorOf = (s) => [-1, -0.5, 0, 0.5, 1].flatMap((i) => [-1, -0.5, 0, 0.5, 1].map((j) => placeOn(s, (i * s.width) / 2, (j * s.depth) / 2)));
function gapTo({ x, z, turn, width, depth }, [px, pz]) {
  const [dx, dz] = [px - x, pz - z];
  return Math.max(Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) - width / 2, Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) - depth / 2);
}
const wayOf = (places) => {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  return curve.getSpacedPoints(Math.round(curve.getLength()));
};
const oldWays = Object.values(PATHS).flatMap(wayOf);

test('the town has at least 14 buildings of at least 10 kinds, and no two are alike', () => {
  assert.ok(buildings.length >= 14 && buildings.length <= 18, `${buildings.length}`);
  assert.ok(new Set(buildings.map((s) => s.kind)).size >= 10);
  assert.equal(new Set(buildings.map((s) => `${s.kind} ${s.roof}`)).size, buildings.length);
  for (const s of sites) {
    assert.ok(Math.hypot(s.x - TOWN.x, s.z - TOWN.z) < TOWN.r, `${s.kind} outside of the town`);
    assert.ok(s.reach <= 8, `${s.kind}: sleepers are only looked for so far`);
  }
});

test('its houses stand on level ground, not in water and not on the old paths', () => {
  for (const s of buildings) {
    const heights = floorOf(s).map(([x, z]) => groundHeight(x, z));
    if (s.kind !== 'mill') assert.ok(Math.max(...heights) - Math.min(...heights) < 0.5, `${s.kind}: ${Math.max(...heights) - Math.min(...heights)}`);
    for (const [x, z] of floorOf(s)) {
      assert.ok(!waterAt(x, z), `${s.kind} in water`);
      assert.ok(!(riverAt(x, z)?.off - riverAt(x, z)?.half < 0.4), `${s.kind} on the edge of the canal`);
      assert.ok(oldWays.every((p) => Math.hypot(p.x - x, p.z - z) > 2), `${s.kind} on an old path`);
    }
  }
});

test('there is room to walk between the houses, and each door lies at a lane', () => {
  for (const a of buildings) {
    for (const b of buildings) if (a !== b) for (const place of floorOf(a)) assert.ok(gapTo(b, place) > 1.3, `${a.kind} and ${b.kind}: ${gapTo(b, place)}`);
    const door = placeOn(a, ...(a.door ?? [0, a.depth / 2]).map((v, i) => v + (i ? 0.7 : 0)));
    assert.ok(pathDistance(...door) < 1.7, `${a.kind}: ${pathDistance(...door)} m to the next lane`);
  }
});

test('the old paths and the bank of the canal keep their height, and both bridges their place', () => {
  // x, z and height before the town was there
  const ways = [[142.08, -16.37, -4.664], [149.88, -18.3, -3.5], [157.73, -20.05, -2.888], [165.59, -21.74, -2.966], [173.43, -23.49, -3.533], [181.23, -25.43, -4.227], [144, -71.5, -5.049], [136, -66.5, -5.18]];
  for (const [x, z, y] of ways) assert.ok(Math.abs(groundHeight(x, z) - y) < 0.15, `path at ${x}: ${groundHeight(x, z) - y}`);
  const banks = [[189.73, -3.18, -3.126], [187.76, -12.71, -3.282], [186.28, -20.87, -3.435], [184.24, -29.4, -3.506], [181.89, -37.12, -3.66], [178.62, -43.31, -3.733], [172.99, -49.22, -3.835], [166.78, -55.34, -4.119], [160.68, -59.92, -4.882], [153.38, -64.68, -4.98], [146.31, -69.28, -5.02]];
  for (const [x, z, y] of banks) assert.ok(Math.abs(groundHeight(x, z) - y) < 0.05, `bank at ${x}: ${groundHeight(x, z) - y}`);
  const bridges = bridgeSites().map((s) => [s.x, s.z, s.turn, s.half].map((v) => +v.toFixed(3)));
  assert.deepEqual(bridges, [[188.671, -28.259, -2.85, 3.903], [146.736, -73.753, -2.5, 4.169]]);
  assert.equal(canalSites().length, 29);
});

test('the main street is the old path to the fort, for about 45 m', () => {
  const long = ROAD.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - ROAD[i][0], z - ROAD[i][1]), 0);
  assert.ok(long > 40 && long < 52, `${long}`);
  const fort = wayOf(PATHS.fort);
  for (const [x, z] of ROAD) assert.ok(Math.min(...fort.map((p) => Math.hypot(p.x - x, p.z - z))) < 0.7, `${x}, ${z}`);
});

test('stones lie on all lanes, on the land and not in water, inside no house', () => {
  const stones = paving.flatMap((s) => s.create().pieces.map((p) => p.position));
  assert.ok(stones.length > 450 && stones.length < 900, `${stones.length}`);
  for (const { x, y, z } of stones) {
    assert.ok(!waterAt(x, z));
    assert.ok(Math.abs(y - groundHeight(x, z)) < 0.25, `${y - groundHeight(x, z)} above the land at ${x}, ${z}`);
    for (const s of buildings) assert.ok(gapTo(s, [x, z]) > 0.1, `in the ${s.kind}`);
  }
  for (const places of [...Object.values(LANES), ROAD]) for (const [x, z] of places) {
    assert.ok(Math.min(...stones.map((p) => Math.hypot(p.x - x, p.z - z))) < 2.6 || Math.hypot(x - MARKET.x, z - MARKET.z) < 3, `no stones at ${x}, ${z}`);
  }
  for (const s of paving) for (const p of s.create().pieces) assert.ok(Math.hypot(p.position.x - s.x, p.position.z - s.z) < s.reach);
});

test('no grass, tree or stone of the wild in houses and on lanes', () => {
  for (const s of buildings) if (!inWater(s)) assert.equal(grassAt(s.x, s.z), 0, s.kind);
  for (const places of Object.values(LANES)) for (const [x, z] of places) {
    assert.ok(pathAt(x, z) > 0.9, `${x}, ${z}`);
    assert.ok(grassAt(x, z) < 0.1);
  }
  assert.ok(grassAt(MARKET.x + 5, MARKET.z) < 0.05);
  for (const t of forestSites()) {
    if (Math.hypot(t.x - TOWN.x, t.z - TOWN.z) > TOWN.r) continue;
    for (const s of buildings) assert.ok(gapTo(s, [t.x, t.z]) > 0.8, `${t.look} in ${s.kind}`);
    assert.ok(pathDistance(t.x, t.z) > 1.6, `${t.look} on a lane`);
  }
});

test('the same town on every start', () => {
  const again = townSites();
  assert.deepEqual(again.map(({ kind, x, y, z, turn }) => [kind, x, y, z, turn]), sites.map(({ kind, x, y, z, turn }) => [kind, x, y, z, turn]));
});
