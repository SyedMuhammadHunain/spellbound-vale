import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundHeight } from '../src/ground.js';
import { createGoblins } from '../src/goblin-crowd.js';
import { createGoblinFoes, REACH } from '../src/goblin-foes.js';
import { createFight } from '../src/fight.js';
import { magicWorld } from './magic-world.js';

const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
const DT = 1 / 60;
const AT = [20, 40];
const floorAt = groundHeight;

// A knot of goblins 8 m before her
function setUp({ homes } = {}) {
  const w = magicWorld({ at: [AT[0], AT[1] + 8], hasPhysics: false });
  homes ??= Array.from({ length: 12 }, (_, i) => ({ x: AT[0] + (i % 4) * 0.8 - 1.2, z: AT[1] - Math.floor(i / 4) * 0.8, does: 'idle', kind: 'grubber' }));
  let n = 0;
  const random = () => (n = (n * 9301 + 49297) % 233280) / 233280;
  const crowd = createGoblins({ places: { middle: new THREE.Vector3(AT[0], 0, AT[1]), radius: 40, homes, water: { x: AT[0] + 10, z: AT[1] } }, fight: createFight(), floorAt, random, count: homes.length });
  const foes = createGoblinFoes({ crowd, structures: w.structures, effects: w.effects, floorAt });
  const her = { feet: new THREE.Vector3(AT[0], floorAt(AT[0], AT[1] + 8), AT[1] + 8), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const step = () => { crowd.update(DT, her); foes.update(DT, her); };
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      step();
      each();
    }
  };
  step();
  const foeOf = (goblin) => w.structures.find((s) => s.foe?.goblin === goblin).foe;
  return { w, crowd, foes, run, foeOf, her, one: crowd.goblins[0] };
}

test('only goblins near her are things that spells can find', () => {
  const homes = Array.from({ length: 10 }, (_, i) => ({ x: AT[0], z: AT[1] + 8 - i * 6 }));
  const { w, crowd, her } = setUp({ homes });
  const near = crowd.goblins.filter((g) => g.at.distanceTo(her.feet) < REACH).length;
  assert.ok(near > 2 && near < 10);
  assert.equal(w.structures.filter((s) => s.foe).length, near);
});

test('every spell does its own thing to a goblin, and takes nobody away', () => {
  const seen = {};
  for (const spell of SPELLS) {
    const { crowd, run, foeOf, one, w } = setUp();
    const point = one.at.clone().add(new THREE.Vector3(0.4, 0.6, 0.4));
    if (spell === 'telekinesis') {
      foeOf(one).lift(point);
      assert.ok(foeOf(one).isHeldWhole);
      foeOf(one).carry(point.clone().setY(point.y + 2));
    } else if (spell === 'ice') foeOf(one).freeze(point);
    else if (spell === 'slash') foeOf(one).cut({ isCrossed: () => true }, new THREE.Vector3(1, 0, 0));
    else foeOf(one).hit(point, spell, 1);
    seen[spell] = one.state;
    let highest = 0;
    run(1, () => {
      if (spell === 'storm' || spell === 'hole') foeOf(one).hit(point, spell, DT);
      highest = Math.max(highest, one.up);
    });
    if (spell === 'storm') assert.ok(highest > 1, `${highest}`);
    if (spell === 'telekinesis') foeOf(one).throw(new THREE.Vector3(0, 4, -12));
    if (spell === 'fireball') assert.ok(one.isSooty);
    if (spell === 'heal') assert.equal(one.hits, 0);
    else assert.equal(one.hits, 1, spell);
    if (spell === 'slash') assert.equal(one.prop, 0);
    run(14);
    assert.equal(crowd.goblins.length, 12);
    assert.ok(['home', 'wander', 'hiding'].includes(one.state), `${spell} ends ${one.state}`);
    assert.ok(Math.abs(one.up) < 0.01 && Number.isFinite(one.at.x), spell);
    assert.ok(w.structures.every((s) => s.foe), spell);
  }
  assert.deepEqual(seen, {
    fireball: 'flying', lightning: 'flying', telekinesis: 'lifted', storm: 'whirl', heal: 'happy',
    slash: 'flying', ice: 'frozen', hole: 'whirl', ball: 'flying', flame: 'chased',
  });
});

test('two hits and he has had enough: he hides, and is still there', () => {
  const { crowd, run, foeOf, one } = setUp();
  const hit = () => foeOf(one).hit(one.at.clone().setY(one.at.y + 0.6), 'lightning', 1);
  hit();
  run(6);
  hit();
  run(4);
  assert.equal(one.state, 'hiding');
  assert.equal(crowd.goblins.includes(one), true);
});

test('a block of ice slides and bowls the others over; a thrown goblin does too', () => {
  for (const spell of ['ice', 'throw', 'ball']) {
    const { crowd, run, foeOf, one } = setUp();
    const from = one.at.clone().add(new THREE.Vector3(-1.5, 0.6, 0));
    if (spell === 'ice') foeOf(one).freeze(from);
    else if (spell === 'ball') foeOf(one).hit(from, 'ball');
    else {
      foeOf(one).lift(from);
      foeOf(one).throw(new THREE.Vector3(12, 4, 0));
    }
    const fallen = new Set();
    run(1.5, () => crowd.goblins.forEach((g) => g !== one && g.state === 'flying' && fallen.add(g.id)));
    assert.ok(fallen.size >= 1, `${spell}: ${fallen.size}`);
  }
});

test('the real spells reach them: fireball, telekinesis, ice, storm and the purple ball', () => {
  for (const spell of ['fireball', 'telekinesis', 'ice', 'storm', 'ball', 'lightning']) {
    const { w, crowd, run } = setUp();
    w.aimAt(AT[0], 0.55, AT[1]);
    w.spells.cast(spell);
    for (let i = 0; i < 240; i++) {
      w.spells.update(DT, i * DT, { world: DT, magic: DT });
      run(DT);
    }
    assert.ok(crowd.goblins.some((g) => g.hits > 0), spell);
  }
});
