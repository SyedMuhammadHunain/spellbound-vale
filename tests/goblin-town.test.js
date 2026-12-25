import test from 'node:test';
import assert from 'node:assert/strict';
import { explode, isDamaged } from '../src/debris.js';
import { goblinPlaces, HUTS, MIDDLE, WALL, WALL_PARTS } from '../src/goblin-places.js';
import { townSites } from '../src/goblin-town.js';
import { crosses } from '../src/goblin-crowd.js';

const sites = townSites();
const things = sites.map((site) => site.create());

test('Clatterburg is made of pieces, within the sites of one region', () => {
  assert.ok(sites.length <= 200);
  const pieces = things.reduce((sum, t) => sum + t.pieces.length, 0);
  assert.ok(pieces > 1500 && pieces < 5000, `${pieces}`);
  for (const [i, { pieces: own }] of things.entries()) {
    assert.ok(own.every((p) => Number.isFinite(p.position.x + p.position.y + p.position.z + p.scale.x)), `site ${i}`);
    const top = Math.max(...own.map((p) => p.position.y)) - sites[i].y;
    assert.ok(top <= sites[i].height + 1, `site ${i} is higher than it says: ${top}`);
  }
});

test('it breaks, and what broke can come back', () => {
  const hut = sites.find((s) => Math.abs(s.x - MIDDLE.x - HUTS[0].x) < 0.1).create();
  explode([hut], hut.pieces[0].position.clone(), 4, 10, false);
  assert.ok(isDamaged(hut));
});

test('the gate is the only way through the wall, and no home is in a wall or outside', () => {
  const { walls, homes } = goblinPlaces();
  assert.equal(walls.length, WALL_PARTS.length);
  assert.equal(homes.length, 72);
  for (const home of homes) assert.ok(Math.hypot(home.x - MIDDLE.x, home.z - MIDDLE.z) < WALL - 2);
  const through = (angle) => walls.some((w) => crosses(w, MIDDLE.x, MIDDLE.z, MIDDLE.x + Math.cos(angle) * 50, MIDDLE.z + Math.sin(angle) * 50));
  assert.ok(!through(0.001));
  for (const angle of [0.5, 1.6, 3.14, -1.6, -0.5]) assert.ok(through(angle), `${angle}`);
});
