import test from 'node:test';
import assert from 'node:assert/strict';
import { CASTLE, DARK, FLAMES, GATE, GLADE, GROUPS, HALL, HOLLOW, keepsClear, QUIET, WAY } from '../src/dark-places.js';
import { WALK_RADIUS, waterAt } from '../src/ground.js';

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('all places of the dark forest are on dry land, inside of it, and none is in the way of another', () => {
  const places = [...WAY, HOLLOW, ...Object.values(FLAMES), GLADE, ...GROUPS, ...QUIET, GATE];
  for (const place of places) {
    assert.ok(!waterAt(place.x, place.z), JSON.stringify(place));
    assert.ok(away(place, DARK) < DARK.r && Math.hypot(place.x, place.z) < WALK_RADIUS, JSON.stringify(place));
  }
  for (const place of [...Object.values(FLAMES), GLADE, HOLLOW]) assert.ok(away(place, CASTLE) > CASTLE.r + place.r, JSON.stringify(place));
  for (const group of GROUPS) for (const quiet of QUIET) assert.ok(away(group, quiet) > group.wakes, 'nobody wakes where she stands up');
});

test('the hall lies inside the castle', () => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) assert.ok(away({ x: HALL.x + (x * HALL.wide) / 2, z: HALL.z + (z * HALL.long) / 2 }, CASTLE) < CASTLE.r);
});

test('near the middle of a group no low crown may stand', () => {
  for (const { x, z } of GROUPS) {
    assert.ok(!keepsClear(x + 6, z, 3));
    assert.ok(keepsClear(x + 6, z, 5.5));
    assert.ok(keepsClear(x + 7.5, z, 3));
  }
});
