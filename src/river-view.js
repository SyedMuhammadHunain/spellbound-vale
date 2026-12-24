// Draws the running water: ribbons that follow the river. The pattern on them travels with the stream.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { courses, pondAt, PONDS, shoreDistance, smooth } from './ground.js';
import { extend } from './ground-shader.js';
import { createPaint } from './paint.js';
import { ANSWERS, answerUniforms } from './waves.js';

const ACROSS = 6; // parts of the ribbon from bank to bank
const MOUTH = 8; // metres before a lake where the canal begins to rise or sink to it
const OVER = 0.5; // metres it reaches into the banks

function ribbonGeometry(row) {
  const [position, normal, stream, white, index] = [[], [], [], [], []];
  row.forEach(({ x, z, dx, dz, level, half, travel, slope, speed, isBuilt }, i) => {
    const still = pondAt(x, z); // it gets lost in the pool and in the lake
    const seen = still ? 1 - smooth(shoreDistance(still, x, z) / (still.wobble ? 11 : 5)) : 1;
    const lake = isBuilt && PONDS.find((pond) => shoreDistance(pond, x, z) > -MOUTH);
    const height = lake ? level + (lake.height + 0.045 - level) * smooth(1.5 + shoreDistance(lake, x, z) / MOUTH) : level + (still ? 0.03 : 0); // it runs out over the lake
    for (let k = 0; k <= ACROSS; k++) {
      const side = (k / ACROSS) * 2 - 1;
      const off = side * (half + (isBuilt ? -0.2 : OVER)); // a wall hides its edge
      position.push(x - dz * off, height, z + dx * off);
      normal.push(0, 1, 0);
      stream.push(off, travel, (Math.abs(off) / half) * (isBuilt && !still ? 0.82 : 1), seen); // little foam along a straight wall
      white.push(Math.min(1, Math.max(0, slope * 6 - 0.35) + Math.max(0, speed - 1.5) * 0.35));
      if (i === 0 || k === 0) continue;
      const n = i * (ACROSS + 1) + k;
      index.push(n - ACROSS - 2, n - ACROSS - 1, n - 1, n - 1, n - ACROSS - 1, n);
    }
  });
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('stream', new THREE.Float32BufferAttribute(stream, 4)); // metres to the middle, seconds since the spring, 1 at the bank, how much is seen
  geometry.setAttribute('white', new THREE.Float32BufferAttribute(white, 1));
  return geometry;
}

// Soft bumps that never repeat visibly. Also for the waterfall.
export const BUMPS = `
  float dropDice(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
  float bumps(vec2 at) {
    vec2 cell = floor(at);
    vec2 t = smoothstep(0.0, 1.0, at - cell);
    return mix(mix(dropDice(cell), dropDice(cell + vec2(1.0, 0.0)), t.x), mix(dropDice(cell + vec2(0.0, 1.0)), dropDice(cell + 1.0), t.x), t.y);
  }`;

// Clear steps of colour with soft edges, as in a painting
export const STEPS = `
  float inSteps(float value) {
    float part = clamp(value, 0.0, 1.0) * 4.0;
    return (floor(part) + smoothstep(0.3, 0.7, fract(part))) / 4.0;
  }`;

export function createRiverView(scene, groundUniforms, glint) {
  const material = extend(createPaint({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), { ...groundUniforms, ...answerUniforms, sun: { value: lightDirection }, glint: { value: glint } }, {
    weather: 'water',
    vertexHead: 'attribute vec4 stream; attribute float white; varying vec4 flow; varying float wild; varying vec3 spot;',
    replaceInVertex: { begin_vertex: 'vec3 transformed = position; flow = stream; wild = white; spot = position;' },
    fragmentHead: `
      uniform vec3 sun;
      uniform vec3 glint;
      varying vec4 flow;
      varying float wild;
      varying vec3 spot;
      ${BUMPS}
      ${STEPS}
      uniform float waveTime;
      ${ANSWERS}`,
    replaceInFragment: {
      color_fragment: `
        float gone = flow.y - time;
        float bend = bumps(vec2(flow.x * 0.5, gone * 0.7)) * 1.4;
        float streaks = bumps(vec2(flow.x * 2.6 + bend, gone * 0.9)) * 0.6 + bumps(vec2(flow.x * 5.5 - bend, gone * 2.1 + 9.0)) * 0.4;
        vec3 toEye = normalize(cameraPosition - spot);
        float flatness = pow(1.0 - max(toEye.y, 0.0), 3.0);
        float deep = 1.0 - flow.z * flow.z;
        vec3 water = mix(vec3(0.22, 0.8, 0.71), vec3(0.04, 0.42, 0.66), inSteps(deep * 1.05 + 0.12 * (bend / 1.4 - 0.5)));
        water = mix(water, vec3(0.36, 0.7, 0.93), flatness * 0.5);
        water += vec3(0.1, 0.16, 0.15) * smoothstep(0.56, 0.62, streaks);
        float lap = 0.86 + 0.09 * bumps(vec2(gone * 1.6, sign(flow.x) * 7.0)) + 0.04 * sin(gone * 3.0);
        float foam = smoothstep(lap, lap + 0.05, flow.z) * smoothstep(0.75, 1.0, flow.w); // none in the lake
        float wildFoam = smoothstep(0.86 - 0.55 * wild, 0.93 - 0.55 * wild, streaks + 0.12 * wild);
        foam = max(foam, wildFoam * smoothstep(0.02, 0.2, wild));
        foam = max(foam, 0.8 * smoothstep(0.8, 0.85, streaks)); // single flakes of foam that drift by
        foam = max(foam, max(wakeAt(spot.xz), smoothstep(0.03, 0.07, roundsAt(spot.xz).y + 0.03 * (streaks - 0.5))) * flow.w);
        diffuseColor.rgb = mix(water, vec3(0.93, 1.0, 1.0), foam * 0.9);
        diffuseColor.a = max(mix(0.5, 0.9, smoothstep(0.0, 0.8, deep)), max(foam * 0.92, flatness)) * flow.w * mix(smoothstep(1.0, 0.5, flow.z), 1.0, flow.w);`,
      emissivemap_fragment: `
        vec2 ripple = vec2(streaks - 0.5, bumps(vec2(flow.x * 1.7, gone * 2.7)) - 0.5);
        vec3 face = normalize(vec3(ripple.x * 0.35, 1.0, ripple.y * 0.35));
        float mirror = pow(max(dot(reflect(-toEye, face), sun), 0.0), 120.0);
        totalEmissiveRadiance += glint * smoothstep(0.35, 0.6, mirror) * flow.w;`,
    },
  });
  for (const row of courses) {
    const water = new THREE.Mesh(ribbonGeometry(row), material);
    water.receiveShadow = true;
    water.renderOrder = 1; // on the lake it runs into
    scene.add(water);
  }
}
