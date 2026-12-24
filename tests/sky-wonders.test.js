import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { beautiesOf, createSkyEvents } from '../src/sky-events.js';
import { createWonders, RAINBOW, WONDERS } from '../src/sky-wonders.js';
import { createFarShape } from '../src/far-shape.js';
import { PEAKS } from '../src/mountains.js';

const look = { windows: 0, stars: 0, cover: 0, rain: 0, snow: 0, storm: 0, fog: 0, white: 0, sun: new THREE.Vector3(-0.35, 0.55, -0.75), light: new THREE.Color('#fff1d0'), power: 2.4 };

test('the rainbow rises above the mountains and is seen without looking up; the second one lies around it', () => {
  const events = createSkyEvents();
  events.update(0.1, look, 0, 255);
  const middle = Math.asin(events.rainbowAt.y);
  const top = middle + RAINBOW.first;
  const mountains = Math.max(...PEAKS.map((peak) => Math.atan2(peak.height, Math.hypot(peak.x, peak.z))));
  assert.ok(top > mountains * 2 && top < 0.6, `${top}`);
  assert.ok(RAINBOW.second > RAINBOW.first + RAINBOW.wide * 2);
});

test('each wonder costs nothing while it is not there', () => {
  const wonders = createWonders();
  const events = createSkyEvents();
  events.update(0.1, look, 0, 255);
  wonders.update(0.1, events, look);
  const { uniforms } = wonders;
  assert.equal(uniforms.rainbow.value.w, 0);
  assert.equal(uniforms.lights.value, 0);
  assert.equal(uniforms.tear.value.w, 0);
  assert.equal(uniforms.rays.value, 0);
  // Every one of them stands behind an if in the shader.
  for (const name of ['rainbow.w', 'lights', 'tear.w', 'rays', 'halo']) assert.ok(wonders.head.includes(`if (${name} > 0.0`), name);
});

test('under a cover of clouds sun or moon shine through softly, in another colour for rain and snow', () => {
  const wonders = createWonders();
  const events = createSkyEvents();
  const { behind } = wonders.uniforms;
  events.update(0.1, look, 0, 255);
  wonders.update(0.1, events, look);
  assert.equal(behind.value.w, 0, 'not in a clear sky');
  const colorIn = (more) => { wonders.update(0.1, events, { ...look, cover: 1, ...more }); return behind.value.toArray(); };
  const [rain, snow] = [colorIn({ windows: 1, rain: 1 }), colorIn({ windows: 1, snow: 1 })];
  assert.ok(rain[3] > 0.5 && snow[3] > 0.5);
  assert.ok(snow[0] - rain[0] > 0.15 && colorIn({ rain: 1 })[0] > colorIn({ rain: 1 })[2], 'warm by day');
});

test('rays come in the morning, a ring around the sun in fog by day', () => {
  assert.ok(beautiesOf(40, look).rays > 0.9 && beautiesOf(255, look).rays === 0 && beautiesOf(600, look).rays === 0);
  const fog = { ...look, fog: 0.7, cover: 0.2 };
  assert.ok(beautiesOf(255, fog).halo > 0.9 && beautiesOf(600, fog).halo === 0 && beautiesOf(255, look).halo === 0);
});

test('the figure melts into the same sky as the dome paints, with all that shines in it', () => {
  const scene = new THREE.Scene();
  const colors = Object.fromEntries(['sun', 'low', 'middle', 'high', 'glow', 'cloud'].map((name) => [name, { value: new THREE.Color() }]));
  const { veil } = createFarShape(scene, look, { ...colors, ...createWonders().uniforms, time: { value: 0 }, flash: { value: new THREE.Vector4() } });
  const { fragmentShader, uniforms } = veil.material;
  assert.ok(fragmentShader.includes(WONDERS) && fragmentShader.includes('withWonders(to, skyAt(to))'));
  assert.ok(uniforms.tear && uniforms.behind);
});
