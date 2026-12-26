import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRegionLoader, GOES_AT } from '../src/region-loader.js';
import { FLOORS } from '../src/ground.js';
import { createSleepers } from '../src/sleepers.js';
import { plantedTree } from '../src/forest.js';
import testRegion from './region-test.js';

const material = () => Object.assign(new THREE.MeshBasicMaterial(), { shadow: new THREE.MeshDepthMaterial() });
const materials = Object.fromEntries(['solid', 'pane', 'leaves', 'fir', 'frond', 'shroom', 'glow'].map((name) => [name, material()]));
const tick = () => new Promise(setImmediate);

function game(regions = [testRegion], { fighting = { is: false } } = {}) {
  FLOORS.clear();
  const scene = new THREE.Scene();
  const structures = [];
  const sleepers = createSleepers(structures, []);
  const people = { list: [], join(p) { this.list.push(p); return p; }, leave(id) { this.list = this.list.filter((p) => p.id !== id); } };
  const happened = [];
  const made = new Set();
  const gone = new Set();
  const loader = createRegionLoader({ regions, scene, sleepers, structures, people, materials, forestMaterials: materials, kit: { quests: { happened: (e) => happened.push(e) } }, isFighting: () => fighting.is });
  const camera = new THREE.PerspectiveCamera();
  const feet = new THREE.Vector3();
  const count = () => {
    let objects = 0;
    scene.traverse((part) => {
      objects++;
      if (part.geometry && !made.has(part.geometry)) {
        made.add(part.geometry);
        part.geometry.addEventListener('dispose', () => gone.add(part.geometry));
      }
    });
    return { objects, structures: structures.length, geometries: made.size - gone.size, people: people.list.length, floors: FLOORS.size };
  };
  async function go(x, z, pictures = 200) {
    feet.set(x, 0, z);
    for (let i = 0; i < pictures; i++) {
      loader.update(1 / 60, { feet, velocity: new THREE.Vector3(), camera });
      sleepers.update(1 / 60, feet);
      loader.draw(camera);
      await tick();
    }
  }
  return { scene, structures, sleepers, loader, people, happened, fighting, count, go, feet };
}
const { x, z, r } = testRegion;
const FAR = x + r + GOES_AT + 20;

test('a region comes as she draws near, and after five times nothing of it is left behind', async () => {
  const g = game();
  await g.go(FAR, z, 3);
  assert.equal(g.loader.states['test-land'], 'away');
  const before = g.count();
  let here;
  for (let i = 0; i < 5; i++) {
    await g.go(x + r + 140, z);
    assert.ok(g.loader.isHere('test-land'));
    here ??= g.count();
    assert.deepEqual(g.count(), here, `time ${i}`);
    await g.go(x + 30, z, 40); // a hut wakes
    assert.ok(g.structures.length > 0);
    await g.go(FAR, z, 3);
    assert.deepEqual(g.count(), before, `time ${i}`);
    assert.equal(g.sleepers.awake, 0);
  }
  assert.ok(here.objects > before.objects && here.floors === 1 && here.people === 1);
});

test('all sleeping huts of one material are one shape, and a woken one is taken out of it', async () => {
  const g = game();
  await g.go(x + 100, z);
  const meshes = () => { const found = []; g.scene.traverse((part) => { if (part.isInstancedMesh) found.push(part); }); return found; };
  assert.equal(meshes().length, 1);
  const zeros = () => { const a = meshes()[0].geometry.attributes.position.array; return a.filter((v) => v === 0).length; };
  const before = zeros();
  g.sleepers.wakeNear(new THREE.Vector3(x, g.structures[0]?.center.y ?? 0, z), 60);
  g.sleepers.wakeWhere((middle) => Math.hypot(middle.x - x, middle.z - z) < 60);
  g.loader.draw();
  assert.ok(zeros() > before + 100);
  assert.equal(g.structures.length, 12);
});

test('at the fastest flight it is there before she reaches its edge, built over many pictures', async () => {
  const g = game();
  let pictures = 0;
  let edge = 180;
  while (edge > 0 && !g.loader.isHere('test-land')) {
    edge -= 40 / 60;
    await g.go(x + r + edge, z, 1);
    pictures++;
  }
  assert.ok(edge > 60, `${edge}`);
  assert.ok(pictures > 3);
});

test('it is never put away during a fight in it', async () => {
  const g = game();
  await g.go(x, z);
  g.fighting.is = true;
  await g.go(x + r + 50, z, 2);
  await g.go(FAR, z, 2);
  assert.ok(!g.loader.isHere('test-land'), 'she is far, so that fight is not in it');
  await g.go(x, z);
  await g.go(x + r + 55, z, 2);
  assert.ok(g.loader.isHere('test-land'));
});

test('no region farther off comes in the midst of a fight, which would stop the picture; it comes when the fight is over', async () => {
  const g = game();
  g.fighting.is = true;
  await g.go(x + r + 140, z, 60);
  assert.equal(g.loader.states['test-land'], 'away');
  g.fighting.is = false;
  await g.go(x + r + 140, z, 2);
  assert.notEqual(g.loader.states['test-land'], 'away');
  g.fighting.is = true; // one that is half built waits too
  await g.go(x + r + 140, z, 60);
  assert.ok(!g.loader.isHere('test-land'));
  let isThere = false;
  g.loader.load('test-land').then(() => { isThere = true; });
  await g.go(x + r + 140, z);
  assert.ok(isThere, 'one asked for by name comes all the same');
  g.loader.release('test-land');
});

test('at most two are here; one asked for by name comes from anywhere; one that stays always is there from the start', async () => {
  const region = (id, at, more = {}) => ({ id, x: at, z: 0, r: 10, content: async () => ({ build: () => ({}) }), ...more });
  const g = game([region('a', 0), region('b', 20), region('c', 60), region('d', 5000, { content: async () => ({ build: async () => ({}) }) }), region('e', 9000, { content: undefined, always: async () => ({ build: () => ({}) }) })]);
  await g.go(0, 0, 20);
  assert.deepEqual(g.loader.states, { a: 'here', b: 'here', c: 'away', d: 'away', 'e+': 'here' });
  let isThere = false;
  g.loader.load('d').then(() => { isThere = true; });
  await g.go(0, 0, 20);
  assert.ok(isThere && g.loader.isHere('d'));
  g.loader.release('d');
  await g.go(0, 0, 3);
  assert.ok(!g.loader.isHere('d') && g.loader.isHere('b'));
});

test('what the content says reaches the game: E, the golden light, her magic, plants and floors', async () => {
  const g = game([{ ...testRegion, content: async () => ({ build: (kit) => {
    kit.plants([plantedTree('oak', x, z + 40, 1, 2)]);
    kit.floor({ x, z, r: 3, y: 90 });
    return { hear: (point) => g.happened.push(point), placeOf: () => ({ x: 1, z: 2 }), things: [{ isNear: () => true, use: () => g.happened.push('used'), words: 'E' }] };
  } }) }]);
  await g.go(x, z);
  assert.equal(FLOORS.size, 2);
  assert.ok(g.loader.thing.isNear(g.feet));
  assert.equal(g.loader.thing.words, 'E');
  g.loader.thing.use();
  g.loader.hear(g.feet, 3);
  assert.equal(g.happened.length, 2);
  assert.deepEqual(g.loader.placeOf('x', g.feet), { x: 1, z: 2 });
  await g.go(FAR, z, 2);
  assert.equal(FLOORS.size, 0);
  assert.equal(g.loader.thing.isNear(g.feet), false);
});

test('the air of a region colours the light near it, and not far from it', () => {
  const g = game();
  const look = () => ({ ...Object.fromEntries(['light', 'above', 'below', 'low', 'middle', 'high', 'cloud'].map((n) => [n, new THREE.Color('#8899aa')])), haze: 1, power: 1 });
  for (const [at, changes] of [[x, true], [FAR, false]]) {
    g.loader.update(1 / 60, { feet: new THREE.Vector3(at, 0, z), velocity: new THREE.Vector3(), camera: null });
    const own = look();
    g.loader.shade(own);
    assert.equal(own.haze > 1, changes);
    assert.equal(own.light.getHexString() !== '8899aa', changes);
  }
});
