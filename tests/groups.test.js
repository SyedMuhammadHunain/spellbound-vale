// A region's own kind of creature: registered from outside, it wakes from its group, stands on the region's
// floor, attacks only with announcement, and answers all ten spells. The old four are unchanged (creatures.test.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { loadActor } from '../src/actor.js';
import { createActorBody } from '../src/actor-body.js';
import { createPack, KINDS } from '../src/creatures.js';
import { createFight } from '../src/fight.js';
import { createFoes } from '../src/foes.js';
import { SPELLS } from '../src/gestures.js';
import { createGroups, part, registerKind } from '../src/groups.js';

const DT = 1 / 60;
const answers = Object.fromEntries(Object.keys(SPELLS).map((spell) => [spell, { does: `${spell} hurts it`, life: 20, stuns: 0.3, breaks: 1 }]));
const rules = {
  life: 100, near: 2, from: 8, answers,
  attacks: { swipe: { announces: 0.9, waits: [0.5, 1], life: 10, range: [0, 8], reach: 2 } },
};
registerKind({
  id: 'test-yeti', ...rules,
  shape: {
    bones: { body: [null, 0, 1, 0], head: ['body', 0, 0.7, 0] },
    parts: [part('body', 'box', [0, 0, 0], [0, 0, 0], [0.8, 1, 0.6], '#eeeeff', { core: true }), part('head', 'box', [0, 0, 0], [0, 0, 0], 0.5, '#ffffff')],
    pose() {},
  },
});
const file = await loadActor('/models/raja.bin');
const scene = new THREE.Scene();
registerKind({ id: 'test-man', ...rules, body: (creature) => createActorBody(creature, { scene, file, hits: [['spine_02', 0.5]], clips: { swipe: 'attack', dead: 'death' } }) });

const effects = new Proxy({}, { get: () => () => {} });

function setup(kind, floor = () => 30) {
  const fight = createFight();
  const arena = { middle: new THREE.Vector3(0, floor(0, 0), 0), radius: 20, stones: [] };
  const structures = [];
  let foes;
  const hurts = [];
  const pack = createPack({ arena, fight, floorAt: floor, tell: (what, who) => foes.tell(what, who) });
  foes = createFoes({ structures, effects, pack, floorAt: floor, arena });
  const her = { feet: new THREE.Vector3(0, floor(0, 0), 0), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  const creature = pack.add(kind, new THREE.Vector3(0, 0, -6));
  const play = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      pack.update(DT, her);
      foes.update(DT);
      each(t);
      if (fight.life < 50) hurts.push(fight.heal());
    }
  };
  return { fight, pack, foes, structures, creature, play, hurts, her };
}

test('a kind must answer all ten spells and announce every attack', () => {
  assert.throws(() => registerKind({ id: 'x', ...rules, shape: {}, answers: { ...answers, ice: undefined } }), /ice/);
  assert.throws(() => registerKind({ id: 'x', ...rules, shape: {}, attacks: { a: { announces: 0.1 } } }), /announced/);
  assert.equal(KINDS.x, undefined);
});

for (const kind of ['test-yeti', 'test-man']) {
  test(`${kind} comes on the region's floor and strikes only after announcing`, () => {
    const game = setup(kind);
    const { creature, play, fight } = game;
    let announced = 0;
    let life = fight.life;
    let hits = 0;
    play(30, () => {
      assert.equal(creature.at.y, 30);
      if (creature.state === 'announcing') announced += DT;
      if (fight.life < life) {
        hits += 1;
        assert.ok(announced >= 0.9 - 2 * DT, `announced for ${announced} s`);
        announced = 0;
      }
      life = fight.life;
    });
    assert.ok(hits > 3, `${hits} hits`);
  });

  test(`${kind} is met by all ten spells, and falls`, () => {
    for (const spell of Object.keys(SPELLS)) {
      const game = setup(kind);
      game.play(2);
      const { foe } = game.structures.find((s) => s.foe);
      const before = game.creature.life;
      foe.hit(foe.middle, spell);
      assert.ok(game.creature.life < before, spell);
    }
    const game = setup(kind);
    game.play(2);
    const { foe } = game.structures.find((s) => s.foe);
    for (let i = 0; i < 6 && game.creature.isAlive; i++) foe.hit(foe.middle, 'fireball');
    assert.ok(!game.creature.isAlive);
    game.play(12);
    assert.equal(game.pack.creatures.length, 0);
  });
}

test('a group sleeps, wakes on the floor of its region, and is put away without a trace', () => {
  const fights = [];
  const combat = { fight: { isOn: false }, foes: { isEmpty: true }, meet(f) { combat.fight.isOn = true; fights.push(f); return true; } };
  const player = { feet: new THREE.Vector3(100, 50, 100) };
  const world = new THREE.Scene();
  const structures = [];
  const floorAt = () => 50;
  const groups = createGroups({ scene: world, combat, player, structures, floorAt, groups: [{ x: 0, z: 0, r: 15, wakes: 9, kinds: ['test-yeti', 'test-man'] }] });
  player.feet.set(30, 50, 0);
  groups.update(0.1);
  assert.equal(fights.length, 0);
  assert.ok(structures.length === 1 && groups.looks[0].visible);
  player.feet.set(5, 50, 0);
  groups.update(0.1);
  assert.equal(fights.length, 1);
  assert.equal(fights[0].place.floorAt, floorAt);
  assert.equal(fights[0].place.middle.y, 50);
  assert.deepEqual(fights[0].kinds.map((k) => k.kind), ['test-yeti', 'test-man']);
  groups.dispose();
  assert.equal(world.children.length, 0);
  assert.equal(structures.length, 0);
});

test('a model that is cleared away leaves nothing in the scene', () => {
  const before = scene.children.length;
  const game = setup('test-man');
  game.play(1);
  assert.equal(scene.children.length, before + 1);
  game.foes.clear();
  assert.equal(scene.children.length, before);
});

test('a model that is beaten falls down, and only then goes away', () => {
  const game = setup('test-man', () => 0);
  game.play(2);
  const { shape } = game.foes.bodies.get(game.creature);
  const head = new THREE.Vector3();
  const high = shape.jointAt('Head', head).y;
  game.creature.struck(game.creature.at, 999);
  game.play(2);
  assert.ok(shape.jointAt('Head', head).y < high - 0.6, `head at ${head.y}, was ${high}`);
  game.play(14);
  assert.ok(game.foes.isEmpty);
});
