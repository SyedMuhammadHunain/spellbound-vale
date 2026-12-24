// Waves: real ones that run over the lakes, and everything that floats rides on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPiece, loosen } from '../src/debris.js';
import { courses, groundHeight, PONDS, shoreDistance, VILLAGES, waterHeight } from '../src/ground.js';
import { motionOf, updateMotion } from '../src/motion.js';
import { createPhysics } from '../src/physics.js';
import { villageSites } from '../src/villages.js';
import { addRound, createWake, roundHeight, SWELL, updateWaves, waveHeight, waves, WET_SHORE } from '../src/waves.js';

const STEP = 1 / 60;
const lake = PONDS[4];
const settle = (sky, time = 0) => { for (let t = 0; t < 90; t += 0.1) updateWaves(0.1, time, sky); };
function range(pond, places, seconds = 40) {
  let [least, most] = [Infinity, -Infinity];
  for (let time = 0; time < seconds; time += 0.25) {
    waves.time.value = time;
    for (const [x, z] of places) {
      const height = waveHeight(pond, x, z) - waterHeight(pond);
      [least, most] = [Math.min(least, height), Math.max(most, height)];
    }
  }
  return { least, most };
}
const middle = (pond) => [[pond.x, pond.z], [pond.x + 3, pond.z - 2], [pond.x - 4, pond.z + 1]];

test('waves are small in clear air and up to about 25 cm in rain, and they build up slowly', () => {
  settle({});
  const calm = range(lake, middle(lake));
  assert.ok(calm.most > 0.03 && calm.most < 0.12, `calm ${calm.most}`);
  updateWaves(STEP, 0, { rain: 1 });
  assert.ok(range(lake, middle(lake)).most < calm.most + 0.01, 'no jump when the rain begins');
  settle({ rain: 1 });
  const rough = range(lake, middle(lake));
  assert.ok(rough.most > 0.17 && rough.most < 0.33 && rough.least > -0.33, `rough ${rough.least} to ${rough.most}`);
});

test('they are high in the middle, almost gone at the shore, and small on ponds', () => {
  settle({ rain: 1 });
  const shore = range(lake, [[lake.x + lake.r * 0.72, lake.z], [lake.x, lake.z - lake.r * 0.7]]);
  const edge = range(lake, [[lake.x + lake.r * 1.02, lake.z]]);
  assert.ok(edge.most < 0.05, `edge ${edge.most}`);
  assert.ok(shore.most <= range(lake, middle(lake)).most + 0.03);
  assert.ok(range(PONDS[0], middle(PONDS[0])).most < 0.07);
});

test('neighbours have no steps between them, and the river only flows', () => {
  settle({ rain: 1 });
  waves.time.value = 7;
  for (let x = lake.x - lake.r * 1.2; x < lake.x + lake.r * 1.2; x += 0.1) {
    assert.ok(Math.abs(waveHeight(lake, x, lake.z) - waveHeight(lake, x + 0.1, lake.z)) < 0.03, `at ${x}`);
  }
  const { x, z, level } = courses[1][40];
  assert.equal(waveHeight({ isRiver: true, height: level }, x, z), level);
});

test('the shader reckons the same waves', () => {
  settle({ rain: 1 });
  waves.time.value = 12.3;
  // The few words of GLSL in it, as JavaScript
  const lines = SWELL.split('angle = ').slice(1).map((part) => part.match(/-?\d+\.\d+/g).map(Number));
  assert.equal(lines.length, 5);
  for (const [x, z] of middle(lake)) {
    const height = lines.reduce((sum, [kx, kz, speed, share]) => {
      const up = Math.sin(x * kx + z * kz - 12.3 * speed);
      return sum + share * (up + 0.3 * (up * up - 0.5));
    }, 0) * waves.height.value;
    const lap = Math.sin(12.3 * 1.3 + lake.x) * 0.03;
    assert.ok(Math.abs(waveHeight(lake, x, z) - waterHeight(lake) - lap - height) < 0.002);
  }
});

function floatingLog() {
  const piece = createPiece({ shape: 'box', position: new THREE.Vector3(lake.x, waterHeight(lake) + 0.5, lake.z), scale: new THREE.Vector3(0.8, 0.4, 0.5), color: 'red', burns: true });
  loosen(piece, new THREE.Vector3());
  return { kind: 'heap', center: piece.position.clone(), pieces: [piece] };
}

test('a log rides on the waves that are seen, also when it has come to rest', () => {
  settle({ rain: 1 });
  const log = floatingLog();
  const physics = createPhysics([log]);
  const [piece] = log.pieces;
  const away = [];
  const heights = [];
  let slept = 0;
  for (let time = 0; time < 40; time += STEP) {
    waves.time.value = time;
    physics.update(STEP);
    if (time < 6) continue;
    if (piece.state === 'resting') slept += STEP;
    away.push(piece.position.y - waveHeight(lake, piece.position.x, piece.position.z));
    heights.push(piece.position.y);
  }
  assert.ok(Math.max(...away) - Math.min(...away) < 0.17, `it leaves the wave by ${Math.max(...away) - Math.min(...away)}`);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.2, 'it goes up and down');
  assert.ok(slept > 10, `the engine rests ${slept} s, so that wood on a lake costs nothing`);
});

test('a stone in shallow water lies still, however high the waves are', () => {
  settle({ rain: 1 });
  let x = lake.x;
  while (waterHeight(lake) - groundHeight(x, lake.z) > 0.35) x += 0.2;
  const stone = createPiece({ shape: 'box', position: new THREE.Vector3(x, groundHeight(x, lake.z) + 0.6, lake.z), scale: new THREE.Vector3(0.9, 0.7, 0.9), color: 'grey' });
  loosen(stone, new THREE.Vector3());
  const physics = createPhysics([{ kind: 'heap', center: stone.position.clone(), pieces: [stone] }]);
  for (let time = 0; time < 8; time += STEP) { waves.time.value = time; physics.update(STEP); }
  const { y } = stone.position;
  for (let time = 8; time < 14; time += STEP) {
    waves.time.value = time;
    physics.update(STEP);
    assert.ok(Math.abs(stone.position.y - y) < 0.01, `moved by ${stone.position.y - y}`);
  }
});

test('a boat rides on the waves too, and leans with them', () => {
  const site = villageSites().find((s) => s.kind === 'boat');
  const up = new THREE.Vector3();
  settle({ rain: 1 });
  updateMotion([site], 5);
  let [most, lean] = [0, 0];
  for (let time = 0; time < 20; time += 0.2) {
    waves.time.value = time;
    const now = motionOf(site);
    const height = up.set(site.x, site.y, site.z).applyMatrix4(now).y - site.y;
    const wave = waveHeight(VILLAGES.lake.shore, site.x, site.z) - waterHeight(VILLAGES.lake.shore);
    assert.ok(Math.abs(height - wave) < 0.05, `${height} on a wave of ${wave}`);
    most = Math.max(most, Math.abs(height));
    lean = Math.max(lean, Math.acos(up.set(0, 1, 0).transformDirection(now).y));
  }
  assert.ok(most > 0.03 && lean > 0.03 && lean < 0.35, `${most} m, ${lean} rad`);
  settle({});
});

test('nothing rests while it still bobs or dives, and what rests keeps to its wave', () => {
  settle({ rain: 1 });
  for (let run = 0; run < 25; run++) { // each one tumbles in another way
    const log = floatingLog();
    const physics = createPhysics([log]);
    const [piece] = log.pieces;
    let [least, most] = [Infinity, -Infinity];
    for (let time = 0; time < 14; time += STEP) {
      waves.time.value = time;
      physics.update(STEP);
      const { x, y, z } = piece.position;
      if (piece.state === 'resting') [least, most] = [Math.min(least, y - waveHeight(lake, x, z)), Math.max(most, y - waveHeight(lake, x, z))];
    }
    assert.ok(!(most - least > 0.15) && !(Math.abs(least) > 0.2), `at rest it lies ${least} to ${most} m over the wave`);
  }
});

const flat = (x, z) => new THREE.Vector3(x, waterHeight(lake), z);
test('a V of waves follows her when she wades, and a narrow furrow when she flies low', () => {
  const wake = createWake();
  const go = (y, speed, seconds = 1.5) => { for (let t = 0; t < seconds; t += STEP) wake.update(STEP, flat(lake.x, lake.z).setY(waterHeight(lake) + y), new THREE.Vector3(speed, 0, 0)); };
  const power = () => Math.hypot(waves.wake.value.z, waves.wake.value.w);
  go(-1, 5);
  assert.ok(power() > 0.6 && waves.wake.value.z > 0.6 && wake.kind === 'wade');
  const wide = waves.wakeWide.value;
  go(-1, 0, 3);
  assert.ok(power() < 0.05, 'it goes when she stands');
  go(1.2, 20);
  assert.ok(power() > 0.5 && wake.kind === 'flight' && waves.wakeWide.value < wide * 0.7);
  go(8, 20, 3);
  assert.ok(power() < 0.05 && wake.kind === null, 'too high');
  for (let t = 0; t < 1; t += STEP) wake.update(STEP, new THREE.Vector3(30, groundHeight(30, 30), 30), new THREE.Vector3(6, 0, 0));
  assert.ok(power() < 0.05 && wake.kind === null, 'on land');
});

test('her wake turns with her softly and has no steps', () => {
  const wake = createWake();
  const feet = flat(lake.x, lake.z).setY(waterHeight(lake) - 1);
  const before = waves.wake.value.clone();
  for (let t = 0; t < 4; t += STEP) {
    wake.update(STEP, feet, new THREE.Vector3(t < 2 ? 6 : 0, 0, t < 2 ? 0 : 6));
    const { z, w } = waves.wake.value;
    assert.ok(Math.hypot(z - before.z, w - before.w) < 0.15, `at ${t}: ${z}, ${w} after ${before.z}, ${before.w}`);
    before.copy(waves.wake.value);
  }
  assert.ok(waves.wake.value.w > 0.6 && Math.abs(waves.wake.value.z) < 0.1);
});

test('a blast makes one round wave that runs outward, gets weaker and ends', () => {
  settle({});
  const from = { x: lake.x, z: lake.z };
  const highestAt = (far) => {
    let [most, when] = [0, 0];
    addRound(from, 0.5);
    for (let t = 0; t < 8; t += STEP) {
      updateWaves(STEP, 5);
      const up = roundHeight(lake.x + far, lake.z);
      if (up > most) [most, when] = [up, t];
    }
    assert.equal(roundHeight(lake.x + far, lake.z), 0, 'it is over');
    return { most, when };
  };
  const [near, further, far] = [4, 9, 16].map(highestAt);
  assert.ok(near.most > 0.15 && near.most > further.most * 1.2 && further.most > far.most * 1.2, `${near.most}, ${further.most}, ${far.most}`);
  assert.ok(near.when < further.when && further.when < far.when);
});

test('the round wave lifts what floats, in the lake only, and dies at the shore', () => {
  settle({});
  waves.time.value = 5;
  const places = [[lake.x + 4, lake.z], [lake.x + lake.r * 1.02, lake.z]];
  const calm = places.map(([x, z]) => waveHeight(lake, x, z));
  addRound({ x: lake.x, z: lake.z }, 0.5);
  addRound({ x: lake.x + lake.r * 1.02 - 4, z: lake.z }, 0.5);
  let [lifted, atShore] = [0, 0];
  for (let t = 0; t < 8; t += STEP) {
    updateWaves(STEP, 5);
    lifted = Math.max(lifted, waveHeight(lake, ...places[0]) - calm[0]);
    atShore = Math.max(atShore, waveHeight(lake, ...places[1]) - calm[1]);
  }
  assert.ok(lifted > 0.15 && atShore < 0.05, `${lifted} and ${atShore}`);
});

test('many blasts at once stay few waves', () => {
  for (let i = 0; i < 40; i++) addRound({ x: lake.x + i, z: lake.z }, 0.5);
  assert.ok(waves.rounds.value.length <= 6);
  for (let t = 0; t < 8; t += STEP) updateWaves(STEP, 5);
  assert.ok(waves.rounds.value.every((round) => round.w === 0));
});

test('only the shore gets wet from waves, not low ground further away', () => {
  // The few words of GLSL in it, as JavaScript
  const code = WET_SHORE.replace(/float wetShoreAt\(vec2 place, float up\) \{/, '').replace(/\}\s*$/, '').replace(/\b(float|vec2) (\w+) =/g, 'let $2 =');
  const wetAt = new Function('place', 'up', 'time', 'abs', 'sin', 'atan', 'length', 'smoothstep', 'vec2', code);
  const wet = (x, z) => wetAt({ x, y: z }, groundHeight(x, z), 0, Math.abs, Math.sin, Math.atan2, (v) => Math.hypot(v.x, v.y),
    (from, to, v) => THREE.MathUtils.smoothstep(v, from, to), (x, y) => ({ x, y }));
  let shore = 0;
  for (const pond of PONDS.filter((p) => p.wobble)) {
    for (let x = pond.x - pond.r * 1.6; x < pond.x + pond.r * 1.6; x += 0.7) for (let z = pond.z - pond.r * 1.6; z < pond.z + pond.r * 1.6; z += 0.7) {
      const away = -shoreDistance(pond, x, z);
      if (away < 0) continue;
      if (away > 6) assert.equal(wet(x, z), 0, `wet ${away.toFixed(1)} m away from the water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      else if (away < 3) {
        const isLow = groundHeight(x, z) < waterHeight(pond) + 0.05;
        if (isLow) assert.ok(wet(x, z) > 0.99, `dry at the water, ${x.toFixed(0)}, ${z.toFixed(0)}`);
        shore += isLow;
      }
    }
  }
  assert.ok(shore > 40, `${shore}`);
});
