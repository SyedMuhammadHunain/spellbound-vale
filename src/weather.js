// Rain and snow that fall round the camera, and the small crowns where drops land. The graphics card moves
// everything: what leaves the box round the camera comes in again on the other side.
import * as THREE from 'three';
import { COMMON } from './ground-shader.js';
import { lightDirection } from './day.js';
import { gustPower } from './storm.js';
import { DRY_PLACES } from './ground.js';

const BOX = new THREE.Vector3(30, 18, 30); // metres of air that are filled
const IN_RAIN = 0.52; // of all strokes; the others come with the storm
const STORM_WAY = [9, -25, 5]; // how much a storm bends and hurries them
const DRY_RADIUS = 6; // metres round her that stay dry under a roof
const LOOK_EVERY = 0.2; // seconds between two looks at the roof

// The dry places of the regions, see dry in region-list.js
const IN_DRY = DRY_PLACES.map(({ x, z, to }) => ` || distance(at.xz, vec2(${x.toFixed(1)}, ${z.toFixed(1)})) < ${to.toFixed(1)}`).join('');

const HEAD = `
  attribute vec4 seat; // place in the box, and luck, from 0 to 1
  uniform vec3 eyes;
  uniform float clock;
  uniform float amount;
  uniform float dry;
  varying vec2 place;
  varying float age;
  uniform vec3 sunward;
  varying float lit; // this drop sparkles against the light
  const vec3 BOX = vec3(${BOX.toArray().map((v) => v.toFixed(1)).join(', ')});
  bool isLeftOut(vec3 at) { return seat.w > amount || length(at.xz - eyes.xz) < dry${IN_DRY}; }`;

const KINDS = {
  // Thin, quick strokes that all slant with the wind
  rain: {
    falls: 'rain', count: 2900, way: [3.2, -19, 1.6],
    vertex: `
      uniform vec3 moved;
      uniform vec3 way;
      uniform float storm;
      void main() {
        place = position.xy;
        age = 0.0;
        vec3 at = eyes + mod(seat.xyz * BOX + moved - eyes, BOX) - BOX * 0.5;
        lit = step(0.55, fract(seat.w * 57.0)) * pow(max(dot(normalize(at.xz - eyes.xz), normalize(sunward.xz)), 0.0), 5.0);
        vec3 along = normalize(way);
        float far = length(at - eyes);
        bool isHidden = isLeftOut(at) || far < 2.0; // asked for the middle, so that no stroke is torn apart
        vec3 side = normalize(cross(along, at - eyes));
        at += along * position.y * (0.22 + 0.3 * fract(seat.w * 13.0) + 0.16 * storm) + side * position.x * max(0.004, far * 0.001);
        gl_Position = isHidden ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragment: 'float shown = 0.5 * (1.0 - abs(place.y)) + 0.12;',
  },
  // Soft flakes that sway on their way down
  flake: {
    falls: 'snow', count: 2200, way: [1.1, -1.7, 0.5],
    vertex: `
      uniform vec3 moved;
      void main() {
        place = position.xy;
        age = seat.w;
        lit = 0.3; // a little light of sun or moon in each
        vec3 sways = vec3(sin(clock * 1.3 + seat.w * 40.0), 0.0, cos(clock * 1.1 + seat.w * 60.0)) * 0.35;
        vec3 at = eyes + mod(seat.xyz * BOX + moved - eyes, BOX) - BOX * 0.5 + sways;
        vec4 seen = viewMatrix * vec4(at, 1.0);
        seen.xy += position.xy * max(0.018 + 0.02 * fract(seat.w * 17.0), -seen.z * 0.0019);
        gl_Position = isLeftOut(at) || seen.z > -1.2 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
      }`,
    fragment: `
      float angle = atan(place.y, place.x);
      float shown = 0.95 * smoothstep(1.0, 0.75, length(place) + 0.16 * sin(angle * 3.0 + age * 50.0));`,
  },
  // Three small tongues of water that jump up from the land
  crown: {
    falls: 'rain', count: 700, way: [0, 0, 0],
    vertex: `
      ${COMMON}
      void main() {
        place = position.xy;
        lit = 0.0;
        float turn = clock * 2.6 + seat.w * 90.0;
        age = fract(turn);
        vec2 jump = fract(seat.xz + floor(turn) * vec2(0.618, 0.367)); // the next one lands somewhere else
        vec2 at = eyes.xz + mod(jump * BOX.xz - eyes.xz, BOX.xz) - BOX.xz * 0.5;
        vec3 foot = vec3(at.x, texture2D(heightMap, onMap(at)).r + 0.02, at.y);
        vec4 seen = viewMatrix * vec4(foot, 1.0);
        seen.xy += vec2(position.x, position.y + 1.0) * (0.03 + 0.035 * fract(seat.w * 31.0) + 0.03 * age);
        gl_Position = isLeftOut(foot) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
      }`,
    fragment: `
      float tongue = abs(fract(place.x * 1.5) - 0.5) * 2.0;
      float high = (place.y + 1.0) * 0.5;
      float shown = high < (0.25 + 0.75 * tongue) * sin(age * 3.14) && abs(place.x) < 0.5 + 0.5 * high ? 0.75 : 0.0;`,
  },
};

function createKind(scene, { count, way, vertex, fragment }, shared) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => Math.random()), 4));
  geometry.instanceCount = count;
  const own = { amount: { value: 0 }, moved: { value: new THREE.Vector3() }, way: { value: new THREE.Vector3(...way) } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...shared, ...own },
    vertexShader: `${HEAD}\n${vertex}`,
    fragmentShader: `
      uniform vec3 daylight;
      varying vec2 place;
      varying float age;
      varying float lit;
      uniform vec3 shine;
      void main() {
        ${fragment}
        if (shown < 0.02) discard;
        gl_FragColor = vec4(vec3(0.85, 0.94, 1.0) * daylight + shine * lit, min(1.0, shown * (1.0 + lit)));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, own };
}

// isUnderRoof(place) says whether something keeps the rain off there.
export function createWeather(scene, groundUniforms, isUnderRoof) {
  const daylight = new THREE.Color();
  const shared = { ...groundUniforms, eyes: { value: new THREE.Vector3() }, clock: { value: 0 }, dry: { value: 0 }, storm: { value: 0 }, daylight: { value: daylight }, sunward: { value: lightDirection }, shine: { value: new THREE.Color() } };
  const kinds = Object.entries(KINDS).map(([name, kind]) => ({ name, ...kind, ...createKind(scene, kind, shared) }));
  let isFirst = true;
  let isDry = false;
  let untilLook = 0;

  return {
    get dryRadius() { return shared.dry.value; },

    // look: the colours of this moment, see day.js
    update(dt, eyes, look) {
      shared.eyes.value.copy(eyes);
      shared.clock.value += dt;
      daylight.copy(look.cloud).lerp(look.low, 0.4).multiplyScalar(1.5);
      if (look.light) shared.shine.value.copy(look.light).multiplyScalar(0.35 + 0.4 * Math.min(1, look.power));
      if (look.rain + look.snow > 0 && (untilLook -= dt) <= 0) {
        untilLook = LOOK_EVERY;
        isDry = isUnderRoof(eyes);
      }
      shared.dry.value += ((isDry ? DRY_RADIUS : 0) - shared.dry.value) * Math.min(1, dt * 5);
      const { storm = 0 } = look;
      shared.storm.value = storm;
      const gust = gustPower(storm, shared.clock.value);
      for (const { mesh, own, falls, name, way: calm } of kinds) {
        own.amount.value = look[falls] * (name === 'rain' ? IN_RAIN + (1 - IN_RAIN) * storm : 1);
        const { moved, way } = own;
        if (name === 'rain') way.value.set(...calm.map((v, i) => v + (STORM_WAY[i] - v) * gust));
        for (const axis of ['x', 'y', 'z']) moved.value[axis] = (moved.value[axis] + way.value[axis] * dt) % BOX[axis];
        // The first picture, behind the menu, prepares them all, so that the first rain does not stop the game.
        mesh.visible = isFirst || look[falls] > 0;
      }
      isFirst = false;
    },
  };
}
