import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { forestSites } from '../src/forest.js';
import { groundHeight, HOUSES, pondAt, riverAt, TOWERS, TREES, VILLAGES } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { BIG, TOP } from '../src/mountains.js';
import { pathAt, pathDistance, PATHS } from '../src/paths.js';
import { villageSites } from '../src/villages.js';

const walks = Object.entries(PATHS).map(([name, places]) => {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  return { name, places, points: curve.getSpacedPoints(Math.round(curve.getLength())) };
});

test('a path leads from the garden to every village, and up the mountain', () => {
  const ends = { ...VILLAGES, mountain: BIG };
  assert.deepEqual(Object.keys(PATHS).sort(), Object.keys(ends).sort());
  for (const { name, places } of walks) {
    const [end, start] = [places.at(-1), places[0]];
    assert.ok(Math.hypot(end[0] - ends[name].x, end[1] - ends[name].z) < (name === 'mountain' ? TOP + 1 : 10), name); // the path ends at the edge of the wide top
    const isInGarden = Math.hypot(...start) < 10;
    const others = walks.filter((w) => w.name !== name).flatMap((w) => w.places);
    assert.ok(isInGarden || others.some((p) => p[0] === start[0] && p[1] === start[1]), `${name} begins on nothing`);
  }
});

test('nothing grows on a path, and no tree or stone stands on it', () => {
  for (const { name, points } of walks) {
    for (const { x, z } of points) {
      assert.ok(pathAt(x, z) > 0.95, `${name} at ${x}, ${z}`);
      assert.ok(grassAt(x, z) < 0.06, `grass on the path to the ${name}`);
    }
  }
  for (const { x, z, reach, isStone } of forestSites().slice(TREES.length)) {
    assert.ok(pathDistance(x, z) > (isStone ? reach : 2), `at ${x}, ${z}`);
  }
});

test('a path is dry, not too steep, and goes around everything', () => {
  const walls = [...TOWERS, ...HOUSES, ...TREES.map((t) => ({ ...t, r: 1.5 }))];
  const buildings = villageSites().filter((s) => s.isBuilding && s.kind !== 'gate');
  const things = villageSites().filter((s) => !s.isBuilding && s.kind !== 'jetty' && !s.floats);
  for (const { name, points } of walks) {
    points.forEach(({ x, z }, i) => {
      assert.ok(!pondAt(x, z), `the path to the ${name} is in the water at ${x}, ${z}`);
      for (const w of walls) assert.ok(Math.hypot(w.x - x, w.z - z) > w.r + 0.5, `${name}: ${w.x}, ${w.z}`);
      for (const b of buildings) assert.ok(Math.hypot(b.x - x, b.z - z) > b.width / 2 + 1, `${name}: ${b.kind}`);
      for (const t of things) assert.ok(Math.hypot(t.x - x, t.z - z) > 1.6, `${name}: ${t.kind} at ${x}, ${z}`);
      if ([points[i - 1] ?? { x, z }, { x, z }].some((p) => riverAt(p.x, p.z)?.isBuilt && riverAt(p.x, p.z).off < riverAt(p.x, p.z).half + 1)) return; // there it goes over a bridge, see canal.test.js
      if (i > 0) assert.ok(Math.abs(groundHeight(x, z) - groundHeight(points[i - 1].x, points[i - 1].z)) < 0.6, `${name}: steep at ${x}, ${z}`);
    });
  }
});

test('a path comes to the door of every house on land', () => {
  for (const { kind, x, z, turn, depth, door = [0, depth / 2] } of villageSites().filter((s) => s.isBuilding && !s.isOnWater)) {
    const out = 1.2;
    const [dx, dz] = door[0] ? [door[0] + out, 0] : [0, door[1] + out];
    const place = [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
    assert.ok(pathDistance(...place) < 2, `${kind}: ${pathDistance(...place)} m`);
  }
});

test('away from the paths the meadow is as it was', () => {
  assert.equal(pathAt(150, 150), 0);
  assert.equal(pathDistance(150, 150), Infinity);
});
