// Can she be beaten? A player with human limits fights her many times, without drawing: she sees what Aurelle does
// 0.3 s late, casts every 1.2 s and misses 15 of 100 times, leaps a little early or late, and now and then forgets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';
import { ATTACKS, HALOS, isInGap, LANCE, morningWay, nearestOn, SHARDS } from '../src/goddess.js';
import { FLOOR, MIDDLE, RING } from '../src/sky-temple.js';
import { createStandIn } from './goddess-stand-in.js';

const STEP = 0.05;
const LATE = 0.3;
const AIM = 0.85;
const BETWEEN = 1.2;
const WALK = 5.5;
const LEAP = { far: 5, time: 0.35, again: 1 };
const ORDER = ['ball', 'slash', 'lightning', 'fireball', 'storm', 'telekinesis', 'fireball', 'hole', 'ice', 'lightning', 'slash', 'flame', 'heal'];

function seeded(seed) {
  let s = (seed * 2654435761) % 4294967296;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

function duel(seed, spells = ORDER, { dodges = true } = {}) {
  const random = seeded(seed);
  const fight = createFight();
  const b = createStandIn({ fight, random });
  const her = { feet: new THREE.Vector3(MIDDLE.x, FLOOR, MIDDLE.z + 9), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  b.begin();
  const ready = {};
  let [next, spell, leapReady, leaping, jumping] = [0, 0, 0, 0, 0];
  let leapAt = null;
  let planned = null;
  const leapWay = new THREE.Vector3();
  const way = new THREE.Vector3();

  for (let t = 0; t < 400; t += STEP) {
    fight.update(STEP);
    b.update(STEP, her);
    if (!fight.isOn) return { won: false, t };
    if (b.life <= 0) return { won: true, t };

    // What she has seen of the announcement tells her when it will come, and where to be.
    const attack = b.state === 'announcing' || b.state === 'attacking' ? b.attack : null;
    if (attack && planned !== b.data[attack] && b.age > LATE) {
      planned = b.data[attack];
      const left = b.state === 'announcing' ? fight.announceTime(ATTACKS[attack].announces) - b.age : 0;
      const forgets = random() < 0.15;
      const comes = { lance: 0, mornings: 0, ring: 0.7, wind: 0.3 }[attack];
      if (dodges && !forgets && comes !== undefined) leapAt = t + Math.max(0, left + comes + (random() - 0.5) * 0.3);
    }
    if (leapAt !== null && t >= leapAt && t >= leapReady) {
      leapAt = null;
      leapReady = t + LEAP.again;
      leaping = LEAP.time;
      way.subVectors(b.at, her.feet).setY(0).normalize();
      leapWay.set(way.z, 0, -way.x);
      if (random() < 0.5) leapWay.negate();
      fight.leap(her.feet);
    }
    // The low halo is jumped, if she sees it in time.
    const low = b.data.halos?.[0];
    if (dodges && low && b.state === 'attacking' && jumping <= -0.3 && Math.abs(Math.hypot(her.feet.x - b.data.haloAt.x, her.feet.z - b.data.haloAt.z) - low.r - HALOS.pace * 0.2) < 1.2 && random() < 0.6) jumping = 0.55;
    jumping -= STEP;
    her.feet.y = FLOOR + (jumping > 0 ? 1.2 : 0);

    // Walking: she keeps about 9 m from the goddess, in the ring.
    way.subVectors(her.feet, b.at).setY(0);
    const gap = way.length() || 1;
    way.multiplyScalar((gap < 8 ? WALK : gap > 12 ? -WALK : 0) / gap);
    if (leaping > 0) way.copy(leapWay).multiplyScalar(LEAP.far / LEAP.time);
    leaping -= STEP;
    her.feet.addScaledVector(way, STEP);
    const [dx, dz] = [her.feet.x - MIDDLE.x, her.feet.z - MIDDLE.z];
    const out = Math.hypot(dx, dz);
    if (out > RING) her.feet.set(MIDDLE.x + (dx / out) * RING, her.feet.y, MIDDLE.z + (dz / out) * RING);

    // Casting
    next -= STEP;
    if (next > 0 || !['roaming', 'resting', 'announcing', 'attacking', 'stunned', 'frozen', 'calm'].includes(b.state)) continue;
    let name = null;
    for (let i = 0; i < spells.length && !name; i++) {
      const one = spells[(spell + i) % spells.length];
      if ((ready[one] ?? 0) <= t) [name, spell] = [one, spell + i + 1];
    }
    if (!name) continue;
    next = BETWEEN;
    ready[name] = t + SPELLS[name].cooldown;
    if (random() > AIM) continue;
    const { mornings } = b.data;
    const point = b.attack === 'mornings' && mornings ? mornings.images[random() < 0.7 ? mornings.truth : 0].at : b.at;
    const lasts = { storm: 2.5, hole: 2 }[name] ?? 1;
    b.hit(point, name, lasts);
  }
  return { won: false, t: 400 };
}

const many = (count, ...args) => Array.from({ length: count }, (_, i) => duel(i + 1, ...args));

test('a player who dodges and uses all her spells mostly wins, in 2 to 4 minutes', () => {
  const fights = many(20);
  const won = fights.filter((f) => f.won);
  const times = won.map((f) => f.t).sort((a, c) => a - c);
  assert.ok(won.length >= 15, `${won.length} of 20 won`);
  const middle = times[Math.floor(times.length / 2)];
  assert.ok(middle > 110 && middle < 250, `the middle fight took ${middle.toFixed(0)} s: ${times.map((x) => x.toFixed(0))}`);
});

test('who never dodges loses', () => {
  const won = many(10, ORDER, { dodges: false }).filter((f) => f.won);
  assert.ok(won.length <= 3, `${won.length} of 10 won without dodging`);
});

for (const spell of ['ball', 'flame', 'slash', 'fireball']) {
  test(`${spell} alone does not win`, () => {
    assert.equal(many(5, [spell]).filter((f) => f.won && f.t < 250).length, 0);
  });
}
