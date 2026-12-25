import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CASTLE, groundHeight, WALK_RADIUS } from '../src/ground.js';
import { createLivingSky } from '../src/living-sky.js';

const LOOK = { light: new THREE.Color(), stars: 1, cover: 0, rain: 0, snow: 0, storm: 0, fog: 0, white: 0, wind: 0, wet: 0 };
function setUp(events = {}, look = {}) {
  const strokes = [];
  const effects = {
    lamp: { intensity: 0, position: new THREE.Vector3() },
    light(point, color, power, height = 1) { this.lamp.intensity = power; this.lamp.position.copy(point).setY(point.y + height); },
    strokes: { add: (kind, position, velocity) => strokes.push({ kind, position: position.clone(), velocity: velocity.clone() }) },
    burst() {}, spray() {},
  };
  const own = { rays: 0, dew: 0, lanterns: 0, fireflies: 0, glow: 0, glitter: 0 };
  const skyEvents = { light: 0, lightAt: { x: 0, y: 0.5, z: -0.8 }, own, answer() {}, ...events };
  const living = createLivingSky(new THREE.Scene(), { skyEvents, wind: { time: 0, storm: new THREE.Vector4() }, groundUniforms: {}, plantSites: [], buildingSites: [] }, effects, { ...LOOK, ...look });
  const at = (x, z) => ({ feet: new THREE.Vector3(x, groundHeight(x, z), z), velocity: new THREE.Vector3() });
  return { living, effects, strokes, at, skyEvents };
}

test('the light of the meteors moves over the land with them, but magic keeps its lamp', () => {
  const { living, effects, at, skyEvents } = setUp({ light: 1 });
  living.update(0.02, at(0, 8));
  const { x, z } = effects.lamp.position;
  assert.ok(effects.lamp.intensity > 20 && z < 0, `${x} ${z}`);
  skyEvents.lightAt = { x: 0.8, y: 0.3, z: 0 };
  living.update(0.02, at(0, 8));
  assert.ok(effects.lamp.position.x > x + 5);
  effects.lamp.intensity = 130;
  living.update(0.02, at(0, 8));
  assert.equal(effects.lamp.intensity, 130);
});

test('at the edge of the land clouds blow against her, and nowhere else', () => {
  const { living, strokes, at } = setUp();
  for (let i = 0; i < 100; i++) living.update(0.05, at(100, 100));
  assert.equal(strokes.length, 0);
  const edge = WALK_RADIUS - 5;
  for (let i = 0; i < 100; i++) living.update(0.05, at(-edge, 0));
  assert.ok(strokes.length > 20 && strokes.length < 200, `${strokes.length}`);
  for (const { position, velocity } of strokes) assert.ok(position.x < -edge && velocity.x > 0, 'from outside, inwards');
});

test('no torn clouds blow through the black castle, though it stands near the edge', () => {
  const { living, strokes, at } = setUp();
  for (let i = 0; i < 400; i++) living.update(0.05, at(CASTLE.x, CASTLE.z - 10));
  assert.equal(strokes.length, 0);
});
