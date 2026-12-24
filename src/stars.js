// The stars of the night: four kinds of them, and the band of stars that goes across the whole sky.
// Each star is one point, so only the places where one stands cost time. The band is painted once, and sky.js draws it.
import * as THREE from 'three';
import { chance, noise, smooth } from './noise.js';

const COLORS = ['#ffffff', '#a9ccff', '#ffe0a0', '#ffb9d6']; // white, blue, gold, rose
// count: how many. size: [least, most] in points on a screen that is 1080 high. light: how bright
export const KINDS = {
  tiny: { count: 2800, size: [3, 6], light: 1.1 },
  ray: { count: 240, size: [15, 34], light: 1.05 },
  great: { count: 14, size: [70, 110], light: 1.35 },
  cluster: { count: 7, size: [6, 18], light: 1.3 }, // so many groups
};
const IN_BAND = 0.45; // of the tiny ones
const [LEAST, MOST] = [9, 17]; // stars in a cluster
const POLE = new THREE.Vector3(0.35, 0.8, -0.45).normalize(); // around it the sky turns
const TURNS = 0.0022; // radians per second

// The band is a great circle. normal: at right angles to it. start: where its picture begins.
const normal = new THREE.Vector3(-0.42, 0.62, 0.66).normalize();
const start = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
export const BAND = { normal, start, side: new THREE.Vector3().crossVectors(normal, start), wide: 0.34 }; // wide: from its middle to its edge

export function placeStars() {
  const stars = [];
  const dice = (n, seed) => chance(n, seed, 300);
  const anywhere = (n, seed) => {
    const y = dice(n, seed) * 2 - 1;
    const angle = dice(n, seed + 1) * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    return new THREE.Vector3(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
  };
  const add = (kind, n, seed, at, more) => {
    const { size: [least, most], light } = KINDS[kind];
    const luck = dice(n, seed + 5);
    stars.push({ kind, at, size: least + (most - least) * luck ** 2.5, light: light * (0.55 + 0.45 * dice(n, seed + 6)), color: COLORS[Math.floor(dice(n, seed + 7) * COLORS.length)], luck, ...more });
  };
  for (let i = 0; i < KINDS.tiny.count; i++) {
    let at = anywhere(i, 0);
    if (i < KINDS.tiny.count * IN_BAND) {
      const angle = dice(i, 2) * Math.PI * 2;
      const off = (dice(i, 3) + dice(i, 4) - 1) * BAND.wide * 0.6; // most of them near its middle
      at = new THREE.Vector3().addScaledVector(BAND.start, Math.cos(angle)).addScaledVector(BAND.side, Math.sin(angle)).addScaledVector(normal, off).normalize();
    }
    add('tiny', i, 10, at);
  }
  for (let i = 0; i < KINDS.ray.count; i++) add('ray', i, 20, anywhere(i, 30));
  // Great ones and clusters keep away from each other.
  const spread = (count, seed) => {
    const places = [];
    for (let n = 0; places.length < count; n++) {
      const at = anywhere(n, seed);
      if (places.every((place) => place.dot(at) < Math.cos(0.5))) places.push(at);
    }
    return places;
  };
  spread(KINDS.great.count, 40).forEach((at, i) => add('great', i, 50, at));
  spread(KINDS.cluster.count, 60).forEach((middle, group) => {
    const count = Math.round(LEAST + (MOST - LEAST) * dice(group, 70));
    for (let i = 0; i < count; i++) {
      const off = anywhere(group * 40 + i, 80).multiplyScalar(0.055 * dice(group * 40 + i, 82) ** 0.6);
      add('cluster', group * 40 + i, 84, off.add(middle).normalize(), { group });
    }
  });
  return stars;
}

// The band as it is painted: x goes along it once around the sky, y across it.
export function paintBand(wide = 1024, high = 160) {
  const data = new Uint8Array(wide * high * 4).fill(255);
  // Noise whose two ends meet
  const cloudy = (x, y, fine, seed) => {
    const share = smooth((x - 0.85) / 0.15);
    const at = (along) => noise(along * fine * 6, y * fine, seed) * 0.5 + 0.5; // from 0 to 1
    return at(x) * (1 - share) + at(x - 1) * share;
  };
  const clear = (value, from, soft = 0.07) => smooth((value - from) / soft); // the edge between two tones
  for (let j = 0, n = 0; j < high; j++) {
    for (let i = 0; i < wide; i++, n += 4) {
      const [x, y] = [i / wide, (j / (high - 1)) * 2 - 1];
      const bend = (cloudy(x, 0, 1.2, 310) - 0.5) * 0.35;
      const off = Math.abs(y - bend);
      const billow = cloudy(x, y, 2.4, 311) * 0.4 + cloudy(x, y, 5.5, 312) * 0.3 + cloudy(x, y, 12, 313) * 0.2 + cloudy(x, y, 25, 317) * 0.1 - 0.5;
      const thick = 1.05 - off * 1.0 + billow * 1.5;
      // A long dark gap runs along the middle, now wider, now closed, with small arms
      const crooked = (cloudy(x, 3, 3, 314) - 0.5) * 0.5 + billow * 0.7;
      const gap = clear(0.17 * smooth((cloudy(x, 7, 2, 315) - 0.25) / 0.3) - Math.abs(y - bend - crooked), 0, 0.05);
      const edge = smooth((1 - Math.abs(y)) * 4);
      const hue = smooth((cloudy(x, y, 1.6, 316) + (y - bend) * 0.3 - 0.42) / 0.16); // 0 is blue, 1 is violet
      const dark = 1 - 0.7 * gap;
      const [outer, inner, core] = [clear(thick, 0.05, 0.7) * 0.7, clear(thick, 0.72, 0.07) * 0.5, clear(thick, 1.02, 0.06) * 0.6];
      const tones = [
        outer * (22 + 62 * hue) + inner * (40 + 100 * hue) + core * (110 + 40 * hue),
        outer * (56 - 14 * hue) + inner * (106 - 34 * hue) + core * (140 - 22 * hue),
        outer * 122 + inner * 172 + core * 130,
      ];
      tones.forEach((tone, k) => { data[n + k] = Math.min(255, tone * dark * edge); });
    }
  }
  return data;
}

// What the dome of sky.js needs to draw the band
export function createBand() {
  const map = new THREE.DataTexture(paintBand(), 1024, 160);
  map.wrapS = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return {
    uniforms: { bandMap: { value: map }, skyTurn: { value: new THREE.Matrix3() } },
    head: `
      uniform sampler2D bandMap;
      uniform mat3 skyTurn;
      vec3 bandAt(vec3 to) {
        vec3 at = skyTurn * to; // along, across, side
        float off = at.y / ${BAND.wide.toFixed(3)};
        if (abs(off) > 1.0) return vec3(0.0);
        return pow(texture2D(bandMap, vec2(atan(at.z, at.x) / 6.28319, off * 0.5 + 0.5)).rgb, vec3(1.7)) * 0.5;
      }`,
  };
}

const vector = ({ x, y, z }) => [x, y, z];

// far: metres to them. band: see createBand(), which turns with them.
export function createStars(far, band) {
  const stars = placeStars();
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, size, values) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(stars.flatMap(values), size));
  attribute('position', 3, ({ at }) => vector(at).map((v) => v * far));
  const color = new THREE.Color();
  attribute('tint', 3, (star) => color.set(star.kind === 'tiny' ? COLORS[0] : star.color).multiplyScalar(star.light).toArray());
  attribute('own', 3, ({ kind, size, luck }) => [size, Object.keys(KINDS).indexOf(kind), luck]);
  const uniforms = { stars: { value: 0 }, time: { value: 0 }, moon: { value: new THREE.Vector3() }, screen: { value: 1080 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 tint;
      attribute vec3 own; // size, kind, luck
      uniform float stars;
      uniform float time;
      uniform vec3 moon;
      uniform float screen;
      varying vec3 light;
      varying float kind;
      varying float wide;
      void main() {
        vec3 to = normalize(mat3(modelMatrix) * position);
        float twinkle = 1.0 + (own.y == 1.0 ? 0.3 : 0.16) * sin(time * (0.8 + 1.7 * own.z) + own.z * 900.0);
        kind = own.y;
        light = tint * twinkle * stars * smoothstep(0.015, 0.16, to.y) * smoothstep(0.9962, 0.9915, dot(to, moon));
        wide = own.x * screen / 1080.0 * (own.y == 1.0 ? 0.85 + 0.15 * twinkle : 1.0);
        gl_PointSize = max(wide, 1.5);
        gl_Position = light.b < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 light;
      varying float kind;
      varying float wide;
      void main() {
        vec2 at = abs(gl_PointCoord - 0.5) * 2.0;
        float far = length(at);
        float shown = smoothstep(1.0, 0.25, far);
        if (kind == 1.0) { // four thin rays
          float rays = sqrt(at.x) + sqrt(at.y);
          shown = smoothstep(1.05, 0.62, rays) + 0.16 * smoothstep(0.7, 0.0, far);
        } else if (kind == 2.0) { // long rays, short ones between them, and a soft ring
          float rays = sqrt(at.x) + sqrt(at.y);
          vec2 turned = abs(vec2(at.x - at.y, at.x + at.y)) * 1.5;
          shown = smoothstep(1.02, 0.7, rays) + 0.7 * smoothstep(1.0, 0.7, sqrt(turned.x) + sqrt(turned.y))
            + 0.13 * smoothstep(0.08, 0.0, abs(far - 0.55)) + 0.2 * smoothstep(0.55, 0.0, far);
        } else if (kind == 3.0) shown = smoothstep(0.5, 0.2, far) + 0.3 * smoothstep(1.0, 0.2, far);
        gl_FragColor = vec4(mix(light, vec3(max(light.r, max(light.g, light.b))), smoothstep(0.35, 0.05, far) * 0.8), shown);
      }`,
  }));
  points.renderOrder = -3; // clouds pass in front of them
  points.frustumCulled = false;

  const turn = new THREE.Matrix4();
  const frame = new THREE.Matrix3().set(...vector(BAND.start), ...vector(BAND.normal), ...vector(BAND.side));
  let angle = 0;
  let isFirst = true;
  return {
    points,
    update(dt, look) {
      angle += dt * TURNS;
      points.quaternion.setFromAxisAngle(POLE, angle);
      band.uniforms.skyTurn.value.copy(frame).multiply(new THREE.Matrix3().setFromMatrix4(turn.makeRotationFromQuaternion(points.quaternion)).transpose());
      uniforms.stars.value = look.stars;
      uniforms.time.value += dt;
      uniforms.moon.value.copy(look.moon);
      uniforms.screen.value = globalThis.innerHeight ?? 1080;
      points.visible = isFirst || look.stars > 0.01; // the first picture, behind the menu, prepares them
      isFirst = false;
    },
  };
}
