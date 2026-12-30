import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNearPond, pondRadius, PONDS } from '../src/ground.js';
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

// Workers that answer as told, and what was asked of them
function fakeWorkers(t, answer) {
  const made = [];
  const before = globalThis.Worker;
  t.after(() => { globalThis.Worker = before; });
  globalThis.Worker = class {
    constructor() { made.push(this); }
    postMessage(asked) { this.asked = asked; queueMicrotask(() => answer(this, made.indexOf(this))); }
    terminate() { this.isGone = true; }
  };
  return made;
}
const rowsOf = ({ asked: { from, until } }) => ({ maps: { heights: Float32Array.from({ length: until - from }, (_, i) => from + i) } });

test('each worker makes its own rows, and is let go', async (t) => {
  const made = fakeWorkers(t, (worker) => worker.onmessage({ data: rowsOf(worker) }));
  const { heights } = await makeLandMap({ count: 4 });
  assert.deepEqual([...heights], Array.from({ length: MAP_SIZE }, (_, i) => i));
  assert.ok(made.length === 4 && made.every((worker) => worker.isGone));
});

for (const [what, fail] of [
  ['cannot start', (worker) => worker.onerror({ message: 'no such file' })],
  ['fails at its work', (worker) => worker.onmessage({ data: { error: 'no such file' } })],
]) {
  test(`when one worker ${what} the land is made all the same`, { timeout: 20000 }, async (t) => {
    t.mock.method(console, 'warn', () => {});
    const made = fakeWorkers(t, (worker, i) => (i === 1 ? fail(worker) : worker.onmessage({ data: rowsOf(worker) })));
    const { heights } = await makeLandMap({ count: 3 });
    assert.ok(Buffer.from(heights.buffer).equals(Buffer.from(whole.heights.buffer)));
    assert.ok(made.every((worker) => worker.isGone));
  });
}

test('the worker tells when it fails: nobody hears of an error in a promise of its own', async (t) => {
  const told = [];
  const before = globalThis.self;
  t.after(() => { globalThis.self = before; });
  globalThis.self = { postMessage: (data) => told.push(data) };
  await import('../src/land-worker.js');
  await globalThis.self.onmessage({ data: { from: 5, until: 6 } });
  assert.equal(told[0].maps.heights.length, MAP_SIZE);
  await globalThis.self.onmessage({ data: { from: 0, until: -1 } });
  assert.match(told[1].error, /./);
});

test('no place within the metres of a shore counts as far from the pond', () => {
  for (const pond of PONDS) for (const metres of [0, 0.8, 12]) for (let angle = 0; angle < 6.28; angle += 0.02) {
    const far = pondRadius(pond, angle) + metres - 0.01;
    assert.ok(isNearPond(pond, pond.x + Math.cos(angle) * far, pond.z + Math.sin(angle) * far, metres));
    assert.ok(!isNearPond(pond, pond.x + Math.cos(angle) * (pond.r * 2 + 40), pond.z, metres) || Math.abs(Math.cos(angle)) < 0.99);
  }
});
