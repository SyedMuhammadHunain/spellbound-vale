import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { circleAround, createSlasher, createSlashMoment, createSweep, createCutPlane, crossesWater, cut, isPinching, toScreen } from '../src/slash.js';
import { createTower, createHouse } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { explode, isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';
import { groundHeight, HOUSES, PONDS, TOWERS, TREES, waterAt, waterHeight } from '../src/ground.js';

const eyes = new THREE.Vector3(0, groundHeight(0, 8) + 1.75, 8);
const redTower = () => createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
const isStanding = (p) => p.state === 'solid';
const engines = new Map(); // one for each building under test
const run = (structures, seconds) => {
  const physics = engines.get(structures[0]) ?? createPhysics(structures);
  engines.set(structures[0], physics);
  for (let t = 0; t < seconds - 1e-6; t += 1 / 60) {
    updateStructures(structures, 1 / 60);
    physics.update(1 / 60);
  }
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

// How far the cut-off part leans, in degrees, and whether it is still in one piece
function lean(pieces) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pieces[0].rotation.clone().multiply(pieces[0].home.rotation.clone().invert()));
  return THREE.MathUtils.radToDeg(up.angleTo(new THREE.Vector3(0, 1, 0)));
}
const isWhole = (pieces) => pieces.every((p) => p.state === 'joined');

for (const [name, left, right] of [['level', 4, 4], ['slanted', 3, 6], ['low', 2, 2]]) {
  test(`after a ${name} cut the top tips over in one piece, and breaks when it lands`, () => {
    const tower = redTower();
    slashAt([tower], tower, left, right);
    const top = tower.pieces.filter((p) => p.state === 'joined');
    assert.ok(top.length > 60, `${top.length} in the top`);
    let steepest = 0;
    let time = 0;
    for (; time < 10 && isWhole(top); time += 1 / 60) {
      steepest = Math.max(steepest, lean(top));
      const gap = top[0].position.distanceTo(top.at(-1).position);
      assert.ok(Math.abs(gap - top[0].home.position.distanceTo(top.at(-1).home.position)) < 0.02, 'keeps its shape');
      run([tower], 1 / 60);
    }
    assert.ok(steepest > 45, `leaned ${steepest.toFixed(0)} degrees`);
    assert.ok(time > 0.8 && time < 6, `broke after ${time.toFixed(1)} s`);
    run([tower], 8);
    assert.ok(top.every((p) => p.state === 'resting' || p.state === 'loose'));
    assert.ok(new Set(top.map((p) => p.position.y.toFixed(1))).size > 5, 'lies in pieces');
  });
}

// Cuts a building from some distance, along a line from left to right of its middle.
function cutFrom(building, distance, height, left = -6, right = 6) {
  const toPlayer = eyes.clone().sub(building.center).setY(0).normalize();
  const from = building.center.clone().addScaledVector(toPlayer, distance);
  from.y = groundHeight(from.x, from.z) + 1.75;
  const side = new THREE.Vector3(toPlayer.z, 0, -toPlayer.x);
  const point = (x) => building.center.clone().addScaledVector(side, x).setY(building.center.y + height);
  cut([building], from, point(left), point(right));
}
const blueTower = () => createTower(TOWERS[1].x, TOWERS[1].z, '#3f6fd1');

for (const [name, create, distance, height] of [
  ['blue tower, at the very bottom', blueTower, 20, 0],
  ['blue tower, low and near', blueTower, 6, 0.5],
  ['red tower, at the door', redTower, 6, 3],
  ['red tower, from far away', redTower, 20, 4],
]) {
  test(`a building never stays up on its cut: ${name}`, () => {
    const building = create();
    cutFrom(building, distance, height);
    const top = building.pieces.filter((p) => p.state === 'joined');
    assert.ok(top.length > 100);
    run([building], 8);
    const highest = Math.max(...building.pieces.map((p) => p.position.y)) - building.center.y;
    assert.ok(highest < 7, `still ${highest.toFixed(1)} high`);
    assert.ok(top.every((p) => p.state !== 'joined'), 'lies in pieces');
  });
}

// Only its own weight brings a building down: nothing jumps, and nothing is faster than a free fall.
for (const [name, create, height] of [
  ['tower, low', redTower, 0.5], ['tower, in the middle', redTower, 4],
  ['house, low', () => createHouse(21, -5, '#d9743a'), 0.5], ['house, under the roof', () => createHouse(21, -5, '#d9743a'), 2],
]) {
  test(`a cut building falls by its own weight: ${name}`, () => {
    const building = create();
    cutFrom(building, 10, height);
    const top = building.pieces.filter((p) => !isStanding(p));
    const middle = () => top.reduce((sum, p) => sum + p.position.y, 0) / top.length;
    const tall = Math.max(...top.map((p) => p.position.y)) - building.center.y;
    const start = middle();
    run([building], 0.1);
    assert.ok(Math.max(...top.map((p) => p.position.distanceTo(p.home.position))) < 0.45, 'starts slowly');
    let highest = start; // rolling over its own edge lifts a tower by up to 0.8 m
    const speeds = top.map(() => 0);
    for (let i = 0; i < 480; i++) {
      run([building], 1 / 60);
      highest = Math.max(highest, middle());
      top.forEach((p, i) => { if (p.state !== 'joined') speeds[i] = Math.max(speeds[i], p.velocity.length()); });
    }
    assert.ok(highest - start < 0.9, `rose ${(highest - start).toFixed(2)} m`);
    const fastest = speeds.sort((a, b) => b - a)[2]; // a light plank hit by a stone may be faster
    assert.ok(fastest < Math.sqrt(2 * 9.81 * tall) * 1.05, `a stone flew at ${fastest.toFixed(1)}`);
    const far = top.map((p) => p.position.clone().sub(building.center).setY(0).length()).sort((a, b) => a - b);
    assert.ok(far[Math.floor(far.length * 0.9)] < tall * 1.4 + 3, `rubble lies ${far[Math.floor(far.length * 0.9)].toFixed(1)} away`);
    const up = top.filter((p) => p.position.y - building.center.y > tall * 0.6).length; // a few may lie on a corner
    assert.ok(up < top.length * 0.1, `${up} of ${top.length} are still up`);
  });
}

test('a tower caught on its own cut stones is never flung away', () => {
  const tower = redTower();
  const trees = TREES.map(({ x, z }) => createTree(x, z));
  const angle = (5 * Math.PI) / 3 + 0.33;
  const toPlayer = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  const from = tower.center.clone().addScaledVector(toPlayer, 6);
  from.y = groundHeight(from.x, from.z) + 1.75;
  const across = new THREE.Vector3(toPlayer.z, 0, -toPlayer.x);
  const point = (x) => tower.center.clone().addScaledVector(across, x).setY(tower.center.y + 6);
  cut([tower, ...trees], from, point(-6), point(6));
  const top = tower.pieces.filter((p) => p.state === 'joined');
  const { part } = top[0];
  let fastest = 0;
  let leansAt = Infinity;
  for (let i = 0; i < 480; i++) {
    run([tower, ...trees], 1 / 60);
    if (!isWhole(top)) break;
    fastest = Math.max(fastest, part.spin.length());
    if (lean(top) > 10) leansAt = Math.min(leansAt, i / 60);
  }
  assert.ok(fastest < 2.6, `turned at ${fastest.toFixed(1)}`);
  assert.ok(leansAt < 2.1, `began to fall after ${leansAt.toFixed(1)} s`);
});

// Broken while it still stands upright, its stones would just stay piled up as a tower.
for (const [name, index, side, height] of [['red', 0, 0, 1.2], ['blue', 1, 1, 2.5]]) {
  test(`the ${name} tower does not crumble before it leans`, () => {
    const garden = [redTower(), blueTower(), ...HOUSES.map(({ x, z }) => createHouse(x, z, '#d9743a')),
      ...TREES.map(({ x, z }) => createTree(x, z))];
    const tower = garden[index];
    const angle = side * Math.PI / 2 + 0.33;
    const toPlayer = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const from = tower.center.clone().addScaledVector(toPlayer, 7.5);
    from.y = groundHeight(from.x, from.z) + 1.75;
    const across = new THREE.Vector3(toPlayer.z, 0, -toPlayer.x);
    const point = (x) => tower.center.clone().addScaledVector(across, x).setY(tower.center.y + height);
    cut(garden, from, point(-6), point(6));
    run(garden, 8);
    const highest = Math.max(...tower.pieces.map((p) => p.position.y)) - tower.center.y;
    assert.ok(highest < 6, `still ${highest.toFixed(1)} high`);
  });
}

test('a low cut through half of the wall brings the building down', () => {
  const tower = redTower();
  cutFrom(tower, 6, 0.5, -6, 0);
  run([tower], 8);
  const highest = Math.max(...tower.pieces.map((p) => p.position.y)) - tower.center.y;
  assert.ok(highest < 7, `still ${highest.toFixed(1)} high`);
});

test('a small nick only knocks out a few stones', () => {
  const tower = redTower();
  cutFrom(tower, 6, 0.5, -1, 1);
  run([tower], 3);
  assert.ok(tower.pieces.filter(isStanding).length > 240);
});

test('a felled tree lies on the ground in one piece', () => {
  const tree = createTree(9, 2);
  slashAt([tree], tree, 1, 1, 3);
  run([tree], 8);
  const top = tree.pieces.filter((p) => p.state !== 'solid');
  assert.ok(top.length > 25 && isWhole(top));
  assert.ok(lean(top) > 30, `leans ${lean(top)}`); // it leans on its own crown
});

test('a blast breaks up a part that is still falling', () => {
  const tower = redTower();
  slashAt([tower], tower, 4, 4);
  run([tower], 0.3);
  const top = tower.pieces.filter((p) => p.state === 'joined');
  explode([tower], top[0].position.clone(), 3, 10, false);
  run([tower], 0.1);
  assert.ok(top.every((p) => p.state === 'loose'));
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

// Only the joints the pinch looks at. Sizes are in metres, like MediaPipe's.
function hand({ thumb, index }) {
  const joints = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  joints[9] = { x: 0, y: -0.09, z: 0 };
  joints[4] = { x: thumb[0], y: thumb[1], z: 0 };
  joints[8] = { x: index[0], y: index[1], z: 0 };
  return joints;
}
const PINCH = hand({ thumb: [0.04, -0.11], index: [0.045, -0.125] });
const PALM = hand({ thumb: [0.09, -0.07], index: [0.03, -0.17] });
const FIST = hand({ thumb: [0.02, -0.07], index: [0.025, -0.06] });
const POINTING = hand({ thumb: [0.0, -0.08], index: [0.03, -0.17] });
const HALF_OPEN = hand({ thumb: [0.04, -0.1], index: [0.045, -0.14] });

const CURLED_PINCH = hand({ thumb: [0.045, -0.07], index: [0.05, -0.075] }); // seen from the side

test('a pinch is touching fingertips, also with curled fingers', () => {
  assert.equal(isPinching(PINCH, 'None', false), true);
  assert.equal(isPinching(CURLED_PINCH, 'None', false), true);
  for (const other of [PALM, FIST, POINTING]) assert.equal(isPinching(other, 'None', false), false);
});

test('a gesture that MediaPipe knows is never taken for a pinch', () => {
  for (const gesture of ['Closed_Fist', 'Open_Palm', 'Victory', 'Pointing_Up', 'Thumb_Up']) {
    assert.equal(isPinching(CURLED_PINCH, gesture, false), false);
    assert.equal(isPinching(CURLED_PINCH, gesture, true), false);
  }
});

test('a pinch that has begun may loosen a little during the pull', () => {
  assert.equal(isPinching(HALF_OPEN, 'None', false), false);
  assert.equal(isPinching(HALF_OPEN, 'None', true), true);
  assert.equal(isPinching(PALM, 'None', true), false);
});

test('a hand in the middle of the picture points at the middle of the screen', () => {
  const middle = toScreen({ x: 0.5, y: 0.5 });
  assert.ok(Math.abs(middle.x) < 1e-9 && Math.abs(middle.y) < 1e-9);
});

test('the picture is mirrored, and a comfortable reach covers the whole screen', () => {
  const upperLeftOfPicture = toScreen({ x: 0.15, y: 0.15 });
  assert.ok(upperLeftOfPicture.x > 0.9 && upperLeftOfPicture.y > 0.9);
  const outside = toScreen({ x: 1, y: 1 });
  assert.ok(outside.x >= -1 && outside.y >= -1);
});

test('a hand that stands still adds nothing to the drawn line', () => {
  const slasher = createSlasher(() => {});
  for (let i = 0; i < 10; i++) slasher.update({ x: 0.1, y: 0.1 }, true, i * 0.02);
  slasher.update({ x: 0.3, y: 0.1 }, true, 0.3);
  assert.equal(slasher.line.path.length, 2);
});

test('the moment after letting go: purple, circle, cut at 0.6 s, and back to normal', () => {
  let cutAt = null;
  let now = 0;
  const moment = createSlashMoment(); // it is told a little after the fingers open
  now = 0.07;
  const at = {};
  moment.start(() => { cutAt = now; });
  for (; now < 1.3; now += 1 / 60) {
    moment.update(1 / 60);
    at[now.toFixed(1)] = { purple: moment.purple, circle: moment.circle, isWaiting: moment.isWaiting };
  }
  assert.ok(Math.abs(cutAt - 0.6) < 0.05, `cut at ${cutAt}`);
  assert.ok(at['0.1'].purple > 0.3 && at['0.1'].circle < 0.05);
  assert.ok(at['0.3'].purple === 1 && at['0.3'].circle > 0 && at['0.3'].isWaiting);
  assert.ok(at['0.6'].circle > 0.8);
  assert.ok(at['0.8'].purple < 1 && at['0.8'].purple > 0 && !at['0.8'].isWaiting);
  assert.deepEqual([at['1.2'].purple, at['1.2'].circle], [0, 0]);
});

test('the line stretches both ways along the sheet of the cut', () => {
  const from = eyes.clone().add(new THREE.Vector3(-0.1, 0.05, -1));
  const to = eyes.clone().add(new THREE.Vector3(0.3, 0.1, -1));
  const sweep = createSweep(eyes, from, to, 20);
  const plane = createCutPlane(eyes, from, to);
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  sweep(0, a, b);
  assert.ok(a.clone().sub(eyes).angleTo(from.clone().sub(eyes)) < 0.01, 'begins as it was drawn');
  const drawn = a.distanceTo(b);
  sweep(1, a, b);
  assert.ok(a.distanceTo(b) > drawn * 3);
  for (const point of [a, b]) {
    assert.ok(Math.abs(plane.height(point)) < 1e-6);
    assert.ok(Math.abs(point.distanceTo(eyes) - 20) < 1e-6);
  }
});

for (const [name, left, right, create, narrow, wide] of [
  ['level, around a tower', 4, 4, redTower, 4, 6],
  ['slanted, around a tower', 2, 7, redTower, 4, 8.5],
  ['around a house', 1.5, 1.5, () => createHouse(21, -5, '#d9743a'), 4.5, 10],
  ['around the trunk of a tree', 1, 1, () => createTree(9, 2), 2, 6],
]) {
  test(`the circle lies in the cut: ${name}`, () => {
    const building = create();
    const toTarget = building.center.clone().sub(eyes).setY(0).normalize();
    const across = new THREE.Vector3(-toTarget.z, 0, toTarget.x);
    const point = (side, height) => building.center.clone().addScaledVector(across, side * 6).setY(building.center.y + height);
    const [from, to] = [point(-1, left), point(1, right)];
    const { center, radius, side } = circleAround(building, eyes, from, to);
    assert.ok(Math.abs(createCutPlane(eyes, from, to).height(center)) < 1e-6);
    assert.ok(Math.hypot(center.x - building.center.x, center.z - building.center.z) < 1.2, 'around the middle');
    assert.ok(radius > narrow && radius < wide, `radius ${radius}`);
    assert.ok(Math.abs(side.dot(to.clone().sub(from).normalize())) > 0.98, 'has the tilt of the line');
  });
}

test('a line drawn over a lake opens the water along it; over land or the sky it does not', () => {
  const lake = PONDS[4];
  const from = new THREE.Vector3(lake.x, waterHeight(lake) + 3, lake.z);
  const line = (y, x = 0) => [from.clone().add({ x: x - 4, y, z: -10 }), from.clone().add({ x: x + 4, y, z: -10 })];
  const points = crossesWater(from, ...line(-3), 0);
  assert.ok(points.length > 20);
  for (const { x, y, z } of points) assert.ok(waterAt(x, z) && Math.abs(y - waterHeight(waterAt(x, z))) < 1e-6);
  assert.ok(points.at(-1).x - points[0].x > 7, 'from one end to the other');
  assert.equal(crossesWater(from, ...line(2), 0).length, 0);
  const onLand = new THREE.Vector3(30, groundHeight(30, 60) + 1.75, 60);
  assert.equal(crossesWater(onLand, onLand.clone().add({ x: -3, y: -3, z: -5 }), onLand.clone().add({ x: 3, y: -3, z: -5 }), 0).length, 0);
});
