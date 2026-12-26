import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { HESK } from '../src/beast-wolf.js';
import { imagesOf, SORREL } from '../src/beast-fox.js';
import { ODRAN } from '../src/lion.js';
import { actOf } from '../src/beast-fights.js';
import { AT, roarPose } from '../src/beast-scenes.js';

const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
const FIGHTS = [HESK, SORREL, ODRAN];
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// What a boss's functions get, as much of it as they use. See boss.js of the region kit.
function standIn(boss) {
  const b = {
    at: v(), facing: Math.PI, velocity: v(), data: {}, form: 1, state: 'announcing', share: 0, announce: 1, hazards: [], shots: [], hurts: 0,
    arena: { middle: v(), radius: boss.arena.radius, stones: [] },
    floorAt: () => 0,
    random: () => 0.3,
    flat: (a, c) => Math.hypot(a.x - c.x, a.z - c.z),
    keepIn: (place) => place ?? b.at,
    face(dt, to) { b.facing = Math.atan2(b.at.x - to.x, b.at.z - to.z); },
    walk() {},
    strike({ at, reach }) {
      if (at.distanceTo(b.feet) > reach) return 'missed';
      b.hurts += 1;
      return 'hurt';
    },
    wave() { b.waved = true; },
    shoot(shot) { b.shots.push(shot); },
    add(hazard) { b.hazards.push(hazard); return hazard; },
    tell() {},
    say() {},
  };
  return b;
}
const marks = () => {
  const list = [];
  return { list, circle: (...a) => list.push(a), ring: (...a) => list.push(a), cone: (...a) => list.push(a), line: (...a) => list.push(a), path: (...a) => list.push(a), ball: (...a) => list.push(a) };
};
// later: where she has leapt to, once it has been aimed
function play(boss, name, feet, later = null) {
  const attack = boss.attacks[name];
  const b = standIn(boss);
  b.feet = v(...feet);
  const her = { feet: b.feet, velocity: v(), looks: v(0, 0, -1) };
  attack.begin?.(b, her);
  if (later) b.feet.set(...later);
  const shown = marks();
  attack.warn(b, shown);
  assert.equal(b.hurts + b.shots.length + (b.waved ? 1 : 0), 0, `${boss.id} ${name} does nothing while it is announced`);
  assert.ok(shown.list.length > 0, `${boss.id} ${name} is shown`);
  b.state = 'attacking';
  for (let i = 1; i <= 20; i++) {
    b.share = i / 20;
    attack.during?.(b, attack.lasts / 20, her);
  }
  attack.end?.(b, her);
  return b;
}

test('all three answer all ten spells and give a warning of 0.8 s or more', () => {
  for (const boss of FIGHTS) {
    assert.deepEqual(Object.keys(boss.answers).sort(), [...SPELLS].sort(), boss.id);
    for (const answer of Object.values(boss.answers)) assert.ok(answer.does.length > 0 && answer.life >= 0);
    for (const [name, attack] of Object.entries(boss.attacks)) {
      assert.ok(attack.announces >= 0.8, `${boss.id} ${name}`);
      assert.equal(typeof attack.warn, 'function');
      assert.ok(boss.forms.some((form) => form.order.includes(name)), `${name} is in an order`);
    }
  }
  assert.equal(ODRAN.forms.length, 2);
  assert.deepEqual(ODRAN.before, [HESK, SORREL]);
  assert.equal(HESK.answers.heal.life, 0, 'heal never harms her');
});

test('each blow lands on her where it was shown, and not where it was not', () => {
  // [boss, attack, where she is hit (Odran looks to +z from the middle), where she is safe]
  const cases = [
    [HESK, 'swings', [0, 0, 2], [0, 0, -2]],
    [HESK, 'spring', [3, 0, 3], null],
    [HESK, 'howl', [0, 0, 4], [0, 0, 9]],
    [ODRAN, 'sweep', [1, 0, 3], [0, 0, -3]],
    [ODRAN, 'roar', [0, 0, 8], [8, 0, 0]],
    [ODRAN, 'paws', [0, 0, 3], [0, 0, -3]],
    [ODRAN, 'leap', [4, 0, 4], null],
    [ODRAN, 'circles', [4, 0, 4], null],
  ];
  for (const [boss, name, near, safe] of cases) {
    assert.ok(play(boss, name, near).hurts > 0, `${boss.id} ${name} hits`);
    if (safe) assert.equal(play(boss, name, near, safe).hurts, 0, `${boss.id} ${name} misses`);
    assert.equal(play(boss, name, [near[0], 6, near[2]]).hurts, 0, `${boss.id} ${name} does not reach her in the air`);
  }
  assert.ok(play(ODRAN, 'ring', [0, 0, 6]).waved, 'a ring runs out');
});

test('who stands still is hit by a leap, who leaves the circle is not', () => {
  for (const [boss, name] of [[HESK, 'spring'], [ODRAN, 'leap'], [ODRAN, 'circles']]) {
    const attack = boss.attacks[name];
    const b = standIn(boss);
    b.feet = v(3, 0, 3);
    const her = { feet: b.feet, velocity: v(), looks: v(0, 0, -1) };
    attack.begin(b, her);
    if (name === 'circles') {
      const [first, second] = b.data.circles;
      b.feet.copy(first).lerp(second, 0.5).setLength(3).add(v(3, 0, 3)); // between them
      while (b.data.circles.some((at) => b.flat(at, b.feet) < 2.2)) b.feet.x += 0.3;
    } else b.feet.x += 6;
    for (let i = 1; i <= 20; i++) {
      b.share = i / 20;
      attack.during(b, attack.lasts / 20, her);
    }
    assert.equal(b.hurts, 0, `${boss.id} ${name}`);
  }
});

test('a column keeps the roar from her', () => {
  const b = standIn(ODRAN);
  b.feet = v(0, 0, 8);
  b.arena.stones = [{ x: 0, z: 4, r: 0.8 }];
  b.share = 0.5;
  ODRAN.attacks.roar.during(b, 0.05, { feet: b.feet });
  assert.equal(b.hurts, 0);
});

test('false fire leaves one gap, and three images each burst at a touch', () => {
  let hit = 0;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.05;
    hit += play(SORREL, 'false-fire', [Math.sin(a) * 6, 0, Math.cos(a) * 6]).hurts;
  }
  assert.equal(hit, 7);
  const b = play(SORREL, 'images', [0, 0, 0]);
  assert.equal(imagesOf(b).length, 3);
  assert.equal(b.shots.length, 4, 'all four throw lights');
  imagesOf(b)[0].hit('fireball', imagesOf(b)[0], b);
  SORREL.always(b, 0.1);
  assert.equal(imagesOf(b).length, 2);
  SORREL.onHit(b, 'storm');
  assert.equal(imagesOf(b).length, 0, 'storm blows them all away');
});

test('every state of each has a movement that is in beast.bin', () => {
  const bytes = fs.readFileSync(new URL('../public/models/beast.bin', import.meta.url));
  const long = bytes.readUInt32LE(0);
  const clips = JSON.parse(bytes.subarray(4, 4 + long).toString()).clips.map((clip) => clip.name);
  for (const boss of FIGHTS) {
    const who = boss === ODRAN ? 'odran' : boss.id;
    for (const state of ['waiting', 'roaming', 'announcing', 'attacking', 'open', 'stunned', 'frozen', 'calm', 'changing', 'dead']) {
      for (const attack of Object.keys(boss.attacks)) {
        const act = actOf(who, { state, attack, share: 0.5, age: 1, data: {}, form: 1, velocity: v() });
        assert.ok(clips.includes(act.clip), `${who} ${state} ${attack}: ${act.clip}`);
      }
    }
  }
});

test('the old king kneels, laughs, lifts his head and roars', () => {
  assert.equal(roarPose(0.5).clip, 'kneel');
  assert.ok(roarPose(0.5).show.headUp < 0, 'his head is bowed');
  assert.ok(roarPose(AT.laugh + 0.5).show.jaw > 0.05, 'he laughs');
  const roar = roarPose(AT.roar + 1).show;
  assert.ok(roar.jaw > 0.9 && roar.headUp > 0.9 && roar.mane > 0.9);
  assert.ok(roarPose(AT.still + 1).show.jaw < 0.05);
});

// With the region kit there: its own test of a boss, and fights that are fought to their end
const kit = await import('../src/boss.js').catch(() => null);
test('the kit takes them, and each fight can be won by many spells but not by one', { skip: !kit && 'boss.js is not here yet' }, () => {
  assert.deepEqual(kit.checkBoss(ODRAN), []);
  const fight = { takeTurn: () => true, endTurn() {}, announceTime: (s) => s, strike: () => 'missed' };
  const run = (boss, spells, every) => {
    const b = kit.createBoss(boss, { fight, arena: { ...boss.arena, middle: v() }, floorAt: () => 0, random: () => 0.4 });
    b.begin();
    let [time, next, casts] = [0, 0, 0];
    const feet = v(0, 0, -8);
    while (b.isAlive && time < 900) {
      b.update(0.05, { feet, velocity: v(), looks: v(0, 0, 1) });
      time += 0.05;
      if ((next -= 0.05) > 0) continue;
      next = every;
      b.hit(b.at, spells[casts++ % spells.length], 0.8);
    }
    return time;
  };
  const many = SPELLS.filter((spell) => spell !== 'flame' && spell !== 'heal');
  const took = run(ODRAN, many, 1.6);
  assert.ok(took > 100 && took < 250, `Odran takes ${took.toFixed(0)} s`);
  assert.ok(run(HESK, many, 1.6) < 60 && run(SORREL, many, 1.6) < 60);
  assert.ok(run(ODRAN, ['ball'], 1.6) > took * 1.5, 'one spell alone is not enough');
});

test('his walk out of the palace and his roar can be played through', () => {
  const b = { at: new THREE.Vector3(), data: {}, facing: 0, floorAt: () => 0, arena: { middle: new THREE.Vector3(338, 0, 232) } };
  for (let age = 0; age <= ODRAN.entrance.long; age += 0.1) ODRAN.entrance.at(age, { b });
  assert.ok(Math.hypot(b.at.x - 338, b.at.z - 232) < 0.1, 'he stands in the middle of the court');
});
