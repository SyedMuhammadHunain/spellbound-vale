import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELDS } from '../src/fields.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, PONDS, shoreDistance, VILLAGES, WALK_RADIUS, waterAt } from '../src/ground.js';
import { pathDistance } from '../src/paths.js';
import { ARENA, ENDS_AT, isAtStone, PLACE, ringSites, standing } from '../src/stone-ring.js';

test('the ring lies in the wild: far from villages, paths and water, inside the land, and no tree stood there', () => {
  const { x, z } = PLACE;
  assert.ok(Math.hypot(x, z) + ENDS_AT < WALK_RADIUS);
  for (const village of Object.values(VILLAGES)) assert.ok(Math.hypot(village.x - x, village.z - z) - village.r > 80);
  for (const pond of PONDS) assert.ok(shoreDistance(pond, x, z) < -40);
  for (const { x: fx, z: fz } of FIELDS) assert.ok(Math.hypot(fx - x, fz - z) > 100);
  for (let i = 0; i < 40; i++) for (const r of [8, 16, 24]) {
    const [px, pz] = [x + Math.cos(i / 6.4) * r, z + Math.sin(i / 6.4) * r];
    assert.ok(!waterAt(px, pz));
    assert.ok(pathDistance(px, pz) > 6);
    assert.ok(Math.abs(groundHeight(px, pz) - groundHeight(x, z)) < 5, 'it is nearly flat');
  }
  assert.ok(forestSites().every((site) => Math.hypot(site.x - x, site.z - z) > ARENA));
});

test('its stones are whole at first, stand on the ground and leave room between them', () => {
  const sites = ringSites();
  assert.ok(sites.length >= 10);
  for (const site of sites) {
    const { pieces, kind } = site.create();
    assert.equal(kind, 'stone');
    assert.ok(pieces.length >= 3);
    const lowest = Math.min(...pieces.map((p) => p.position.y - p.scale.y / 2));
    assert.ok(lowest < site.y + 0.3 && lowest > site.y - 1.5, `${lowest - site.y}`);
  }
  for (const a of standing) for (const b of standing) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r > 1.2);
});

test('only somebody at the middle stone can touch it', () => {
  const at = (dx, up = 0) => ({ x: PLACE.x + dx, y: groundHeight(PLACE.x + dx, PLACE.z) + up, z: PLACE.z });
  assert.ok(isAtStone(at(2)));
  assert.ok(!isAtStone(at(5)));
  assert.ok(!isAtStone(at(1, 10)));
});
