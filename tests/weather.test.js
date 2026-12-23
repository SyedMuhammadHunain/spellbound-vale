import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWeather } from '../src/weather.js';
import { LAND_CELL, LAND_SIZE } from '../src/ground.js';
import { createLandMap, MAP_SIZE } from '../src/land.js';
import { createPaint, weathered } from '../src/paint.js';
import { createFoliage } from '../src/foliage.js';

const look = (changes) => ({ rain: 0, snow: 0, cloud: new THREE.Color('#fff'), low: new THREE.Color('#fff'), ...changes });
const eyes = new THREE.Vector3(3, 40, 5);

test('rain is there in the first picture, behind the menu, and then only when it rains', () => {
  const scene = new THREE.Scene();
  const weather = createWeather(scene, {}, () => false);
  const shown = () => scene.children.filter((mesh) => mesh.visible).length;
  weather.update(1 / 60, eyes, look());
  assert.equal(shown(), scene.children.length, 'the graphics card prepares it once');
  weather.update(1 / 60, eyes, look());
  assert.equal(shown(), 0);
  weather.update(1 / 60, eyes, look({ rain: 0.5 }));
  assert.ok(shown() > 0);
  assert.ok(scene.children.length <= 3, 'one drawing call for each kind');
  const rain = shown();
  weather.update(1 / 60, eyes, look({ snow: 1 }));
  assert.equal(shown(), scene.children.length - rain, 'flakes instead of drops');
});

test('under a roof it stops falling close to her', () => {
  const scene = new THREE.Scene();
  let isUnderRoof = false;
  const weather = createWeather(scene, {}, () => isUnderRoof);
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.02) weather.update(0.02, eyes, look({ rain: 1 })); };
  run(1);
  assert.equal(weather.dryRadius, 0);
  isUnderRoof = true;
  run(1);
  assert.ok(weather.dryRadius > 3);
  isUnderRoof = false;
  run(2);
  assert.ok(weather.dryRadius < 0.1);
});

test('the world gets wet and white, she and her hand do not', () => {
  const shaderOf = (material) => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <lights_toon_fragment>' };
    material.onBeforeCompile(shader);
    return shader.fragmentShader;
  };
  for (const word of ['wet', 'white']) assert.ok(!shaderOf(createPaint({})).includes(word), 'plain paint: her clothes, her hand, her broom');
  const foliage = createFoliage({}, { time: {}, storm: {} }, false);
  for (const name of ['solid', 'leaves', 'fir', 'pane']) {
    const code = shaderOf(foliage[name]);
    assert.ok(code.includes('wet') && code.includes('snowMap'), name);
  }
  assert.equal(typeof weathered, 'function');
});

test('land under trees gets white later than roofs and open land', () => {
  const { heights, crowns } = createLandMap();
  assert.equal(crowns.length, heights.length);
  const at = (x, z) => crowns[Math.round((z + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + Math.round((x + LAND_SIZE / 2) / LAND_CELL)];
  assert.ok(at(-285, 85) > 0.9 && at(0, 10) === 0, `${at(-285, 85)} ${at(0, 10)}`);

  const codeOf = (options) => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <lights_toon_fragment>' };
    weathered(shader, options);
    return shader.fragmentShader;
  };
  assert.ok(!codeOf().includes('heightMap'), 'roofs, stones and crowns know nothing of it');
  for (const options of [{ hasPuddles: true }, { isGrass: true }]) assert.ok(codeOf(options).includes('heightMap'));
});
