// Her entrance behind the clouds and her end, as they are seen: rani-fight.js without drawing
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { BOSS, raniArena } from '../src/demon-rani-boss.js';
import { createIsle } from '../src/isle.js';
import { isleStructures } from '../src/isle-view.js';
import { createRaniFight } from '../src/rani-fight.js';
import { readRani } from '../src/rani-shape.js';

const bytes = fs.readFileSync(new URL('../public/models/rani.bin', import.meta.url));
const file = readRani(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));

function scene() {
  const arena = raniArena(createIsle(new THREE.Vector3(0, 400, 0)));
  arena.structures = isleStructures(arena.isle);
  const fight = createRaniFight(new THREE.Scene(), file, arena);
  const b = { arena, form: 1, state: 'waiting', running: [], data: {}, hazards: [], shots: [], announce: 0, share: 0, age: 0 };
  const her = { feet: new THREE.Vector3(0, 400, 10) };
  const run = (seconds, each) => {
    for (let t = 0; t < seconds; t += 0.05) {
      each?.();
      fight.update(0.05, b, her);
    }
  };
  return { arena, fight, b, her, run };
}

test('the clouds hide her until they tear; then her face takes light and she opens her eyes', () => {
  const { fight, b, run } = scene();
  run(1, () => fight.reveal(1, false));
  assert.ok(fight.veil.every((half) => half.visible));
  assert.ok(fight.shape.light.wake.value < 0.4, 'her face is dark behind them');
  run(1, () => fight.reveal(4, false));
  const gap = () => fight.veil[1].position.x - fight.veil[0].position.x;
  const half = gap();
  assert.ok(half > 0, 'they part');
  run(1, () => fight.reveal(8.5, false));
  assert.ok(fight.veil.every((v) => !v.visible));
  assert.ok(fight.shape.light.wake.value > 0.99);
  b.state = 'roaming';
  run(0.1);
  assert.ok(fight.veil.every((v) => !v.visible));
  fight.dispose();
});

test('after a loss the clouds are gone in two seconds', () => {
  const { fight, run } = scene();
  run(1, () => fight.reveal(BOSS.entrance.again, true));
  assert.ok(fight.veil.every((v) => !v.visible));
  fight.dispose();
});

test('the last blow: the diamond bursts, then she falls apart into light and is gone', () => {
  const { fight, b, run } = scene();
  run(0.5);
  b.state = 'dead';
  run(0.2, () => fight.fallApart(0.5));
  assert.ok(!fight.shape.gem.visible && !fight.shape.halo.visible);
  assert.equal(fight.shape.light.gone.value, 0, 'first the silence');
  assert.ok(fight.shape.light.purple.value > 0.9);
  run(0.2, () => fight.fallApart(3.5));
  const half = fight.shape.light.gone.value;
  assert.ok(half > 0.1 && half < 0.9, `${half}`);
  run(0.2, () => fight.fallApart(BOSS.ending.long));
  assert.ok(!fight.shape.isVisible);
  assert.equal(fight.shape.light.purple.value, 0);
  fight.dispose();
});

test('her hand comes to lie where it struck, and spells can aim at all four parts of her', () => {
  const { fight, b, run, arena } = scene();
  b.state = 'open';
  b.data.hand = { at: new THREE.Vector3(10, 400, -20), side: 'l', left: 4 };
  run(3);
  const at = fight.shape.jointAt('middle_01_l', new THREE.Vector3()); // where spells aim: the knuckles, before the place that was struck
  assert.ok(Math.hypot(at.x - 10, at.z + 20) < 8 && Math.abs(at.y - arena.middle.y) < 8, `${at.toArray().map(Math.round)}`);
  assert.deepEqual(fight.bodies.map((body) => body.name), ['armour', 'face', 'hand', 'gem']);
  for (const body of fight.bodies) assert.ok(body.middle(new THREE.Vector3()).z < arena.middle.z, body.name);
  fight.dispose();
});

test('the whole fight stays inside its numbers: 150 draw calls, 300000 triangles', () => {
  const stage = new THREE.Scene();
  const arena = raniArena(createIsle(new THREE.Vector3(0, 400, 0)));
  const fight = createRaniFight(stage, file, arena);
  let calls = 0;
  let triangles = 0;
  stage.traverse((object) => {
    if (!object.isMesh) return;
    calls += 1;
    const { geometry } = object;
    const corners = (geometry.index ?? Object.values(geometry.attributes)[0])?.count ?? 0; // some start empty
    triangles += (corners / 3) * (object.isInstancedMesh ? object.count : geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1);
  });
  triangles += isleStructures(arena.isle).reduce((sum, s) => sum + s.pieces.length * 40, 0);
  assert.ok(calls < 150 && triangles < 300000, `${calls} calls, ${triangles} triangles`);
  console.log(`${calls} meshes, ${Math.round(triangles)} triangles`);
  fight.dispose();
});

test('the island stays when her shape is put away after a fall, and goes when she is home', () => {
  const { fight, arena } = scene();
  const { view } = fight;
  fight.dispose();
  assert.ok(view.group.parent, 'still there');
  assert.equal(arena.view, view);
  arena.dropView();
  assert.ok(!view.group.parent && arena.view === null);
});

test('in the third form both her red diamonds are targets that nothing stands before, and both are marked', () => {
  const { fight, b, run, arena } = scene();
  Object.assign(b, { form: 3, state: 'roaming' });
  run(8);
  const [armour, , , gem] = fight.bodies;
  const chest = fight.shape.jointAt('heart', new THREE.Vector3());
  assert.ok(gem.pieces[1].position.distanceTo(chest) < 1, 'the one on her breast');
  assert.ok(armour.pieces[0].position.distanceTo(chest) > 10, 'her armour does not swallow the spell');
  assert.ok(fight.marks.every((mark) => mark.visible));
  const eye = arena.middle.clone().add(new THREE.Vector3(0, 1.6, 10));
  for (const target of gem.pieces) {
    const way = target.position.clone().sub(eye).normalize();
    const reached = (piece) => {
      const to = piece.position.clone().sub(eye);
      const along = to.dot(way);
      const beside = to.lengthSq() - along ** 2;
      return beside < piece.radius ** 2 ? along - Math.sqrt(piece.radius ** 2 - beside) : Infinity;
    };
    for (const body of fight.bodies.slice(0, 3)) for (const piece of body.pieces) assert.ok(reached(piece) > reached(target), body.name);
  }
  Object.assign(b, { form: 1 });
  run(1);
  assert.ok(fight.marks.every((mark) => !mark.visible));
  fight.dispose();
});

test('a spell that bursts on any target of hers counts: on the diamond of her breast, and on either hand', async () => {
  const { hitFoes } = await import('../src/foes.js');
  for (const form of [1, 3]) {
    const { fight, b, run } = scene();
    Object.assign(b, { form, state: 'roaming' });
    run(8);
    for (const body of fight.bodies) {
      for (const [i, piece] of body.pieces.entries()) {
        const told = [];
        const foe = { isAlive: true, get reach() { return body.reach; }, hit: () => told.push(body.name) };
        hitFoes([{ foe, pieces: body.pieces, center: body.middle(new THREE.Vector3()) }], piece.position.clone(), 0.5, 'ball');
        assert.equal(told.length, 1, `form ${form}: ${body.name}, target ${i}`);
      }
    }
    fight.dispose();
  }
});
