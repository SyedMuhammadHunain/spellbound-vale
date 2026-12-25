import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ANSWERS, createPack, KINDS, ROUNDS } from '../src/creatures.js';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';

const DT = 1 / 60;
const flat = () => 0;
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// A flat place. She stands at `feet` and can be moved by each().
function setup(kinds, { hasCamera = false, seed = 7 } = {}) {
  const fight = createFight();
  fight.hasCamera = hasCamera;
  const log = [];
  let time = 0;
  const pack = createPack({
    arena: { middle: new THREE.Vector3(), radius: 22, stones: [] }, fight, floorAt: flat, random: dice(seed),
    tell: (what, who, more) => log.push({ time, what, who, more }),
  });
  const her = { feet: new THREE.Vector3(0, 0, 0), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  const creatures = kinds.map((kind, i) => pack.add(kind, new THREE.Vector3(Math.sin(i * 2) * 10, 0, -Math.cos(i * 2) * 10)));
  const play = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds - 1e-6; t += DT) {
      time += DT;
      each(time);
      fight.update(DT);
      pack.update(DT, her);
    }
  };
  return { fight, pack, creatures, her, log, play, get time() { return time; } };
}
const busy = (creatures) => creatures.filter(({ state }) => state === 'announcing' || state === 'attacking').length;

for (const [kind, seconds] of [['wolf', 0.8], ['ghost', 1], ['giant', 1.3]]) {
  for (const hasCamera of [false, true]) {
    test(`a ${kind} never hits without announcing it ${hasCamera ? '40 % longer with the webcam' : `${seconds} s before`}`, () => {
      const game = setup([kind], { hasCamera });
      const { creatures: [creature], fight, log, play } = game;
      let began = null;
      let told = 0; // seconds it had announced this attack when it began to strike
      let life = fight.life;
      let hits = 0;
      play(60, (time) => {
        if (creature.state === 'announcing') {
          began ??= time;
          assert.ok(creature.announce >= 0 && creature.announce <= 1);
        } else if (began !== null) {
          if (creature.state === 'attacking') told = time - began;
          began = null;
        }
        if (fight.life < life) {
          hits += 1;
          assert.ok(told >= seconds * (hasCamera ? 1.4 : 1) - 2 * DT, `announced for ${told} s`);
        }
        ({ life } = fight);
        if (fight.life < 40) fight.heal();
        if (!fight.isOn && !fight.hasFallen) fight.begin(new THREE.Vector3());
      });
      assert.ok(hits > 3, `${hits} hits on somebody who only stands there`);
      assert.ok(log.some(({ what }) => what === 'announcing'));
    });
  }
}

test('at most two attack at the same moment, also of eight', () => {
  const { creatures, play, fight } = setup(['wolf', 'wolf', 'wolf', 'wolf', 'ghost', 'ghost', 'ghost', 'giant']);
  let most = 0;
  const attacked = new Set();
  play(60, () => {
    most = Math.max(most, busy(creatures));
    for (const one of creatures) if (one.state === 'attacking') attacked.add(one);
    if (fight.life < 60) fight.heal();
    if (!fight.isOn && !fight.hasFallen) fight.begin(new THREE.Vector3());
  });
  assert.equal(most, 2);
  assert.ok(attacked.size >= 7, `${attacked.size} of 8 had a turn`);
});

test('never more than eight are awake, and each round fits', () => {
  const { pack } = setup(Array(8).fill('wolf'));
  assert.equal(pack.add('wolf', new THREE.Vector3()), null);
  for (const kinds of ROUNDS) {
    assert.ok(kinds.length <= 8);
    for (const kind of kinds) assert.ok(kind in KINDS);
  }
  for (const kind of ['wolf', 'ghost', 'giant']) assert.ok(ROUNDS.some((kinds) => kinds.includes(kind)));
});

test('a leap at the last moment gets her away from each kind of attack, and slows the world', () => {
  for (const kind of Object.keys(KINDS)) {
    const { creatures: [creature], fight, her, play, pack } = setup([kind]);
    let slowed = 0;
    let isLeaping = 0;
    let side = 1;
    play(40, () => {
      // She waits until the blow is nearly there, then leaps to the side.
      const danger = pack.dangerFor(her);
      if (danger !== null && danger < 0.2 && isLeaping < -0.7) {
        fight.leap(her.feet);
        isLeaping = 0.35;
        side = her.feet.x > 1 ? -1 : 1;
      }
      if ((isLeaping -= DT) > 0) her.feet.x += (5 / 0.35) * DT * side;
      if (fight.pace < 1) slowed += 1;
      if (creature.state === 'attacking') assert.ok(fight.isOn);
    });
    assert.equal(fight.life, 100, `${kind}: life ${fight.life}`);
    assert.ok(slowed > 20, `${kind}: slowed for ${slowed} pictures`);
  }
});

test('running away without a plan is not safe, standing still never is', () => {
  const { fight, her, play } = setup(['wolf', 'wolf', 'wolf']);
  play(12, (time) => {
    her.velocity.set(Math.cos(time * 0.6) * 6, 0, Math.sin(time * 0.6) * 6);
    her.feet.addScaledVector(her.velocity, DT);
  });
  assert.ok(fight.life < 100 || !fight.isOn);
});

test('they never leave the ring, wherever she stands', () => {
  const { creatures, her, play } = setup(['wolf', 'ghost', 'giant', 'wolf']);
  her.feet.set(26, 0, 0);
  play(20, () => { for (const { at } of creatures) assert.ok(Math.hypot(at.x, at.z) < 24, `${at.x}, ${at.z}`); });
});

test('every spell has its own effect on each kind', () => {
  for (const kind of Object.keys(KINDS)) {
    const seen = new Map();
    for (const spell of Object.keys(SPELLS)) {
      const answer = ANSWERS[kind][spell];
      assert.ok(answer, `${spell} does nothing to a ${kind}`);
      const { does } = answer;
      assert.ok(does && !seen.has(does), `${kind}: ${spell} does the same as ${seen.get(does)}`);
      seen.set(does, spell);
    }
  }
  for (const spell of Object.keys(SPELLS)) {
    const all = Object.keys(KINDS).map((kind) => JSON.stringify(ANSWERS[kind][spell]));
    assert.equal(new Set(all).size, Object.keys(KINDS).length, `${spell} is the same for two kinds`);
  }
});

test('the best answers are the best: fire for wolves, lightning for ghosts, the slash for the giant', () => {
  const casts = (kind, spell) => {
    const { creatures: [creature], play } = setup([kind]);
    play(2);
    let count = 0;
    while (creature.life > 0 && count < 60) {
      creature.hit(creature.at, spell, 1);
      count += 1;
      play(1);
    }
    return count;
  };
  assert.ok(casts('wolf', 'fireball') <= 2);
  assert.ok(casts('wolf', 'lightning') > casts('wolf', 'fireball'));
  assert.ok(casts('ghost', 'lightning') <= 2);
  assert.ok(casts('ghost', 'fireball') > casts('ghost', 'lightning'));
  assert.ok(casts('giant', 'slash') < casts('giant', 'fireball'));
  assert.ok(casts('giant', 'slash') >= 4, 'a giant is not cut down at once');
});

test('ice holds it still, and the next hit breaks what is frozen', () => {
  const { creatures: [creature], play } = setup(['wolf']);
  play(2);
  creature.hit(creature.at, 'ice', 1);
  const at = creature.at.clone();
  play(2);
  assert.equal(creature.state, 'frozen');
  assert.ok(creature.at.distanceTo(at) < 0.01);
  creature.hit(creature.at, 'lightning', 0.5);
  assert.equal(creature.life, 0);
});

test('a strong hit while it announces breaks off the attack', () => {
  for (const kind of ['wolf', 'ghost', 'giant']) {
    const { creatures: [creature], play, fight } = setup([kind]);
    for (let i = 0; i < 20 * 60 && creature.state !== 'announcing'; i++) play(DT);
    assert.equal(creature.state, 'announcing');
    creature.hit(creature.at, 'lightning', 1);
    assert.equal(creature.state, 'stunned', kind);
    assert.equal(creature.announce, 0);
    assert.ok(fight.takeTurn('a') && fight.takeTurn('b'), 'its turn is over');
  }
});

test('quick spells do not hold a creature for ever: after it has staggered it keeps its feet for a while', () => {
  for (const kind of ['wolf', 'ghost', 'giant']) {
    const { creatures: [creature], play } = setup([kind]);
    creature.life = 1e6;
    play(2.5);
    let wait = 0;
    const seen = new Set();
    play(16, () => {
      if ((wait -= DT) <= 0) { creature.hit(creature.at, 'lightning', 1); wait = 0.4; }
      seen.add(creature.state);
    });
    assert.ok(seen.has('stunned') && seen.has('attacking'), `${kind}: ${[...seen]}`);
  }
});

test('while they rise out of the ground most of a spell goes by', () => {
  const { creatures: [wolf], play } = setup(['wolf']);
  play(0.2);
  assert.equal(wolf.state, 'waking');
  wolf.hit(wolf.at, 'lightning', 1);
  assert.ok(wolf.full - wolf.life < ANSWERS.wolf.lightning.life / 2);
});

test('the first attack comes soon', () => {
  for (const kind of ['wolf', 'ghost', 'giant']) {
    for (let seed = 1; seed < 6; seed++) {
      const { play, log } = setup([kind, kind, kind], { seed });
      play(6);
      const first = log.find(({ what }) => what === 'announcing');
      assert.ok(first?.time < (kind === 'giant' ? 6 : 3.6), `${kind}: ${first?.time}`);
    }
  }
});

test('heal calms them: they do not attack for some seconds', () => {
  for (const kind of ['wolf', 'giant']) {
    const { creatures: [creature], play } = setup([kind]);
    play(2);
    creature.hit(creature.at, 'heal', 1);
    play(3, () => assert.equal(creature.state, 'calm', kind));
  }
});

test('lights that are sent back hurt the ghost that threw them', () => {
  const { creatures: [ghost], pack, play, log } = setup(['ghost']);
  for (let i = 0; i < 20 * 60 && pack.lights.length === 0; i++) play(DT);
  const [light] = pack.lights;
  const before = ghost.life;
  pack.sendBack(light, ghost.at.clone().sub(light.at).setLength(20));
  play(1.5);
  assert.ok(ghost.life < before - 15, `${before} to ${ghost.life}`);
  assert.ok(log.some(({ what }) => what === 'light bursts'));
});

test('a giant without a leg stays where it is, and without arms it falls', () => {
  const { creatures: [giant], play } = setup(['giant']);
  play(2);
  giant.loses('legL');
  const at = giant.at.clone();
  play(3);
  assert.ok(giant.at.distanceTo(at) < 0.7);
  giant.loses('armL');
  assert.ok(giant.life > 0);
  giant.loses('armR');
  assert.equal(giant.life, 0);
});

test('when the fight is over they go back to sleep by themselves', () => {
  const { creatures, fight, pack, play } = setup(['wolf', 'ghost', 'giant']);
  play(2);
  fight.end();
  pack.leave();
  play(0.1);
  assert.ok(creatures.every(({ state }) => state === 'leaving'));
  play(3);
  assert.equal(pack.creatures.length, 0);
});
