import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createButterflies } from '../src/butterflies.js';
import { isDamaged, updateStructures } from '../src/debris.js';
import { explode, rebuild } from '../src/debris.js';
import { fieldAt, FIELDS } from '../src/fields.js';
import { fieldSites } from '../src/field-things.js';
import { FRUIT_TREES, forestSites } from '../src/forest.js';
import { groundHeight, riverAt, waterAt } from '../src/ground.js';
import { flowersAt, grassAt } from '../src/meadow.js';
import { motionOf, updateMotion } from '../src/motion.js';
import { createParrots } from '../src/parrots.js';
import { pathAt, pathDistance, TRACKS } from '../src/paths.js';
import { looks } from '../src/trees.js';

const walk = (places) => {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  return curve.getSpacedPoints(Math.round(curve.getLength()));
};

test('narrow tracks run between the fields, dry and not steep, and leave grass beside them', () => {
  const points = Object.values(TRACKS).flatMap(walk);
  assert.ok(points.length > 200);
  for (const { x, z } of points) {
    assert.ok(!(fieldAt(x, z)?.inside > -0.9), `in a field at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(!waterAt(x, z));
    assert.ok(pathAt(x, z) > 0.7, `${pathAt(x, z)} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2 < 0.4);
  }
  assert.ok(pathAt(272.75 + 1.5, 44) < 0.3, 'they are narrow');
  for (const f of FIELDS) assert.ok(points.some((p) => Math.abs(p.x - f.x) < f.wide / 2 + 3 && Math.abs(p.z - f.z) < f.long / 2 + 3), `no way to ${f.crops}`);
});

test('more flowers stand beside the fields than elsewhere on the meadow', () => {
  const mean = (list) => list.reduce((sum, [x, z]) => sum + flowersAt(x, z).share, 0) / list.length;
  const beside = [];
  for (let x = 200; x < 325; x++) for (let z = -35; z < 92; z++) {
    const here = fieldAt(x, z);
    if (here && here.inside < -1.5 && here.inside > -3 && grassAt(x, z) > 0.4) beside.push([x, z]);
  }
  assert.ok(beside.length > 200 && mean(beside) > 0.3, `${beside.length}, ${mean(beside)}`);
});

test('fruit trees stand near the fields, not over them', () => {
  const trees = forestSites().filter((s) => FRUIT_TREES.some(([look, x, z]) => look === s.look && x === s.x && z === s.z));
  assert.ok(trees.length >= 6 && trees.length === FRUIT_TREES.length);
  for (const { x, z, reach, look } of trees) {
    assert.ok(looks[look].fruit);
    assert.ok(!waterAt(x, z) && !(riverAt(x, z)?.off < 8) && pathDistance(x, z) > 2);
    assert.ok(fieldAt(x, z)?.inside < -2 || !fieldAt(x, z), `${look} at ${x}, ${z}`);
    assert.ok(Math.min(...FIELDS.map((f) => Math.max(Math.abs(x - f.x) - f.wide / 2, Math.abs(z - f.z) - f.long / 2))) < 9, 'far from the fields');
    assert.ok(reach > 0);
  }
});

test('fences and two scarecrows stand there; they break and heal', () => {
  const sites = fieldSites();
  const scarecrows = sites.filter((s) => s.kind === 'scarecrow');
  const fences = sites.filter((s) => s.kind === 'fence');
  assert.equal(scarecrows.length, 2);
  for (const { x, z } of scarecrows) assert.ok(fieldAt(x, z).inside > 4);
  assert.ok(fences.length >= 12);
  for (const { x, z, turn, long } of fences) {
    for (const s of [-0.5, 0, 0.5]) {
      const [px, pz] = [x + Math.cos(turn) * long * s, z - Math.sin(turn) * long * s];
      assert.ok(!waterAt(px, pz) && pathDistance(px, pz) > 1.6 && !(fieldAt(px, pz)?.inside > -0.5), `fence at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
    }
  }
  for (const site of [scarecrows[0], fences[0]]) {
    const structure = site.create();
    for (const { position, scale } of structure.pieces) {
      assert.ok(Math.hypot(position.x - site.x, position.z - site.z) <= site.reach);
      assert.ok(position.y - scale.y / 2 < site.y + site.height);
    }
    explode([structure], structure.center, 4, 8, false);
    assert.ok(isDamaged(structure));
    rebuild(structure);
    for (let t = 0; t < 6; t += 0.05) updateStructures([structure], 0.05, () => {});
    assert.ok(!isDamaged(structure));
  }
});

test('the posts of a fence stand on the ground, on slopes too', () => {
  for (const site of fieldSites().filter((s) => s.kind === 'fence')) {
    for (const { shape, position, scale } of site.create().pieces) {
      if (shape !== 'log') continue;
      const foot = position.y - scale.y / 2 - groundHeight(position.x, position.z);
      assert.ok(foot < 0.06 && foot > -0.4, `${foot}`);
    }
  }
});

test('the cloths of a scarecrow flutter', () => {
  const site = fieldSites().find((s) => s.kind === 'scarecrow');
  const seen = [];
  for (let t = 0; t < 3; t += 0.1) {
    updateMotion([site], 0.1);
    seen.push(motionOf(site).elements[0]);
  }
  assert.ok(Math.max(...seen) - Math.min(...seen) > 0.002);
  assert.ok(site.create().pieces.some((p) => p.moves));
});

const calm = { isDay: true, storm: { x: 0, y: 0, w: 0 } };
test('by day butterflies fly over the fields near her, at night and in rain they hide', () => {
  const butterflies = createButterflies();
  const feet = new THREE.Vector3(262, groundHeight(262, 30), 29);
  const run = (seconds, how) => { for (let t = 0; t < seconds; t += 0.05) butterflies.update(0.05, { feet, ...how }); };
  run(6, calm);
  const seen = () => butterflies.list.filter((b) => b.size > 0.5);
  assert.ok(seen().length > 15, `${seen().length}`);
  const before = seen()[0].position.clone();
  for (const { position } of seen()) {
    const up = position.y - groundHeight(position.x, position.z);
    assert.ok(up > 0.1 && up < 4.5, `${up} m high`);
    assert.ok(Math.hypot(position.x - feet.x, position.z - feet.z) < 60);
  }
  run(1, calm);
  assert.ok(before.distanceTo(seen()[0].position) > 0.2);
  run(6, { ...calm, isDay: false });
  assert.equal(seen().length, 0);
});

test('butterflies flutter away from a blast', () => {
  const butterflies = createButterflies();
  const feet = new THREE.Vector3(262, groundHeight(262, 30), 29);
  for (let t = 0; t < 6; t += 0.05) butterflies.update(0.05, { feet, ...calm });
  const one = butterflies.list.find((b) => b.size > 0.5);
  const point = one.position.clone().add(new THREE.Vector3(1, -0.5, 0));
  const near = one.position.distanceTo(point);
  butterflies.frighten(point, 5);
  for (let t = 0; t < 1; t += 0.05) butterflies.update(0.05, { feet, ...calm });
  assert.ok(one.position.distanceTo(point) > near + 1.5);
});

test('parrots know food from more than one list', () => {
  const food = [{ center: new THREE.Vector3(), pieces: [{ state: 'resting', burning: 0 }] }];
  const parrots = createParrots(forestSites(), [], food);
  assert.doesNotThrow(() => { for (let i = 0; i < 50; i++) parrots.update(0.1, { feet: new THREE.Vector3(262, 0, 30), velocity: new THREE.Vector3(), speed: 0, wind: { time: 0, storm: new THREE.Vector4() }, isInAir: false, isRough: false }); });
});
