import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse, createTower } from '../src/buildings.js';
import { chance, groundHeight, HOUSES, PONDS, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';

const listeners = {};
globalThis.addEventListener = (name, listener) => { (listeners[name] ??= []).push(listener); };
const { createPlayer } = await import('../src/player.js');

const DT = 1 / 60;
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
const buildings = () => [...TOWERS.map(({ x, z }) => createTower(x, z, '#d1493f')), ...HOUSES.map(({ x, z }) => createHouse(x, z, '#d9743a'))];

function createGame(structures = []) {
  for (const name of Object.keys(listeners)) listeners[name].length = 0;
  const physics = createPhysics(structures);
  const player = createPlayer(new THREE.PerspectiveCamera(), physics);
  let time = 0;
  const press = (...codes) => { listeners.blur.forEach((f) => f()); codes.forEach((code) => listeners.keydown.forEach((f) => f({ code }))); };
  const play = (seconds, check = () => {}, dt = DT) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      time += dt;
      player.update(dt, NO_HAND, time);
      physics.update(dt);
      check(time);
    }
  };
  // Turns her to a direction, in radians
  const lookTo = (yaw, pitch) => player.look((player.yaw - yaw) / 0.0022, (player.pitch - pitch) / 0.0022);
  return { physics, player, press, play, lookTo };
}
const heightOf = ({ feet }) => feet.y - groundHeight(feet.x, feet.z);

test('F lifts her, and W flies where she looks, also up', () => {
  const { player, press, play, lookTo } = createGame();
  player.changeFlight();
  play(2);
  assert.ok(Math.abs(heightOf(player) - 2) < 0.4, `${heightOf(player)} m up`);
  const from = player.feet.clone();
  lookTo(0, 0.8);
  press('KeyW');
  play(3);
  const way = player.feet.clone().sub(from);
  assert.ok(way.y > 15 && way.z < -15 && Math.abs(way.x) < 1, way.toArray().join());
  assert.ok(Math.abs(player.eyes.y - player.feet.y - 1.75) < 0.2, 'her eyes stay with her');
});

test('without F, looking up and walking stays on the ground', () => {
  const { player, press, play, lookTo } = createGame();
  lookTo(0, 1.2);
  press('KeyW');
  play(2);
  assert.ok(heightOf(player) < 0.3);
});

// Is a place inside a standing piece of a building?
function isInside(structures, point) {
  const local = new THREE.Vector3();
  return structures.some(({ pieces }) => pieces.some((piece) => {
    if (piece.state !== 'solid' || piece.shape !== 'box' || piece.position.distanceTo(point) > 3) return false;
    local.copy(point).sub(piece.position).applyQuaternion(piece.rotation.clone().invert());
    return Math.abs(local.x) < piece.scale.x / 2 && Math.abs(local.y) < piece.scale.y / 2 && Math.abs(local.z) < piece.scale.z / 2;
  }));
}

test('100 fast flights at buildings and into the land never go through', () => {
  const structures = buildings();
  const { player, press, play, lookTo } = createGame(structures);
  const targets = [...TOWERS, ...HOUSES];
  const middle = new THREE.Vector3();
  for (let flight = 0; flight < 100; flight++) {
    while (player.flightMode !== (flight % 2 ? 'broom' : 'fly')) player.changeFlight();
    const { x, z } = targets[flight % 4];
    const angle = chance(flight, 1) * 6.28;
    const far = 18 + chance(flight, 2) * 10;
    player.feet.set(x + Math.sin(angle) * far, 0, z + Math.cos(angle) * far);
    player.feet.y = groundHeight(player.feet.x, player.feet.z) + 3 + chance(flight, 3) * 14;
    const aim = new THREE.Vector3(x + chance(flight, 4) * 4 - 2, groundHeight(x, z) + chance(flight, 5) * 9 - 1, z + chance(flight, 6) * 4 - 2).sub(player.feet);
    lookTo(Math.atan2(-aim.x, -aim.z), Math.atan2(aim.y, Math.hypot(aim.x, aim.z)));
    press('KeyW', 'ShiftLeft');
    play(1.6, () => {
      assert.ok(heightOf(player) > -0.2, `flight ${flight}: ${heightOf(player)} m under the ground`);
      middle.copy(player.feet).setY(player.feet.y + 0.9);
      assert.ok(!isInside(structures, middle), `flight ${flight}: inside a wall`);
    }, flight % 3 ? DT : 0.05);
  }
});

test('she cannot leave the land', () => {
  const { player, press, play, lookTo } = createGame();
  player.changeFlight();
  player.changeFlight();
  player.feet.set(WALK_RADIUS - 90, 40, 0);
  lookTo(-Math.PI / 2, 0.1);
  press('KeyW', 'ShiftLeft');
  play(8, () => assert.ok(Math.hypot(player.feet.x, player.feet.z) < WALK_RADIUS));
  assert.ok(player.feet.x > WALK_RADIUS - 6);
});
