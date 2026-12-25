import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { explode, updateStructures } from '../src/debris.js';
import { createMending, FLOOR, gardenPlaces, MENDS, MIDDLE, mirrorPlaces, MOST_LOOSE, pillarPlaces, placeAt, RADIUS, templeFloor, templeSites } from '../src/sky-temple.js';

function setup() {
  const structures = templeSites().map((site) => site.create());
  const mending = createMending(structures);
  const play = (seconds, step = 0.05) => {
    for (let t = 0; t < seconds - 1e-9; t += step) { updateStructures(structures, step); mending.update(step); }
  };
  return { structures, mending, play };
}

test('the temple has at most 900 pieces, every part small enough to be found', () => {
  const sites = templeSites();
  let count = 0;
  for (const site of sites) {
    assert.ok(site.reach <= 8, `${site.part} ${site.reach}`);
    for (const { home } of site.create().pieces) {
      count += 1;
      assert.ok(Math.hypot(home.position.x - site.x, home.position.z - site.z) <= site.reach + 1.5, `${site.part} sticks out`);
    }
  }
  assert.ok(count <= 900, `${count} pieces`);
  assert.equal(new Set(sites.map((s) => s.seed)).size, sites.length);
});

test('one can walk from the steps to the middle, and over each bridge to each garden', () => {
  assert.equal(templeFloor(MIDDLE.x, MIDDLE.z), FLOOR);
  let last = null;
  for (let z = RADIUS + 7; z >= 0; z -= 0.25) { // up the steps, no step too high for her
    const y = templeFloor(MIDDLE.x, MIDDLE.z + z);
    assert.ok(y !== null, `a hole at ${z}`);
    if (last !== null) assert.ok(Math.abs(y - last) <= 0.36, `a step of ${y - last} at ${z}`);
    last = y;
  }
  for (const { angle } of gardenPlaces) {
    for (let d = 20; d <= 38; d += 0.5) {
      const p = placeAt(angle, d);
      assert.equal(templeFloor(p.x, p.z), FLOOR, `${angle} at ${d}`);
    }
  }
  const off = placeAt(0.8, RADIUS + 3);
  assert.equal(templeFloor(off.x, off.z), null);
});

test('what she walks on cannot be broken', () => {
  const { structures, play } = setup();
  explode(structures, new THREE.Vector3(MIDDLE.x, FLOOR, MIDDLE.z), 40, 20, true);
  play(1);
  for (const s of structures.filter((own) => own.site.isFixed)) assert.ok(s.pieces.every((p) => p.state === 'solid'));
});

test('columns and mirrors break, the loose pieces are gone after 2 s, and after 20 s all is whole', () => {
  const { structures, mending, play } = setup();
  const near = [pillarPlaces[0], mirrorPlaces[0].glass];
  for (const at of near) explode(structures, at.clone().setY(FLOOR + 2), 4, 14);
  const broken = () => structures.flatMap((s) => s.pieces).filter((p) => p.state !== 'solid').length;
  assert.ok(broken() > 15);
  play(2.6);
  assert.equal(structures.flatMap((s) => s.pieces).filter((p) => p.state === 'loose' || p.state === 'resting').length, 0);
  assert.ok(broken() > 15);
  play(MENDS);
  assert.equal(broken(), 0);
  assert.equal(mending.loose, 0);
});

test('never more than 150 loose pieces, and mend() makes all whole at once', () => {
  const { structures, mending, play } = setup();
  explode(structures, new THREE.Vector3(MIDDLE.x, FLOOR + 3, MIDDLE.z), 60, 20);
  play(0.05);
  assert.ok(mending.loose <= MOST_LOOSE, `${mending.loose}`);
  mending.mend();
  play(3);
  assert.ok(structures.flatMap((s) => s.pieces).every((p) => p.state === 'solid'));
});
