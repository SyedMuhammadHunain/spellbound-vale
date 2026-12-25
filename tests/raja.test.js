// The rules of the Demon Raja. Nothing is drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ANSWERS, ATTACKS, createRaja, LEARNS_AT, LIFE } from '../src/raja.js';
import { KINDS } from '../src/creatures.js';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';

const DT = 1 / 60;

// He on flat ground, she 8 m in front of him, a fight going on
function meet({ far = 8, hasCamera = false, losses = 0, arena: shaped = (a) => a } = {}) {
  const hurts = [];
  const told = [];
  let time = 0;
  const fight = createFight({ onHurt: (blow) => hurts.push({ time, ...blow }) });
  fight.hasCamera = hasCamera;
  const arena = { middle: new THREE.Vector3(), radius: 30, stones: [] };
  shaped(arena);
  const her = { feet: new THREE.Vector3(0, 0, far), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const raja = createRaja({ arena, fight, floorAt: () => 0, random: () => 0.5, losses, tell: (what, more) => told.push({ what, time, more, state: raja?.state, attack: raja?.attack }) });
  raja.facing = Math.PI;
  fight.begin(her.feet);
  raja.begin();
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      time += DT;
      fight.update(DT);
      if (!fight.isOn) fight.begin(her.feet); // she stands up again
      raja.update(DT, her);
      each(time);
    }
  };
  // Runs until he announces this attack
  const until = (test, most = 60) => {
    for (let t = 0; t < most && !test(); t += DT) run(DT);
    assert.ok(test(), 'it never happened');
  };
  const announces = (name) => until(() => raja.state === 'announcing' && raja.attack === name);
  const toSecondForm = () => {
    until(() => raja.state !== 'waiting');
    for (let i = 0; raja.form === 1 && i < 99; i++) raja.hit(raja.at, Object.keys(ANSWERS)[i % Object.keys(ANSWERS).length], 1);
    assert.equal(raja.form, 2);
    until(() => raja.state !== 'changing');
  };
  return { raja, fight, arena, her, hurts, told, run, until, announces, toSecondForm, get time() { return time; } };
}

test('he has 18 times the life of a giant', () => {
  assert.equal(LIFE, KINDS.giant.life * 18);
});

test('he does nothing before the fight begins', () => {
  const arena = { middle: new THREE.Vector3(), radius: 30, stones: [] };
  const raja = createRaja({ arena, fight: createFight(), floorAt: () => 0 });
  raja.update(5, { feet: new THREE.Vector3(0, 0, 5) });
  assert.equal(raja.state, 'waiting');
  raja.hit(raja.at, 'ball');
  assert.equal(raja.life, LIFE);
});

// Every blow is announced: she stands still, and each hit comes only after its whole warning.
for (const name of Object.keys(ATTACKS)) {
  for (const hasCamera of [false, true]) {
    test(`${name} is announced ${hasCamera ? '40% longer with the camera' : 'in time'}, and only then does it hit`, () => {
      const m = meet({ far: name === 'cuts' ? 4 : 8, hasCamera });
      if (ATTACKS[name].forms[0] === 2) m.toSecondForm();
      else m.until(() => m.raja.state !== 'waiting');
      m.announces(name);
      const began = m.time;
      const before = m.hurts.filter((h) => h.time > began).length;
      assert.equal(before, 0);
      const warns = ATTACKS[name].announces * (hasCamera ? 1.4 : 1);
      let strikesAt = null;
      m.until(() => m.hurts.some((h) => h.time > began) || m.raja.state === 'roaming' || m.raja.state === 'resting' || m.raja.state === 'open', 12);
      strikesAt = m.hurts.find((h) => h.time > began)?.time ?? null;
      assert.ok(strikesAt !== null, 'it hits one who stands still');
      assert.ok(strikesAt - began >= warns - 0.02, `${strikesAt - began} s of warning, not ${warns}`);
    });
  }
}

test('no blow of a long fight ever comes without his warning', () => {
  const m = meet();
  const check = () => {
    for (const hurt of m.hurts.splice(0)) {
      const warned = m.told.filter((t) => t.what === 'announcing' && t.time < hurt.time - 0.99);
      assert.ok(warned.length > 0 && hurt.time - warned.at(-1).time < 9, `a blow at ${hurt.time} without warning`);
    }
  };
  m.run(60, check);
  m.toSecondForm();
  m.hurts.length = 0;
  m.run(90, check);
  const names = new Set(m.told.filter((t) => t.what === 'announcing').map((t) => t.attack));
  assert.deepEqual([...names].sort(), Object.keys(ATTACKS).sort());
});

test('three cuts, and after the third he is open for 2 s', () => {
  const m = meet({ far: 4 });
  m.announces('cuts');
  m.until(() => m.raja.state === 'open', 10);
  assert.equal(m.told.filter((t) => t.what === 'announcing' && t.attack === 'cuts').length, 3);
  const opened = m.time;
  m.until(() => m.raja.state !== 'open', 4);
  assert.ok(Math.abs(m.time - opened - 2) < 0.05);
});

test('a leap aside gets her out of the way of a cut', () => {
  const m = meet({ far: 4 });
  m.announces('cuts');
  m.run(0.9);
  m.her.feet.x += 5;
  m.run(0.4);
  assert.equal(m.hurts.length, 0);
});

test('between the lines of fire nothing burns, and ice holds a line', () => {
  const m = meet();
  m.announces('lines');
  assert.ok(m.raja.lines.length >= 4);
  m.hurts.length = 0;
  m.her.feet.x += 1.7;
  m.until(() => m.raja.state === 'resting', 6);
  assert.equal(m.hurts.length, 0, 'she stood between them');
  const n = meet();
  n.announces('lines');
  n.hurts.length = 0;
  assert.equal(n.raja.freezeLines(n.her.feet, 1), 1);
  n.until(() => n.raja.state === 'resting', 6);
  assert.equal(n.hurts.length, 0, 'the line under her was frozen');
});

test('eight arrows stand round him, and one that she throws back hurts him', () => {
  const m = meet();
  m.announces('arrows');
  assert.equal(m.raja.arrows.length, 8);
  const [arrow] = m.raja.arrows;
  m.until(() => arrow.isFlying, 4);
  m.raja.takeArrow(arrow);
  const life = m.raja.life;
  arrow.at.copy(m.her.feet).setY(1.5); // she holds it
  m.raja.sendBack(arrow, new THREE.Vector3().subVectors(m.raja.at, arrow.at));
  m.run(1);
  assert.ok(m.raja.life < life);
  assert.ok(!m.raja.arrows.includes(arrow));
});

test('the second form comes at half of his life, and nothing can skip it', () => {
  const m = meet();
  m.run(0.1);
  m.raja.hit(m.raja.at, 'ball', 100);
  assert.equal(m.raja.life, LIFE / 2);
  assert.equal(m.raja.form, 2);
  assert.equal(m.raja.state, 'changing');
  m.raja.hit(m.raja.at, 'ball', 100);
  assert.equal(m.raja.life, LIFE / 2, 'nothing hurts him while he changes');
  m.until(() => m.raja.state === 'roaming', 8);
  assert.ok(m.told.some((t) => t.what === 'bursts'));
  m.run(2);
  assert.ok(m.raja.up > 0.5, 'he floats');
});

test('in the second form two attacks come in a row', () => {
  const m = meet();
  m.toSecondForm();
  m.until(() => m.raja.state === 'announcing', 9);
  const states = [];
  m.until(() => {
    if (states.at(-1) !== m.raja.state) states.push(m.raja.state);
    return m.raja.state === 'resting';
  }, 15);
  assert.deepEqual(states, ['announcing', 'attacking', 'announcing', 'attacking', 'resting']);
});

test('stones into the black sun burst it, and running gets her away', () => {
  const m = meet();
  m.toSecondForm();
  m.announces('sun');
  assert.ok(m.raja.pull === 0 || m.raja.pull > 0);
  m.run(0.5);
  assert.ok(m.raja.pull > 0 && m.raja.pull < 6, 'it draws, but slower than she runs');
  const life = m.raja.life;
  for (let i = 0; i < 3; i++) m.raja.feed(1);
  assert.equal(m.raja.sun, null);
  assert.equal(m.raja.state, 'stunned');
  assert.ok(m.raja.life < life);
  const n = meet();
  n.toSecondForm();
  n.announces('sun');
  n.hurts.length = 0;
  n.her.feet.set(n.raja.sun.at.x + 12, 0, n.raja.sun.at.z);
  n.until(() => n.raja.state !== 'announcing' && !n.raja.sun, 6);
  n.run(0.2);
  assert.equal(n.hurts.filter((h) => h.life > 30).length, 0);
});

test('a broken horn weakens his arrows, a broken sword shortens his cuts', () => {
  const m = meet();
  m.raja.lose('hornL');
  m.announces('arrows');
  assert.equal(m.raja.arrows.length, 6);
  const reach = (broken) => {
    const n = meet({ far: 4 });
    if (broken) n.raja.lose('sword');
    n.announces('cuts');
    n.until(() => n.told.some((t) => t.what === 'cuts'), 4);
    return n.told.find((t) => t.what === 'cuts').more.reach;
  };
  assert.ok(reach(true) < reach(false) * 0.7);
});

test('after three lost fights he hits 15% less', () => {
  const blow = (losses) => {
    const m = meet({ losses });
    m.announces('arrows');
    m.until(() => m.hurts.length > 0, 8);
    return m.hurts[0].life;
  };
  assert.ok(Math.abs(blow(3) - blow(0) * 0.85) < 1e-6);
  assert.equal(blow(2), blow(0));
});

test('every spell does something to him, each in its own way', () => {
  assert.deepEqual(Object.keys(ANSWERS).sort(), Object.keys(SPELLS).sort());
  assert.equal(new Set(Object.values(ANSWERS).map((a) => a.does)).size, Object.keys(SPELLS).length);
  for (const spell of Object.keys(ANSWERS)) {
    const m = meet();
    m.run(0.2);
    m.raja.hit(m.raja.at.clone().setX(3), spell, 1);
    assert.ok(m.raja.life < LIFE, spell);
  }
});

test('none is enough alone: he learns a spell', () => {
  for (const spell of Object.keys(ANSWERS)) {
    const m = meet();
    m.run(0.2);
    let casts = 0;
    while (m.raja.form === 1 && casts < 40) {
      m.raja.hit(m.raja.at, spell, 1);
      casts += 1;
    }
    assert.ok(LIFE - m.raja.life <= LIFE * LEARNS_AT + 200 + casts * 16, `${spell} alone took ${LIFE - m.raja.life} in ${casts}`);
  }
});

test('he dies only at the end of the second form', () => {
  const m = meet();
  m.toSecondForm();
  for (let i = 0; m.raja.isAlive && i < 300; i++) m.raja.hit(m.raja.at, Object.keys(ANSWERS)[i % 9], 1);
  assert.ok(!m.raja.isAlive);
  assert.equal(m.raja.state, 'dead');
  assert.equal(m.raja.arrows.length + m.raja.lines.length + m.raja.rings.length, 0);
});

// ---- In his hall: walls, pillars, and the view ----

const inHall = (arena) => Object.assign(arena, { box: { x0: -11, x1: 11, z0: -13, z1: 13 }, stones: [], blocked: () => false });

test('in a hall he stays inside the walls', () => {
  const m = meet({ arena: inHall });
  m.until(() => m.raja.state !== 'waiting');
  m.her.feet.set(30, 0, 30); // as if she were behind the wall
  m.run(12, () => assert.ok(Math.abs(m.raja.at.x) <= 11 && Math.abs(m.raja.at.z) <= 13));
});

test('a pillar between them stops his lines of fire', () => {
  const m = meet({ arena: inHall });
  m.until(() => m.raja.state !== 'waiting');
  m.arena.blocked = (a, b) => Math.hypot(b.x - m.raja.at.x, b.z - m.raja.at.z) > 4; // all beyond 4 m is behind a pillar
  m.announces('lines');
  m.run(0.1);
  for (const line of m.raja.lines) assert.ok(line.long <= 4.5, `${line.long}`);
});

test('in the second form he never floats close over her', () => {
  const m = meet({ arena: inHall });
  m.toSecondForm();
  m.run(60, () => {
    const gap = Math.hypot(m.raja.at.x - m.her.feet.x, m.raja.at.z - m.her.feet.z);
    if (m.raja.up > 0.5 && m.raja.state !== 'changing' && m.raja.attack !== 'star') assert.ok(gap > 4.5, `${gap} at ${m.raja.up}`);
  });
});

test('the falling star comes down beside her, not on her', () => {
  const m = meet({ arena: inHall });
  m.toSecondForm();
  m.announces('star');
  m.run(0.5);
  const apart = Math.hypot(m.raja.star.at.x - m.her.feet.x, m.raja.star.at.z - m.her.feet.z);
  assert.ok(apart > 2 && apart < 3.2, `${apart}`);
});

test('she stands just outside the doors: he does not wait for ever, and his arrows fly out to her', () => {
  for (const out of [6.8, 7.5, 8.5]) {
    const g = meet({ far: 13 + out - 1.6, arena: (a) => Object.assign(inHall(a), { door: { x: 0, half: 1.6 } }) });
    let attacks = 0;
    g.run(40, () => { if (g.raja.state === 'announcing') attacks += 1; });
    assert.ok(attacks > 0, `${out} m from him`);
    assert.ok(g.hurts.length > 0, 'his arrows reach her');
  }
});

test('beside the doors, behind the wall, his arrows do not reach her', () => {
  const g = meet({ far: 17, arena: (a) => Object.assign(inHall(a), { door: { x: 0, half: 1.6 } }) });
  g.her.feet.x = 7;
  g.run(40);
  assert.equal(g.hurts.length, 0);
});
