import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { checkBoss, createBoss } from '../src/boss.js';
import { createFight } from '../src/fight.js';
import { BOSS } from '../src/goblin-king-boss.js';
import { checkBoss as keepsRegionRules } from '../src/region-list.js';

test('the King keeps the kit\'s rules of a boss', () => {
  assert.deepEqual(checkBoss(BOSS), []);
  assert.deepEqual(keepsRegionRules(BOSS), []);
});

test('in the kit\'s engine every attack of both forms comes, and he can be beaten', () => {
  const middle = new THREE.Vector3(BOSS.arena.middle.x, -4, BOSS.arena.middle.z);
  const fight = createFight();
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const b = createBoss(BOSS, { fight, arena: { ...BOSS.arena, middle, stones: [] }, floorAt: () => -4, random });
  const her = { feet: middle.clone(), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const marks = new Proxy({}, { get: () => () => {} });
  const seen = new Set();
  fight.begin(middle);
  b.begin();
  for (let t = 0; t < 400 && b.isAlive; t += 1 / 30) {
    her.feet.set(middle.x + Math.cos(t * 0.4) * 8, -4, middle.z + Math.sin(t * 0.4) * 8);
    b.update(1 / 30, her);
    b.warn(marks);
    if (b.attack) seen.add(b.attack);
    if (random() < 1 / 60) b.hit(b.at.clone(), ['ball', 'flame', 'fireball', 'slash'][Math.floor(random() * 4)], 1);
  }
  assert.equal(b.isAlive, false);
  for (const name of Object.keys(BOSS.attacks)) assert.ok(seen.has(name), `${name} never came`);
});
