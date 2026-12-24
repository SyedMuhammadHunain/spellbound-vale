// The river: it only runs down, from the pool below the waterfall to the lake, in a bed of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, ignite } from '../src/debris.js';
import { createFallingLeaves } from '../src/falling-leaves.js';
import { forestSites } from '../src/forest.js';
import { steppingStones } from '../src/stones.js';
import { createPhysics } from '../src/physics.js';
import { courses, flowAt, groundHeight, isUnderwater, pondAt, PONDS, riverAt, VILLAGES, waterAt, waterHeight } from '../src/ground.js';
import { grassAt } from '../src/meadow.js';
import { FALL } from '../src/mountains.js';

const [stream, river] = courses;
const long = (row) => row.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - row[i].x, p.z - row[i].z), 0);

test('the river runs about 200 to 250 m, from the pool to the lake', () => {
  assert.ok(long(river) > 185 && long(river) < 260, `${long(river)} m`);
  assert.equal(pondAt(river[0].x, river[0].z), PONDS.at(-1));
  assert.equal(pondAt(river.at(-1).x, river.at(-1).z), PONDS[4]);
  assert.ok(Math.abs(river[0].level - waterHeight(PONDS.at(-1))) < 0.05);
  assert.ok(Math.abs(river.at(-1).level - waterHeight(PONDS[4])) < 0.05);
});

test('water never runs up', () => {
  for (const row of courses) for (let i = 1; i < row.length; i++) assert.ok(row[i].level <= row[i - 1].level, `${row[i].x}, ${row[i].z}`);
  assert.ok(stream.at(-1).level - FALL.level > 42, 'the waterfall is about 45 m high');
});

test('it is 5 to 8 m wide and knee-deep, and quick where it is steep', () => {
  for (const { x, z, half, level } of river) {
    assert.ok(half > 2.1 && half < 5, `${half * 2} m wide`);
    if (!pondAt(x, z)) assert.ok(level - groundHeight(x, z) > 0.4 && level - groundHeight(x, z) < 0.8, `${level - groundHeight(x, z)} m deep`);
  }
  const speeds = river.map((p) => p.speed);
  assert.ok(Math.max(...speeds) > 2.2 * Math.min(...speeds));
});

test('the banks are higher than the water', () => {
  for (const { x, z, dx, dz, half, level } of courses.flat()) {
    for (const side of [-1, 1]) {
      const [bx, bz] = [x - dz * (half + 0.9) * side, z + dx * (half + 0.9) * side];
      if (pondAt(bx, bz) || Math.hypot(bx - river[0].x, bz - river[0].z) < 12 || Math.hypot(bx - stream.at(-1).x, bz - stream.at(-1).z) < 5) continue;
      if (!riverAt(bx, bz)) continue; // before the spring
      const { height } = riverAt(bx, bz);
      assert.ok(groundHeight(bx, bz) > height - 0.02 && Math.abs(height - level) < 0.6, `at ${bx}, ${bz}`);
    }
  }
});

test('it keeps away from villages, and nothing grows in it', () => {
  for (const { x, z } of river) for (const v of Object.values(VILLAGES)) assert.ok(Math.hypot(v.x - x, v.z - z) > v.r + v.edge);
  for (const { x, z } of courses.flat()) assert.ok(grassAt(x, z) < 0.05);
  const beside = forestSites().filter(({ x, z, isStep, isFixed, isInWater }) => riverAt(x, z) && !isStep && !isFixed && !isInWater);
  for (const { x, z, look } of beside) assert.ok(riverAt(x, z).off > riverAt(x, z).half + 0.99, `${look} at ${x}, ${z}`);
  assert.ok(beside.filter((s) => s.look === 'willow').length > 8, 'willows stand beside it');
});

test('riverAt tells where the water runs, and nothing far away or above the spring', () => {
  const { x, z, dx, dz, speed } = river[40];
  const { flow, off } = riverAt(x, z);
  assert.ok(off < 0.01 && Math.hypot(flow.x - dx * speed, flow.z - dz * speed) < 0.2);
  assert.equal(riverAt(0, 0), undefined);
  assert.equal(riverAt(FALL.x(FALL.lip + 6), FALL.z(FALL.lip + 6))?.height > 20, false);
});

const DT = 1 / 60;
const drop = (shape, { x, z, level }, size, burns = true) => {
  const piece = createPiece({ shape, position: new THREE.Vector3(x, level + 0.6, z), scale: new THREE.Vector3(...size), color: 'red', burns, matter: 'wood' });
  piece.state = 'loose';
  return { kind: shape === 'fruit' ? 'fruit' : 'tower', center: piece.position, pieces: [piece] };
};

test('an apple that falls into the river floats all the way to the lake', () => {
  const apple = drop('fruit', river[6], [0.31, 0.26, 0.31]);
  const physics = createPhysics([apple]);
  const [{ position }] = apple.pieces;
  let time = 0;
  while (pondAt(position.x, position.z) !== PONDS[4] && time < 400) {
    physics.update(DT * 2);
    time += DT * 2;
    if (time > 3) assert.ok(waterAt(position.x, position.z), `on land at ${position.x}, ${position.z} after ${time} s`);
  }
  assert.ok(time > 40 && time < 300, `${time} s`);
});

test('wood floats down too, stone sinks and stays', () => {
  const things = [drop('box', river[30], [0.6, 0.3, 0.3]), drop('box', river[34], [0.5, 0.5, 0.5], false)];
  things[1].pieces[0].matter = 2.5;
  const physics = createPhysics(things);
  const from = things.map(({ pieces }) => pieces[0].position.clone());
  for (let t = 0; t < 12; t += DT * 2) physics.update(DT * 2);
  const [wood, stone] = things.map(({ pieces }, i) => pieces[0].position.distanceTo(from[i]));
  assert.ok(wood > 6, `wood ${wood} m`);
  assert.ok(stone < wood / 2, `stone ${stone} m`);
});

test('the river puts out fire', () => {
  const log = drop('box', river[30], [0.6, 0.3, 0.3]);
  ignite(log.pieces[0]);
  const physics = createPhysics([log]);
  for (let t = 0; t < 2; t += DT) physics.update(DT);
  assert.ok(log.pieces[0].burning < 0.01);
});

test('a fallen leaf drifts with the stream', () => {
  const falling = createFallingLeaves([]);
  const { x, z, level } = river[40];
  falling.add(new THREE.Vector3(x, level + 0.05, z), new THREE.Color('green'));
  const leaf = falling.leaves.at(-1);
  const from = leaf.position.clone();
  for (let t = 0; t < 6; t += DT) falling.update(DT, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector4());
  assert.ok(leaf.position.distanceTo(from) > 3, `${leaf.position.distanceTo(from)} m`);
});

test('the pool pushes towards its outlet, lakes stand still, and the river counts as water', () => {
  const pool = PONDS.at(-1);
  const flow = flowAt(pool.x + 2, pool.z + 4);
  assert.ok(flow.x * (river[2].x - pool.x) + flow.z * (river[2].z - pool.z) > 0);
  assert.equal(flowAt(PONDS[3].x, PONDS[3].z), null);
  const { x, z, level } = river[40];
  assert.ok(isUnderwater(x, level - 0.2, z) && !isUnderwater(x, level + 0.2, z));
});

test('stepping stones look out of the water, close enough to walk over', () => {
  const steps = steppingStones();
  assert.ok(steps.length >= 11, `${steps.length}`);
  for (const { x, z, y, size, stretch } of steps) {
    const water = waterAt(x, z) ?? riverAt(x, z);
    const top = y + 0.72 * size * stretch.y - water.height;
    assert.ok(top > 0.1 && top < 0.3, `${top} m above the water`);
  }
});

const canal = courses[2];

test('the canal runs about 170 m from one lake to the other, only down, with two low steps', () => {
  assert.ok(long(canal) > 150 && long(canal) < 195, `${long(canal)} m`);
  assert.equal(pondAt(canal[0].x, canal[0].z), PONDS[4]);
  assert.equal(pondAt(canal.at(-1).x, canal.at(-1).z), PONDS[3]);
  assert.ok(Math.abs(canal[0].level - waterHeight(PONDS[4])) < 0.05 && Math.abs(canal.at(-1).level - waterHeight(PONDS[3])) < 0.05);
  const steep = canal.filter((p) => p.slope > 0.1);
  const steps = steep.filter((p, i) => i === 0 || Math.hypot(p.x - steep[i - 1].x, p.z - steep[i - 1].z) > 10);
  assert.equal(steps.length, 2);
  for (const { half } of canal) assert.ok(half >= 2.9 && half <= 3.7);
  const deep = canal.filter(({ x, z }) => !pondAt(x, z)).map(({ x, z, level }) => level - groundHeight(x, z));
  assert.ok(Math.min(...deep) > 0.8 && Math.max(...deep) < 1, `${Math.min(...deep)} to ${Math.max(...deep)} m deep`);
});

test('it keeps clear of the villages, and nothing stands in it', () => {
  for (const { x, z } of canal) for (const v of Object.values(VILLAGES)) assert.ok(Math.hypot(v.x - x, v.z - z) > v.r + v.edge, `at ${x}, ${z}`);
  for (const { x, z, look } of forestSites()) {
    const water = riverAt(x, z);
    if (water?.isBuilt) assert.ok(water.off > water.half + 1.5, `${look} at ${x}, ${z}`);
  }
});

test('an apple floats through the whole canal into the northern lake', () => {
  const apple = drop('fruit', canal[2], [0.31, 0.26, 0.31]);
  const physics = createPhysics([apple]);
  const [{ position }] = apple.pieces;
  let time = 0;
  while (pondAt(position.x, position.z) !== PONDS[3] && time < 400) {
    physics.update(DT * 2);
    time += DT * 2;
    if (time > 3) assert.ok(waterAt(position.x, position.z), `on land at ${position.x}, ${position.z} after ${time} s`);
  }
  assert.ok(time > 60 && time < 300, `${time} s`);
});
