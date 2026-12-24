import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDay } from '../src/day.js';
import { createFogHoles, hiddenAt } from '../src/fog.js';
import { answerInFog, fogNumbers, updateFog } from '../src/fog-shader.js';
import { createFogVeils } from '../src/fog-veils.js';
import { waterAt } from '../src/ground.js';

const STEP = 0.05;
const run = (day, seconds, seen = () => {}) => { for (let t = 0; t < seconds; t += STEP) { day.update(STEP); seen(); } };
const press = (day, name) => { do day.nextWeather(); while (day.weather !== name); };
const until = (day, time) => { while (day.time !== time) day.nextTime(), run(day, 4.1); };

test('fog comes in 25 s and is thickest in the morning, thinnest by day', () => {
  const thick = {};
  for (const time of ['morning', 'day', 'evening', 'night']) {
    const day = createDay();
    until(day, time);
    press(day, 'fog');
    run(day, 5);
    assert.ok(day.look.fog > 0 && day.look.fog < 0.3, `${time} ${day.look.fog}`);
    run(day, 20.1);
    thick[time] = day.look.fog;
    press(day, 'clear');
    run(day, 25.1);
    assert.equal(day.look.fog, 0, time);
  }
  assert.ok(thick.morning > 0.9 && thick.day < thick.evening && thick.day < thick.night && thick.day > 0.5, JSON.stringify(thick));
  assert.ok(thick.evening < thick.morning && thick.night < thick.morning);
});

test('after rain at night there is light mist in the morning, gone by day; without rain there is none', () => {
  for (const isWet of [true, false]) {
    const day = createDay();
    until(day, 'night');
    if (isWet) { press(day, 'rain'); run(day, 80); press(day, 'clear'); }
    let most = 0;
    while (day.time === 'night') { press(day, 'clear'); run(day, 1); }
    while (day.time === 'morning') { press(day, 'clear'); run(day, 1, () => { most = Math.max(most, day.look.fog); }); }
    if (isWet) assert.ok(most > 0.2 && most < 0.36, `${most}`);
    else assert.equal(most, 0);
    run(day, 40);
    assert.equal(day.look.fog, 0);
  }
});

test('fog lies in low places and is thickest far away and deep down', () => {
  for (let high = -6; high < 9; high += 0.5) {
    for (let far = 0; far < 300; far += 10) {
      const hidden = hiddenAt(high, far, 1);
      assert.ok(hidden >= hiddenAt(high + 0.5, far, 1) && hidden <= hiddenAt(high, far + 10, 1) && hidden < 0.95);
    }
  }
  assert.ok(hiddenAt(-5, 200, 1) > 0.8, 'lakes far away');
  assert.equal(hiddenAt(6, 200, 1), 0, 'roofs and hills look out');
  assert.equal(hiddenAt(-5, 200, 0), 0);
  assert.ok(hiddenAt(-2, 200, 0.33) < hiddenAt(-2, 200, 1) * 0.6, 'a mist is lighter');
});

test('what is 40 m away keeps at least 60% of its colour, in every mix, at the lake and in the forest', () => {
  const day = createDay();
  for (let time = 0; time < 4; time++) {
    for (let weather = 0; weather < 5; weather++) {
      day.nextWeather();
      run(day, 26);
      const { fog, haze } = day.look;
      for (const [high, thicker] of [[-5, 1.7], [1, 1.9]]) {
        const seen = (1 - hiddenAt(high, 40, fog, 0.85)) * Math.exp(-((0.00135 * thicker * haze * 40) ** 2));
        assert.ok(seen > 0.6, `${day.time}, ${day.weather}: ${seen}`);
      }
    }
    day.nextTime();
    run(day, 4.1);
  }
});

test('every painted material of three.js knows the fog, and all share one list of numbers', () => {
  for (const kind of ['toon', 'basic', 'lambert']) {
    const own = THREE.UniformsUtils.clone(THREE.ShaderLib[kind].uniforms);
    assert.equal(own.fogs.value, fogNumbers, kind);
  }
  assert.match(THREE.ShaderChunk.fog_vertex, /vFogPlace =/);
  assert.match(THREE.ShaderChunk.fog_fragment, /fogHides\(length/);
  const day = createDay();
  updateFog(1, day.look);
  assert.equal(fogNumbers[0], 0);
  press(day, 'fog');
  run(day, 25.1);
  updateFog(1, day.look);
  assert.ok(fogNumbers[0] > 0.6 && fogNumbers[1] > 1, `${fogNumbers}`);
});

test('at most 8 veils drift over the lakes, only in fog', () => {
  const scene = new THREE.Scene();
  const day = createDay();
  const veils = createFogVeils(scene, day.look);
  const camera = new THREE.Object3D();
  assert.ok(veils.list.length <= 8);
  (veils.update(1), veils.draw(camera));
  assert.ok(veils.list.every((veil) => !veil.visible));
  press(day, 'fog');
  run(day, 25.1);
  camera.position.set(186, 1, 20);
  (veils.update(1), veils.draw(camera));
  assert.ok(veils.list.some((veil) => veil.visible));
  for (const veil of veils.list) assert.ok(waterAt(veil.position.x, veil.position.z), 'over water');
  camera.position.copy(veils.list[0].position);
  veils.draw(camera);
  assert.ok(!veils.list[0].visible, 'she never looks through one close to her eyes');
});

const calm = { storm: { x: 0, y: 0, z: 0, w: 0 }, feet: new THREE.Vector3(500, 0, 500), velocity: new THREE.Vector3(), fog: 1 };

test('a blast opens a hole of 12 m that closes in 6 seconds', () => {
  const holes = createFogHoles();
  holes.open({ x: 3, y: -1, z: 4 }, 6);
  holes.update(0.4, calm);
  const [hole] = holes.list;
  assert.deepEqual([hole.x, hole.z, hole.radius], [3, 4, 6]);
  assert.ok(hole.strength > 0.95);
  let before = hole.strength;
  for (let t = 0.4; t < 6.1; t += 0.05) {
    holes.update(0.05, calm);
    assert.ok(hole.strength <= before + 1e-9 && before - hole.strength < 0.05);
    before = hole.strength;
  }
  assert.equal(holes.list.length, 0);
});

test('never more than 6 holes, the oldest makes room; none high above the fog', () => {
  const holes = createFogHoles();
  for (let i = 0; i < 20; i++) { holes.open({ x: i, y: 0, z: 0 }, 6); holes.update(0.1, calm); }
  assert.ok(holes.list.length <= 6 && holes.list.some(({ x }) => x === 19));
  const others = createFogHoles();
  others.open({ x: 0, y: 40, z: 0 }, 6);
  assert.equal(others.list.length, 0);
});

test('the storm spell keeps one hole open as long as it lasts, and fast flight leaves a lane', () => {
  const holes = createFogHoles();
  const storm = { x: 10, y: 20, z: 0, w: 1 };
  for (let t = 0; t < 7; t += 0.05) { storm.x += 0.1; holes.update(0.05, { ...calm, storm }); }
  assert.equal(holes.list.length, 1);
  assert.ok(Math.abs(holes.list[0].x - storm.x) < 0.01 && holes.list[0].z === 20 && holes.list[0].strength > 0.95);
  for (let t = 0; t < 7; t += 0.05) holes.update(0.05, calm);
  assert.equal(holes.list.length, 0, 'it closes afterwards');

  const feet = new THREE.Vector3(0, 1, 0);
  const fly = (speed) => { for (let t = 0; t < 1.5; t += 0.05) { feet.x += speed * 0.05; holes.update(0.05, { ...calm, feet, velocity: new THREE.Vector3(speed, 0, 0) }); } };
  fly(6);
  assert.equal(holes.list.length, 0, 'not when she runs');
  fly(30);
  assert.ok(holes.list.length >= 3 && holes.list.length <= 6, `${holes.list.length}`);
});

test('holes and the light of magic go to the shader, and nothing is reckoned without them', () => {
  const holes = createFogHoles();
  const lamp = { position: new THREE.Vector3(1, 2, 3), color: new THREE.Color(1, 0.5, 0), intensity: 130 };
  holes.open({ x: 3, y: 0, z: 4 }, 6);
  holes.update(0.4, calm);
  answerInFog(holes.list, lamp);
  assert.deepEqual([...fogNumbers.slice(8, 11)], [1, 2, 3]);
  assert.ok(fogNumbers[11] > 0.8 && fogNumbers[11] <= 1);
  assert.equal(fogNumbers[15], 1, 'one hole');
  assert.deepEqual([...fogNumbers.slice(16, 19)], [3, 4, 6]);
  answerInFog([], { ...lamp, intensity: 0 });
  assert.deepEqual([fogNumbers[11], fogNumbers[15]], [0, 0]);
});
