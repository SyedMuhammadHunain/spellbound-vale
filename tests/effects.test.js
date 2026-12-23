import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEffects } from '../src/effects.js';
import { KINDS } from '../src/strokes.js';

globalThis.innerHeight = 720;
const here = new THREE.Vector3(0, 5, 0);

// Lets the effects run and tells for how many seconds each of the kinds was there.
function timesOf(effects, kinds, seconds) {
  const times = Object.fromEntries(kinds.map((kind) => [kind, 0]));
  for (let t = 0; t < seconds; t += 1 / 60) {
    effects.update(1 / 60);
    for (const kind of kinds) if (effects.strokes.alive(kind) > 0) times[kind] = t;
  }
  return times;
}

test('an explosion is a short star, a ring, a ball of fire and then thick smoke', () => {
  const effects = createEffects(new THREE.Scene());
  effects.explosion(here, 'fire');
  const times = timesOf(effects, ['star', 'ring', 'fire', 'smoke'], 4);
  assert.ok(times.star > 0.05 && times.star < 0.2, `star ${times.star}`);
  assert.ok(times.ring > times.star && times.ring < 0.5, `ring ${times.ring}`);
  assert.ok(times.fire > 0.45 && times.fire < 0.75, `fire ${times.fire}`);
  assert.ok(times.smoke > 2 && times.smoke < 3, `smoke ${times.smoke}`);
});

test('the blast of a lightning has no fire', () => {
  const effects = createEffects(new THREE.Scene());
  effects.explosion(here, 'lightning');
  assert.equal(effects.strokes.alive('fire'), 0);
  assert.ok(effects.strokes.alive('boltRay') > 0);
  assert.ok(effects.strokes.alive('smoke') > 0);
});

test('a flame stands upright on what burns, and a big fire has taller ones', () => {
  const effects = createEffects(new THREE.Scene());
  const sizes = { flame: [], blaze: [] };
  const { add } = effects.strokes;
  effects.strokes.add = (kind, position, velocity, size, ...rest) => {
    sizes[kind]?.push(size * KINDS[kind].long);
    return add(kind, position, velocity, size, ...rest);
  };
  for (let i = 0; i < 50; i++) {
    effects.flame(here, 0.5);
    effects.blaze(here, 60);
  }
  assert.equal(sizes.flame.length, 50);
  assert.ok(!KINDS.flame.along && !KINDS.blaze.along, 'upright');
  assert.ok(Math.min(...sizes.blaze) > Math.max(...sizes.flame), 'taller');
});

test('dust, chimneys and the storm are made of puffs too', () => {
  const effects = createEffects(new THREE.Scene());
  effects.puff(here, 10, 1, 1);
  assert.equal(effects.strokes.alive('dust'), 10);
  effects.chimney.add(here, new THREE.Vector3(0.4, 1, 0.2), 0.6, 5);
  assert.equal(effects.strokes.alive('chimney'), 1);
  for (let t = 0; t < 3; t += 1 / 60) {
    effects.whirl(here, t, 1 / 60);
    effects.update(1 / 60);
  }
  const puffs = effects.strokes.alive('storm');
  assert.ok(puffs > 80 && puffs < KINDS.storm.limit, `${puffs} puffs`);
  for (const kind of ['smoke', 'dust', 'chimney', 'storm']) assert.equal(KINDS[kind].shape, 'puff');
});

test('in water an explosion is a crown of white and blue, without fire or smoke', () => {
  const effects = createEffects(new THREE.Scene());
  for (const kind of ['fire', 'lightning']) effects.explosion(here, kind, true);
  for (const kind of ['fire', 'ray', 'smoke']) assert.equal(effects.strokes.alive(kind), 0, kind);
  assert.ok(effects.strokes.alive('crown') >= 16);
  assert.ok(effects.strokes.alive('drop') >= 40);
  assert.ok(effects.strokes.alive('boltRay') > 0, 'of the lightning');
});

test('what is held has purple strokes running round it', () => {
  const effects = createEffects(new THREE.Scene());
  const seen = [];
  const { add } = effects.strokes;
  effects.strokes.add = (kind, position, velocity, ...rest) => {
    seen.push({ kind, away: position.clone().sub(here), velocity: velocity.clone() });
    return add(kind, position, velocity, ...rest);
  };
  for (let i = 0; i < 60; i++) effects.grip(here, 2, 1 / 60);
  assert.ok(seen.length > 15 && seen.length < 60, `${seen.length} in a second`);
  for (const { kind, away, velocity } of seen) {
    assert.equal(kind, 'grip');
    assert.ok(Math.abs(away.length() - 2) < 0.8);
    assert.ok(Math.abs(away.normalize().dot(velocity.normalize())) < 0.3, 'round it, not away from it');
  }
});

test('healing lets a ring of leaves rise', () => {
  const effects = createEffects(new THREE.Scene());
  effects.heal(here, 3);
  assert.ok(effects.strokes.alive('leaf') >= 20);
  assert.equal(effects.strokes.alive('bloom'), 1);
  const times = timesOf(effects, ['leaf'], 4);
  assert.ok(times.leaf > 1 && times.leaf < 2.5, `leaves ${times.leaf}`);
});

test('smoke, dust and water take the light of the day, fire and magic shine by themselves', () => {
  const light = new THREE.Color('#4d639c');
  const scene = new THREE.Scene();
  createEffects(scene, undefined, light);
  const lit = [];
  scene.traverse(({ material }) => { if (material?.uniforms?.daylight) lit.push(material.uniforms.daylight.value === light); });
  assert.deepEqual(Object.values(KINDS).map((kind) => Boolean(kind.isLit)), lit);
  const names = Object.keys(KINDS).filter((name) => KINDS[name].isLit);
  assert.deepEqual(names, ['smoke', 'dust', 'chimney', 'storm', 'crown', 'drop']);
});
