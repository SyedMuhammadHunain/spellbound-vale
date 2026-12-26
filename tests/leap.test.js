import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse, createTower } from '../src/buildings.js';
import { chance, groundHeight, HOUSES, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';

const listeners = {};
globalThis.addEventListener = (name, listener) => { (listeners[name] ??= []).push(listener); };
const { createPlayer } = await import('../src/player.js');

const DT = 1 / 60;
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };

function createGame(structures = []) {
  for (const name of Object.keys(listeners)) listeners[name].length = 0;
  const physics = createPhysics(structures);
  const player = createPlayer(new THREE.PerspectiveCamera(), physics);
  let time = 0;
  const press = (...codes) => { listeners.blur.forEach((f) => f()); codes.forEach((code) => listeners.keydown.forEach((f) => f({ code }))); };
  const play = (seconds, check = () => {}, dt = DT) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      player.update(dt, NO_HAND, time += dt);
      physics.update(dt);
      check(time);
    }
  };
  const lookTo = (yaw, pitch) => player.look((player.yaw - yaw) / 0.0022, (player.pitch - pitch) / 0.0022);
  return { physics, player, press, play, lookTo };
}
const heightOf = ({ feet }) => feet.y - groundHeight(feet.x, feet.z);

test('standing still she leaps backwards: 5 m in 0.35 seconds', () => {
  const { player, play, lookTo } = createGame();
  lookTo(0, 0);
  player.face(10, true);
  play(0.2);
  const from = player.feet.clone();
  assert.ok(player.leap());
  play(0.35);
  const way = player.feet.clone().sub(from).setY(0);
  assert.ok(Math.abs(way.z - 5) < 0.4 && Math.abs(way.x) < 0.3, way.toArray().join());
  const there = player.feet.clone();
  play(0.3);
  assert.ok(there.distanceTo(player.feet) < 0.3, 'and there she stands');
});

test('running she leaps where she runs, whatever the pace of the pictures', () => {
  for (const dt of [1 / 144, 1 / 60, 0.05]) {
    const { player, press, play, lookTo } = createGame();
    lookTo(3, 0);
    press('KeyD');
    play(0.5);
    const from = player.feet.clone();
    player.leap();
    press();
    play(0.35, () => {}, dt);
    const way = player.feet.clone().sub(from).setY(0);
    assert.ok(Math.abs(way.length() - 5) < 0.5, `${way.length()} m`);
    assert.ok(way.normalize().dot(new THREE.Vector3(Math.cos(3), 0, -Math.sin(3))) > 0.98, 'to her right');
  }
});

test('she can leap again after one second, and not while she lies', () => {
  const { player, play } = createGame();
  assert.ok(player.leap());
  play(0.8);
  assert.ok(!player.leap());
  play(0.25);
  assert.ok(player.leap());
  play(1.1);
  player.swoon(null);
  assert.ok(!player.leap());
});

test('in the air she darts where she flies, and goes on flying', () => {
  const { player, press, play, lookTo } = createGame();
  player.changeFlight();
  lookTo(0, 0.9);
  press('KeyW');
  play(2);
  press();
  play(2);
  press('KeyW');
  const from = player.feet.clone();
  player.leap();
  play(0.35);
  const way = player.feet.clone().sub(from);
  assert.ok(Math.abs(way.length() - 5) < 0.4, `${way.length()} m`);
  assert.ok(way.y > 3, 'upwards, where she looks');
  assert.equal(player.flightMode, 'fly');
});

function isInside(structures, point) {
  const local = new THREE.Vector3();
  return structures.some(({ pieces }) => pieces.some((piece) => {
    if (piece.state !== 'solid' || piece.shape !== 'box' || piece.position.distanceTo(point) > 3) return false;
    local.copy(point).sub(piece.position).applyQuaternion(piece.rotation.clone().invert());
    return Math.abs(local.x) < piece.scale.x / 2 && Math.abs(local.y) < piece.scale.y / 2 && Math.abs(local.z) < piece.scale.z / 2;
  }));
}

test('80 leaps at walls, on foot and in the air, never go through and never into the ground', () => {
  const structures = [...TOWERS.map(({ x, z }) => createTower(x, z, '#d1493f')), ...HOUSES.map(({ x, z }) => createHouse(x, z, '#d9743a'))];
  const game = createGame(structures);
  const { player, press, play, lookTo } = game;
  const targets = [...TOWERS, ...HOUSES];
  const middle = new THREE.Vector3();
  for (let i = 0; i < 80; i++) {
    const isFlying = i % 2 === 1;
    if ((player.flightMode === 'fly') !== isFlying) {
      if (isFlying) player.changeFlight();
      else { player.changeFlight(); player.changeFlight(); play(4); }
    }
    const { x, z, r } = targets[i % 4 < 2 ? i % 2 : 2 + (i % 2)];
    const angle = chance(i, 1) * 6.28;
    const far = r + 0.6 + chance(i, 2) * 3;
    player.feet.set(x + Math.sin(angle) * far, 0, z + Math.cos(angle) * far);
    player.feet.y = groundHeight(player.feet.x, player.feet.z) + (isFlying ? 1 + chance(i, 3) * 4 : 0.1);
    lookTo(angle, isFlying ? -0.5 : 0);
    press('KeyW');
    play(0.05);
    player.leap();
    play(1.1, () => {
      assert.ok(heightOf(player) > -0.21, `leap ${i}: ${heightOf(player)} m under the ground`);
      middle.copy(player.feet).setY(player.feet.y + 0.9);
      assert.ok(!isInside(structures, middle), `leap ${i}: inside a wall`);
    }, i % 3 ? DT : 0.05);
  }
});

test('no leap takes her out of the land', () => {
  const { player, press, play, lookTo } = createGame();
  player.changeFlight();
  player.feet.set(WALK_RADIUS - 2, 60, 0);
  lookTo(-Math.PI / 2, 0);
  press('KeyW');
  player.leap();
  play(1, () => assert.ok(Math.hypot(player.feet.x, player.feet.z) < WALK_RADIUS));
});

test('when she has swooned she lies until she is stood up at another place', () => {
  const { player, play } = createGame();
  const there = new THREE.Vector3(6, groundHeight(6, 14), 14);
  player.changeFlight();
  play(2);
  player.swoon(null);
  assert.ok(!player.isUp);
  assert.equal(player.flightMode, 'walk');
  play(3);
  assert.ok(!player.isUp, 'she does not get up by herself');
  assert.ok(heightOf(player) < 0.3);
  player.standAt(there);
  play(0.96);
  assert.ok(player.isUp);
  assert.ok(Math.hypot(player.feet.x - 6, player.feet.z - 14) < 1);
});

test('a second leap right after the first only when a gift asks for it', () => {
  const { player, play, lookTo } = createGame();
  lookTo(0, 0);
  player.face(10, true);
  play(0.2);
  const from = player.feet.clone();
  assert.ok(player.leap());
  play(0.4);
  assert.ok(!player.leap(), 'she must wait');
  assert.ok(player.leap(true));
  play(0.4);
  assert.ok(player.feet.clone().sub(from).setY(0).length() > 8);
});

test("a fight's ban on flying and a building's are apart, and neither undoes the other", () => {
  const { player, play } = createGame();
  player.flightBanned = true;
  player.noFly = true; // she walks into a tomb while he forbids flying
  player.flightBanned = false;
  player.changeFlight();
  assert.equal(player.flightMode, 'walk');
  player.noFly = false;
  player.changeFlight();
  assert.notEqual(player.flightMode, 'walk');
  player.flightBanned = true;
  play(0.1);
  assert.equal(player.flightMode, 'walk');
});

test('put somewhere in the air to fly on, she is put there and not on the ground below', () => {
  const { player } = createGame();
  player.standAt({ x: 0, y: groundHeight(0, 30) + 50, z: 30, flying: true });
  assert.ok(player.feet.y > groundHeight(0, 30) + 49, `${player.feet.y}`);
});
