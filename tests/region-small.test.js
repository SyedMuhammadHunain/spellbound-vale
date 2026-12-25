import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REGIONS, checkRegion } from '../src/region-list.js';
import testRegion from './region-test.js';

const way = [{ x: 60, z: 190 }, { x: 90, z: 182 }, { x: 118, z: 196 }];
REGIONS.push({ ...testRegion, path: way });
const { FLOORS, groundHeight, duneAt } = await import('../src/ground.js');
const { pathDistance, pathAt } = await import('../src/paths.js');
const { groundColor } = await import('../src/land.js');
const { createPhysics } = await import('../src/physics.js');
const { createSpells } = await import('../src/spells.js');
const { createTower } = await import('../src/buildings.js');

test('the path of a region joins the paths of the world', () => {
  assert.deepEqual(checkRegion({ ...testRegion, path: way }), []);
  assert.ok(checkRegion({ ...testRegion, path: [{ x: 1, z: 2 }] }).some((w) => w.includes('path')));
  for (const { x, z } of way) {
    assert.ok(pathDistance(x, z) < 0.5, `${x} ${z}: ${pathDistance(x, z)}`);
    assert.ok(pathAt(x, z) > 0.9);
  }
});

test('the crests of the dunes are lighter than the hollows', () => {
  let low = null;
  let high = null;
  for (let x = 90; x < 150; x += 1) {
    for (let z = 120; z < 180; z += 1) {
      const d = duneAt(x, z);
      if (pathDistance(x, z) < 4) continue;
      if (!low || d < low.d) low = { x, z, d };
      if (!high || d > high.d) high = { x, z, d };
    }
  }
  const light = ({ x, z }) => groundColor(x, z, 5).getHSL({}).l;
  assert.ok(light(high) - light(low) > 0.04, `${light(high)} ${light(low)}`);
});

test('she lands softly on a floor in the air', () => {
  FLOORS.clear();
  const [x, z] = [0, 8];
  const top = groundHeight(x, z) + 20;
  FLOORS.add({ x, z, r: 5, y: top });
  const physics = createPhysics([]);
  assert.ok(Math.abs(physics.heightOver({ x, y: top + 6, z }) - 6) < 1e-6);
  assert.ok(Math.abs(physics.heightOver({ x, y: top - 8, z }) - 12) < 1e-6, 'under it, the floor is not there');
  FLOORS.clear();
});

const nothing = () => {};
const effects = new Proxy({ mark: () => [], fireball: () => ({ fly: nothing, end: nothing }) }, { get: (own, name) => own[name] ?? nothing });

function game() {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, groundHeight(0, 8) + 1.75, 8);
  const tower = createTower(0, -6, '#d1493f');
  const world = { structures: [tower], burnPlants: nothing, regrowPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, cutPlants: nothing, sleepers: { asleepNear: () => [], wake: nothing, wakeNear: nothing, wakeWhere: nothing } };
  const heard = [];
  const spells = createSpells({ camera, aimStart: (p) => p.copy(camera.position), world, effects, hand: { palm: camera, fingertip: camera }, onReach: (point, radius, spell) => heard.push({ point: point.clone(), radius, spell }) });
  return { camera, spells, heard };
}

test('telekinesis is heard where she aims, also when nothing there can be lifted', () => {
  const { camera, spells, heard } = game();
  camera.lookAt(10, groundHeight(10, 20), 20);
  camera.updateMatrixWorld();
  spells.cast('telekinesis');
  assert.equal(heard.length, 1);
  assert.equal(heard[0].spell, 'telekinesis');
  assert.ok(Math.hypot(heard[0].point.x - 10, heard[0].point.z - 20) < 2, `${heard[0].point.toArray()}`);
});

test('a slash is heard along its line, at what she cuts or looks at', () => {
  const { camera, spells, heard } = game();
  const at = new THREE.Vector3(10, groundHeight(10, 20), 20);
  camera.lookAt(at);
  camera.updateMatrixWorld();
  const side = new THREE.Vector3().crossVectors(at.clone().sub(camera.position), new THREE.Vector3(0, 1, 0)).setLength(3);
  spells.slash(at.clone().sub(side), at.clone().add(side));
  for (let i = 0; i < 100; i++) spells.update(1 / 30, i / 30);
  assert.equal(heard.length, 1);
  assert.equal(heard[0].spell, 'slash');
  assert.ok(heard[0].point.distanceTo(at) < 2.5, `${heard[0].point.distanceTo(at)}`);
  assert.ok(heard[0].radius > 2 && heard[0].radius < 4, `${heard[0].radius}`);
});
