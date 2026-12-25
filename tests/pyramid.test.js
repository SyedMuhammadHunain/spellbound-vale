import assert from 'node:assert/strict';
import test from 'node:test';
import { isWalled, PYRAMID, roomAt, roomOf, ROOMS, walls, WALL, WAYS } from '../src/pyramid-plan.js';

const at = (x, z) => ({ x: PYRAMID.x + x, z: PYRAMID.z + z });
const middle = (r) => at((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);

test('passages are at least 5 m wide and high, the King\'s Hall is 22 by 22 and 11 high', () => {
  for (const r of ROOMS) assert.ok(r.x1 - r.x0 - WALL >= 5 && r.z1 - r.z0 - WALL >= 5 && r.high >= 5, r.id);
  for (const w of WAYS) assert.ok(w.b - w.a >= 5, `${w.from} to ${w.to}`);
  const king = ROOMS.find((r) => r.id === 'king');
  assert.deepEqual([king.x1 - king.x0, king.z1 - king.z0, king.high], [22, 22, 11]);
});

test('every room is reached from outside, and only through its ways', () => {
  const reached = new Set(['out']);
  for (let i = 0; i < ROOMS.length; i++) for (const w of WAYS) if (reached.has(w.from)) reached.add(w.to);
  for (const r of ROOMS) assert.ok(reached.has(r.id), r.id);
  for (const w of WAYS) {
    const m = (w.a + w.b) / 2;
    const [from, to] = w.along === 'x' ? [at(m, w.at - 1), at(m, w.at + 1)] : [at(w.at - 1, m), at(w.at + 1, m)];
    assert.equal(isWalled(from, to), false, `${w.from} to ${w.to} is walled up`);
    if (w.door) assert.equal(isWalled(from, to, () => false), true, `${w.door} does not shut`);
  }
  assert.equal(isWalled(middle(ROOMS[1]), middle(roomOf('king'))), true);
});

test('the walls stay inside the steps of the pyramid', () => {
  for (const r of ROOMS) {
    const steps = Math.floor((r.high - 0.01) / PYRAMID.stepHigh);
    const half = PYRAMID.half - steps * 4;
    for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z1]]) assert.ok(Math.abs(x) <= half && Math.abs(z) <= half + (r.id === 'entrance' ? 4 : 0), `${r.id} sticks out`);
  }
  assert.ok(walls().length > 20);
});

test('a place knows its room', () => {
  for (const r of ROOMS) assert.equal(roomAt(middle(r).x, middle(r).z).id, r.id);
  assert.equal(roomAt(PYRAMID.x, PYRAMID.z - 40), null);
});

test('it has at most 700 pieces outside and 900 inside', async () => {
  const { pyramidPieces } = await import('../src/pyramid.js');
  const made = pyramidPieces(0);
  const inside = made.groups.reduce((sum, g) => sum + g.pieces.length, 0);
  assert.ok(made.outside.length <= 700, `outside ${made.outside.length}`);
  assert.ok(inside <= 900, `inside ${inside}`);
});

test('the bearing walls only stand, pillars, jars and cracked walls break', async () => {
  const { pyramidPieces } = await import('../src/pyramid.js');
  const all = pyramidPieces(0).groups.flatMap((g) => g.pieces.map((p) => [g.name, p]));
  assert.ok(all.filter(([g]) => /^(pillar|jars|crack)/.test(g)).every(([, p]) => !p.isFixed));
  assert.ok(all.filter(([g]) => g === 'light').every(([, p]) => p.isFixed));
});

test('woken, every colossus looks at her and opens golden eyes', async () => {
  const { pyramidPieces, turnHeads } = await import('../src/pyramid.js');
  const { statues } = pyramidPieces(0);
  const her = { x: PYRAMID.x - 1, y: 1.4, z: PYRAMID.z + 8 };
  const ahead = (s) => { const v = { x: 0, z: 1 }; const a = s.turn + s.yaw; return { x: Math.sin(a) * v.z, z: Math.cos(a) * v.z }; };
  for (let i = 0; i < 300; i++) turnHeads(statues, her, 1, 1 / 30);
  for (const s of statues.filter((s) => s.group === 'king')) {
    const to = { x: her.x - s.neck.x, z: her.z - s.neck.z };
    const long = Math.hypot(to.x, to.z);
    assert.ok((ahead(s).x * to.x + ahead(s).z * to.z) / long > 0.95);
    assert.ok(s.eyes[0].color.r > 1.4, 'the eyes glow');
  }
});
