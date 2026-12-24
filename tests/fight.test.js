import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFight, LAST_MOMENT } from '../src/fight.js';

const DT = 1 / 60;
const at = (x, z = 0) => new THREE.Vector3(x, 0, z);
const BLOW = { at: at(0), reach: 2, life: 30 };

function setup() {
  const heard = [];
  const fight = createFight({ onHurt: () => heard.push('hurt'), onFall: () => heard.push('fall'), onStand: (place) => heard.push(place) });
  const play = (seconds, each = () => {}) => { for (let t = 0; t < seconds - 1e-6; t += DT) { fight.update(DT); each(); } };
  fight.begin(at(3, 4));
  return { fight, play, heard };
}

test('a hit takes life, and only from somebody who is in reach', () => {
  const { fight, heard } = setup();
  assert.equal(fight.strike(BLOW, at(5)), 'missed');
  assert.equal(fight.life, 100);
  assert.equal(fight.strike(BLOW, at(1)), 'hurt');
  assert.equal(fight.life, 70);
  assert.deepEqual(heard, ['hurt']);
});

test('after a hit nothing hurts her again for a moment', () => {
  const { fight, play } = setup();
  fight.strike(BLOW, at(1));
  assert.equal(fight.strike(BLOW, at(1)), 'spared');
  play(1);
  assert.equal(fight.strike(BLOW, at(1)), 'hurt');
});

test('outside of a fight nothing takes life', () => {
  const { fight } = setup();
  fight.end();
  fight.strike(BLOW, at(0));
  assert.equal(fight.life, 100);
});

test('life comes back by itself, 10 a second, when nothing has hit her for 6 seconds', () => {
  const { fight, play } = setup();
  fight.strike({ ...BLOW, life: 60 }, at(0));
  play(5.9);
  assert.equal(fight.life, 40);
  play(2.1);
  assert.ok(Math.abs(fight.life - 60) < 0.5, `${fight.life}`);
  play(10);
  assert.equal(fight.life, 100);
});

test('heal gives 40 at once, and never more than there is room for', () => {
  const { fight } = setup();
  fight.strike({ ...BLOW, life: 70 }, at(0));
  assert.ok(fight.heal());
  assert.equal(fight.life, 70);
  fight.heal();
  assert.equal(fight.life, 100);
  assert.ok(!fight.heal(), 'a full bar needs none');
});

test('the bar is seen in a fight, and afterwards until it is full', () => {
  const { fight, play } = setup();
  assert.ok(fight.isShown);
  fight.strike(BLOW, at(0));
  fight.end();
  assert.ok(fight.isShown);
  play(9.5);
  assert.ok(!fight.isShown);
});

test('nothing hits her while she leaps, and just after it she can be hit again', () => {
  const { fight, play } = setup();
  fight.leap(at(0));
  play(0.3);
  assert.equal(fight.strike(BLOW, at(1)), 'dodged');
  play(0.1);
  assert.equal(fight.strike(BLOW, at(1)), 'hurt');
});

test('a leap at the last moment slows the world for 0.4 s and gives her the next spell at once', () => {
  const { fight, play } = setup();
  assert.equal(fight.pace, 1);
  fight.leap(at(0));
  play(LAST_MOMENT - 0.05);
  assert.equal(fight.strike(BLOW, at(4.5)), 'just in time', 'she would have been hit where she stood');
  assert.equal(fight.life, 100);
  assert.ok(fight.pace < 0.4);
  play(0.3);
  assert.ok(fight.pace < 0.5);
  play(0.25);
  assert.equal(fight.pace, 1);
});

test('one leap slows the world only once', () => {
  const { fight, play } = setup();
  fight.leap(at(0));
  play(0.1);
  assert.equal(fight.strike(BLOW, at(1)), 'just in time');
  assert.equal(fight.strike(BLOW, at(1)), 'dodged');
});

test('when it is empty she falls, and stands again within 3 seconds, full of life, where the fight began', () => {
  const { fight, play, heard } = setup();
  fight.strike({ ...BLOW, life: 500 }, at(0));
  assert.equal(fight.life, 0);
  assert.ok(fight.hasFallen && !fight.isOn);
  assert.deepEqual(heard, ['hurt', 'fall']);
  assert.equal(fight.strike(BLOW, at(0)), 'spared', 'nobody hits her on the ground');
  let time = 0;
  play(3, () => { if (fight.hasFallen) time += DT; });
  assert.ok(time < 2, `she lies for ${time} s, and needs another second to get up`);
  assert.deepEqual(heard.at(-1).toArray(), [3, 0, 4]);
  assert.equal(fight.life, 100);
});

test('at most two attack at the same moment', () => {
  const { fight } = setup();
  const [a, b, c] = ['a', 'b', 'c'];
  assert.ok(fight.takeTurn(a) && fight.takeTurn(b));
  assert.ok(fight.takeTurn(a), 'who has a turn keeps it');
  assert.ok(!fight.takeTurn(c));
  fight.endTurn(a);
  assert.ok(fight.takeTurn(c));
  fight.end();
  fight.begin(at(0));
  assert.ok(fight.takeTurn(a) && fight.takeTurn(b), 'a new fight begins with nobody attacking');
});

test('with the webcam every announcement lasts 40 % longer', () => {
  const { fight } = setup();
  assert.equal(fight.announceTime(0.8), 0.8);
  fight.hasCamera = true;
  assert.ok(Math.abs(fight.announceTime(0.8) - 1.12) < 1e-9);
});
