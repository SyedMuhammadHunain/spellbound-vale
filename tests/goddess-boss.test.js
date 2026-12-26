// Her whole figure and magic through a fight, without drawing: nothing may break on the way.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { createFight } from '../src/fight.js';
import { KINDS } from '../src/creatures.js';
import { updateStructures } from '../src/debris.js';
import { ANSWERS, ATTACKS, ending, entrance } from '../src/goddess.js';
import { BOSS } from '../src/goddess-boss.js';
import { readGoddess } from '../src/goddess-shape.js';
import { createMending, FLOOR, MIDDLE, templeSites } from '../src/sky-temple.js';
import { createStandIn } from './goddess-stand-in.js';

KINDS['stone-guardian'] ??= {};
const bytes = fs.readFileSync(new URL('../public/models/goddess.bin', import.meta.url));
const file = readGoddess(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

test('entrance, every attack, the night, the last blow: all is drawn, and the temple is whole again after', () => {
  const scene = new THREE.Scene();
  const structures = templeSites().map((site) => site.create());
  const mending = createMending(structures);
  const boss = BOSS.shape(scene, file, { structures, camera: { position: new THREE.Vector3(MIDDLE.x, FLOOR + 2, MIDDLE.z + 8) } });
  const before = scene.children.length;
  const fight = createFight();
  const b = createStandIn({ fight, random: () => 0.4 });
  const her = { feet: new THREE.Vector3(MIDDLE.x, FLOOR, MIDDLE.z + 8), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const run = (seconds, extra) => {
    for (let t = 0; t < seconds; t += 1 / 20) {
      fight.update(1 / 20);
      if (!fight.isOn) fight.begin(her.feet);
      b.update(1 / 20, her);
      updateStructures(structures, 1 / 20);
      mending.update(1 / 20);
      extra?.(t);
      boss.update(1 / 20, b);
    }
  };
  run(entrance.long, (age) => entrance.at(age, { shape: boss }));
  fight.begin(her.feet);
  b.begin();
  const seen = new Set();
  const watch = () => { if (b.state === 'attacking') seen.add(b.attack); };
  for (let i = 0; i < 90; i++) { run(0.5); watch(); }
  assert.equal(boss.night, 0);
  for (let i = 0; b.form === 1 && i < 200; i++) b.hit(b.at, Object.keys(ANSWERS)[i % 10], 1);
  run(7);
  assert.equal(boss.night, 1);
  for (let i = 0; i < 160; i++) { run(0.5); watch(); }
  assert.deepEqual([...seen].sort(), Object.keys(ATTACKS).sort());
  for (let i = 0; b.life > 0 && i < 900; i++) {
    b.hit(b.at, Object.keys(ANSWERS)[i % 10], 1);
    if (b.life > 0) b.state = 'roaming';
  }
  run(ending.long, (age) => { b.ending = { kind: 'own', age }; });
  assert.equal(boss.night, 0, 'the sun is back');
  assert.ok(boss.pieces.every((p) => !p.worn || p.name.startsWith('staff') || p.name === 'body'), 'armour and wings have fallen away');
  mending.mend();
  run(3);
  assert.ok(structures.flatMap((s) => s.pieces).every((p) => p.state === 'solid'));
  boss.dispose();
  assert.ok(scene.children.length < before);
});
