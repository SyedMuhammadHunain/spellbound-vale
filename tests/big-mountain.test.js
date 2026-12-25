// The big mountain inside the land: high, steep in places, but with a path that she can walk to the top.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HIGHEST } from '../src/flight.js';
import { groundHeight, PONDS, VILLAGES } from '../src/ground.js';
import { BIG, bigAt, TOP, TRAIL_PLACES } from '../src/mountains.js';
import { SECRETS } from '../src/secrets.js';
import { forestSites } from '../src/forest.js';
import { pathDistance, PATHS } from '../src/paths.js';
import { looks } from '../src/trees.js';
import { createPhysics } from '../src/physics.js';

const RUN = 11;
const DT = 1 / 60;
const slope = (x, z) => Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2;

test('it is about 103 m high, and stands clear of lakes and villages', () => {
  const top = groundHeight(BIG.x, BIG.z);
  assert.ok(top > 98 && top < 112, `${top}`);
  assert.equal(bigAt(BIG.x + BIG.r, BIG.z).height, 0);
  for (const { x, z, r } of [...PONDS.filter((p) => !p.level), ...Object.values(VILLAGES)]) assert.ok(Math.hypot(x - BIG.x, z - BIG.z) > BIG.r + r + 20);
});

test('on the top there is a level place 44 m wide, for a great dragon, and she can fly well above it', () => {
  const top = groundHeight(BIG.x, BIG.z);
  for (let away = 2; away <= 21; away += 3) for (let a = 0; a < 6.3; a += 0.2) {
    const height = groundHeight(BIG.x + Math.cos(a) * away, BIG.z + Math.sin(a) * away);
    assert.ok(Math.abs(height - top) < 0.6, `${height - top} m at ${away} m, ${a}`);
  }
  assert.ok(HIGHEST > top + 45);
});

test('the lost page on the mountain still lies on the level top', () => {
  const { x, y, z } = SECRETS.mountain;
  assert.ok(Math.hypot(x - BIG.x, z - BIG.z) < TOP);
  assert.ok(Math.abs(y - groundHeight(BIG.x, BIG.z) - 1.1) < 0.6);
});

test('parts of it are too steep to walk, the path never is', () => {
  let steep = 0;
  for (let x = BIG.x - 100; x < BIG.x + 100; x += 3) for (let z = BIG.z - 100; z < BIG.z + 100; z += 3) if (slope(x, z) > 1.38) steep++;
  assert.ok(steep > 200, `${steep} steep places`);
  for (let i = 1; i < TRAIL_PLACES.length; i++) {
    const [[x0, z0], [x1, z1]] = [TRAIL_PLACES[i - 1], TRAIL_PLACES[i]];
    const rise = (groundHeight(x1, z1) - groundHeight(x0, z0)) / Math.hypot(x1 - x0, z1 - z0);
    assert.ok(rise < 0.62, `${rise} at ${x1}, ${z1}`);
  }
});

test('she can run from the garden to the top on the path, without flying', () => {
  const way = PATHS.mountain;
  const physics = createPhysics([]);
  const walker = physics.addWalker(new THREE.Vector3(way[0][0], groundHeight(...way[0]), way[0][1]));
  let time = 0;
  for (const [x, z] of way.slice(1)) {
    let last = Infinity;
    for (let i = 0; ; i++, time += DT) {
      const [dx, dz] = [x - walker.feet.x, z - walker.feet.z];
      last = Math.hypot(dx, dz);
      if (last < 0.8) break;
      assert.ok(i < 60 * 12, `she is stuck ${last} m before ${x}, ${z}, at a height of ${walker.feet.y}`);
      const step = Math.min(RUN * DT, last);
      walker.move((dx / last) * step, (dz / last) * step, DT);
      physics.update(DT);
    }
  }
  assert.ok(walker.feet.y > groundHeight(BIG.x, BIG.z) - 3, `${walker.feet.y}`);
  assert.ok(time < 120, `${time} s`);
});

const onMountain = forestSites().filter((s) => bigAt(s.x, s.z).height > 5);

test('it is wooded below and nearly bare above, mostly with pines', () => {
  const trees = onMountain.filter((s) => !looks[s.look].isStone);
  const high = (s) => bigAt(s.x, s.z).height > 72;
  assert.ok(trees.length > 500, `${trees.length} trees`);
  const above = trees.filter(high);
  assert.ok(above.length > 3 && above.length < 60, `${above.length} above`);
  assert.ok(trees.filter((s) => s.look === 'pine').length > trees.length * 0.35);
  assert.ok(onMountain.filter((s) => looks[s.look].isStone).length > 80);
});

test('nothing hangs in the air on a slope, and the path and the top are clear', () => {
  for (const { x, y, z, look, size, isStep, isFixed } of onMountain) {
    if (isFixed) continue; // the rocks at the waterfall reach out over the pool
    const r = looks[look].isStone ? size * Math.min(0.4, looks[look].reach * 0.8) : 0.4;
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) assert.ok(y <= groundHeight(x + dx, z + dz) + 0.01, `${look} at ${x}, ${z}`);
    assert.ok(isStep || pathDistance(x, z) > 2); // the stepping stones carry the path over the stream
    assert.ok(Math.hypot(x - BIG.x, z - BIG.z) > 6, 'on the top');
  }
});
