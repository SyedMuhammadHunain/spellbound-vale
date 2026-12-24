import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { fieldSites } from '../src/field-things.js';
import { fieldAt } from '../src/fields.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, waterAt } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { motionOf, updateMotion } from '../src/motion.js';
import { pathDistance } from '../src/paths.js';
import { createWells } from '../src/wells.js';

const sites = fieldSites();
const kinds = sites.map((s) => s.kind);
const wells = sites.filter((s) => ['roundWell', 'leverWell'].includes(s.kind));
const farm = sites.filter((s) => !['fence', 'scarecrow', 'roundWell', 'leverWell'].includes(s.kind));

test('a farmstead stands between the fields, with house, barn, shed, greenhouse and what belongs to them', () => {
  for (const kind of ['farmhouse', 'barn', 'shed', 'greenhouse', 'haystack', 'bale', 'cart', 'crate']) assert.ok(kinds.includes(kind), kind);
  assert.ok(kinds.filter((k) => k === 'basket').length >= 3);
  for (const { kind, x, z, y } of farm) {
    assert.ok(Math.hypot(x - 257, z - 14) < 17, kind);
    assert.ok(!waterAt(x, z) && !(fieldAt(x, z)?.inside > 0), `${kind} in water or in a field`);
    const slope = [0, 1.57, 3.14, 4.71].map((a) => Math.abs(groundHeight(x + Math.cos(a) * 3, z + Math.sin(a) * 3) - y));
    assert.ok(Math.max(...slope) < 0.45, `${kind}: ${Math.max(...slope)}`);
  }
  for (const s of sites.filter((one) => one.isBuilding)) assert.equal(grassAt(s.x, s.z), 0, s.kind);
});

test('nothing stands inside something else, on a track or in a tree', () => {
  const size = (s) => (s.width ? Math.hypot(s.width, s.depth) / 2 * 0.8 : s.reach);
  const own = [...farm, ...wells];
  for (const a of own) {
    for (const b of own) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (size(a) + size(b)) * 0.7, `${a.kind} in ${b.kind}`);
    if (!a.isBuilding) assert.ok(pathDistance(a.x, a.z) > 1.4, `${a.kind} on a track: ${pathDistance(a.x, a.z)}`);
  }
  for (const t of forestSites()) for (const s of own) assert.ok(Math.hypot(t.x - s.x, t.z - s.z) > size(s) + 1, `${t.look} in ${s.kind}`);
});

test('three wells of two new kinds: one at the farmstead, two in the fields', () => {
  assert.equal(wells.length, 3);
  assert.equal(new Set(wells.map((w) => w.kind)).size, 2);
  assert.equal(wells.filter((w) => Math.hypot(w.x - 257, w.z - 14) < 14).length, 1);
});

test('all of it keeps inside its reach, breaks and heals', () => {
  for (const site of [...farm, ...wells]) {
    const structure = site.create();
    for (const { position, scale } of structure.pieces) {
      assert.ok(Math.hypot(position.x - site.x, position.z - site.z) <= site.reach + 0.05, `${site.kind} is wider than its reach`);
      assert.ok(position.y - scale.y / 2 < site.y + site.height, `${site.kind} is higher`);
    }
    explode([structure], structure.center, 5, 8, false);
    assert.ok(isDamaged(structure), site.kind);
    rebuild(structure);
    for (let t = 0; t < 12; t += 0.1) updateStructures([structure], 0.1, () => {});
    assert.ok(!isDamaged(structure), `${site.kind} does not heal`);
  }
});

test('the greenhouse is mostly glass, and vegetables lie in the baskets', () => {
  const glass = sites.find((s) => s.kind === 'greenhouse').create().pieces;
  assert.ok(glass.filter((p) => p.isWindow).length > glass.length * 0.35);
  for (const site of sites.filter((s) => s.kind === 'basket')) assert.ok(site.create().pieces.filter((p) => p.shape.startsWith('crop-')).length >= 4);
});

const near = (site) => new THREE.Vector3(site.x + 2.5, site.y, site.z + 1);
const far = new THREE.Vector3(0, 0, 0);

test('when she comes near, the bucket goes down, and comes up full', () => {
  for (const site of [wells.find((w) => w.kind === 'roundWell'), wells.find((w) => w.kind === 'leverWell')]) {
    const drops = [];
    const all = createWells([site], { onDrop: (point) => drops.push(point) });
    const heights = [];
    const step = (feet, seconds) => { for (let t = 0; t < seconds; t += 0.05) { all.update(0.05, feet); updateMotion([site], 0.05); heights.push(motionOf(site, 'hangs').elements[13]); } };
    step(far, 2);
    assert.ok(Math.max(...heights.map(Math.abs)) < 0.05 && !site.isFull);
    step(near(site), 7);
    assert.ok(Math.min(...heights) < -1.1, `only ${Math.min(...heights)}`);
    assert.ok(Math.abs(heights.at(-1)) < 0.05 && site.isFull && drops.length >= 1);
    const { length } = drops;
    step(near(site), 8);
    assert.equal(drops.length, length, 'once is enough while she stands there');
    step(far, 1);
    step(near(site), 3);
    assert.ok(drops.length > length);
  }
});

test('the bucket hangs straight down below the end of the long arm', () => {
  const site = wells.find((w) => w.kind === 'leverWell');
  site.structure = site.create();
  site.isAwake = true;
  const { pieces } = site.structure;
  const lowest = (part) => pieces.filter((p) => p.moves === part);
  const gap = () => {
    const tip = lowest(true).map((p) => p.position).sort((a, b) => Math.hypot(a.x - site.x, a.z - site.z) - Math.hypot(b.x - site.x, b.z - site.z))[0];
    const rope = lowest('hangs')[0].position;
    return Math.hypot(tip.x - rope.x, tip.z - rope.z);
  };
  const before = gap();
  site.draw = 1;
  updateMotion([site], 0.05);
  assert.ok(Math.abs(gap() - before) < 0.35, `${before} → ${gap()}`);
  assert.ok(lowest('hangs').every((p) => p.position.y < p.home.position.y - 1));
  site.draw = 0;
  site.isAwake = false;
  site.structure = null;
});

test('a broken well does nothing, and a blast lets water shoot out of every one near it', () => {
  const shot = [];
  const dropped = [];
  const all = createWells(sites, { onDrop: (p) => dropped.push(p), onShoot: (p) => shot.push(p) });
  const [site] = wells;
  all.hit(new THREE.Vector3(site.x + 2, site.y, site.z), 4);
  assert.equal(shot.length, 1);
  all.hit(new THREE.Vector3(site.x + 40, site.y, site.z), 4);
  assert.equal(shot.length, 1);
  site.structure = site.create();
  site.isAwake = true;
  explode([site.structure], site.structure.center, 4, 8, false);
  for (let t = 0; t < 7; t += 0.05) all.update(0.05, near(site));
  assert.ok(site.draw === 0 && dropped.length === 0);
  site.isAwake = false;
  site.structure = null;
});
