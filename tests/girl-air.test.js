import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGirl } from '../src/girl.js';
import { POSES } from '../src/hand-model.js';
import { loadGirl } from './load-girl.js';

const REST = { joints: POSES.rest, wrist: new THREE.Vector3(0.5, -0.62, -1.25), isRaised: false };
const RAISED = { isRaised: true, wrist: new THREE.Vector3(0.3, -0.2, -1.25), joints: POSES.fireball.map((j) => j.clone().multiplyScalar(2.1)) };
const PARTS = ['robe', 'cape', 'hat', 'hair', 'sleeve_l', 'sleeve_r'];
const gltf = await loadGirl();

// She flies high over the land. velocity: to the right, up, back.
function setup() {
  const girl = createGirl(gltf);
  const feet = new THREE.Vector3(3, 600, -2);
  let time = 0;
  const at = (name) => girl.root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const live = (seconds, { velocity = [0, 0, 0], yaw = 0, pitch = 0, mode = 'fly', hand = REST, dt = 1 / 60, each = () => {} } = {}) => {
    const move = new THREE.Vector3(...velocity);
    for (let t = 0; t < seconds; t += dt) {
      feet.addScaledVector(move, dt);
      girl.update(dt, { feet, yaw, pitch, velocity: move, hand, mode, time: (time += dt), floorAt: () => 0 });
      each();
    }
  };
  const cornersOf = (name) => {
    const { array } = girl.clothes.getObjectByName(name).geometry.attributes.position;
    return Array.from({ length: array.length / 3 }, (_, i) => new THREE.Vector3().fromArray(array, i * 3));
  };
  // Which way her body goes from the hips to the neck
  const body = () => at('neck_01').sub(at('pelvis')).normalize();
  return { girl, feet, at, live, cornersOf, body };
}

test('hovering she is upright, with loose legs and pointed toes', () => {
  const { live, at, body } = setup();
  live(2);
  assert.ok(body().y > 0.95);
  const bend = at('thigh_l').sub(at('calf_l')).normalize().dot(at('calf_l').sub(at('foot_l')).normalize());
  assert.ok(bend < 0.95, 'one knee is bent');
});

test('fast she stretches out along her way, and looks ahead', () => {
  const { live, body, at, feet } = setup();
  live(2, { velocity: [0, 0, -20] });
  assert.ok(body().z < -0.8, `leans ${body().z}`);
  assert.ok(at('foot_l').z > at('pelvis').z + 0.24, 'her legs are behind her');
  const middle = feet.clone().setY(feet.y + 0.55);
  assert.ok(at('pelvis').distanceTo(middle) < 0.3, 'she stays where she is');
  assert.ok(at('Head').distanceTo(middle) < 1);
});

test('slowly, sideways and backwards she leans only a little; climbing she is upright', () => {
  for (const [velocity, least] of [[[0, 0, -3], 0.85], [[10, 0, 0], 0.75], [[0, 0, 10], 0.75], [[0, 20, 0], 0.93], [[0, -30, 0], 0.93]]) {
    const { live, body } = setup();
    live(2, { velocity });
    assert.ok(body().y > least, `${velocity}: ${body().y}`);
  }
});

test('she lifts her hand to cast, also when she is stretched out', () => {
  const { live, at } = setup();
  live(2, { velocity: [0, 0, -20], hand: RAISED });
  assert.ok(at('hand_r').z < at('upperarm_r').z - 0.2, 'in front of her');
});

test('her pose never jumps', () => {
  const { live, at, feet } = setup();
  let before = null;
  const each = () => {
    const now = ['Head', 'foot_l', 'hand_l', 'hand_r'].map((name) => at(name).sub(feet));
    if (before) now.forEach((p, i) => assert.ok(p.distanceTo(before[i]) < (i === 3 ? 0.4 : 0.16), // an arm that casts is quick
      `${i}: ${p.distanceTo(before[i])} m`));
    before = now;
  };
  live(1, { mode: 'walk', each });
  live(1, { velocity: [0, 0, -20], each });
  live(1, { velocity: [0, 0, -20], hand: RAISED, each });
  live(1, { velocity: [10, 0, 0], each });
  live(1, { velocity: [0, -9, 0], mode: 'land', each });
  live(1, { mode: 'walk', each });
});

for (const [name, velocity] of [['fast', [0, 0, -20]], ['as fast as the broom', [0, 0, -40]], ['down', [0, -30, -26]], ['up', [0, 18, -8]], ['sideways', [20, 0, 0]]]) {
  for (const dt of [1 / 60, 0.05]) {
    test(`her clothes stay whole, and out of her legs: ${name}, ${Math.round(1 / dt)} pictures a second`, () => {
      const { live, cornersOf, at, feet } = setup();
      live(1.5, { velocity, dt });
      const line = new THREE.Line3();
      const near = new THREE.Vector3();
      const middle = new THREE.Vector3();
      let inside = 0;
      let all = 0;
      live(1, {
        velocity,
        dt,
        each() {
          middle.copy(feet).setY(feet.y + 0.95);
          for (const part of PARTS) {
            for (const p of cornersOf(part)) assert.ok(p.distanceTo(middle) < 1.75, `${part} is ${p.distanceTo(middle)} m away`);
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
      assert.ok(inside / all < 0.005, `${inside} of ${all} corners were inside a leg`);
    });
  }
}

test('fast flight streams her hair and robe backwards', () => {
  const { live, cornersOf, at } = setup();
  const tip = () => cornersOf('hair').slice(-14).reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(14).sub(at('Head'));
  live(2);
  const still = tip();
  live(2, { velocity: [0, 0, -20] });
  assert.ok(tip().z > still.z, `${tip().z} instead of ${still.z}`);
  assert.ok(tip().y > still.y + 0.15, `it no longer hangs down: ${tip().y} instead of ${still.y}`);
});

for (const [name, velocity, mode] of [['hovering', [0, 0, 0]], ['slow', [0, 0, -10]], ['fast', [0, 0, -20]], ['climbing', [0, 12, -16]], ['diving', [0, -14, -14]], ['sideways', [10, 0, 0]], ['landing', [0, -30, 0], 'land'], ['on the broom', [0, 0, -22], 'broom'], ['on the broom, up', [0, 15, -30], 'broom']]) {
  test(`her boots stay inside the robe: ${name}`, () => {
    const { girl, live, at, cornersOf } = setup();
    const ray = new THREE.Raycaster();
    const robe = girl.clothes.getObjectByName('robe');
    let seen = 0;
    let all = 0;
    live(1.5, { velocity, mode });
    live(0.5, {
      velocity,
      mode,
      each() {
        robe.geometry.computeBoundingSphere();
        const hips = at('pelvis');
        const down = hips.clone().sub(at('neck_01')).normalize();
        const hem = cornersOf('robe').slice(-40);
        for (const side of ['l', 'r']) {
          const [knee, foot] = [at(`calf_${side}`), at(`foot_${side}`)];
          const along = foot.clone().sub(knee).normalize();
          for (const share of [0.1, 0.35, 0.6, 0.95]) {
            const middle = knee.clone().lerp(foot, share);
            for (let i = 0; i < 8; i++) { // all round the boot, from its skin outwards
              const outward = new THREE.Vector3(Math.sin(i * 0.785), 0, Math.cos(i * 0.785)).addScaledVector(along, 0);
              outward.addScaledVector(along, -outward.dot(along)).normalize();
              if (outward.dot(middle.clone().sub(hips).addScaledVector(down, -middle.clone().sub(hips).dot(down))) < 0) continue; // towards the other leg
              // the piece of the hem that hangs on this side of the boot
              const aside = (p) => { const way = p.clone().sub(middle); return way.addScaledVector(down, -way.dot(down)).angleTo(outward); };
              const edge = hem.reduce((best, p) => (aside(p) < aside(best) ? p : best));
              const toEdge = edge.clone().sub(middle);
              const lower = toEdge.dot(down);
              const slant = outward.dot(down) / Math.sqrt(1 - outward.dot(down) ** 2);
              const sinks = Math.max(0, slant) * toEdge.addScaledVector(down, -lower).length(); // the line itself goes down so far
              if (lower - sinks < 0.08) continue; // it shows under the edge of the robe, not through it
              all++;
              ray.set(middle.clone().addScaledVector(outward, share > 0.9 ? 0.05 : 0.07), outward);
              if (ray.intersectObject(robe).length === 0) seen++;
            }
          }
        }
      },
    });
    // On the broom her shins point backwards, so some of these lines pass under the hem.
    assert.ok(all > 300 && seen / all < (mode === 'broom' ? 0.05 : 0.02), `out of the robe in ${seen} of ${all}`);
  });
}

test('from below, nobody looks up into her robe', () => {
  for (const [velocity, mode] of [[[0, 0, 0]], [[0, 12, -16]], [[0, 0, -40]], [[0, -40, 0], 'land']]) {
    const { girl, live, at } = setup();
    live(1.5, { velocity, mode });
    const lining = girl.clothes.getObjectByName('lining');
    lining.geometry.computeBoundingSphere();
    girl.clothes.updateMatrixWorld(true);
    const [knees, feet] = ['calf', 'foot'].map((name) => at(`${name}_l`).lerp(at(`${name}_r`), 0.5));
    const up = at('pelvis').sub(feet).normalize();
    const ray = new THREE.Raycaster(feet.clone().addScaledVector(up, -0.5), up);
    const [hit] = ray.intersectObject(lining);
    assert.ok(hit, `open at ${velocity}`);
    assert.ok(hit.point.clone().sub(knees).dot(up) < 0.05, 'it is not above her knees');
  }
});

test('on the broom she sits, her left hand on the handle and her right hand free', () => {
  const { girl, live, at } = setup();
  for (const velocity of [[0, 0, 0], [0, 0, -40], [0, 15, -20]]) {
    live(2, { velocity, mode: 'broom' });
    const [hips, knee, foot] = ['pelvis', 'calf_l', 'foot_l'].map(at);
    assert.ok(knee.z < hips.z - 0.2, 'her knees are in front');
    assert.ok(foot.y < knee.y - 0.2, 'her feet hang down');
    const { from, to } = girl.handle();
    const near = new THREE.Line3(from, to).closestPointToPoint(at('middle_01_l'), true, new THREE.Vector3());
    assert.ok(near.distanceTo(at('middle_01_l')) < 0.09, `left hand ${near.distanceTo(at('middle_01_l'))} m from the handle`);
    assert.ok(near.z < hips.z - 0.2, 'in front of her');
    const seat = new THREE.Line3(from, to).closestPointToPoint(hips, true, new THREE.Vector3());
    assert.ok(seat.distanceTo(hips) < 0.2, 'she sits on it');
  }
  live(1, { velocity: [0, 0, -40], mode: 'broom', hand: RAISED });
  assert.ok(at('hand_r').z < at('upperarm_r').z - 0.25, 'her right hand casts');
});
