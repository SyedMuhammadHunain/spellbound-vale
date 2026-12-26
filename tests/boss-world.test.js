// A boss in the world, from the first word to the reward: real fight, real spells; only the pictures are left out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createBosses } from '../src/boss-world.js';
import { createCombat } from '../src/combat.js';
import { createFlight, HIGHEST } from '../src/flight.js';
import { crack } from '../src/debris.js';
import { groundHeight } from '../src/ground.js';
import { magicWorld } from './magic-world.js';
import { FIGHT } from '../src/words.js';
import { answers, testBoss } from './test-boss.js';

// As much of a page as the two bars need
function element() {
  const own = {
    style: {}, children: [], animate() {}, setAttribute() {}, remove() {}, append() {},
    classList: { toggle() {} }, querySelector: () => element(), querySelectorAll: () => [element()], set innerHTML(text) {},
  };
  return own;
}
const document = { createElement: element, head: element(), body: element() };

function arrive({ kept = {}, at = [0, 0] } = {}) {
  const w = magicWorld({ at });
  w.effects.strokes = { add() {} };
  const feet = new THREE.Vector3(at[0], groundHeight(...at), at[1] + 8);
  const said = [];
  const player = {
    feet, velocity: new THREE.Vector3(), isUp: true, leap: () => true, down: 0, flew: 0,
    swoon() { player.down++; }, standAt(place) { feet.copy(place); }, takeOff() { player.flew++; }, look() {},
  };
  const elements = { life: element(), dangers: element(), hurt: element() };
  const scene = new THREE.Scene();
  const combat = createCombat({ scene, camera: w.camera, world: w.world, effects: w.effects, player, elements, forget: (s) => w.physics.forget?.(s), say: (text) => said.push(text), onFall: () => said.push('falls'), onStand: player.standAt });
  const rewards = [];
  const beaten = [];
  let time = 0;
  const scenes = { play() {}, isCalm: false };
  const bosses = createBosses({
    scene, world: w.world, effects: w.effects, combat, scenes, player, document, say: (text) => said.push(text), clock: () => time,
    kept: (id) => kept[id], keep: (id, record) => { kept[id] = record; }, onReward: (r) => rewards.push(r.id), onBeaten: (id) => beaten.push(id),
  });
  const run = (seconds, each = () => {}) => w.run(seconds, () => {
    time += 1 / 60;
    combat.update((1 / 60) * combat.fight.pace, 1 / 60);
    each();
  });
  // Takes all of each form with spells, until he is dead
  const beat = () => {
    for (let i = 0; i < 200 && bosses.current?.isAlive; i++) {
      const b = bosses.current;
      if (b.state === 'changing' || b.state === 'waiting') run(1);
      else {
        const { foe } = w.structures.find((s) => s.foe?.state !== 'light' && s.foe);
        foe.hit(foe.middle, ['fireball', 'lightning', 'ball', 'slash', 'telekinesis'][i % 5], 2);
        run(0.1);
      }
    }
  };
  return { ...w, scene, combat, bosses, player, feet, said, kept, rewards, beaten, run, beat };
}

test('the whole way: entrance, forms, last blow, saved, reward once, and again from the book', () => {
  const m = arrive();
  m.bosses.add(testBoss());
  const before = m.scene.children.length;
  assert.ok(m.bosses.start('test'));
  assert.ok(!m.bosses.start('test'), 'one fight at a time');
  assert.equal(m.structures.length, 1);
  m.run(7);
  assert.ok(m.said.includes('Who is there?'));
  assert.equal(m.bosses.current.state === 'waiting', false);
  m.beat();
  m.run(10);
  assert.ok(!m.combat.fight.isOn);
  assert.ok(!m.bosses.isBusy);
  assert.deepEqual(m.kept.test, { lost: 0, beaten: true, form: 1 });
  assert.deepEqual([m.rewards, m.beaten], [['gift'], ['test']]);
  assert.ok(m.said.includes('So it ends.'));
  assert.equal(m.structures.length, 0);
  assert.deepEqual(m.bosses.beaten(), [{ id: 'test', name: 'The Test Boss' }]);
  assert.ok(m.bosses.start('test', { again: true }));
  m.run(3);
  m.beat();
  m.run(10);
  assert.deepEqual(m.rewards, ['gift']);
  assert.ok(m.scene.children.length >= before);
});

test('a fight that she loses is saved, with the form that was reached; with resume it begins there', () => {
  const m = arrive();
  m.bosses.add(testBoss({ resume: true }));
  m.bosses.start('test');
  m.run(7);
  m.bosses.current.hit(m.bosses.current.at, 'ball', 100);
  m.run(5);
  m.combat.fight.strike({ at: m.feet, reach: 5, life: 200 }, m.feet);
  m.run(3);
  assert.deepEqual(m.kept.test, { lost: 1, beaten: false, form: 2 });
  assert.equal(m.structures.length, 0);
  assert.ok(m.bosses.start('test'));
  assert.equal(m.bosses.current.form, 2);
});

test('atOnce: after she has stood up, the fight is on again by itself', () => {
  const m = arrive();
  m.bosses.add(testBoss({ atOnce: true }));
  m.bosses.start('test');
  m.run(7);
  m.combat.fight.strike({ at: m.feet, reach: 5, life: 200 }, m.feet);
  m.run(3);
  assert.ok(m.combat.fight.isOn);
  assert.ok(m.bosses.isBusy);
});

test('fights in a row are done one after the other, each saved by itself', () => {
  const m = arrive();
  const trial = testBoss({ id: 'trial', forms: [{ from: 1, order: ['slam'] }], reward: undefined, ending: { kind: 'kneels', words: 'You stood.' } });
  m.bosses.add(testBoss({ before: [trial] }));
  m.bosses.start('test');
  m.run(7);
  assert.equal(m.bosses.current.def.id, 'trial');
  m.beat();
  m.run(10);
  assert.ok(m.kept.trial.beaten);
  assert.equal(m.kept.test, undefined);
  m.bosses.start('test');
  assert.equal(m.bosses.current.def.id, 'test');
});

test('an arena changes between two forms, and she is put where the new one says', () => {
  const m = arrive();
  const platform = { floorAt: () => 80, middle: { x: 0, y: 80, z: 0 }, radius: 12, sky: true, noFly: false, ceiling: 260, endsBelow: 40, endsAt: 60 };
  m.bosses.add(testBoss({ forms: [{ from: 1, order: ['slam'] }, { from: 0.5, order: ['slam'], changes: 2, arena: platform, her: { x: 2, y: 81, z: 2, flying: true } }] }));
  m.bosses.start('test');
  m.run(7);
  m.bosses.current.hit(m.bosses.current.at, 'ball', 100);
  m.run(3);
  assert.equal(m.combat.arena.middle.y, 80);
  assert.equal(m.player.ceiling, 260);
  assert.ok(m.player.isSteady);
  assert.ok(Math.abs(m.feet.y - 81) < 1e-6, `${m.feet.y}`);
  assert.equal(m.player.flew, 1);
  assert.equal(m.bosses.current.at.y, 80);
  m.combat.fight.strike({ at: m.feet, reach: 5, life: 200 }, m.feet);
  m.run(0.1);
  assert.equal(m.player.down, 1, 'she sinks softly, without main’s tumble');
  assert.ok(!m.said.includes('falls'));
  m.run(3);
  assert.equal(m.player.isSteady, false);
  assert.equal(m.player.ceiling, undefined);
});

test('who drops out of the arena is thrown back and loses some life, never the last', () => {
  const m = arrive();
  const boss = testBoss();
  boss.arena = { ...boss.arena, catches: { below: 10, life: 500, to: () => new THREE.Vector3(1, groundHeight(1, 1), 1) } };
  m.bosses.add(boss);
  m.bosses.start('test');
  m.run(1);
  m.feet.y -= 30;
  m.run(0.1);
  assert.equal(m.combat.fight.life, 1);
  assert.ok(m.combat.fight.isOn);
});

test('a thrown thing hits him, a shot can be burned, and every one of the ten spells can reach him', () => {
  const m = arrive();
  m.bosses.add(testBoss());
  m.bosses.start('test');
  m.run(7);
  const b = m.bosses.current;
  const before = b.life;
  const piece = { state: 'loose', position: b.at.clone().setY(b.at.y + 1), velocity: new THREE.Vector3(20, 0, 0), radius: 0.5, scale: new THREE.Vector3(1, 1, 1) };
  m.combat.follow([piece]);
  m.run(0.1);
  assert.ok(b.life < before);
  const shot = b.shoot({ at: b.at.clone().setY(b.at.y + 9), velocity: new THREE.Vector3(0, 0.1, 0), lasts: 30 });
  m.run(0.1);
  const flying = m.structures.find((s) => s.foe.state === 'light');
  assert.ok(flying);
  flying.foe.hit(shot.at, 'fireball', 1);
  m.run(0.1);
  assert.equal(b.shots.includes(shot), false);
  assert.equal(m.structures.filter((s) => s.foe.state === 'light' && s.center === shot.at).length, 0);
  const { foe } = m.structures[0];
  for (const spell of Object.keys(answers())) assert.ok(foe.hit(foe.middle, spell, 1));
});

test('parts that spells tear off weaken him', () => {
  const m = arrive();
  m.bosses.add(testBoss({ answers: answers({ slash: { tears: 1 } }) }));
  m.bosses.start('test');
  m.run(7);
  const { foe } = m.structures[0];
  foe.hit(foe.middle, 'slash', 1);
  assert.ok(m.bosses.current.broken.has('crown'));
  assert.equal(m.bosses.shape.parts[0].isWorn, false);
});

test('a friend comes once when her life is low', () => {
  const m = arrive();
  m.bosses.add(testBoss());
  let came = 0;
  m.bosses.addHelper({ below: 0.25, hits: 100, come: () => came++ });
  m.bosses.start('test');
  m.run(7);
  const life = m.bosses.current.life;
  m.combat.fight.hurt(90);
  m.run(0.5);
  m.combat.fight.hurt(90);
  m.run(0.5);
  assert.equal(came, 1);
  assert.equal(m.bosses.current.life, life - 100);
});

test('she can fly higher where the arena says so, and never below the usual', () => {
  const flight = createFlight();
  flight.ceiling = 400;
  assert.equal(flight.ceiling, 400);
  flight.ceiling = 3;
  assert.equal(flight.ceiling, HIGHEST);
});

test('a fight gives back what a building had said about flying', () => {
  const m = arrive();
  m.player.noFly = 'The roof is too low.';
  const foe = { isAlive: true, update() {}, leave() {}, structures: [], things: [] };
  m.combat.meet({ place: { middle: { x: 0, z: 0 }, radius: 18, noFly: true, pull: 4 }, foe });
  assert.equal(m.combat.arena.pull, 4);
  m.run(0.5);
  assert.equal(m.player.flightBanned, true);
  assert.equal(m.player.noFly, 'The roof is too low.');
  // the building lets her out while the fight goes on: afterwards she must be able to fly
  m.player.noFly = false;
  foe.isAlive = false;
  m.run(4);
  assert.equal(m.player.flightBanned, false);
  assert.equal(m.player.noFly, false);
});

test('once he is beaten the kept form is forgotten: with resume, again begins at the first form', () => {
  const m = arrive();
  m.bosses.add(testBoss({ resume: true }));
  m.bosses.start('test');
  m.run(7);
  m.beat();
  m.run(10);
  assert.ok(m.bosses.start('test', { again: true }));
  assert.equal(m.bosses.current.form, 1);
});

test('small creatures that are still awake give up when a boss begins: no win for them, and he comes', () => {
  const m = arrive();
  m.bosses.add(testBoss());
  assert.ok(m.combat.begin()); // a round of creatures is awake
  m.run(1);
  assert.ok(m.combat.pack.creatures.length > 0);
  assert.ok(m.bosses.start('test'));
  assert.ok(m.combat.pack.creatures.every((c) => c.state === 'leaving'));
  m.run(3);
  assert.equal(m.combat.pack.creatures.length, 0);
  assert.equal(m.structures.length, 1, 'only his body is left');
  assert.ok(m.bosses.isBusy && m.combat.fight.isOn);
  assert.ok(!m.said.includes(FIGHT.won));
});

test('a small fight with a foe of its own gives up too; a great one does not, and the line says why', () => {
  const m = arrive();
  m.bosses.add(testBoss());
  let left = 0;
  const foe = (more) => ({ isAlive: true, update() {}, leave() { left++; }, structures: [], things: [], ...more });
  const place = { middle: { x: 0, z: 0 }, radius: 18 };
  m.combat.meet({ place, foe: foe() }); // as the Raja
  assert.ok(!m.bosses.start('test'));
  assert.equal(m.said.at(-1), FIGHT.busy);
  m.combat.fight.hurt(1000);
  m.run(1.5);
  m.combat.fight.strike({ at: m.feet.clone(), reach: 3, life: 20 }, m.feet);
  assert.ok(!m.bosses.start('test'));
  assert.equal(m.said.at(-1), FIGHT.fallen);
  m.run(15);
  left = 0;
  assert.ok(m.combat.meet({ place, foe: foe({ givesUp: true }) })); // as the goblins of the town
  assert.ok(m.bosses.start('test'));
  assert.equal(left, 1);
});

test('ice that shatters takes nothing off him: spells still find him', () => {
  const m = arrive();
  m.bosses.add(testBoss({ answers: answers({ ice: { freezes: 3 } }) }));
  m.bosses.start('test');
  m.run(7);
  const { foe } = m.structures[0];
  const [part] = m.bosses.shape.parts;
  for (let i = 0; i < 3; i++) {
    foe.freeze(foe.middle);
    m.run(0.2);
    crack(m.structures[0], foe.middle);
    m.run(1);
    assert.equal(part.piece.state, 'solid');
    assert.ok(part.isWorn);
    assert.ok(part.piece.scale.x > 0.9);
  }
});
