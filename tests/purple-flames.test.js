import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAMES } from '../src/dark-places.js';
import { createPurpleFlames } from '../src/purple-flames.js';

function make({ canPut = true } = {}) {
  const out = [];
  const wrong = [];
  const state = { isFighting: false, canPut };
  const flames = createPurpleFlames({
    isOut: (id) => out.includes(id), canPut: () => state.canPut, isFighting: () => state.isFighting,
    onOut: (id) => out.push(id), onWrong: (kind) => wrong.push(kind),
  });
  const calm = { storm: { x: 0, y: 0, w: 0 }, isFrozenAt: () => false };
  const run = (seconds, now = {}) => { for (let t = 0; t < seconds; t += 0.05) flames.update(0.05, { ...calm, ...now }); };
  // She stands 8 m south of the flame and looks at it
  const cast = (id, spell, beside = 0) => {
    const flame = flames.list.find((f) => f.id === id);
    const eyes = { x: flame.x + beside, y: flame.y + 0.6, z: flame.z + 8 };
    flames.cast(spell, eyes, { x: 0, y: 0, z: -1 });
    run(1.5);
  };
  const stormAt = (id) => ({ storm: { x: FLAMES[id].x + 3, y: FLAMES[id].z, w: 1 } });
  const frozenAt = (id) => ({ isFrozenAt: ({ x, z }) => Math.hypot(x - FLAMES[id].x, z - FLAMES[id].z) < 4 });
  return { flames, out, wrong, state, run, cast, stormAt, frozenAt };
}

test('three flames at their places, each on its bowl', () => {
  const { flames } = make();
  assert.deepEqual(flames.list.map((f) => [f.id, f.x, f.z]), Object.entries(FLAMES).map(([id, f]) => [id, f.x, f.z]));
});

test('the first is stilled by ice: aimed at it, or frozen ground beside it', () => {
  const a = make();
  a.cast('ice', 'ice');
  assert.deepEqual(a.out, ['ice']);
  const b = make();
  b.run(2, b.frozenAt('ice'));
  assert.deepEqual(b.out, ['ice']);
  assert.deepEqual(b.wrong, []);
});

test('the second is taken by the storm: cast at it, or walking past near it', () => {
  const a = make();
  a.cast('wind', 'storm');
  assert.deepEqual(a.out, ['wind']);
  const b = make();
  b.run(2, b.stormAt('wind'));
  assert.deepEqual(b.out, ['wind']);
});

test('a wrong spell makes the flame flare up and gives a hint, and it burns on', () => {
  for (const [id, spell] of [['ice', 'fireball'], ['ice', 'storm'], ['ice', 'heal'], ['wind', 'ice'], ['wind', 'slash'], ['fight', 'lightning'], ['fight', 'ice'], ['fight', 'storm']]) {
    const m = make();
    m.cast(id, spell);
    assert.deepEqual(m.out, [], `${id} ${spell}`);
    assert.deepEqual(m.wrong, [id], `${id} ${spell}`);
  }
  const m = make();
  const { x, y, z } = m.flames.list[0];
  m.flames.blast({ x: x + 1, y, z }, 2);
  assert.ok(m.flames.list[0].flare > 0.9);
  assert.deepEqual(m.wrong, ['ice']);
  // A storm beside it, or frozen ground beside the other one
  m.run(6);
  m.run(6, m.stormAt('ice'));
  m.run(6, m.frozenAt('wind'));
  assert.deepEqual(m.wrong, ['ice', 'ice', 'wind']);
  assert.deepEqual(m.out, []);
});

test('it does not flare more often than a few times a second, however fast she casts', () => {
  const m = make();
  const { x, y, z } = m.flames.list[0];
  let flares = 0;
  for (let t = 0; t < 1; t += 0.05) {
    const before = m.flames.list[0].flare;
    m.flames.blast({ x, y, z }, 3);
    if (m.flames.list[0].flare > before + 0.5) flares++;
    m.run(0.05);
  }
  assert.ok(flares <= 2, `${flares}`);
  assert.equal(m.wrong.length, 1, 'and one hint is enough');
});

test('looking past it, or casting far away, does nothing', () => {
  const m = make();
  m.cast('ice', 'ice', 4);
  m.flames.cast('ice', { x: FLAMES.ice.x, y: m.flames.list[0].y, z: FLAMES.ice.z + 80 }, { x: 0, y: 0, z: -1 });
  m.run(2);
  assert.deepEqual([m.out, m.wrong], [[], []]);
});

test('before its time nothing puts a flame out', () => {
  const m = make({ canPut: false });
  m.cast('ice', 'ice');
  assert.deepEqual(m.out, []);
  assert.deepEqual(m.wrong, ['early']);
});

test('in the fight at the third flame the spells are for the creatures', () => {
  const m = make();
  m.state.isFighting = true;
  m.cast('fight', 'fireball');
  assert.deepEqual(m.wrong, []);
});

test('the light leads to the nearest flame that still burns', () => {
  const m = make();
  const feet = { x: FLAMES.wind.x, z: FLAMES.wind.z + 5 };
  assert.equal(m.flames.nearest(feet).id, 'wind');
  m.out.push('wind');
  assert.notEqual(m.flames.nearest(feet).id, 'wind');
  m.out.push('ice', 'fight');
  assert.equal(m.flames.nearest(feet), null);
});
