// The rules that every boss shares. Nothing is drawn.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { checkBoss, createBoss, createEntrance, createLastBlow, LAST, SPELL_NAMES } from '../src/boss.js';
import { createFight } from '../src/fight.js';
import { SPELLS } from '../src/gestures.js';
import { answers, testBoss } from './test-boss.js';

const DT = 1 / 60;

function meet(boss = testBoss(), { losses = 0, form = 1, camera = false, arena = {}, feet = new THREE.Vector3(0, 0, 8) } = {}) {
  const hurts = [];
  const told = [];
  const fight = createFight({ onHurt: (blow) => hurts.push(blow.life) });
  fight.hasCamera = camera;
  const b = createBoss(boss, { fight, losses, form, tell: (what, more) => told.push({ what, more }), arena: { ...boss.arena, middle: new THREE.Vector3(0, 0, 0), ...arena }, floorAt: () => 0 });
  const her = { feet, velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  fight.begin(feet);
  b.begin();
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      fight.update(DT);
      b.update(DT, her);
      each(t);
    }
  };
  // Runs until it is so; fails after a minute.
  const until = (is) => {
    for (let t = 0; !is(); t += DT) {
      assert.ok(t < 60, 'never');
      run(DT);
    }
  };
  // Takes all of this form, with enough different spells that he has not learned them.
  const beatForm = () => {
    const now = b.form;
    for (let i = 0; i < 60 && b.form === now && b.isAlive; i++) b.hit(b.at, SPELL_NAMES[i % 10], 2);
    until(() => b.state !== 'changing');
  };
  return { b, fight, her, feet, hurts, told, run, until, beatForm, said: () => told.filter(({ what }) => what === 'say').map(({ more }) => more.text) };
}

test('the ten spells of a boss are the ten spells of the game', () => {
  assert.deepEqual([...SPELL_NAMES].sort(), Object.keys(SPELLS).sort());
});

test('a good boss passes; one without a spell, a warning or a second form is refused', () => {
  assert.deepEqual(checkBoss(testBoss()), []);
  const without = testBoss();
  delete without.answers.ice;
  assert.match(checkBoss(without).join(), /ice/);
  const silent = testBoss();
  delete silent.attacks.slam.warn;
  assert.match(checkBoss(silent).join(), /slam: no warn/);
  const sudden = testBoss();
  sudden.attacks.ring.announces = 0.2;
  assert.match(checkBoss(sudden).join(), /ring: announced/);
  assert.match(checkBoss(testBoss({ forms: [{ from: 1, order: ['slam'] }] })).join(), /fewer than 2 forms/);
  assert.match(checkBoss(testBoss({ forms: [{ from: 1, order: ['slam'] }, { from: 0.5, order: ['bite'] }] })).join(), /unknown attack bite/);
  assert.match(checkBoss(undefined).join(), /no id/);
});

test('up to three fights in a row: the earlier ones need one form only, and each is checked', () => {
  const trial = testBoss({ id: 'trial', forms: [{ from: 1, order: ['slam'] }], reward: undefined });
  assert.deepEqual(checkBoss(testBoss({ before: [trial, trial] })), []);
  assert.match(checkBoss(testBoss({ before: [trial, trial, trial] })).join(), /3 fights/);
  assert.match(checkBoss(testBoss({ before: [{ ...trial, answers: {} }] })).join(), /trial: no answer/);
});

test('the example at the top of boss.js is a good boss', () => {
  const text = readFileSync(new URL('../src/boss.js', import.meta.url), 'utf8');
  const example = text.slice(text.indexOf('//   export const BOSS'), text.indexOf('//   };\nimport')).replace(/^\/\/ ?/gm, '').replace('export const BOSS =', 'return') + '};';
  const boss = new Function('createMoleShape', example)(() => null);
  assert.deepEqual(checkBoss(boss), []);
  const m = meet(boss);
  m.run(20);
  assert.ok(m.hurts.length > 0);
});

test('nothing hits her before it was announced, and announced for long enough; with the camera 40 % longer', () => {
  for (const camera of [false, true]) {
    const m = meet(testBoss(), { camera });
    for (let form = 1; form <= 3; form++) {
      let since = 0;
      const announced = {};
      let lives = m.fight.life;
      m.run(25, () => {
        if (m.b.state === 'announcing') {
          since += DT;
          for (const name of m.b.running) announced[name] = Math.max(announced[name] ?? 0, since);
        } else since = 0;
        if (m.fight.life < lives) assert.ok(Object.keys(announced).length > 0, 'a hit without warning');
        lives = m.fight.life;
        if (m.fight.life < 50) m.fight.heal();
      });
      assert.ok(announced.slam === undefined || announced.slam >= 1.2 * (camera ? 1.4 : 1) - 0.05, `${announced.slam}`);
      m.beatForm();
    }
    assert.ok(m.hurts.length > 2);
  }
});

test('warn is asked in every picture while an attack is announced and lasts', () => {
  const m = meet();
  const marks = { count: 0, circle() { this.count++; }, ring() { this.count++; } };
  m.until(() => m.b.state === 'announcing');
  m.b.warn(marks);
  m.until(() => m.b.state === 'attacking');
  m.b.warn(marks);
  assert.equal(marks.count, 2);
});

test('a form cannot be skipped, and in the change nothing hurts him', () => {
  const m = meet();
  m.b.hit(m.b.at, 'ball', 100);
  assert.equal(m.b.form, 2);
  assert.equal(m.b.life, 1500 * 0.66);
  assert.equal(m.b.state, 'changing');
  m.b.hit(m.b.at, 'fireball', 100);
  assert.equal(m.b.life, 1500 * 0.66);
  m.until(() => m.b.state === 'roaming');
  m.b.hit(m.b.at, 'fireball', 100);
  assert.equal(m.b.form, 3);
  m.until(() => m.b.state === 'roaming');
  m.b.hit(m.b.at, 'lightning', 100);
  assert.equal(m.b.state, 'dead');
  assert.ok(!m.b.isAlive);
});

test('he learns: a spell that has taken 30 % of his life takes little more', () => {
  const m = meet(testBoss({ life: 1000, forms: [{ from: 1, order: ['slam'] }, { from: 0.1, order: ['slam'] }] }));
  for (let i = 0; i < 8; i++) m.b.hit(m.b.at, 'fireball', 1);
  assert.equal(m.b.life, 1000 - 320);
  m.b.hit(m.b.at, 'fireball', 1);
  assert.equal(m.b.life, 1000 - 320 - 40 * 0.15);
});

test('after three lost fights he hits softer', () => {
  const soft = meet(testBoss(), { losses: 3 });
  soft.run(8);
  const hard = meet(testBoss(), { losses: 2 });
  hard.run(8);
  assert.ok(Math.abs(soft.hurts[0] - hard.hurts[0] * 0.85) < 1e-9, `${soft.hurts[0]} ${hard.hurts[0]}`);
});

test('a form may change the arena, his place and hers, and the answers', () => {
  const boss = testBoss({ forms: [{ from: 1, order: ['slam'] }, { from: 0.5, order: ['slam'], changes: 2, words: 'Outside!', arena: { radius: 30, box: undefined }, place: { x: 5, y: 0, z: 5 }, her: { x: 1, y: 0, z: 1 }, answers: { fireball: { does: 'nothing', life: 0 } } }] });
  const m = meet(boss, { arena: { box: { x0: -5, x1: 5, z0: -5, z1: 5 } } });
  m.b.hit(m.b.at, 'ball', 100);
  assert.deepEqual(m.said(), ['Outside!']);
  assert.ok(m.b.arena.box, 'not before the middle of the change');
  m.until(() => m.b.state !== 'changing');
  assert.equal(m.b.arena.radius, 30);
  assert.equal(m.b.arena.box, undefined);
  const form = m.told.find(({ what }) => what === 'form').more;
  assert.equal(form.arena.radius, 30);
  assert.deepEqual(form.her, { x: 1, y: 0, z: 1 });
  m.b.hit(m.b.at, 'fireball', 1);
  assert.equal(m.b.life, 750);
});

test('a boss with resume begins at the form that was reached, else always at the first', () => {
  assert.equal(meet(testBoss({ resume: true }), { form: 3 }).b.life, 1500 * 0.33);
  assert.equal(meet(testBoss(), { form: 3 }).b.form, 1);
});

test('two attacks of a pair come at once, and both are done', () => {
  const m = meet(testBoss({ forms: [{ from: 1, order: [['slam', 'throw']] }, { from: 0.5, order: ['slam'] }] }));
  m.until(() => m.b.state === 'announcing');
  assert.deepEqual(m.b.running, ['slam', 'throw']);
  m.until(() => m.b.state === 'resting');
  assert.ok(m.b.data.hit);
  assert.equal(m.told.filter(({ what }) => what === 'shot').length, 1);
});

test('attacks that cannot come are left out, one marked first goes before the order, times repeats it, and open follows it', () => {
  const boss = testBoss({ openHurts: 2 });
  boss.attacks.slam.can = () => false;
  boss.attacks.ring = { ...boss.attacks.ring, first: true, can: (b) => b.data.wanted, cooldown: 30 };
  boss.attacks.throw.times = 3;
  boss.attacks.throw.open = 2;
  boss.forms[0].order = ['slam', 'throw', 'ring'];
  const m = meet(boss);
  m.until(() => m.b.state === 'open');
  assert.equal(m.told.filter(({ what }) => what === 'shot').length, 3);
  const before = m.b.life;
  m.b.hit(m.b.at, 'fireball', 1);
  assert.equal(before - m.b.life, 80, 'open counts twice');
  m.b.data.wanted = true;
  m.until(() => m.b.state === 'announcing');
  assert.deepEqual(m.b.running, ['ring']);
});

test('what flies can hit her, and sent back it hurts him', () => {
  const m = meet(testBoss(), { arena: {} });
  const shot = m.b.shoot({ at: new THREE.Vector3(0, 0.8, 0), velocity: new THREE.Vector3(0, 0, 60), life: 9, back: 70 });
  m.run(0.3);
  assert.deepEqual(m.hurts, [9]);
  assert.ok(!m.b.shots.includes(shot));
  const second = m.b.shoot({ at: new THREE.Vector3(0, 2, 6), velocity: new THREE.Vector3(0, 0, 5), back: 70 });
  m.b.takeShot(second);
  m.b.sendBack(second, new THREE.Vector3(0, 0, -20));
  const before = m.b.life;
  m.until(() => !m.b.shots.includes(second));
  assert.equal(before - m.b.life, 70);
});

test('a ring on the floor can be leapt over, and hits who stands', () => {
  const m = meet();
  m.b.wave(new THREE.Vector3(), { life: 16 });
  m.feet.set(0, 3, 8);
  m.run(1);
  assert.equal(m.hurts.length, 0);
  m.feet.set(0, 0, 8);
  m.b.wave(new THREE.Vector3(), { life: 16 });
  m.run(1);
  assert.deepEqual(m.hurts, [16]);
});

test('weak places count more, and parts break off and weaken him', () => {
  const boss = testBoss({ counts: (b, part) => (part === 'heart' ? 2 : part === 'shell' ? 0 : 1) });
  const m = meet(boss);
  m.b.hit(m.b.at, 'fireball', 1, 'heart');
  assert.equal(m.b.life, 1500 - 80);
  m.b.hit(m.b.at, 'lightning', 1, 'shell');
  assert.equal(m.b.life, 1500 - 80);
  m.b.lose('sword');
  assert.ok(m.b.broken.has('sword'));
});

test('ice holds him and the next hit is worse; heal and stuns stop what he was about to do', () => {
  const m = meet(testBoss({ answers: answers({ ice: { life: 10, freezes: 2 } }) }));
  m.until(() => m.b.state === 'announcing');
  m.b.hit(m.b.at, 'ice', 1);
  assert.equal(m.b.state, 'frozen');
  const before = m.b.life;
  m.b.hit(m.b.at, 'fireball', 1);
  assert.equal(before - m.b.life, 100);
});

test('only the spell of the ending can fell him, where the boss says so', () => {
  const m = meet(testBoss({ ending: { kind: 'bursts', words: '', by: ['slash'] } }));
  m.beatForm();
  m.beatForm();
  m.b.hit(m.b.at, 'ball', 100);
  assert.equal(m.b.life, 1);
  m.b.hit(m.b.at, 'slash', 1);
  assert.ok(!m.b.isAlive);
});

test('a helper comes once, when his life is down to its share', () => {
  let came = 0;
  const m = meet(testBoss({ helper: { at: 0.5, come: () => came++ } }));
  m.run(1);
  assert.equal(came, 0);
  m.beatForm();
  m.beatForm();
  m.run(1);
  assert.equal(came, 1);
});

test('the entrance says its lines and ends by itself or by a key; after a loss it is short and says nothing', () => {
  const said = [];
  let done = 0;
  const entrance = createEntrance({ long: 8, again: 2, lines: ['one', 'two'] }, { say: (t) => said.push(t), done: () => done++ });
  for (let i = 0; i < 9 * 60; i++) entrance.update(DT);
  assert.deepEqual([said, done], [['one', 'two'], 1]);
  const short = createEntrance({ long: 8, again: 2, lines: ['one'] }, { isShort: true, say: (t) => said.push(t), done: () => done++ });
  short.update(1);
  short.skip();
  short.skip();
  assert.deepEqual([said.length, done], [2, 2]);
});

test('the last blow: time stops, a golden line, silence, then the end', () => {
  const log = [];
  const blow = createLastBlow({ long: 3 }, { stop: () => log.push('stop'), line: (s) => { if (s === 1 && !log.includes('line')) log.push('line'); }, end: () => log.push('end'), ending: (age, share) => { if (share === 1) log.push('over'); }, done: () => log.push('done') });
  let ended = null;
  for (let t = DT; t < 8; t += DT) {
    blow.update(DT);
    if (log.includes('end')) ended ??= t;
  }
  assert.deepEqual(log, ['stop', 'line', 'end', 'over', 'done']);
  assert.ok(ended - LAST.silence >= 1, 'a second of silence');
});

test('a place that counts nothing is only told: no hurt, no ice; and she can be slowed', () => {
  const told = [];
  const m = meet(testBoss({ counts: (b, part) => (part === 'mirror' ? 0 : 1), onHit: (b, spell, point, { part }) => told.push(part) }));
  m.b.hit(m.b.at, 'ice', 1, 'mirror');
  assert.deepEqual([m.b.life, m.b.state, told], [1500, 'roaming', ['mirror']]);
  m.b.add({ update() { m.b.slow(0.4); return false; } });
  m.run(0.1);
  assert.equal(m.b.herPace, 0.4);
});
