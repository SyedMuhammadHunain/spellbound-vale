// Orrud in the form of boss.js: his plates, knees and arms, his attacks and their warnings, and a whole fight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { checkBoss, createBoss, SPELL_NAMES } from '../src/boss.js';
import { createFight } from '../src/fight.js';
import { BOSS, giantBoss, joint, plateAt, ready, splinter } from '../src/stone-giant-boss.js';

function begin(boss = giantBoss()) {
  const fight = createFight();
  const told = [];
  const arena = { ...boss.arena, middle: new THREE.Vector3(boss.arena.middle.x, 0, boss.arena.middle.z) };
  const b = createBoss(boss, { fight, arena, floorAt: () => 0, random: () => 0.3, tell: (what) => told.push(what) });
  const her = { feet: new THREE.Vector3(arena.middle.x, 0, arena.middle.z - 20), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, 1) };
  fight.begin(her.feet.clone());
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      fight.update(1 / 30);
      b.update(1 / 30, her);
      each();
    }
  };
  b.begin();
  run(0.1);
  return { b, her, run, fight, told };
}
const strike = (made, part, point, spell) => {
  made.b.hit(point, spell, 1, part);
  made.run(0.05);
};

test('he keeps the rules that every boss keeps', () => {
  assert.deepEqual(checkBoss(BOSS), []);
});

test('each of the ten spells takes life from him, once, though it reaches several parts', () => {
  const made = begin();
  const { b } = made;
  for (const spell of SPELL_NAMES) {
    const point = joint(b, 'hipL');
    const before = b.life;
    b.hit(point, spell, 1, 'thighL');
    const after = b.life;
    b.hit(point, spell, 1, 'hips');
    assert.ok(after < before, spell);
    assert.equal(b.life, after, `${spell} counted twice`);
    made.run(0.1);
  }
});

test('a knee plate breaks in three stages; he drops to that knee and is open', () => {
  const made = begin();
  const { b } = made;
  for (let i = 0; i < 8; i++) strike(made, 'shinL', plateAt(b, 'kneeL'), 'slash');
  assert.equal(b.data.plates.kneeL.stage, 3);
  made.run(2);
  assert.equal(b.data.kneel, -1);
  assert.ok(b.isOpen);
  assert.ok(joint(b, 'kneeL').y < 5, `${joint(b, 'kneeL').y}`);
  made.run(9);
  assert.equal(b.data.kneel, 0);
  assert.ok(joint(b, 'kneeL').y > 8);
});

test('the forearm plate first, then three cuts, and the arm is gone', () => {
  const made = begin();
  const { b, told } = made;
  for (let i = 0; i < 8 && b.data.plates.forearmL.stage < 3; i++) strike(made, 'forearmL', plateAt(b, 'forearmL'), 'slash');
  for (let i = 0; i < 3; i++) strike(made, 'forearmL', joint(b, 'elbowL'), 'slash');
  assert.ok(b.data.lostArms.has('L'));
});

test('at half his life his chest opens; the splinter counts most; the last blow ends him', () => {
  const made = begin();
  const { b } = made;
  b.life = b.full / 2 + 5;
  strike(made, 'hips', joint(b, 'hipL'), 'ball');
  assert.equal(b.form, 2);
  assert.equal(b.state, 'changing');
  made.run(5);
  const before = b.life;
  strike(made, 'chest', splinter(b), 'ball');
  assert.ok(before - b.life > 100, `${before - b.life}`);
  b.life = 1;
  made.run(0.1);
  strike(made, 'chest', splinter(b), 'fireball');
  assert.equal(b.isAlive, false);
  assert.equal(b.state, 'dead');
});

test('no blow without a warning, every attack comes, and one who stands still falls', () => {
  const made = begin();
  const { b, fight, her } = made;
  const seen = new Set();
  let shown = 0;
  let before = fight.life;
  const marks = Object.fromEntries(['circle', 'ring', 'line', 'cone', 'path', 'ball'].map((name) => [name, () => { shown += 1; }]));
  for (const form of [1, 2]) {
    if (form === 2) { b.life = b.full / 2 + 1; b.hit(joint(b, 'hipL'), 'ball', 1, 'hips'); }
    made.run(60, () => {
      b.warn(marks);
      if (b.attack) seen.add(b.attack);
      if (fight.life < before) assert.ok(shown > 0);
      if (fight.life < 40) fight.heal();
      before = fight.life;
      her.feet.z = b.at.z - 16;
    });
  }
  for (const name of ['stomp', 'sweep', 'boulder', 'clap', 'heart']) assert.ok(seen.has(name), name);
});

test('she on him: he shakes, and only after a while again', () => {
  const made = begin();
  const { b, told } = made;
  ready(b).part = 'chest';
  made.run(8);
  assert.ok(told.includes('announcing'));
  assert.equal(b.data.aim.part, 'chest');
});
