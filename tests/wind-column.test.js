import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { groundHeight, isUnderwater } from '../src/ground.js';
import { createWind, FELL, KITES, RIDE, SHORE, TOSS, WIND_COLUMN } from '../src/wind-column.js';
import { FLOOR, MIDDLE, templeFloor } from '../src/sky-temple.js';

const DT = 1 / 60;
const isDry = ({ x, z }) => !isUnderwater(x, groundHeight(x, z), z);

function carry(wind, feet, more = {}) {
  let hurts = 0;
  let seconds = 0;
  do {
    const said = wind.update(DT, { feet, ...more });
    if (said?.at) feet.copy(said.at);
    hurts += said?.hurts ?? 0;
    seconds += DT;
  } while (wind.carries && seconds < 30);
  return { seconds, hurts };
}

test('the shore and its kites are dry', () => {
  for (const place of [SHORE, ...KITES]) assert.ok(isDry(place), `${place.x}, ${place.z}`);
});

test('after the guide has spoken the wind lifts her to the steps in 8 s', () => {
  const wind = createWind();
  const feet = new THREE.Vector3(WIND_COLUMN.x, groundHeight(WIND_COLUMN.x, WIND_COLUMN.z), WIND_COLUMN.z);
  assert.equal(wind.update(DT, { feet }), null);
  wind.isLifting = true;
  const { seconds } = carry(wind, feet);
  assert.ok(Math.abs(seconds - RIDE) < 0.1, `${seconds}`);
  assert.ok(Math.abs(feet.y - templeFloor(feet.x, feet.z)) < 0.6, 'on the steps');
  assert.equal(wind.update(DT, { feet }), null);
});

test('falling off outside a fight ends on the shore, gently', () => {
  const wind = createWind();
  wind.isOpen = true;
  const feet = new THREE.Vector3(MIDDLE.x + 10, FLOOR, MIDDLE.z);
  wind.update(DT, { feet });
  feet.set(MIDDLE.x + 30, FLOOR - FELL - 1, MIDDLE.z + 5);
  let fastest = 0;
  for (let i = 0; i < 30 * 60; i++) {
    const before = feet.y;
    const said = wind.update(DT, { feet });
    if (said?.at) feet.copy(said.at);
    fastest = Math.max(fastest, (before - feet.y) / DT);
    if (!wind.carries) break;
  }
  assert.ok(fastest < 15);
  assert.ok(Math.hypot(feet.x - SHORE.x, feet.z - SHORE.z) < 1);
  assert.ok(Math.abs(feet.y - groundHeight(feet.x, feet.z)) < 0.1 && isDry(feet));
});

test('falling off in a fight she is back on the floor within 2 s, 10 life less but never the last', () => {
  for (const [life, hurts] of [[100, TOSS.life], [6, 5], [1, 0]]) {
    const wind = createWind();
    wind.isOpen = true;
    const feet = new THREE.Vector3(MIDDLE.x, FLOOR, MIDDLE.z + 20);
    wind.update(DT, { feet, fighting: true });
    feet.set(MIDDLE.x, FLOOR - FELL - 1, MIDDLE.z + 26);
    const done = carry(wind, feet, { fighting: true, life });
    assert.ok(done.seconds <= 2);
    assert.equal(done.hurts, hurts);
    assert.equal(templeFloor(feet.x, feet.z), FLOOR);
    assert.ok(Math.abs(feet.y - FLOOR) < 0.1);
  }
});

test('the clouds are closed until her quest is open', () => {
  const wind = createWind();
  const feet = new THREE.Vector3(MIDDLE.x + 40, FLOOR, MIDDLE.z);
  const said = wind.update(DT, { feet, flying: true });
  assert.ok(said.push.x > 0 && Math.abs(said.push.z) < 1e-6);
  wind.isOpen = true;
  assert.equal(wind.update(DT, { feet, flying: true }), null);
});

test('set down on the shore she stays there until she steps out of the wind and in again', () => {
  const wind = createWind();
  wind.isOpen = wind.isLifting = true;
  const feet = new THREE.Vector3(MIDDLE.x + 10, FLOOR, MIDDLE.z);
  wind.update(DT, { feet });
  feet.set(SHORE.x, FLOOR - FELL - 1, SHORE.z + 4);
  carry(wind, feet);
  assert.equal(wind.update(DT, { feet }), null);
  feet.x += WIND_COLUMN.r + 1;
  wind.update(DT, { feet });
  feet.x = SHORE.x;
  assert.ok(wind.update(DT, { feet })?.at);
  assert.equal(wind.carries, 'ride');
});

test('put somewhere else, as when the fight stands her up again, the feather lets her be', () => {
  const wind = createWind();
  wind.isOpen = true;
  const feet = new THREE.Vector3(MIDDLE.x + 10, FLOOR, MIDDLE.z);
  wind.update(DT, { feet });
  feet.set(MIDDLE.x + 30, FLOOR - FELL - 1, MIDDLE.z);
  feet.copy(wind.update(DT, { feet }).at);
  feet.copy(wind.update(DT, { feet }).at);
  feet.set(MIDDLE.x, FLOOR, MIDDLE.z + 12);
  assert.equal(wind.update(DT, { feet }), null);
  assert.equal(wind.carries, null);
});

test('falling as the fight ends, as after the last blow, she is put back on the terrace unhurt', () => {
  const wind = createWind();
  wind.isOpen = true;
  const feet = new THREE.Vector3(MIDDLE.x, FLOOR, MIDDLE.z + 20);
  wind.update(DT, { feet, fighting: true });
  wind.update(DT, { feet });
  feet.set(MIDDLE.x, FLOOR - FELL - 1, MIDDLE.z + 26);
  const done = carry(wind, feet);
  assert.equal(done.hurts, 0);
  assert.equal(templeFloor(feet.x, feet.z), FLOOR);
  assert.ok(Math.abs(feet.y - FLOOR) < 0.1);
});
