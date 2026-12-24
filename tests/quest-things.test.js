import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createQuestThings } from '../src/quest-things.js';
import { groundHeight, waterAt } from '../src/ground.js';
import { townSites } from '../src/town.js';
import { villageSites } from '../src/villages.js';
import { createTownLife } from '../src/clock.js';

const sites = [...townSites(), ...villageSites()].map((site) => Object.assign(site, { structure: null, isAwake: false }));
const calm = { x: 0, y: 0, z: 0, w: 0 };
const far = new THREE.Vector3(0, 0, 0);
function begin({ needs = () => true, had = {} } = {}) {
  const told = [];
  const things = createQuestThings({ sites, needs, haveOf: (event) => had[event] ?? [], onHappen: (event, name) => told.push(name ? `${event} ${name}` : event) });
  const live = (seconds, now = {}) => { for (let t = 0; t < seconds; t += 0.05) things.update(0.05, { feet: far, storm: calm, isNight: true, ...now }); };
  return { things, told, live };
}

test('the hat sits on top of the clock tower until something gets it down', () => {
  const { things, told, live } = begin();
  live(5);
  assert.equal(things.hat.state, 'up');
  assert.ok(things.hat.place.y > groundHeight(158, -11.5) + 24);
  assert.deepEqual(told, []);
});

test('whoever flies up to the hat gets it', () => {
  const { things, told, live } = begin();
  live(0.1, { feet: things.hat.place.clone().add(new THREE.Vector3(1, -1.5, 0)) });
  assert.deepEqual(told, ['hat']);
  live(1, { feet: things.hat.place });
  assert.deepEqual(told, ['hat'], 'only once');
});

test('wind, a blast, and a broken tower let the hat sail down to dry land, where she can pick it up', () => {
  const ways = {
    wind: ({ live }) => live(1, { storm: { x: 160, y: -12, z: 0, w: 1 } }),
    blast: ({ things }) => things.magic(things.hat.place.clone().add(new THREE.Vector3(3, -3, 0)), 4),
    broken: ({ live }) => {
      const tower = sites.find(({ kind }) => kind === 'clockTower');
      Object.assign(tower, { isAwake: true, structure: { pieces: [{ state: 'gone' }] } });
      live(0.5);
      Object.assign(tower, { isAwake: false, structure: null });
    },
  };
  for (const [name, down] of Object.entries(ways)) {
    const game = begin();
    down(game);
    assert.equal(game.things.hat.state, 'falling', name);
    game.live(40);
    const { place, state } = game.things.hat;
    assert.equal(state, 'lying', name);
    assert.ok(!waterAt(place.x, place.z) && Math.abs(place.y - groundHeight(place.x, place.z)) < 0.4, name);
    game.live(0.2, { feet: place });
    assert.deepEqual(game.told, ['hat'], name);
  }
});

test('telekinesis pulls the hat to her, if she aims at it', () => {
  const { things, told, live } = begin();
  const eyes = new THREE.Vector3(150, groundHeight(150, -20) + 1.7, -20);
  assert.equal(things.pull(eyes, new THREE.Vector3(0, 0, 1)), false, 'she looks elsewhere');
  assert.equal(things.pull(eyes, things.hat.place.clone().sub(eyes).normalize()), true);
  live(6, { feet: eyes });
  assert.deepEqual(told, ['hat']);
});

test('the wheel stands still until any magic frees it, and turns again after that', () => {
  const life = createTownLife(sites);
  const wheel = sites.find(({ kind }) => kind === 'waterWheel');
  wheel.isStuck = false; // the tests before this one share it
  const turn = () => { const before = wheel.angles.wheel; for (let i = 0; i < 40; i++) life.update(0.05, { clock: 0, feet: far, storm: new THREE.Vector4() }); return Math.abs(wheel.angles.wheel - before); };
  life.update(0.05, { clock: 0, feet: far, storm: new THREE.Vector4() });
  assert.ok(turn() > 0.5);
  const { things, told, live } = begin();
  live(0.1);
  for (let i = 0; i < 60; i++) turn();
  assert.ok(turn() < 0.12, 'it only trembles');
  things.magic(new THREE.Vector3(wheel.x + 2, wheel.y, wheel.z), 3);
  live(0.1);
  assert.deepEqual(told, ['wheel']);
  for (let i = 0; i < 5; i++) turn();
  assert.ok(turn() > 0.5);
});

test('a wheel that is broken to pieces is free too, so nothing is spoiled', () => {
  const wheel = sites.find(({ kind }) => kind === 'waterWheel');
  const { told, live } = begin();
  live(0.1);
  Object.assign(wheel, { isAwake: true, structure: { pieces: [{ state: 'gone' }] } });
  live(0.6);
  Object.assign(wheel, { isAwake: false, structure: null });
  assert.deepEqual(told, ['wheel']);
});

test('five lanterns swim on the lake, only at night, and burn again when she or her magic comes near', () => {
  const { things, told, live } = begin();
  live(0.5, { isNight: false });
  assert.equal(things.lanterns.filter(({ isShown }) => isShown).length, 0);
  live(1);
  assert.equal(things.lanterns.filter(({ isShown }) => isShown).length, 5);
  for (const { place } of things.lanterns) assert.ok(waterAt(place.x, place.z), 'on the water');
  things.magic(things.lanterns[0].place.clone(), 3);
  live(0.1, { feet: things.lanterns[1].place.clone().add(new THREE.Vector3(1, -1, 0)) });
  assert.deepEqual(told, ['lantern 0', 'lantern 1']);
  live(60);
  assert.equal(things.lanterns[0].state, 'home');
  assert.equal(things.lanterns[2].state, 'lost');
});

test('found lanterns are still at home after a reload, and what is not asked for is not there', () => {
  const { things, live } = begin({ had: { lantern: ['3'], hat: ['hat'], wheel: ['wheel'] } });
  live(0.2);
  assert.equal(things.lanterns[3].state, 'home');
  assert.equal(things.hat.state, 'taken');
  const other = begin({ needs: (event) => event !== 'lantern' });
  other.live(0.5);
  assert.equal(other.things.lanterns.filter(({ isShown }) => isShown).length, 0);
});

test('the light shows the way to the nearest lantern that is still lost', () => {
  const { things, live } = begin({ had: { lantern: ['0'] } });
  live(0.1);
  const at = things.placeOf('lantern', things.lanterns[2].place);
  assert.equal(at, things.lanterns[2].place);
  assert.ok(things.placeOf('hat', far).y > 10);
  assert.ok(things.placeOf('wheel', far));
  assert.equal(things.placeOf('ring', far), null);
});
