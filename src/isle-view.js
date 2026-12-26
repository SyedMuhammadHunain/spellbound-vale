// The island as it is seen: its floor of old stone, the rock under it, the parts of the rim that fall off, the sea
// of clouds far below, the sky of the fight, and the pieces of its statues and stones, which are real pieces of
// the world: they can be cut, lifted and broken as those of any house.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece } from './debris.js';
import { createSign } from './isle-sign.js';
import { ISLE } from './isle.js';
import { chance } from './noise.js';
import { createPaint } from './paint.js';
import { createPuffs } from './rani-cloth.js';
import { addShape } from './shapes.js';

const DROPS = 2.6; // seconds in which a part falls out of sight
const SEA = -75; // metres below its floor
const STONE = ['#6e5a6c', '#5c4b60', '#7b6668'];
const SECTORS = 10;

// A rough rock in a box of one metre
function rockShape(seed) {
  const made = mergeVertices(new THREE.IcosahedronGeometry(0.5, 1).deleteAttribute('uv').deleteAttribute('normal'));
  const { position } = made.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).multiplyScalar(0.72 + 0.5 * chance(i, seed, 495));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  const flat = made.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
for (let i = 0; i < 3; i++) addShape(`isle-rock${i}`, () => rockShape(i + 1));

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- Statues and stones as pieces ----
// A robed guardian with folded arms; broken ones have lost their upper part.
function statue(one, i, y) {
  const pieces = [];
  const [sin, cos] = [Math.sin(-one.facing), Math.cos(-one.facing)];
  const put = (shape, x, h, z, wide, high, deep, color, tip = 0, lean = 0) => pieces.push(createPiece({
    shape, position: V(one.x + cos * x + sin * z, y + h, one.z - sin * x + cos * z), rotation: new THREE.Euler(tip, -one.facing, lean, 'YXZ'),
    scale: V(wide, high, deep), color, layer: pieces.length, matter: 'stone',
  }));
  const tone = STONE[i % 3];
  put('box', 0, 0.4, 0, 2.8, 0.8, 2.8, STONE[1]);
  put('box', 0, 1.05, 0, 2.3, 0.5, 2.3, STONE[0]);
  put('trunk', 0, 2.3, 0, 2.1, 2, 1.8, tone);
  put('trunk', 0, 3.9, 0, 1.75, 1.3, 1.45, tone);
  if (one.isBroken) {
    put('isle-rock1', 0.3, 4.6, 0.1, 1.4, 0.8, 1.2, tone);
    put('isle-rock2', 2.1, 0.45, 1.3, 1.5, 1.1, 1.3, tone); // its head lies beside it
    return pieces;
  }
  put('box', 0, 4.9, 0, 2.1, 0.75, 1.15, STONE[2]); // shoulders
  put('isle-rock0', 0, 5.95, 0.05, 1.15, 1.35, 1.15, STONE[2]); // head
  put('trunk', 0, 6.75, -0.1, 1.45, 0.6, 1.45, STONE[1]);
  for (const s of [-1, 1]) {
    put('log', s * 1.08, 4.15, 0.05, 0.55, 1.6, 0.55, tone, -0.15, s * 0.12);
    put('log', s * 0.6, 3.65, 0.8, 0.45, 1.25, 0.45, tone, 0, s * 1.3);
    put('box', s * 1.25, 6.0, -0.35, 0.3, 2.3, 0.9, STONE[1], 0, -s * 0.28); // high wings of stone
  }
  return pieces;
}

// Everything of the island that can be cut, lifted and broken, as structures of the world
export function isleStructures(isle) {
  const { y } = isle.middle;
  const structure = (kind, thing, pieces) => ({ kind, center: V(thing.x, y + 2, thing.z), pieces, thing });
  return [
    ...isle.statues.map((one, i) => structure('statue', one, statue(one, i, y))),
    ...isle.stones.map((stone, i) => structure('rock', stone, [createPiece({
      shape: `isle-rock${i % 3}`, position: V(stone.x, y + stone.size * 0.42, stone.z), rotation: new THREE.Euler(0, stone.turn, 0),
      scale: V(stone.size * 1.15, stone.size * (0.8 + 0.7 * chance(i, 3, 496)), stone.size), color: STONE[i % 3], matter: 'stone',
    })])),
  ];
}

// ---- The island itself ----
// A flat ring of the floor between two radii, over an angle, with a side of rock below its outer edge
function slab(from, to, start, turn, steps, seed, edge = 2.6) {
  const places = [];
  const colors = [];
  const tone = new THREE.Color();
  const at = (r, a, h) => V(Math.cos(a) * r, h, Math.sin(a) * r);
  const quad = (a, b, c, d, color, shade) => {
    for (const p of [a, c, b, b, c, d]) places.push(p);
    tone.set(color).multiplyScalar(shade);
    for (let i = 0; i < 6; i++) colors.push(tone.r, tone.g, tone.b);
  };
  const rings = Math.max(1, Math.round((to - from) / 4));
  for (let i = 0; i < steps; i++) {
    const [a, b] = [start + (i / steps) * turn, start + ((i + 1) / steps) * turn];
    for (let j = 0; j < rings; j++) { // old paving stones, each a little other
      const [r0, r1] = [from + ((to - from) * j) / rings, from + ((to - from) * (j + 1)) / rings];
      quad(at(r0, a, 0), at(r0, b, 0), at(r1, a, 0), at(r1, b, 0), STONE[Math.floor(chance(i + seed, j, 497) * 3)], 0.78 + 0.3 * chance(i + seed, j, 498));
    }
    quad(at(to, a, 0), at(to, b, 0), at(to - 1, a, -edge - chance(i + seed, 1, 499) * 2), at(to - 1, b, -edge - chance(i + 1 + seed, 1, 499) * 2), '#4a3b52', 0.85 + 0.3 * chance(i, 2, seed));
    if (from > 0) quad(at(from, b, 0), at(from, a, 0), at(from, b, -edge), at(from, a, -edge), '#3a2c42', 1);
  }
  if (turn < Math.PI * 2) for (const [a, flip] of [[start, 1], [start + turn, -1]]) { // the two broken sides
    const [p, q] = flip > 0 ? [from, to] : [to, from];
    quad(at(p, a, 0), at(q, a, 0), at(p, a, -edge - 1), at(q, a, -edge - 1), '#4a3b52', 0.9);
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(places);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The rock underneath, hanging down to a point
function root(radius) {
  const made = new THREE.ConeGeometry(radius, 38, 26, 6, true).rotateX(Math.PI);
  made.translate(0, -21.5, 0);
  const welded = mergeVertices(made.deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
  const { position } = welded.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const rough = p.y > -3 ? 1 : 0.62 + 0.7 * chance(i, 1, 500);
    position.setXYZ(i, p.x * rough, p.y + (p.y > -3 ? 0 : (chance(i, 2, 500) - 0.5) * 7), p.z * rough);
  }
  const flat = welded.toNonIndexed();
  flat.computeVertexNormals();
  const color = new Float32Array(flat.attributes.position.count * 3);
  const tone = new THREE.Color();
  for (let i = 0; i < flat.attributes.position.count; i += 3) {
    tone.set('#43344d').multiplyScalar(0.7 + 0.6 * chance(i, 3, 500));
    for (let k = 0; k < 3; k++) tone.toArray(color, (i + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return flat;
}

// The sky of the fight: deep red at the sea of clouds, night above, long torn clouds; it burns in the third form.
function createSky() {
  const uniforms = { share: { value: 1 }, burns: { value: 0 }, clock: { value: 0 }, purple: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: `varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float share;
      uniform float burns;
      uniform float clock;
      uniform float purple;
      varying vec3 way;
      float dice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(dice(i), dice(i + vec3(1, 0, 0)), f.x), mix(dice(i + vec3(0, 1, 0)), dice(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(dice(i + vec3(0, 0, 1)), dice(i + vec3(1, 0, 1)), f.x), mix(dice(i + vec3(0, 1, 1)), dice(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 d = normalize(way);
        vec3 color = mix(vec3(0.75, 0.2, 0.16), vec3(0.23, 0.035, 0.16), smoothstep(-0.02, 0.22, d.y));
        color = mix(color, vec3(0.04, 0.012, 0.09), smoothstep(0.2, 0.75, d.y));
        vec3 q = d * vec3(3.0, 9.0, 3.0) + vec3(clock * 0.02, 0.0, 0.0);
        float torn = noise3(q) * 0.6 + noise3(q * 2.7) * 0.28 + noise3(q * 7.1) * 0.12;
        float band = smoothstep(0.52, 0.72, torn) * smoothstep(-0.05, 0.1, d.y) * smoothstep(0.85, 0.35, d.y);
        color = mix(color, mix(vec3(0.1, 0.015, 0.07), vec3(0.95, 0.33, 0.2), smoothstep(0.68, 0.8, torn)), band * 0.85);
        float star = step(0.995, dice(floor(d * 190.0))) * smoothstep(0.3, 0.6, d.y);
        color += vec3(0.8, 0.75, 0.9) * star;
        if (burns > 0.0) {
          float lick = noise3(d * vec3(7.0, 5.0, 7.0) - vec3(0.0, clock * 0.5, 0.0)) * 0.65 + noise3(d * 19.0 - vec3(0.0, clock, 0.0)) * 0.35;
          color += vec3(1.3, 0.32, 0.03) * burns * smoothstep(0.55, 0.85, lick) * smoothstep(0.55, 0.0, d.y);
          color = mix(color, color * vec3(1.35, 0.75, 0.6), burns);
        }
        color = mix(color, color * vec3(0.6, 0.35, 1.2) + vec3(0.04, 0.0, 0.12), purple);
        gl_FragColor = vec4(pow(color, vec3(2.2)), share);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 16), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function createIsleView(scene, isle) {
  const group = new THREE.Group();
  group.position.copy(isle.middle);
  scene.add(group);
  const paint = createPaint({ vertexColors: true, side: THREE.DoubleSide, emissive: '#190a1c' });
  const add = (geometry) => {
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const core = add(mergeGeometries([slab(0, ISLE.inner, 0, Math.PI * 2, 48, 1, 1.5), root(ISLE.inner)]));
  // The outer ring in parts: whole parts that bites take away, and what stays beside them
  const turn = (Math.PI * 2) / SECTORS;
  const ring = add(new THREE.BufferGeometry());
  const rock = add(root(ISLE.radius - 1));
  const falling = [];
  let [bitten, radius] = [' ', 0]; // unlike any list of bites, so that the ring is built in the first picture
  function buildRing() {
    const gone = isle.bites;
    const parts = [];
    for (let i = 0; i < 80; i++) {
      const start = (i / 80) * Math.PI * 2;
      const middle = start + Math.PI / 80;
      const bite = gone.find((b) => Math.abs(Math.atan2(Math.sin(middle - b.angle), Math.cos(middle - b.angle))) < ISLE.bite.wide / 2);
      parts.push(slab(ISLE.inner, bite ? bite.from : ISLE.radius, start, Math.PI / 40, 1, i * 7));
    }
    ring.geometry.dispose();
    ring.geometry = mergeGeometries(parts);
  }
  const drop = (mesh, way) => falling.push({ mesh, way, age: 0 });

  const sign = createSign();
  group.add(sign.mesh);
  const sky = createSky();
  group.add(sky.mesh);
  // The sea of clouds far below
  const light = {
    skyColor: { value: new THREE.Color(0.5, 0.2, 0.3) }, rimColor: { value: new THREE.Color(1.0, 0.45, 0.35) },
    underColor: { value: new THREE.Color(1.0, 0.4, 0.2) }, under: { value: 0.3 }, raniClock: { value: 0 }, wake: { value: 1 }, purple: { value: 0 },
  };
  const sea = createPuffs(Array.from({ length: 260 }, (_, i) => {
    const angle = i * 2.39996;
    const r = 25 + 330 * Math.sqrt((i + 0.5) / 260);
    return [Math.cos(angle) * r, SEA - 14 * chance(i, 1, 501), Math.sin(angle) * r, 28 + 26 * chance(i, 2, 501)];
  }), light, { dense: 0.93 });
  sea.renderOrder = 1;
  group.add(sea);
  // Stones that float round it
  const floats = isle.floating.map((stone, i) => {
    const geometry = rockShape(i % 3 + 1);
    const color = new Float32Array(geometry.attributes.position.count * 3);
    for (let k = 0; k < color.length; k += 3) new THREE.Color(STONE[i % 3]).toArray(color, k);
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const mesh = add(geometry);
    mesh.scale.set(stone.size, stone.size * 0.75, stone.size);
    mesh.position.set(stone.x, stone.y, stone.z).sub(isle.middle);
    return mesh;
  });
  let clock = 0;

  return {
    group, sign, sky,
    // form: 1, 2 or 3. names, share: for the sign
    update(dt, { form = 1, names = [], share = 0, purple = 0, clear = 0 } = {}) {
      clock += dt;
      if (isle.radius !== radius) {
        if (radius && isle.radius < radius) { // the outer ring falls, all round
          for (let i = 0; i < SECTORS; i++) drop(add(slab(ISLE.inner, ISLE.radius, i * turn, turn, 8, i * 80)), V(Math.cos((i + 0.5) * turn), 0, Math.sin((i + 0.5) * turn)));
        }
        radius = isle.radius;
        ring.visible = rock.visible = radius === ISLE.radius;
      }
      const now = isle.bites.map((b) => b.angle.toFixed(2)).join();
      if (now !== bitten) {
        if (now.length > bitten.length) {
          const bite = isle.bites.at(-1);
          drop(add(slab(bite.from, ISLE.radius, bite.angle - ISLE.bite.wide / 2, ISLE.bite.wide, 8, 3)), V(Math.cos(bite.angle), 0, Math.sin(bite.angle)));
        }
        bitten = now;
        buildRing();
      }
      for (const part of [...falling]) {
        part.age += dt;
        part.mesh.position.addScaledVector(part.way, dt * 5);
        part.mesh.position.y = -9 * part.age ** 2;
        part.mesh.rotation.set(part.way.z * part.age * 0.3, 0, -part.way.x * part.age * 0.3);
        if (part.age < DROPS) continue;
        group.remove(part.mesh);
        part.mesh.geometry.dispose();
        falling.splice(falling.indexOf(part), 1);
      }
      floats.forEach((mesh, i) => {
        mesh.position.y = isle.floating[i].y - isle.middle.y + Math.sin(clock * 0.4 + i * 2) * 0.7;
        mesh.rotation.y = clock * 0.05 * (i % 2 ? 1 : -1) + i;
      });
      sign.show(names, share, dt);
      sky.uniforms.clock.value = light.raniClock.value = clock;
      sky.uniforms.burns.value += ((form === 3 ? 1 : 0) - sky.uniforms.burns.value) * (1 - Math.exp(-dt));
      sky.uniforms.purple.value = light.purple.value = purple;
      sky.uniforms.share.value = 1 - clear;
    },
    dispose() {
      scene.remove(group);
      group.traverse((one) => { one.geometry?.dispose(); });
    },
  };
}
