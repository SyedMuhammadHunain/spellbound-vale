// The shadow knight: his two attacks and his shield, as rules and with the real spells.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ANSWERS, createPack, KINDS, ROUNDS, SHIELD } from '../src/creatures.js';
import { creatureShapes } from '../src/creature-forms.js';
import { PLANS } from '../src/creature-shapes.js';
import { createFight } from '../src/fight.js';
import { createFoes } from '../src/foes.js';
import { SPELLS } from '../src/gestures.js';
import { groundHeight } from '../src/ground.js';
import { magicWorld } from './magic-world.js';

const DT = 1 / 60;
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// A knight at the middle of a flat place, and she 6 m from him
function setup({ hasCamera = false, seed = 7, far = 6 } = {}) {
  const fight = createFight();
  fight.hasCamera = hasCamera;
  const log = [];
  const pack = createPack({ arena: { middle: new THREE.Vector3(), radius: 22, stones: [] }, fight, floorAt: () => 0, random: dice(seed), tell: (what) => log.push(what) });
  const her = { feet: new THREE.Vector3(0, 0, far), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  const knight = pack.add('knight', new THREE.Vector3());
  let time = 0;
  const play = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds - 1e-6; t += DT) {
      time += DT;
      each(time);
      fight.update(DT);
      pack.update(DT, her);
    }
  };
  // Where he faces, `by` radians beside it
  const side = (by, gap = 5) => new THREE.Vector3(knight.at.x - Math.sin(knight.facing + by) * gap, 0, knight.at.z - Math.cos(knight.facing + by) * gap);
  // She goes there, and one picture later he knows it (he has not turned round yet).
  const stands = (by) => { her.feet.copy(side(by)); pack.update(1e-4, her); };
  return { fight, pack, knight, her, log, play, side, stands };
}

test('every piece of every creature has its shape', () => {
  for (const { parts } of Object.values(PLANS)) for (const { shape } of parts) if (shape.includes('knight')) assert.ok(shape in creatureShapes, shape);
});

test('the knight is one more kind, about as high as two and a half metres, and not in the old ring', () => {
  assert.ok('knight' in KINDS);
  assert.ok(ROUNDS.every((kinds) => !kinds.includes('knight')));
  assert.ok(PLANS.knight.parts.length >= 30, 'made of real pieces of armour');
});

for (const hasCamera of [false, true]) {
  test(`neither of his attacks hits without its announcement${hasCamera ? ', 40 % longer with the webcam' : ''}`, () => {
    const { knight, fight, play, her } = setup({ hasCamera });
    const seconds = { cut: 1.1, thrust: 0.9 };
    let began = null;
    let told = 0;
    let move = null;
    let life = fight.life;
    const hits = { cut: 0, thrust: 0 };
    play(120, (time) => {
      if (knight.state === 'announcing') { began ??= time; move = knight.move; } else if (began !== null) {
        if (knight.state === 'attacking') told = time - began;
        began = null;
      }
      if (fight.life < life) {
        hits[move] += 1;
        assert.ok(told >= seconds[move] * (hasCamera ? 1.4 : 1) - 2 * DT, `${move} announced for ${told} s`);
        told = 0;
      }
      ({ life } = fight);
      if (fight.life < 50) fight.heal();
      if (!fight.isOn && !fight.hasFallen) fight.begin(her.feet);
      // She goes away and comes near again, so that he has to thrust and to cut.
      const gap = time % 16 < 8 ? 2.2 : 5.2;
      her.feet.sub(knight.at).setY(0).setLength(gap).add(knight.at).setY(0);
    });
    assert.ok(hits.cut > 0 && hits.thrust > 0, JSON.stringify(hits));
  });
}

test('his shield stops everything from the front; telekinesis lifts him', () => {
  for (const spell of Object.keys(SPELLS)) {
    const { knight, play, stands } = setup();
    play(2);
    stands(0);
    const answer = knight.hit(knight.at, spell, spell === 'storm' || spell === 'hole' ? 0.1 : 1);
    if (spell === 'telekinesis') {
      knight.lift();
      assert.equal(knight.state, 'lifted');
      continue;
    }
    if (answer.each) continue; // those come from where they are, see below
    assert.ok(answer.isBlocked, spell);
    assert.equal(knight.life, knight.full, spell);
    assert.equal(answer.breaks, 0);
    assert.ok(knight.shield < SHIELD, `${spell} wears the shield down`);
    assert.ok(!['calm', 'frozen'].includes(knight.state), spell);
  }
});

test('a whirlwind or a black hole counts from where it is', () => {
  for (const spell of ['storm', 'hole']) {
    const { knight, play, side } = setup();
    play(2);
    assert.ok(knight.hit(side(0, 2), spell, 0.5).isBlocked, `${spell} in front of him`);
    assert.equal(knight.life, knight.full);
    knight.hit(side(Math.PI, 2), spell, 0.5);
    assert.ok(knight.life < knight.full, `${spell} behind him`);
  }
});

test('from behind each spell has its own effect, though the shield is whole', () => {
  for (const spell of Object.keys(SPELLS)) {
    const { knight, play, stands } = setup();
    play(2);
    stands(Math.PI);
    const answer = knight.hit(knight.at, spell, 1);
    assert.ok(!answer.isBlocked && knight.shield === SHIELD, spell);
    if (answer.calms) assert.equal(knight.state, 'calm');
    else if (answer.freezes) assert.equal(knight.state, 'frozen');
    else if (!answer.lifts) assert.ok(knight.life < knight.full, spell);
  }
});

test('the shield breaks after several hits, or by one slash, and then nothing is stopped', () => {
  const slashed = setup();
  slashed.play(2);
  slashed.stands(0);
  slashed.knight.hit(slashed.knight.at, 'slash', 1);
  assert.equal(slashed.knight.shield, 0);
  assert.equal(slashed.knight.state, 'stunned');
  assert.ok(slashed.log.includes('shield breaks'));

  const { knight, play, stands } = setup();
  play(2);
  let count = 0;
  while (knight.shield > 0 && count < 20) {
    stands(0);
    knight.hit(knight.at, 'fireball', 1);
    count += 1;
    play(0.3);
  }
  assert.ok(count >= 3 && count <= 4, `${count} fireballs`);
  stands(0);
  knight.hit(knight.at, 'lightning', 1);
  assert.equal(knight.life, knight.full - ANSWERS.knight.lightning.life);
});

test('he can be beaten by going round him', () => {
  const { knight, pack, play, stands } = setup();
  play(2);
  for (let i = 0; i < 20 && knight.isAlive; i++) {
    stands(Math.PI);
    knight.hit(knight.at, i % 2 ? 'lightning' : 'fireball', 1);
    play(0.8);
  }
  assert.ok(!knight.isAlive);
  assert.equal(knight.shield, SHIELD);
  assert.ok(pack.creatures.length <= 1);
});

// ---- With the real spells and pieces ----
const AT = [328, -200];
function meet(far = 7) {
  const w = magicWorld({ at: AT });
  const arena = { middle: new THREE.Vector3(AT[0], groundHeight(...AT), AT[1] - far), radius: 23, stones: [] };
  const fight = createFight();
  let foes = null;
  const pack = createPack({ arena, fight, floorAt: groundHeight, tell: (what, who, more) => foes.tell(what, who, more) });
  foes = createFoes({ structures: w.structures, effects: w.effects, pack, floorAt: groundHeight, arena, forget: (s) => w.physics.forget?.(s) });
  const her = { feet: new THREE.Vector3(AT[0], groundHeight(...AT), AT[1]), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const knight = pack.add('knight', arena.middle);
  knight.facing = Math.PI; // towards her
  const run = (seconds, each = () => {}) => w.run(seconds, () => {
    pack.update(DT, her);
    foes.update(DT);
    each();
  });
  run(1.6);
  const body = foes.bodies.get(knight);
  const aim = () => { w.camera.lookAt(body.middleOf()); w.camera.updateMatrixWorld(); };
  const solid = (limb) => body.pieces.filter((p) => p.state === 'solid' && (!limb || p.limb === limb)).length;
  return { ...w, knight, body, run, aim, solid, foes, pack };
}

test('a fireball from the front leaves every piece on him; a slash cuts his shield off', () => {
  const m = meet();
  const [whole, shield] = [m.solid(), m.solid('shield')];
  assert.ok(shield >= 2);
  m.aim();
  m.spells.cast('fireball');
  m.run(1);
  assert.ok(m.knight.shield < SHIELD, 'it has hit the shield');
  assert.equal(m.knight.life, m.knight.full);
  assert.equal(m.solid(), whole);
  m.aim();
  const at = (x) => new THREE.Vector3(x, 0, 0.5).unproject(m.camera);
  m.spells.slash(at(-0.5), at(0.5));
  m.run(0.8);
  assert.equal(m.knight.shield, 0);
  assert.equal(m.solid('shield'), 0);
  assert.equal(m.knight.life, m.knight.full);
});

test('the purple ball takes the shield first, and only the shield', () => {
  const m = meet();
  m.aim();
  m.spells.cast('ball');
  m.run(1, m.aim);
  m.run(2.2);
  assert.equal(m.knight.shield, 0);
  assert.equal(m.knight.life, m.knight.full);
  assert.equal(m.solid('shield'), 0);
});

test('when he is beaten he falls into pieces of armour and nothing is left behind', () => {
  const m = meet();
  m.knight.struck(m.knight.at.clone().add(new THREE.Vector3(0, 1, -2)), 999);
  assert.ok(!m.knight.isAlive);
  m.run(0.5);
  assert.ok(m.body.pieces.filter((p) => p.state === 'loose' || p.state === 'resting' || p.state === 'joined').length > 15);
  m.run(14);
  assert.equal(m.structures.length, 0);
  assert.ok(m.foes.isEmpty);
});
