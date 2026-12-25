import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { flowAt, groundHeight, pondAt, PONDS, setElsewhere, TOWERS, waterAt } from '../src/ground.js';
import { createRealm } from '../src/realm.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';
import { createPlayer } from '../src/player.js';
import { createTower } from '../src/buildings.js';
import { createPiece, updateStructures } from '../src/debris.js';
import { forestSites } from '../src/forest.js';
import { ceilingElsewhere } from '../src/ground.js';

globalThis.addEventListener ??= () => {};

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

const places = () => {
  const list = [];
  for (let x = -600; x <= 600; x += 47) for (let z = -600; z <= 600; z += 47) list.push(groundHeight(x, z), waterAt(x, z), pondAt(x, z), flowAt(x, z) && 1);
  return list;
};

test('the floor of the island takes the place of the land, without water, and then the land is as before', () => {
  const g = game();
  const before = places();
  const height = ceilingElsewhere();
  const floor = island();
  assert.ok(g.realm.enter(floor));
  assert.ok(g.realm.isAway);
  assert.equal(groundHeight(10, 10), 400);
  assert.equal(groundHeight(100, 0), 340, 'beside it, far below');
  for (const pond of PONDS) assert.equal(waterAt(pond.x, pond.z) ?? pondAt(pond.x, pond.z), null);
  assert.ok(ceilingElsewhere() > 440, 'she can fly above it');
  assert.ok(g.realm.leave());
  assert.deepEqual(places(), before);
  assert.equal(ceilingElsewhere(), height);
});

test('she walks and flies on it, things fall onto it, and who falls off comes back', () => {
  const g = game();
  g.realm.enter(island(), { onFall: () => { g.fell = (g.fell ?? 0) + 1; } });
  g.run(1);
  assert.ok(Math.abs(g.player.feet.y - 400) < 0.1, `${g.player.feet.y}`);
  const stone = loose(8, 405, 8);
  g.structures.push(stone);
  g.run(3);
  assert.ok(Math.abs(stone.pieces[0].position.y - 400.5) < 0.2, `${stone.pieces[0].position.y}`);
  g.player.changeFlight();
  g.run(2);
  assert.ok(g.player.feet.y > 401 && g.player.feet.y < 405, `${g.player.feet.y}`);
  g.player.stopFlight();
  g.player.standAt({ x: 80, y: 340, z: 0 });
  g.run(0.2);
  assert.equal(g.fell, 1);
  assert.ok(Math.abs(g.player.feet.y - 400) < 0.5 && Math.hypot(g.player.feet.x, g.player.feet.z) < 45);
});

test('when the island gets smaller, what stands on the broken part falls', () => {
  const g = game();
  const floor = island();
  g.realm.enter(floor);
  const stone = loose(35, 401, 0);
  g.structures.push(stone);
  g.run(3);
  assert.ok(stone.pieces[0].position.y > 400);
  floor.radius = 25;
  g.run(5);
  assert.ok(stone.pieces[0].position.y < 345, `${stone.pieces[0].position.y}`);
});

test('the land is put away: hidden, its structures aside, nothing of it wakes', () => {
  const g = game();
  g.run(3);
  const awake = g.sleepers.awake;
  const structures = [...g.structures];
  assert.ok(awake > 0);
  assert.ok(g.realm.enter(island(), { keep: [g.own] }));
  assert.deepEqual([g.land.visible, g.hidden.visible, g.hers.visible, g.own.visible, g.light.visible], [false, false, true, true, true]);
  assert.equal(g.structures.length, 0);
  assert.equal(g.structures, g.world.structures, 'the same list, which spells and physics share');
  assert.deepEqual(g.sleepers.asleepNear(new THREE.Vector3(10, 2, 10), 50), []);
  g.run(1);
  assert.equal(g.structures.length, 0);
  g.realm.leave();
  assert.deepEqual([g.land.visible, g.hidden.visible], [true, false]);
  assert.deepEqual(g.structures, structures);
});

test('it is refused in a fight on the land, and a second time', () => {
  const g = game();
  g.fight(true);
  assert.equal(g.realm.enter(island()), false);
  g.fight(false);
  assert.ok(g.realm.enter(island()));
  assert.equal(g.realm.enter(island()), false);
  g.realm.leave();
  assert.equal(g.realm.leave(), false);
});

test('after ten visits the land is as it was', () => {
  const g = game();
  g.run(3);
  const state = () => ({
    awake: g.sleepers.awake, structures: g.structures.length,
    pieces: g.structures.flatMap((s) => s.pieces.map((p) => `${p.state} ${p.position.toArray().map((v) => v.toFixed(2))}`)),
    feet: g.player.feet.toArray().map((v) => v.toFixed(1)),
    seen: g.scene.children.map((o) => o.visible),
  });
  const before = state();
  const land = places();
  for (let i = 0; i < 10; i++) {
    assert.ok(g.realm.enter(island()));
    g.structures.push(loose(5, 404, 5));
    g.realm.setPull(i % 2 === 0);
    g.run(1);
    g.realm.leave();
    g.run(1);
  }
  assert.deepEqual(state(), before);
  assert.deepEqual(places(), land);
});
