import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS, counts, eyeOf, METEORS } from '../src/demon-rani-boss.js';
import { SIGNS } from '../src/isle-sign.js';
import { ISLE } from '../src/isle.js';
import { HINT } from '../src/demon-rani-words.js';
import { doAttack, herAt, stand } from './rani-stand.js';

const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];

test('she has three forms, all ten answers, and every attack is warned long enough and has a sign of its own', () => {
  assert.equal(BOSS.forms.length, 3);
  assert.equal(BOSS.life, 9000);
  assert.ok(BOSS.atOnce && BOSS.resume, 'a lost fight begins again at once, at the reached form');
  for (const spell of SPELLS) assert.ok(BOSS.answers[spell].does, spell);
  for (const [name, attack] of Object.entries(BOSS.attacks)) {
    assert.ok(attack.announces >= 1.5 && attack.lasts > 0 && typeof attack.warn === 'function', name);
    assert.ok(SIGNS[name], `${name} has no sign`);
  }
  assert.equal(Object.keys(BOSS.attacks).length, 6);
  for (const form of BOSS.forms) for (const name of form.order.flat()) assert.ok(BOSS.attacks[name], name);
});

test('nothing strikes before its warning is over, and every attack shows where it will hit', () => {
  for (const name of Object.keys(BOSS.attacks)) {
    const b = stand();
    b.arena.setPull = () => {};
    const { early, marks } = doAttack(b, name, herAt(b, 0, -10));
    assert.equal(early, 0, name);
    assert.ok(marks.length > 0, `${name} shows nothing`);
  }
});

test('five meteors fall, one where she stands; each can be thrown back and bursts where it lands', () => {
  const b = stand();
  doAttack(b, 'meteors', herAt(b, 5, 10));
  assert.equal(b.shots.length, METEORS.count);
  for (const shot of b.shots) assert.ok(shot.back >= 100 && shot.at.y > b.arena.middle.y + 20);
  const spot = b.data.spots[0];
  assert.ok(Math.hypot(spot.x - 5, spot.z - 10) < 0.1);
  b.shots[0].land(b.shots[0], b);
  assert.equal(b.struck.at(-1).life, 22);
  for (const at of b.data.spots) assert.ok(b.arena.isle.isOn(at.x, at.z));
});

test('her hand strikes where the shadow was, takes a part of the rim for good and lies there', () => {
  const b = stand();
  doAttack(b, 'hand', herAt(b, 10, -28));
  assert.equal(b.struck.length, 1);
  assert.equal(b.struck[0].life, 30);
  assert.equal(b.arena.isle.bites.length, 1);
  assert.ok(b.data.hand.left > 0 && b.data.hand.side === 'l');
  b.data.isBegun = true;
  for (let i = 0; i < 100; i++) BOSS.always(b, 0.05);
  assert.equal(b.data.hand, null, 'she draws it back');
});

test('the army is called, but never more than eight are awake', () => {
  const b = stand({ minions: 6 });
  assert.ok(!BOSS.attacks.army.can(b));
  const few = stand({ minions: 4 });
  assert.ok(BOSS.attacks.army.can(few));
  doAttack(few, 'army', herAt(few, 0, 0));
  assert.equal(few.summoned.length, 4);
  assert.ok(few.summoned.every((kind) => ['wolf', 'ghost', 'knight'].includes(kind)));
});

test('statues wake and walk to her, strike only after their arm is up, and can be cut down or stopped', () => {
  const b = stand({ form: 2 });
  const her = herAt(b, 0, 20);
  assert.ok(BOSS.attacks.statues.can(b));
  doAttack(b, 'statues', her);
  assert.equal(b.hazards.length, 3);
  const [one, two] = b.hazards;
  let first = null;
  for (let t = 0; t < 12 && first === null; t += 0.05) {
    one.update(0.05, one, b, her);
    if (b.struck.length) first = t;
  }
  assert.ok(first > 1, `walked and lifted its arm first: ${first}`);
  one.hit('slash');
  assert.ok(one.update(0.05, one, b, her) && one.statue.isGone);
  const before = two.at.clone();
  two.hit('lightning');
  two.update(1, two, b, her);
  assert.ok(two.at.equals(before), 'lightning holds it');
});

test('the red ray sweeps over her; a statue or a great stone before her hides her', () => {
  const open = stand();
  const eye = eyeOf(open.arena.middle);
  doAttack(open, 'ray', herAt(open, 0, -5));
  assert.equal(open.struck.length, 1);
  assert.equal(open.struck[0].life, 34);
  const hidden = stand();
  const statue = hidden.arena.isle.statues.find((s) => !s.isBroken && s.z > 10);
  const away = Math.hypot(statue.x - eye.x, statue.z - eye.z);
  doAttack(hidden, 'ray', herAt(hidden, statue.x + ((statue.x - eye.x) / away) * 2.5, statue.z + ((statue.z - eye.z) / away) * 2.5));
  assert.equal(hidden.struck.length, 0);
});

test('the world turns over only when the pull can be changed, and it always turns back', () => {
  const b = stand();
  assert.ok(!BOSS.attacks.upside.can(b));
  const calls = [];
  b.arena.setPull = (on) => calls.push(on);
  assert.ok(BOSS.attacks.upside.can(b));
  doAttack(b, 'upside', herAt(b, 0, 0));
  assert.deepEqual(calls, [true, false]);
  b.arena.tidy();
  assert.equal(calls.at(-1), false);
});

test('armour and hand take all, bare skin half; in the third form only the diamond', () => {
  const b = stand();
  assert.deepEqual(['armour', 'hand', 'face', 'gem'].map((part) => counts(b, part)), [1, 1, 0.5, 0]);
  b.form = 3;
  assert.deepEqual(['armour', 'hand', 'face', 'gem'].map((part) => counts(b, part)), [0, 0, 0, 1]);
});

test('a form begins again with her and the island as they were then; the third has the small island', () => {
  const b = stand({ form: 2 });
  BOSS.always(b, 0.05); // her first fight begins here
  b.arena.isle.bite(1);
  b.lose('crown');
  b.form = 3;
  BOSS.always(b, 0.05);
  assert.equal(b.arena.isle.radius, ISLE.inner);
  const again = stand({ form: 3, arena: b.arena });
  again.arena.isle.restore({ radius: ISLE.radius, bites: [] });
  BOSS.always(again, 0.05);
  assert.equal(again.arena.isle.radius, ISLE.inner);
  const fresh = stand({ form: 1, arena: b.arena });
  BOSS.always(fresh, 0.05);
  assert.equal(fresh.arena.isle.radius, ISLE.radius);
  assert.equal(fresh.broken.size, 0);
});

test('only the Slash can fell her, and she stands far behind the north rim', () => {
  assert.deepEqual(BOSS.ending.by, ['slash']);
  assert.equal(BOSS.ending.kind, 'own');
  const b = stand();
  BOSS.always(b, 0.05);
  assert.equal(b.at.z, b.arena.middle.z - 75);
});

test('her warnings are thin rings with a light fill, never a whole floor of colour', () => {
  for (const name of Object.keys(BOSS.attacks)) {
    const b = stand();
    b.arena.setPull = () => {};
    const { marks } = doAttack(b, name, herAt(b, 0, -10));
    assert.deepEqual([...new Set(marks.map(([kind]) => kind))].filter((kind) => kind === 'circle' || kind === 'cone'), [], name);
  }
});

test('in the third form she says what can still hurt her, again when a spell slides off, and how to end it', () => {
  const b = stand({ form: 3 });
  const said = [];
  b.say = (text) => said.push(text);
  b.life = 2500;
  b.state = 'changing';
  b.data.isBegun = true;
  b.data.form = 3;
  BOSS.always(b, 0.1);
  assert.equal(said.length, 0, 'not while she changes');
  b.state = 'roaming';
  BOSS.always(b, 0.1);
  assert.deepEqual(said, [HINT.diamonds]);
  for (let t = 0; t < 6; t += 0.1) BOSS.always(b, 0.1);
  BOSS.onHit(b, 'fireball', b.at, { part: 'armour', taken: 0 });
  assert.equal(said.length, 2, 'the spell slid off: told again');
  BOSS.onHit(b, 'fireball', b.at, { part: 'hand', taken: 0 });
  assert.equal(said.length, 2, 'not with every spell');
  b.life = 1;
  BOSS.onHit(b, 'ball', b.at, { part: 'gem', taken: 0 });
  assert.equal(said.at(-1), HINT.cut);
  const early = stand({ form: 1 });
  early.say = () => assert.fail('no hint before the third form');
  BOSS.always(early, 0.1);
  BOSS.onHit(early, 'fireball', early.at, { part: 'armour', taken: 10 });
});
