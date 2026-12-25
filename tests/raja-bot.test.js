// Can he be beaten? A player with human limits fights him many times, without drawing: she turns at most 200 degrees
// a second, sees what he does 0.3 s late, leaps with Q a little too early or late, uses every spell, and 15 of 100 miss.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';
import { ATTACKS, createRaja } from '../src/raja.js';

const STEP = 0.05;
const LATE = 0.3; // seconds until she has seen something
const TURN = (200 / 180) * Math.PI; // a second
const AIM = 0.85;
const BETWEEN = 1.2; // seconds from one spell to the next: a number key, aim, click
const LEAP = { far: 5, time: 0.35, again: 1 };
const ORDER = ['ball', 'slash', 'lightning', 'fireball', 'storm', 'telekinesis', 'fireball', 'hole', 'ice', 'lightning', 'slash', 'fireball', 'heal'];
const TRAVELS = { fireball: 0.4, ball: 1, ice: 0.3, lightning: 0.12, hole: 0.5 };

function seeded(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

function duel(seed) {
  const random = seeded(seed);
  const fight = createFight();
  const box = { x0: -11, x1: 11, z0: -13, z1: 13 };
  const stones = [-8.5, -3, 2.5, 8].flatMap((z) => [-6, 6].map((x) => ({ x, z, r: 0.85 })));
  const raja = createRaja({ arena: { middle: new THREE.Vector3(0, 0, -5), radius: 20, stones, box }, fight, floorAt: () => 0, random });
  const her = { feet: new THREE.Vector3(0, 0, 9), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  raja.begin();
  const ready = {};
  const flying = [];
  const seen = []; // snapshots, the oldest first
  let yaw = 0;
  let next = 0;
  let spell = 0;
  let leapAt = null;
  let leapReady = 0;
  let leaping = 0;
  let planned = '';
  const leapWay = new THREE.Vector3();
  const lasting = [];

  for (let t = 0; t < 300; t += STEP) {
    fight.update(STEP);
    raja.update(STEP, her);
    if (!fight.isOn) return { won: false, t };
    if (!raja.isAlive) return { won: true, t };
    seen.push({ t, state: raja.state, attack: raja.attack, cut: raja.cut, share: raja.share, announce: raja.announce, at: raja.at.clone(), up: raja.up,
      arrows: raja.arrows.filter((a) => a.isFlying && !a.isSent).map((a) => a.at.clone()), rings: raja.rings.map((r) => ({ at: r.at, r: r.r, isPast: r.isPast })) });
    while (seen[0].t < t - LATE) seen.shift();
    const now = seen[0];

    // What she has seen of his announcement tells her when it will come.
    const key = `${now.attack} ${now.cut} ${raja.lines.length}`;
    if (now.state === 'announcing' && key !== planned) {
      planned = key;
      const left = ATTACKS[now.attack].announces * (1 - now.share) - LATE;
      const comes = { cuts: 0.15, lines: 0.15, star: 0.3, sun: 0.35, arrows: 9 }[now.attack];
      if (comes < 9) leapAt = t + Math.max(0, left + comes + (random() - 0.5) * 0.3);
    }
    if (now.state !== 'announcing') planned = '';
    const near = now.arrows.some((a) => a.distanceTo(her.feet) < 6) || now.rings.some((r) => !r.isPast && Math.abs(Math.hypot(her.feet.x - r.at.x, her.feet.z - r.at.z) - r.r - 3) < 1);
    if ((near && leapAt === null) && random() < 0.5) leapAt = t;
    if (leapAt !== null && t >= leapAt && t >= leapReady) {
      leapAt = null;
      leapReady = t + LEAP.again;
      leaping = LEAP.time;
      // aside from him, and away from walls
      leapWay.subVectors(now.at, her.feet).setY(0).normalize();
      leapWay.set(leapWay.z, 0, -leapWay.x);
      if (random() < 0.5) leapWay.negate();
      if (Math.abs(her.feet.x + leapWay.x * LEAP.far) > 10 || Math.abs(her.feet.z + leapWay.z * LEAP.far) > 12) leapWay.negate();
      fight.leap(her.feet);
    }
    // Walking: she keeps about 9 m from him.
    const away = new THREE.Vector3().subVectors(her.feet, now.at).setY(0);
    const gap = away.length();
    const walk = leaping > 0 ? leapWay.clone().multiplyScalar(LEAP.far / LEAP.time) : away.normalize().multiplyScalar(gap < 8 ? 6 : gap > 12 ? -6 : 0);
    leaping -= STEP;
    her.feet.addScaledVector(walk, STEP);
    her.feet.x = THREE.MathUtils.clamp(her.feet.x, -10.4, 10.4);
    her.feet.z = THREE.MathUtils.clamp(her.feet.z, -12.4, 12.4);

    // Looking and casting
    const wanted = Math.atan2(her.feet.x - now.at.x, her.feet.z - now.at.z);
    const off = Math.atan2(Math.sin(wanted - yaw), Math.cos(wanted - yaw));
    yaw += THREE.MathUtils.clamp(off, -TURN * STEP, TURN * STEP);
    if (t >= next && Math.abs(off) < 0.15 && leaping <= 0) {
      let name = fight.life < 45 ? 'heal' : ORDER[spell % ORDER.length];
      if (name === 'heal' && fight.life >= 45) name = ORDER[++spell % ORDER.length];
      if ((ready[name] ?? 0) <= t) {
        ready[name] = t + SPELLS[name].cooldown;
        next = t + BETWEEN;
        spell += 1;
        const isHit = random() < AIM;
        if (name === 'heal' && fight.life < 45) fight.heal();
        else if (name === 'storm' || name === 'hole') { if (isHit) lasting.push({ name, until: t + (name === 'storm' ? 5 : 3) }); }
        else if (isHit) flying.push({ name, at: t + (TRAVELS[name] ?? 0.1) });
      } else spell += 1;
    }
    for (const one of [...flying]) {
      if (t < one.at) continue;
      flying.splice(flying.indexOf(one), 1);
      const answer = raja.hit(raja.at, one.name);
      for (let i = 0; i < answer.tears; i++) raja.lose(['hornL', 'hornR', 'sword'][Math.floor(random() * 6)] ?? 'none');
    }
    for (const one of lasting) if (t < one.until) raja.hit(raja.at, one.name, STEP);
  }
  return { won: false, t: 300 };
}

test('a player with human limits wins most of her fights, in two to four minutes', () => {
  const fights = Array.from({ length: 10 }, (_, i) => duel(i + 1));
  const wins = fights.filter((f) => f.won);
  if (process.env.SHOW) console.log(fights.map((f) => `${f.won ? 'won' : 'lost'} ${Math.round(f.t)}`).join(', '));
  assert.ok(wins.length >= 6, `${wins.length} of 10`);
  assert.ok(wins.every((f) => f.t >= 110 && f.t <= 250), wins.map((f) => Math.round(f.t)).join(' '));
});
