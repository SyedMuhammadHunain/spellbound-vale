// The picture of the black flame: the dragon (body, ragged mantle of fire, crest, claws, head) and the black
// tongues of fire that it leaves behind. Its way and what it does are in black-flame.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { alongPath, BODY } from './black-flame.js';

const RINGS = 120; // along the body
const AROUND = 12;
const THICK = 1.05; // metres, half as wide as the thickest place
const HEAD = 2.9; // how big the head is
const FLAMES = 1800; // at once
const FINS = 52;
const LEGS = [0.17, 0.2, 0.5, 0.53]; // shares of the body where its four claws grow

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const random = (size) => (Math.random() - 0.5) * 2 * size;
const UP = new THREE.Vector3(0, 1, 0);

const NOISE = `
  float dice(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 at) {
    vec2 cell = floor(at);
    vec2 t = fract(at);
    t = t * t * (3.0 - 2.0 * t);
    return mix(mix(dice(cell), dice(cell + vec2(1.0, 0.0)), t.x), mix(dice(cell + vec2(0.0, 1.0)), dice(cell + 1.0), t.x), t.y);
  }`;

// How thick the body is at a share of its length, from the neck to the tail
export const thickness = (share) => THICK * (share < 0.22 ? lerp(0.5, 1, smoothstep(share, 0, 0.22)) : 1 - 0.95 * ((share - 0.22) / 0.78) ** 1.3);

// Black scales with a purple edge, veins of fire that run to the tail, and a glowing belly
function skinMaterial(clock) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { clock },
    vertexShader: `
      attribute vec2 skin; // metres from the head, and the angle round the body, 0 on top
      varying vec2 at;
      varying vec3 way;
      varying vec3 seen;
      void main() {
        at = skin;
        way = normalize(normalMatrix * normal);
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        seen = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec2 at;
      varying vec3 way;
      varying vec3 seen;
      ${NOISE}
      void main() {
        float facing = abs(dot(normalize(way), normalize(seen)));
        float belly = cos(at.y); // -1 below
        // Scales in rows, each a half moon
        vec2 cell = vec2(at.x * 3.2, at.y * 12.0 / 6.2832);
        cell.y += mod(floor(cell.x), 2.0) * 0.5;
        vec2 scale = fract(cell) - 0.5;
        float edge = length(vec2(scale.x + 0.25, scale.y));
        vec3 color = edge > 0.66 ? vec3(0.055, 0.008, 0.11) : vec3(0.004, 0.0, 0.009) + 0.012 * max(belly, 0.0) * vec3(0.7, 0.2, 1.0);
        float vein = noise(vec2(at.x * 1.1 - clock * 7.0, at.y * 2.4));
        vein = noise(vec2(at.x * 0.7 - clock * 5.0 + vein * 2.0, at.y * 3.0));
        if (vein > 0.75) color = vein > 0.83 ? vec3(1.6, 0.5, 1.9) : vec3(0.3, 0.02, 0.6);
        if (belly < -0.7) color = fract(at.x * 1.5) < 0.22 ? vec3(0.02, 0.0, 0.05) : mix(vec3(0.16, 0.008, 0.32), vec3(0.75, 0.09, 1.1), smoothstep(-0.82, -1.0, belly));
        // A purple edge. It is torn into tongues, so that the body seen along its length is no bright disc.
        float torn = noise(vec2(at.x * 2.3 - clock * 8.0, at.y * 5.0));
        if (facing < 0.28 && torn > 0.42) color = facing < 0.15 && torn > 0.6 ? vec3(1.3, 0.4, 2.0) : vec3(0.24, 0.015, 0.55);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// The mantle of fire: the far side of a wider body, cut into tongues that stream to the tail
function mantleMaterial(clock) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { clock },
    vertexShader: `
      attribute vec2 skin;
      uniform float clock;
      varying vec2 at;
      varying vec3 way;
      varying vec3 seen;
      ${NOISE}
      void main() {
        at = skin;
        way = normalize(normalMatrix * normal);
        float drawn = floor(clock * 16.0) / 16.0;
        float lick = noise(vec2(skin.x * 1.6 - drawn * 11.0, skin.y * 2.6));
        float fade = smoothstep(14.0, 9.0, skin.x);
        vec4 view = modelViewMatrix * vec4(position + normal * (0.2 + 0.85 * lick * lick) * (0.35 + 0.65 * fade), 1.0);
        seen = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec2 at;
      varying vec3 way;
      varying vec3 seen;
      ${NOISE}
      void main() {
        float facing = abs(dot(normalize(way), normalize(seen)));
        float drawn = floor(clock * 16.0) / 16.0;
        float tongue = noise(vec2(at.x * 2.4 - drawn * 14.0 + at.y * 0.8, at.y * 4.5)) * 0.65 + noise(vec2(at.x * 6.0 - drawn * 22.0, at.y * 9.0)) * 0.35;
        float left = tongue - 0.54 + facing * 0.55;
        if (left < 0.12) discard;
        vec3 color = left < 0.155 ? vec3(1.0, 0.18, 1.7) : left < 0.2 ? vec3(0.26, 0.015, 0.6) : vec3(0.008, 0.0, 0.018);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Head, horns and claws: vertex colours, soft light from above and a purple edge. Colours above 1 shine by themselves.
function hornMaterial() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 paint;
      varying vec3 way;
      varying vec3 seen;
      varying float high;
      void main() {
        paint = color;
        mat4 place = modelViewMatrix;
        vec3 turned = normal;
        #ifdef USE_INSTANCING
          place = modelViewMatrix * instanceMatrix;
          turned = mat3(instanceMatrix) * normal;
        #endif
        way = normalize(normalMatrix * turned);
        high = normalize(mat3(modelMatrix) * turned).y;
        vec4 view = place * vec4(position, 1.0);
        seen = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 paint;
      varying vec3 way;
      varying vec3 seen;
      varying float high;
      void main() {
        float facing = abs(dot(normalize(way), normalize(seen)));
        vec3 color = paint;
        if (max(paint.r, paint.b) < 0.99) {
          color *= high > 0.45 ? 1.5 : high > -0.2 ? 1.0 : 0.6;
          if (facing < 0.26) color = mix(color, vec3(0.8, 0.18, 1.6), facing < 0.14 ? 1.0 : 0.45);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function paintBy(geometry, colorAt) {
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) colors.set(colorAt(point.fromBufferAttribute(position, i), i), i * 3);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
const color = (hex, shine = 1) => new THREE.Color(hex).multiplyScalar(shine).toArray();
function clean(geometry) {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  plain.deleteAttribute('uv');
  return plain;
}

// A body along -z from rings [z, half width, top, bottom], closed at both ends
function loft(rings, around = 10) {
  const places = [];
  const index = [];
  rings.forEach(([z, wide, top, bottom], row) => {
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const [s, c] = [Math.sin(angle), Math.cos(angle)];
      places.push(s * wide * (1 - 0.15 * Math.abs(c)), c > 0 ? c ** 0.8 * top : -((-c) ** 0.8) * bottom, z);
      if (row === 0) continue;
      const a = (row - 1) * around + i;
      const b = (row - 1) * around + ((i + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  });
  for (let i = 1; i < around - 1; i++) {
    index.push(0, i, i + 1);
    const last = (rings.length - 1) * around;
    index.push(last, last + i + 1, last + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return clean(geometry);
}

// A horn, whisker or claw: a round rod along a curve that ends in a point. Darker at its root.
function spike(points, thick, root = '#2a0d40', tip = '#e7c8ff', tipShine = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const [steps, around] = [10, 6];
  const geometry = new THREE.TubeGeometry(curve, steps, thick, around, false);
  const { position } = geometry.attributes;
  const middle = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const share = Math.floor(i / (around + 1)) / steps;
    curve.getPointAt(share, middle);
    point.fromBufferAttribute(position, i).sub(middle).multiplyScalar(1 - share ** 0.8 * 0.97).add(middle);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  const [from, to] = [new THREE.Color(root), new THREE.Color(tip).multiplyScalar(tipShine)];
  const tone = new THREE.Color();
  paintBy(geometry, (_, i) => tone.lerpColors(from, to, (Math.floor(i / (around + 1)) / steps) ** 2).toArray());
  return clean(geometry);
}
const both = (make) => [-1, 1].map(make);

// The head looks along -z; its neck is at the origin.
function headGeometry() {
  const skull = loft([[0.35, 0.32, 0.3, 0.26], [0, 0.5, 0.44, 0.2], [-0.45, 0.56, 0.4, 0.12], [-0.78, 0.36, 0.22, 0.1], [-1.2, 0.3, 0.2, 0.08], [-1.62, 0.33, 0.27, 0.08], [-1.85, 0.2, 0.16, 0.06]], 12);
  paintBy(skull, ({ y, z }) => color(y > 0.2 && z > -0.6 ? '#130521' : y < 0 ? '#2a0840' : '#0a0213'));
  const parts = [skull];
  for (const s of [-1, 1]) {
    // Two great horns that sweep back and curl up, two smaller ones below them
    parts.push(spike([[s * 0.28, 0.32, -0.15], [s * 0.52, 0.68, 0.35], [s * 0.66, 0.82, 1], [s * 0.62, 1.1, 1.6], [s * 0.5, 1.55, 1.9]], 0.17));
    parts.push(spike([[s * 0.44, 0.1, 0.05], [s * 0.75, 0.22, 0.45], [s * 0.95, 0.18, 0.95], [s * 1.12, 0.36, 1.35]], 0.11));
    parts.push(spike([[s * 0.34, -0.02, 0.15], [s * 0.6, -0.2, 0.5], [s * 0.66, -0.34, 1]], 0.09));
    // A heavy brow that runs out into a spike
    parts.push(spike([[s * 0.16, 0.27, -0.92], [s * 0.36, 0.45, -0.68], [s * 0.53, 0.44, -0.34], [s * 0.72, 0.62, 0.15]], 0.1, '#14051f', '#9d5ae0'));
    // Burning eyes, slanted like a hunter's
    const eye = clean(new THREE.SphereGeometry(1, 10, 8));
    eye.scale(0.085, 0.095, 0.23).rotateX(0.16).rotateY(s * 0.22).translate(s * 0.45, 0.24, -0.66);
    parts.push(paintBy(eye, () => [2.3, 1.1, 2.2]));
    const pupil = clean(new THREE.SphereGeometry(1, 8, 6));
    pupil.scale(0.035, 0.085, 0.035).translate(s * 0.515, 0.24, -0.68);
    parts.push(paintBy(pupil, () => [0.05, 0, 0.12]));
    // Long whiskers that stream behind
    parts.push(spike([[s * 0.24, 0.06, -1.6], [s * 0.66, 0.2, -1.5], [s * 1.0, 0.05, -0.7], [s * 0.95, -0.25, 0.4], [s * 1.35, -0.12, 1.5]], 0.045, '#7a22c8', '#ff9af2', 1.8));
    // Nostrils that smoke, and a mane of fire at the cheeks
    parts.push(spike([[s * 0.17, 0.2, -1.66], [s * 0.21, 0.34, -1.55], [s * 0.24, 0.36, -1.38]], 0.06, '#1a0628', '#c06aff'));
    for (let i = 0; i < 4; i++) {
      parts.push(spike([[s * 0.4, 0.12 - i * 0.13, 0.05 + i * 0.05], [s * (0.72 + i * 0.03), 0.12 - i * 0.2, 0.5], [s * (0.7 + i * 0.05), 0.2 - i * 0.24, 1.05 - i * 0.05]], 0.08, '#2c0848', '#b84cff', 1.5));
    }
    // Upper teeth
    for (const [z, long, wide] of [[-1.74, 0.3, 0.05], [-1.5, 0.17, 0.035], [-1.26, 0.15, 0.033], [-1.02, 0.17, 0.036], [-0.8, 0.12, 0.03]]) {
      parts.push(spike([[s * (z < -1.6 ? 0.17 : 0.24), -0.03, z], [s * (z < -1.6 ? 0.2 : 0.26), -0.03 - long * 0.6, z - 0.02], [s * (z < -1.6 ? 0.17 : 0.23), -0.04 - long, z + 0.05]], wide, '#c9a8e8', '#ffffff'));
    }
  }
  // A blade on its nose, and three on its crown
  parts.push(spike([[0, 0.26, -1.55], [0, 0.55, -1.45], [0, 0.72, -1.15]], 0.08));
  for (let i = 0; i < 3; i++) parts.push(spike([[0, 0.38, -0.3 + i * 0.28], [0, 0.72 - i * 0.05, -0.05 + i * 0.3], [0, 0.85 - i * 0.08, 0.35 + i * 0.3]], 0.09 - i * 0.012, '#24093a', '#b866ff', 1.3));
  // The fire deep in its throat
  const throat = clean(new THREE.SphereGeometry(1, 10, 8));
  throat.scale(0.12, 0.05, 0.22).translate(0, -0.06, -0.55);
  parts.push(paintBy(throat, () => [1.5, 0.3, 1.5]));
  return mergeGeometries(parts);
}

// The lower jaw, hung at the back of the head
function jawGeometry() {
  const jaw = loft([[0.15, 0.3, 0.06, 0.2], [-0.35, 0.34, 0.05, 0.22], [-0.9, 0.22, 0.05, 0.14], [-1.4, 0.19, 0.05, 0.12], [-1.66, 0.08, 0.04, 0.07]]);
  paintBy(jaw, ({ y }) => color(y > 0.02 ? '#3c0a58' : '#0c0214'));
  const parts = [jaw];
  for (const s of [-1, 1]) {
    for (const [z, long] of [[-1.55, 0.26], [-1.3, 0.14], [-1.06, 0.13], [-0.84, 0.15]]) {
      parts.push(spike([[s * 0.15, 0.02, z], [s * 0.17, 0.02 + long * 0.6, z], [s * 0.14, 0.03 + long, z + 0.04]], 0.033, '#c9a8e8', '#ffffff'));
    }
    parts.push(spike([[s * 0.24, -0.12, -0.5], [s * 0.42, -0.34, -0.05], [s * 0.45, -0.4, 0.55]], 0.08));
  }
  for (let i = 0; i < 3; i++) parts.push(spike([[0, -0.14, -1.25 + i * 0.32], [0, -0.38, -1.02 + i * 0.34], [0, -0.44, -0.7 + i * 0.36]], 0.055, '#2a0d40', '#b866ff', 1.2));
  return mergeGeometries(parts);
}

// An arm with three claws. It reaches down and ahead from the origin.
function legGeometry() {
  const arm = spike([[0, 0, 0], [0.42, -0.2, 0.32], [0.55, -0.62, 0.02], [0.58, -0.82, -0.2]], 0.24, '#14041f', '#3a1060');
  const parts = [arm];
  for (const [x, z] of [[-0.18, -0.34], [0.06, -0.42], [0.3, -0.3]]) {
    parts.push(spike([[0.5, -0.66, -0.06], [0.52 + x * 0.8, -0.82, -0.1 + z * 0.6], [0.52 + x, -1.16, -0.08 + z]], 0.075, '#3a1060', '#f0d8ff', 1.2));
  }
  return mergeGeometries(parts);
}

// A tube that is shaped anew for every picture
function createBody(material) {
  const geometry = new THREE.BufferGeometry();
  const places = new Float32Array(RINGS * (AROUND + 1) * 3);
  const normals = new Float32Array(places.length);
  const skin = new Float32Array(RINGS * (AROUND + 1) * 2);
  const index = [];
  for (let ring = 0; ring < RINGS; ring++) {
    for (let i = 0; i <= AROUND; i++) skin.set([(ring / (RINGS - 1)) * BODY, (i / AROUND) * Math.PI * 2], (ring * (AROUND + 1) + i) * 2);
  }
  for (let ring = 0; ring < RINGS - 1; ring++) for (let i = 0; i < AROUND; i++) {
    const a = ring * (AROUND + 1) + i;
    index.push(a, a + AROUND + 1, a + 1, a + 1, a + AROUND + 1, a + AROUND + 2);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('skin', new THREE.BufferAttribute(skin, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, geometry, places, normals };
}

function createFlames(clock) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const row = (size) => new THREE.InstancedBufferAttribute(new Float32Array(FLAMES * size), size).setUsage(THREE.DynamicDrawUsage);
  const [start, speed, life] = [row(4), row(3), row(3)]; // place and size; metres per second; born, how long, seed
  life.array.fill(-99);
  geometry.setAttribute('start', start);
  geometry.setAttribute('speed', speed);
  geometry.setAttribute('life', life);
  geometry.instanceCount = FLAMES;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { clock },
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 start; attribute vec3 speed; attribute vec3 life;
      uniform float clock;
      varying vec2 at; varying float age; varying float seed;
      void main() {
        age = (clock - life.x) / max(life.y, 0.01);
        at = position.xy;
        seed = life.z;
        if (age < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float past = clock - life.x;
        vec3 place = start.xyz + speed * past * (1.0 - 0.4 * age) + vec3(0.0, past * past * 1.6, 0.0);
        float size = start.w * smoothstep(0.0, 0.12, age) * (1.0 - age * age * 0.8);
        vec4 view = viewMatrix * vec4(place, 1.0);
        size *= clamp(-view.z / 11.0, 0.25, 1.0); // before her eyes they would hide the world
        view.xy += position.xy * size * vec2(0.75, 1.5);
        gl_Position = projectionMatrix * view;
      }`,
    // A tongue with a black heart and a purple rim, which tears apart as it rises
    fragmentShader: `
      uniform float clock;
      varying vec2 at; varying float age; varying float seed;
      ${NOISE}
      void main() {
        float drawn = floor(clock * 14.0) / 14.0;
        float high = at.y * 0.5 + 0.5;
        float sway = 0.34 * sin(high * 5.0 + seed * 30.0 - drawn * 14.0) * high;
        float inside = 0.95 * sqrt(min(high * 2.6, 1.0)) * pow(1.0 - high, 0.7) - abs(at.x + sway);
        inside -= noise(at * 3.5 + vec2(seed * 40.0, -drawn * 9.0)) * (0.18 + age * 0.75);
        if (inside < 0.0) discard;
        vec3 rim = age < 0.2 ? vec3(1.6, 0.5, 1.9) : age < 0.6 ? vec3(0.8, 0.12, 1.5) : vec3(0.3, 0.02, 0.7);
        vec3 color = inside < 0.08 ? rim : inside < 0.15 ? vec3(0.17, 0.01, 0.4) : vec3(0.008, 0.0, 0.018);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  let next = 0;
  let livesUntil = -1;
  let changed = false;
  return {
    mesh,
    add(point, size, seconds, velocity = null, delay = 0) {
      start.array.set([point.x, point.y, point.z, size], next * 4);
      speed.array.set(velocity ? [velocity.x, velocity.y, velocity.z] : [random(0.3), 0.5 + Math.random(), random(0.3)], next * 3);
      life.array.set([clock.value + delay, seconds, Math.random()], next * 3);
      next = (next + 1) % FLAMES;
      livesUntil = Math.max(livesUntil, clock.value + delay + seconds);
      changed = true;
    },
    get isAlive() { return clock.value < livesUntil; },
    send() {
      if (!changed) return;
      for (const attribute of [start, speed, life]) attribute.needsUpdate = true;
      changed = false;
    },
  };
}

export function createDragonView(scene) {
  const clock = { value: 0 };
  const body = createBody(skinMaterial(clock));
  const mantle = new THREE.Mesh(body.geometry, mantleMaterial(clock));
  const horn = hornMaterial();
  const head = new THREE.Group();
  const jaw = new THREE.Mesh(jawGeometry(), horn);
  jaw.position.set(0, -0.14, 0);
  head.add(new THREE.Mesh(headGeometry(), horn), jaw);
  const legs = new THREE.InstancedMesh(legGeometry(), horn, LEGS.length);
  const finGeometry = new THREE.BufferGeometry();
  const finPlaces = new Float32Array(FINS * 9);
  const finColors = new Float32Array(FINS * 9);
  for (let i = 0; i < FINS; i++) finColors.set([...color('#1a0530'), ...color('#1a0530'), ...color('#d060ff', 1.7)], i * 9);
  finGeometry.setAttribute('position', new THREE.BufferAttribute(finPlaces, 3).setUsage(THREE.DynamicDrawUsage));
  finGeometry.setAttribute('color', new THREE.BufferAttribute(finColors, 3));
  finGeometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(FINS * 9), 3).setUsage(THREE.DynamicDrawUsage));
  const fins = new THREE.Mesh(finGeometry, horn);
  const flames = createFlames(clock);
  const parts = [body.mesh, mantle, head, legs, fins];
  for (const part of [mantle, head, legs, fins]) part.traverse((one) => { one.frustumCulled = false; });
  scene.add(...parts, flames.mesh);

  // The frame of every ring: its middle, the way it goes, and aside and up of it
  const spine = Array.from({ length: RINGS }, () => ({ at: new THREE.Vector3(), on: new THREE.Vector3(), side: new THREE.Vector3(), up: new THREE.Vector3(), thick: 0 }));
  const [ahead, behind, point, velocity] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const matrix = new THREE.Matrix4();
  const back = new THREE.Vector3();
  let isFirst = true;
  let now = null;
  let emitted = 0;

  function shapeSpine({ path, length, s, age }) {
    let side = null;
    spine.forEach((ring, k) => {
      const share = k / (RINGS - 1);
      const metres = s - share * BODY;
      alongPath(path, metres, ring.at);
      alongPath(path, metres + 0.4, ahead);
      alongPath(path, metres - 0.4, behind);
      ring.on.subVectors(ahead, behind);
      if (ring.on.lengthSq() < 1e-6) ring.on.copy(k ? spine[k - 1].on : UP);
      ring.on.normalize();
      // Aside stays as close as it can to the ring before, so that the body never twists
      if (side) ring.side.copy(side);
      else ring.side.crossVectors(ring.on, UP);
      ring.side.addScaledVector(ring.on, -ring.side.dot(ring.on));
      if (ring.side.lengthSq() < 1e-6) ring.side.set(1, 0, 0);
      side = ring.side.normalize();
      ring.up.crossVectors(ring.side, ring.on);
      // It winds as it flies
      const wave = smoothstep(share, 0.02, 0.3);
      const phase = share * 17 - age * 9;
      ring.at.addScaledVector(ring.side, Math.sin(phase) * 0.42 * wave).addScaledVector(ring.up, Math.cos(phase) * 0.24 * wave);
      const isThere = metres > 0.05 && metres < length;
      ring.thick = isThere ? thickness(share) * smoothstep(metres, 0, 9) * smoothstep(length - metres, 0, 1.2) : 0;
    });
  }

  function shapeBody() {
    const { places, normals, geometry } = body;
    spine.forEach(({ at, side, up, thick }, ring) => {
      for (let i = 0; i <= AROUND; i++) {
        const angle = (i / AROUND) * Math.PI * 2;
        point.copy(side).multiplyScalar(Math.sin(angle)).addScaledVector(up, Math.cos(angle));
        const n = (ring * (AROUND + 1) + i) * 3;
        normals[n] = point.x;
        normals[n + 1] = point.y;
        normals[n + 2] = point.z;
        places[n] = at.x + point.x * thick;
        places[n + 1] = at.y + point.y * thick;
        places[n + 2] = at.z + point.z * thick;
      }
    });
    geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
  }

  function shapeFins(age) {
    const { array } = finGeometry.attributes.position;
    const normal = finGeometry.attributes.normal.array;
    for (let i = 0; i < FINS; i++) {
      const k = 2 + Math.floor((i / FINS) * (RINGS - 6));
      const [one, next] = [spine[k], spine[k + 3]];
      const tall = one.thick * (i % 2 ? 1 : 1.55) * (1 + 0.25 * Math.sin(age * 23 + i * 2.3));
      point.copy(one.at).addScaledVector(one.up, one.thick * 0.85);
      point.toArray(array, i * 9);
      point.copy(next.at).addScaledVector(next.up, next.thick * 0.85);
      point.toArray(array, i * 9 + 3);
      point.addScaledVector(one.up, tall).addScaledVector(one.on, -tall * 0.9);
      point.toArray(array, i * 9 + 6);
      for (let n = 0; n < 3; n++) one.side.toArray(normal, i * 9 + n * 3);
    }
    finGeometry.attributes.position.needsUpdate = finGeometry.attributes.normal.needsUpdate = true;
  }

  function placeLegs(age) {
    LEGS.forEach((share, i) => {
      const ring = spine[Math.round(share * (RINGS - 1))];
      const s = i % 2 ? 1 : -1;
      const size = ring.thick / THICK;
      const kick = Math.sin(age * 7 + i * 1.7) * 0.35;
      back.copy(ring.on).negate();
      matrix.makeBasis(ahead.copy(ring.side).multiplyScalar(s), ring.up, back);
      matrix.multiply(new THREE.Matrix4().makeRotationX(kick));
      matrix.scale(point.setScalar(size * 1.15));
      matrix.setPosition(point.copy(ring.at).addScaledVector(ring.side, s * ring.thick * 0.7).addScaledVector(ring.up, -ring.thick * 0.3));
      legs.setMatrixAt(i, matrix);
    });
    legs.instanceMatrix.needsUpdate = true;
  }

  function placeHead({ s, length, age }) {
    const neck = spine[0];
    // It comes out of the wand small, and is gone in the burst at the end.
    const size = HEAD * lerp(0.15, 1, smoothstep(s, 0, 11)) * (s > length ? Math.max(0, 1 - (s - length) / 1.5) : 1);
    head.visible = size > 0.01;
    head.scale.setScalar(Math.max(size, 0.001));
    back.copy(neck.on).negate();
    matrix.makeBasis(ahead.crossVectors(neck.up, back), point.crossVectors(back, ahead), back);
    head.quaternion.setFromRotationMatrix(matrix);
    head.position.copy(neck.at);
    // It roars as it breaks out, and again as it rears up.
    const roar = Math.max(smoothstep(age, 0.05, 0.3) * (1 - smoothstep(age, 0.6, 1)), smoothstep(s, length - 9, length - 6));
    jaw.rotation.x = -(0.2 + 0.5 * roar + 0.07 * Math.sin(age * 13));
  }

  // Tongues of fire tear off all along the body, and most off the head and the tail.
  function shed(dt, { length, s }) {
    if (s > length + BODY) return;
    for (emitted = Math.min(emitted + dt * 170, 30); emitted >= 1; emitted--) {
      const k = Math.random() < 0.2 ? RINGS - 1 - Math.floor(Math.random() * 14) : Math.floor(Math.random() ** 1.3 * RINGS);
      const { at, side, up, on, thick } = spine[k];
      if (thick === 0) continue;
      const angle = Math.random() * 6.28;
      point.copy(at).addScaledVector(side, Math.sin(angle) * thick).addScaledVector(up, Math.cos(angle) * thick);
      velocity.copy(on).multiplyScalar(-2 - Math.random() * 2.5).addScaledVector(side, Math.sin(angle) * 1.4).addScaledVector(up, Math.cos(angle) * 1.4);
      flames.add(point, 0.12 + thick * (0.25 + Math.random() * 0.4), 0.25 + Math.random() * 0.4, velocity);
    }
  }

  return {
    flame: flames.add,
    // dragon: see black-flame.js; null when there is none
    show(dragon) { now = dragon; },
    update(dt) {
      clock.value += dt;
      for (const part of parts) part.visible = isFirst || Boolean(now);
      if (now) {
        shapeSpine(now);
        shapeBody();
        shapeFins(now.age);
        placeLegs(now.age);
        placeHead(now);
        shed(dt, now);
      }
      flames.send();
      flames.mesh.visible = isFirst || flames.isAlive; // the first picture, behind the menu, prepares it
      isFirst = false;
    },
  };
}
