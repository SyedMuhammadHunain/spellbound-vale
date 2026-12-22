import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSlasher, cut } from '../src/slash.js';
import { createTower, createHouse } from '../src/buildings.js';
import { isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, TOWERS } from '../src/ground.js';

const eyes = new THREE.Vector3(0, groundHeight(0, 8) + 1.75, 8);
const redTower = () => createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
const isStanding = (p) => p.state === 'solid';
const run = (structures, seconds) => {
  for (let t = 0; t < seconds - 1e-6; t += 1 / 60) updateStructures(structures, 1 / 60);
};

// Cuts along a line that passes left and right of a building, at these heights.
function slashAt(structures, target, leftHeight, rightHeight, halfWidth = 6) {
  const toTarget = target.center.clone().sub(eyes).setY(0).normalize();
  const right = new THREE.Vector3(-toTarget.z, 0, toTarget.x);
  const point = (side, height) => target.center.clone().addScaledVector(right, side * halfWidth).setY(target.center.y + height);
  cut(structures, eyes, point(-1, leftHeight), point(1, rightHeight));
}

test('a level slash takes off the top and leaves the bottom standing', () => {
  const tower = redTower();
  slashAt([tower], tower, 4, 4);
  const heights = (list) => list.map((p) => p.home.position.y - tower.center.y);
  const standing = heights(tower.pieces.filter(isStanding));
  const fallen = heights(tower.pieces.filter((p) => !isStanding(p)));
  assert.ok(standing.length > 50 && fallen.length > 100, `${standing.length} standing`);
  assert.ok(Math.max(...standing) < 5 && Math.min(...fallen) > 3);
});

test('a slanted slash cuts at a slant', () => {
  const tower = redTower();
  slashAt([tower], tower, 1, 9);
  const right = new THREE.Vector3(28, 0, -9).normalize();
  const top = (side) => Math.max(...tower.pieces
    .filter((p) => isStanding(p) && p.home.position.clone().sub(tower.center).dot(right) * side > 1.2)
    .map((p) => p.home.position.y - tower.center.y));
  assert.ok(top(1) > top(-1) + 1, `right ${top(1)}, left ${top(-1)}`);
});

test('an upright slash cuts off one side', () => {
  const tower = redTower();
  const up = tower.center.clone();
  cut([tower], eyes, up.clone().setY(up.y - 3), up.clone().setY(up.y + 16));
  const standing = tower.pieces.filter(isStanding).length;
  assert.ok(standing < tower.pieces.length * 0.7, `${standing} standing`);
});

test('one slash cuts two buildings, and leaves others alone', () => {
  const a = createHouse(-6, -14, '#d9743a');
  const b = createHouse(6, -14, '#d9743a');
  const far = createHouse(40, 20, '#d9743a');
  // The houses stand at different heights, so the line has to be slanted.
  const slope = (b.center.y - a.center.y) / 12;
  const lineAt = (x) => new THREE.Vector3(x, a.center.y + 2 + slope * (x + 6), -14);
  cut([a, b, far], eyes, lineAt(-13), lineAt(13));
  assert.deepEqual([a, b, far].map(isDamaged), [true, true, false]);
});

test('a slash above or behind a building does not touch it', () => {
  const tower = redTower();
  slashAt([tower], tower, 18, 18);
  assert.ok(!isDamaged(tower));
  const behind = createTower(0, 30, '#d1493f');
  cut([behind], eyes, new THREE.Vector3(-9, eyes.y, -20), new THREE.Vector3(9, eyes.y, -20));
  assert.ok(!isDamaged(behind));
});

test('heal restores a cut tower exactly', () => {
  const tower = redTower();
  slashAt([tower], tower, 3, 6);
  run([tower], 5);
  rebuild(tower);
  run([tower], 6);
  assert.ok(tower.pieces.every((p) => isStanding(p) && p.position.distanceTo(p.home.position) < 1e-6));
});

test('the cut part slides in one piece before it falls apart', () => {
  const tower = redTower();
  slashAt([tower], tower, 4, 7);
  const cutOff = tower.pieces.filter((p) => !isStanding(p));
  const spread = () => cutOff.map((p) => p.position.clone().sub(p.home.position));
  run([tower], 0.4);
  const moved = spread();
  assert.ok(moved[0].length() > 0.4, `moved ${moved[0].length()}`);
  assert.ok(cutOff.every((p) => p.rotation.angleTo(p.home.rotation) < 1e-6), 'does not tumble yet');
  assert.ok(moved[0].y < 0 && moved[0].y > -0.8, `slides down, ${moved[0].y}, but does not drop`);
  assert.ok(moved.every((m) => m.distanceTo(moved[0]) < 1e-6), 'moves as one');
  run([tower], 1.5);
  const later = spread();
  assert.ok(later.some((m) => m.distanceTo(later[0]) > 1), 'falls apart later');
});

// Draws a line from one point to another in half a second, then lets go.
function draw(slasher, from, to, { mirrored = false, end = true } = {}) {
  let now = 5;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    slasher.update(point, true, (now += 0.025), mirrored);
  }
  if (end) for (let i = 0; i < 10; i++) slasher.update(to, false, (now += 0.025), mirrored);
  return now;
}

test('letting go after a long pull cuts once, from start to end', () => {
  const cuts = [];
  draw(createSlasher((a, b) => cuts.push([a, b])), { x: -0.5, y: 0 }, { x: 0.5, y: 0.2 });
  assert.equal(cuts.length, 1);
  assert.ok(Math.abs(cuts[0][0].x + 0.5) < 1e-6 && Math.abs(cuts[0][1].x - 0.5) < 1e-6);
});

test('a pull shorter than a fifth of the screen does nothing', () => {
  const cuts = [];
  draw(createSlasher((a, b) => cuts.push([a, b])), { x: 0, y: 0 }, { x: 0.35, y: 0 });
  assert.equal(cuts.length, 0);
});

test('a mouse line grows from the middle to both sides', () => {
  const cuts = [];
  draw(createSlasher((a, b) => cuts.push([a, b])), { x: 0, y: 0 }, { x: 0.4, y: 0.1 }, { mirrored: true });
  assert.deepEqual(cuts, [[{ x: -0.4, y: -0.1 }, { x: 0.4, y: 0.1 }]]);
});

test('losing the hand cancels, but a very short gap is forgiven', () => {
  const cuts = [];
  const slasher = createSlasher((a, b) => cuts.push([a, b]));
  let now = draw(slasher, { x: -0.5, y: 0 }, { x: 0.3, y: 0 }, { end: false });
  slasher.update(null, false, (now += 0.05));
  slasher.update({ x: 0.5, y: 0 }, true, (now += 0.05));
  assert.ok(slasher.line, 'still drawing after a short gap');
  for (let i = 0; i < 20; i++) slasher.update(null, false, (now += 0.05));
  assert.equal(slasher.line, null);
  assert.equal(cuts.length, 0);
});
