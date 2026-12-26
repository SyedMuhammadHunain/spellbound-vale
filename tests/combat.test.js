// The whole fight, from the middle stone on. Only the page and the pictures are left out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCombat } from '../src/combat.js';
import { createDizzyStars } from '../src/dizzy-stars.js';
import { MOST, ROUNDS } from '../src/creatures.js';
import { groundHeight } from '../src/ground.js';
import { isDamaged, vanish } from '../src/debris.js';
import { ENDS_AT, PLACE, ringSites } from '../src/stone-ring.js';
import { magicWorld } from './magic-world.js';

const AT = [PLACE.x, PLACE.z + 2.4];

// As much of a page as the life bar needs
function fakeElement() {
  const classes = new Set();
  const element = {
    classes, style: {}, children: [], animate() {}, setAttribute(name, value) { element[name] = value; },
    classList: { toggle(name, isOn) { if (isOn) classes.add(name); else classes.delete(name); } },
    querySelector: () => fakeElement(),
    querySelectorAll: () => [fakeElement()],
    set innerHTML(text) { element.children = Array.from({ length: text.split('<i>').length - 1 }, fakeElement); },
  };
  return element;
}

function arrive() {
  const w = magicWorld({ at: AT });
  w.effects.strokes = { add(kind, position, velocity) { position.toArray(); velocity.toArray(); } }; // as the real one, it needs vectors
  const feet = new THREE.Vector3(AT[0], groundHeight(...AT), AT[1]);
  const told = [];
  const player = { feet, velocity: new THREE.Vector3(), canLeap: true, leap() { return this.canLeap; } };
  const elements = { life: fakeElement(), dangers: fakeElement(), hurt: fakeElement() };
  const combat = createCombat({
    scene: new THREE.Scene(), camera: w.camera, world: w.world, effects: w.effects, player, elements, forget: (s) => w.physics.forget(s), say: (text) => told.push(text),
    onHurt: () => told.push('hurt'), onFall: () => told.push('falls'), onStand: (place) => { told.push('stands'); feet.copy(place); }, onGift: () => told.push('gift'), onLastBlow: (spell) => told.push(`last ${spell}`), onWon: (kinds) => told.push(kinds),
  });
  const run = (seconds, each = () => {}) => w.run(seconds, (time) => {
    combat.update((1 / 60) * combat.fight.pace, 1 / 60);
    each(time);
  });
  return { ...w, combat, player, feet, told, elements, run };
}
const beatAll = (m) => m.combat.pack.creatures.filter((c) => c.isAlive).forEach((c) => m.combat.foes.bodies.get(c).structure.foe.hit(c.at, 'ball', 9));

test('nothing wakes by itself: only her hand on the middle stone wakes the ring', () => {
  const m = arrive();
  m.run(3);
  assert.equal(m.combat.pack.creatures.length, 0);
  assert.ok(m.combat.stone.isNear(m.feet));
  m.combat.stone.use();
  assert.ok(m.combat.fight.isOn);
  assert.equal(m.combat.pack.creatures.length, 3);
  assert.ok(!m.combat.stone.isNear(m.feet), 'and not twice');
  assert.ok(m.combat.pack.creatures.every((c) => Math.hypot(c.at.x - m.feet.x, c.at.z - m.feet.z) > 6), 'none at her side');
});

test('one round after the other can be won, never more than 8 are awake, and all is tidy after each', () => {
  const m = arrive();
  for (const kinds of ROUNDS) {
    assert.ok(m.combat.begin());
    assert.ok(m.combat.pack.creatures.length <= MOST);
    m.run(1);
    beatAll(m);
    m.run(0.2);
    assert.ok(!m.combat.fight.isOn);
    assert.deepEqual(m.told.filter(Array.isArray).at(-1), kinds);
    m.run(14);
    assert.equal(m.structures.length, 0);
  }
  assert.equal(m.combat.round, 0);
});

test('only the spell that fells the last creature of a round is the last blow', () => {
  const m = arrive();
  m.combat.begin();
  m.run(2);
  const count = () => m.told.filter((word) => word === 'last ball').length;
  const [first, ...others] = m.combat.pack.creatures.map((c) => m.combat.foes.bodies.get(c).structure.foe);
  first.hit(first.middle, 'ball', 9);
  assert.equal(count(), 0);
  for (const foe of others) foe.hit(foe.middle, 'ball', 9);
  assert.equal(count(), 1);
});

test('she is in danger with little life, or when a giant near her lifts his arms, and never outside of a fight', () => {
  const m = arrive();
  assert.ok(!m.combat.isInDanger);
  m.combat.begin(['giant']);
  let seen = false;
  m.run(8, () => { seen ||= m.combat.isInDanger && m.combat.pack.creatures[0]?.state === 'announcing'; });
  assert.ok(seen);
  beatAll(m);
  m.run(1);
  assert.ok(!m.combat.isInDanger);
});

test('little stars go round her head while she lies, and are gone when she stands', () => {
  const scene = new THREE.Scene();
  const dizzy = createDizzyStars(scene);
  const camera = new THREE.PerspectiveCamera();
  const play = (seconds, hasFallen, head) => { for (let t = 0; t < seconds; t += 1 / 60) dizzy.update(1 / 60, { hasFallen, head, camera }); };
  play(1, false, null);
  assert.ok(!dizzy.stars.visible);
  play(1, true, new THREE.Vector3(3, 1, 2));
  assert.ok(dizzy.stars.visible);
  const matrix = new THREE.Matrix4();
  dizzy.stars.getMatrixAt(0, matrix);
  assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(new THREE.Vector3(3, 1.4, 2)) < 0.5);
  play(3, false, null);
  assert.ok(!dizzy.stars.visible);
});

test('when all is quiet the ring sets its own stones up again, with their signs, but not while they fight', () => {
  const m = arrive();
  const site = ringSites()[0];
  site.structure = site.create();
  m.structures.push(site.structure);
  const sign = site.structure.pieces.find((p) => p.isSign);
  m.combat.begin();
  m.run(0.5);
  for (const piece of site.structure.pieces) if (!piece.isSign) vanish(piece);
  m.run(1);
  assert.equal(sign.state, 'gone', 'no sign floats where no stone is');
  assert.ok(isDamaged(site.structure));
  beatAll(m);
  m.run(18);
  assert.ok(site.structure.pieces.every((p) => p.state === 'solid'));
  site.structure = null;
});

test('who leaves the ring ends the fight, on foot or in the air, and has not won it', () => {
  for (const leave of [(m) => { m.feet.x += ENDS_AT + 1; }, (m) => { m.feet.y += 20; }]) {
    const m = arrive();
    m.combat.begin();
    m.run(1);
    leave(m);
    m.run(3);
    assert.ok(!m.combat.fight.isOn);
    assert.equal(m.combat.pack.creatures.length, 0);
    assert.equal(m.structures.length, 0);
    assert.equal(m.combat.round, 0);
    assert.ok(!m.told.some(Array.isArray));
  }
});

test('she who only stands there falls in the end, is up again within 3 seconds where the fight began, and the same round waits', () => {
  const m = arrive();
  m.combat.begin();
  let [fell, stood] = [0, 0];
  m.run(60, (time) => {
    if (!fell && m.told.includes('falls')) fell = time;
    if (!stood && m.told.includes('stands')) stood = time;
  });
  assert.ok(fell > 5, `not at once: ${fell}`);
  assert.ok(stood - fell > 0 && stood - fell + 0.95 < 3, 'player.js needs 0.95 s more to get up');
  assert.equal(m.combat.pack.creatures.length, 0);
  assert.equal(m.combat.fight.life, 100);
  assert.equal(m.combat.round, 0);
  assert.ok(m.combat.stone.isNear(m.feet));
});

test('the life bar is only there while it matters', () => {
  const m = arrive();
  const { classes } = m.elements.life;
  m.run(0.5);
  assert.ok(!classes.has('shown'));
  m.combat.begin();
  m.run(0.5);
  assert.ok(classes.has('shown'));
  m.combat.fight.strike({ at: m.feet, reach: 1, life: 30 }, m.feet);
  beatAll(m);
  m.run(4);
  assert.ok(classes.has('shown'), 'until she is well again');
  m.run(8);
  assert.ok(!classes.has('shown'));
});

test('the healing spell at her own feet gives her strength and grows no tree there; elsewhere it is for the land', () => {
  const m = arrive();
  assert.equal(m.combat.heal(m.feet), false, 'nothing to heal');
  m.combat.begin();
  m.combat.fight.strike({ at: m.feet, reach: 1, life: 60 }, m.feet);
  assert.equal(m.combat.heal(m.feet), true);
  assert.equal(m.combat.fight.life, 80);
  assert.equal(m.combat.heal(m.feet.clone().setX(m.feet.x + 9)), false);
});

// A fight somewhere else, against a boss of its own making
const GLADE = { middle: new THREE.Vector3(PLACE.x, groundHeight(PLACE.x, PLACE.z + 60), PLACE.z + 60), radius: 12, endsAt: 20, endsAbove: 9 };
const bossOf = () => ({ isAlive: true, isInDanger: false, dangers: [], turns: 0, hasLeft: false, update() { this.turns += 1; }, leave() { this.hasLeft = true; } });
function goTo(m, { middle }) {
  m.feet.copy(middle);
  m.feet.z += 3;
}

test('creatures can wake at any place, stay there, and the ring does not count it as a round', () => {
  const m = arrive();
  goTo(m, GLADE);
  let count = 0;
  assert.ok(m.combat.meet({ place: GLADE, kinds: ['wolf', 'wolf'], onWon: () => { count += 1; } }));
  assert.ok(!m.combat.begin(), 'only one fight at a time');
  m.run(6, () => { for (const { at } of m.combat.pack.creatures) assert.ok(Math.hypot(at.x - GLADE.middle.x, at.z - GLADE.middle.z) < GLADE.radius + 0.5); });
  beatAll(m);
  m.run(0.2);
  assert.equal(count, 1);
  assert.equal(m.combat.round, 0);
  assert.equal(m.told.filter(Array.isArray).length, 0);
});

test('a boss is won when it is no longer alive, and it leaves when she falls or goes away', () => {
  const m = arrive();
  goTo(m, GLADE);
  const from = GLADE.middle.clone();
  let count = 0;
  const boss = bossOf();
  m.combat.meet({ place: GLADE, foe: boss, from, onWon: () => { count += 1; } });
  m.run(1);
  assert.ok(m.combat.fight.isOn && boss.turns > 50);
  boss.isAlive = false;
  m.run(0.1);
  assert.deepEqual([count, m.combat.fight.isOn, m.combat.boss], [1, false, null]);

  const second = bossOf();
  m.combat.meet({ place: GLADE, foe: second, from });
  m.combat.fight.strike({ at: m.feet.clone(), reach: 3, life: 200 }, m.feet);
  assert.ok(second.hasLeft);
  m.run(3);
  assert.deepEqual(m.feet.toArray(), from.toArray(), 'she stands up at the door');

  const third = bossOf();
  m.combat.meet({ place: GLADE, foe: third, from });
  m.feet.x += 30;
  m.run(0.1);
  assert.ok(third.hasLeft && !m.combat.fight.isOn && count === 1);
});

test('a second leap for a gift is asked of her as it is, see rewards.js', () => {
  const m = arrive();
  const asked = [];
  m.player.leap = (isAgain) => (asked.push(isAgain), true);
  m.combat.leap();
  m.combat.leap(true);
  assert.deepEqual(asked, [false, true]);
});

test('fallen in a fight in the sky, she gets up again in the air where the arena says', () => {
  const m = arrive();
  const standAt = { x: m.feet.x, y: m.feet.y + 60, z: m.feet.z, flying: true };
  const foe = { isAlive: true, update() {}, leave() {}, structures: [], things: [] };
  m.combat.meet({ place: { middle: { x: m.feet.x, y: m.feet.y + 60, z: m.feet.z }, radius: 30, standAt }, foe });
  m.combat.fight.hurt(1000);
  m.run(1.5);
  m.combat.fight.strike({ at: m.feet.clone(), reach: 3, life: 20 }, m.feet);
  assert.ok(m.combat.fight.hasFallen);
  m.run(15);
  assert.equal(m.told.includes('stands'), true);
  assert.equal(m.feet.y, standAt.y);
});
