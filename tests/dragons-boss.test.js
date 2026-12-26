// Vorrak's rules. The tests of a whole fight need the kit's boss.js and fight.js; until they are joined, those are skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOSS, breathWay, CHANGE, mouthOf, sideOf } from '../src/dragons-boss.js';

const kit = await import('../src/boss.js').catch(() => null);
const fights = kit ? await import('../src/fight.js') : null;
const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

test('two forms, six attacks, each announced and shown, and an answer to all ten spells', () => {
  assert.equal(BOSS.forms.length, 2);
  assert.deepEqual(BOSS.forms.flatMap((f) => f.order), ['breath', 'shards', 'dive', 'sweep', 'rings', 'lunge']);
  for (const [name, a] of Object.entries(BOSS.attacks)) {
    assert.ok(a.announces >= 1 && a.lasts > 0 && a.life > 0 && a.life <= 30, name);
    assert.equal(typeof a.warn, 'function', name);
  }
  for (const spell of SPELLS) assert.ok(BOSS.answers[spell].does, spell);
  assert.deepEqual([BOSS.answers.telekinesis.life, BOSS.forms[1].from], [0, 0.5]);
});

// A stand-in for the rules: enough to run one attack
function lone(name, her) {
  const struck = [];
  const shot = [];
  const b = {
    at: V(0, ['sweep', 'rings', 'lunge'].includes(name) ? 0 : 17, 0), facing: 0, velocity: V(), form: 2, state: 'announcing', attack: name, share: 0, announce: 0, data: {},
    arena: { middle: V(), radius: 21 }, broken: new Set(), random: () => 0.5, floorAt: () => 0,
    strike(blow) { struck.push(blow); return 'missed'; }, shoot: (s) => shot.push(s), keepIn: (p) => p, flat: (a, c) => Math.hypot(a.x - c.x, a.z - c.z),
  };
  b.facing = Math.atan2(b.at.x - her.feet.x, b.at.z - her.feet.z);
  const attack = BOSS.attacks[name];
  const marks = [];
  const draw = new Proxy({}, { get: (_, kind) => () => marks.push(kind) });
  attack.begin(b, her);
  for (let i = 1; i <= 10; i++) {
    b.announce = i / 10;
    attack.warn(b, draw);
  }
  const early = struck.length + shot.length;
  b.state = 'attacking';
  const step = attack.lasts / 40;
  for (let i = 1; i <= 40; i++) {
    b.share = i / 40;
    attack.during(b, step, her);
  }
  return { b, struck, shot, early, marks };
}

const reaches = (blow, feet) => feet.distanceTo(blow.at) <= (blow.reach ?? 1);

test('nothing strikes while an attack is only announced, and each strikes her where she stood', () => {
  for (const name of Object.keys(BOSS.attacks)) {
    const flies = ['breath', 'shards', 'dive'].includes(name);
    const her = { feet: flies ? V(0, 14, 25) : V(0, 0, 9), velocity: V(), looks: V(0, 0, -1) };
    const { struck, shot, early, marks } = lone(name, her);
    assert.equal(early, 0, `${name} struck early`);
    assert.ok(marks.length > 0, `${name} shows nothing`);
    if (name === 'shards') assert.equal(shot.length, 8);
    else assert.ok(struck.some((blow) => reaches(blow, her.feet)), `${name} misses her`);
  }
});

test('the tail passes under her when she flies above it, and lightning only strikes the rings', () => {
  const high = { feet: V(0, 4, 8), velocity: V(), looks: V(0, 0, -1) };
  assert.equal(lone('sweep', high).struck.length, 0);
  const { b, struck } = lone('rings', { feet: V(0, 0, 9), velocity: V(), looks: V() });
  assert.ok(b.data.rings.length >= 5);
  assert.ok(!struck.some((blow) => reaches(blow, V(14, 0, -14))));
});

test('his breath comes from his mouth and sweeps from one side to the other', () => {
  const her = { feet: V(0, 14, 25), velocity: V(), looks: V() };
  const { b } = lone('breath', her);
  assert.ok(mouthOf(b).z > 6 && mouthOf(b).y > b.at.y);
  assert.ok(Math.sign(breathWay(b, 0).x) !== Math.sign(breathWay(b, 1).x));
});

test('which side of him a place is on goes by the way he looks', () => {
  const b = { at: V(), facing: Math.PI }; // he looks along +z, so his R wing is at +x
  assert.equal(sideOf(b, V(5, 0, 0)), 'R');
  assert.equal(sideOf(b, V(-5, 0, 0)), 'L');
});

// ---- Whole fights, with the kit ----
const DT = 1 / 60;
function meet({ random = Math.random } = {}) {
  const hurts = [];
  const told = [];
  const fight = fights.createFight({ onHurt: (blow) => hurts.push(blow.life) });
  const her = { feet: V(0, 17, 25), velocity: V(), looks: V(0, 0, -1) };
  const b = kit.createBoss(BOSS, { fight, random, arena: { ...BOSS.arena, middle: V() }, floorAt: () => 0, tell: (what, more) => told.push({ what, more }) });
  fight.begin(her.feet);
  b.begin();
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      b.update(DT, her);
      each(t);
    }
  };
  return { b, fight, her, hurts, told, run };
}

test('the kit accepts him', { skip: !kit }, () => assert.deepEqual(kit.checkBoss(BOSS), []));

test('a form cannot be skipped, and at half his life the wing that was hit more breaks and he crashes onto the top', { skip: !kit }, () => {
  const m = meet();
  m.run(1);
  for (let i = 0; i < 60 && m.b.form === 1; i++) m.b.hit(m.b.at.clone().add(V(6, 0, 0)), SPELLS[i % 10], 2, 'wingR');
  assert.deepEqual([m.b.form, m.b.state, m.b.life], [2, 'changing', BOSS.life / 2]);
  let past = Infinity;
  m.run(CHANGE.crashes + 0.3, () => { past = Math.min(past, m.b.at.distanceTo(m.her.feet)); });
  assert.ok(m.b.broken.has('wingR') && !m.b.broken.has('wingL'));
  assert.ok(past < 9, `he fell ${past} m from her`);
  assert.ok(Math.hypot(m.b.at.x, m.b.at.z) < 1 && Math.abs(m.b.at.y) < 0.1, `${m.b.at.toArray()}`);
  assert.equal(m.hurts.length, 0, 'the fall hurts nobody');
  m.run(CHANGE.long);
  assert.notEqual(m.b.state, 'changing');
});

test('no one spell is enough to fell him', { skip: !kit }, () => {
  for (const spell of SPELLS) {
    const m = meet();
    m.run(1);
    for (let i = 0; i < 90; i++) {
      m.b.hit(m.b.at, spell, 1, 'body');
      m.run(1);
    }
    assert.ok(m.b.life > 0, `${spell} alone: ${m.b.life}`);
  }
});

// A player with human limits: she sees an attack after it has begun to be shown, leaps out of most, casts every second
// and a half and misses some, and changes her spell after two casts.
function bot(seed, skill) {
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const m = meet({ random: dice });
  let waits = 1.5;
  let casts = 0;
  let seen = null;
  let falls = 0;
  let t = 0;
  for (; t < 420 && m.b.isAlive; t += DT) {
    m.fight.update(DT);
    m.b.update(DT, m.her);
    const ground = m.b.form === 2;
    if (m.b.state !== 'changing') m.her.feet.set(0, ground ? 0 : 17, ground ? 12 : 25);
    if (m.b.state === 'attacking') {
      if (seen !== m.b.attack) {
        seen = m.b.attack;
        if (dice() < skill) m.fight.leap(m.her.feet);
      }
    } else seen = null;
    waits -= DT;
    if (waits <= 0 && m.b.state !== 'changing') {
      waits = 1.4 + dice() * 0.5;
      const spell = ['fireball', 'lightning', 'slash', 'ball', 'ice', 'flame', 'heal', 'hole'][Math.floor(casts++ / 2) % 8];
      if (dice() < (ground ? 0.85 : 0.7)) m.b.hit(m.b.at, spell, BOSS.answers[spell].each ? 1.5 : 1, ['body', 'head', 'wingL', 'wingR'][Math.floor(dice() * 4)]);
    }
    if (!m.fight.isOn) {
      falls++;
      m.fight.begin(m.her.feet);
    }
  }
  return { t: Math.round(t), falls, won: !m.b.isAlive, hurts: m.hurts.length };
}

test('a player with human limits wins in two to four minutes', { skip: !kit }, () => {
  const runs = [3, 11, 29, 57, 101].map((seed) => bot(seed, 0.6));
  for (const r of runs) assert.ok(r.won && r.t > 115 && r.t < 245, JSON.stringify(runs));
});

test('circling on the broom alone does not save her: a passive player falls, in the air and on the top', { skip: !kit }, async () => {
  const { circleWish } = await import('../src/sky-fight.js');
  for (const form of [1, 2]) {
    const m = meet({ random: (() => { let s = 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; })() });
    if (form === 2) {
      m.b.hit(V(), 'ball', 100, 'body');
      m.run(CHANGE.long + 1);
      m.fight.begin(m.her.feet);
    }
    m.her.feet.set(0, 0, 13);
    const wish = V();
    let fell = null;
    for (let t = 0; t < 150 && fell === null; t += DT) {
      m.fight.update(DT);
      circleWish(m.her.feet, m.b.at, wish, form === 2 ? 2.5 : -Infinity, form === 2 ? 11 : 25);
      m.her.velocity.lerp(wish.multiplyScalar(22), 1 - Math.exp(-DT * 2)); // as fast as the broom, see flight.js
      m.her.feet.addScaledVector(m.her.velocity, DT);
      m.b.update(DT, m.her);
      if (!m.fight.isOn) fell = t;
    }
    assert.ok(fell > 20 && fell < 120, `form ${form}: ${fell}`);
  }
});

test('a whirlwind that catches all of him counts little more than one spell', { skip: !kit }, () => {
  const m = meet();
  m.run(1);
  for (const part of ['body', 'head', 'wingL', 'wingR']) m.b.hit(m.b.at, 'storm', 1, part); // one wave of it
  const lost = BOSS.life - m.b.life;
  assert.ok(lost > 0 && lost <= BOSS.answers.storm.life * 1.5, `${lost}`);
});
