// A high thin waterfall between two far peaks, with a cloud of mist at its foot. Nobody can go there.
import * as THREE from 'three';
import { extend } from './ground-shader.js';
import { FAR_FALL } from './mountains.js';
import { createPaint } from './paint.js';
import { BUMPS } from './river-view.js';
import { FACING, glsl, quads } from './spray.js';

const GRAVITY = 9.8;
const LEAP = 4.5; // metres per second away from the rock
const HALF = 6; // metres
const [ACROSS, DOWN] = [4, 30];
const MISTS = 10;
export const FAR_FALL_TIME = Math.sqrt((2 * (FAR_FALL.top - FAR_FALL.foot)) / GRAVITY);

// Where water is that left the cliff age seconds ago
export function farFallAt(age, side, out = new THREE.Vector3()) {
  const away = FAR_FALL.lip - LEAP * age;
  return out.set(FAR_FALL.x(away, side), FAR_FALL.top - (GRAVITY / 2) * age * age, FAR_FALL.z(away, side));
}

function fallGeometry() {
  const [position, normal, fall, index] = [[], [], [], []];
  const place = new THREE.Vector3();
  for (let j = 0; j <= DOWN; j++) {
    const age = FAR_FALL_TIME * Math.sqrt(j / DOWN);
    for (let i = 0; i <= ACROSS; i++) {
      const side = ((i / ACROSS) * 2 - 1) * HALF * (0.7 + 0.5 * (j / DOWN));
      position.push(...farFallAt(age, side, place).toArray());
      normal.push(0, 1, 0);
      fall.push((i / ACROSS) * 2 - 1, age);
      if (i === 0 || j === 0) continue;
      const n = j * (ACROSS + 1) + i;
      index.push(n - ACROSS - 2, n - 1, n - ACROSS - 1, n - ACROSS - 1, n - 1, n);
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 2));
}

// look: the colours of this moment, see day.js
export function createFarWaterfall(scene, groundUniforms, look) {
  const strands = extend(createPaint({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), groundUniforms, {
    weather: 'water',
    vertexHead: 'attribute vec2 fall; varying vec2 drop;',
    replaceInVertex: { begin_vertex: 'vec3 transformed = position; drop = fall;' },
    fragmentHead: `varying vec2 drop; ${BUMPS}`,
    replaceInFragment: {
      normal_fragment_maps: 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);',
      color_fragment: `
        float gone = drop.y - time * 0.7;
        float torn = smoothstep(0.4, 3.5, drop.y);
        float thread = bumps(vec2(drop.x * 3.0 + bumps(vec2(drop.x, gone * 0.6)) * 1.2, gone * 1.3)) * 0.6 + bumps(vec2(drop.x * 7.0, gone * 2.2 + 5.0)) * 0.4;
        float rim = 1.0 - smoothstep(0.55, 1.0, abs(drop.x) + (bumps(vec2(sign(drop.x) * 4.0, gone * 1.6)) - 0.5) * 0.6);
        diffuseColor.rgb = mix(vec3(0.5, 0.82, 0.94), vec3(0.96, 1.0, 1.0), smoothstep(0.35, 0.6, thread));
        diffuseColor.a = rim * mix(0.95, 0.35 + 0.65 * smoothstep(0.3, 0.55, thread), torn);`,
    },
  });
  const foot = farFallAt(FAR_FALL_TIME, 0);
  const cloud = extend(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), groundUniforms, {
    weather: 'water',
    vertexHead: 'attribute vec4 luck; varying vec3 puff; varying vec2 corner;',
    replaceInVertex: {
      project_vertex: FACING(`
        float share = fract(time * 0.035 * (0.8 + 0.4 * luck.w) + luck.x);
        middle = vec3(${foot.toArray().map(glsl).join(', ')}) + vec3((luck.y - 0.5) * 26.0 + share * 14.0, 2.0 + 26.0 * share * (0.5 + luck.z), 10.0 * luck.z);
        size = 9.0 + 13.0 * share;
        puff = vec3(luck.x * 40.0, sin(share * 3.14159), share);
        corner = position.xy;`),
    },
    fragmentHead: `varying vec3 puff; varying vec2 corner; ${BUMPS}`,
    replaceInFragment: {
      color_fragment: `
        float round = 1.0 - length(corner);
        float soft = round + (bumps(corner * 2.2 + puff.x + puff.z) - 0.5) * 0.7;
        diffuseColor.a = 0.42 * puff.y * smoothstep(0.05, 0.8, soft) * smoothstep(0.0, 0.3, round);`,
    },
  });
  const water = new THREE.Mesh(fallGeometry(), strands);
  const mist = new THREE.Mesh(quads(MISTS), cloud);
  mist.frustumCulled = false;
  mist.renderOrder = 1;
  scene.add(water, mist);
  return { water, mist, update: () => { cloud.color.copy(look.cloud); } };
}
