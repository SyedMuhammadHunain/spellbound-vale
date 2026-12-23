import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLightning, createMarks, shapeBolt } from '../src/lightning.js';
import { groundHeight, isUnderwater, PONDS } from '../src/ground.js';
import { createEffects } from '../src/effects.js';

globalThis.innerHeight = 720;
const sky = new THREE.Vector3(5, 60, -4);
const target = new THREE.Vector3(0, 2, 0);
const written = (bolt) => JSON.stringify(bolt.pieces.map((p) => [p.from, p.to]));

test('a bolt begins in the sky, ends at its target and has no gaps', () => {
  const { pieces } = shapeBolt(sky, target);
  const main = pieces.filter((p) => p.branch === 0);
  assert.ok(main[0].from.distanceTo(sky) < 1e-6);
  assert.ok(main.at(-1).to.distanceTo(target) < 1e-6);
  main.slice(1).forEach((piece, i) => assert.ok(piece.from.distanceTo(main[i].to) < 1e-6));
  const corners = main.slice(1).map((p, i) => p.to.clone().sub(p.from).angleTo(main[i].to.clone().sub(main[i].from)));
  assert.ok(corners.filter((angle) => angle > 0.3).length > main.length / 3, 'hard corners');
});

test('20 bolts in a row all differ, and each has 5 to 9 branches that get thinner', () => {
  const bolts = Array.from({ length: 20 }, () => shapeBolt(sky, target));
  assert.equal(new Set(bolts.map(written)).size, 20);
  for (const { pieces, branches } of bolts) {
    assert.ok(branches >= 5 && branches <= 9, `${branches} branches`);
    const ends = pieces.flatMap((p) => [p.from, p.to]);
    for (const piece of pieces.filter((p) => p.branch > 0)) {
      assert.ok(piece.width <= 0.6 && piece.endWidth < piece.width, 'thinner than the main bolt');
      assert.ok(ends.filter((end) => end.distanceTo(piece.from) < 1e-6).length >= 2, 'grows out of another piece');
    }
  }
  assert.ok(bolts.some(({ pieces }) => pieces.some((p) => p.isSplit)), 'branches split again');
});

test('a bolt jumps to 2 or 3 shapes in 0.4 seconds and breaks up from top to bottom', () => {
  const lightning = createLightning(new THREE.Scene());
  lightning.strike(sky, target);
  const shapes = new Set();
  let highest = Infinity;
  let time = 0;
  for (; lightning.shown().length > 0 && time < 2; time += 1 / 120) {
    const shown = lightning.shown();
    shapes.add(shown[0].shape);
    if (time > 0.3) {
      const top = Math.max(...shown.map((p) => p.from.y));
      assert.ok(top <= highest + 1e-6);
      highest = top;
    }
    lightning.update(1 / 120);
  }
  assert.ok(shapes.size >= 2 && shapes.size <= 3, `${shapes.size} shapes`);
  assert.ok(time > 0.3 && time < 0.6, `${time} s`);
  assert.ok(highest < 40, 'the top went first');
});

test('the land brightens at most 3 times in a second, however fast she strikes', () => {
  const scene = new THREE.Scene();
  const effects = createEffects(scene);
  const light = scene.children.find((child) => child.isPointLight);
  const times = [];
  let before = 0;
  for (let i = 0; i < 180; i++) {
    if (i % 6 === 0) effects.lightning(sky, target, [], []);
    if (light.intensity > before + 1) times.push(i / 60);
    effects.update(1 / 60);
    before = light.intensity;
  }
  assert.ok(times.length >= 6);
  for (const time of times) assert.ok(times.filter((t) => t >= time && t < time + 1).length <= 3);
});

const onLand = (x, z) => new THREE.Vector3(x, groundHeight(x, z), z);

test('a mark has branches of 3 to 5 m that follow the land', () => {
  const marks = createMarks(new THREE.Scene());
  for (const [x, z] of [[-70, 150], [-262, -250], [250, -75]]) {
    marks.add(onLand(x, z));
    const { pieces } = marks.list().at(-1);
    const ends = pieces.flatMap((p) => [p.from, p.to]);
    for (const end of ends) assert.ok(Math.abs(end.y - groundHeight(end.x, end.z)) < 0.1);
    const reach = Math.max(...ends.map((end) => Math.hypot(end.x - x, end.z - z)));
    assert.ok(reach >= 1.4 && reach <= 2.6, `${reach} m`);
    assert.ok(new Set(pieces.map((p) => p.branch)).size >= 5);
    assert.ok(pieces.every((p) => p.from.distanceTo(p.to) < 0.5), 'short pieces, which can follow a slope');
  }
});

test('no mark reaches into the water', () => {
  const [pond] = PONDS;
  const ends = [];
  const marks = createMarks(new THREE.Scene());
  for (let i = 0; i < 1500; i++) {
    const angle = (i / 24) * 6.28;
    marks.add(onLand(pond.x + Math.cos(angle) * (pond.r + 0.5), pond.z + Math.sin(angle) * (pond.r + 0.5)));
    ends.push(...marks.list().at(-1).pieces.flatMap((p) => [p.from, p.to]));
  }
  assert.ok(ends.length > 100);
  assert.ok(ends.every((end) => !isUnderwater(end.x, groundHeight(end.x, end.z), end.z)));
});

test('marks stay until they are healed, and there are at most 40', () => {
  const marks = createMarks(new THREE.Scene());
  marks.add(onLand(-70, 150));
  for (let i = 0; i < 5; i++) marks.add(onLand(-200 + i * 20, 150));
  marks.update(300);
  assert.equal(marks.list().length, 6);
  marks.heal(onLand(-72, 150), 9);
  assert.equal(marks.list().length, 5);
  for (let i = 0; i < 45; i++) marks.add(onLand(-300 + i * 5, 200));
  assert.equal(marks.list().length, 40);
  assert.equal(marks.list()[0].point.x, -300 + 5 * 5, 'the oldest went');
});
