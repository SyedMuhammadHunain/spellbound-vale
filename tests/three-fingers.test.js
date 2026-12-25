import test from 'node:test';
import assert from 'node:assert/strict';
import { isThreeUp } from '../src/hand.js';
import { createCaster } from '../src/gestures.js';
import { POSES } from '../src/hand-model.js';

// A hand as MediaPipe gives it, in metres: fingers go up (+y), a bent one turns towards the palm (+z).
const KNUCKLES = { index: -0.025, middle: -0.003, ring: 0.018, little: 0.037 };
const BONES = [0.04, 0.025, 0.022];
const BENDS = { up: [0, 5, 5], bent: [75, 100, 60], half: [35, 55, 30] };
const point = (x, y, z) => ({ x, y, z });

function finger(x, bends) {
  let [y, z, angle] = [0.09, 0, 0];
  const joints = [point(x, y, z)];
  BONES.forEach((long, i) => {
    angle += (bends[i] * Math.PI) / 180;
    y += Math.cos(angle) * long;
    z += Math.sin(angle) * long;
    joints.push(point(x, y, z));
  });
  return joints;
}

// Where the tip of the thumb is: held over the little finger, across the palm, or out to the side.
const THUMBS = { holds: point(0.022, 0.085, 0.035), across: point(0.012, 0.075, 0.02), out: point(-0.095, 0.075, 0) };

function makeHand({ index = 'up', middle = 'up', ring = 'up', little = 'bent', thumb = 'holds' } = {}) {
  const tip = THUMBS[thumb];
  const thumbJoints = [0.25, 0.5, 0.75, 1].map((s) => point(-0.025 + (tip.x + 0.025) * s, 0.02 + (tip.y - 0.02) * s, tip.z * s));
  const fingers = Object.entries({ index, middle, ring, little }).flatMap(([name, way]) => finger(KNUCKLES[name], BENDS[way]));
  return [point(0, 0, 0), ...thumbJoints, ...fingers];
}

// The same hand turned in the air, with the small mistakes of a camera
function shaken(joints, seed) {
  let s = seed;
  const noise = () => (((s = (s * 16807) % 2147483647) / 2147483647) - 0.5) * 0.008;
  const turn = seed * 0.7;
  return joints.map(({ x, y, z }) => point(
    x * Math.cos(turn) - z * Math.sin(turn) + noise(),
    y + noise(),
    x * Math.sin(turn) + z * Math.cos(turn) + noise(),
  ));
}
const count = (joints) => Array.from({ length: 500 }, (_, i) => isThreeUp(shaken(joints, i + 1))).filter(Boolean).length;

test('three fingers up are read, however the hand is turned', () => {
  assert.ok(isThreeUp(makeHand()));
  assert.ok(isThreeUp(makeHand({ thumb: 'across' })));
  assert.ok(count(makeHand()) > 475, `${count(makeHand())} of 500`);
});

const OLD = {
  openPalm: { little: 'up', thumb: 'out' },
  openPalmThumbIn: { little: 'up', thumb: 'across' },
  victory: { ring: 'bent' },
  victoryLazyRing: { ring: 'half' },
  pointingUp: { middle: 'bent', ring: 'bent' },
  fist: { index: 'bent', middle: 'bent', ring: 'bent' },
  thumbUpOrDown: { index: 'bent', middle: 'bent', ring: 'bent', thumb: 'out' },
  love: { middle: 'bent', ring: 'bent', little: 'up', thumb: 'out' },
  threeWithThumbOut: { thumb: 'out' },
};

for (const [name, shape] of Object.entries(OLD)) {
  test(`no other sign is taken for three fingers: ${name}`, () => {
    assert.equal(count(makeHand(shape)), 0);
  });
}

test('no pose of the hand on the screen is three fingers', () => {
  for (const [name, joints] of Object.entries(POSES)) assert.ok(!isThreeUp(joints), name);
});

function setup(isHers) {
  const log = [];
  const caster = createCaster({ cast: (spell) => log.push(spell), release() {}, has: (spell) => spell !== 'flame' || isHers });
  let now = 10;
  const show = (gesture, isThree, seconds = 0.5) => {
    for (let t = 0; t < seconds; t += 0.02) caster.update(gesture, false, (now += 0.02), isThree);
  };
  return { log, caster, show };
}

test('three fingers cast the Black Flame when she has it, and keep the selection', () => {
  const { log, caster, show } = setup(true);
  show('None', true);
  assert.deepEqual(log, ['flame']);
  assert.equal(caster.selected, 'fireball');
});

test('without the flame the three fingers change nothing', () => {
  const { log, show } = setup(false);
  show('None', true);
  assert.deepEqual(log, []);
  show('Victory', true);
  assert.deepEqual(log, ['lightning'], 'what the camera saw still counts');
});

test('a hand that passes through three fingers for a moment casts nothing', () => {
  const { log, show } = setup(true);
  show('None', true, 0.25);
  show('None', false);
  assert.deepEqual(log, []);
});
