// Ice holds still what lives in houses and in the town, and lets it go on softly.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTownLife } from '../src/clock.js';
import { DAY_LENGTH, NIGHT_FROM } from '../src/day.js';
import { freeze, updateStructures } from '../src/debris.js';
import { gardenSites } from '../src/house-gardens.js';
import { createHouseLife } from '../src/house-life.js';
import { updateMotion } from '../src/motion.js';
import { townSites } from '../src/town.js';

const DT = 0.05;
const wake = (site) => Object.assign(site, { isAwake: true, structure: site.create() });
const ice = (structure, seconds) => structure.pieces.forEach((piece) => freeze(piece, seconds));

test('frozen washing hangs still even in a storm, is not torn off, and thaws without a jump', () => {
  const site = wake(gardenSites().find((s) => s.create().pieces.some((p) => p.lives.isWashing)));
  const life = createHouseLife([site], [], { look: { sun: { y: 0.5 }, rain: 1, snow: 0, storm: 1 } });
  const cloths = site.structure.pieces.filter((p) => p.lives?.part === 'cloth');
  const feet = new THREE.Vector3(site.x, site.y, site.z);
  const step = () => { updateStructures([site.structure], DT, 0, () => {}); life.update(DT, feet); };
  step();
  ice(site.structure, 5);
  step();
  const before = cloths.map((p) => p.rotation.clone());
  for (let t = 0; t < 4; t += DT) step();
  cloths.forEach((p, i) => {
    assert.equal(p.state, 'solid');
    assert.ok(p.rotation.angleTo(before[i]) < 1e-6);
  });
  let quickest = 0;
  let moved = 0;
  for (let t = 0; t < 4; t += DT) {
    const last = cloths.map((p) => p.rotation.clone());
    step();
    cloths.forEach((p, i) => {
      if (p.state !== 'solid') return;
      quickest = Math.max(quickest, p.rotation.angleTo(last[i]));
      moved = Math.max(moved, p.rotation.angleTo(before[i]));
    });
  }
  assert.ok(moved > 0.1, 'it moves again');
  assert.ok(quickest < 0.35, `jumps ${quickest}`);
});

for (const [kind, motion] of [['clockTower', 'telling'], ['mill', 'wheeling']]) {
  test(`frozen, the moving parts of the ${kind} stand still, and go on from there`, () => {
    const site = wake(townSites().find((s) => s.motion === motion));
    const life = createTownLife([site]);
    let clock = NIGHT_FROM / 2;
    const step = () => {
      clock = (clock + DT) % DAY_LENGTH;
      updateStructures([site.structure], DT, 0, () => {});
      life.update(DT, { clock, feet: new THREE.Vector3(), storm: { x: 0, y: 0, z: 0, w: 0 } });
      updateMotion([site], DT);
    };
    for (let t = 0; t < 9; t += DT) step();
    const before = { ...site.angles };
    ice(site.structure, 5);
    for (let t = 0; t < 4; t += DT) step();
    for (const name in before) assert.ok(Math.abs(site.angles[name] - before[name]) < 1e-6, name);
    for (let t = 0; t < 4; t += DT) {
      const last = { ...site.angles };
      step();
      for (const name in last) {
        const turned = Math.abs(((site.angles[name] - last[name] + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
        assert.ok(turned < 0.3, `${name} jumps ${turned}`);
      }
    }
  });
}
