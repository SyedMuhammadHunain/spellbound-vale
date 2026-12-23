import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWeather } from '../src/weather.js';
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

test('the world gets wet, she and her hand do not', () => {
  const shaderOf = (material) => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <lights_toon_fragment>' };
    material.onBeforeCompile(shader);
    return shader.fragmentShader;
  };
  assert.ok(!shaderOf(createPaint({})).includes('wet'), 'plain paint: her clothes, her hand, her broom');
  const foliage = createFoliage({}, { time: {}, storm: {} }, false);
  for (const name of ['solid', 'leaves', 'fir', 'pane']) assert.ok(shaderOf(foliage[name]).includes('wet'), name);
  assert.equal(typeof weathered, 'function');
});
