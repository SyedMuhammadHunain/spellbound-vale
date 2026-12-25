// What the tests of a region's kinds share: a flat floor, somebody who only stands there, and the checks that
// every kind must pass.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ANSWERS, createPack, KINDS } from '../src/creatures.js';
import { createFight } from '../src/fight.js';
import { createFoes } from '../src/foes.js';
import { SPELLS } from '../src/gestures.js';

export const DT = 1 / 60;
const effects = new Proxy({}, { get: () => () => {} });

export function setup(kind, { floor = 30, far = 6 } = {}) {
  const floorAt = () => floor;
  const fight = createFight();
  const arena = { middle: new THREE.Vector3(0, floor, 0), radius: 20, stones: [] };
  const structures = [];
  let foes;
  const pack = createPack({ arena, fight, floorAt, tell: (what, who) => foes.tell(what, who) });
  foes = createFoes({ structures, effects, pack, floorAt, arena });
  const her = { feet: new THREE.Vector3(0, floor, 0), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(her.feet);
  const creature = pack.add(kind, new THREE.Vector3(0, 0, -far));
  const play = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      pack.update(DT, her);
      foes.update(DT);
      each();
      if (fight.life < 50) fight.heal();
    }
  };
  const foe = () => structures.find((s) => s.foe?.creature === creature).foe;
  return { fight, pack, foes, structures, creature, play, foe, her };
}

// It comes, attacks only after announcing it, and every one of its attacks is used and lands at some distance.
export function checkAttacks(kind) {
  const used = new Set();
  let hits = 0;
  for (const far of [2, 6]) {
    const game = setup(kind, { far });
    const { creature, fight } = game;
    let told = 0;
    let life = fight.life;
    let stands = 0;
    game.play(45, () => {
      if (creature.state === 'announcing') {
        told += DT;
        used.add(creature.move);
      } else if (creature.state === 'roaming' || creature.state === 'resting') stands += DT;
      if (fight.life < life) {
        hits += 1;
        assert.ok(told >= 0.5 || creature.state !== 'announcing', `${kind} struck after ${told} s`);
      }
      if (creature.state === 'roaming') told = 0;
      life = fight.life;
      if (far === 2) { // she stays beside it
        game.her.feet.set(creature.at.x, 30, creature.at.z + 2);
      }
    });
    assert.ok(stands > 3);
  }
  assert.ok(hits > 4, `${kind}: ${hits} hits on somebody who only stands there`);
  assert.deepEqual([...used].sort(), Object.keys(KINDS[kind].attacks).sort(), `${kind}: all its attacks`);
}

// All ten spells reach it, each in its own way, and it can be beaten and is then taken away.
export function checkSpells(kind) {
  const ways = Object.keys(SPELLS).map((spell) => JSON.stringify({ ...ANSWERS[kind][spell], does: undefined }));
  assert.equal(new Set(Object.keys(SPELLS).map((spell) => ANSWERS[kind][spell].does)).size, 10);
  assert.equal(new Set(ways).size, 10, `${kind}: ten different effects`);
  for (const spell of Object.keys(SPELLS)) {
    const game = setup(kind);
    game.play(2);
    const before = game.creature.life;
    game.foe().hit(game.foe().middle, spell, 1, { plane: null, push: new THREE.Vector3(1, 0, 0) });
    const { calms, life } = ANSWERS[kind][spell];
    assert.ok(life > 0 ? game.creature.life < before : game.creature.state === 'calm' && calms > 0, `${kind}: ${spell}`);
    game.play(3); // nothing breaks afterwards
  }
  const game = setup(kind);
  game.play(2);
  for (let i = 0; i < 12 && game.creature.isAlive; i++) game.foe().hit(game.foe().middle, 'ball');
  assert.ok(!game.creature.isAlive, `${kind} falls`);
  game.play(14);
  assert.equal(game.pack.creatures.length, 0);
}

// A region's creatures as its content wires them, with as much of a kit as they need: they sleep, wake when she
// comes, and are put away without a trace.
export function checkGroups(create, groups, { most, floorAt }) {
  const scene = new THREE.Scene();
  const fights = [];
  const kit = {
    add: (object) => { scene.add(object); return object; },
    combat: { fight: { isOn: false }, foes: { isEmpty: true }, meet(f) { kit.combat.fight.isOn = true; fights.push(f); return true; } },
    player: { feet: new THREE.Vector3(1e4, 0, 1e4) }, structures: [], isTalking: () => false,
  };
  const creatures = create(kit);
  creatures.update(0.1);
  assert.equal(scene.children.length, groups.length);
  assert.ok(groups.every((g) => g.kinds.length >= 1 && g.kinds.length <= most), `at most ${most} awake`);
  const [{ x, z, kinds }] = groups;
  kit.player.feet.set(x + 3, floorAt(x + 3, z), z);
  creatures.update(0.1);
  assert.deepEqual(fights[0].kinds.map((k) => k.kind), kinds);
  assert.ok(Math.abs(fights[0].place.middle.y - floorAt(x, z)) < 0.01);
  creatures.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(kit.structures.length, 0);
}

// A left piece is as large as its right one (forms are keyed by name)
export function checkSides(forms) {
  const left = Object.keys(forms).filter((name) => name.endsWith('-left'));
  for (const name of left) {
    const [a, b] = [forms[name].size, forms[name.slice(0, -5)].size];
    assert.ok(a.distanceTo(b) < 0.01, `${name} ${a.toArray()} against ${b.toArray()}`);
  }
}
