import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { canalSites } from '../src/canal.js';
import { groundHeight, PONDS, riverAt, waterAt, waterHeight } from '../src/ground.js';
import { createLilies } from '../src/lilies.js';
import { villageSites } from '../src/villages.js';
import { updateWaves, waveHeight } from '../src/waves.js';

const DT = 1 / 60;
const sites = [...villageSites(), ...canalSites()];
const calm = new THREE.Vector4(0, 0, 0, 0);
const far = new THREE.Vector3(0, 0, 0);
const setup = () => {
  const lilies = createLilies(sites);
  const run = (seconds, { feet = far, storm = calm, look = { windows: 0 } } = {}) => {
    for (let t = 0; t < seconds; t += DT) lilies.update(DT, feet, storm, look);
  };
  return { lilies, run };
};
const isOnCanal = ({ x, z }) => Boolean(waterAt(x, z)?.isBuilt);

test('lilies lie on ponds, lakes and in the canal, all on water, and none on another', () => {
  const { list } = setup().lilies;
  assert.ok(list.length > 100 && list.length < 420, `${list.length}`);
  assert.ok(list.filter(isOnCanal).length > 15);
  for (const pond of PONDS.filter((p) => !p.level)) assert.ok(list.some((l) => waterAt(l.x, l.z) === pond), `none on the pond at ${pond.x}, ${pond.z}`);
  assert.ok(!list.some((l) => waterAt(l.x, l.z) === PONDS.at(-1)), 'not below the waterfall');
  for (const l of list) {
    const water = waterAt(l.x, l.z);
    assert.ok(water && waterHeight(water) - groundHeight(l.x, l.z) > 0.15, `dry at ${l.x}, ${l.z}`);
    for (const o of list) assert.ok(o === l || Math.hypot(o.x - l.x, o.z - l.z) > (o.size + l.size) * 0.85);
    for (const s of sites) if (s.kind !== 'canalEdge') assert.ok(Math.hypot(s.x - l.x, s.z - l.z) > s.reach, `in ${s.kind}`);
  }
  const flowers = list.filter((l) => l.flower);
  assert.ok(flowers.length > list.length * 0.25 && new Set(flowers.map((l) => l.flower)).size >= 3);
});

test('they ride on the waves that are seen', () => {
  const { lilies, run } = setup();
  const lily = lilies.list.find((l) => waterAt(l.x, l.z) === PONDS[4]);
  updateWaves(DT, 7, { rain: 1 });
  run(DT, { feet: new THREE.Vector3(lily.x + 10, 0, lily.z) });
  const { x, y, z } = lily.position;
  assert.ok(Math.abs(y - waveHeight(PONDS[4], x, z)) < 0.06);
});

test('she pushes them aside when she wades, and they come back', () => {
  const { lilies, run } = setup();
  for (const lily of [lilies.list.find(isOnCanal), lilies.list.find((l) => waterAt(l.x, l.z) === PONDS[4])]) {
    const feet = new THREE.Vector3(lily.x + 0.1, groundHeight(lily.x, lily.z), lily.z);
    run(1.5, { feet });
    assert.ok(Math.hypot(lily.position.x - feet.x, lily.position.z - feet.z) > 0.6, 'it lies in her');
    assert.ok(Math.hypot(lily.position.x - lily.x, lily.position.z - lily.z) < 2, 'it tore off its stem');
    run(12);
    assert.ok(Math.hypot(lily.position.x - lily.x, lily.position.z - lily.z) < 0.1);
  }
});

test('a blast and a whirlwind move them; she does not when she flies high above', () => {
  const { lilies, run } = setup();
  const lily = lilies.list.find((l) => waterAt(l.x, l.z) === PONDS[4]);
  const away = () => Math.hypot(lily.position.x - lily.x, lily.position.z - lily.z);
  run(1, { feet: new THREE.Vector3(lily.x, 60, lily.z) });
  assert.ok(away() < 0.02);
  lilies.blow({ x: lily.x + 2, z: lily.z }, 4);
  run(0.4);
  assert.ok(away() > 0.3 && lily.position.x < lily.x);
  run(12);
  run(1, { storm: new THREE.Vector4(lily.x + 3, lily.z, 0, 1) });
  assert.ok(away() > 0.2);
});

test('the flowers close softly at night and open in the morning, in rain too', () => {
  const { lilies, run } = setup();
  run(20);
  assert.ok(lilies.open.value > 0.95);
  const before = lilies.open.value;
  run(DT, { look: { windows: 1 } });
  assert.ok(before - lilies.open.value < 0.02);
  run(30, { look: { windows: 1, stars: 0 } });
  assert.ok(lilies.open.value < 0.05);
  run(30, { look: { windows: 0 } });
  assert.ok(lilies.open.value > 0.95);
});
