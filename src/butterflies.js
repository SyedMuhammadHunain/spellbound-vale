// Butterflies over fields and flowers near her. They come by day in good weather and flee from blasts.
import * as THREE from 'three';
import { fieldAt } from './fields.js';
import { groundHeight, waterAt } from './ground.js';
import { extend } from './ground-shader.js';
import { flowersAt } from './meadow.js';
import { createPaint } from './paint.js';

const COUNT = 40;
const NEAR = [3, 22]; // metres from her, where one can appear
const FAR = 36; // further away it is taken to a new place
const GROWS = 1.5; // seconds until one is there, or gone
const LOOKS_FOR = 4; // places tried in one picture
const FLEES = 7; // metres per second
const COLORS = ['#ffd84a', '#ffffff', '#ff9a3c', '#8ec8ff', '#f28ac0', '#fff2b0'];

const random = (size) => (Math.random() - 0.5) * 2 * size;

// Do butterflies like it here?
const isLiked = (x, z) => !waterAt(x, z) && (fieldAt(x, z)?.inside > 0 || flowersAt(x, z).share > 0.4);

export function createButterflies() {
  const list = Array.from({ length: COUNT }, (_, i) => ({
    position: new THREE.Vector3(), home: null, size: 0, luck: Math.random() * 100, yaw: 0, flap: 0,
    fleeing: new THREE.Vector3(), color: COLORS[i % COLORS.length], own: 0.8 + Math.random() * 0.5,
  }));
  const before = new THREE.Vector3();
  let time = 0;

  function findHome(one, feet) {
    const angle = Math.random() * 6.28;
    const away = NEAR[0] + Math.random() * (NEAR[1] - NEAR[0]);
    const [x, z] = [feet.x + Math.cos(angle) * away, feet.z + Math.sin(angle) * away];
    if (isLiked(x, z)) one.home = { x, z };
  }

  return {
    list,

    // storm: x and z of the whirlwind, w is its strength
    update(dt, { feet, isDay, storm }) {
      time += dt;
      let tries = LOOKS_FOR;
      for (const one of list) {
        const { position, home, fleeing, luck } = one;
        const isLost = home && Math.hypot(home.x - feet.x, home.z - feet.z) > FAR;
        const isOut = isDay && home && !isLost;
        one.size = THREE.MathUtils.clamp(one.size + (isOut ? dt : -dt) / GROWS, 0, 1);
        if (one.size === 0) {
          one.home = null;
          fleeing.set(0, 0, 0);
          if (isDay && tries-- > 0) findHome(one, feet);
          continue;
        }
        if (!one.home) continue;
        if (storm.w > 0 && Math.hypot(position.x - storm.x, position.z - storm.y) < 8) this.frighten({ x: storm.x, y: position.y - 1, z: storm.y }, 8);
        one.home.x += fleeing.x * dt;
        one.home.z += fleeing.z * dt;
        fleeing.multiplyScalar(Math.exp(-dt * 0.9));
        // Two slow rounds and a quick tremble, so no two ways are alike
        const t = time * 0.45 + luck;
        before.copy(position);
        const x = one.home.x + Math.sin(t) * 2.6 + Math.sin(t * 2.7 + luck) * 0.9;
        const z = one.home.z + Math.cos(t * 0.83 + luck) * 2.6 + Math.sin(t * 3.1) * 0.8;
        const tall = fieldAt(x, z)?.inside > 0 ? 1.5 : 0.8;
        position.set(x, groundHeight(x, z) + tall + 0.45 * Math.sin(t * 1.9 + luck) + 0.12 * Math.sin(time * 7 + luck) + Math.min(1.5, fleeing.length() * 0.3), z);
        if (before.distanceToSquared(position) > 1e-6) one.yaw = Math.atan2(position.x - before.x, position.z - before.z);
        one.flap = Math.sin(time * (17 + (luck % 5)) + luck) * (Math.sin(t * 5) > 0.75 ? 0.25 : 1); // now and then it glides
      }
    },

    frighten(point, radius) {
      for (const { position, fleeing } of list) {
        const [dx, dz] = [position.x - point.x, position.z - point.z];
        const away = Math.hypot(dx, dz, position.y - point.y);
        if (away > radius * 2.5) continue;
        const flat = Math.hypot(dx, dz) + 0.01;
        fleeing.set((dx / flat) * FLEES, 0, (dz / flat) * FLEES).add(before.set(random(1), 0, random(1)));
      }
    },
  };
}

// One wing, 1 metre wide, that grows out of the middle to the right. Its rim is dark.
function wingGeometry() {
  const rim = [[0, 0.1], [0.35, 0.62], [0.85, 0.7], [1, 0.42], [0.72, 0.02], [0.8, -0.3], [0.55, -0.62], [0.2, -0.45], [0, -0.12]];
  const [points, colors] = [[], []];
  const add = ([x, z], shade) => { points.push(x, 0, z); colors.push(shade, shade, shade); };
  const inner = rim.map(([x, z]) => [x * 0.78, z * 0.78]);
  for (let i = 0; i < rim.length - 1; i++) {
    for (const p of [[0, 0], inner[i], inner[i + 1]]) add(p, 1);
    for (const p of [inner[i], rim[i], rim[i + 1], inner[i], rim[i + 1], inner[i + 1]]) add(p, 0.2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const WING = 0.18; // metres
export function createButterflyView(scene, { list }) {
  // Thin wings let the light through, so both sides are bright.
  const material = extend(createPaint({ side: THREE.DoubleSide, vertexColors: true }), {}, {
    weather: 'water',
    replaceInFragment: { normal_fragment_begin: 'vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 nonPerturbedNormal = normal;' },
  });
  const mesh = new THREE.InstancedMesh(wingGeometry(), material, list.length * 2);
  const color = new THREE.Color();
  list.forEach((one, i) => { for (const n of [0, 1]) mesh.setColorAt(i * 2 + n, color.set(one.color)); });
  mesh.frustumCulled = false;
  scene.add(mesh);
  const [matrix, turn, wing, size, axis] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 0, 1)];
  const up = new THREE.Vector3(0, 1, 0);
  let isFirst = true;
  return {
    draw() {
      mesh.visible = isFirst || list.some((one) => one.size > 0);
      isFirst = false;
      if (!mesh.visible) return;
      list.forEach((one, i) => {
        const own = Math.max(1e-4, one.size * one.own * WING);
        for (const [n, side] of [[0, 1], [1, -1]]) {
          turn.setFromAxisAngle(up, one.yaw).multiply(wing.setFromAxisAngle(axis, side * (0.35 + one.flap * 0.95)));
          mesh.setMatrixAt(i * 2 + n, matrix.compose(one.position, turn, size.set(own * side, own, own)));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
