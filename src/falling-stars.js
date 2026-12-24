// Draws shooting stars and meteors, with their tails and the sparks that fall off them. When they come is in sky-events.js.
import * as THREE from 'three';
import { chance, smooth } from './noise.js';

const FAR = 1860; // metres; before the clouds, behind the mountains
const STEPS = 18; // of a tail
const SPARKS = 16; // of each meteor
const MOST = 7; // tails at once
const STAR = { long: 0.75, wide: 0.0032 }; // long: which part of its way the tail covers. wide: half of it, in radians
const METEOR = { long: 0.46, wide: 0.034 };

const up = new THREE.Vector3(0, 1, 0);
const place = ({ from, turn, sinks, kind }, share, target) => { // as in sky-events.js
  const azimuth = from.azimuth + turn * share;
  const high = kind === 'star' ? from.up - sinks * share : from.up * (1 - Math.max(0, share) ** 2.2);
  return target.set(Math.sin(azimuth) * Math.cos(high), Math.sin(high), -Math.cos(azimuth) * Math.cos(high));
};

export function createFallingStars(scene) {
  const corners = MOST * ((STEPS + 1) * 2 + SPARKS * 4);
  const geometry = new THREE.BufferGeometry();
  const attributes = { // own: across the tail, along it, kind (0 star, 1 meteor, 2 spark), how bright
    position: new THREE.BufferAttribute(new Float32Array(corners * 3), 3),
    own: new THREE.BufferAttribute(new Float32Array(corners * 4), 4),
  };
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
  const index = geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(MOST * (STEPS + SPARKS) * 6), 1)).index;
  const time = { value: 0 };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // light that can also hide what is behind
    uniforms: { time },
    vertexShader: `
      attribute vec4 own;
      varying vec4 at;
      void main() {
        at = own;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec4 at;
      void main() {
        float across = abs(at.x);
        float left = 1.0 - at.y;
        vec3 color;
        float hides = 0.0;
        if (at.z < 0.5) color = vec3(0.85, 0.94, 1.15) * smoothstep(1.0, 0.0, across) * left * left * 1.5;
        else if (at.z < 1.5) {
          // A white core in gold, and turquoise around it
          float wave = 0.12 * sin(at.y * 26.0 - time * 5.0) * at.y;
          float core = smoothstep(0.3, 0.1, across + wave) * pow(left, 2.2);
          float gold = smoothstep(0.62, 0.22, across + wave * 1.6) * pow(left, 1.1);
          float outer = smoothstep(1.0, 0.4, across) * left;
          color = mix(mix(vec3(0.02, 0.5, 0.56) * outer * 0.8, vec3(1.15, 0.5, 0.07), gold), vec3(1.5, 1.25, 0.72), core);
          hides = max(gold, outer * 0.35);
        } else { color = mix(vec3(1.5, 0.75, 0.2), vec3(0.3, 1.2, 1.15), step(0.6, at.y)); hides = 1.0; }
        gl_FragColor = vec4(color * at.w, hides * at.w);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -0.5;
  scene.add(mesh);

  let [corner, side] = [0, 0]; // written so far
  const [here, next, way, wide] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const put = (point, ...own) => {
    point.toArray(attributes.position.array, corner * 3);
    attributes.own.array.set(own, corner * 4);
    return corner++;
  };
  const square = (a, b, c, d) => { index.array.set([a, b, c, b, d, c], side); side += 6; };

  function addTail(one, isMeteor) {
    const { long, wide: half } = isMeteor ? METEOR : STAR;
    const size = half * (one.size ?? 1);
    const share = one.age / one.lasts;
    const power = isMeteor ? smooth(one.age / 1.2) : smooth(share / 0.15) * (1 - smooth((share - 0.6) / 0.4));
    let before = null;
    for (let i = 0; i <= STEPS; i++) {
      const along = i / STEPS;
      const at = share - along ** 1.3 * long * Math.min(1, share / long + 0.05);
      place(one, at, here);
      way.copy(place(one, at + 0.004, next)).sub(here);
      wide.crossVectors(here, way).normalize();
      // Round in front, then thinner and thinner
      const thick = size * Math.min(1, Math.sqrt(along * 9 + 0.02)) * (1 - along * 0.72) * FAR;
      const middle = here.clone().addScaledVector(way.normalize(), i === 0 ? size * 0.6 : 0).setLength(FAR - 20);
      const pair = [-1, 1].map((end) => put(next.copy(middle).addScaledVector(wide, thick * end), end, along, isMeteor ? 1 : 0, power));
      if (before) square(before[0], before[1], pair[0], pair[1]);
      before = pair;
    }
  }

  // Each one leaves the meteor at a place of its way, slows down and sinks.
  function addSparks(one) {
    for (let i = 0; i < SPARKS; i++) {
      const luck = (n) => chance(i, n, Math.floor(one.luck * 1000) + 500);
      const born = 0.06 + 0.86 * ((i + luck(0)) / SPARKS);
      const age = one.age - born * one.lasts;
      const lasts = 0.9 + 1.1 * luck(1);
      if (age < 0 || age > lasts) continue;
      const gone = 1 - Math.exp(-age * 1.4);
      place(one, born + gone * 0.09, here);
      here.y -= (0.012 + 0.02 * luck(2)) * age * age * 0.6 + (luck(3) - 0.5) * 0.05 * gone;
      const size = (0.0028 + 0.0046 * luck(4)) * (1 - age / lasts) * FAR;
      here.setLength(FAR - 30);
      way.crossVectors(here, up).normalize();
      wide.crossVectors(way, here).normalize();
      const at = [[-1, 0], [0, 1], [0, -1], [1, 0]].map(([x, y]) => put(next.copy(here).addScaledVector(way, x * size).addScaledVector(wide, y * size * 1.6), 0, luck(5), 2, smooth((1 - age / lasts) * 2)));
      square(...at);
    }
  }

  let isFirst = true;
  return {
    mesh,
    update({ shooting, meteors }, dt = 0) {
      time.value += dt;
      mesh.visible = isFirst || shooting.length + meteors.length > 0; // the first picture, behind the menu, prepares them
      isFirst = false;
      if (!mesh.visible) return;
      corner = side = 0;
      for (const one of meteors.slice(0, 3)) {
        addTail(one, true);
        addSparks(one);
      }
      for (const one of shooting.slice(0, 4)) addTail(one, false);
      geometry.setDrawRange(0, side);
      index.needsUpdate = attributes.position.needsUpdate = attributes.own.needsUpdate = true;
    },
  };
}
