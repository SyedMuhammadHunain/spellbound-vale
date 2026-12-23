// The river: it only runs down, from the pool below the waterfall to the lake, in a bed of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forestSites } from '../src/forest.js';
import { courses, groundHeight, pondAt, PONDS, riverAt, VILLAGES, waterHeight } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { FALL } from '../src/mountains.js';

const [stream, river] = courses;
const long = (row) => row.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - row[i].x, p.z - row[i].z), 0);

test('the river runs about 200 to 250 m, from the pool to the lake', () => {
  assert.ok(long(river) > 185 && long(river) < 260, `${long(river)} m`);
  assert.equal(pondAt(river[0].x, river[0].z), PONDS.at(-1));
  assert.equal(pondAt(river.at(-1).x, river.at(-1).z), PONDS[4]);
  assert.ok(Math.abs(river[0].level - waterHeight(PONDS.at(-1))) < 0.05);
  assert.ok(Math.abs(river.at(-1).level - waterHeight(PONDS[4])) < 0.05);
});

test('water never runs up', () => {
  for (const row of courses) for (let i = 1; i < row.length; i++) assert.ok(row[i].level <= row[i - 1].level, `${row[i].x}, ${row[i].z}`);
  assert.ok(stream.at(-1).level - FALL.level > 42, 'the waterfall is about 45 m high');
});

test('it is 5 to 8 m wide and knee-deep, and quick where it is steep', () => {
  for (const { x, z, half, level } of river) {
    assert.ok(half > 2.1 && half < 5, `${half * 2} m wide`);
    if (!pondAt(x, z)) assert.ok(level - groundHeight(x, z) > 0.4 && level - groundHeight(x, z) < 0.8, `${level - groundHeight(x, z)} m deep`);
  }
  const speeds = river.map((p) => p.speed);
  assert.ok(Math.max(...speeds) > 2.2 * Math.min(...speeds));
});

test('the banks are higher than the water', () => {
  for (const { x, z, dx, dz, half, level } of courses.flat()) {
    for (const side of [-1, 1]) {
      const [bx, bz] = [x - dz * (half + 0.9) * side, z + dx * (half + 0.9) * side];
      if (pondAt(bx, bz) || Math.hypot(bx - river[0].x, bz - river[0].z) < 12 || Math.hypot(bx - stream.at(-1).x, bz - stream.at(-1).z) < 5) continue;
      if (!riverAt(bx, bz)) continue; // before the spring
      const { height } = riverAt(bx, bz);
      assert.ok(groundHeight(bx, bz) > height - 0.02 && Math.abs(height - level) < 0.6, `at ${bx}, ${bz}`);
    }
  }
});

test('it keeps away from villages, and nothing grows in it', () => {
  for (const { x, z } of river) for (const v of Object.values(VILLAGES)) assert.ok(Math.hypot(v.x - x, v.z - z) > v.r + v.edge);
  for (const { x, z } of courses.flat()) assert.ok(grassAt(x, z) < 0.05);
  const beside = forestSites().filter(({ x, z }) => riverAt(x, z));
  for (const { x, z, look } of beside) assert.ok(riverAt(x, z).off > riverAt(x, z).half + 1, `${look} at ${x}, ${z}`);
  assert.ok(beside.filter((s) => s.look === 'willow').length > 8, 'willows stand beside it');
});

test('riverAt tells where the water runs, and nothing far away or above the spring', () => {
  const { x, z, dx, dz, speed } = river[40];
  const { flow, off } = riverAt(x, z);
  assert.ok(off < 0.01 && Math.hypot(flow.x - dx * speed, flow.z - dz * speed) < 0.2);
  assert.equal(riverAt(0, 0), undefined);
  assert.equal(riverAt(FALL.x(FALL.lip + 6), FALL.z(FALL.lip + 6))?.height > 20, false);
});
