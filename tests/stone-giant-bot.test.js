// A player who stays on the ground, casts one spell after another at what she can reach, and runs out of harm's way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { PLATES } from '../src/stone-giant-pose.js';
import { createOrrud } from '../src/stone-giant.js';

const DT = 1 / 20;
const SPELLS = ['fireball', 'lightning', 'slash', 'ball', 'telekinesis', 'ice', 'flame', 'hole'];
const EVERY = 2; // seconds from one spell to the next

function fightIt({ dodges }) {
  let seed = 3;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let fell = false;
  const fight = createFight({ onFall: () => { fell = true; } });
  const b = createOrrud({ arena: { middle: new THREE.Vector3(), radius: 45 }, fight, floorAt: () => 0, random });
  const her = { feet: new THREE.Vector3(0, 0, -24), part: null };
  fight.begin(her.feet);
  b.begin();
  let time = 0;
  let cast = 0;
  let next = 8;
  while (b.isAlive && !fell && time < 600) {
    time += DT;
    fight.update(DT);
    b.update(DT, her);
    if (dodges) {
      // Far off and high up while something is coming, else before him
      const isComing = b.state === 'announcing' && b.share > 0.8;
      const local = isComing ? new THREE.Vector3(0, 0, 40) : new THREE.Vector3(0, 0, -24);
      if (isComing || b.state === 'attacking') her.feet.copy(b.fromLocal(new THREE.Vector3(0, 0, 40), local)).setY(30);
      else her.feet.copy(b.fromLocal(local, local)).setY(0);
      if (b.rings.length) her.feet.y = Math.max(her.feet.y, 3);
    } else her.feet.set(0, 0, -16);
    if (time < next) continue;
    next += EVERY;
    const spell = SPELLS[cast++ % SPELLS.length];
    // The lowest plate that still holds, else the elbow or what is left of him
    const name = ['kneeL', 'kneeR', 'forearmL', 'forearmR', 'chest', 'shoulderL', 'shoulderR', 'brow', 'back'].find((n) => b.plates[n].stage < 3);
    if (b.state === 'kneeling' && b.isOpen) b.hit('chest', b.splinter(), spell);
    else if (name) b.hit(PLATES[name].part, b.plateAt(name), spell);
    else b.hit('chest', b.splinter(), spell);
  }
  return { b, fell, time };
}

test('he can be beaten on the ground alone, in three to six minutes', () => {
  const { b, fell, time } = fightIt({ dodges: true });
  assert.equal(fell, false);
  assert.equal(b.isAlive, false, `${Math.round(b.life)} left`);
  assert.ok(time > 60 && time < 360, `${time}`);
});

test('who never gets out of the way falls', () => {
  const { b, fell } = fightIt({ dodges: false });
  assert.ok(fell || b.life > 0);
  assert.equal(fell, true);
});
