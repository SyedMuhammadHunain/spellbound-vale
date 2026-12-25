import test from 'node:test';
import assert from 'node:assert/strict';
import { BIG } from '../src/mountains.js';
import { ditchAt, CASTLE, groundHeight, HOUSES, pondAt, PONDS, regionAt, regionName, TOWERS, WALK_RADIUS, waterHeight } from '../src/ground.js';

const EYES = 1.75;
const RUN_SPEED = 11;

// Places all over the land where the player can go
function* places(step) {
  for (let x = -WALK_RADIUS; x <= WALK_RADIUS; x += step) {
    for (let z = -WALK_RADIUS; z <= WALK_RADIUS; z += step) if (Math.hypot(x, z) < WALK_RADIUS) yield [x, z];
  }
}

test('running through the whole land takes 80 to 100 seconds', () => {
  const seconds = (2 * WALK_RADIUS) / RUN_SPEED;
  assert.ok(seconds >= 80 && seconds <= 100, `${seconds} s`);
});

test('hills and mountains leave most of the sky visible from the start', () => {
  const eyes = groundHeight(0, 8) + EYES;
  for (let angle = 0; angle < 360; angle += 5) {
    for (let r = 20; r <= 640; r += 5) {
      const height = groundHeight(Math.cos(angle) * r, Math.sin(angle) * r);
      const degrees = (Math.atan2(height - eyes, r) * 180) / Math.PI;
      assert.ok(degrees < 18, `${degrees} degrees at distance ${r}`);
    }
  }
});

test('mountains rise where the player has to stop', () => {
  for (let angle = 0; angle < 360; angle += 5) {
    const at = (r) => groundHeight(Math.cos(angle) * r, Math.sin(angle) * r);
    assert.ok(at(WALK_RADIUS + 130) > at(WALK_RADIUS) + 20);
  }
});

test('there are high hills, and all of them can be walked up; only the big mountain has steep rock', () => {
  let highest = -Infinity;
  for (const [x, z] of places(4)) {
    if (Math.hypot(x - BIG.x, z - BIG.z) < BIG.r) continue;
    const height = groundHeight(x, z);
    highest = Math.max(highest, height);
    if (pondAt(x, z) || ditchAt(x, z) + ditchAt(x + 1, z) + ditchAt(x, z + 1) > 0) continue; // the ditch of the castle has steep sides on purpose
    const slope = Math.hypot(groundHeight(x + 1, z) - height, groundHeight(x, z + 1) - height);
    assert.ok(slope < 1, `too steep at ${x}, ${z}: ${slope}`);
  }
  assert.ok(highest > 30 && highest < 55, `highest ${highest}`);
});

test('every region has its place, and about half of the land is open meadow', () => {
  const count = {};
  let all = 0;
  for (const [x, z] of places(8)) {
    const name = regionName(x, z);
    count[name] = (count[name] ?? 0) + 1;
    all++;
  }
  for (const name of ['forest', 'wood', 'stones', 'hills', 'lake']) assert.ok(count[name] > all * 0.02, `${name}: ${count[name]}`);
  const meadow = count.meadow / all;
  assert.ok(meadow > 0.4 && meadow < 0.62, `meadow ${meadow}`);
});

test('regions flow into each other', () => {
  for (const [x, z] of places(9)) {
    const here = regionAt(x, z);
    const there = regionAt(x + 1, z);
    for (const name of Object.keys(here)) assert.ok(Math.abs(here[name] - there[name]) < 0.25, `${name} at ${x}, ${z}`);
  }
});

test('three big lakes at least, and nobody goes under in one', () => {
  assert.ok(PONDS.filter((p) => p.r > 30).length >= 3);
  for (const [x, z] of places(3)) {
    const pond = pondAt(x, z);
    if (pond) assert.ok(waterHeight(pond) - groundHeight(x, z) < 1.6, `too deep at ${x}, ${z}`);
  }
});

test('the game begins on open meadow between the buildings', () => {
  assert.equal(regionName(0, 8), 'meadow');
  assert.deepEqual([TOWERS.length, HOUSES.length], [2, 2]);
});

test('the black castle stands on level ground', () => {
  const heights = [];
  for (let angle = 0; angle < 6.28; angle += 0.3) for (const r of [0, 12, 24, CASTLE.r - 1]) {
    const [x, z] = [CASTLE.x + Math.cos(angle) * r, CASTLE.z + Math.sin(angle) * r];
    if (ditchAt(x, z) === 0) heights.push(groundHeight(x, z));
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) < 0.01);
});
