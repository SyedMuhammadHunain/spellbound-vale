// Paper lanterns that rise from the villages in the evening and drift away with the wind.
import * as THREE from 'three';
import { groundHeight, VILLAGES } from './ground.js';
import { WIND_WAY } from './storm.js';
import { TOWN } from './town.js';
import { wallDistance } from './walls.js';

export const MOST_LANTERNS = 24;
const HOMES = [...Object.values(VILLAGES), TOWN, { x: 0, z: -2, r: 24 }]; // the last one is her garden
const NEAREST = 3; // villages, from which they rise; most from the first
const WAIT = [0.8, 2.2]; // seconds between two of them
const LASTS = [75, 110];
const RISES = [0.75, 1.25]; // metres per second
const DRIFTS = 0.9;
const SPACE = 4.5; // metres around her in which they turn away

const between = ([least, most]) => least + Math.random() * (most - least);

export function createSkyLanterns() {
  const list = Array.from({ length: MOST_LANTERNS }, () => ({
    position: new THREE.Vector3(), pushed: new THREE.Vector3(), size: 0, age: 0, lasts: 0, rises: 1, luck: Math.random() * 100, turn: 0, rocks: 0,
  }));
  let time = 0;
  let untilNext = 0;

  function start(one, feet, feast) {
    const homes = feast ? [feast] : HOMES.toSorted((a, b) => Math.hypot(a.x - feet.x, a.z - feet.z) - Math.hypot(b.x - feet.x, b.z - feet.z)).slice(0, NEAREST);
    const home = homes[Math.floor(Math.random() ** 2 * homes.length)];
    const [angle, away] = [Math.random() * 6.28, Math.sqrt(Math.random()) * home.r];
    const [x, z] = [home.x + Math.cos(angle) * away, home.z + Math.sin(angle) * away];
    if (wallDistance(x, z) < 2.5) return; // the next picture tries again
    one.position.set(x, groundHeight(x, z) + 1.6, z);
    one.pushed.set(0, 0, 0);
    Object.assign(one, { age: 0.001, lasts: between(LASTS), rises: between(RISES), rocks: 0 });
    untilNext = between(WAIT) / (feast ? 3 : 1);
  }

  return {
    list,
    feast: null, // a place of which all rise, more of them: for her, see dark-story.js

    // share: how much of a lantern evening it is. storm: the whirlwind and, as z, the storm wind
    update(dt, { feet, share, storm }) {
      time += dt;
      untilNext -= dt;
      if (this.feast) share = 1;
      if (share > 0.5 && untilNext < 0) {
        const free = list.find((one) => one.age === 0);
        if (free) start(free, feet, this.feast);
      }
      for (const one of list) {
        if (one.age === 0) continue;
        const { position, pushed, luck } = one;
        one.age += dt * (share > 0.05 ? 1 : 4); // at night, or in rain, they go out sooner
        const left = one.lasts - one.age;
        one.size = THREE.MathUtils.smoothstep(one.age, 0, 2.5) * THREE.MathUtils.smoothstep(left, 0, 8);
        if (left <= 0) {
          Object.assign(one, { age: 0, size: 0 });
          continue;
        }
        const wind = DRIFTS * Math.min(1, one.age / 14) + storm.z * 5;
        const [dx, dy, dz] = [position.x - feet.x, position.y - feet.y - 1, position.z - feet.z];
        const far = Math.hypot(dx, dy, dz) || 0.01;
        if (far < SPACE) {
          const flat = Math.hypot(dx, dz) || 0.01;
          const power = 9 * (1 - far / SPACE) * dt;
          pushed.x += (dx / flat) * power;
          pushed.z += (dz / flat) * power;
        }
        if (storm.w > 0) {
          const [sx, sz] = [position.x - storm.x, position.z - storm.y];
          const pull = storm.w * 26 * Math.exp(-(sx * sx + sz * sz) / 160) * dt;
          const flat = Math.hypot(sx, sz) || 0.01;
          pushed.x += (-sz / flat) * pull;
          pushed.z += (sx / flat) * pull;
          pushed.y += pull * 0.6;
        }
        position.x += (WIND_WAY.x * wind + Math.sin(time * 0.31 + luck) * 0.25 + pushed.x) * dt;
        position.z += (WIND_WAY.z * wind + Math.cos(time * 0.27 + luck) * 0.25 + pushed.z) * dt;
        position.y = Math.max(groundHeight(position.x, position.z) + 1.2, position.y + (one.rises * Math.min(1, 0.35 + one.age / 9) + pushed.y) * dt);
        one.rocks += (Math.min(0.5, pushed.length() * 0.12) - one.rocks) * (1 - Math.exp(-dt * 2.5));
        one.turn += (0.12 + one.rocks) * dt;
        pushed.multiplyScalar(Math.exp(-dt * 0.55));
      }
    },

    // A blast carries off those around it.
    push(point, radius) {
      for (const { position, pushed, age } of list) {
        const far = position.distanceTo(point);
        const reach = radius * 3.5;
        if (age === 0 || far > reach) continue;
        const power = 11 * (1 - far / reach) / (far || 0.01);
        pushed.x += (position.x - point.x) * power;
        pushed.y += (position.y - point.y) * power * 0.4;
        pushed.z += (position.z - point.z) * power;
      }
    },
  };
}

// One lantern, 1 metre high: a paper bag, wide at the top, bright at the flame. Colours are light.
function lanternGeometry() {
  const rings = [[0.27, -0.5, 3], [0.3, -0.42, 2.7], [0.37, -0.1, 1.75], [0.4, 0.22, 1.15], [0.33, 0.42, 0.85], [0.12, 0.5, 0.75]];
  const SIDES = 10;
  const [points, colors, index] = [[], [], []];
  for (const [wide, y, light] of rings) {
    for (let i = 0; i <= SIDES; i++) {
      const angle = (i / SIDES) * Math.PI * 2;
      points.push(Math.cos(angle) * wide, y, Math.sin(angle) * wide);
      const rib = i % 2 ? 1 : 0.8; // folds of the paper
      colors.push(light * rib, light * rib * (0.42 + 0.08 * light), light * rib * (0.1 + 0.07 * light));
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < SIDES; i++) {
      const at = ring * (SIDES + 1) + i;
      index.push(at, at + SIDES + 1, at + 1, at + 1, at + SIDES + 1, at + SIDES + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

const SEEN_FROM = 45; // metres; further away they shrink more slowly, so that they stay lights in the sky
export function createLanternView(scene, { list }) {
  const mesh = new THREE.InstancedMesh(lanternGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), list.length);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const [matrix, turn, tilt, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
  let time = 0;
  let isFirst = true;
  return {
    draw(dt, eyes) {
      time += dt;
      mesh.visible = isFirst || list.some((one) => one.size > 0);
      isFirst = false;
      if (!mesh.visible) return;
      list.forEach((one, i) => {
        const swing = 0.06 + one.rocks;
        tilt.set(Math.sin(time * 1.3 + one.luck) * swing, one.turn, Math.cos(time * 1.1 + one.luck) * swing);
        const own = Math.max(1e-4, one.size * 1.05 * Math.max(1, one.position.distanceTo(eyes) / SEEN_FROM) ** 0.6);
        mesh.setMatrixAt(i, matrix.compose(one.position, turn.setFromEuler(tilt), size.setScalar(own)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
