import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { windAt } from '../src/girl-clothes.js';
import { loadGirl } from './load-girl.js';
import { throughCloth } from './covered.js';

const FLOOR = 5;
const HAND = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
const gltf = await loadGirl();

function setup() {
  const girl = createGirl(gltf);
  const feet = new THREE.Vector3(3, FLOOR, -2);
  let time = 0;
  const live = (seconds, { velocity = [0, 0], yaw = 0, wind, each = () => {}, dt = 1 / 60 } = {}) => {
    const move = new THREE.Vector3(velocity[0], 0, velocity[1]);
    for (let t = 0; t < seconds; t += dt) {
      feet.addScaledVector(move, dt);
      girl.update(dt, { feet, yaw, pitch: 0, velocity: move, hand: HAND, time: (time += dt), wind, floorAt: () => FLOOR });
      each();
    }
  };
  const cornersOf = (name) => {
    const { array } = girl.clothes.getObjectByName(name).geometry.attributes.position;
    return Array.from({ length: array.length / 3 }, (_, i) => new THREE.Vector3().fromArray(array, i * 3));
  };
  const hem = () => { // the middle of the lowest edge of the robe
    const corners = cornersOf('robe').slice(-40);
    return corners.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(corners.length).sub(feet);
  };
  const at = (name) => girl.root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  return { girl, feet, live, cornersOf, hem, at };
}
const PARTS = ['robe', 'cape', 'hat', 'hair', 'sleeve_l', 'sleeve_r'];

test('she wears a robe down to her boots, a cape, a pointed hat, sleeves and long hair', () => {
  const { live, cornersOf, at, feet } = setup();
  live(3);
  const heights = (name) => cornersOf(name).map((p) => p.y - feet.y);
  assert.ok(Math.min(...heights('robe')) < 0.25 && Math.max(...heights('robe')) > 0.6);
  assert.ok(Math.max(...heights('hat')) > 1.55, 'the hat is tall');
  assert.ok(Math.min(...heights('hair')) < 0.8, 'the hair is long');
  const wrist = at('hand_r');
  assert.ok(Math.min(...cornersOf('sleeve_r').map((p) => p.distanceTo(wrist))) < 0.2);
});

test('every cloth has its right side out, and a sash lies on the robe', () => {
  const { girl, live, at } = setup();
  live(1);
  const middles = { robe: 'pelvis', cape: 'spine_03', sleeve_l: 'lowerarm_l', sleeve_r: 'lowerarm_r' };
  for (const [name, bone] of Object.entries(middles)) {
    const { position, normal } = girl.clothes.getObjectByName(name).geometry.attributes;
    const ends = { sleeve_l: 'hand_l', sleeve_r: 'hand_r' };
    const line = new THREE.Line3(at(bone), ends[name] ? at(ends[name]) : at(bone).setY(FLOOR));
    let out = 0;
    for (let i = 0; i < position.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i);
      const away = p.clone().sub(line.closestPointToPoint(p, false, new THREE.Vector3()));
      if (away.dot(new THREE.Vector3().fromBufferAttribute(normal, i)) > 0) out++;
    }
    assert.ok(out / position.count > 0.9, `${name}: ${out} of ${position.count} look outwards`);
  }
  const sash = girl.clothes.getObjectByName('sash');
  assert.equal(sash.geometry.attributes.position, girl.clothes.getObjectByName('robe').geometry.attributes.position);
  assert.ok(sash.geometry.index.count > 0);
});

for (const [name, velocity] of [['standing', [0, 0]], ['walking', [0, -6]], ['running', [0, -11]], ['going sideways', [6, 0]], ['going back', [0, 6]]]) {
  test(`her clothes stay on her, and off her legs and the ground: ${name}`, () => {
    const { live, cornersOf, at, feet } = setup();
    live(1, { velocity });
    const line = new THREE.Line3();
    const near = new THREE.Vector3();
    let inside = 0;
    let all = 0;
    live(2, {
      velocity,
      each() {
        for (const part of PARTS) {
          for (const p of cornersOf(part)) {
            assert.ok(p.distanceTo(feet) < 2.6, `${part} flew away: ${p.distanceTo(feet)}`);
            assert.ok(p.y > FLOOR - 0.01, `${part} in the ground`);
          }
        }
        for (const side of ['l', 'r']) {
          for (const [from, to] of [['thigh', 'calf'], ['calf', 'foot']]) {
            line.set(at(`${from}_${side}`), at(`${to}_${side}`));
            for (const p of cornersOf('robe').slice(120)) {
              all++;
              if (line.closestPointToPoint(p, true, near).distanceTo(p) < 0.055) inside++;
            }
          }
        }
      },
    });
    assert.ok(inside / all < 0.003, `${inside} of ${all} corners were inside a leg`);
  });
}

for (const [name, velocity] of [['walking', [0, -6]], ['running', [0, -11]], ['going sideways', [6, 0]], ['going back', [0, 6]]]) {
  test(`her knees and shins stay inside the robe: ${name}`, () => {
    const { girl, live, at, cornersOf } = setup();
    live(1, { velocity });
    const ray = new THREE.Raycaster();
    let seen = 0;
    let all = 0;
    live(1, {
      velocity,
      each() {
        const robe = girl.clothes.getObjectByName('robe');
        robe.geometry.computeBoundingSphere(); // the corners have moved
        const middle = at('pelvis');
        const hemCorners = cornersOf('robe').slice(-40);
        for (const side of ['l', 'r']) {
          const knee = at(`calf_${side}`);
          for (const place of [knee, knee.clone().lerp(at(`foot_${side}`), 0.5)]) {
            const outward = place.clone().sub(middle).setY(0).normalize();
            const towards = (p) => p.clone().sub(middle).setY(0).normalize().dot(outward);
            const edge = hemCorners.reduce((best, p) => (towards(p) > towards(best) ? p : best));
            if (edge.y > place.y) continue; // it shows under the edge of the robe, not through it
            all++;
            ray.set(place, outward);
            if (ray.intersectObject(robe).length === 0) seen++;
          }
        }
      },
    });
    assert.ok(all > 60, `only ${all} looked at`);
    assert.ok(seen / all < 0.03, `out of the robe in ${seen} of ${all}`);
  });
}

// velocity: to the right, up, back. change: what is different at each moment
const STORM = { time: 0, storm: new THREE.Vector4(6, -2, 0, 1) };
const MOVES = {
  standing: {}, 'a slow walk': { velocity: [0, 0, -1.6] }, 'an easy run': { velocity: [0, 0, -6] }, running: { velocity: [0, 0, -11] },
  'running fast': { velocity: [0, 0, -14] }, sideways: { velocity: [6, 0, 0] }, back: { velocity: [0, 0, 6] }, across: { velocity: [4, 0, -4] },
  'round and round': { velocity: [0, 0, -11], spin: 3 }, 'stop and go': { velocity: [0, 0, -11], stops: true },
  'in the storm': { velocity: [0, 0, -6], wind: STORM }, uphill: { velocity: [0, 0, -6], slope: -0.45 }, downhill: { velocity: [0, 0, -6], slope: 0.45 },
  'on a slow computer': { velocity: [0, 0, -11], spin: 2, dt: 0.05 },
  flying: { velocity: [8, 0, -16], mode: 'fly', spin: 3 }, hovering: { mode: 'fly' }, landing: { velocity: [0, -20, 0], mode: 'land' },
  'on the broom': { velocity: [0, 5, -30], mode: 'broom', spin: 2, turnLean: 0.5 },
};
for (const [name, { velocity = [0, 0, 0], mode = 'walk', spin = 0, slope = 0, stops = false, dt = 1 / 60, wind, turnLean = 0 }] of Object.entries(MOVES)) {
  test(`nothing of her body comes through her clothes: ${name}`, () => {
    const girl = createGirl(gltf);
    const floorAt = (x, z) => (mode === 'walk' ? z * slope : 0);
    const feet = new THREE.Vector3(3, mode === 'walk' ? -2 * slope : 600, -2);
    const seen = Object.fromEntries(['robe', 'cape', 'sleeve_l', 'sleeve_r'].map((cloth) => [cloth, { all: 0, through: 0, deepest: 0 }]));
    for (let step = 0; step * dt < 2.5; step++) {
      const time = step * dt;
      const yaw = spin * Math.sin(time * 2);
      const move = new THREE.Vector3(...velocity).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      if (stops && time % 0.8 > 0.4) move.set(0, 0, 0);
      feet.addScaledVector(move, dt);
      if (mode === 'walk') feet.y = floorAt(feet.x, feet.z);
      const storm = wind && { time, storm: wind.storm.clone().add(new THREE.Vector4(feet.x, feet.z, 0, 0)) };
      girl.update(dt, { feet, yaw, pitch: 0, velocity: move, hand: HAND, time, mode, turnLean, wind: storm, floorAt });
      if (time < 1 || step % 5) continue;
      for (const [cloth, sum] of Object.entries(seen)) {
        const now = throughCloth(girl, cloth);
        sum.all += now.all;
        sum.through += now.through.length;
        sum.deepest = Math.max(sum.deepest, now.deepest);
      }
    }
    for (const [cloth, { all, through, deepest }] of Object.entries(seen)) {
      assert.ok(all > 200, `${cloth}: only ${all} looked at`);
      assert.ok(through / all < 0.015 && deepest < 0.035, `${cloth}: ${through} of ${all}, up to ${(deepest * 100).toFixed(1)} cm`);
    }
  });
}

test('the robe stays behind when she starts, and swings on when she stops', () => {
  const { live, hem } = setup();
  live(2);
  const still = hem().z;
  live(0.3, { velocity: [0, -11] });
  assert.ok(hem().z > still + 0.05, `behind her by ${hem().z - still}`);
  live(1, { velocity: [0, -11] });
  let furthest = Infinity;
  live(0.6, { each: () => { furthest = Math.min(furthest, hem().z); } });
  assert.ok(furthest < still - 0.005, `ahead of her by ${still - furthest}`);
  live(3);
  assert.ok(Math.abs(hem().z - still) < 0.07, `comes to rest ${hem().z - still} away`);
});

test('the storm blows her clothes more than the wind, and more when it is near', () => {
  const calm = { time: 1, storm: new THREE.Vector4(0, 0, 0, 0) };
  const storm = { time: 1, storm: new THREE.Vector4(6, -2, 0, 1) };
  const place = new THREE.Vector3(3, FLOOR, -2);
  const strength = (wind, where = place) => windAt(where, wind, new THREE.Vector3()).length();
  assert.ok(strength(storm) > strength(calm) * 3);
  assert.ok(strength(storm, new THREE.Vector3(40, 0, 40)) < strength(storm) / 2);
  const moved = [calm, storm].map((wind) => {
    const { live, hem } = setup();
    live(2);
    const before = hem();
    live(1.5, { wind });
    return hem().distanceTo(before);
  });
  assert.ok(moved[1] > moved[0] + 0.03, moved.join(' and '));
});

test('on a slope her robe lies on the ground, not in it', () => {
  const girl = createGirl(gltf);
  const slope = (x, z) => FLOOR + z * 0.3;
  const feet = new THREE.Vector3(0, FLOOR, 0);
  const still = new THREE.Vector3();
  for (let time = 0; time < 2; time += 1 / 60) {
    girl.update(1 / 60, { feet, yaw: 0, pitch: 0, velocity: still, hand: HAND, time, floorAt: slope });
  }
  const { array } = girl.clothes.getObjectByName('robe').geometry.attributes.position;
  for (let i = 0; i < array.length; i += 3) assert.ok(array[i + 1] > slope(0, array[i + 2]) - 0.01);
});

test('a jump to another place, a fast turn and a slow computer do not tear her clothes', () => {
  const { live, cornersOf, feet } = setup();
  live(1);
  feet.x += 30;
  live(0.1);
  live(0.2, { yaw: 3 });
  live(3, { yaw: 1, velocity: [5, 0], dt: 0.25 });
  for (const part of PARTS) assert.ok(cornersOf(part).every((p) => p.distanceTo(feet) < 2.6), part);
});

test('rain makes her clothes dark and heavy, snow makes them white, both slowly; running shakes the snow off', () => {
  const { girl, live } = setup();
  const { damp } = girl;
  const after = (seconds, sky, speed = 0) => { for (let t = 0; t < seconds; t += 0.05) damp.update(0.05, { rain: 0, snow: 0, speed, ...sky }); };
  after(3, { rain: 1 });
  assert.ok(damp.wet > 0.02 && damp.wet < 0.3, `after 3 seconds: ${damp.wet}`);
  after(40, { rain: 1 });
  assert.ok(damp.wet > 0.95);
  after(10, {});
  assert.ok(damp.wet > 0.5, 'she is still wet after 10 seconds');
  after(60, {});
  assert.equal(damp.wet, 0);
  after(5, { snow: 1 });
  assert.ok(damp.white < 0.25);
  after(60, { snow: 1 });
  assert.ok(damp.white > 0.9);
  const [white] = [damp.white];
  after(2, { snow: 1 }, 11);
  assert.ok(damp.white < white * 0.6, `it is still ${damp.white}`);
  after(1, { isInFall: true });
  after(4, { isInFall: true });
  assert.ok(damp.wet > 0.9 && damp.white === 0, 'under the waterfall she is wet at once');

  // Wet clothes blow about less.
  const storm = { time: 1, storm: new THREE.Vector4(6, -2, 0, 1) };
  const swing = () => {
    let [low, high] = [Infinity, -Infinity];
    live(1.5, { wind: storm });
    live(1.5, { wind: storm, each() { const y = Math.max(...Array.from(girl.clothes.getObjectByName('cape').geometry.attributes.position.array).filter((_, i) => i % 3 === 1).slice(-32)); low = Math.min(low, y); high = Math.max(high, y); } });
    return high;
  };
  const heavy = swing();
  after(100, {});
  assert.ok(swing() > heavy, 'a dry cape flies higher');
});

test('her little bag hangs outside on her skirt, where it can be seen', () => {
  const { girl, feet, live, cornersOf } = setup();
  live(1);
  let bag;
  girl.root.traverse((part) => { if (part.name === 'bag') bag = part; });
  const middle = new THREE.Box3().setFromObject(bag).getCenter(new THREE.Vector3()).sub(feet);
  const way = Math.atan2(middle.x, middle.z);
  const skirt = cornersOf('robe').map((corner) => corner.sub(feet)).filter(({ x, y, z }) => Math.abs(y - middle.y) < 0.05 && Math.cos(Math.atan2(x, z) - way) > 0.97);
  assert.ok(skirt.length > 0);
  const { array } = bag.geometry.attributes.position;
  const outside = Math.max(...Array.from({ length: array.length / 3 }, (_, i) => bag.localToWorld(new THREE.Vector3().fromArray(array, i * 3)).sub(feet)).map(({ x, z }) => Math.hypot(x, z)));
  const cloth = Math.max(...skirt.map(({ x, z }) => Math.hypot(x, z)));
  assert.ok(outside > cloth + 0.03, `${outside} m, the skirt ${cloth} m`);
});

test('every corner of her clothes and her plait knows which way it faces, or it would be drawn black', () => {
  const { girl, live } = setup();
  live(1, { velocity: [0, -6] });
  for (const cloth of girl.clothes.children) {
    if (!cloth.geometry?.attributes.normal) continue;
    const { array } = cloth.geometry.attributes.normal;
    for (let i = 0; i < array.length; i += 3) assert.ok(Math.hypot(array[i], array[i + 1], array[i + 2]) > 1e-9, `${cloth.name}, corner ${i / 3}`);
  }
});
