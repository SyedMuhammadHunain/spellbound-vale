// The near waterfall: it leaps from the ledge, falls free, and leaves room to stand behind it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, explode, ignite, join, loosen } from '../src/debris.js';
import { forestSites } from '../src/forest.js';
import { createDay } from '../src/day.js';
import { courses, groundHeight, pondAt, PONDS } from '../src/ground.js';
import { BIG, FALL } from '../src/mountains.js';
import { createPhysics } from '../src/physics.js';
import { createSpray } from '../src/spray.js';
import { looks } from '../src/trees.js';
import { fallAt, fallingWaterAt, FALL_TIME } from '../src/falling-water.js';
import { createWaterfall, sheetGeometry } from '../src/waterfall.js';

const pool = PONDS.at(-1);
const awayOf = ({ x, z }) => (x - BIG.x) * (FALL.x(1) - BIG.x) + (z - BIG.z) * (FALL.z(1) - BIG.z);

test('the water leaves where the stream ends and lands in the pool, about 45 m below', () => {
  const [top, bottom] = [fallAt(0, 0), fallAt(FALL_TIME, 0)];
  const end = courses[0].at(-1);
  assert.ok(Math.hypot(top.x - end.x, top.z - end.z) < 0.5 && Math.abs(top.y - end.level) < 0.1);
  assert.equal(pondAt(bottom.x, bottom.z), pool);
  assert.ok(Math.abs(bottom.y - pool.height) < 0.05);
  assert.ok(top.y - bottom.y > 42 && top.y - bottom.y < 48);
});

test('it falls faster and faster', () => {
  const drops = [0, 1, 2].map((i) => fallAt((i * FALL_TIME) / 3, 0).y - fallAt(((i + 1) * FALL_TIME) / 3, 0).y);
  assert.ok(drops[1] > drops[0] * 2 && drops[2] > drops[1] * 1.4, drops.join(', '));
});

test('it falls free: it touches no rock on its way', () => {
  for (let age = 0.5; age < FALL_TIME; age += 0.05) {
    for (const side of [-3.5, 0, 3.5]) {
      const { x, y, z } = fallAt(age, side);
      assert.ok(y > groundHeight(x, z) + 0.3, `${age} s, side ${side}`);
    }
  }
});

test('there is a dry place behind the water, and one below it in the pool', () => {
  const landing = awayOf(fallAt(FALL_TIME, 0));
  for (const side of [-3, 0, 3]) {
    const [x, z] = [FALL.x(landing - 5.5, side), FALL.z(landing - 5.5, side)];
    assert.ok(!pondAt(x, z), 'dry');
    assert.ok(groundHeight(x, z) > pool.height && groundHeight(x, z) < pool.height + 1.6, `${groundHeight(x, z)} m`);
  }
  const { x, z } = fallAt(FALL_TIME, 0);
  assert.ok(pool.height - groundHeight(x, z) < 2, 'she can stand below it');
});

test('a sheet of water is about 8 m wide and knows how long each part has been falling', () => {
  const geometry = sheetGeometry(0);
  const { position, fall } = geometry.attributes;
  let [least, most] = [Infinity, -Infinity];
  for (let i = 0; i < position.count; i++) {
    assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
    least = Math.min(least, fall.getX(i));
    most = Math.max(most, fall.getX(i));
    if (i > 0 && fall.getY(i) > fall.getY(i - 1)) assert.ok(position.getY(i) <= position.getY(i - 1) + 1e-6);
  }
  assert.ok(most - least > 7 && most - least < 10, `${most - least} m`);
  assert.ok(geometry.index.count / 3 < 1500);
});

test('the rocks that carry the waterfall reach out over the edge, and nothing breaks them', () => {
  const rocks = forestSites().filter((site) => site.isFixed);
  assert.ok(rocks.length >= 3);
  assert.ok(rocks.some(({ x, y, z, size }) => {
    const front = { x: x + (FALL.x(1) - BIG.x) * size * 0.45, z: z + (FALL.z(1) - BIG.z) * size * 0.45 };
    return groundHeight(front.x, front.z) < y - 4;
  }), 'they hang over the pool');
  for (const site of rocks) {
    const rock = site.create();
    assert.equal(rock.pieces.length, looks[site.look].parts.length);
    for (let i = 0; i < 5; i++) explode([rock], rock.pieces[i].position.clone(), 9, 20, true);
    loosen(rock.pieces[0], new THREE.Vector3());
    join(rock.pieces, { velocity: new THREE.Vector3() });
    assert.ok(rock.pieces.every((p) => p.state === 'solid' && !p.charred));
  }
});

test('the water runs free between the rocks', () => {
  for (const site of forestSites().filter((s) => s.isFixed)) {
    for (const { position, scale } of site.create().pieces) {
      for (let age = 0.15; age < 1.2; age += 0.05) {
        for (const side of [-3, 0, 3]) assert.ok(fallAt(age, side).distanceTo(position) > Math.min(scale.x, scale.y, scale.z) * 0.4, `${age} s, side ${side}`);
      }
    }
  }
});

function spraySetup() {
  const day = createDay();
  const landing = fallAt(FALL_TIME, 0);
  const spray = createSpray(new THREE.Scene(), {}, day.look, landing, 4);
  return { day, spray, landing, storm: new THREE.Vector4() };
}

test('foam, drops, mist and a rainbow are there when she is near, and cost nothing when she is far', () => {
  const { spray, landing, storm } = spraySetup();
  spray.update(landing, storm);
  assert.ok(Object.values(spray.parts).every((mesh) => mesh.visible));
  spray.update({ x: landing.x + 300, z: landing.z }, storm);
  assert.ok(Object.values(spray.parts).every((mesh) => !mesh.visible));
});

test('the foam stays inside the pool', () => {
  const { position } = spraySetup().spray.parts.foam.geometry.attributes;
  for (let i = 0; i < position.count; i++) assert.equal(pondAt(position.getX(i), position.getZ(i)), pool);
});

test('clouds take the rainbow away, and the moon makes a pale one', () => {
  const { day, spray, landing, storm } = spraySetup();
  spray.update(landing, storm);
  const byDay = spray.uniforms.bow.value.clone();
  assert.ok(byDay.r > 0.2 && spray.uniforms.moon.value === 0);
  day.nextTime();
  day.nextTime();
  for (let t = 0; t < 8; t += 0.1) day.update(0.1);
  assert.equal(day.time, 'night');
  spray.update(landing, storm);
  assert.ok(spray.parts.rainbow.visible && spray.uniforms.moon.value > 0.9);
  assert.ok(spray.uniforms.bow.value.b > spray.uniforms.bow.value.r, 'blue like the moon');
  while (day.weather !== 'rain') day.nextWeather();
  for (let t = 0; t < 20; t += 0.1) day.update(0.1);
  spray.update(landing, storm);
  assert.ok(!spray.parts.rainbow.visible);
});

const middleOfFall = (age, side = 0) => fallAt(age, side);

test('there is water in the fall, and none in front of it or behind it', () => {
  const inside = middleOfFall(2, 1);
  assert.ok(fallingWaterAt(inside).y < -15, 'fast');
  for (const by of [-3, 3]) assert.equal(fallingWaterAt(new THREE.Vector3(inside.x + (FALL.x(1) - BIG.x) * by, inside.y, inside.z + (FALL.z(1) - BIG.z) * by)), null);
  assert.equal(fallingWaterAt(middleOfFall(2, 7)), null);
});

test('wood that falls in is carried down into the pool and on into the river, and its fire goes out', () => {
  const piece = createPiece({ shape: 'box', position: middleOfFall(1.2), scale: new THREE.Vector3(0.6, 0.4, 0.4), color: 'brown', burns: true });
  piece.state = 'loose';
  ignite(piece);
  const physics = createPhysics([{ kind: 'tower', center: piece.position, pieces: [piece] }]);
    for (let t = 0; t < 2; t += 1 / 60) {
    physics.update(1 / 60);
  }
  assert.ok(piece.burning < 0.01, 'still burns');
  for (let t = 0; t < 45; t += 1 / 30) physics.update(1 / 30);
  assert.notEqual(pondAt(piece.position.x, piece.position.z), pool, `still in the pool at ${piece.position.x}, ${piece.position.z}`);
  assert.ok(piece.position.y < pool.height + 0.3);
});

function fallSetup() {
  const waterfall = createWaterfall(new THREE.Scene(), {}, createDay().look);
  const now = { feet: fallAt(FALL_TIME, 20), storm: new THREE.Vector4(), structures: [] };
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) waterfall.update(1 / 30, now); };
  return { waterfall, now, run };
}

test('the water parts around her and around a stone, and closes again', () => {
  const { waterfall, now, run } = fallSetup();
  run(1);
  assert.equal(waterfall.gaps.filter((gap) => gap.w > 0.01).length, 0);
  now.feet = fallAt(FALL_TIME, 1).setY(pool.height - 0.5);
  run(1);
  const [gap] = waterfall.gaps.filter((g) => g.w > 0.5);
  assert.ok(Math.abs(gap.x - 1) < 0.3 && gap.y > pool.height + 0.8, 'at her head');
  const rock = createPiece({ shape: 'box', position: fallAt(2, -2), scale: new THREE.Vector3(1.4, 1.4, 1.4), color: 'grey' });
  now.structures = [{ kind: 'stone', center: rock.position, pieces: [rock], site: null }];
  run(1);
  assert.equal(waterfall.gaps.filter((g) => g.w > 0.5).length, 2);
  now.feet = fallAt(FALL_TIME, 20);
  now.structures = [];
  run(3);
  assert.equal(waterfall.gaps.filter((g) => g.w > 0.01).length, 0);
});

test('an explosion in it throws up a wall of drops and tears a hole, which closes by itself', () => {
  const { waterfall, run } = fallSetup();
  run(0.2);
  assert.equal(waterfall.hit(fallAt(1.5, 14), 4), false, 'too far away');
  assert.equal(waterfall.hit(fallAt(2, 0), 4), true);
  run(0.1);
  assert.ok(waterfall.hole.w > 0.5 && waterfall.spray.parts.wall.visible);
  run(4);
  assert.ok(waterfall.hole.w < 0.01 && !waterfall.spray.parts.wall.visible);
});

test('it knows who stands behind the falling water', () => {
  const waterfall = createWaterfall(new THREE.Scene(), {}, createDay().look);
  const at = (away, side = 0) => {
    const [x, z] = [FALL.x(FALL.lip + away, side), FALL.z(FALL.lip + away, side)];
    return { x, y: groundHeight(x, z), z };
  };
  for (const away of [6, 8, 10]) assert.ok(waterfall.isBehind(at(away)), `${away} m from the lip`);
  assert.ok(!waterfall.isBehind(at(24)), 'in front of it');
  assert.ok(!waterfall.isBehind(at(8, 15)), 'beside it');
  assert.ok(!waterfall.isBehind({ x: 0, y: 1, z: 0 }), 'in the garden');
});
