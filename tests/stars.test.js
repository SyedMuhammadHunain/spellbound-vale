import test from 'node:test';
import assert from 'node:assert/strict';
import { BAND, KINDS, paintBand, placeStars } from '../src/stars.js';

const stars = placeStars();
const of = (kind) => stars.filter((star) => star.kind === kind);
const between = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

test('there are four kinds of stars, and each one is told apart by size and number', () => {
  assert.deepEqual(Object.keys(KINDS), ['tiny', 'ray', 'great', 'cluster']);
  assert.ok(of('tiny').length > 1500);
  assert.ok(of('ray').length > 150 && of('ray').length < of('tiny').length / 5);
  assert.ok(of('great').length >= 8 && of('great').length <= 24, 'only a few great ones');
  const least = (kind) => Math.min(...of(kind).map(({ size }) => size));
  const most = (kind) => Math.max(...of(kind).map(({ size }) => size));
  assert.ok(most('tiny') * 2 < least('ray') && most('ray') * 1.3 < least('great'));
  assert.equal(new Set(of('ray').map(({ color }) => color)).size, 4, 'white, blue, gold and rose');
});

test('the stars of a cluster stand close together, and the clusters far from each other', () => {
  const groups = Object.values(Object.groupBy(of('cluster'), ({ group }) => group));
  assert.ok(groups.length >= 5);
  for (const group of groups) {
    assert.ok(group.length >= 7);
    for (const star of group) assert.ok(between(star.at, group[0].at) > Math.cos(0.12), 'within a few degrees');
  }
  for (const a of groups) for (const b of groups) if (a !== b) assert.ok(between(a[0].at, b[0].at) < Math.cos(0.3));
});

test('the sky has stars everywhere, more of them in the band, and it is the same at every start', () => {
  const inBand = of('tiny').filter(({ at }) => Math.abs(between(at, BAND.normal)) < 0.17).length;
  assert.ok(inBand > of('tiny').length * 0.35, `${inBand} in the band, which is a sixth of the sky`);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) assert.ok(of('ray').filter(({ at }) => at.x * x > 0 && at.z * z > 0).length > 20);
  for (const { at } of stars) assert.ok(Math.abs(Math.hypot(at.x, at.y, at.z) - 1) < 1e-6);
  assert.deepEqual(placeStars()[100], stars[100]);
});

test('the band has clear tones of blue and violet and dark gaps, and ends softly at both sides', () => {
  const [wide, high] = [256, 64];
  const data = paintBand(wide, high);
  const at = (i, j) => data.slice((j * wide + i) * 4, (j * wide + i) * 4 + 3);
  const light = ([r, g, b]) => (r + g + b) / 3;
  for (let i = 0; i < wide; i++) for (const j of [0, high - 1]) assert.ok(light(at(i, j)) < 6, `an edge at ${i}, ${j}`);
  const unlike = (a, b) => Array.from({ length: high }, (_, j) => Math.abs(light(at(a, j)) - light(at(b, j)))).reduce((x, y) => x + y) / high;
  assert.ok(unlike(0, wide - 1) < unlike(0, wide / 2) * 0.4, 'both ends meet');
  const middle = Array.from({ length: wide }, (_, i) => light(at(i, high / 2)));
  assert.ok(Math.max(...middle) > 110, 'bright');
  assert.ok(middle.filter((value) => value < Math.max(...middle) * 0.45).length > wide * 0.04, 'dark gaps');
  let [blue, violet] = [0, 0];
  for (let n = 0; n < data.length; n += 4) {
    if (data[n + 2] < 50) continue;
    assert.ok(data[n + 2] >= data[n], 'never red');
    if (data[n] > data[n + 1] * 1.1) violet++;
    else blue++;
  }
  assert.ok(blue > 500 && violet > 500, `${blue} ${violet}`);
});
