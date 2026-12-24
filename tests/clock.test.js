import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTownLife, hourAt } from '../src/clock.js';
import { createDay, DAY_LENGTH, NIGHT_FROM } from '../src/day.js';
import { explode, isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { groundHeight, riverAt } from '../src/ground.js';
import { motionOf, updateMotion } from '../src/motion.js';
import { createPhysics } from '../src/physics.js';
import { cut } from '../src/slash.js';
import { townSites } from '../src/town.js';

const NOON = NIGHT_FROM / 2;
const FAR = new THREE.Vector3(0, 0, 0);
const CALM = { x: 0, y: 0, z: 0, w: 0 };
const siteFor = (kind) => townSites().find((s) => s.kind === kind);

function setup(kind, isAwake = true) {
  const site = siteFor(kind);
  if (isAwake) Object.assign(site, { isAwake: true, structure: site.create() });
  const life = createTownLife([site]);
  const play = (seconds, now = {}) => {
    for (let t = 0; t < seconds; t += 0.05) {
      if (site.isAwake) updateStructures([site.structure], 0.05, () => {});
      life.update(0.05, { clock: NOON, feet: FAR, storm: CALM, ...now });
      updateMotion([site], 0.05);
    }
  };
  play(6);
  return { site, life, play };
}

// Where the end of a hand points, seen from outside: 0 is up, a quarter turn is to the right
function handAt(site, name) {
  const { at, axis } = site.axes[name];
  const up = new THREE.Vector3(site.x, site.y, site.z).add(new THREE.Vector3(...at).applyAxisAngle(new THREE.Vector3(0, 1, 0), site.turn));
  const tip = up.clone().add(new THREE.Vector3(0, 1, 0)).applyMatrix4(motionOf(site, name)).sub(up);
  const right = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(...axis).applyAxisAngle(new THREE.Vector3(0, 1, 0), site.turn));
  return (Math.atan2(tip.dot(right), tip.y) / (Math.PI * 2) + 1) % 1;
}
const isAt = (a, b) => Math.abs(((a - b + 1.5) % 1) - 0.5) < 0.01;

test('sunrise is 6, noon is 12, sunset is 18, and the night has 12 hours too', () => {
  assert.equal(hourAt(0), 6);
  assert.equal(hourAt(NOON), 12);
  assert.equal(hourAt(NIGHT_FROM), 18);
  assert.equal(hourAt((NIGHT_FROM + DAY_LENGTH) / 2), 0);
  assert.ok(Math.abs(hourAt(DAY_LENGTH - 0.01) - 6) < 0.01);
  assert.equal(hourAt(createDay().clock), 12);
});

test('all four faces show the time, and the hands go round to the right', () => {
  const { site, play } = setup('clockTower');
  for (const [hour, long, short] of [[12, 0, 0], [15, 0, 0.25], [9, 0, 0.75], [7.5, 0.5, 0.625]]) {
    play(0.1, { clock: ((hour - 6) / 12) * NIGHT_FROM });
    for (let face = 0; face < 4; face++) {
      assert.ok(isAt(handAt(site, `minute${face}`), long), `long hand at ${hour}: ${handAt(site, `minute${face}`)}`);
      assert.ok(isAt(handAt(site, `hour${face}`), short), `short hand at ${hour}: ${handAt(site, `hour${face}`)}`);
    }
  }
});

test('a blast near the tower swings the bell and spins the hands; then they find the time again', () => {
  for (const isAwake of [true, false]) {
    const { site, life, play } = setup('clockTower', isAwake);
    life.hit(new THREE.Vector3(site.x + 9, site.y + 1, site.z), 5);
    const [angles, hands] = [[], []];
    for (let i = 0; i < 60; i++) { play(0.05); angles.push(site.angles.bell); hands.push(handAt(site, 'hour0')); }
    assert.ok(Math.max(...angles) > 0.4 && Math.min(...angles) < -0.3, `${Math.max(...angles)}`);
    assert.ok(hands.some((h) => isAt(h, 0.5)), 'the short hand did not go round');
    play(25);
    assert.ok(Math.abs(site.angles.bell) < 0.01 && isAt(handAt(site, 'hour0'), 0) && isAt(handAt(site, 'minute0'), 0));
    life.hit(new THREE.Vector3(site.x + 40, site.y, site.z), 5);
    play(0.5);
    assert.ok(Math.abs(site.angles.bell) < 0.01, 'a blast far away is not felt');
  }
});

test('broken the clock stands still; healed it finds the time', () => {
  const { site, play } = setup('clockTower');
  explode([site.structure], new THREE.Vector3(site.x, site.y + 14, site.z + 3), 3, 8, false);
  assert.ok(isDamaged(site.structure));
  play(1, { clock: 100 });
  const still = site.structure.pieces.filter((p) => p.moves && p.state === 'solid').map((p) => p.position.clone());
  play(1, { clock: 200 });
  site.structure.pieces.filter((p) => p.moves && p.state === 'solid').forEach((p, i) => assert.ok(p.position.distanceTo(still[i]) < 1e-6));
  rebuild(site.structure);
  play(20);
  assert.ok(!isDamaged(site.structure) && isAt(handAt(site, 'hour2'), 0));
});

test('cut through at its foot the tower falls, and heals to the same place', () => {
  const site = siteFor('clockTower');
  const structure = site.create();
  const physics = createPhysics([structure]);
  const eyes = new THREE.Vector3(site.x, site.y + 1.6, site.z + 9);
  physics.update(1 / 60);
  assert.ok(cut([structure], eyes, new THREE.Vector3(site.x - 5, site.y + 1.6, site.z), new THREE.Vector3(site.x + 5, site.y + 1.9, site.z)).length > 3);
  let time = 0;
  for (; time < 14; time += 1 / 60) { updateStructures([structure], 1 / 60, () => {}); physics.update(1 / 60); }
  const top = Math.max(...structure.pieces.map((p) => p.position.y)) - site.y;
  assert.ok(top < 14, `still ${top} m high`);
  rebuild(structure);
  for (let t = 0; t < 15; t += 0.05) { updateStructures([structure], 0.05, () => {}); physics.update(0.05); }
  assert.ok(structure.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6));
});

test('the wheel stands in the quick water beside the mill, turns with the stream, and only it touches the water', () => {
  const site = siteFor('waterWheel');
  const water = riverAt(site.x, site.z);
  assert.ok(water.off < water.half && Math.hypot(water.flow.x, water.flow.z) > 2, `${Math.hypot(water.flow.x, water.flow.z)} m/s`);
  const mill = siteFor('mill');
  assert.ok(Math.hypot(site.x - mill.x, site.z - mill.z) < 5.5);
  const paddles = site.create().pieces.filter((p) => p.moves).map((p) => p.position);
  assert.ok(Math.min(...paddles.map((p) => p.y)) < water.height - 0.1 && Math.min(...paddles.map((p) => p.y)) > groundHeight(site.x, site.z) - 0.2);
  // The lowest paddle goes the way of the water
  const { play } = setup('waterWheel');
  const low = new THREE.Vector3(site.x, site.y - 1.6, site.z);
  site.angles = { wheel: 0.05 };
  const moved = low.clone().applyMatrix4(motionOf(site, 'wheel')).sub(low);
  assert.ok(moved.x * water.flow.x + moved.z * water.flow.z > 0);
  play(1);
});

test('magic hurries the wheel, her nearness a little; then it slows down. Broken it stands, healed it goes on', () => {
  const drops = [];
  const site = siteFor('waterWheel');
  Object.assign(site, { isAwake: true, structure: site.create() });
  const life = createTownLife([site], { onSpray: (...drop) => drops.push(drop) });
  const [wheel] = life.lives;
  const play = (seconds, feet = FAR, storm = CALM) => { for (let t = 0; t < seconds; t += 0.05) { updateStructures([site.structure], 0.05, () => {}); life.update(0.05, { clock: 0, feet, storm }); updateMotion([site], 0.05); } };
  play(4);
  const calm = wheel.pace;
  assert.ok(calm > 0.4 && calm < 0.9 && drops.length === 0, 'nobody sees it from far away');
  const near = new THREE.Vector3(site.x + 4, site.y, site.z);
  play(4, near);
  assert.ok(wheel.pace > calm * 1.3 && drops.length > 5);
  life.hit(new THREE.Vector3(site.x + 3, site.y, site.z), 4);
  play(1);
  assert.ok(wheel.pace > calm * 4, `${wheel.pace}`);
  play(20);
  assert.ok(wheel.pace < calm * 1.1);
  play(2, FAR, { x: site.x + 2, y: site.z, z: 0, w: 1 });
  assert.ok(wheel.pace > calm * 3, 'the wind spell drives it');
  explode([site.structure], new THREE.Vector3(site.x, site.y, site.z), 1.5, 6, false);
  play(1);
  assert.equal(wheel.pace, 0);
  rebuild(site.structure);
  play(18);
  assert.ok(!isDamaged(site.structure) && Math.abs(wheel.pace - calm) < 0.1);
});

test('the forge burns until it is broken, and flares up after a blast', () => {
  const flames = [];
  const site = siteFor('smithy');
  Object.assign(site, { isAwake: true, structure: site.create() });
  const life = createTownLife([site], { onFlame: (point) => flames.push(point.clone()) });
  const play = (seconds) => { for (let t = 0; t < seconds; t += 0.05) life.update(0.05, { clock: 0, feet: site, storm: CALM }); };
  play(3);
  const calm = flames.length;
  const glow = site.structure.pieces.filter((p) => p.isWindow);
  assert.ok(calm > 10 && glow.some((p) => p.position.distanceTo(flames[0]) < 0.7), 'the flames are not over the coals');
  life.hit(flames[0].clone(), 1);
  play(2);
  assert.ok(flames.length - calm > calm);
  explode([site.structure], flames[0], 2, 6, false);
  const { length } = flames;
  play(3);
  assert.equal(flames.length, length);
});

test('the fountain rises when she comes near, and shoots up after a blast', () => {
  const [drops, jets] = [[], []];
  const site = siteFor('fountain');
  Object.assign(site, { isAwake: true, structure: site.create() });
  const life = createTownLife([site], { onDrop: (point, force) => drops.push(force), onShoot: (point) => jets.push(point) });
  const play = (seconds, x) => { for (let t = 0; t < seconds; t += 0.05) life.update(0.05, { clock: 0, feet: { x: site.x + x, y: site.y, z: site.z }, storm: CALM }); return drops.at(-1); };
  const calm = play(4, 30);
  assert.ok(play(4, 3) > calm * 1.6);
  life.hit(new THREE.Vector3(site.x + 2, site.y + 1, site.z), 3);
  assert.equal(jets.length, 1);
  assert.ok(play(0.3, 30) > calm * 2.5);
  assert.ok(play(15, 30) < calm * 1.05);
  explode([site.structure], new THREE.Vector3(site.x, site.y + 1, site.z), 2, 6, false);
  const { length } = drops;
  play(2, 3);
  assert.equal(drops.length, length, 'a broken one is dry');
});

test('signs sway a little, swing hard after a blast and in the wind spell, and come to rest', () => {
  const site = siteFor('sign');
  const life = createTownLife([site]);
  const most = (seconds, storm = CALM) => { let far = 0; for (let t = 0; t < seconds; t += 0.05) { life.update(0.05, { clock: 0, feet: FAR, storm }); far = Math.max(far, Math.abs(site.angles.board)); } return far; };
  const calm = most(10);
  assert.ok(calm > 0.02 && calm < 0.2, `${calm}`);
  life.hit(new THREE.Vector3(site.x + Math.sin(site.turn) * 3, site.y + 2, site.z + Math.cos(site.turn) * 3), 4);
  assert.ok(most(2) > 0.7);
  most(12);
  assert.ok(most(5) < 0.2);
  assert.ok(most(4, { x: site.x + 2, y: site.z, z: 0, w: 1 }) > 0.6);
});
