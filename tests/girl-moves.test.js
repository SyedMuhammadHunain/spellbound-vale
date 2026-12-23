import test from 'node:test';
import assert from 'node:assert/strict';
import { createMoves, IDLES } from '../src/girl-moves.js';

const DT = 1 / 60;
function setup() {
  const moves = createMoves();
  const live = (seconds, now = {}, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) each(moves.update(DT, now), t);
    return moves.pose;
  };
  return { moves, live };
}

test('standing, she does one of four small things every 8 to 15 seconds, never the same twice', () => {
  const { moves, live } = setup();
  const starts = [];
  let before = null;
  live(400, {}, (_, t) => {
    if (moves.playing && !before) starts.push([moves.playing, t]);
    before = moves.playing;
  });
  assert.deepEqual([...new Set(starts.map(([name]) => name))].sort(), Object.keys(IDLES).sort());
  for (let i = 1; i < starts.length; i++) {
    const between = starts[i][1] - starts[i - 1][1] - IDLES[starts[i - 1][0]];
    assert.ok(between > 7.9 && between < 15.2, `${between} seconds between them`);
    assert.notEqual(starts[i][0], starts[i - 1][0]);
  }
});

test('any step or spell ends it at once', () => {
  for (const now of [{ isStill: false }, { isBusy: true }, { isUp: false }]) {
    const { moves, live } = setup();
    let t = 0;
    while (!(moves.pose.hat > 0.8 || moves.pose.hair > 0.8) && t++ < 1e5) moves.update(DT, {});
    live(0.25, now);
    assert.equal(moves.playing, null);
    assert.ok(moves.pose.hat < 0.05 && moves.pose.hair < 0.05, JSON.stringify(now));
  }
});

test('nothing she does begins or ends with a jump', () => {
  const { moves, live } = setup();
  let before = { ...moves.pose };
  const each = (pose) => {
    for (const name of ['hat', 'hair', 'cold', 'wand', 'lift', 'up', 'turn', 'gaze', 'brace']) {
      assert.ok(Math.abs(pose[name] - before[name]) < 0.26, `${name} from ${before[name]} to ${pose[name]}`);
    }
    before = { ...pose };
  };
  live(60, {}, each);
  live(5, { rain: 1 }, each);
  live(20, { snow: 1 }, each);
  live(3, { storm: 1 }, each);
  live(1, { isStill: false }, each);
  live(3, { depth: 1.2, isStill: false }, each);
});

test('she answers the world: storm, rain, snow, water, a bird, the waterfall, a blast', () => {
  const { moves, live } = setup();
  assert.ok(live(1, { storm: 0.6, isStill: false }).hat > 0.9, 'she holds her hat, also when she walks');
  live(2);
  let highest = 0;
  live(3, { rain: 0.6 }, ({ up }) => { highest = Math.max(highest, up); });
  assert.ok(highest > 0.35, 'she looks up when it begins to rain');
  highest = 0;
  live(5, { rain: 0.6, isStill: false }, ({ up }) => { highest = Math.max(highest, up); });
  assert.ok(highest < 0.1, 'but only once');
  let cold = 0;
  live(20, { snow: 1 }, (pose) => { cold = Math.max(cold, pose.cold); });
  assert.ok(cold > 0.9, 'she rubs her arms');
  assert.ok(live(1.5, { depth: 1.1, isStill: false }).lift > 0.9);
  assert.ok(live(1.5, { isStill: false, sees: true }).gaze > 0.9);
  assert.ok(live(1.5, { isBehindFall: true }).up > 0.3);
  live(2, { isStill: false });
  moves.startle(1); // it comes from her left
  assert.ok(live(0.4).turn < -0.4, 'she turns her face away');
  live(1.5, { isStill: false });
  assert.ok(Math.abs(moves.pose.turn) < 0.05);
  moves.land();
  assert.ok(live(0.35).land > 0.8);
  assert.ok(live(0.8).land < 0.05);
});

const { createGirl } = await import('../src/girl.js');
const { POSES } = await import('../src/hand-model.js');
const { loadGirl } = await import('./load-girl.js');
const THREE = await import('three');
const gltf = await loadGirl();

function standing() {
  const girl = createGirl(gltf);
  const feet = new THREE.Vector3(0, 5, 0);
  const hand = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
  let time = 0;
  const live = (seconds, { velocity = [0, 0], yaw = 0, turn = 0, each = () => {}, ...more } = {}) => {
    const move = new THREE.Vector3(velocity[0], 0, velocity[1]);
    for (let t = 0; t < seconds; t += DT) {
      feet.addScaledVector(move, DT);
      girl.update(DT, { feet, yaw: yaw + turn * t, pitch: 0, velocity: move, hand, time: (time += DT), floorAt: () => 5, ...more });
      each();
    }
  };
  const at = (name) => girl.bone[name].getWorldPosition(new THREE.Vector3());
  // Which way her face looks
  const rest = girl.bone.Head.getWorldQuaternion(new THREE.Quaternion()).invert();
  live(0.1);
  const facing = () => new THREE.Vector3(0, 0, 1).applyQuaternion(girl.bone.Head.getWorldQuaternion(new THREE.Quaternion()).multiply(rest));
  return { girl, feet, live, at, facing };
}
const doing = (she, name) => { while (she.girl.moves.playing !== name) she.girl.moves.update(DT, {}); };

test('her hands go where they should, and her feet stay', () => {
  for (const [name, isThere] of [
    ['hat', ({ at }) => at('middle_03_l').y > at('Head').y + 0.05],
    ['hair', ({ at }) => at('hand_l').y > at('spine_01').y + 0.1],
    ['wand', ({ at }) => at('hand_r').y > at('spine_01').y && at('hand_r').z < at('spine_02').z - 0.2],
  ]) {
    const she = standing();
    she.live(1);
    const [left, right] = [she.at('ball_l'), she.at('ball_r')];
    doing(she, name);
    let ok = false;
    she.live(2, { each() {
      ok ||= isThere(she);
      assert.ok(she.at('ball_l').distanceTo(left) < 0.05 && she.at('ball_r').distanceTo(right) < 0.05, `${name}: a foot slips`);
    } });
    assert.ok(ok, name);
  }
});

test('in the storm she holds her hat, in the snow she holds her arms, in deep water they are up', () => {
  const she = standing();
  she.live(1.5, { velocity: [0, -1.6], wind: { time: 0, storm: new THREE.Vector4(0, -2, 0, 1) } });
  assert.ok(she.at('middle_03_l').y > she.at('Head').y + 0.05);
  const cold = standing();
  let near = Infinity;
  cold.live(12, { around: { snow: 1 }, each() { near = Math.min(near, cold.at('hand_l').distanceTo(cold.at('lowerarm_r'))); } });
  assert.ok(near < 0.27, `her hand comes to ${near} m`);
  const wet = standing();
  wet.live(1);
  const low = wet.at('hand_l').y;
  wet.live(2, { velocity: [0, -3], around: { depth: 1.1 } });
  assert.ok(wet.at('hand_l').y > low + 0.2);
});

test('she looks at a bird, up into the rain, and away from a blast', () => {
  const she = standing();
  she.live(2, { around: { sees: new THREE.Vector3(-6, 8, -6) } }); // left, ahead and up
  assert.ok(she.facing().x < -0.45 && she.facing().y > 0.1, she.facing().toArray().join());
  she.live(2);
  assert.ok(Math.abs(she.facing().x) < 0.1);
  let up = 0;
  const before = she.facing().y;
  she.live(3, { around: { rain: 1 }, each() { up = Math.max(up, she.facing().y); } });
  assert.ok(up > before + 0.3);
  she.girl.moves.startle(1); // from her left
  she.live(0.45);
  assert.ok(she.facing().x > 0.35, 'to the right');
});

test('she leans into a turn, and bends her knees when she lands', () => {
  const she = standing();
  const side = () => she.at('neck_01').sub(she.feet).x;
  she.live(1, { velocity: [0, -11] });
  let left = 0;
  she.live(0.4, { velocity: [0, -11], turn: 1.5, each() { left = Math.min(left, side()); } });
  assert.ok(left < -0.1, `to the inside of the turn: ${left}`);
  const lands = standing();
  lands.live(1);
  const height = lands.at('pelvis').y;
  lands.live(0.5, { mode: 'land' });
  let low = Infinity;
  lands.live(1, { each() { low = Math.min(low, lands.at('pelvis').y); } });
  assert.ok(low < height - 0.12, `down by ${height - low}`);
  assert.ok(Math.abs(lands.at('pelvis').y - height) < 0.04, 'and up again');
});

const { throughCloth } = await import('./covered.js');
test('nothing of her body comes through her clothes in any of these movements', () => {
  for (const [name, shares] of Object.entries({
    hat: { hat: 1, brace: 1 }, hair: { hair: 1, along: 0.3 }, cold: { cold: 1 }, wand: { wand: 1, along: 0.2 },
    lift: { lift: 1 }, startle: { startle: 1, turn: -0.9 }, land: { land: 1 },
  })) {
    const she = standing();
    const { moves } = she.girl;
    const { update } = moves;
    moves.update = (...now) => Object.assign(update(...now), shares); // held, so that its strongest moment is measured
    she.live(1.5);
    for (const cloth of ['robe', 'cape']) {
      const { all, through, deepest } = throughCloth(she.girl, cloth, 3);
      assert.ok(through / all < 0.015 || deepest < 0.035, `${name}, ${cloth}: ${through} of ${all}, up to ${(deepest * 100).toFixed(1)} cm`);
    }
  }
});
