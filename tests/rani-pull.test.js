import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundHeight, setElsewhere, TOWERS } from '../src/ground.js';
import { createRealm } from '../src/realm.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';
import { createPlayer } from '../src/player.js';
import { createTower } from '../src/buildings.js';
import { createPiece, updateStructures } from '../src/debris.js';
import { forestSites } from '../src/forest.js';

const listeners = {};
globalThis.addEventListener = (kind, listener) => (listeners[kind] ??= []).push(listener);
const dispatch = (kind, code) => listeners[kind]?.forEach((listener) => listener({ code }));

// A round floor in the air, as createIsle() of isle.js is one
function island(y = 400, radius = 45) {
  const middle = new THREE.Vector3(0, y, 0);
  const floor = {
    middle, radius, bites: [],
    floorAt: (x, z) => (Math.hypot(x, z) <= floor.radius ? y : y - 60),
    safeNear: (x, z) => new THREE.Vector3(x, 0, z).setLength(Math.min(Math.hypot(x, z), floor.radius - 4)).setY(y),
  };
  return floor;
}

// The land and her, without the pictures
function game() {
  setElsewhere(null);
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  const structures = [tower];
  const scene = new THREE.Scene();
  const forgotten = [];
  const physics = createPhysics(structures);
  const forget = (structure) => { physics.forget(structure); forgotten.push(structure); };
  const sleepers = createSleepers(structures, forestSites().filter((s) => Math.hypot(s.x, s.z) < 60), { onSleep: forget });
  const camera = new THREE.PerspectiveCamera();
  const player = createPlayer(camera, physics);
  const world = { structures, houseLife: { asleep: [] }, isAway: false, setAway(value) { world.isAway = sleepers.isFrozen = value; } };
  const land = new THREE.Mesh();
  const hidden = new THREE.Mesh();
  const hers = new THREE.Group();
  const own = new THREE.Group();
  const light = new THREE.DirectionalLight();
  hidden.visible = false;
  scene.add(land, hidden, hers, own, light);
  let isFighting = false;
  const realm = createRealm({ scene, world, physics, player, forget, kept: (object) => object === hers, setElsewhere, isFighting: () => isFighting });
  const run = (seconds, then = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      updateStructures(structures, 1 / 30, 0, () => {});
      physics.update(1 / 30);
      player.update(1 / 30, { gesture: null }, t);
      if (!world.isAway) sleepers.update(1 / 30, player.feet, player.velocity);
      realm.update();
      then();
    }
  };
  return { realm, player, physics, sleepers, world, structures, tower, scene, land, hidden, hers, own, light, forgotten, run, fight: (value) => { isFighting = value; } };
}

const loose = (x, y, z) => {
  const piece = createPiece({ shape: 'box', position: new THREE.Vector3(x, y, z), scale: new THREE.Vector3(1, 1, 1), color: '#888888' });
  piece.state = 'loose';
  return { kind: 'stone', pieces: [piece], center: piece.position.clone(), site: {} };
};

test('the world upside down: loose things and she rise, not too high, and all comes softly down', () => {
  const g = game();
  g.realm.enter(island());
  const stones = [loose(5, 400.5, 0), loose(-6, 400.5, 4), loose(0, 401.5, -8), loose(12, 400.5, 12)];
  g.structures.push(...stones);
  g.run(4); // they lie, and have fallen asleep
  const height = (stone) => stone.pieces[0].position.y - 400;
  g.realm.setPull(true, 16);
  let highestStone = 0;
  let highestShe = 0;
  g.run(8, () => {
    highestStone = Math.max(highestStone, ...stones.map(height));
    highestShe = Math.max(highestShe, g.player.feet.y - 400);
  });
  assert.ok(stones.every((s) => height(s) > 10), `${stones.map(height)}`);
  assert.ok(highestStone < 16.5, `${highestStone}`);
  assert.ok(g.player.feet.y > 412 && highestShe < 16.6, `${g.player.feet.y} ${highestShe}`);
  assert.equal(g.player.canFall, false);
  g.realm.setPull(false);
  let fastest = 0;
  let last = g.player.feet.y;
  g.run(8, () => {
    if (g.player.feet.y < 401.5) fastest = Math.max(fastest, (last - g.player.feet.y) * 30);
    last = g.player.feet.y;
  });
  assert.ok(stones.every((s) => height(s) < 1), `nothing stays in the sky: ${stones.map(height)}`);
  assert.ok(Math.abs(g.player.feet.y - 400) < 0.2, `${g.player.feet.y}`);
  assert.equal(g.player.flightMode, 'walk');
  assert.ok(fastest < 4, `she touches down softly: ${fastest}`);
});

test('she steers while she hangs in the air', () => {
  const g = game();
  g.realm.enter(island());
  g.realm.setPull(true);
  g.run(5);
  const from = g.player.feet.clone();
  g.player.drift(0, 0, 1 / 30);
  dispatch('keydown', 'KeyW');
  g.run(2);
  dispatch('keyup', 'KeyW');
  assert.ok(Math.hypot(g.player.feet.x - from.x, g.player.feet.z - from.z) > 5);
  assert.ok(g.player.feet.y > 412);
});
