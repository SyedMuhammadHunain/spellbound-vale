import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { REACTIONS } from '../src/reactions.js';
import { throughCloth } from './covered.js';
import { loadGirl } from './load-girl.js';

const DT = 1 / 60;
const HAND = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
const model = await loadGirl();

function setup() {
  const girl = createGirl(model);
  const feet = new THREE.Vector3(0, 5, 0);
  let time = 0;
  const live = (seconds, { velocity = [0, 0], around = {}, each = () => {}, ...more } = {}) => {
    const move = new THREE.Vector3(velocity[0], 0, velocity[1]);
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      feet.addScaledVector(move, DT);
      girl.update(DT, { feet, yaw: 0, pitch: 0, velocity: move, hand: HAND, time: (time += DT), floorAt: () => 5, eyes: new THREE.Vector3(0.6, 6.5, 3), around, ...more });
      each();
    }
  };
  const at = (name) => girl.bone[name].getWorldPosition(new THREE.Vector3());
  return { girl, feet, live, at };
}
const STAR = { x: 0.6, y: 0.7, z: -0.4 };

test('every reaction moves her hands or her body, and a key ends it at once', () => {
  for (const name of Object.keys(REACTIONS).filter((one) => !REACTIONS[one].when)) {
    const { girl, live, at } = setup();
    live(1);
    const parts = ['hand_l', 'hand_r', 'Head', 'pelvis', 'spine_03'];
    const calm = parts.map(at);
    const moved = () => Math.max(...parts.map((part, i) => at(part).distanceTo(calm[i])));
    girl.reactions.react(name);
    let most = 0;
    live(REACTIONS[name].time * 0.5, { each: () => { most = Math.max(most, moved()); } });
    assert.ok(most > 0.06, `${name}: ${most}`);
    girl.reactions.stop();
    assert.equal(girl.reactions.now.name, null);
    live(0.25);
    assert.ok(moved() < Math.max(0.05, most * 0.3), `${name} is over: ${moved()} of ${most}`);
  }
});

test('nothing in a reaction jumps, also when a key ends it', () => {
  const seen = { star: { star: STAR }, rainbow: { rainbow: { x: -0.6, y: 0.5, z: -0.6 } }, friend: { sees: new THREE.Vector3(1.5, 6, -3) } };
  for (const [name, { time, when }] of Object.entries(REACTIONS)) {
    if (when && !seen[name]) continue;
    const { girl, live, at } = setup();
    live(1);
    let before = null;
    const each = () => {
      const now = ['hand_l', 'hand_r', 'Head'].map(at);
      if (before) now.forEach((place, i) => assert.ok(place.distanceTo(before[i]) < 0.13, `${name}: ${place.distanceTo(before[i])}`));
      before = now;
    };
    if (!when) girl.reactions.react(name);
    live(when ? 3 : time * 0.6, { each, around: seen[name] });
    assert.equal(girl.reactions.now.name, name);
    girl.reactions.stop();
    live(0.4, { each });
  }
});

test('after a great blast she holds her hat', () => {
  const { girl, live, at } = setup();
  live(1);
  girl.reactions.react('blast');
  live(1);
  assert.ok(at('hand_l').y > at('Head').y, 'her hand is up at the hat');
});

test('she points to the star, and looks there', () => {
  const { live, at, girl } = setup();
  live(3, { around: { star: STAR } });
  assert.equal(girl.reactions.now.name, 'star');
  const arm = at('hand_l').sub(at('upperarm_l')).normalize();
  assert.ok(arm.dot(new THREE.Vector3(STAR.x, STAR.y, STAR.z).normalize()) > 0.8 || at('hand_r').sub(at('upperarm_r')).normalize().dot(new THREE.Vector3(STAR.x, STAR.y, STAR.z).normalize()) > 0.8, 'an arm points there');
});

test('she waves to a bird that is near, and not to one that is far', () => {
  const near = setup();
  near.live(2.6, { around: { sees: new THREE.Vector3(1.5, 6, -3) } });
  assert.equal(near.girl.reactions.now.name, 'friend');
  assert.ok(near.at('hand_l').y > near.at('upperarm_l').y, 'her hand is up');
  const far = setup();
  far.live(2.6, { around: { sees: new THREE.Vector3(3, 6, -11) } });
  assert.equal(far.girl.reactions.now.name, null);
});

test('while she runs or casts, a reaction leaves her hands and steps alone', () => {
  for (const more of [{ velocity: [0, -6] }, { isCasting: true }]) {
    const [one, other] = [setup(), setup()];
    for (const she of [one, other]) she.live(1, more);
    one.girl.reactions.react('blast');
    for (const she of [one, other]) she.live(0.8, more);
    for (const part of ['hand_l', 'hand_r', 'foot_l', 'Head']) assert.ok(one.at(part).distanceTo(other.at(part)) < 0.005, part);
  }
});

test('her steps are not taken away: the reactions never move her feet along the ground', () => {
  const { girl, live, at } = setup();
  live(1);
  const [left, right] = ['ball_l', 'ball_r'].map(at);
  for (const name of ['thrown', 'miss', 'refused', 'chosen', 'blast']) {
    girl.reactions.stop();
    girl.reactions.react(name);
    live(1.2, { each() {
      for (const [foot, place] of [['ball_l', left], ['ball_r', right]]) assert.ok(at(foot).sub(place).setY(0).length() < 0.05, `${name}: ${foot}`);
    } });
  }
});

test('she stays dressed in every reaction', () => {
  for (const name of Object.keys(REACTIONS).filter((one) => !REACTIONS[one].when)) {
    const { girl, live } = setup();
    live(1);
    girl.reactions.react(name);
    let step = 0;
    const seen = {};
    live(REACTIONS[name].time, { each() {
      if (step++ % 9) return;
      for (const cloth of ['robe', 'cape', 'sleeve_l', 'sleeve_r']) {
        const sum = (seen[cloth] ??= { all: 0, through: 0, deepest: 0 });
        const found = throughCloth(girl, cloth);
        sum.all += found.all;
        sum.through += found.through.length;
        sum.deepest = Math.max(sum.deepest, found.deepest);
      }
    } });
    for (const [cloth, { all, through, deepest }] of Object.entries(seen)) assert.ok(through / all < 0.02 && deepest < 0.035, `${name}, ${cloth}: ${through} of ${all}, up to ${(deepest * 100).toFixed(1)} cm`);
  }
});

test('small pictures rise beside her head, and are gone when the reaction ends', () => {
  const { girl, live } = setup();
  live(1);
  const shown = () => girl.extras.children.filter((sprite) => sprite.visible).length;
  assert.equal(shown(), 0);
  girl.reactions.react('refused');
  live(0.7);
  assert.ok(shown() > 0);
  girl.reactions.stop();
  live(0.3);
  assert.equal(shown(), 0);
});
