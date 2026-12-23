// Six kinds of stones from the pack, each in its own place, between the old ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, rebuild, updateStructures } from '../src/debris.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, pondAt, PONDS, regionAt, riverAt, shoreDistance } from '../src/ground.js';
import { bigAt, FALL } from '../src/mountains.js';
import { pathDistance } from '../src/paths.js';
import { createPhysics } from '../src/physics.js';
import { packRocks } from '../src/rocks.js';
import { createStoneFoam } from '../src/stone-foam.js';
import { MATTERS } from '../src/surface.js';
import { looks } from '../src/trees.js';

const sites = forestSites();
const kind = (name) => sites.filter((s) => s.kind === name);
const high = ({ look, size, stretch }) => looks[look].height * size * stretch.y;
const fromFall = ({ x, z }) => Math.hypot(x - FALL.x(FALL.pool), z - FALL.z(FALL.pool));
const nearWater = ({ x, z }) => riverAt(x, z) || PONDS.some((p) => shoreDistance(p, x, z) > -7);

test('there are enough of each kind, in the right size', () => {
  for (const [name, count, from, to] of [['great', 15, 8, 10], ['column', 45, 4, 9], ['slab', 60, 2, 5], ['round', 120, 0.3, 2], ['pebble', 300, 0.1, 0.6], ['mossy', 120, 0.3, 8]]) {
    const own = kind(name);
    assert.ok(own.length >= count, `${own.length} ${name}`);
    for (const { size } of own) assert.ok(size >= from && size <= to, `${name} of ${size} m`);
  }
});

test('each kind stands in its own place', () => {
  assert.ok(kind('great').filter((s) => bigAt(s.x, s.z).height > 5).length >= 5, 'great rocks on the mountain');
  assert.ok(kind('great').filter((s) => bigAt(s.x, s.z).height < 1).length >= 5, 'and in the land');
  for (const s of kind('column')) assert.ok(regionAt(s.x, s.z).stones > 0.1 || fromFall(s) < 26, `column at ${s.x}, ${s.z}`);
  assert.ok(kind('column').filter((s) => fromFall(s) < 26).length >= 5);
  for (const s of kind('slab')) assert.ok(regionAt(s.x, s.z).hills > 0.3 || pathDistance(s.x, s.z) < 11);
  assert.ok(kind('round').every(nearWater));
  assert.ok(kind('round').filter((s) => s.isInWater).length > 40, 'stones in the river');
  for (const s of kind('pebble')) assert.ok(nearWater(s) || pathDistance(s.x, s.z) < 4);
  for (const s of kind('mossy')) assert.ok(regionAt(s.x, s.z).forest > 0.3 || fromFall(s) < 28);
});

test('columns stand in groups', () => {
  const field = kind('column').filter((s) => fromFall(s) > 30);
  const together = field.filter((s) => field.some((o) => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 7));
  assert.ok(together.length > field.length * 0.6 && together.length < field.length, `${together.length} of ${field.length}`);
});

test('none hangs in the air, and those in the river look out of the water', () => {
  for (const s of sites.filter((site) => site.kind)) {
    const r = looks[s.look].reach * s.size * 0.7;
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) assert.ok(s.y <= groundHeight(s.x + dx, s.z + dz) + 0.05, `${s.look} at ${s.x}, ${s.z}`);
    if (s.isInWater) assert.ok(s.y + high(s) > riverAt(s.x, s.z).height + 0.05);
    else assert.ok(!pondAt(s.x, s.z));
  }
});

test('moss grows on top of stones and not on the sides inside', () => {
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  for (const name of ['round0', 'slab1', 'great0']) {
    const { attributes: { moss, normal } } = packRocks[name].near;
    const where = (test_) => Array.from(moss.array).filter((_, i) => test_(normal.getY(i)));
    assert.ok(mean(where((y) => y > 0.7)) > 0.45 && mean(where((y) => y < -0.3)) < 0.1, name);
    for (const { geometry, outer } of packRocks[name].pieces) assert.ok(geometry.attributes.moss.array.slice(outer).every((v) => v === 0));
  }
  assert.ok(looks['mossy-round0'].parts.every((p) => MATTERS[Math.floor(p.matter)] === 'mossy'));
  assert.ok(looks.round0.parts.every((p) => MATTERS[Math.floor(p.matter)] === 'rock'));
});

test('a mossy stone breaks, rolls away and heals; a great rock breaks step by step', () => {
  const great = kind('great')[0].create();
  let last = 0;
  for (let blow = 0; blow < 8; blow++) {
    const whole = great.pieces.filter((p) => p.state === 'solid');
    if (whole.length === 0) break;
    explode([great], whole.at(-1).position.clone(), 2.4, 8, true);
    const broken = great.pieces.length - great.pieces.filter((p) => p.state === 'solid').length;
    if (blow === 0) assert.ok(broken > 0 && broken < great.pieces.length * 0.7, `${broken} at one blow`);
    assert.ok(broken >= last);
    last = broken;
  }
  assert.ok(last > great.pieces.length * 0.7, `${last} after eight blows`);
  const stone = kind('mossy').find((s) => s.look === 'mossy-round0' && s.size > 1).create();
  explode([stone], stone.pieces[0].position.clone(), 3, 9, true);
  const physics = createPhysics([stone]);
  for (let t = 0; t < 2; t += 1 / 30) physics.update(1 / 30);
  assert.ok(stone.pieces.some((p) => p.position.distanceTo(p.home.position) > 0.5));
  rebuild(stone);
  for (let t = 0; t < 5; t += 1 / 30) { updateStructures([stone], 1 / 30); physics.update(1 / 30); }
  assert.ok(stone.pieces.every((p) => p.state === 'solid'));
});

test('stones in the river have foam around them, until they are taken away', () => {
  const foam = createStoneFoam(new THREE.Scene(), {}, sites);
  assert.ok(foam.wet.length > 40);
  const scaleOf = (i) => { const m = new THREE.Matrix4(); foam.rings.getMatrixAt(i, m); return m.elements[5] && Math.hypot(m.elements[0], m.elements[2]); };
  assert.ok(scaleOf(0) > 0.1);
  const [site] = foam.wet;
  Object.assign(site, { isAwake: true, structure: site.create() });
  site.structure.pieces[0].state = 'loose';
  foam.update();
  assert.equal(scaleOf(0), 0);
  Object.assign(site, { isAwake: false, structure: null });
  foam.update();
  assert.ok(scaleOf(0) > 0.1);
});
