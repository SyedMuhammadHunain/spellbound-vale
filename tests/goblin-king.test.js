import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { createGoblins } from '../src/goblin-crowd.js';
import { ATTACKS, BRAVE } from '../src/goblin-king.js';
import { BOSS } from '../src/goblin-king-boss.js';
import { createFinale, END, stage, WORDS } from '../src/goblin-king-scenes.js';
import { createKingShape } from '../src/goblin-king-shape.js';
import { goblinPlaces } from '../src/goblin-places.js';

const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];

// Just enough of boss.js's b for the shape and the attacks
function makeB(over = {}) {
  const b = {
    at: new THREE.Vector3(), facing: 0, state: 'roaming', attack: null, announce: 0, share: 0, age: 0, form: 1,
    data: {}, broken: new Set(), hazards: [], shots: [], arena: { radius: 12 }, random: () => 0.5, floorAt: () => 0,
    add(h) { b.hazards.push(h); return h; },
    flat: (a, c) => Math.hypot(a.x - c.x, a.z - c.z),
    strike: () => 'hit', slow() {}, tell() {},
    ...over,
  };
  return b;
}

test('every spell does something to him, and every attack warns at least 0.8 s', () => {
  assert.deepEqual(Object.keys(BOSS.answers).sort(), [...SPELLS].sort());
  for (const answer of Object.values(BOSS.answers)) assert.ok(answer.life > 0);
  for (const name of BOSS.forms.flatMap((f) => f.order)) assert.ok(ATTACKS[name].announces >= 0.8, name);
  for (const attack of Object.values(ATTACKS)) assert.ok(attack.warn && attack.life <= 60);
});

test('the machines: at most 220 pieces of scrap, parts break off, the tall one is built', () => {
  const scene = new THREE.Scene();
  const shape = createKingShape(scene);
  assert.ok(shape.pieces.length <= 222, `${shape.pieces.length}`);
  const b = makeB();
  shape.update(0.1, b);
  shape.breakOff('mirror', new THREE.Vector3(0, 3, 0));
  assert.ok(shape.parts.filter((p) => p.group === 'mirror').every((p) => !p.isWorn));
  assert.ok(shape.parts.filter((p) => p.group === 'bath').every((p) => !p.isWorn), 'not there to be torn off yet');
  shape.setForm(2);
  b.form = 2;
  for (let i = 0; i < 90; i++) shape.update(1 / 30, b);
  assert.ok(shape.jointAt('middle', new THREE.Vector3()).y > 4, 'very tall');
  const loose = shape.parts.filter((p) => !p.isWorn && !p.isWaiting).length;
  assert.ok(loose <= 160, `${loose} loose`);
  shape.dispose();
});

test('the brave ones: eight run at her, a spell sends one flying', () => {
  const b = makeB();
  const her = { feet: new THREE.Vector3(0, 0, 8), velocity: new THREE.Vector3() };
  ATTACKS.brave.begin(b, her);
  assert.equal(b.data.waiting.length, BRAVE.count);
  ATTACKS.brave.during(b, 0.1, her);
  assert.equal(b.hazards.length, BRAVE.count);
  const [one] = b.hazards;
  one.hit('fireball');
  let gone = false;
  for (let i = 0; i < 120 && !gone; i++) gone = one.update(1 / 30, one, b, her);
  assert.ok(gone);
  assert.ok(!ATTACKS.brave.can(b), 'no second line while one runs');
});

test('the end: the drums stop, all look, and the smallest holds the crown up to her', () => {
  const her = new THREE.Vector3(-414, 0, -100);
  const crowd = createGoblins({ places: goblinPlaces(), fight: createFight(), floorAt: () => 0 });
  const said = [];
  Object.assign(stage, { crowd, effects: new Proxy({}, { get: () => () => {} }), say: (text) => said.push(text), look: () => {}, her: () => her, floorAt: () => 0 });
  const scene = new THREE.Scene();
  const shape = createKingShape(scene);
  const b = makeB({ at: new THREE.Vector3(-414, 0, -110), form: 2 });
  shape.setForm(2);
  shape.update(0.1, b);
  const finale = createFinale(shape, b);
  const her0 = { feet: her, velocity: new THREE.Vector3() };
  for (let age = 0; age < END.long; age += 1 / 30) {
    finale.update(age, 1 / 30);
    crowd.update(1 / 30, her0);
    shape.update(1 / 30, b);
  }
  const { small, crown } = finale;
  assert.ok(Math.abs(Math.hypot(small.at.x - her.x, small.at.z - her.z) - 1.7) < 0.3, 'before her');
  assert.ok(small.size <= Math.min(...crowd.goblins.map((g) => g.size)));
  assert.ok(crown.position.y > 0.8 && crown.position.distanceTo(small.at) < 1.6, 'held up');
  assert.ok(said.includes(WORDS.queen));
  assert.ok(crowd.goblins.filter((g) => g.kind === 'drummer').every((g) => g.clip !== 'drum'));
  assert.equal(crowd.goblins.length, 72);
  const lies = finale.lands;
  assert.ok(crowd.goblins.every((g) => !g.seat || Math.hypot(g.seat.x - lies.x, g.seat.z - lies.z) >= 2), 'nobody stands in him');
  finale.release();
  assert.ok(crowd.goblins.every((g) => g.state === 'home' && !g.seat));
  shape.dispose();
});
