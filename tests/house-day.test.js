import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDay, DAY_LENGTH } from '../src/day.js';
import { shineOf } from '../src/foliage.js';
import { createHouseLife } from '../src/house-life.js';
import { villageSites } from '../src/villages.js';

const FAR = new THREE.Vector3(0, 0, 0);
const HOMES = ['farmhouse', 'cabin', 'stoneHouse', 'stiltHouse'];
const sites = villageSites().filter((s) => HOMES.includes(s.kind));
const part = (home, name) => home.asleep.pieces.filter((p) => p.lives.part === name);
const isShut = (p) => p.position.distanceTo(p.home.position) > 0.3;
const lampOf = (home) => part(home, 'lantern').find((p) => p.isWindow);
const look = { sun: { y: 0.5 }, rain: 0, snow: 0 };
const at = (life, height, seconds = 5) => { look.sun.y = height; for (let t = 0; t < seconds; t += 0.05) life.update(0.05, FAR); };

test('shutters are open by day and shut at night, but one or two windows of each home stay open', () => {
  const life = createHouseLife(sites, [], { look });
  at(life, 0.5);
  for (const home of life.homes) assert.ok(!part(home, 'shutter').some(isShut));
  at(life, -0.4);
  for (const home of life.homes) {
    const windows = Object.values(Object.groupBy(part(home, 'shutter'), (p) => p.lives.n));
    const open = windows.filter((list) => !list.some(isShut)).length;
    assert.ok(windows.length >= 3 && open >= 1 && open <= 2, `${home.site.kind}: ${open} of ${windows.length} are open`);
    assert.ok(windows.every((list) => list.every(isShut) || !list.some(isShut)));
  }
  at(life, 0.5);
  for (const home of life.homes) assert.ok(!part(home, 'shutter').some(isShut));
});

test('they do not all move at the same moment', () => {
  const life = createHouseLife(sites, [], { look });
  const seen = new Set();
  for (let height = 0.12; height > -0.06; height -= 0.01) {
    at(life, height, 3);
    seen.add(life.homes.flatMap((home) => part(home, 'shutter')).filter(isShut).length);
  }
  assert.ok(seen.size > 6, `${seen.size}`);
});

test('lanterns light at dusk, before the shutters close, and go out in the morning', () => {
  const life = createHouseLife(sites, [], { look });
  at(life, 0.5);
  for (const home of life.homes) assert.ok(shineOf(lampOf(home).color) < 0.05, home.site.kind);
  at(life, 0.085);
  for (const home of life.homes) assert.ok(shineOf(lampOf(home).color) > 0.95, home.site.kind);
  assert.ok(life.homes.flatMap((home) => part(home, 'shutter')).filter(isShut).length === 0);
  at(life, 0.3);
  for (const home of life.homes) assert.ok(shineOf(lampOf(home).color) < 0.05);
});

test('shut shutters lie flat before the window, whichever way the house looks', () => {
  const life = createHouseLife(sites, [], { look });
  at(life, -0.4);
  for (const home of life.homes) for (const p of part(home, 'shutter').filter(isShut)) {
    const pane = home.site.create().pieces.filter((q) => q.isWindow && !q.lives).sort((a, b) => a.position.distanceTo(p.position) - b.position.distanceTo(p.position))[0];
    const flat = p.position.clone().sub(pane.position).applyQuaternion(pane.rotation.clone().invert());
    const far = Math.min(Math.abs(flat.x), Math.abs(flat.z));
    assert.ok(far < 0.42 && flat.length() < 0.62, `${home.site.kind}: ${flat.toArray().map((v) => v.toFixed(2))}`);
    assert.ok(p.position.distanceTo(home.center) > pane.position.distanceTo(home.center) - 0.1, 'outside');
  }
});

test('through a real day and night of the game, also in rain', () => {
  const day = createDay();
  day.nextWeather();
  const life = createHouseLife(sites, [], { look: day.look });
  const shut = [];
  for (let t = 0; t < DAY_LENGTH; t += 0.25) {
    day.update(0.25);
    life.update(0.25, FAR);
    shut.push([day.time, life.homes.flatMap((home) => part(home, 'shutter')).filter(isShut).length]);
  }
  assert.ok(shut.filter(([time]) => time === 'day').every(([, count]) => count === 0));
  assert.ok(Math.min(...shut.filter(([time]) => time === 'night').slice(80, -80).map(([, count]) => count)) > 50);
});
