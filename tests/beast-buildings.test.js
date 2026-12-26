import test from 'node:test';
import assert from 'node:assert/strict';
import { beastSites } from '../src/beast-buildings.js';
import { ARENAS, BEAST_LAND, FLOORS } from '../src/beast-places.js';

const sites = beastSites();
const all = sites.map((site) => site.create());
const pieces = all.flatMap((one) => one.pieces);

test('the floors are 26 m wide, lie in the hills and keep apart', () => {
  const list = Object.values(FLOORS);
  for (const floor of list) {
    assert.equal(floor.r, 13);
    assert.ok(Math.hypot(floor.x - BEAST_LAND.x, floor.z - BEAST_LAND.z) < BEAST_LAND.r);
    for (const other of list) if (other !== floor) assert.ok(Math.hypot(floor.x - other.x, floor.z - other.z) > floor.r + other.r);
  }
});

test('all that stands there is at most 900 pieces, each in its place', () => {
  assert.ok(pieces.length > 500 && pieces.length <= 900, `${pieces.length} pieces`);
  for (const [i, { pieces: own, site }] of all.map((one, i) => [i, { ...one, site: sites[i] }])) {
    assert.ok(own.length > 0, sites[i].kind);
    for (const piece of own) {
      assert.ok(piece.position.toArray().every(Number.isFinite), site.kind);
      const far = Math.hypot(piece.position.x - site.x, piece.position.z - site.z);
      assert.ok(far <= site.reach + 3, `${site.kind} ${far.toFixed(1)} m from its site`);
    }
  }
});

test('nothing but flat stones stands in an arena', () => {
  for (const [name, arena] of Object.entries(ARENAS)) {
    all.forEach((one, i) => {
      if (/floor/.test(sites[i].kind) || sites[i].kind === 'court-column') return; // the columns are meant to stand there, as cover
      for (const piece of one.pieces) assert.ok(Math.hypot(piece.position.x - arena.x, piece.position.z - arena.z) > arena.radius - 0.5, `${sites[i].kind} in ${name}`);
    });
  }
});
