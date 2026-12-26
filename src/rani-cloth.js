// What moves in the wind on the Demon Rani, made in code: long white hair that ends in cloud, the cloak and robe
// that close her from every side and become clouds further down, and those clouds. All sway in the shader.
import * as THREE from 'three';
import { LIGHT } from './rani-paint.js';
import { chance } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, smoothstep } = THREE.MathUtils;
export const SKULL = { y: 1.672, z: -0.006, wide: 0.084, high: 0.103, deep: 0.1 };

// ---- Locks: full, soft strands along paths, thick at the middle and pointed at the end ----
function strands(list, { steps = 16, sides = 6, flat = 0.55 } = {}) {
  const position = [];
  const normal = [];
  const along = [];
  const seed = [];
  const index = [];
  for (const { path, wide, own } of list) {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => V(...p)));
    const start = position.length / 3;
    const [at, way, out, side] = [V(), V(), V(), V()];
    for (let s = 0; s <= steps; s++) {
      const share = s / steps;
      curve.getPoint(share, at);
      curve.getTangent(share, way);
      out.set(at.x, (at.y - SKULL.y) * (at.y > SKULL.y ? 1 : 0.1), at.z - SKULL.z + 0.01).normalize(); // away from her head and back
      side.crossVectors(way, out).normalize();
      out.crossVectors(side, way).normalize();
      const w = wide * (0.35 + 0.65 * Math.sin(Math.min(1, share * 2.2) * Math.PI / 2)) * (1 - share ** 2.2) + 0.0008;
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2;
        const [a, b] = [Math.cos(angle), Math.sin(angle)];
        position.push(at.x + side.x * w * a + out.x * w * flat * b, at.y + side.y * w * a + out.y * w * flat * b, at.z + side.z * w * a + out.z * w * flat * b);
        const n = side.clone().multiplyScalar(a * flat).addScaledVector(out, b).normalize();
        normal.push(n.x, n.y, n.z);
        along.push(share);
        seed.push(own + i / sides);
      }
    }
    for (let s = 0; s < steps; s++) for (let i = 0; i < sides; i++) {
      const a = start + s * sides + i;
      const b = start + s * sides + ((i + 1) % sides);
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  geometry.setIndex(index);
  return geometry;
}

// A point on her skull. around: 0 is the front; down: 0 is the crown of the head
const onSkull = (around, down, out = 1) => [Math.sin(around) * Math.sin(down) * SKULL.wide * out, SKULL.y + Math.cos(down) * SKULL.high * out, SKULL.z + Math.cos(around) * Math.sin(down) * SKULL.deep * out];
// How far down the hair grows: a high brow in front, to the nape behind
export const hairline = (around) => {
  const a = Math.abs(around);
  return a < 1 ? lerp(0.8, 1.05, a) + 0.07 * Math.max(0, 1 - a * 5) : lerp(1.05, 2.25, smoothstep(a, 1, 2.3));
};

// The hair that lies on her head, down to the hairline
export function scalp(sides = 56, levels = 10) {
  const position = [];
  const index = [];
  const along = [];
  const seed = [];
  for (let l = 0; l <= levels; l++) for (let i = 0; i <= sides; i++) {
    const around = (i / sides) * Math.PI * 2 - Math.PI;
    const down = 0.02 + (l / levels) * hairline(around);
    position.push(...onSkull(around, down, 1.012 + 0.03 * Math.sin((l / levels) * Math.PI)));
    along.push((l / levels) * 0.2);
    seed.push(chance(i % sides, 1, 460) + l * 0.001);
  }
  for (let l = 0; l < levels; l++) for (let i = 0; i < sides; i++) {
    const a = l * (sides + 1) + i;
    index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// All flow the same way, so that they lie together as one mass of hair.
export function locks() {
  const list = [];
  const luck = (i, k) => chance(i, k, 461);
  // The great fall behind her: two layers from the crown down over back and shoulders
  for (let i = 0; i < 22; i++) {
    const under = i >= 12;
    const t = under ? (i - 12 + 0.5) / 10 : (i + 0.5) / 12; // from her right to her left
    const around = Math.PI + (t - 0.5) * 4.1;
    const x = (0.5 - t) * 2;
    const spread = Math.abs(x) ** 0.8 * Math.sign(x);
    const deep = under ? 0.02 : 0;
    const end = 0.86 + 0.16 * luck(i, 2) + Math.abs(x) * 0.1;
    list.push({ wide: 0.036 + 0.008 * luck(i, 3), own: luck(i, 4), path: [
      onSkull(around * 0.92 + 0.25, under ? 0.7 : 0.22, 0.99), onSkull(around, hairline(around) * (under ? 0.85 : 0.72), 1.09),
      [spread * 0.115, 1.56, -0.13 + Math.abs(x) * 0.07 + deep],
      [spread * 0.17, 1.42, -0.215 + Math.abs(x) * 0.06 + deep],
      [spread * 0.23 + 0.035, 1.2, -0.3 + Math.abs(x) * 0.05 + deep],
      [spread * 0.3 + 0.11, end, -0.39 + Math.abs(x) * 0.05 + deep],
    ] });
  }
  // Two locks on each side that frame her face and fall before her shoulders
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    const n = i >> 1;
    const around = s * (0.8 + n * 0.22);
    const x = s * (0.087 + n * 0.014);
    list.push({ wide: [0.017, 0.022, 0.02][n], own: luck(i, 12), path: [
      onSkull(s * (0.05 + n * 0.2), 0.45 + n * 0.1, 1.02), onSkull(around, hairline(around) * 0.9, 1.1),
      [x * 1.08, 1.63, 0.035 - n * 0.022], [x * 1.05, 1.55, 0.035 - n * 0.015], [x * 1.45, 1.475, 0.075 - n * 0.01], [x * 2, 1.385 - n * 0.02, 0.13 - n * 0.02], [x * 2.1 + 0.02, 1.22 - n * 0.04, 0.16 - n * 0.02],
    ] });
  }
  // And one long stream that the wind carries out to her left, as has always been seen from afar
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    list.push({ wide: 0.045 + 0.015 * luck(i, 17), own: luck(i, 18), path: [
      onSkull(1.9 + t * 0.7, 0.45 + t * 0.6, 0.99), onSkull(2.0 + t * 0.5, 1.4, 1.1),
      // one soft wave: down with its weight, then lifted by the wind, the tips close together
      [0.16, 1.53 - 0.06 * t, -0.19], [0.28, 1.43 - 0.05 * t, -0.26], [0.42, 1.39 - 0.02 * t, -0.3],
      [0.56 + 0.03 * t, 1.43 + 0.02 * luck(i, 19), -0.33], [0.64 + 0.18 * luck(i, 16), 1.53 - 0.04 * t, -0.34],
    ] });
  }
  return strands(list);
}

const HAIR_VERTEX = `
  attribute float along;
  attribute float seed;
  uniform float raniClock;
  uniform float gust;
  varying float vAlong;
  varying float vSeed;
  varying vec3 atRest;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  #include <common>
  #include <skinning_pars_vertex>
  void main() {
    atRest = position;
    vAlong = along;
    vSeed = seed;
    float swing = along * along;
    vec3 moved = position;
    moved.x += swing * (0.03 * sin(raniClock * 0.55 + position.y * 4.0) + 0.006 * sin(raniClock * 1.3 + position.y * 11.0 + position.x * 9.0));
    moved.y += swing * 0.018 * sin(raniClock * 0.7 + position.x * 6.0);
    moved.z += swing * 0.024 * sin(raniClock * 0.45 + position.y * 5.0);
    // a storm throws it across her eyes
    float front = smoothstep(0.02, 0.06, position.z) * smoothstep(1.45, 1.55, position.y);
    moved.x -= sign(position.x) * gust * front * 0.085 * (0.6 + 0.4 * sin(raniClock * 6.0 + seed * 11.0));
    moved.z += gust * front * 0.04;
    moved.x += gust * swing * 0.1;
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    vec3 transformed = moved;
    #include <skinning_vertex>
    vNormalW = normalize(mat3(modelMatrix) * objectNormal);
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const HAIR_FRAGMENT = `
  varying float vAlong;
  varying float vSeed;
  varying vec3 atRest;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  ${LIGHT}
  void main() {
    // the ends melt into cloud
    float wisp = noise3(atRest * 24.0 - vec3(raniClock * 0.25, 0.0, 0.0)) * 0.65 + noise3(atRest * 63.0) * 0.35;
    if (smoothstep(0.68, 1.03, vAlong) > wisp) discard;
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 view = normalize(cameraPosition - vWorld);
    float strand = noise3(vec3(vSeed * 37.0, vAlong * 2.0, 0.0));
    vec3 base = mix(vec3(0.6, 0.57, 0.72), vec3(0.78, 0.74, 0.8), strand);
    vec3 color = lit(base, vec3(0.27, 0.2, 0.4), n, view, 0.35);
    float band = smoothstep(0.045, 0.0, abs(vAlong - 0.16 - 0.04 * strand - 0.1 * n.y)) * smoothstep(0.0, 0.5, dot(n, keyDir));
    color = min(color + vec3(0.12, 0.1, 0.14) * band, vec3(0.93));
    color = mix(color, color * 0.55 + skyColor * 0.9, smoothstep(0.65, 0.97, vAlong));
    if (burn > 0.0) color = mix(color, vec3(2.6, 0.75, 0.08), burn * smoothstep(0.55, 0.7, noise3(atRest * 20.0 - vec3(0.0, raniClock * 3.0, 0.0))) * smoothstep(0.25, 0.6, vAlong));
    gl_FragColor = finish(color, atRest);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const createHairPaint = (light) => new THREE.ShaderMaterial({ uniforms: { ...light }, vertexShader: HAIR_VERTEX, fragmentShader: HAIR_FRAGMENT, side: THREE.DoubleSide });

// ---- Cloak and robe ----
// A sheet that falls from the upper edge. edge(u, down) gives a place, u across from 0 to 1.
function sheet(across, down, edge, inner) {
  const position = [];
  const uv = [];
  const index = [];
  const lined = [];
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    position.push(...edge(i / across, j / down));
    uv.push(i / across, j / down);
    lined.push(inner);
  }
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i;
    index.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('lined', new THREE.Float32BufferAttribute(lined, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function cloth() {
  // The cloak: fastened on the shoulders, falling behind and to both sides, wider and wider
  const cloak = sheet(48, 26, (u, d) => {
    const a = (u - 0.5) * 2; // -1 to 1
    const fold = 1 + 0.11 * d * Math.sin(u * 62) + 0.05 * d * Math.sin(u * 27 + 2);
    const wide = lerp(0.27, 1.02, d ** 0.85);
    return [Math.sin(a * 1.45) * wide * fold, 1.475 - d * 1.45 - (1 - Math.abs(a)) * 0.01, -(0.085 + Math.cos(a * 1.45) * lerp(0.075, 0.5, d)) * fold + Math.abs(a) ** 3 * d * 0.28];
  }, 0);
  // The robe under the armour: all round her, from the belt down
  const robe = sheet(56, 18, (u, d) => {
    const angle = u * Math.PI * 2;
    const fold = 1 + 0.12 * d * Math.sin(angle * 17) + 0.07 * d * Math.sin(angle * 9 + 1);
    const wide = lerp(0.168, 0.5, d ** 1.3);
    return [Math.sin(angle) * wide * fold, 0.99 - d * 0.95, Math.cos(angle) * wide * 0.74 * fold - 0.02];
  }, 1);
  return [cloak, robe];
}

const CLOTH_VERTEX = `
  attribute float lined;
  uniform float raniClock;
  varying vec2 at;
  varying float vLined;
  varying vec3 atRest;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    at = uv;
    vLined = lined;
    atRest = position;
    float swing = uv.y * uv.y;
    vec3 moved = position;
    float wave = sin(raniClock * 0.6 + uv.x * 19.0 - uv.y * 5.0) + 0.5 * sin(raniClock * 1.1 + uv.x * 41.0 - uv.y * 9.0);
    moved.x += swing * 0.035 * wave * sign(position.x);
    moved.z += swing * 0.05 * wave;
    vec3 n = normal;
    n.x += swing * 0.55 * cos(raniClock * 0.6 + uv.x * 19.0 - uv.y * 5.0);
    vNormalW = normalize(mat3(modelMatrix) * n);
    vec4 world = modelMatrix * vec4(moved, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const CLOTH_FRAGMENT = `
  varying vec2 at;
  varying float vLined;
  varying vec3 atRest;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  ${LIGHT}
  void main() {
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 view = normalize(cameraPosition - vWorld);
    bool inside = !gl_FrontFacing && vLined < 0.5;
    vec3 base = inside ? vec3(0.42, 0.02, 0.07) : vec3(0.17, 0.035, 0.12);
    if (vLined > 0.5) base = mix(vec3(0.25, 0.012, 0.06), vec3(0.11, 0.015, 0.08), step(0.075, abs(fract(at.x * 8.0) - 0.5)));
    vec3 color = lit(base, base * 0.3, n, view, 0.65);
    // deep folds catch a low light even from behind
    color += base * 0.55 * (0.5 + 0.5 * sin(at.x * (vLined < 0.5 ? 62.0 : 107.0) + 1.0)) * smoothstep(0.9, 0.2, at.y);
    // golden borders: down the two front edges of the cloak, and the seams of the robe
    float border = vLined < 0.5 ? max(smoothstep(0.018, 0.012, min(at.x, 1.0 - at.x)), smoothstep(0.003, 0.0, abs(min(at.x, 1.0 - at.x) - 0.032)))
      : smoothstep(0.006, 0.0, abs(abs(fract(at.x * 8.0) - 0.5) - 0.075));
    border = max(border, step(vLined, 0.5) * smoothstep(0.005, 0.002, abs(abs(at.x - 0.5) - 0.13 - at.y * 0.06)) * smoothstep(0.75, 0.4, at.y));
    color = mix(color, vec3(0.72, 0.46, 0.14) * (0.45 + 0.65 * smoothstep(-0.2, 0.4, dot(n, keyDir))), border);
    // cracks of red light low in the cloth, as of embers
    float seam = abs(noise3(vec3(at.x * 40.0, at.y * 9.0, 0.0)) - 0.5);
    color += vec3(2.0, 0.2, 0.05) * smoothstep(0.03, 0.005, seam) * smoothstep(0.35, 0.75, at.y) * smoothstep(0.55, 0.75, noise3(vec3(at * 7.0, raniClock * 0.15))) * cracks * 0.8;
    if (burn > 0.0) color = mix(color, vec3(2.6, 0.7, 0.07), burn * smoothstep(0.58, 0.72, noise3(vec3(at.x * 26.0, at.y * 18.0 + raniClock * 2.6, 0.0))) * smoothstep(0.2, 0.7, at.y));
    // further down it becomes cloud
    float wisp = noise3(vec3(at.x * 30.0, at.y * 12.0 - raniClock * 0.12, 0.0)) * 0.65 + noise3(atRest * 23.0) * 0.35;
    float cloud = smoothstep(0.55, 0.95, at.y + (wisp - 0.5) * 0.6);
    color = mix(color, mix(skyColor, rimColor, 0.45) * (0.55 + 0.6 * wisp) + underColor * under * 0.15, cloud);
    if (smoothstep(0.82, 1.0, at.y) > wisp) discard;
    gl_FragColor = finish(color, atRest);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const createClothPaint = (light) => new THREE.ShaderMaterial({ uniforms: { ...light }, vertexShader: CLOTH_VERTEX, fragmentShader: CLOTH_FRAGMENT, side: THREE.DoubleSide });

// ---- Soft clouds: flat pictures that turn to the eye. list: [x, y, z, size] in the space of the mesh ----
export function createPuffs(list, uniforms, { dense = 0.85 } = {}) {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  geometry.instanceCount = list.length;
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, dense: { value: dense } }, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 own;
      uniform float raniClock;
      varying vec2 at;
      varying float vOwn;
      void main() {
        at = position.xy;
        vOwn = own.x * 7.0 + own.y * 13.0;
        vec3 place = own.xyz + vec3(0.03 * sin(raniClock * 0.11 + vOwn), 0.01 * sin(raniClock * 0.17 + vOwn * 2.0), 0.0);
        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        seen.xy += position.xy * own.w * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz) * 0.6);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform vec3 skyColor;
      uniform vec3 rimColor;
      uniform vec3 underColor;
      uniform float under;
      uniform float raniClock;
      uniform float wake;
      uniform float dense;
      uniform float purple;
      varying vec2 at;
      varying float vOwn;
      ${NOISE_ONLY()}
      void main() {
        float billow = noise3(vec3(at * 2.3, vOwn + raniClock * 0.05)) * 0.65 + noise3(vec3(at * 6.0, vOwn)) * 0.35;
        float soft = smoothstep(1.0, 0.25, length(at) + (billow - 0.5) * 0.9);
        if (soft <= 0.0) discard;
        vec3 color = mix(skyColor * 1.05, rimColor, 0.45) * (0.62 + 0.55 * billow + 0.2 * at.y);
        color += underColor * under * 0.28 * smoothstep(0.3, -0.8, at.y);
        color = mix(color * 0.45, color, wake);
        color = mix(color, color * vec3(0.55, 0.3, 1.0), purple);
        gl_FragColor = vec4(pow(color, vec3(2.2)), soft * dense);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
function NOISE_ONLY() {
  return `
    float dice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(dice(i), dice(i + vec3(1, 0, 0)), f.x), mix(dice(i + vec3(0, 1, 0)), dice(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(dice(i + vec3(0, 0, 1)), dice(i + vec3(1, 0, 1)), f.x), mix(dice(i + vec3(0, 1, 1)), dice(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }`;
}

// The clouds round her waist, which hide where she ends
export const waistClouds = () => Array.from({ length: 34 }, (_, i) => {
  const angle = (i / 34) * Math.PI * 2;
  const out = 0.36 + 0.5 * chance(i, 1, 470);
  return [Math.sin(angle) * out * 1.5, 0.3 + 0.32 * chance(i, 2, 470), Math.cos(angle) * out * 0.7 - 0.05, 0.22 + 0.2 * chance(i, 3, 470)];
});
