// The towers of the garden: a smooth roof, round-topped openings with frames, and a flag in the wind.
// And its houses: beams, shutters, flower boxes and a chimney.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse, createTower } from '../src/buildings.js';
import { loosen, swayOf } from '../src/debris.js';
import { cornersOf } from '../src/shapes.js';
import { MATTERS } from '../src/surface.js';

const CALM = new THREE.Vector4(0, 0, 0, 0);
const tower = createTower(0, 0, '#d1493f');
const from = (piece) => piece.home.position.clone().sub(tower.center);
const farOut = (v) => Math.hypot(v.x, v.z);
const nameOf = (piece) => MATTERS[Math.floor(piece.matter)];
const cornersIn = (piece) => cornersOf(piece.shape).map((c) => c.clone().multiply(piece.scale).applyQuaternion(piece.rotation).add(from(piece)));

// Each row of the roof: [out and up of its lower edge, out and up of its upper edge], from the eaves to the top
function roofRows() {
  const rows = Object.values(Object.groupBy(tower.pieces.filter((p) => p.shape === 'tile'), (p) => p.layer));
  return rows.map((row) => {
    const corners = cornersIn(row[0]).sort((a, b) => a.y - b.y);
    const middle = (list) => [list.reduce((s, c) => s + farOut(c), 0) / list.length, list.reduce((s, c) => s + c.y, 0) / list.length];
    return [middle(corners.slice(0, corners.length / 2)), middle(corners.slice(corners.length / 2))];
  });
}

test('the roof goes up without steps, and curves outwards at the bottom', () => {
  const rows = roofRows();
  assert.ok(rows.length >= 5);
  const slopes = rows.map(([low, high]) => (high[1] - low[1]) / (low[0] - high[0]));
  for (let i = 1; i < rows.length; i++) {
    const gap = Math.hypot(rows[i][0][0] - rows[i - 1][1][0], rows[i][0][1] - rows[i - 1][1][1]);
    assert.ok(gap < 0.2, `a step of ${gap.toFixed(2)} m`);
    assert.ok(slopes[i] > slopes[i - 1], 'steeper further up');
  }
  assert.ok(slopes[0] < 0.8 && slopes.at(-1) > 2, slopes.join());
});

test('the tiles of one row touch each other', () => {
  for (const row of Object.values(Object.groupBy(tower.pieces.filter((p) => p.shape === 'tile'), (p) => p.layer))) {
    const [a, b] = row.map((p) => p.home.position);
    const low = cornersIn(row[0]).sort((c, d) => c.y - d.y).slice(0, 4);
    assert.ok(Math.max(...low.map((c) => c.x)) - Math.min(...low.map((c) => c.x)) > a.distanceTo(b));
  }
});

test('windows and the door have a round frame of light stone', () => {
  const isFrame = (p) => nameOf(p) === 'stone' && new THREE.Color(p.color).getHSL({}).l > 0.68;
  const openings = [...tower.pieces.filter((p) => p.isWindow), ...tower.pieces.filter((p) => nameOf(p) === 'wood' && from(p).y < 1.5)];
  assert.ok(openings.filter((p) => p.isWindow).length >= 3);
  assert.ok(openings.length >= 5, 'a door of two halves');
  for (const opening of openings) {
    const near = tower.pieces.filter((p) => isFrame(p) && p.home.position.distanceTo(opening.home.position) < 1.9);
    assert.ok(near.length >= 5, `${near.length} stones around it`);
  }
});

test('supports carry the wider top', () => {
  const supports = tower.pieces.filter((p) => from(p).y > 6.5 && from(p).y < 7.2 && farOut(from(p)) > 2.5);
  assert.ok(supports.length >= 8, `${supports.length}`);
});

test('nothing of a tower hangs in the air', () => {
  for (const p of tower.pieces) {
    const near = Math.min(...tower.pieces.filter((q) => q !== p).map((q) => q.home.position.distanceTo(p.home.position)));
    assert.ok(near < 1.1, `${from(p).toArray().map((v) => v.toFixed(1))} is ${near.toFixed(2)} m from the next`);
  }
});

test('only the flag waves, more at its loose end, and not once it has come off', () => {
  const widest = (p) => Math.max(...Array.from({ length: 60 }, (_, i) => swayOf(p, tower, i / 20, CALM).length()));
  const moving = tower.pieces.filter((p) => widest(p) > 0);
  assert.ok(moving.length >= 3 && moving.length < 8 && moving.every((p) => from(p).y > 11), `${moving.length}`);
  const byPlace = moving.sort((a, b) => farOut(from(a)) - farOut(from(b))).map(widest);
  assert.ok(byPlace.at(-1) > byPlace[0] * 2 && byPlace.at(-1) < 0.3, byPlace.join());
  const other = createTower(0, 0, '#d1493f');
  const flag = other.pieces.find((p) => p.waves > 0);
  loosen(flag, new THREE.Vector3());
  assert.equal(swayOf(flag, other, 1, CALM).length(), 0);
});

test('a tower is the same every time', () => {
  const again = createTower(0, 0, '#d1493f');
  assert.deepEqual(again.pieces.map((p) => p.home.color.getHex()), tower.pieces.map((p) => p.home.color.getHex()));
});

test('no piece of the wall is so high that it nails the top to the bottom after a cut', () => {
  for (const p of tower.pieces.filter((q) => from(q).y < 7)) assert.ok(p.scale.y <= 0.96, `${p.scale.y} m high at ${from(p).y.toFixed(1)}`);
});

const house = createHouse(0, 0, '#d9743a');
const inHouse = (piece) => piece.home.position.clone().sub(house.center);

test('a garden house has plaster walls, beams, tiles, a stone chimney and flower boxes', () => {
  const count = (name) => house.pieces.filter((p) => nameOf(p) === name).length;
  assert.ok(count('plaster') >= 40 && count('wood') >= 40 && count('tiles') >= 50 && count('stone') >= 4, ['plaster', 'wood', 'tiles', 'stone'].map(count).join());
  assert.equal(house.pieces.filter((p) => p.isChimneyTop).length, 1);
  const flowers = house.pieces.filter((p) => p.shape === 'leaves');
  const windows = house.pieces.filter((p) => p.isWindow);
  assert.ok(flowers.length >= 4 && windows.length >= 4);
  for (const f of flowers) assert.ok(Math.min(...windows.map((w) => w.home.position.distanceTo(f.home.position))) < 1.2, 'under a window');
});

test('a garden house is as large as before, and its roof keeps its colour', () => {
  const box = new THREE.Box3().setFromPoints(house.pieces.filter((p) => nameOf(p) === 'plaster').map(inHouse));
  assert.ok(Math.abs(box.max.x - 3.5) < 0.6 && Math.abs(box.max.z - 2.5) < 0.6, box.max.toArray().join());
  const top = Math.max(...house.pieces.map((p) => inHouse(p).y));
  assert.ok(top > 4.5 && top < 7, `${top}`);
  const wanted = new THREE.Color('#d9743a').getHSL({});
  for (const p of house.pieces.filter((q) => nameOf(q) === 'tiles')) assert.ok(Math.abs(p.home.color.getHSL({}).h - wanted.h) < 0.02);
});

test('nothing of a garden house hangs in the air', () => {
  for (const p of house.pieces) {
    const near = Math.min(...house.pieces.filter((q) => q !== p).map((q) => q.home.position.distanceTo(p.home.position)));
    assert.ok(near < 1.1, `${inHouse(p).toArray().map((v) => v.toFixed(1))} is ${near.toFixed(2)} m from the next`);
  }
});

test('no beam of a garden house stands in front of a window or the door', () => {
  const posts = house.pieces.filter((p) => p.scale.y > 1 && nameOf(p) === 'wood').map(inHouse);
  const openings = house.pieces.filter((p) => p.isWindow || (nameOf(p) === 'wood' && p.scale.x > 0.9 && p.scale.y > 0.8)).filter((p) => inHouse(p).y < 2);
  assert.ok(posts.length > 10 && openings.length >= 10);
  for (const o of openings.map(inHouse)) for (const p of posts) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 0.55, `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
});
