import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPhysics } from '../src/physics.js';
import { createGirl } from '../src/girl.js';
import { createHouse, createTower } from '../src/buildings.js';
import { createPiece, loosen, pushOf } from '../src/debris.js';
import { createView } from '../src/view.js';
import { groundHeight, HOUSES, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { throughCloth } from './covered.js';
import { loadGirl } from './load-girl.js';

globalThis.addEventListener ??= () => {};
const { createPlayer, THROW_SPEED } = await import('../src/player.js');
const { createCaster } = await import('../src/gestures.js');
const { createSlasher } = await import('../src/slash.js');
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
const gltf = await loadGirl();
const STEP = 1 / 60;

function setup(structures = [], options) {
  const physics = createPhysics(structures, options);
  const camera = new THREE.PerspectiveCamera();
  const player = createPlayer(camera, physics);
  const girl = createGirl(gltf);
  let time = 0;
  const live = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += STEP) {
      player.update(STEP, NO_HAND, (time += STEP));
      const { feet, yaw, pitch, velocity, hand, fall } = player;
      girl.update(STEP, { feet, yaw, pitch, velocity, hand, fall, time, floorAt: groundHeight });
      physics.update(STEP);
      if (each() === false) return;
    }
  };
  const at = (name) => girl.root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const push = (x, y, z) => player.goLimp(physics.addLimpBody(girl.limbs(), new THREE.Vector3(x, y, z)));
  return { physics, player, girl, live, at, push };
}
const above = (p) => p.y - groundHeight(p.x, p.z);

test('a fireball 2 m away throws her, one 10 m away does not', () => {
  const her = new THREE.Vector3(0, 1, 0);
  const fireball = (x) => pushOf(new THREE.Vector3(x, 0.2, 0), 4.2, 11, her); // as in spells.js
  assert.ok(fireball(2).length() > THROW_SPEED);
  assert.ok(fireball(2).x < 0, 'away from it');
  assert.equal(fireball(10).length(), 0);
});

test('a push throws her over, and she lies on the ground', () => {
  const { player, live, at, push } = setup();
  live(0.5);
  const start = player.feet.clone();
  assert.ok(player.isUp);
  push(8, 4, 0);
  assert.ok(!player.isUp);
  live(1.2);
  assert.ok(at('pelvis').x > start.x + 1.5, `flew ${at('pelvis').x - start.x} m`);
  assert.ok(above(at('pelvis')) < 0.6 && above(at('Head')) < 0.8, 'she lies');
  for (const bone of ['pelvis', 'Head', 'hand_l', 'hand_r', 'calf_l', 'foot_r']) assert.ok(above(at(bone)) > -0.12, `${bone} at ${above(at(bone))}`);
});

test('she stays in one piece, and her knees and elbows bend only one way', () => {
  const { live, at, push, girl } = setup();
  live(0.5);
  const lengths = () => [['thigh', 'calf'], ['calf', 'foot'], ['upperarm', 'lowerarm'], ['lowerarm', 'hand']]
    .flatMap(([a, b]) => ['l', 'r'].map((side) => at(`${a}_${side}`).distanceTo(at(`${b}_${side}`))));
  const before = lengths();
  // Which way is to her right, seen from each thigh
  const toRight = at('thigh_r').sub(at('thigh_l')).normalize();
  const rightOf = Object.fromEntries(['l', 'r'].map((side) => [side, toRight.clone()
    .transformDirection(girl.root.getObjectByName(`thigh_${side}`).matrixWorld.clone().invert())]));
  push(12, 6, 5);
  live(2, () => {
    lengths().forEach((length, i) => assert.ok(Math.abs(length - before[i]) < 0.01));
    for (const side of ['l', 'r']) {
      const thigh = at(`calf_${side}`).sub(at(`thigh_${side}`)).normalize();
      const shin = at(`foot_${side}`).sub(at(`calf_${side}`)).normalize();
      const bend = new THREE.Vector3().crossVectors(shin, thigh).dot(rightOf[side].clone().transformDirection(girl.root.getObjectByName(`thigh_${side}`).matrixWorld));
      assert.ok(bend > -0.35, `the knee is bent forwards: ${bend}`);
      assert.ok(shin.angleTo(thigh) < 2.5, 'the knee is folded flat');
    }
    assert.ok(girl.root.getObjectByName('pelvis').quaternion.toArray().every(Number.isFinite));
  });
});

test('a wall stops her', () => {
  const [{ x, z }] = TOWERS;
  const { player, live, at, push } = setup([createTower(x, z, '#d1493f')]);
  player.feet.set(x - 5, groundHeight(x - 5, z), z);
  live(0.3);
  push(18, 2, 0);
  live(1.5, () => assert.ok(at('pelvis').x < x - 1.5, `in the tower, ${at('pelvis').x - x}`));
});

test('she gets up within 3 seconds, and stands where she landed', () => {
  const { player, live, at, push } = setup();
  live(0.5);
  push(9, 4, 0);
  let seconds = 0;
  let lying = null;
  live(5, () => {
    seconds += STEP;
    if (player.fall?.body) lying = at('pelvis');
    return !player.isUp;
  });
  assert.ok(seconds > 1 && seconds < 3.1, `up after ${seconds} s`);
  assert.ok(Math.hypot(player.feet.x - lying.x, player.feet.z - lying.z) < 0.5);
  live(0.5);
  assert.ok(above(at('Head')) > 0.95 && above(at('ball_l')) < 0.12);
});

// Hard throws in all directions, as from a fireball beside her
const THROWS = [[8, 5, 2], [8, 4, 0], [-7, 5, 4], [0, 5, 9], [3, 6, -8]];

test('however hard she is thrown, her legs do not turn further than a body can, and her robe covers them', () => {
  for (const speed of THROWS) {
    const { player, live, at, push, girl } = setup();
    live(0.5);
    push(...speed);
    const down = () => at('pelvis').sub(at('spine_01')).normalize();
    let [pictures, bare, picture, lowest] = [0, 0, 0, 0];
    live(3.4, () => {
      for (const side of ['l', 'r']) {
        const angle = at(`calf_${side}`).sub(at(`thigh_${side}`)).angleTo(down());
        if (player.fall?.body) lowest = Math.min(lowest, above(at(`foot_${side}`)));
        assert.ok(!player.fall?.body || angle < 1.55, `${speed}: her leg is turned by ${Math.round(angle * 57.3)} degrees`);
      }
      if (picture++ % 9) return;
      const { all, through, deepest } = throughCloth(girl, 'robe', 8);
      pictures++;
      const leg = through.filter(({ bone }) => /thigh|calf/.test(bone)); // a boot may kick out below the hem
      if (leg.length / all > 0.015 && deepest > 0.045) bare++;
    });
    assert.ok(lowest > -0.2, `${speed}: a foot is ${-lowest} m in the ground`);
    assert.ok(bare <= 1, `${speed}: a leg comes through in ${bare} of ${pictures} pictures`);
  }
});

test('getting up is one smooth movement', () => {
  const { player, live, at, push } = setup();
  live(0.5);
  push(9, 4, 3);
  live(4, () => !player.fall?.body);
  let before = null;
  live(4, () => Boolean(player.fall?.body));
  live(1.5, () => {
    const now = at('Head');
    if (before) assert.ok(now.distanceTo(before) < 0.13, `the head jumped ${now.distanceTo(before)} m`);
    before = now;
  });
});

test('she cannot be thrown again until 1 second after she is up', () => {
  const { player, live, push } = setup();
  live(0.5);
  assert.ok(player.canFall);
  push(6, 3, 0);
  live(4, () => !player.isUp);
  assert.ok(player.isUp && !player.canFall);
  live(0.8);
  assert.ok(!player.canFall);
  live(0.4);
  assert.ok(player.canFall);
});

const drop = (size, speed, options) => {
  const pushes = [];
  const place = new THREE.Vector3(0, groundHeight(0, 8) + 2.6, 8);
  const block = createPiece({ shape: 'box', position: place, scale: new THREE.Vector3(...size), color: '#888', ...options });
  const { live } = setup([{ kind: 'heap', center: place.clone(), pieces: [block] }], { onPlayerHit: (push) => pushes.push(push.length()) });
  loosen(block, new THREE.Vector3(0, -speed, 0));
  live(1);
  return Math.max(0, ...pushes);
};
test('a big fast piece throws her, a small one or a slow one does not', () => {
  for (let i = 0; i < 5; i++) assert.ok(drop([1.2, 0.7, 0.8], 12) >= THROW_SPEED);
  assert.ok(drop([0.25, 0.25, 0.25], 12) < THROW_SPEED);
  assert.ok(drop([1.2, 0.7, 0.8], 0) < THROW_SPEED);
});

test('in 100 throws she always stands again within 4 s, in a free place in the garden', () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const buildings = [...TOWERS.map(({ x, z }) => createTower(x, z, '#d1493f')), ...HOUSES.map(({ x, z }) => createHouse(x, z, '#d9743a'))];
  const { physics, player, live, push } = setup(buildings);
  for (let i = 0; i < 100; i++) {
    // Every second one close to a building, the others anywhere, also at the edge
    const near = [...TOWERS, ...HOUSES][i % 4];
    const angle = random() * Math.PI * 2;
    const far = i % 2 ? 2 + random() * 5 : Math.sqrt(random()) * (WALK_RADIUS - 1);
    const [x, z] = i % 2 ? [near.x + Math.sin(angle) * far, near.z + Math.cos(angle) * far] : [Math.sin(angle) * far, Math.cos(angle) * far];
    player.feet.copy(physics.findPlace(new THREE.Vector3(x, groundHeight(x, z) + 0.5, z)));
    const [way, speed] = [random() * Math.PI * 2, 5 + random() * 12];
    push(Math.sin(way) * speed, 2 + random() * 6, Math.cos(way) * speed);
    let seconds = 0;
    live(5, () => { seconds += STEP; return !player.isUp; });
    const { feet } = player;
    assert.ok(seconds < 4, `throw ${i}: ${seconds} s`);
    assert.ok(Math.hypot(feet.x, feet.z) < WALK_RADIUS, `throw ${i}: outside`);
    assert.ok(above(feet) > -0.25 && above(feet) < 9, `throw ${i}: ${above(feet)} high`);
    assert.ok(physics.isFree(feet), `throw ${i}: inside something at ${feet.toArray()}`);
  }
});

test('in first person a blast shakes the view softly, for less than half a second', () => {
  const camera = new THREE.PerspectiveCamera();
  const view = createView(camera, createPhysics([]));
  const eyes = new THREE.Vector3(0, groundHeight(0, 8) + 1.75, 8);
  const still = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.4, 0, 'YXZ'));
  view.shake(15);
  let most = 0;
  let last = 0;
  for (let t = STEP; t < 1; t += STEP) {
    view.update(STEP, eyes, 0.4, 0.1);
    const off = camera.quaternion.angleTo(still);
    most = Math.max(most, off);
    if (off > 1e-6) last = t;
  }
  assert.ok(most > 0.004 && most < 0.05, `turned by ${most}`);
  assert.ok(last > 0.1 && last < 0.5, `for ${last} s`);
});

test('when she falls, the piece she holds drops, and nothing can be cast until she is up', () => {
  const done = [];
  const caster = createCaster({ cast: (spell) => done.push(spell), release: (isThrown) => done.push(isThrown ? 'thrown' : 'dropped') });
  caster.select('telekinesis');
  caster.update(null, true, 1);
  caster.stop(1.1); // called for every picture while she is down
  caster.update(null, true, 1.1);
  caster.select('fireball');
  caster.stop(1.2);
  caster.update(null, true, 1.2);
  assert.deepEqual(done, ['telekinesis', 'dropped']);
  caster.update(null, false, 2);
  caster.update(null, true, 2.1);
  assert.deepEqual(done, ['telekinesis', 'dropped', 'fireball']);
});

test('when she falls, a slash line that is being drawn is gone', () => {
  const cuts = [];
  const slasher = createSlasher((from, to) => cuts.push([from, to]));
  slasher.update({ x: -0.5, y: 0 }, true, 1);
  slasher.update({ x: 0.5, y: 0 }, true, 1.1);
  slasher.cancel();
  assert.equal(slasher.line, null);
  slasher.update({ x: 0.5, y: 0 }, false, 2);
  assert.equal(cuts.length, 0);
});
