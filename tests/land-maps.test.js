import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLandMap, MAP_SIZE } from '../src/land.js';
import { joinMaps, makeLandMap } from '../src/land-maps.js';

const whole = createLandMap();

test('the land made in parts is the same as the land made in one', async () => {
  const asked = [];
  const land = await makeLandMap({ count: 3, make: async (from, until) => { asked.push([from, until]); return createLandMap(from, until); } });
  assert.equal(asked.length, 3);
  assert.ok(asked[0][0] === 0 && asked[2][1] === MAP_SIZE && asked[0][1] === asked[1][0] && asked[1][1] === asked[2][0]);
  assert.deepEqual(Object.keys(land), Object.keys(whole));
  for (const name of Object.keys(whole)) assert.ok(Buffer.from(land[name].buffer).equals(Buffer.from(whole[name].buffer)), name);
});

test('where no worker can run the land is made all the same', async (t) => {
  const warned = t.mock.method(console, 'warn', () => {});
  const land = await makeLandMap({ count: 2, make: async () => { throw new Error('no worker'); } });
  assert.equal(land.heights.length, MAP_SIZE * MAP_SIZE);
  assert.equal(warned.mock.callCount(), 1);
});

test('parts are joined one below the other, each kind of numbers as it was', () => {
  const joined = joinMaps([{ a: Float32Array.of(1, 2), b: Uint8Array.of(3) }, { a: Float32Array.of(4), b: Uint8Array.of(5, 6) }]);
  assert.deepEqual(joined, { a: Float32Array.of(1, 2, 4), b: Uint8Array.of(3, 5, 6) });
});
