// Makes the face of the model round and soft, and paints her eyes and cheeks.
import * as THREE from 'three';

const { lerp, clamp, smoothstep } = THREE.MathUtils;

// Her face, seen from her head as the model came
const EYE = { x: 0.0466, y: 0.1043, wide: 1.3, high: 1.42, near: 0.03, far: 0.062, out: 0.005, down: 0.009 };
const CHEEK = { x: 0.064, y: 0.05, size: 0.045, out: 0.006, ahead: 0.004 };
const MOUTH = { y: 0.037, up: 0.004, wide: 0.72, high: 0.85 };
const NOSE = { y: 0.062, z: 0.0935 };
// Half the width of her jaw, from the chin upwards every centimetre: as the model came, and round
const JAW = [0.008, 0.031, 0.043, 0.055, 0.067, 0.079, 0.088];
const ROUND = [0.026, 0.05, 0.065, 0.0755, 0.0835, 0.089, 0.0925];
const jawAt = (list, y) => {
  const step = clamp(y / 0.01, 0, list.length - 1.001);
  return lerp(list[Math.floor(step)], list[Math.floor(step) + 1], step % 1);
};

// Moves a place on her face: large low eyes, a round jaw, full cheeks, a small nose and mouth
export function warpFace(place) {
  const side = Math.sign(place.x) || 1;
  const aside = Math.abs(place.x);
  let [x, y, z] = [aside, place.y, place.z];
  const ahead = smoothstep(place.z, -0.02, 0.045); // not the back of her head
  if (place.y < 0.06) {
    const share = smoothstep(aside / jawAt(JAW, place.y), 0.2, 0.85) * (1 - smoothstep(place.y, 0.045, 0.06));
    x *= lerp(1, jawAt(ROUND, place.y) / jawAt(JAW, place.y), share);
  }
  y += 0.007 * (1 - smoothstep(place.y, 0, 0.028)) * ahead; // a small chin
  const [dx, dy] = [aside - EYE.x, place.y - EYE.y];
  const inEye = ahead * (1 - smoothstep(Math.hypot(dx, dy), EYE.near, EYE.far)) * smoothstep(aside, 0, 0.02);
  x += inEye * (dx * (EYE.wide - 1) + EYE.out);
  y += inEye * (dy * (EYE.high - 1) - EYE.down);
  const cheek = ahead * Math.exp(-(((aside - CHEEK.x) ** 2 + (place.y - CHEEK.y) ** 2) / CHEEK.size ** 2));
  x += CHEEK.out * cheek * smoothstep(aside, 0.02, 0.06);
  z += CHEEK.ahead * cheek;
  const nose = (1 - smoothstep(aside, 0.008, 0.02)) * (1 - smoothstep(Math.abs(place.y - NOSE.y), 0.012, 0.026));
  z -= Math.max(0, place.z - NOSE.z) * 0.55 * nose;
  const mouth = 1 - smoothstep(Math.hypot(aside, (place.y - MOUTH.y) * 1.5), 0.018, 0.036);
  x *= lerp(1, MOUTH.wide, mouth);
  y += mouth * ((place.y - MOUTH.y) * (MOUTH.high - 1) + MOUTH.up);
  return place.set(side * x, y, z);
}

// Corners at the same place count as one, so that no edge is seen where the picture of her skin has a seam.
export function smoothNormals(position, index) {
  const names = new Map();
  const one = Array.from({ length: position.count }, (_, i) => {
    const name = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e5)).join();
    if (!names.has(name)) names.set(name, new THREE.Vector3());
    return names.get(name);
  });
  const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
  for (let i = 0; i < index.length; i += 3) {
    const corners = [0, 1, 2].map((k) => index[i + k]);
    [a, b, c].forEach((at, k) => at.fromBufferAttribute(position, corners[k]));
    b.sub(a).cross(c.sub(a));
    corners.forEach((corner) => one[corner].add(b));
  }
  names.forEach((normal) => normal.normalize());
  return one;
}

// Four small pieces for each one, and the new corners lie on a curve instead of a straight edge.
export function soften(geometry) {
  const index = [...geometry.index.array];
  const { position, uv } = geometry.attributes;
  const moves = geometry.morphAttributes.position;
  const normals = smoothNormals(position, index);
  const read = (attribute) => Array.from({ length: attribute.count }, (_, i) => new THREE.Vector3(attribute.getX(i), attribute.getY(i), attribute.itemSize > 2 ? attribute.getZ(i) : 0));
  const lists = [position, uv, ...moves].map(read);
  const [places, ...others] = lists;
  const middles = new Map();
  const [flatA, flatB] = [new THREE.Vector3(), new THREE.Vector3()];
  function middle(a, b) {
    const name = a < b ? `${a},${b}` : `${b},${a}`;
    if (middles.has(name)) return middles.get(name);
    const at = places[a].clone().lerp(places[b], 0.5);
    flatA.copy(normals[a]).multiplyScalar(-flatA.subVectors(at, places[a]).dot(normals[a]));
    flatB.copy(normals[b]).multiplyScalar(-flatB.subVectors(at, places[b]).dot(normals[b]));
    at.addScaledVector(flatA.add(flatB), 0.36);
    const i = places.push(at) - 1;
    for (const list of others) list.push(list[a].clone().lerp(list[b], 0.5));
    middles.set(name, i);
    return i;
  }
  const finer = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
    finer.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const write = (list, size) => new THREE.Float32BufferAttribute(list.flatMap((v) => v.toArray().slice(0, size)), size);
  geometry.setAttribute('position', write(places, 3));
  geometry.setAttribute('uv', write(lists[1], 2));
  geometry.morphAttributes.position = lists.slice(2).map((list) => write(list, 3));
  geometry.setIndex(finer);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(smoothNormals(geometry.attributes.position, finer).flatMap((n) => n.toArray()), 3));
  return geometry;
}

// Drawn faces have no hard shadows: light falls on hers as on a ball.
export function lightEvenly(geometry, [x, y, z]) {
  const { position, normal } = geometry.attributes;
  const [own, ball] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    own.fromBufferAttribute(normal, i);
    ball.set(position.getX(i) - x, (position.getY(i) - y) * 0.45, position.getZ(i) - z).normalize();
    normal.setXYZ(i, ...own.multiplyScalar(0.12).add(ball).normalize());
  }
}

// Eyes, cheeks and lips. cheek, lips: where the red is, seen from her head. In the picture of her face the two irises are
// round fields, so a place in them is known from the picture: x to her left, y up, both from -1 to 1.
const color = (name) => `vec3(${new THREE.Color(name).toArray().map((v) => v.toFixed(3))})`;
const EYES = `
  vec3 eyeShine = vec3(0.0);
  if (vMapUv.x > 0.5 && vMapUv.y < 0.42) {
    vec2 p = vec2((vMapUv.x - (vMapUv.x < 0.75 ? 0.625 : 0.875)) / 0.077, (0.2465 - vMapUv.y) / 0.16);
    float far = length(p);
    vec3 iris = mix(${color('#8d4fe0')}, ${color('#2f1463')}, smoothstep(-0.15, 0.75, p.y));
    iris = mix(iris, ${color('#ff9fce')}, smoothstep(0.0, -0.75, p.y) * 0.9);
    iris = mix(iris, ${color('#ffe3a8')}, smoothstep(-0.45, -0.95, p.y) * 0.8);
    iris += ${color('#6b3aa8')} * smoothstep(0.13, 0.0, abs(far - 0.62)) * smoothstep(0.3, -0.4, p.y); // a soft ring
    iris = mix(iris, ${color('#1d0b40')}, 1.0 - smoothstep(0.3, 0.4, length(p * vec2(1.0, 0.86) - vec2(0.0, 0.06))));
    iris *= mix(1.0, 0.38, smoothstep(0.78, 1.0, far));
    float big = 1.0 + 0.3 * shine;
    float light = 1.0 - smoothstep(0.86, 1.0, length((p - vec2(-0.3, 0.42)) / (vec2(0.33, 0.36) * big)));
    light = max(light, 1.0 - smoothstep(0.8, 1.0, length((p - vec2(0.36, -0.4)) / (vec2(0.18, 0.19) * big))));
    light = max(light, shine * (1.0 - smoothstep(0.7, 1.0, length((p - vec2(0.42, 0.18)) / 0.12))));
    diffuseColor.rgb = mix(iris, vec3(1.0), light);
    eyeShine = iris * 0.35 + vec3(0.55) * light;
  } else if (vMapUv.x > 0.75 && vMapUv.y > 0.5 && vMapUv.y < 0.75) {
    diffuseColor.rgb = mix(${color('#b9a4d8')}, ${color('#fffaf6')}, smoothstep(0.54, 0.62, vMapUv.y)); // in the shadow of her lashes
    eyeShine = diffuseColor.rgb * 0.2;
  }`;

export function paintFace(material, { cheek, lips, size, least }) {
  const blush = { value: least };
  const shine = { value: 0 };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { blush, shine });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 onFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nonFace = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 onFace;\nuniform float blush;\nuniform float shine;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 cheek = (vec2(abs(onFace.x), onFace.y) - vec2(${cheek.map((v) => v.toFixed(5)).join()})) / vec2(${(size * 1.3).toFixed(5)}, ${size.toFixed(5)});
        if (vMapUv.x < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.2, 0.2), blush * 0.62 * (1.0 - smoothstep(0.1, 1.0, length(cheek))) * step(0.0, onFace.z));
        float lips = 1.0 - smoothstep(0.35, 1.0, length((onFace.xy - vec2(0.0, ${lips.toFixed(5)})) / vec2(${(size * 0.62).toFixed(5)}, ${(size * 0.24).toFixed(5)})));
        if (vMapUv.x < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.2, 0.22), 0.42 * lips * step(0.0, onFace.z));
        ${EYES}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vMapUv.x > 0.5 && vMapUv.y < 0.75) totalEmissiveRadiance = eyeShine;`);
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key} her face`;
  return {
    set(red, sparkle) {
      blush.value = Math.max(least, red);
      shine.value = sparkle;
    },
  };
}
