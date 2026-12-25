// Can she be beaten, and does it take 5 to 8 minutes? A player with human limits fights her without drawing, by the
// rules of region-kit (boss.js): one spell every 2.4 s, 15 of 100 miss, a leap when a warning ends, some too late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { BOSS, raniArena } from '../src/demon-rani-boss.js';
import { createIsle } from '../src/isle.js';

const kit = await import('../src/boss.js').catch(() => null);
const STEP = 0.05;
const BETWEEN = 2.4; // seconds from one spell to the next: looking where to, a sign, aiming
const AIM = 0.85;
const ORDER = ['ball', 'slash', 'lightning', 'fireball', 'telekinesis', 'flame', 'storm', 'slash', 'ice', 'hole'];

function seeded(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

function duel(seed, spells = ORDER) {
  const random = seeded(seed);
  const fight = createFight();
  const arena = raniArena(createIsle(new THREE.Vector3(0, 400, 0)));
  arena.setPull = () => {};
  const b = kit.createBoss(BOSS, { fight, arena, random, floorAt: arena.floorAt });
  const her = { feet: new THREE.Vector3(0, 400, -10), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  b.begin();
  const times = [];
  let form = 1;
  let falls = 0;
  let next = 1;
  let count = 0;
  let leapAt = null;
  let was = '';
  for (let t = 0; t < 1200; t += STEP) {
    fight.update(STEP);
    b.update(STEP, her);
    if (b.form !== form) {
      form = b.form;
      times.push(Math.round(t));
    }
    if (!fight.isOn) { // she has fallen: she stands up and goes on, as far as the time is concerned
      falls += 1;
      fight.begin(her.feet);
    }
    if (!b.isAlive) return { won: true, t, times, falls };
    if (b.state === 'announcing' && was !== 'announcing') leapAt = t + fight.announceTime(Math.max(...b.running.map((n) => BOSS.attacks[n].announces))) - 0.15 + (random() - 0.5) * 0.5;
    was = b.state;
    if (leapAt !== null && t >= leapAt) {
      leapAt = null;
      fight.leap(her.feet);
      her.feet.x = Math.max(-18, Math.min(18, her.feet.x + (random() < 0.5 ? -5 : 5)));
    }
    if (t >= next) {
      next = t + BETWEEN;
      const spell = spells[count++ % spells.length];
      if (random() < AIM) {
        const part = b.form === 3 ? 'gem' : b.data.hand ? 'hand' : random() < 0.7 ? 'armour' : 'face';
        b.hit(b.at.clone(), spell, BOSS.answers[spell].each ? 2 : 1, part); // what lasts works for two seconds
      }
    }
  }
  return { won: false, t: 1200, times, falls };
}

test('she can be beaten, and the fight takes 5 to 8 minutes', { skip: !kit && 'region-kit is not joined yet' }, () => {
  assert.deepEqual(kit.checkBoss(BOSS), []);
  const fights = [1, 2, 3, 4, 5].map((seed) => duel(seed));
  console.log(fights.map((f) => `${Math.round(f.t)} s (forms at ${f.times.join(', ')}; ${f.falls} falls)`).join('\n'));
  for (const fight of fights) assert.ok(fight.won && fight.t > 280 && fight.t < 500, `${fight.t}`);
});

test('no spell alone wins', { skip: !kit && 'region-kit is not joined yet' }, () => {
  for (const spell of ORDER) assert.ok(!duel(1, [spell]).won, spell);
});
