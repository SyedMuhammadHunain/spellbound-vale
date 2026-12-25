// 60 are seen, 8 fight, the next step forward, and a wide spell fells the drawn ones too.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createArmy } from '../src/army.js';
import { createPack } from '../src/creatures.js';
import { createFight } from '../src/fight.js';
import { createFoes, hitFoes } from '../src/foes.js';
import { SPELLS } from '../src/gestures.js';
import { part, registerKind } from '../src/groups.js';

registerKind({
  id: 'test-soldier', life: 30, near: 2, from: 8,
  attacks: { poke: { announces: 0.9, life: 5 } },
  answers: Object.fromEntries(Object.keys(SPELLS).map((s) => [s, { does: s, life: 40 }])),
  shape: { bones: { body: [null, 0, 0.6, 0] }, parts: [part('body', 'box', [0, 0, 0], [0, 0, 0], 0.5, '#88aa44', { core: true })], pose() {} },
});

const DT = 1 / 30;
const flat = () => 0;
const effects = new Proxy({}, { get: () => () => {} });
const ranks = Array.from({ length: 60 }, (_, i) => ({ x: (i % 12) * 1.4 - 8, z: -16 - Math.floor(i / 12) * 1.4 }));

function setup() {
  const fight = createFight();
  const arena = { middle: new THREE.Vector3(0, 0, -10), radius: 30, stones: [] };
  const structures = [];
  const scene = new THREE.Scene();
  let foes;
  const pack = createPack({ arena, fight, floorAt: flat, tell: (what, who) => foes.tell(what, who) });
  foes = createFoes({ structures, effects, pack, floorAt: flat, arena });
  const her = { feet: new THREE.Vector3(), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  const army = createArmy({ pack, structures, scene, kind: 'test-soldier', ranks, floorAt: flat, geometry: new THREE.BoxGeometry(), material: new THREE.MeshBasicMaterial() });
  const play = (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      pack.update(DT, her);
      army.update(DT, her);
      foes.update(DT);
      if (fight.life < 60) fight.heal();
    }
  };
  const count = (state) => army.soldiers.filter((s) => s.state === state).length;
  return { army, pack, structures, scene, play, count, foes };
}

test('at most 8 are real, and the next step forward when one falls', () => {
  const game = setup();
  game.play(20);
  assert.equal(game.pack.creatures.length, 8);
  assert.equal(game.count('real'), 8);
  assert.equal(game.count('standing'), 52);
  assert.equal(game.army.left, 60);
  for (const creature of [...game.pack.creatures].slice(0, 3)) creature.struck(creature.at, 999);
  game.play(8);
  assert.equal(game.pack.creatures.filter((c) => c.isAlive).length, 8);
  assert.equal(game.army.left, 57);
});

test('a wide spell fells the drawn ones, heal fells nobody, and the army can be beaten', () => {
  const game = setup();
  const middle = new THREE.Vector3(0, 0.6, -19);
  hitFoes(game.structures, middle, 1, 'heal');
  game.play(DT);
  assert.equal(game.count('fallen'), 0);
  hitFoes(game.structures, middle, 1, 'flame');
  assert.ok(game.count('fallen') > 20, `${game.count('fallen')}`);
  for (let i = 0; i < 60 && game.army.isAlive; i++) {
    for (const s of game.army.soldiers) if (s.state === 'standing') hitFoes(game.structures, s.piece.position, 1, 'flame');
    for (const creature of game.pack.creatures) creature.struck(creature.at, 999);
    game.play(2);
  }
  assert.ok(!game.army.isAlive);
});

test('when she leaves they stand again, and dispose takes all away', () => {
  const game = setup();
  game.play(10);
  game.pack.leave();
  game.army.leave();
  assert.equal(game.count('standing'), 60);
  game.army.dispose();
  assert.equal(game.scene.children.length, 0);
  assert.ok(!game.structures.some((s) => s.foe.state === 'army'));
});

test('more than 72 are refused', () => {
  assert.throws(() => createArmy({ pack: null, structures: [], scene: null, kind: 'x', ranks: new Array(73).fill({ x: 0, z: 0 }) }), /72/);
});
