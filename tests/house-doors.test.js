import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse } from '../src/buildings.js';
import { explode, ignite, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, HOUSES } from '../src/ground.js';
import { createHouseLife } from '../src/house-life.js';
import { createPhysics } from '../src/physics.js';
import { villageSites } from '../src/villages.js';
import { fieldSites } from '../src/field-things.js';

const FAR = new THREE.Vector3(0, 0, 0);
const WITH_DOOR = ['farmhouse', 'cabin', 'stoneHouse', 'stiltHouse', 'shed', 'smokehouse', 'chapel'];
const sites = () => [...villageSites(), ...fieldSites()].filter((s) => WITH_DOOR.includes(s.kind));
const doorOf = (pieces) => pieces.filter((p) => p.lives?.part === 'door');
const roomOf = (pieces) => pieces.find((p) => p.lives?.part === 'room');
const play = (life, seconds, feet) => { for (let t = 0; t < seconds; t += 0.05) life.update(0.05, feet); };
const outOf = (site, room, far) => { // a place before the door
  const out = room.home.position.clone().sub(site).setY(0).normalize();
  return room.home.position.clone().addScaledVector(out, far).setY(site.y);
};
const wake = (site) => { site.structure = site.create(); site.isAwake = true; return site.structure; };

test('a door opens outwards when she comes near, and shuts two seconds after she has left', () => {
  for (const site of sites()) {
    const life = createHouseLife([site], []);
    const { pieces } = life.homes[0].asleep;
    const leaf = doorOf(pieces)[0];
    play(life, 1, FAR);
    assert.ok(leaf.position.equals(leaf.home.position), site.kind);
    const before = outOf(site, roomOf(pieces), 2);
    play(life, 1, before);
    assert.ok(leaf.rotation.angleTo(leaf.home.rotation) > 1.5, `${site.kind} stays shut`);
    assert.ok(leaf.position.distanceTo(before) < leaf.home.position.distanceTo(before), `${site.kind} opens inwards`);
    play(life, 1.5, FAR);
    assert.ok(leaf.rotation.angleTo(leaf.home.rotation) > 1.5, 'it waits a little');
    play(life, 1.5, FAR);
    assert.ok(leaf.position.distanceTo(leaf.home.position) < 1e-6, `${site.kind} stays open`);
  }
});

test('asleep and awake, a door is at the same place at every moment', () => {
  const [site] = sites();
  const life = createHouseLife([site], []);
  const [home] = life.homes;
  const before = outOf(site, roomOf(home.asleep.pieces), 2);
  for (const seconds of [0.1, 0.25, 0.4, 1]) {
    play(life, 5, FAR);
    play(life, seconds, before);
    const drawn = home.asleep.pieces.map((p) => p.position.clone());
    const { pieces } = wake(site);
    life.update(0, before);
    pieces.filter((p) => p.lives).forEach((p, i) => assert.ok(p.position.distanceTo(drawn[i]) < 1e-6));
    site.isAwake = false;
    life.update(0, before);
    assert.equal(life.asleep.length, 1);
  }
});

test('she cannot walk into a house, and an open door does not hold her', () => {
  for (const kind of ['farmhouse', 'cabin', 'stoneHouse', 'shed']) {
    const site = sites().find((s) => s.kind === kind);
    const house = wake(site);
    const life = createHouseLife([site], []);
    const room = roomOf(house.pieces);
    const physics = createPhysics([house]);
    const start = outOf(site, room, 2.4);
    const walker = physics.addWalker(start);
    const step = (dx, dz) => { life.update(1 / 60, walker.feet); physics.update(1 / 60); walker.move(dx, dz, 1 / 60); };
    const way = room.home.position.clone().sub(start).setY(0).normalize().multiplyScalar(4 / 60);
    for (let t = 0; t < 2; t += 1 / 60) step(way.x, way.z);
    const gap = room.home.position.clone().sub(walker.feet).setY(0).dot(way.clone().normalize());
    assert.ok(gap > 0.3 && gap < 0.9, `${kind}: she stands ${gap} m before the room`);
    assert.ok(doorOf(house.pieces)[0].rotation.angleTo(doorOf(house.pieces)[0].home.rotation) > 1.5);
    for (let t = 0; t < 1; t += 1 / 60) step(-way.x, -way.z); // and out again, through where the door is
    assert.ok(room.home.position.distanceTo(walker.feet) > 3, 'she comes away');
    const side = new THREE.Vector3(-way.z, 0, way.x);
    const from = walker.feet.clone();
    for (let t = 0; t < 0.4; t += 1 / 60) step(side.x, side.z);
    assert.ok(walker.feet.distanceTo(from) > 1, `${kind}: something holds her`);
  }
});

test('a house breaks and burns with its door open, and after healing the door goes on', () => {
  const site = sites()[0];
  const house = wake(site);
  const life = createHouseLife([site], []);
  const before = outOf(site, roomOf(house.pieces), 2);
  play(life, 1, before);
  const [leaf] = doorOf(house.pieces);
  ignite(leaf);
  explode([house], leaf.position.clone(), 2.5, 9, true);
  assert.ok(leaf.state !== 'solid');
  const flying = leaf.position.clone();
  play(life, 1, before);
  assert.ok(leaf.position.equals(flying), 'a broken door is moved by physics alone');
  rebuild(house);
  for (let t = 0; t < 4; t += 0.05) { updateStructures([house], 0.05); life.update(0.05, FAR); }
  assert.ok(house.pieces.every((p) => p.state === 'solid'));
  assert.ok(leaf.position.distanceTo(leaf.home.position) < 1e-6);
  play(life, 1.2, before);
  assert.ok(leaf.rotation.angleTo(leaf.home.rotation) > 1.5);
});

test('the houses of the garden, which never sleep, have such doors too', () => {
  const [{ x, z }] = HOUSES;
  const house = createHouse(x, z, '#d9743a');
  const life = createHouseLife([], [house]);
  play(life, 1, new THREE.Vector3(x, groundHeight(x, z), z + 4.6));
  assert.ok(doorOf(house.pieces).every((p) => p.rotation.angleTo(p.home.rotation) > 1.5));
  assert.equal(life.asleep.length, 0);
});

test('nothing stands in the way of an open door', () => {
  for (const site of sites()) {
    const { pieces } = site.create();
    const { home } = roomOf(pieces);
    for (const p of pieces.filter((q) => !q.lives && q.position.y < site.y + 1.5)) {
      const place = p.position.clone().sub(home.position).applyQuaternion(home.rotation.clone().invert());
      const isBefore = Math.abs(place.x) < 0.35 && place.z > 0 && place.z < 0.9 && Math.abs(place.y) < 0.8;
      assert.ok(!isBefore, `${site.kind}: something at ${place.toArray().map((v) => v.toFixed(2))}`);
    }
  }
});
