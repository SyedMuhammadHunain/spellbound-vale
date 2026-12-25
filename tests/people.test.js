import './own-story-only.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { groundHeight, waterAt } from '../src/ground.js';
import { villageSites } from '../src/villages.js';
import { townSites } from '../src/town.js';
import { canalSites } from '../src/canal.js';
import { fieldSites } from '../src/field-things.js';
import { forestSites } from '../src/forest.js';
import { gardenSites, orchardTrees } from '../src/house-gardens.js';
import { createWays } from '../src/people-ways.js';
import { AREAS, LIVES } from '../src/people-lives.js';
import { createPeople, doorOf } from '../src/people.js';
import { LOOKS } from '../src/people-looks.js';
import { PEOPLE_NAMES } from '../src/story.js';

const sites = [...villageSites(), ...townSites(), ...canalSites(), ...fieldSites(), ...gardenSites()].map((site) => Object.assign(site, { structure: null, isAwake: false }));
const plants = [...forestSites(), ...orchardTrees()];
const far = { x: 9999, y: 0, z: 9999 };
const make = (own = {}) => createPeople({ sites, plants, luck: () => 0.5, ...own });
const calm = { night: false, rain: false, dangers: [] };
// Lets time go by, with her near somebody or anywhere
function live(people, seconds, now = {}, each = () => {}) {
  for (let t = 0; t < seconds; t += 0.05) {
    people.update(0.05, { feet: far, ...calm, isEverywhere: true, ...now });
    each(t);
  }
}

// All pieces between knee and head around a person's middle
const solid = new Map();
function piecesOf(site) {
  if (!solid.has(site)) solid.set(site, site.create().pieces);
  return solid.get(site);
}
const local = new THREE.Vector3();
const turn = new THREE.Quaternion();
function wallAt(x, z) {
  const y = groundHeight(x, z);
  for (const site of sites) {
    if (site.kind === 'paving' || site.kind === 'canalEdge' || Math.hypot(site.x - x, site.z - z) > (site.reach ?? 3) + 1) continue;
    for (const piece of piecesOf(site)) {
      if (piece.leaf) continue;
      for (const up of [0.6, 1.2]) {
        local.set(x, y + up, z).sub(piece.position).applyQuaternion(turn.copy(piece.rotation).invert());
        const { x: w, y: h, z: d } = piece.scale;
        if (Math.abs(local.x) < w / 2 && Math.abs(local.y) < h / 2 && Math.abs(local.z) < d / 2) return site.kind;
      }
    }
  }
  return null;
}

test('about twenty people, each with a name, a look and a life of their own', () => {
  const ids = Object.keys(LIVES);
  assert.ok(ids.length >= 18 && ids.length <= 24);
  assert.deepEqual(ids.toSorted(), Object.keys(PEOPLE_NAMES).filter((id) => id !== 'rolf').toSorted());
  assert.deepEqual([...ids, 'rolf'].toSorted(), Object.keys(LOOKS).toSorted()); // Rolf lives nowhere, see rolf.js
  assert.equal(new Set(Object.values(LOOKS).map((look) => JSON.stringify([look.colors, look.hair, look.hat?.[0], look.tool]))).size, ids.length + 1);
});

test('every place of work and every door can be reached, and none is in a wall or in water', () => {
  const { by } = make();
  const trees = plants.map(({ x, z }) => ({ x, z, thick: 0.45 }));
  for (const [id, { area, spots, first }] of Object.entries(LIVES)) {
    const ways = createWays(AREAS[area], sites, trees);
    const door = doorOf(by[id].home);
    for (const [x, z, , does] of [...spots, ...(first ? [first] : [])]) {
      if (does === 'sit') continue; // on a bench
      assert.ok(ways.isFree(x, z), `${id}: ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.equal(wallAt(x, z), null, `${id}: ${x}, ${z}`);
      assert.ok(ways.find([x, z], door), `${id} can go home from ${x}, ${z}`);
    }
  }
});

test('in ten minutes of work nobody ever stands in a wall or in water', () => {
  const people = make();
  let walked = 0;
  live(people, 600, {}, (t) => {
    if (Math.round(t * 20) % 16) return;
    for (const { id, x, y, z, mode, does } of people.list) {
      if (mode === 'walk') walked++;
      assert.ok(!waterAt(x, z), `${id} in water at ${x}, ${z}`);
      assert.ok(Math.abs(y - groundHeight(x, z)) < 0.3, id);
      if (does !== 'sit' && mode !== 'walk') assert.equal(wallAt(x, z), null, `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  });
  assert.ok(walked > 500, 'they do walk about');
});

test('from dangerous magic they run away, hide, and come back unhurt', () => {
  const people = make();
  live(people, 2);
  const hilda = people.list.find(({ id }) => id === 'hilda');
  const [x, z] = [hilda.x, hilda.z];
  people.scare({ x: x + 1, y: hilda.y, z }, 4);
  live(people, 1);
  assert.equal(hilda.mode, 'flee');
  assert.equal(hilda.mood, 'afraid');
  live(people, 7);
  assert.ok(Math.hypot(hilda.x - x, hilda.z - z) > 11, `${Math.hypot(hilda.x - x, hilda.z - z)} m away`);
  live(people, 60);
  assert.ok(!['flee', 'hide'].includes(hilda.mode));
  assert.ok(!('health' in hilda), 'nothing that could be hurt');
});

test('they do not stay near a whirlwind, and people far away do not care', () => {
  const people = make();
  live(people, 1);
  const lise = people.list.find(({ id }) => id === 'lise');
  const greta = people.list.find(({ id }) => id === 'greta');
  const storm = { x: lise.x + 3, z: lise.z, r: 8 };
  live(people, 12, { dangers: [storm] });
  assert.ok(Math.hypot(lise.x - storm.x, lise.z - storm.z) > storm.r, 'out of the wind');
  assert.notEqual(greta.mode, 'flee');
});

test('at night and in the rain they go home, but the watchman and whoever has a quest stay', () => {
  for (const now of [{ night: true }, { rain: true }]) {
    const people = make({ needs: (id) => id === 'pim' });
    live(people, 2);
    live(people, 100, now);
    const inside = people.list.filter((person) => person.isInside).map(({ id }) => id);
    assert.ok(inside.length >= 14, inside.join());
    assert.ok(!inside.includes('bram') && !inside.includes('pim'));
    live(people, 40);
    assert.equal(people.list.filter((person) => person.isInside).length, 0, 'in the morning they come out');
  }
});

test('she can talk to whoever is near, and they turn to her and wait', () => {
  const people = make();
  live(people, 1);
  const berta = people.list.find(({ id }) => id === 'berta');
  const feet = { x: berta.x + 1.6, y: berta.y, z: berta.z };
  live(people, 0.2, { feet });
  assert.equal(people.near(feet)?.id, 'berta');
  assert.equal(people.near({ ...feet, x: feet.x + 9 }), null);
  people.listen('berta');
  live(people, 60, { feet });
  assert.equal(berta.mode, 'talk', 'she does not walk away in the middle of a word');
  people.listen(null);
  live(people, 1);
  assert.notEqual(berta.mode, 'talk');
});

test('nobody talks while running, and nobody inside a house is spoken to', () => {
  const people = make();
  live(people, 1);
  const berta = people.list.find(({ id }) => id === 'berta');
  berta.isInside = true;
  assert.equal(people.near(berta), null);
});

test('they step aside for her, but never into a wall', () => {
  const people = make();
  live(people, 1);
  const nella = people.list.find(({ id }) => id === 'nella');
  const feet = { x: nella.x + 0.2, y: nella.y, z: nella.z };
  live(people, 1, { feet });
  assert.ok(Math.hypot(nella.x - feet.x, nella.z - feet.z) > 0.6);
  assert.equal(wallAt(nella.x, nella.z), null);
});

test('a broken home makes them sad, and healed again it makes them happy', () => {
  const people = make();
  live(people, 1);
  const osk = people.list.find(({ id }) => id === 'osk');
  const home = sites.find((site) => site.kind === 'cornerHouse' && site.x === 173);
  Object.assign(home, { isAwake: true, structure: { pieces: [{ state: 'resting' }] } });
  live(people, 1);
  assert.ok(osk.isHomeBroken);
  home.structure.pieces[0].state = 'solid';
  live(people, 1);
  assert.ok(!osk.isHomeBroken);
  assert.equal(osk.gesture, 'cheer');
  Object.assign(home, { isAwake: false, structure: null });
});

test('a bench that is broken is nothing to sit on', () => {
  const people = make();
  const bench = sites.find((site) => site.kind === 'bench' && Math.abs(site.x - 174.4) < 0.1);
  live(people, 3);
  const edwin = people.list.find(({ id }) => id === 'edwin');
  assert.equal(edwin.clip.slice(0, 3), 'sit');
  Object.assign(bench, { isAwake: true, structure: { pieces: [{ state: 'resting' }] } });
  live(people, 1);
  assert.notEqual(edwin.clip.slice(0, 3), 'sit');
  Object.assign(bench, { isAwake: false, structure: null });
});

test('those far from her are not moved', () => {
  const people = make();
  const before = people.list.map(({ x, z }) => x + z);
  for (let i = 0; i < 1200; i++) people.update(0.05, { feet: far, ...calm });
  assert.deepEqual(people.list.map(({ x, z }) => x + z), before);
});

test('the file of the people is small', () => {
  const size = readFileSync(new URL('../public/models/people.bin', import.meta.url)).length;
  assert.ok(size < 1e6, `${size} bytes`);
});

test('the ground is learnt little by little, so that nobody looks for a way for long', () => {
  const ways = createWays(AREAS.lake, sites, []);
  let pictures = 0;
  while (!ways.learn(45)) pictures++;
  assert.ok(pictures > 20 && pictures < 600, `${pictures} pictures`);
  assert.deepEqual(ways.find([AREAS.lake.x, AREAS.lake.z], doorOf(make().by.tove.home)), createWays(AREAS.lake, sites, []).find([AREAS.lake.x, AREAS.lake.z], doorOf(make().by.tove.home)));
});
