import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBuilding } from '../src/buildings.js';
import { explode, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, VILLAGES } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';
import { villageSites } from '../src/villages.js';
import { forestSites } from '../src/forest.js';

const sites = villageSites();
const buildings = sites.filter((s) => s.isBuilding);

function setup() {
  const structures = [];
  const sleepers = createSleepers(structures, villageSites());
  const play = (seconds, place) => {
    for (let t = 0; t < seconds; t += 0.05) { updateStructures(structures, 0.05); sleepers.update(0.05, place); }
  };
  return { structures, sleepers, play };
}
const nextTo = (site, far = 7) => new THREE.Vector3(site.x + far, site.y, site.z);
const FAR_AWAY = new THREE.Vector3(0, groundHeight(0, 8), 8);

test('a building sleeps until she comes near, and sleeps again behind her', () => {
  const { structures, play } = setup();
  play(1, FAR_AWAY);
  assert.equal(structures.length, 0);
  play(1, nextTo(buildings[0]));
  assert.ok(structures.some((s) => s.site.x === buildings[0].x));
  play(6, FAR_AWAY);
  assert.equal(structures.length, 0);
});

test('every building wakes up and heals exactly as it was drawn', () => {
  for (const site of sites) {
    const [drawn, woken] = [site.create(), site.create()];
    assert.ok(drawn.pieces.length >= (site.isBuilding ? 40 : 1) && drawn.pieces.length <= 280, `${site.kind}: ${drawn.pieces.length} pieces`);
    explode([woken], woken.center.clone().add(new THREE.Vector3(1, 1, 1)), 5, 10, false);
    rebuild(woken);
    for (let t = 0; t < 6; t += 0.05) updateStructures([woken], 0.05);
    woken.pieces.forEach((p, i) => {
      const own = drawn.pieces[i];
      assert.equal(p.state, 'solid');
      assert.ok(p.position.distanceTo(own.position) < 1e-6 && p.rotation.angleTo(own.rotation) < 1e-3 && p.scale.equals(own.scale), site.kind);
      assert.equal(p.color.getHexString(), own.color.getHexString());
    });
  }
});

test('a broken building stays broken, however far she goes', () => {
  const { structures, sleepers, play } = setup();
  const [site] = buildings;
  sleepers.wakeNear(nextTo(site, 2), 1);
  explode(structures, nextTo(site, 2), 4, 10, false);
  play(10, FAR_AWAY);
  assert.equal(structures.length, 1);
});

test('the ground of a village is level, and no tree or stone stands in it', () => {
  for (const [name, { x, z, r }] of Object.entries(VILLAGES)) {
    for (const s of sites.filter((site) => site.village === name && site.isBuilding && !site.isOnWater)) {
      const slope = [0, 1.57, 3.14, 4.71].map((a) => Math.abs(groundHeight(s.x + Math.cos(a) * 4, s.z + Math.sin(a) * 4) - s.y));
      assert.ok(Math.max(...slope) < 0.35, `${s.kind} in ${name} on a slope of ${Math.max(...slope)}`);
    }
    for (const s of forestSites()) assert.ok(Math.hypot(s.x - x, s.z - z) >= r, `${s.look} in ${name}`);
  }
});

test('no grass grows inside a building', () => {
  for (const site of buildings) if (!site.isOnWater) assert.equal(grassAt(site.x, site.z), 0, site.kind);
});

// Eight houses in a row, as close together as in the thickest village
function street() {
  return Array.from({ length: 8 }, (_, i) => {
    const site = { ...buildings[i % buildings.length], x: -160 + i * 11, z: 40, turn: i * 0.5 };
    site.y = groundHeight(site.x, site.z);
    site.create = () => createBuilding(site);
    return site;
  });
}

test('flying fast into a village, one building wakes in a picture, and none too late', () => {
  const structures = [];
  const sites = street();
  const sleepers = createSleepers(structures, sites);
  const place = new THREE.Vector3(-190, groundHeight(-190, 40) + 1.5, 40);
  let before = 0;
  let met = 0;
  for (; place.x < -70; place.x += 40 / 60) {
    sleepers.update(1 / 60, place, new THREE.Vector3(40, 0, 0));
    assert.ok(structures.length - before <= 1, 'two at once');
    before = structures.length;
    for (const site of sites) {
      if (Math.hypot(site.x - place.x, site.z - place.z) > site.reach + 0.7) continue;
      met++;
      assert.ok(site.isAwake, `asleep ${site.x - place.x} m ahead of her`);
    }
  }
  assert.ok(met > 100, `${met}`);
});

test('standing between sleeping buildings, all of them wake up within half a second', () => {
  const structures = [];
  const sleepers = createSleepers(structures, street());
  const place = new THREE.Vector3(-154, groundHeight(-154, 40), 46);
  for (let t = 0; t < 0.5; t += 1 / 60) sleepers.update(1 / 60, place);
  assert.ok(structures.length >= 2, `${structures.length}`);
});

test('on the broom she cannot fly through a building', () => {
  for (const site of street().slice(0, 3)) {
    const structures = [];
    const physics = createPhysics(structures);
    const sleepers = createSleepers(structures, [site], { onSleep: (s) => physics.forget(s) });
    const walker = physics.addWalker(new THREE.Vector3(site.x - 25, site.y + 1.2, site.z));
    const velocity = new THREE.Vector3(40, 0, 0);
    let nearest = Infinity;
    for (let t = 0; t < 1.5; t += 1 / 60) {
      sleepers.update(1 / 60, walker.feet, velocity);
      physics.update(1 / 60);
      walker.fly(velocity, 1 / 60);
      const isInside = Math.hypot(walker.feet.x - site.x, walker.feet.z - site.z) < site.depth / 2 - 0.3 && walker.feet.y < site.y + 2;
      assert.ok(!isInside, 'inside the house');
      nearest = Math.min(nearest, Math.hypot(walker.feet.x - site.x, walker.feet.z - site.z));
    }
    assert.ok(nearest < 6, `never came near: ${nearest}`);
  }
});
