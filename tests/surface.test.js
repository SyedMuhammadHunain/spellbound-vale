// What things are made of: every piece knows it, and it looks the same asleep, awake and broken.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPieceRenderer, explode, rebuild, updateStructures } from '../src/debris.js';
import { createHouseLife } from '../src/house-life.js';
import { createShapeGeometry } from '../src/shapes.js';
import { drawnScale, MATTERS } from '../src/surface.js';
import { createPlant } from '../src/trees.js';
import { createVillageView } from '../src/village-view.js';
import { villageSites } from '../src/villages.js';

const sites = villageSites();
const siteOf = (kind) => sites.find((s) => s.kind === kind);
const nameOf = (piece) => MATTERS[Math.floor(piece.matter)];
const namesIn = (kind) => new Set(siteOf(kind).create().pieces.map(nameOf));
const materials = Object.fromEntries(['solid', 'leaves', 'fir', 'pane'].map((n) => [n, new THREE.MeshBasicMaterial()]));

test('buildings are made of wood, stone, plaster and tiles, cloth and hay are not', () => {
  for (const [kind, ...wanted] of [['farmhouse', 'wood', 'plaster', 'tiles', 'stone'], ['stoneHouse', 'stone', 'tiles', 'wood'], ['cabin', 'round', 'tiles'], ['windmill', 'plaster', 'stone', 'tiles', 'plain']]) {
    for (const name of wanted) assert.ok(namesIn(kind).has(name), `${kind}: ${name}`);
  }
  assert.deepEqual([...namesIn('haystack')], ['plain']);
});

test('trunks have bark, stones are rock', () => {
  const plant = (look) => createPlant({ look, x: 0, y: 0, z: 0, size: 1, angle: 0 }).pieces.filter((p) => !p.leaf);
  assert.ok(plant('oak').every((p) => nameOf(p) === 'bark'));
  assert.ok(plant('boulder0').every((p) => nameOf(p) === 'rock'));
});

test('a piece is made of the same after breaking and healing', () => {
  const house = siteOf('farmhouse').create();
  const before = house.pieces.map((p) => p.matter);
  explode([house], house.center, 6, 10, true);
  assert.deepEqual(house.pieces.map((p) => p.matter), before);
  rebuild(house);
  for (let t = 0; t < 6; t += 0.05) updateStructures([house], 0.05);
  assert.deepEqual(house.pieces.map((p) => p.matter), before);
});

test('asleep and awake, the shader is told the same about every piece', () => {
  const site = siteOf('stoneHouse');
  const scene = new THREE.Scene();
  createVillageView(scene, [site], materials);
  const joined = scene.children.filter((m) => m.geometry.attributes.matter);
  const { pieces: all, center } = site.create();
  const pieces = all.filter((p) => !p.lives);
  const awake = new THREE.Scene();
  createPieceRenderer(awake, materials).draw([{ kind: 'house', pieces, center }], { time: 0, storm: new THREE.Vector4() });
  const told = (list) => [...new Set(list.map((v) => v.toFixed(3)))].sort();
  const asleepNumbers = joined.flatMap((m) => [...m.geometry.attributes.matter.array]);
  const awakeNumbers = awake.children.filter((m) => m.geometry.attributes.matter).flatMap((m) => [...m.geometry.attributes.matter.array.slice(0, m.count)]);
  assert.deepEqual(told(asleepNumbers), told(awakeNumbers));
  const sizes = joined.flatMap((m) => [...m.geometry.attributes.size.array]);
  const drawn = pieces.filter((p) => p.shape !== 'pane').flatMap((p) => drawnScale(p.scale, false, new THREE.Vector3()).toArray());
  assert.deepEqual(told(sizes), told(drawn));
  // What lives is drawn by one renderer, asleep and awake. It only has to get the same pieces.
  const [living] = createHouseLife([site], []).asleep;
  assert.deepEqual(living.pieces.map((p) => [p.shape, p.matter, ...p.scale.toArray()]), all.filter((p) => p.lives).map((p) => [p.shape, p.matter, ...p.scale.toArray()]));
});

test('more pieces of one shape than there is room for keep what they are made of', () => {
  const scene = new THREE.Scene();
  const pieces = sites.filter((s) => s.isBuilding).slice(0, 6).flatMap((s) => s.create().pieces).filter((p) => p.shape === 'box');
  assert.ok(pieces.length > 600);
  createPieceRenderer(scene, materials).draw([{ kind: 'house', pieces, center: new THREE.Vector3() }], { time: 0, storm: new THREE.Vector4() });
  const { matter } = scene.children.at(-1).geometry.attributes;
  for (const p of pieces) assert.ok(Math.abs(matter.array[p.index] - p.matter) < 1e-5);
});

test('neighbours in a wall are drawn without a gap, but stay as large as they are', () => {
  const { pieces } = siteOf('farmhouse').create();
  const wall = pieces.filter((p) => nameOf(p) === 'plaster');
  for (const p of wall) {
    const drawn = drawnScale(p.scale, false, new THREE.Vector3());
    assert.ok(drawn.y >= 0.9 && drawn.x > p.scale.x + 0.005 && drawn.x < p.scale.x + 0.03);
    assert.ok(p.scale.equals(p.home.scale));
  }
});

test('plaster walls are one smooth colour', () => {
  const colors = siteOf('farmhouse').create().pieces.filter((p) => nameOf(p) === 'plaster').map((p) => p.color.getHexString());
  assert.equal(new Set(colors).size, 1);
});

test('solid shapes know where each corner lies, pictures of leaves do not need to', () => {
  const { inside, size, position } = createShapeGeometry('box').attributes;
  assert.deepEqual([...inside.array], [...position.array]);
  assert.ok(size.array.every((v) => v === 1));
  assert.equal(createShapeGeometry('leaves').attributes.inside, undefined);
});

test('the ends of the logs of a sleeping cabin are closed', () => {
  const site = siteOf('cabin');
  const scene = new THREE.Scene();
  createVillageView(scene, [site], materials);
  const drawn = scene.children.filter((m) => m.geometry.attributes.matter).reduce((sum, m) => sum + m.geometry.attributes.position.count, 0);
  const wanted = site.create().pieces.filter((p) => p.shape !== 'pane' && !p.lives).reduce((sum, p) => sum + createShapeGeometry(p.shape).attributes.position.count, 0);
  assert.equal(drawn, wanted);
});
