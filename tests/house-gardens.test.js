import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, ignite, isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { fieldSites } from '../src/field-things.js';
import { fieldAt } from '../src/fields.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, waterAt } from '../src/ground.js';
import { belongs, gardenSites, orchardTrees } from '../src/house-gardens.js';
import { grassAt } from '../src/meadow.js';
import { pathDistance } from '../src/paths.js';
import { villageSites } from '../src/villages.js';
import { wallDistance } from '../src/walls.js';

const gardens = gardenSites();
const sites = [...villageSites(), ...fieldSites()];
const made = gardens.map((site) => site.create());

test('nearly every home on land has a garden, always the same one', () => {
  assert.ok(gardens.length >= 11, `${gardens.length}`);
  assert.equal(new Set(gardens.map((g) => `${g.home.x} ${g.home.z}`)).size, gardens.length);
  assert.deepEqual(gardenSites().map((g) => [g.x, g.z, g.turn]), gardens.map((g) => [g.x, g.z, g.turn]));
  const looks = made.map(({ pieces }) => pieces.map((p) => `${p.shape}${p.home.color.getHexString()}`).join());
  assert.equal(new Set(looks).size, looks.length);
});

test('a garden has a fence, beds with vegetables and flowers; some have washing', () => {
  for (const { pieces } of made) {
    assert.ok(pieces.length >= 40 && pieces.length <= 130, `${pieces.length}`);
    assert.ok(pieces.filter((p) => p.shape.startsWith('crop-')).length >= 6 && pieces.filter((p) => p.shape === 'leaves').length >= 6);
    assert.ok(pieces.every((p) => p.lives), 'all of it is drawn with the living parts');
  }
  assert.ok(made.filter(({ pieces }) => pieces.some((p) => p.lives.isWashing)).length >= 5);
  const count = (is) => made.filter(({ pieces }) => pieces.some(is)).length;
  assert.ok(count((p) => p.shape === 'log' && p.scale.x > 0.55) >= 2, 'barrels');
  assert.ok(count((p) => p.shape === 'box' && Math.abs(p.scale.x - 1.25) < 1e-6) >= 2, 'benches');
});

test('nothing of a garden is on a path, in water, in a field, a wall or a tree, or before a door', () => {
  const trees = forestSites();
  const doors = sites.filter((s) => s.isBuilding).flatMap((s) => s.create().pieces.filter((p) => p.lives?.part === 'room')
    .map((p) => p.position.clone().add(new THREE.Vector3(0, 0, 1.5).applyQuaternion(p.rotation))));
  for (const [i, { pieces, center }] of made.entries()) {
    for (const { position: { x, y, z }, scale } of pieces) {
      assert.ok(pathDistance(x, z) > 1.7, `on a path at ${x}, ${z}`);
      assert.ok(!waterAt(x, z) && !(fieldAt(x, z)?.inside > 0));
      assert.ok(y + scale.y / 2 > groundHeight(x, z) && y - scale.y / 2 < groundHeight(x, z) + 2.3);
      for (const s of sites.filter((o) => o.isBuilding && Math.hypot(o.x - x, o.z - z) < 9)) {
        const [dx, dz] = [x - s.x, z - s.z];
        const out = Math.max(Math.abs(dx * Math.cos(s.turn) - dz * Math.sin(s.turn)) - s.width / 2, Math.abs(dx * Math.sin(s.turn) + dz * Math.cos(s.turn)) - s.depth / 2);
        assert.ok(out > 0.4, `${s.kind}: ${out}`);
      }
      for (const door of doors) assert.ok(Math.hypot(door.x - x, door.z - z) > 1.2, 'before a door');
    }
    for (const t of trees) assert.ok(Math.hypot(t.x - center.x, t.z - center.z) > 2.4, `${t.look} in a garden`);
    assert.ok(pieces.every((p) => Math.hypot(p.position.x - center.x, p.position.z - center.z) < gardens[i].reach));
    assert.ok(wallDistance(center.x, center.z) < 0 && grassAt(center.x, center.z) === 0, 'grass in a bed');
  }
});

test('a few fruit trees stand beside the gardens, away from walls, paths and each other', () => {
  const trees = orchardTrees();
  assert.ok(trees.length >= 4 && trees.length < 40, `${trees.length}`);
  for (const [i, { x, z }] of trees.entries()) {
    assert.ok(pathDistance(x, z) > 2.5 && wallDistance(x, z) > 1.2 && !waterAt(x, z));
    for (const other of trees.slice(i + 1)) assert.ok(Math.hypot(other.x - x, other.z - z) > 4);
  }
});

test('she can go into every garden', () => {
  for (const { pieces, site } of made) {
    const wall = pieces.filter((p) => p.lives.part === 'still' && p.scale.y > 0.8 && p.scale.y < 0.9);
    const back = new THREE.Vector3(0, 0, -site.depth / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), site.turn).add(site);
    assert.ok(wall.every((p) => Math.hypot(p.position.x - back.x, p.position.z - back.z) > 1.2), 'the side at the house is open');
  }
});

test('a garden breaks, burns and heals, and belongs to its house', () => {
  for (const garden of made.slice(0, 4)) {
    explode([garden], garden.center.clone(), 4, 8, false);
    ignite(garden.pieces.find((p) => p.burns && p.state === 'solid') ?? garden.pieces[0]);
    assert.ok(isDamaged(garden));
    rebuild(garden);
    for (let t = 0; t < 5; t += 0.05) updateStructures([garden], 0.05);
    assert.ok(garden.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6));
    const others = [...sites.map((site) => ({ site, center: site })), ...made];
    assert.ok(others.filter((other) => belongs(garden, other)).length <= 1);
  }
  assert.ok(sites.some((site) => belongs({ site, center: site }, made[0])));
});
