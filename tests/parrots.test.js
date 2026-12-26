import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ignite, loosen } from '../src/debris.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, pondAt } from '../src/ground.js';
import { createPiece } from '../src/debris.js';
import { COUNT, createParrots, perchesOf } from '../src/parrots.js';
import { villageSites } from '../src/villages.js';

const sites = [...forestSites(), ...villageSites()];
const wind = { time: 0, storm: new THREE.Vector4() };
const start = new THREE.Vector3(0, groundHeight(0, 8), 8);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function setup() {
  const lying = [];
  const parrots = createParrots(sites, lying);
  const now = { feet: start.clone(), speed: 0, velocity: new THREE.Vector3(), wind, isInAir: false, isRough: false };
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 30) { parrots.update(1 / 30, now); each(t); }
  };
  run(0.1);
  const middle = (flock) => flock.birds.reduce((sum, b) => sum.add(b.position), new THREE.Vector3()).divideScalar(flock.birds.length);
  // Puts her beside a bird, as somebody who comes that fast
  const comeTo = (bird, distance, speed) => {
    now.feet.copy(bird.position).setX(bird.position.x + distance);
    now.speed = speed;
  };
  const calm = () => parrots.flocks.forEach((flock) => { flock.stayFor = flock.daresIn = Infinity; });
  calm();
  return { parrots, lying, now, run, middle, comeTo, calm };
}

test('about 35 parrots of five kinds sit near her when the game begins, in flocks of 3 to 7', () => {
  const { parrots, now } = setup();
  assert.equal(parrots.birds.length, COUNT);
  assert.ok(COUNT >= 32 && COUNT <= 38);
  assert.equal(new Set(parrots.birds.map((b) => b.kind)).size, 5);
  for (const { birds } of parrots.flocks) {
    assert.ok(birds.length >= 3 && birds.length <= 7);
    for (const bird of birds) {
      assert.ok(!bird.isFlying && flat(bird.position, now.feet) < 100);
      assert.ok(bird.position.y > groundHeight(bird.position.x, bird.position.z) + 1.5, 'on a tree or roof');
    }
  }
});

test('no two sit in the same place', () => {
  const { parrots } = setup();
  parrots.birds.forEach((a, i) => parrots.birds.slice(i + 1).forEach((b) => assert.ok(a.position.distanceTo(b.position) > 0.4)));
});

test('a flock flies up when she walks within 6 m or runs within 12 m, not before and not when she stands', () => {
  for (const [distance, speed, isUp] of [[5, 6, true], [9, 6, false], [9, 11, true], [16, 11, false], [3, 0, false]]) {
    const { parrots, run, comeTo } = setup();
    const [flock] = parrots.flocks;
    const bird = flock.birds.reduce((best, b) => (b.position.x > best.position.x ? b : best));
    comeTo(bird, distance, speed);
    run(0.6);
    assert.equal(flock.birds.every((b) => b.isFlying), isUp, `${distance} m, ${speed} m/s`);
  }
});

test('magic frightens every flock within 40 m', () => {
  const { parrots, now, run, middle } = setup();
  const [flock] = parrots.flocks;
  parrots.frighten(middle(flock).add(new THREE.Vector3(60, 0, 0)), now.feet);
  run(0.6);
  assert.ok(flock.birds.every((b) => !b.isFlying));
  parrots.frighten(middle(flock).add(new THREE.Vector3(35, 0, 0)), now.feet);
  run(0.6);
  assert.ok(flock.birds.every((b) => b.isFlying));
});

test('frightened they circle, settle 40 to 80 m away and sit still again, never in water', () => {
  for (let round = 0; round < 3; round++) {
    const { parrots, now, run, middle, calm } = setup();
    const from = parrots.flocks.map(middle);
    parrots.flocks.forEach((flock, i) => parrots.frighten(from[i], now.feet));
    const lost = new Set(); // 170 m away from her they are fetched back, and settle somewhere else
    let highest = 0;
    run(35, () => { parrots.flocks.forEach((flock) => flat(middle(flock), now.feet) > 155 && lost.add(flock)); calm(); highest = Math.max(highest, ...parrots.birds.map((b) => b.position.y - groundHeight(b.position.x, b.position.z))); });
    assert.ok(highest > 10 && highest < 45, `${highest} m high`);
    parrots.flocks.forEach((flock, i) => {
      assert.ok(flock.birds.every((b) => !b.isFlying), `${flock.kind} sits`);
      const far = flat(middle(flock), from[i]);
      assert.ok(lost.has(flock) || (far > 18 && far < 145), `${far} m away`);
      for (const { position } of flock.birds) assert.ok(!pondAt(position.x, position.z) || position.y > groundHeight(position.x, position.z) + 2);
    });
  }
});

test('they fly smoothly: never faster than 13 m/s, never through the ground', () => {
  const { parrots, now, run, middle } = setup();
  parrots.flocks.forEach((flock) => parrots.frighten(middle(flock), now.feet));
  const before = parrots.birds.map((b) => b.position.clone());
  run(25, () => parrots.birds.forEach((b, i) => {
    const isFetched = flat(before[i], now.feet) > 155; // a flock that got lost, 170 m away, comes back from another side
    assert.ok(isFetched || b.position.distanceTo(before[i]) < 13 / 30 + 0.02, `${b.position.distanceTo(before[i]) * 30} m/s`);
    assert.ok(b.position.y > groundHeight(b.position.x, b.position.z));
    before[i].copy(b.position);
  }));
});

test('they leave a tree that burns or falls, and settle on none that does', () => {
  const { parrots, run } = setup();
  const flock = parrots.flocks.find(({ birds }) => birds[0].perch.site.look);
  const { site, part } = flock.birds[0].perch;
  Object.assign(site, { isAwake: true, structure: site.create() });
  run(0.5);
  assert.ok(!flock.isFlying, 'an awake tree is no danger');
  ignite(site.structure.pieces[part]);
  run(0.6);
  assert.ok(flock.birds.every((b) => b.isFlying));
  loosen(site.structure.pieces[part], new THREE.Vector3());
  run(30);
  assert.ok(flock.birds.every((b) => b.perch.site !== site));
  Object.assign(site, { isAwake: false, structure: null });
});

test('a flock that she left behind comes flying to her', () => {
  const { parrots, now, run } = setup();
  now.feet.set(300, groundHeight(300, -200), -200);
  run(45);
  for (const bird of parrots.birds) assert.ok(flat(bird.position, now.feet) < 130, `${flat(bird.position, now.feet)}`);
});

test('after a while they move to another tree by themselves', () => {
  const { parrots, run } = setup();
  const [flock] = parrots.flocks;
  const { site } = flock.birds[0].perch;
  flock.stayFor = 1;
  run(3);
  run(22, () => { flock.stayFor = Infinity; });
  assert.notEqual(flock.birds[0].perch.site, site);
  assert.ok(flock.birds.every((b) => !b.isFlying));
});

test('roofs have places on their ridge, trees on their crown', () => {
  const house = sites.find((s) => s.isBuilding);
  for (const { position } of perchesOf(house)) assert.ok(position.y > house.y + 3);
  const tree = sites.find((s) => s.look === 'oak');
  const perches = perchesOf(tree);
  assert.ok(perches.length >= 3);
  for (const { position } of perches) assert.ok(position.y > tree.y + tree.height * 0.5 && position.y < tree.y + tree.height * 1.15);
});

test('while they sit they look around, preen, call and hop, and each time sit still again', () => {
  const { parrots, run } = setup();
  const seen = new Set();
  const places = new Map();
  run(60, () => {
    for (const bird of parrots.birds) {
      seen.add(bird.habit.name);
      if (!places.has(bird)) places.set(bird, new Set());
      places.get(bird).add(bird.perch);
      assert.ok(!bird.isFlying);
    }
  });
  for (const name of ['rest', 'look', 'preen', 'call', 'hop']) assert.ok(seen.has(name), name);
  assert.ok([...places.values()].some((own) => own.size > 1), 'some hopped');
  run(20);
  parrots.birds.forEach((a, i) => parrots.birds.slice(i + 1).forEach((b) => assert.ok(a.perch.position.distanceTo(b.perch.position) > 0.4)));
});

test('nobody hops to where a bird of another flock sits', () => {
  const { parrots, run } = setup();
  const far = (a, b) => a.position.distanceTo(b.position);
  // A free place that a bird can reach with one hop
  const seatFor = (flock) => flock.birds.flatMap((bird) => perchesOf(bird.perch.site).filter((perch) => far(perch, bird.perch) < 2.5 && flock.birds.every((b) => far(b.perch, perch) > 0.7)))[0];
  const flock = parrots.flocks.find(seatFor);
  const seat = seatFor(flock);
  const [guest] = parrots.flocks.find((other) => other !== flock).birds;
  run(120, () => {
    guest.perch = seat; // stays there
    for (const bird of flock.birds) assert.ok(far(bird.perch, seat) > 0.4);
  });
});

test('some fly down to fallen fruit, peck, and go back to their tree', () => {
  const { parrots, lying, now, run, middle } = setup();
  const flock = parrots.flocks.find((f) => {
    const m = middle(f);
    return !pondAt(m.x + 8, m.z) && flat(m, now.feet) > 25;
  });
  const m = middle(flock);
  const piece = createPiece({ shape: 'fruit', position: new THREE.Vector3(m.x + 8, groundHeight(m.x + 8, m.z) + 0.15, m.z), scale: new THREE.Vector3(0.3, 0.3, 0.3), color: 'red', burns: true });
  piece.state = 'resting';
  lying.push({ kind: 'fruit', center: piece.position, pieces: [piece] });
  let hasPecked = false;
  run(60, () => { hasPecked ||= parrots.birds.some((b) => b.isEating && !b.isFlying && b.clip === 'Peck' && flat(b.position, piece.position) < 1); });
  assert.ok(hasPecked);
  lying.length = 0;
  run(15);
  assert.ok(parrots.birds.every((b) => b.perch.site && !b.isFlying && !b.isEating));
});

test('when she stands still for a while a flock lands close to her, and flies up when she walks', () => {
  const { parrots, now, run } = setup();
  const near = () => parrots.birds.filter((b) => !b.isFlying && flat(b.position, now.feet) < 8 && b.position.y < now.feet.y + 1.5);
  now.feet.set(-20, groundHeight(-20, 40), 40);
  run(6);
  assert.equal(near().length, 0);
  parrots.flocks.forEach((flock) => { flock.daresIn = 0; });
  for (let i = 0; i < 45 && near().length < 3; i++) run(1);
  assert.ok(near().length >= 3, `${near().length} came`);
  now.speed = 6;
  now.velocity.set(6, 0, 0);
  run(1);
  assert.equal(near().length, 0);
});

test('a flock flies beside her for a few seconds when she flies slowly', () => {
  const { parrots, now, run } = setup();
  parrots.flocks.forEach((flock) => { flock.daresIn = 0; });
  now.isInAir = true;
  now.speed = 9;
  now.velocity.set(9, 0, 0);
  now.feet.y += 14;
  let closest = Infinity;
  const fly = () => { now.feet.x += 9 / 30; };
  run(9, (t) => {
    fly();
    if (t > 5) closest = Math.min(closest, ...parrots.flocks.map(({ birds }) => Math.max(...birds.map((b) => b.position.distanceTo(now.feet)))));
  });
  assert.ok(closest < 14, `${closest} m`);
  parrots.flocks.forEach((flock) => { flock.daresIn = Infinity; });
  run(12, fly);
  assert.ok(parrots.flocks.every((flock) => flock.besideFor <= 0));
});

test('at night and in rain a flock sits close together, by day it spreads again', () => {
  const { parrots, now, run, calm } = setup();
  const width = ({ birds }) => Math.max(...birds.flatMap((a) => birds.map((b) => a.position.distanceTo(b.position))));
  now.isRough = true;
  run(20, calm);
  const huddled = parrots.flocks.filter((flock) => flock.birds.every((b) => !b.isFlying) && width(flock) < 3.6);
  assert.ok(huddled.length >= 6, `${huddled.length} flocks`);
  now.isRough = false;
  run(25, calm);
  assert.ok(parrots.flocks.every((flock) => !flock.isHuddled));
  assert.ok(parrots.flocks.reduce((sum, flock) => sum + width(flock), 0) / 7 > 3);
});
