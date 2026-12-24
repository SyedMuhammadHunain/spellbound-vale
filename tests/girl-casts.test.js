import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CASTS } from '../src/casts.js';
import { SPELLS } from '../src/gestures.js';
import { createGirl } from '../src/girl.js';
import { createHand } from '../src/hand-model.js';
import { isCut, throughCloth } from './covered.js';
import { loadGirl } from './load-girl.js';

const DT = 1 / 60;
const NOTHING = { gesture: null, wrist: null, joints: null };
const model = await loadGirl();

function setup(from = model) {
  const girl = createGirl(from);
  const hand = createHand(new THREE.PerspectiveCamera());
  const feet = new THREE.Vector3(0, 5, 0);
  let time = 0;
  const live = (seconds, { velocity = [0, 0], each = () => {}, ...more } = {}) => {
    const move = new THREE.Vector3(velocity[0], 0, velocity[1]);
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      time += DT;
      feet.addScaledVector(move, DT);
      hand.update(DT, NOTHING, false, time);
      girl.update(DT, { feet, yaw: 0, pitch: 0, velocity: move, hand, time, floorAt: () => 5, eyes: new THREE.Vector3(0.6, 6.5, 3), ...more });
      each();
    }
  };
  // As main.js does it
  const cast = (spell) => {
    girl.reactions.stop();
    girl.reactions.cast(spell);
    hand.isSlash = spell === 'slash';
    hand.castMotion(spell === 'slash' ? 'release' : spell);
  };
  const at = (name) => girl.bone[name].getWorldPosition(new THREE.Vector3());
  const hem = (name) => {
    const { position } = girl.clothes.getObjectByName(name).geometry.attributes;
    let sum = 0;
    for (let i = position.count - 16; i < position.count; i++) sum += position.getY(i) / 16;
    return sum - feet.y;
  };
  live(1);
  return { girl, hand, feet, live, at, cast, hem };
}
const spells = Object.keys(SPELLS);

test('every spell has a pose of its own, and she looks brave in it', () => {
  assert.deepEqual(Object.keys(CASTS).sort(), [...spells].sort());
  const parts = ['hand_l', 'lowerarm_l', 'spine_03', 'Head'];
  const poses = {};
  for (const spell of spells) {
    const { girl, live, at, cast } = setup();
    const calm = parts.map(at);
    cast(spell);
    poses[spell] = [];
    let most = 0;
    live(CASTS[spell].time * 0.8, { each() {
      assert.equal(girl.reactions.now.look, 'brave');
      poses[spell].push(parts.map(at));
      most = Math.max(most, at('hand_l').distanceTo(calm[0]));
    } });
    assert.ok(most > 0.2, `${spell}: her free hand goes only ${most}`);
  }
  for (const [i, one] of spells.entries()) for (const other of spells.slice(i + 1)) {
    const far = Math.max(...poses[one].slice(0, poses[other].length).map((places, k) => Math.max(...places.map((place, j) => place.distanceTo(poses[other][k][j])))));
    assert.ok(far > 0.12, `${one} and ${other} look the same: ${far}`);
  }
});

test('the pose is there quickly, and over by itself', () => {
  for (const spell of spells) {
    const { live, at, cast, girl } = setup();
    const calm = at('hand_l');
    cast(spell);
    live(0.2);
    assert.ok(at('hand_l').distanceTo(calm) > 0.06, `${spell} after 0.2 s: ${at('hand_l').distanceTo(calm)}`);
    live(CASTS[spell].time + 0.5);
    assert.equal(girl.reactions.now.name, null);
    assert.ok(at('hand_l').distanceTo(calm) < 0.08, `${spell} is over: ${at('hand_l').distanceTo(calm)}`);
  }
});

test('she casts with her whole body while she walks too, and a key does not end it', async () => {
  const [one, other] = [setup(), setup(await loadGirl())]; // two bodies, not one
  const walking = { velocity: [0, -5], isCasting: true };
  for (const she of [one, other]) she.live(0.5, walking);
  one.cast('storm');
  other.hand.castMotion('storm');
  one.live(0.1, walking);
  one.girl.reactions.stop(); // a key
  one.live(0.3, walking);
  other.live(0.4, walking);
  assert.ok(one.at('hand_l').distanceTo(other.at('hand_l')) > 0.2, String(one.at('hand_l').distanceTo(other.at('hand_l'))));
  for (const foot of ['ball_l', 'ball_r', 'pelvis']) assert.ok(one.at(foot).distanceTo(other.at(foot)) < 0.01, `${foot} ${one.at(foot).distanceTo(other.at(foot))}`);
});

test('while she holds something or the ball grows, she stays in the pose', () => {
  for (const spell of ['telekinesis', 'ball']) {
    const { live, at, cast, girl } = setup();
    const calm = at('hand_l');
    cast(spell);
    live(5, { isHolding: true });
    assert.equal(girl.reactions.now.name, spell);
    assert.ok(at('hand_l').distanceTo(calm) > 0.2, spell);
    live(CASTS[spell].time);
    assert.equal(girl.reactions.now.name, null);
  }
});

test('nothing in a pose jumps, also when the next spell comes at once', () => {
  for (const [i, spell] of spells.entries()) {
    const { live, at, cast } = setup();
    let before = null;
    const each = () => {
      const now = ['hand_l', 'Head', 'spine_03'].map(at);
      if (before) now.forEach((place, k) => assert.ok(place.distanceTo(before[k]) < 0.13, `${spell}: ${place.distanceTo(before[k])}`));
      before = now;
    };
    for (const next of [spell, spell, spells[(i + 1) % spells.length]]) {
      cast(next);
      live(0.35, { each });
    }
    live(1.5, { each });
  }
});

test('her feet stay where they are', () => {
  for (const spell of spells) {
    const { live, at, cast } = setup();
    const places = ['ball_l', 'ball_r'].map(at);
    cast(spell);
    live(CASTS[spell].time, { each: () => ['ball_l', 'ball_r'].forEach((foot, i) => assert.ok(at(foot).distanceTo(places[i]) < 0.05, `${spell}: ${foot}`)) });
  }
});

test('wand, hands and arms do not go through hat, hair, robe or cape', () => {
  for (const spell of spells) for (const [pitch, speed] of [[0, 0], [0.5, 0], [-0.5, 0], [0, -5]]) {
    const { girl, live, at, cast, hand } = setup();
    const velocity = [0, speed];
    live(0.5, { pitch, velocity });
    cast(spell);
    const free = () => at('hand_l').sub(girl.root.position);
    const hung = free();
    let step = 0;
    let all = 0;
    const cut = {};
    live(CASTS[spell].time, { pitch, velocity, isCasting: true, each() {
      if (step++ % 3) return;
      all++;
      const lines = [['left hand', at('hand_l'), at('middle_03_l')], ['left arm', at('lowerarm_l'), at('hand_l')], ['right hand', at('hand_r'), at('middle_03_r')]];
      if (!hand.isBare) lines.push(['wand', girl.wand.object.position.clone(), girl.wand.object.localToWorld(girl.wand.tip.position.clone())]);
      for (const [what, from, to] of lines) for (const cloth of ['hat', 'hair', 'robe', 'cape']) {
        if (what === 'left arm' && cloth === 'cape') continue; // it lies over her arms
        if (what.startsWith('left') && cloth === 'robe' && free().distanceTo(hung) < 0.2) continue; // hanging, her sleeve always lies against it
        if (isCut(girl, cloth, from, to)) cut[`${what} through ${cloth}`] = (cut[`${what} through ${cloth}`] ?? 0) + 1;
      }
    } });
    assert.deepEqual(cut, {}, `${spell}, pitch ${pitch}, speed ${speed}, of ${all}`);
  }
});

test('hand and tip of the wand stay together, and the tip is ahead of her', () => {
  for (const spell of spells.filter((one) => one !== 'slash')) {
    const { girl, live, at, cast } = setup();
    cast(spell);
    const far = [];
    live(0.8, { each: () => far.push(girl.fingertip.position.distanceTo(at('hand_r'))) });
    assert.ok(Math.max(...far.slice(20)) - Math.min(...far.slice(20)) < 0.03, `${spell}: ${Math.min(...far.slice(20))} to ${Math.max(...far.slice(20))}`);
  }
});

test('she stays dressed in every pose', () => {
  for (const spell of spells) {
    const { girl, live, cast } = setup();
    cast(spell);
    let step = 0;
    const seen = {};
    live(CASTS[spell].time, { each() {
      if (step++ % 9) return;
      for (const cloth of ['robe', 'cape', 'sleeve_l', 'sleeve_r']) {
        const sum = (seen[cloth] ??= { all: 0, through: 0, deepest: 0 });
        const found = throughCloth(girl, cloth);
        sum.all += found.all;
        sum.through += found.through.length;
        sum.deepest = Math.max(sum.deepest, found.deepest);
      }
    } });
    for (const [cloth, { all, through, deepest }] of Object.entries(seen)) assert.ok(through / all < 0.02 && deepest < 0.035, `${spell}, ${cloth}: ${through} of ${all}, up to ${(deepest * 100).toFixed(1)} cm`);
  }
});

test('her cape flies with her spells, most of all with the storm, and her robe stays down', () => {
  const rise = {};
  for (const spell of spells) {
    const { live, cast, hem } = setup();
    const [cape, robe] = [hem('cape'), hem('robe')];
    cast(spell);
    let most = 0;
    live(CASTS[spell].time, { each() {
      most = Math.max(most, hem('cape') - cape);
      assert.ok(hem('robe') - robe < 0.05, `${spell}: her robe rises ${hem('robe') - robe}`);
    } });
    rise[spell] = most;
  }
  for (const spell of spells) assert.ok(rise[spell] > 0.015 && rise[spell] <= rise.storm, `${spell}: ${rise[spell]}, storm ${rise.storm}`);
});

test('nothing turns her eyes away while she casts: no bird, and not her own blast', () => {
  const { girl, live, cast } = setup();
  cast('lightning');
  const bird = { sees: new THREE.Vector3(3, 8, 1) };
  live(0.2, { around: bird });
  girl.moves.startle(1);
  live(0.5, { around: bird });
  assert.ok(Math.abs(girl.moves.pose.gaze) < 0.05 && girl.moves.pose.squint < 0.05 && girl.moves.pose.startle < 0.05);
});

test('her poses go over softly into a hit, a leap, a dance and a fall, and back', () => {
  const leap = { velocity: [9, -9] };
  for (const spell of ['fireball', 'storm', 'ball']) for (const what of ['stagger', 'leap', 'dance', 'fall']) {
    const { live, cast, girl, at } = setup();
    let before = null;
    let longest = 0;
    const each = () => {
      const now = ['hand_l', 'Head', 'spine_03'].map((name) => at(name).sub(girl.root.position));
      if (before) now.forEach((place, k) => { longest = Math.max(longest, place.distanceTo(before[k])); });
      before = now;
    };
    cast(spell);
    live(0.35, { each });
    if (what === 'stagger' || what === 'dance') girl.reactions.react(what);
    if (what === 'leap') live(0.35, { each, ...leap });
    else if (what === 'fall') {
      live(0.3, { each, fall: { body: null, rise: 1 } });
      assert.equal(girl.reactions.now.name, null, 'she has no pose when she falls');
    } else live(0.4, { each });
    if (what === 'stagger') assert.equal(girl.reactions.now.name, 'stagger');
    cast(spell);
    live(1.8, { each });
    assert.ok(longest < 0.16, `${spell}, ${what}: ${longest}`);
  }
});
