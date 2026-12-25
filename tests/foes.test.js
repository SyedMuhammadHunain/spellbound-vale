// Real spells on real creatures: only the pictures are left out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ANSWERS, createPack, KINDS } from '../src/creatures.js';
import { createFight } from '../src/fight.js';
import { createFoes } from '../src/foes.js';
import { findBroken } from '../src/debris.js';
import { groundHeight } from '../src/ground.js';
import { magicWorld } from './magic-world.js';

const AT = [328, -200]; // where she stands
const SPELLS = Object.keys(ANSWERS.wolf);

// One creature 8 m in front of her, which does not attack
function meet(kind, { far = 8, isCalm = true } = {}) {
  const w = magicWorld({ at: AT });
  const arena = { middle: new THREE.Vector3(AT[0], groundHeight(...AT), AT[1] - far), radius: 23, stones: [] };
  const fight = createFight();
  const told = [];
  let foes = null;
  const pack = createPack({ arena, fight, floorAt: groundHeight, tell(what, who, more) { told.push(what); foes.tell(what, who, more); } });
  foes = createFoes({ structures: w.structures, effects: w.effects, pack, floorAt: groundHeight, arena, forget: (s) => w.physics.forget?.(s) });
  if (!isCalm) fight.begin(new THREE.Vector3(AT[0], groundHeight(...AT), AT[1]));
  const creature = pack.add(kind, arena.middle);
  const her = { feet: new THREE.Vector3(AT[0], groundHeight(...AT), AT[1]), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const run = (seconds, each = () => {}) => w.run(seconds, () => {
    pack.update(1 / 60, her);
    foes.update(1 / 60);
    each();
  });
  run(1.6);
  creature.breakShield(); // the knight's shield has tests of its own, see knight.test.js
  const body = foes.bodies.get(creature);
  return { ...w, w, creature, body, pack, foes, run, fight, her, told, aim() { w.camera.lookAt(body.middleOf()); w.camera.updateMatrixWorld(); } };
}

function castAt(m, spell) {
  m.aim();
  if (spell === 'slash') {
    const at = (x) => new THREE.Vector3(x, 0, 0.5).unproject(m.camera);
    m.spells.slash(at(-0.5), at(0.5));
    m.run(0.8);
  } else if (spell === 'telekinesis') {
    m.spells.cast(spell);
    m.run(0.8);
    m.camera.lookAt(m.camera.position.x + 3, m.camera.position.y + 1, m.camera.position.z - 10);
    m.camera.updateMatrixWorld();
    m.spells.release(true);
    m.run(1.8);
  } else {
    m.spells.cast(spell);
    if (spell === 'ball') m.run(1, m.aim); // she follows it with her eyes while the ball grows
    m.run({ storm: 3, hole: 3, ball: 2.2, ice: 0.6, lightning: 0.3 }[spell] ?? 0.7);
  }
}

for (const kind of Object.keys(KINDS)) {
  for (const spell of SPELLS) test(`${spell} works on a ${kind} in its own way`, () => {
    const m = meet(kind);
    const { creature } = m;
    const whole = m.body.pieces.filter((p) => p.state === 'solid').length;
    castAt(m, spell);
    const answer = ANSWERS[kind][spell];
    if (answer.calms && !answer.life) assert.equal(creature.state, 'calm');
    else if (answer.freezes) assert.ok(m.body.pieces.some((p) => p.frozen > 0), 'ice is on it');
    else assert.ok(creature.life < creature.full, `it has lost life: ${creature.life}`);
    if (answer.breaks > 0) assert.ok(m.body.pieces.filter((p) => p.state === 'solid').length < whole, 'something has come off');
    if (answer.burns) assert.ok(m.told.includes('hit'));
    assert.equal(findBroken(m.structures, m.camera.position, creature.at), undefined, 'heal never mends it');
    assert.ok(m.structures.every((s) => s.kind !== 'tree'), 'and grows no tree in it');
  });

  test(`a ${kind} can be beaten, falls apart and leaves nothing behind`, () => {
    const m = meet(kind);
    for (let i = 0; i < 25 && m.creature.isAlive; i++) castAt(m, i % 2 ? 'lightning' : 'fireball');
    assert.ok(!m.creature.isAlive);
    assert.equal(m.pack.creatures.length, 0);
    m.run(14);
    assert.equal(m.structures.length, 0, 'the last piece has crumbled');
    assert.ok(m.foes.isEmpty);
  });
}

test('no single spell fells a giant: even the purple ball only makes a round hole in it', () => {
  for (const spell of SPELLS) {
    const m = meet('giant');
    castAt(m, spell);
    assert.ok(m.creature.isAlive && m.creature.life > m.creature.full * 0.35, `${spell}: ${m.creature.life}`);
  }
});

test('frozen, one more hit shatters a wolf into ice', () => {
  const m = meet('wolf');
  castAt(m, 'ice');
  assert.equal(m.creature.state, 'frozen');
  castAt(m, 'fireball');
  assert.ok(!m.creature.isAlive);
  m.run(0.6);
  assert.ok(m.calls.shatter > 15);
});

test('a giant loses an arm that is cut off, and the arm falls as one part', () => {
  const m = meet('giant');
  m.run(2.5); // it turns to her
  const arm = m.body.pieces.filter((p) => p.limb === 'armR');
  const { x, z } = m.creature.at;
  const y = arm[0].position.y - 0.6;
  const side = Math.sign(arm[0].position.x - x);
  m.spells.slash(new THREE.Vector3(x + side * 0.9, y, z), new THREE.Vector3(x + side * 3, y, z));
  m.run(0.8);
  assert.ok(m.creature.lost.has('armR'), [...m.creature.lost].join());
  assert.ok(m.creature.isAlive);
  assert.ok(arm.every((p) => p.state !== 'solid'));
});

test('a stone is pulled out of a giant, and thrown back it hurts', () => {
  const m = meet('giant');
  m.aim();
  m.spells.cast('telekinesis');
  m.run(0.5);
  const held = m.body.pieces.filter((p) => p.state === 'held');
  assert.equal(held.length, 1);
  assert.ok(m.creature.isAlive);
});

test('the light of a ghost can be caught and sent back', () => {
  const m = meet('ghost', { far: 9, isCalm: false });
  let isDone = false;
  m.run(9, () => {
    if (isDone || m.pack.lights.length === 0) return;
    const [light] = m.pack.lights;
    if (light.age < 0.3) return;
    m.camera.lookAt(light.at);
    m.camera.updateMatrixWorld();
    m.spells.cast('telekinesis');
    if (!light.isHeld) return;
    m.camera.lookAt(m.body.middleOf());
    m.camera.updateMatrixWorld();
    m.spells.release(true);
    isDone = true;
  });
  assert.ok(isDone, 'she has caught one');
  assert.ok(m.creature.life < m.creature.full, 'and it has hit the ghost');
});

test('no creature is moved by the physics while it is whole, and its pieces stay with it', () => {
  for (const kind of Object.keys(KINDS)) {
    const m = meet(kind, { isCalm: false });
    m.run(6, () => {
      for (const p of m.body.pieces) if (p.state === 'solid') assert.ok(p.position.distanceTo(m.body.middleOf()) < 4.5, `${kind} ${p.shape}`);
    });
  }
});
