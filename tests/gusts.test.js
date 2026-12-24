import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, swayOf } from '../src/debris.js';
import { createFallingLeaves } from '../src/falling-leaves.js';
import { forestSites } from '../src/forest.js';
import { createFoliage } from '../src/foliage.js';
import { stormAt, windAt } from '../src/girl-clothes.js';
import { groundHeight, PONDS, waterHeight } from '../src/ground.js';
import { createGusts } from '../src/gusts.js';
import { createLying } from '../src/lying.js';
import { gustPower, LEAN } from '../src/storm.js';
import { updateWaves, waveHeight } from '../src/waves.js';

const calm = new THREE.Vector4(0, 0, 0, 0);
const gale = new THREE.Vector4(0, 0, 1, 0); // the third number is the wind of the weather
const tree = { kind: 'tree', center: new THREE.Vector3(40, 0, 10) };
const top = createPiece({ shape: 'box', position: new THREE.Vector3(40, 9, 10), scale: new THREE.Vector3(1, 1, 1), color: '#fff' });

test('trees lean with the storm and swing, by the same numbers asleep and awake', () => {
  let [least, most] = [Infinity, 0];
  for (let t = 0; t < 40; t += 0.1) {
    const along = swayOf(top, tree, t, gale).x;
    const without = swayOf(top, tree, t, calm).x;
    least = Math.min(least, along - without);
    most = Math.max(most, along - without);
  }
  assert.ok(least > 0.1 && most > least * 1.8 && most < 2.5, `${least} to ${most}`);
  const shader = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '' };
  createFoliage({}, { time: {}, storm: {} }, true).solid.onBeforeCompile(shader);
  for (const number of Object.values(LEAN)) assert.ok(shader.vertexShader.includes(number.toFixed(3)), `${number}`);
});

test('gusts come and go, and in snow the wind is light', () => {
  const powers = Array.from({ length: 600 }, (_, i) => gustPower(1, i / 10));
  assert.ok(Math.min(...powers) > 0.3 && Math.max(...powers) <= 1 && Math.max(...powers) > 0.9);
  assert.equal(gustPower(0, 5), 0);
  assert.ok(gustPower(0.33, 5) < 0.34);
});

test('waves get higher in a storm, up to about 40 cm, and no jump', () => {
  const lake = PONDS[3];
  const highest = () => {
    let most = 0;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) most = Math.max(most, waveHeight(lake, lake.x - 10 + i / 2, lake.z - 10 + j / 2) - waterHeight(lake));
    return most;
  };
  const settle = (sky) => { for (let t = 0; t < 90; t += 0.1) updateWaves(0.1, 0, sky); };
  settle({ rain: 1 });
  const rain = highest();
  updateWaves(1 / 60, 0, { rain: 1, storm: 1 });
  assert.ok(highest() < rain + 0.01);
  settle({ rain: 1, storm: 1 });
  assert.ok(highest() > rain * 1.3 && highest() < 0.5, `${rain} ${highest()}`);
  settle({});
});

test('many leaves fly past in a storm, never more than 200, and lying ones are blown up again', () => {
  const sites = forestSites();
  const site = sites.find(({ look }) => look === 'oak') ?? sites[0];
  const feet = new THREE.Vector3(site.x, site.y, site.z);
  const count = (storm) => {
    const falling = createFallingLeaves(sites);
    let most = 0;
    for (let t = 0; t < 12; t += 0.05) { falling.update(0.05, feet, new THREE.Vector3(), storm); most = Math.max(most, falling.leaves.length); }
    return { most, blown: Math.max(...falling.leaves.map(({ velocity }) => velocity.x)) };
  };
  const [quiet, loud] = [count(calm), count(gale)];
  assert.ok(loud.most > quiet.most * 2 && loud.most <= 200, `${quiet.most} ${loud.most}`);
  assert.ok(loud.blown > 3, `${loud.blown}`);
});

test('she feels the storm of the weather, but not the light wind of snow', () => {
  const place = new THREE.Vector3(300, 0, 0);
  assert.ok(stormAt(place, { storm: gale }) > 0.35);
  assert.ok(stormAt(place, { storm: new THREE.Vector4(0, 0, 0.33, 0) }) < 0.12);
  assert.equal(stormAt(place, { storm: calm }), 0);
  const push = new THREE.Vector3();
  assert.ok(windAt(place, { time: 1, storm: gale }, push).length() > windAt(place, { time: 1, storm: calm }, new THREE.Vector3()).length() * 1.5);
});

test('loose fruit near her rolls with the gusts; what is held, far away or burning stays', () => {
  const structures = [];
  const lying = createLying(structures, 40, () => {});
  const at = (x) => {
    const piece = createPiece({ shape: 'fruit', position: new THREE.Vector3(x, groundHeight(x, 0), 0), scale: new THREE.Vector3(0.2, 0.2, 0.2), color: '#f00' });
    piece.state = 'resting';
    lying.add(piece);
    return piece;
  };
  const [near, far, held] = [at(2), at(90), at(3)];
  held.state = 'held';
  const gusts = createGusts([lying.list]);
  for (let t = 0; t < 20; t += 0.1) gusts.update(0.1, new THREE.Vector3(), calm);
  assert.equal(near.state, 'resting');
  for (let t = 0; t < 20; t += 0.1) gusts.update(0.1, new THREE.Vector3(), gale);
  assert.deepEqual([near.state, far.state, held.state], ['loose', 'resting', 'held']);
  assert.ok(near.velocity.x > 0.5 && near.velocity.length() < 5);
});
