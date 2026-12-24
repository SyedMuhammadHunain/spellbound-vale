import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, updateStructures } from '../src/debris.js';
import { gardenSites } from '../src/house-gardens.js';
import { createHouseLife } from '../src/house-life.js';
import { createPhysics } from '../src/physics.js';
import { villageSites } from '../src/villages.js';

const calm = { sun: { y: 0.5 }, rain: 0, snow: 0 };
const homes = villageSites().filter((s) => ['farmhouse', 'cabin', 'stoneHouse', 'stiltHouse'].includes(s.kind));
const withWashing = () => gardenSites().filter((s) => s.create().pieces.some((p) => p.lives.isWashing));
const parts = (home, ...names) => home.asleep.pieces.filter((p) => names.includes(p.lives.part));
const turned = (p) => p.rotation.angleTo(p.home.rotation);
// How far the parts of a house swing in some seconds
function swing(life, home, names, seconds = 12) {
  let most = 0;
  for (let t = 0; t < seconds; t += 0.05) {
    life.update(0.05, home.center);
    most = Math.max(most, ...parts(home, ...names).map(turned));
  }
  return most;
}

test('curtains, washing, signs and lanterns move in calm air, more in rain, and most in a storm', () => {
  for (const site of [homes.find((s) => createHouseLife([s], []).homes[0].asleep.pieces.some((p) => p.lives.part === 'curtain')), withWashing()[0]]) {
    const names = ['curtain', 'cloth', 'lantern', 'sign'];
    const [still, wet, wild] = [calm, { ...calm, rain: 1 }, { ...calm, rain: 1, storm: 1 }].map((look) => {
      const life = createHouseLife([site], [], { look });
      swing(life, life.homes[0], names, 4);
      return swing(life, life.homes[0], names);
    });
    assert.ok(still > 0.05 && still < 0.6, `${site.kind} ${still}`);
    assert.ok(wet > still * 1.3 && wild > wet * 1.2, `${site.kind} ${still}, ${wet}, ${wild}`);
  }
});

test('a blast bangs shutters and swings lanterns; far away it does nothing, and it calms down', () => {
  const life = createHouseLife(homes, [], { look: calm });
  const [home, other] = [life.homes[0], life.homes.find((h) => h.center.distanceTo(life.homes[0].center) > 60)];
  life.update(0.05, home.center);
  assert.ok(swing(life, home, ['shutter'], 2) < 1e-3);
  life.hit(home.center.clone().add(new THREE.Vector3(8, 1, 0)), 4);
  assert.equal(other.state.speed, 0);
  assert.ok(swing(life, home, ['shutter'], 1) > 0.25);
  swing(life, home, ['shutter'], 14);
  assert.equal(home.state.swing, 0);
  assert.ok(swing(life, home, ['shutter'], 1) < 1e-3);
});

function wakeGarden(look = { ...calm, sun: { y: 0.5 } }) {
  const [site] = withWashing();
  const structures = [];
  const life = createHouseLife([site], [], { look, wake: () => { site.structure = site.create(); site.isAwake = true; structures.push(site.structure); } });
  const physics = createPhysics(structures);
  const feet = new THREE.Vector3(site.x, site.y, site.z);
  const play = (seconds, watch = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 60) { updateStructures(structures, 1 / 60); physics.update(1 / 60); life.update(1 / 60, feet); watch(); }
  };
  const washing = () => site.structure.pieces.filter((p) => p.lives.isWashing);
  return { site, look, life, play, washing, structures };
}

test('a blast tears washing off; it flies, comes down, and hangs on its line again the next morning', () => {
  const { site, look, life, play, washing, structures } = wakeGarden();
  const line = life.homes[0].asleep.pieces.find((p) => p.lives.isWashing).position.clone();
  life.hit(line.clone().add(new THREE.Vector3(1, -1, 1)), 3);
  assert.ok(site.isAwake, 'the garden woke up');
  const torn = washing().filter((p) => p.state === 'loose');
  assert.ok(torn.length > 0);
  let highest = -Infinity;
  play(2.5, () => { highest = Math.max(highest, ...torn.map((p) => p.position.y)); });
  assert.ok(highest > line.y + 1, `it only rose to ${highest - line.y} m over the line`);
  play(12);
  assert.ok(torn.every((p) => p.position.y < line.y - 0.5), 'it has come down');
  assert.ok(torn.some((p) => Math.hypot(p.position.x - p.home.position.x, p.position.z - p.home.position.z) > 2), 'somewhere else');
  look.sun.y = -0.4;
  play(1);
  assert.ok(torn.every((p) => p.state !== 'solid'), 'not at night');
  look.sun.y = 0.12;
  play(4);
  assert.ok(torn.every((p) => p.state === 'solid'));
  explode(structures, torn[0].position.clone(), 1.5, 8, true);
  assert.ok(torn.some((p) => p.burning > 0), 'washing burns');
});

test('a heavy storm tears washing off by itself, rain does not', () => {
  for (const [storm, isTorn] of [[0, false], [1, true]]) {
    const { site, life, play, washing } = wakeGarden({ ...calm, rain: 1, storm });
    life.homes[0].site.isAwake = true;
    site.structure = site.create();
    play(40);
    assert.equal(washing().some((p) => p.state !== 'solid'), isTorn, `storm ${storm}`);
  }
});
