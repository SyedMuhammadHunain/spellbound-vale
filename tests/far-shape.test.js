import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createBody, createOrnaments } from '../src/far-body.js';
import { coverAt, createFarLife, FACE, glowOf, PLACE, placeFor, seenIn } from '../src/far-shape.js';
import { farBody } from '../src/rani-far.js';
import { readRani } from '../src/rani-shape.js';
import { PEAKS } from '../src/mountains.js';

test('clouds cover the whole face at every moment, however she breathes and turns her head', () => {
  const life = createFarLife();
  let mostTurned = 0;
  for (let time = 0; time < 7200; time += 0.4) {
    life.update(0.4);
    mostTurned = Math.max(mostTurned, Math.abs(life.turn - life.rest));
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [0, 0]]) {
      // The front of the face moves aside when the head turns, and down when it nods.
      const place = [FACE.x + FACE.wide * x + Math.sin(life.turn) * FACE.deep, FACE.y + FACE.high * y + life.breath * 0.004 - Math.sin(life.nod) * FACE.deep];
      assert.equal(coverAt(...place, time), 1, `open at ${place} after ${time} s`);
    }
  }
  assert.ok(mostTurned > 0.12, 'she did turn her head');
});

test('the rest of the clouds in front of her come and go', () => {
  const chest = [];
  for (let time = 0; time < 600; time += 5) chest.push(coverAt(0.22, 0.2, time));
  assert.ok(Math.max(...chest) > 0.6 && Math.min(...chest) < 0.35, `${Math.min(...chest)} ${Math.max(...chest)}`);
  assert.ok(coverAt(0.15, 0.6, 0) < 0.05, 'the horns are free');
});

test('she is equally far from everywhere, and several times as high as the highest mountains', () => {
  const target = new THREE.Vector3();
  for (const [x, y, z] of [[0, 2, 8], [-380, 60, -320], [499, 180, 0], [-499, 5, 0]]) {
    const camera = { position: new THREE.Vector3(x, y, z) };
    assert.ok(Math.abs(placeFor(camera, target).distanceTo(camera.position) - PLACE.far) < 1e-6);
  }
  const highest = Math.max(...PEAKS.map((peak) => peak.height / Math.hypot(peak.x, peak.z)));
  const { head } = createOrnaments();
  head.computeBoundingBox();
  assert.ok(head.boundingBox.max.y > highest * 3, `${head.boundingBox.max.y} and ${highest}`);
  assert.ok(head.boundingBox.max.y < 0.75, 'seen without looking up much');
});

test('her head turns slowly to the player every few minutes, and a hand comes only rarely', () => {
  const life = createFarLife();
  let [turns, hands, before, last] = [0, 0, 0, life.turn];
  let wasUp = false;
  for (let time = 0; time < 3600; time += 0.05) {
    life.update(0.05);
    assert.ok(Math.abs(life.turn - last) < 0.004, 'never quickly');
    last = life.turn;
    const looks = Math.abs(life.turn - life.rest);
    if (looks > 0.1 && before <= 0.1) turns++;
    before = looks;
    if (life.hand > 0.9 && !wasUp) hands++;
    wasUp = life.hand > (wasUp ? 0.1 : 0.9);
    assert.ok(life.hand >= 0 && life.hand <= 1 && Math.abs(life.breath) <= 1);
  }
  assert.ok(turns >= 10 && turns <= 30, `${turns} in an hour`);
  assert.ok(hands >= 4 && hands < turns, `${hands} hands`);
});

test('only thick fog, rain and snow hide her', () => {
  const clear = { rain: 0, snow: 0, fog: 0, storm: 0 };
  assert.equal(seenIn(clear), 1);
  assert.ok(seenIn({ ...clear, fog: 0.25 }) > 0.6, 'mist does not');
  for (const what of [{ rain: 1 }, { snow: 1 }, { fog: 0.7 }]) assert.ok(seenIn({ ...clear, ...what }) < 0.1, JSON.stringify(what));
  assert.ok(seenIn({ ...clear, rain: 1, storm: 1 }, 1) > 0.5, 'a flash of lightning shows her');
});

test('the figure is light: few triangles, no holes in its numbers, and the head has no face', () => {
  const [body, ornaments] = [createBody(), createOrnaments()];
  const parts = [body.still, body.head, ...Object.values(ornaments)];
  const triangles = parts.reduce((sum, part) => sum + part.index.count / 3, 0);
  assert.ok(triangles < 15000 && triangles > 3000, `${triangles}`);
  for (const part of parts) {
    for (const name of ['position', 'normal', 'matter', 'loose']) {
      assert.equal(part.attributes[name].count, part.attributes.position.count, name);
      assert.ok(part.attributes[name].array.every(Number.isFinite), name);
    }
  }
  // Smooth all over: no eyes, nose or mouth stand out from the round head.
  const { position } = body.head.attributes;
  const place = new THREE.Vector3();
  const ends = [];
  for (let i = 0; i < position.count; i++) {
    place.fromBufferAttribute(position, i);
    if (Math.abs(place.x) < 0.012 && place.z > 0 && Math.abs(place.y - FACE.y) < FACE.high * 0.8) ends.push([place.y, place.z]);
  }
  ends.sort((a, b) => a[0] - b[0]);
  for (let i = ends.length - 1; i > 0; i--) if (ends[i][0] - ends[i - 1][0] < 0.004) ends.splice(i, 1);
  assert.ok(ends.length > 4);
  for (let i = 2; i < ends.length; i++) assert.ok(Math.abs(ends[i][1] - 2 * ends[i - 1][1] + ends[i - 2][1]) < 0.016);
});

test('all her parts are drawn from outside: horns, chains and shoulders too', () => {
  const [body, ornaments] = [createBody(), createOrnaments()];
  const [from, way] = [new THREE.Vector3(), new THREE.Vector3(0, 0, -1)];
  const ray = new THREE.Raycaster();
  for (const geometry of [body.still, body.head, ornaments.head]) {
    // The first side that is met from the front must be an outer one, or one would look into her.
    const both = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    let [outer, all] = [0, 0];
    for (let x = -0.2; x <= 0.2; x += 0.013) {
      for (let y = 0.1; y <= 0.6; y += 0.017) {
        ray.set(from.set(x, y, 2), way);
        const [hit] = ray.intersectObject(both);
        if (!hit) continue;
        all++;
        if (hit.face.normal.z > -0.02) outer++;
      }
    }
    assert.ok(all > 5 && outer / all > 0.95, `${outer} of ${all}`);
  }
});

test('the model she is made of far away keeps her light, and her diamond glows more with each fallen boss', () => {
  const bytes = fs.readFileSync(new URL('../public/models/rani.bin', import.meta.url));
  const made = farBody(readRani(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
  const ornaments = createOrnaments({ towers: false });
  const parts = [made.still, made.head, ...Object.values(ornaments)];
  const triangles = parts.reduce((sum, part) => sum + part.index.count / 3, 0);
  assert.ok(triangles < 15000 && triangles > 5000, `${triangles}`);
  for (const part of parts) for (const name of ['position', 'normal', 'matter', 'loose']) assert.ok(part.attributes[name].array.every(Number.isFinite), name);
  // her face lies where the clouds always are
  made.head.computeBoundingBox();
  assert.ok(Math.abs(made.head.boundingBox.min.y - (FACE.y - FACE.high)) < 0.03, `${made.head.boundingBox.min.y}`);
  assert.ok(made.gem.y > FACE.y && made.gem.z < 0.09);
  assert.equal(glowOf(0), 0.16);
  assert.ok(Math.abs(glowOf(6) - 0.88) < 1e-9);
});
