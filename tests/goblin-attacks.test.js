import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { crowdAt, her } from './goblin-helper.js';
import { LADLE, ROLL } from '../src/goblin-attacks.js';

// Everybody stands a few metres off her; every blow is written down with what led to it.
function battle({ kinds = ['grubber', 'grubber', 'grubber', 'barrel', 'drummer'], hasCamera = false } = {}) {
  const blows = [];
  const fight = createFight();
  fight.hasCamera = hasCamera;
  const strike = fight.strike.bind(fight);
  let time = 0;
  const since = new Map(); // goblin → when it began to announce
  fight.strike = (blow, feet) => {
    blows.push({ life: blow.life, who: blow.from, warned: time - since.get(blow.from), state: blow.from.state });
    return strike(blow, feet);
  };
  const homes = kinds.map((kind, i) => ({ kind, x: Math.cos(i * 1.3) * 5, z: -6 + Math.sin(i * 1.3) }));
  const at = crowdAt({ homes, fight, count: kinds.length });
  fight.begin(new THREE.Vector3());
  let attackers = 0;
  const run = (seconds, where = her()) => at.run(seconds, where, (crowd) => {
    time += 1 / 60;
    for (const g of crowd.goblins) {
      if (g.state !== 'announcing') continue;
      if (g.age <= 1 / 60 + 1e-9) since.set(g, time);
    }
    attackers = Math.max(attackers, crowd.goblins.filter((g) => ['announcing', 'attacking'].includes(g.state)).length);
  });
  return { ...at, fight, blows, run, most: () => attackers };
}

test('a ladle and a barrel strike, never without their warning, and never more than 2 at once', () => {
  const { blows, run, most } = battle();
  run(25);
  assert.ok(blows.length >= 4, `${blows.length}`);
  assert.equal(most(), 2);
  for (const blow of blows) {
    const needs = blow.who.kind === 'barrel' ? ROLL.announces : LADLE.announces;
    assert.equal(blow.state, 'attacking');
    assert.ok(blow.warned >= needs - 0.05, `${blow.who.kind} warned only ${blow.warned}`);
    assert.equal(blow.life, blow.who.kind === 'barrel' ? 12 : 6);
  }
  assert.ok(blows.some((b) => b.who.kind === 'barrel') && blows.some((b) => b.who.kind === 'grubber'));
});

test('with the camera the warning is 40 % longer', () => {
  const { blows, run } = battle({ kinds: ['grubber', 'drummer'], hasCamera: true });
  run(20);
  assert.ok(blows.length > 0);
  assert.ok(blows.every((b) => b.warned >= LADLE.announces * 1.4 - 0.05));
});

test('without a drum they do not dare to strike; they only pull faces', () => {
  const { blows, crowd, run } = battle({ kinds: ['grubber', 'grubber', 'grubber', 'barrel'] });
  run(15);
  assert.equal(blows.length, 0);
  assert.ok(crowd.goblins.some((g) => g.clip === 'tease'));
});

test('a drum that is taken away gives no more courage', () => {
  const { blows, crowd, run } = battle();
  const drummer = crowd.goblins.find((g) => g.kind === 'drummer');
  crowd.go(drummer, 'lifted');
  drummer.clip = 'fly';
  run(1);
  const before = blows.length;
  run(10);
  assert.ok(blows.length <= before + 1, `${blows.length - before}`);
});

test('one who is knocked over while he warns does not strike, and gives the turn back', () => {
  const { blows, crowd, fight, run } = battle({ kinds: ['grubber', 'drummer'] });
  const [one] = crowd.goblins;
  for (let t = 0; t < 10 && one.state !== 'announcing'; t += 0.1) run(0.1);
  assert.equal(one.state, 'announcing');
  crowd.launch(one, new THREE.Vector3(3, 5, 0));
  run(0.5);
  assert.equal(blows.length, 0);
  assert.ok(fight.takeTurn('a') && fight.takeTurn('b'));
});

test('dangers are shown for those that are about to strike', () => {
  const { crowd, run } = battle();
  let shown = 0;
  for (let t = 0; t < 10; t += 0.2) {
    run(0.2);
    shown = Math.max(shown, crowd.dangers.length);
  }
  assert.ok(shown >= 1 && shown <= 2);
});
