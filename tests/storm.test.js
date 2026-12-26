import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { canalSites } from '../src/canal.js';
import { createDay } from '../src/day.js';
import { isDamaged, updateStructures } from '../src/debris.js';
import { createEffects } from '../src/effects.js';
import { fieldSites } from '../src/field-things.js';
import { forestSites } from '../src/forest.js';
import { groundHeight } from '../src/ground.js';
import { shapeBolt } from '../src/lightning.js';
import { createSleepers } from '../src/sleepers.js';
import { createThunder, darkness, FADES_IN, GROWS_IN, stormCurve, stormIn } from '../src/storm.js';
import { boltHigh, BRANCHES, createStrikePlaces, createStrikes } from '../src/storm-strikes.js';
import { looks } from '../src/trees.js';
import { villageSites } from '../src/villages.js';

const STEP = 0.05;
const run = (day, seconds, seen = () => {}) => { for (let t = 0; t < seconds; t += STEP) { day.update(STEP); seen(); } };
const press = (day, name) => { do day.nextWeather(); while (day.weather !== name); };

test('a storm grows in 4 soft steps, from nothing to full', () => {
  assert.deepEqual([stormCurve(0), stormCurve(1)], [0, 1]);
  let rests = 0;
  let isResting = true;
  for (let t = 0.002; t <= 1; t += 0.002) {
    const step = stormCurve(t) - stormCurve(t - 0.002);
    assert.ok(step >= 0 && step < 0.01, `${t}: ${step}`);
    if (step < 1e-6 && !isResting) rests++;
    isResting = step < 1e-6;
  }
  assert.equal(rests, 4);
});

test('about every second rain has a storm, which ends before the rain', () => {
  assert.equal(stormIn(200), null);
  let storms = 0;
  for (let lasts = 180; lasts <= 300; lasts++) {
    const storm = stormIn(lasts);
    if (!storm) continue;
    storms++;
    const full = storm.until - storm.from - GROWS_IN;
    assert.ok(storm.from >= 30 && full >= 59 && full <= 121, `${lasts}: full for ${full}`);
    assert.ok(storm.until + FADES_IN < lasts);
  }
  assert.ok(storms > 50 && storms < 70);
});

test('after the key a storm takes a minute to grow, stays 3 minutes, and dies down to rain before it clears', () => {
  const day = createDay();
  const { look } = day;
  press(day, 'storm');
  run(day, 8);
  assert.ok(look.storm > 0.03, 'it begins at once');
  run(day, 22);
  assert.ok(look.storm > 0.3 && look.storm < 0.7, `${look.storm}`);
  run(day, 31);
  assert.equal(look.storm, 1);
  run(day, 118);
  assert.equal(day.weather, 'storm');
  let fromFull = 0;
  while (day.weather === 'storm') run(day, 1);
  assert.equal(day.weather, 'rain');
  while (look.storm > 0) { run(day, 1); fromFull++; }
  assert.ok(fromFull > 40 && fromFull < 60, `${fromFull}`);
  assert.equal(look.rain, 1, 'it still rains');
  run(day, 40);
  assert.equal(day.weather, 'clear');
});

test('the storm is never stronger than the rain, and there is none in other weather', () => {
  const day = createDay();
  for (let i = 0; i < 12; i++) {
    day.nextWeather();
    run(day, 13 + i * 9, () => assert.ok(day.look.storm <= day.look.rain && day.look.storm >= 0));
    if (!['rain', 'storm'].includes(day.weather)) { run(day, 16); assert.equal(day.look.storm, 0, day.weather); }
  }
});

test('storms come by themselves, inside of rain', () => {
  const day = createDay();
  let [rains, storms, before, most] = [0, 0, 'clear', 0];
  for (let t = 0; t < 60 * 3600; t++) { // about 165 rains: with fewer, luck alone goes over the bounds
    day.update(1);
    assert.notEqual(day.weather, 'storm');
    if (day.weather === 'rain' && before !== 'rain') { rains++; most = 0; }
    if (day.weather === 'rain') most = Math.max(most, day.look.storm);
    if (day.weather !== 'rain' && before === 'rain' && most > 0) { storms++; assert.equal(most, 1); }
    before = day.weather;
  }
  assert.ok(storms / rains > 0.3 && storms / rains < 0.7, `${storms} of ${rains}`);
});

test('the key goes on to snow when a storm has come by itself', () => {
  for (let i = 0; i < 400; i++) {
    const day = createDay();
    day.nextWeather();
    for (let t = 0; t < 120; t++) day.update(1);
    if (day.look.storm < 1) continue;
    assert.equal(day.nextWeather(), 'snow');
    return;
  }
  assert.fail('no storm came');
});

test('puddles get wider in a storm and shrink slowly; snow brings a light wind', () => {
  const day = createDay();
  const { look } = day;
  press(day, 'storm');
  run(day, 140);
  assert.ok(look.flood > 0.9 && look.wind === 1, `${look.flood}`);
  press(day, 'snow');
  run(day, 60);
  assert.ok(look.flood > 0.3 && look.flood < 0.7);
  assert.ok(look.wind > 0.2 && look.wind < 0.4);
});

const FULL = { storm: 1, night: 0 };
const watch = (seconds, now, mayFlash = () => true) => {
  const thunder = createThunder();
  const seen = { flashes: [], bolts: [], most: 0, steepest: 0 };
  let before = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const bolt = thunder.update(1 / 60, now, () => { const may = mayFlash(t); if (may) seen.flashes.push(t); return may; });
    if (bolt) seen.bolts.push(t);
    seen.most = Math.max(seen.most, thunder.power);
    seen.steepest = Math.max(seen.steepest, before - thunder.power);
    before = thunder.power;
  }
  return seen;
};

test('flashes never flicker: at most 2 in a row, half a second apart, then 6 seconds of calm', () => {
  const { flashes, bolts, most, steepest } = watch(3600, FULL);
  assert.ok(flashes.length > 300, `${flashes.length}`);
  let row = 1;
  for (let i = 1; i < flashes.length; i++) {
    const gap = flashes[i] - flashes[i - 1];
    if (gap < 5.9) { row++; assert.ok(gap >= 0.49, `${gap}`); } else row = 1;
    assert.ok(row <= 2);
  }
  const gaps = bolts.slice(1).map((t, i) => t - bolts[i]);
  assert.ok(gaps.every((gap) => gap >= 19.9 && gap < 60), `${Math.min(...gaps)} ${Math.max(...gaps)}`);
  assert.ok(most <= 1 && steepest < 0.045, `soft fade: ${steepest}`);
  assert.ok(watch(600, { storm: 1, night: 1 }).most <= 0.6, 'weaker at night');
});

test('no lightning in a weak storm, in plain rain or in snow', () => {
  for (const storm of [0, 0.25, 0.4]) assert.deepEqual(watch(300, { storm, night: 0 }).flashes, []);
});

test('the spell and the storm together never flash more than 3 times in a second', () => {
  globalThis.innerHeight = 720;
  const effects = createEffects(new THREE.Scene());
  const thunder = createThunder();
  const all = [];
  const [sky, target] = [new THREE.Vector3(5, 60, -4), new THREE.Vector3(0, 2, 0)];
  for (let i = 0; i < 60 * 300; i++) {
    if (i % 24 === 0) { if (effects.lightning(sky, target, [], [])) all.push(i / 60); } // the spell, much faster than it can be cast
    thunder.update(1 / 60, FULL, () => { const may = effects.mayFlash(); if (may) all.push(i / 60); return may; });
    effects.update(1 / 60);
  }
  for (const time of all) assert.ok(all.filter((t) => t >= time && t < time + 0.999).length <= 3);
});

const trees = forestSites().filter((site) => !looks[site.look].isStone);
const buildings = [...villageSites(), ...canalSites(), ...fieldSites()];
const nearestTo = ({ x, y, z }, sky, eyes) => new THREE.Line3(sky, new THREE.Vector3(x, y, z)).closestPointToPoint(eyes, true, new THREE.Vector3()).distanceTo(eyes);

test('10,000 bolts: none near her, on foot or in the air, and none near a building, well, bridge or boat', () => {
  const findPlace = createStrikePlaces(trees, buildings);
  const feet = new THREE.Vector3();
  let [found, atTrees, near, high] = [0, 0, Infinity, 0];
  for (let i = 0; i < 10000; i++) {
    const [x, z] = [(Math.random() - 0.5) * 900, (Math.random() - 0.5) * 900];
    feet.set(x, groundHeight(x, z) + (i % 3 === 0 ? Math.random() * 120 : 1.6), z);
    const place = findPlace(feet, Math.random() * 6.28);
    if (!place) continue;
    found++;
    if (place.site) atTrees++;
    const { point, sky } = place;
    const far = nearestTo(point, sky, feet);
    near = Math.min(near, far - BRANCHES * (sky.y - point.y));
    if (point.y > 15) high++;
    for (const b of buildings) assert.ok(Math.hypot(b.x - point.x, b.z - point.z) > 20 + b.reach, b.kind);
    assert.ok(Math.hypot(point.x - feet.x, point.z - feet.z) <= 300.1);
  }
  assert.ok(found > 9000, `${found}`);
  assert.ok(near > 12, `${near}`);
  assert.ok(atTrees > found * 0.25 && atTrees < found * 0.8 && high > 100, `${atTrees} ${high}`);
});

test('no branch of a bolt reaches further than reckoned', () => {
  const [sky, target] = [new THREE.Vector3(8, boltHigh(0), 3), new THREE.Vector3()];
  const line = new THREE.Line3(sky, target);
  const out = new THREE.Vector3();
  for (let i = 0; i < 300; i++) {
    for (const { to } of shapeBolt(sky, target).pieces) assert.ok(line.closestPointToPoint(to, true, out).distanceTo(to) < BRANCHES * boltHigh(0), `${out.distanceTo(to)}`);
  }
});

test('a struck tree breaks and burns, she is not pushed, and it grows back when she is far away; at most 8', () => {
  const sites = trees.filter((site) => site.height > 8).slice(0, 30);
  const structures = [];
  const sleepers = createSleepers(structures, sites);
  const done = [];
  const strikes = createStrikes({ structures, sleepers, burnPlants() {}, addRings() {}, regrowPlants() {} }, {
    lightning: () => true, explosion() {}, mark: () => [], healMarks() {},
  }, { onStrike: (point) => done.push(point) });
  const far = new THREE.Vector3(3000, 0, 0);
  const strike = (site) => strikes.strike({ site, point: new THREE.Vector3(site.x, site.y + site.height * 0.6, site.z), sky: new THREE.Vector3(site.x, site.y + 70, site.z) }, 0);
  strike(sites[0]);
  const [tree] = structures;
  assert.ok(isDamaged(tree) && tree.pieces.some((p) => p.burning > 0) && done.length === 1);
  const beside = new THREE.Vector3(sites[0].x + 40, 0, sites[0].z);
  const run = (seconds, feet) => { for (let t = 0; t < seconds; t += 0.1) { updateStructures(structures, 0.1, 1); strikes.update(0.1, feet); } };
  run(300, beside);
  assert.ok(isDamaged(tree), 'not while she is near');
  run(3, far);
  assert.ok(!isDamaged(tree), 'it stands again');
  for (const site of sites) if (!site.isAwake) strike(site);
  run(3, far);
  assert.ok(structures.filter(isDamaged).length <= 8, `${structures.filter(isDamaged).length}`);
});

test('what she has broken herself stays broken, also a tree that the storm had struck', () => {
  const [site] = trees.filter((one) => one.height > 8);
  const structures = [];
  const sleepers = createSleepers(structures, [site]);
  const strikes = createStrikes({ structures, sleepers, burnPlants() {}, addRings() {}, regrowPlants() {} }, {
    lightning: () => true, explosion() {}, mark: () => [], healMarks() {},
  }, {});
  strikes.strike({ site, point: new THREE.Vector3(site.x, site.y + site.height * 0.6, site.z), sky: new THREE.Vector3(site.x, 70, site.z) }, 0);
  strikes.touched(new THREE.Vector3(site.x + 1, site.y + 1, site.z), 4);
  for (let t = 0; t < 300; t += 0.1) { updateStructures(structures, 0.1, 1); strikes.update(0.1, new THREE.Vector3(3000, 0, 0)); }
  assert.ok(isDamaged(structures[0]));
});

test('a storm at night knows that it is night, though no star is seen', () => {
  const day = createDay();
  press(day, 'storm');
  run(day, 61);
  assert.ok(darkness(day.look) < 0.1);
  while (day.time !== 'night') { day.nextTime(); run(day, 4.1); }
  press(day, 'storm');
  run(day, 61);
  assert.equal(day.look.storm, 1);
  assert.equal(darkness(day.look), 1);
});
