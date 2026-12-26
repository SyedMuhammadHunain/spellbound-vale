// Can he be beaten, and how long does it take? A player with human limits fights him without drawing, by the rules
// that all bosses share (boss.js): one spell every 2.4 s, 15 of 100 miss, a leap when a warning ends, some too late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { checkBoss, createBoss } from '../src/boss.js';
import { createFight } from '../src/fight.js';
import { BOSS, giantBoss, joint, plateAt, splinter } from '../src/stone-giant-boss.js';

const STEP = 0.05;
const BETWEEN = 2.4; // seconds from one spell to the next: looking where to, a sign, aiming
const AIM = 0.85;
const ORDER = ['ball', 'slash', 'lightning', 'fireball', 'telekinesis', 'flame', 'storm', 'slash', 'ice', 'hole'];
const PLATES = [['kneeL', 'shinL'], ['chest', 'chest'], ['forearmL', 'forearmL'], ['kneeR', 'shinR']];

function seeded(seed) {
  let s = (seed * 2654435761) % 4294967296;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

function duel(seed, { spells = ORDER, dodges = true } = {}) {
  const random = seeded(seed);
  const boss = giantBoss();
  const fight = createFight();
  const arena = { ...boss.arena, middle: new THREE.Vector3(boss.arena.middle.x, 0, boss.arena.middle.z) };
  const b = createBoss(boss, { fight, arena, random, floorAt: () => 0 });
  const her = { feet: new THREE.Vector3(arena.middle.x, 0, arena.middle.z - 20), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, 1) };
  fight.begin(her.feet.clone());
  b.begin();
  let falls = 0;
  let next = 1;
  let count = 0;
  let leapAt = null;
  let was = '';
  let side = 1;
  for (let t = 0; t < 900; t += STEP) {
    fight.update(STEP);
    b.update(STEP, her);
    if (!fight.isOn) {
      falls += 1;
      fight.begin(her.feet.clone());
    }
    if (!b.isAlive) return { won: true, t, falls, form: b.form };
    if (dodges && b.state === 'announcing' && was !== 'announcing') leapAt = t + fight.announceTime(Math.max(...b.running.map((n) => boss.attacks[n].announces))) - 0.15 + (random() - 0.5) * 0.5;
    was = b.state;
    if (leapAt !== null && t >= leapAt) {
      leapAt = null;
      fight.leap(her.feet);
      side = random() < 0.5 ? -1 : 1;
      her.feet.x = THREE.MathUtils.clamp(her.feet.x + side * 8, b.at.x - 14, b.at.x + 14);
    }
    if (t >= next) {
      next = t + BETWEEN;
      const spell = spells[count % spells.length];
      count += 1;
      if (random() >= AIM) continue;
      const [plate, part] = PLATES.find(([name]) => b.data.plates[name].stage < 3) ?? ['brow', 'head'];
      const point = b.form === 2 ? splinter(b) : random() < 0.6 ? plateAt(b, plate) : joint(b, 'hipL');
      b.hit(point, spell, boss.answers[spell].each ? 2 : 1, b.form === 2 ? 'chest' : part);
    }
  }
  return { won: false, t: 900, falls, form: b.form };
}

test('he can be beaten, and the fight takes 2 to 5 minutes', () => {
  assert.deepEqual(checkBoss(BOSS), []);
  const fights = [1, 2, 3, 4, 5].map((seed) => duel(seed));
  console.log(fights.map((f) => `${Math.round(f.t)} s, ${f.falls} falls`).join('; '));
  for (const fight of fights) assert.ok(fight.won && fight.t > 120 && fight.t < 300, `${fight.t}`);
});

test('one who never leaps falls', () => {
  assert.ok(duel(2, { dodges: false }).falls > 0);
});

test('no spell alone wins in that time', () => {
  for (const spell of ORDER) {
    const only = duel(1, { spells: [spell] });
    assert.ok(!only.won || only.t > 300, `${spell} ${only.t}`);
  }
});
