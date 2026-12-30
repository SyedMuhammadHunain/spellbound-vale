import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEffects, softLamp } from '../src/effects.js';
import { CASTLE } from '../src/ground.js';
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
  for (const kind of ['smoke', 'dust', 'gloom', 'chimney', 'storm']) assert.equal(KINDS[kind].shape, 'puff');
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
  assert.deepEqual(names, ['smoke', 'dust', 'gloom', 'chimney', 'storm', 'crown', 'drop', 'petal', 'pebble']);
});

test('a big fire lights what is round it at night, steadily, and hardly by day', () => {
  const place = new THREE.Vector3(3, 1, 3);
  const lampOf = (daylight) => {
    const scene = new THREE.Scene();
    const effects = createEffects(scene, undefined, daylight);
    let lamp;
    scene.traverse((part) => { if (part.isPointLight) lamp = part; });
    let rises = 0;
    let isRising = false;
    for (let i = 0; i < 180; i++) {
      const before = lamp.intensity;
      effects.fireLight(place, 20);
      effects.update(1 / 60);
      const goesUp = lamp.intensity > before + 0.5;
      if (goesUp && !isRising) rises++;
      isRising = goesUp;
    }
    return { effects, lamp, rises };
  };
  assert.ok(lampOf(new THREE.Color('#ffffff')).lamp.intensity < 5);
  const { effects, lamp, rises } = lampOf(new THREE.Color('#4d639c'));
  assert.ok(lamp.intensity > 40 && lamp.position.distanceTo(place) < 4);
  assert.equal(rises, 1, 'no flicker');
  effects.light(here, '#ff7a1f', 130, 4); // an explosion takes the lamp for a moment
  effects.update(1 / 60);
  assert.ok(lamp.position.distanceTo(here) < 5);
  for (let i = 0; i < 120; i++) effects.update(1 / 60);
  assert.ok(lamp.intensity < 1, 'the fire is out');
});

test('close to her eyes the lamp of a spell is soft, and far away as bright as ever', () => {
  assert.equal(softLamp(130, 40), 130);
  assert.ok(softLamp(130, 6) < 45);
  const effects = createEffects(new THREE.Scene(), undefined, undefined, new THREE.Vector3(0, 5, 0));
  effects.light(new THREE.Vector3(5, 1, 0), '#7cc8ff', 130, 5);
  assert.ok(effects.lamp.intensity < 45);
});

test('several blasts close by dazzle her more than one, never without end, and it is soon over', () => {
  const effects = createEffects(new THREE.Scene(), undefined, undefined, new THREE.Vector3(0, 5, 0));
  effects.explosion(new THREE.Vector3(40, 5, 0), 'fire');
  assert.equal(effects.glare, 0, 'a far one does not');
  effects.explosion(new THREE.Vector3(5, 5, 0), 'fire');
  const one = effects.glare;
  effects.explosion(new THREE.Vector3(5, 5, 0), 'lightning');
  assert.ok(one > 0.3 && effects.glare > one && effects.glare <= 1);
  for (let i = 0; i < 180; i++) effects.update(1 / 60);
  assert.ok(effects.glare < 0.01);
});

test('in the castle dust is dark, smaller and thinner than outside, and never large on the picture', () => {
  const effects = createEffects(new THREE.Scene());
  const seen = [];
  const { add } = effects.strokes;
  effects.strokes.add = (kind, position, velocity, size, ...rest) => { seen.push({ kind, size }); return add(kind, position, velocity, size, ...rest); };
  const run = (point) => { seen.length = 0; for (let i = 0; i < 40; i++) effects.puff(point, 10, 1, 1.6); return [...seen]; };
  const outside = run(here);
  const inside = run(new THREE.Vector3(CASTLE.x, 9, CASTLE.z - 10));
  assert.ok(outside.every((p) => p.kind === 'dust') && inside.every((p) => p.kind === 'gloom'));
  assert.ok(inside.length <= outside.length * 0.4);
  const largest = (list) => Math.max(...list.map((p) => p.size));
  assert.ok(largest(inside) <= largest(outside) * 0.6);
  // The radius of a puff on the picture is at most this share of its distance; a tenth of the picture is 0.33.
  assert.ok(KINDS.gloom.most <= 0.15);
  for (const color of KINDS.gloom.colors) {
    const { r, g, b } = new THREE.Color(color);
    assert.ok(b > g && Math.max(r, g, b) < 0.2, `${color} is dark violet-grey`);
  }
});

test('a lantern burns steadily with the one lamp, and any magic that is brighter takes it for a moment', () => {
  const scene = new THREE.Scene();
  const effects = createEffects(scene);
  const place = new THREE.Vector3(3, 4, 3);
  const burn = (steps) => { for (let i = 0; i < steps; i++) { effects.lantern(place, '#ffb45a', 22); effects.lantern(here, '#ffb45a', 6); effects.update(1 / 60); } };
  burn(30);
  assert.equal(effects.lamp.intensity, 22);
  assert.ok(effects.lamp.position.distanceTo(place) < 0.1, 'the brightest one has it');
  effects.light(here, '#ff7a1f', 130, 4);
  burn(1);
  assert.ok(effects.lamp.intensity > 100);
  burn(60);
  assert.equal(effects.lamp.intensity, 22);
  for (let i = 0; i < 60; i++) effects.update(1 / 60);
  assert.ok(effects.lamp.intensity < 0.1, 'out');
});

// One light more, and the whole world gets new shaders: a pause of 1 to 3 seconds, in the midst of a fight too.
test('nobody else in the game makes a light of their own', () => {
  const makers = readdirSync('src').filter((file) => file.endsWith('.js') && /new THREE\.(Point|Spot|RectArea)Light/.test(readFileSync(`src/${file}`, 'utf8')));
  assert.deepEqual(makers, ['effects.js']);
});

test('a big fire near a lantern has the lamp, and the lantern gets it back when the fire is out', () => {
  const scene = new THREE.Scene();
  const effects = createEffects(scene, undefined, new THREE.Color('#4d639c'));
  const [camp, blaze] = [new THREE.Vector3(-20, 4, 0), new THREE.Vector3(20, 0, 0)];
  const pass = (seconds, isBurning) => {
    for (let i = 0; i < seconds * 60; i++) {
      effects.lantern(camp, '#ffb45a', 22);
      if (isBurning) effects.fireLight(blaze, 40);
      effects.update(1 / 60);
    }
  };
  pass(1, false);
  assert.ok(effects.lamp.position.distanceTo(camp) < 1);
  pass(4, true);
  assert.ok(effects.lamp.position.distanceTo(blaze) < 4 && effects.lamp.intensity > 40, `${effects.lamp.intensity}`);
  pass(4, false);
  assert.ok(effects.lamp.position.distanceTo(camp) < 1);
  assert.equal(effects.lamp.intensity, 22);
});
