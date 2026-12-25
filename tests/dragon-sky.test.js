// The life of the good dragons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDragonSky, DRAGONS, keepsAway, SPOTS } from '../src/dragon-sky.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, HOUSES, TOWERS, waterAt, waterHeight } from '../src/ground.js';

const DT = 1 / 30;
const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
const nose = (d) => ({ x: d.x + Math.sin(d.yaw) * d.size * 0.4, y: d.y + d.size * 0.3, z: d.z + Math.cos(d.yaw) * d.size * 0.4 });
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sky = (seed) => createDragonSky({ nosePlace: nose, random: dice(seed) });
const run = (s, seconds, her, each) => { for (let t = 0; t < seconds; t += DT) { s.update(DT, her); each?.(t); } };
const resting = (s) => s.dragons.find((d) => d.state === 'rest');

test('twelve, from 1.5 m to 14 m, of three builds and six colours', () => {
  assert.equal(DRAGONS.length, 12);
  assert.deepEqual([Math.min(...DRAGONS.map((d) => d[0])), Math.max(...DRAGONS.map((d) => d[0]))], [1.5, 14]);
  assert.deepEqual([...new Set(DRAGONS.map((d) => d[1]))].sort(), [0, 1, 2]);
  assert.equal(new Set(DRAGONS.map((d) => d[2])).size, 6);
});

test('the places where they rest are dry, nearly flat and free of trees and houses', () => {
  const trees = forestSites();
  for (const [x, z] of SPOTS) {
    const height = groundHeight(x, z);
    const water = waterAt(x, z);
    assert.ok(!water || waterHeight(water) < height, `water at ${x}, ${z}`);
    for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) assert.ok(Math.abs(groundHeight(x + dx, z + dz) - height) < 1.2, `steep at ${x}, ${z}`);
    assert.ok(!trees.some((s) => Math.hypot(s.x - x, s.z - z) < 7), `a tree at ${x}, ${z}`);
    assert.ok([...TOWERS, ...HOUSES].every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 10));
    assert.ok(!keepsAway(x, height + 3, z));
  }
});

test('in three minutes they circle, land, rest and take off again, never into the ground or over roofs', () => {
  const s = sky(3);
  const seen = new Set();
  let next = 0;
  run(s, 180, null, (t) => {
    for (const d of s.dragons) seen.add(d.state);
    if (t < next) return;
    next += 1;
    for (const d of s.dragons) {
      assert.ok([d.x, d.y, d.z, d.yaw, d.pose.flap, d.pose.neckPitch].every(Number.isFinite), d.state);
      assert.ok(d.y > groundHeight(d.x, d.z) - 0.5, `${d.number} ${d.state} under the ground by ${groundHeight(d.x, d.z) - d.y}`);
      if (d.state === 'circle') {
        assert.ok(d.y > groundHeight(d.x, d.z) + 8, `${d.number} too low`);
        assert.ok(!keepsAway(d.x, d.y, d.z), `${d.number} at ${d.x}, ${d.z}`);
      }
    }
  });
  for (const state of ['circle', 'land', 'rest', 'sleep', 'climb']) assert.ok(seen.has(state), `never ${state}`);
});

test('no spell hurts, holds or moves a good dragon; magic nearby sends resting ones up, Heal makes them dance', () => {
  for (const spell of SPELLS) {
    const s = sky();
    const d = resting(s);
    const { size, x, z } = d;
    s.magic({ x: d.x + 3, y: d.y + 1, z: d.z }, spell);
    assert.equal(d.state, spell === 'heal' ? 'dance' : 'climb', spell);
    assert.deepEqual([d.size, d.x, d.z, d.life], [size, x, z, undefined]);
    run(s, 8);
    assert.ok(d.y >= groundHeight(d.x, d.z) - 0.5);
  }
});

test('magic far away does nothing, and a flying one does not mind it', () => {
  const s = sky();
  const before = s.dragons.map((d) => d.state);
  s.magic({ x: 5000, y: 0, z: 0 }, 'fireball');
  const flying = s.dragons.find((d) => d.state === 'circle');
  s.magic(flying, 'fireball');
  assert.deepEqual(s.dragons.map((d) => d.state), before);
});

test('a resting one looks at her when she comes near, and lets her stroke its nose', () => {
  const s = sky();
  const d = resting(s);
  const side = d.yaw + 0.9;
  const her = { place: { x: d.x + Math.sin(side) * 9, y: d.y, z: d.z + Math.cos(side) * 9 }, yaw: 0, isFlying: false };
  run(s, 2, her);
  assert.ok(d.pose.neckYaw > 0.2 && d.pose.headYaw > 0.1, `${d.pose.neckYaw}`);
  assert.equal(s.stroke(her.place), null);
  const at = nose(d);
  assert.equal(s.stroke({ x: at.x + 1, y: d.y, z: at.z }), d);
  assert.equal(d.state, 'stroked');
  run(s, 1, her);
  assert.ok(d.pose.neckPitch < -0.4 && d.pose.blink > 0.5, 'it lowers its head and half shuts its eyes');
});

test('a flying one comes beside her broom, rolls, and goes back', () => {
  const s = sky();
  const d = s.dragons.find((o) => o.state === 'circle' && o.circle === 2);
  const her = { place: { x: d.x + 10, y: d.y, z: d.z + 10 }, yaw: 0, isFlying: true };
  let most = 0;
  s.update(DT, her);
  assert.equal(d.state, 'beside');
  run(s, 10, her, () => {
    her.place.z -= 12 * DT;
    most = Math.max(most, Math.abs(d.roll));
  });
  assert.ok(Math.hypot(d.x - her.place.x, d.z - her.place.z) < 22, `${Math.hypot(d.x - her.place.x, d.z - her.place.z)}`);
  assert.ok(most > 3, `rolled ${most}`);
  run(s, 12, her);
  assert.notEqual(d.state, 'beside');
});
