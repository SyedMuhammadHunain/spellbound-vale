// What the falling water stirs up in the pool: boiling foam, drops, mist, and a rainbow in it.
// The graphics card moves all of it, so it costs almost no time.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { PONDS, waterHeight } from './ground.js';
import { extend } from './ground-shader.js';
import { FALL } from './mountains.js';
import { BUMPS } from './river-view.js';

const DROPS = 220;
const MISTS = 28;
const WALL = 260; // drops that an explosion throws up
const SEEN = 230; // metres
const FOAM_REACH = 9.5;

const pool = PONDS.at(-1);
const WHITE = new THREE.Color('white');
const shine = new THREE.Color();
export const glsl = (v) => v.toFixed(2);

// Quads that always face her. luck: four numbers from 0 to 1 for each of them
export function quads(count) {
  const geometry = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(2, 2);
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('luck', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  geometry.instanceCount = count;
  return geometry;
}
// Shader code that sets middle, size and shown; the corners follow.
export const FACING = (code) => `
  vec3 middle;
  float size;
  ${code}
  vec4 mvPosition = viewMatrix * vec4(middle, 1.0);
  mvPosition.xy += position.xy * size;
  gl_Position = projectionMatrix * mvPosition;`;

function foamGeometry(landing) {
  const geometry = new THREE.RingGeometry(0.01, pool.r - 0.2, 40, 12).rotateX(-Math.PI / 2).translate(pool.x, waterHeight(pool) + 0.07, pool.z);
  const { position } = geometry.attributes;
  const [outX, outZ] = [FALL.x(1) - FALL.x(0), FALL.z(1) - FALL.z(0)];
  const at = [];
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i) - landing.x, position.getZ(i) - landing.z];
    at.push(x * outX + z * outZ, z * outX - x * outZ);
  }
  return geometry.setAttribute('at', new THREE.Float32BufferAttribute(at, 2)); // metres away from the rock and to the side, from where the water lands
}

// landing: the middle of the line where the water hits the pool, half: half as long as that line
export function createSpray(scene, groundUniforms, look, landing, half) {
  const uniforms = { ...groundUniforms, sun: { value: lightDirection }, bow: { value: new THREE.Color() }, moon: { value: 0 }, storm: { value: new THREE.Vector4() }, burst: { value: new THREE.Vector4() } };
  const basic = (options) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...options });
  const LAND = `
    const vec3 landing = vec3(${landing.toArray().map(glsl).join(', ')});
    const vec3 along = vec3(${[FALL.x(0, 1) - FALL.x(0), 0, FALL.z(0, 1) - FALL.z(0)].map(glsl).join(', ')});
    const vec3 outwards = vec3(${[FALL.x(1) - FALL.x(0), 0, FALL.z(1) - FALL.z(0)].map(glsl).join(', ')});`;

  const foam = extend(basic(), uniforms, {
    weather: 'water',
    vertexHead: `attribute vec2 at; varying vec2 spot; ${BUMPS}`,
    replaceInVertex: {
      begin_vertex: `
        spot = at;
        vec3 transformed = position;
        float near = length(vec2(at.x, max(abs(at.y) - ${glsl(half)}, 0.0)));
        transformed.y += 0.5 * smoothstep(3.2, 0.4, near) * bumps(at * 1.3 + vec2(time * 2.6, time * 3.1));`,
    },
    fragmentHead: `varying vec2 spot; ${BUMPS}`,
    replaceInFragment: {
      color_fragment: `
        float far = length(vec2(spot.x, max(abs(spot.y) - ${glsl(half)}, 0.0)));
        float boil = bumps(spot * 2.1 + vec2(sin(time * 1.7), time * 1.9)) * 0.6 + bumps(spot * 4.7 - vec2(time * 2.7, 0.0)) * 0.4;
        float ring = bumps(vec2(atan(spot.y, spot.x) * 3.0, far * 0.8 - time * 1.1)) * 0.65 + bumps(vec2(atan(spot.y, spot.x) * 9.0, far * 1.9 - time * 2.2)) * 0.35;
        float edge = 0.18 + 0.5 * smoothstep(1.6, ${glsl(FOAM_REACH)}, far);
        float white = smoothstep(edge, edge + 0.07, mix(boil, ring, smoothstep(1.4, 3.6, far)));
        diffuseColor.a = white * smoothstep(${glsl(FOAM_REACH)}, 5.0, far) * 0.95;`,
    },
  });

  const drops = extend(basic(), uniforms, {
    weather: 'water',
    vertexHead: `attribute vec4 luck; varying vec2 corner; ${LAND}`,
    replaceInVertex: {
      project_vertex: FACING(`
        float turn = time * (0.75 + luck.w * 0.5) + luck.x * 9.0;
        float age = fract(turn) * 1.35;
        vec3 jump = fract(vec3(luck.y, luck.z, luck.w) * (floor(turn) * 0.618 + 1.0)); // each jump is another one
        vec3 speed = along * (jump.x - 0.5) * 3.0 + outwards * (jump.y - 0.35) * 5.0 + vec3(0.0, 2.6 + 3.8 * jump.z, 0.0);
        middle = landing + along * (jump.z - 0.5) * ${glsl(half * 2)} + speed * age - vec3(0.0, 4.9 * age * age, 0.0);
        size = (0.035 + 0.06 * luck.y) * step(landing.y, middle.y);
        corner = position.xy;`),
    },
    fragmentHead: 'varying vec2 corner;',
    replaceInFragment: { color_fragment: 'diffuseColor.a = smoothstep(1.0, 0.7, length(corner)) * 0.95;' },
  });

  // burst: where, and how many seconds ago
  const wall = extend(basic(), uniforms, {
    weather: 'water',
    vertexHead: `attribute vec4 luck; varying vec2 corner; uniform vec4 burst; ${LAND}`,
    replaceInVertex: {
      project_vertex: FACING(`
        float angle = luck.x * 6.2832;
        vec3 speed = (along * cos(angle) + vec3(0.0, sin(angle), 0.0)) * (5.0 + 9.0 * luck.y) + outwards * (luck.z - 0.3) * 11.0;
        speed.y += 4.0;
        middle = burst.xyz + speed * (1.0 - exp(-burst.w * 1.4)) / 1.4 - vec3(0.0, 4.2 * burst.w * burst.w, 0.0);
        size = (0.06 + 0.17 * luck.w * luck.w) * (1.0 - smoothstep(1.4, 2.4, burst.w)) * step(landing.y, middle.y);
        corner = position.xy;`),
    },
    fragmentHead: 'varying vec2 corner;',
    replaceInFragment: { color_fragment: 'diffuseColor.a = smoothstep(1.0, 0.7, length(corner)) * 0.95;' },
  });

  const mist = extend(basic(), uniforms, {
    weather: 'water',
    vertexHead: `attribute vec4 luck; varying vec3 puff; varying vec2 corner; uniform vec4 storm; ${LAND}`,
    replaceInVertex: {
      project_vertex: FACING(`
        float share = fract(time * 0.14 * (0.8 + 0.4 * luck.w) + luck.x);
        float age = share * 7.0;
        middle = landing + along * (luck.y - 0.5) * ${glsl(half * 2.2)} * (1.0 + 1.6 * share) + outwards * (luck.z * 4.0 - 0.5) * (0.4 + share);
        middle += vec3(0.0, 0.2 + (0.5 + 1.5 * luck.x) * age - 0.05 * age * age, 0.0) + vec3(0.5, 0.0, 0.2) * age * age * 0.13; // the wind takes it along
        middle.xz += normalize(middle.xz - storm.xy + 0.01).yx * vec2(-1.0, 1.0) * storm.w * 2.0 * share;
        size = 1.6 + 3.4 * share + 1.2 * luck.w;
        float away = length(middle - cameraPosition);
        puff = vec3(luck.x * 40.0, sin(share * 3.14159) * smoothstep(1.5, 8.0, away), age);
        corner = position.xy;`),
    },
    fragmentHead: `varying vec3 puff; varying vec2 corner; ${BUMPS}`,
    replaceInFragment: {
      color_fragment: `
        float round = 1.0 - length(corner);
        float cloud = round + (bumps(corner * 2.2 + puff.x + puff.z * 0.15) - 0.5) * 0.7 + (bumps(corner * 4.6 - puff.x) - 0.5) * 0.25;
        diffuseColor.a = 0.27 * puff.y * smoothstep(0.05, 0.75, cloud) * smoothstep(0.0, 0.25, round);`,
    },
  });

  // It stands where it really would: 42 degrees round the point opposite to the sun.
  const rainbow = extend(basic({ blending: THREE.AdditiveBlending, fog: false }), uniforms, {
    weather: 'water',
    vertexHead: `varying vec3 spot; varying vec2 corner; ${LAND}`,
    replaceInVertex: {
      project_vertex: FACING(`
        middle = landing + vec3(0.0, 7.0, 0.0) + outwards * 3.0;
        size = 19.0;
        corner = position.xy;`) + `
        spot = middle + transpose(mat3(viewMatrix)) * vec3(position.xy * size, 0.0);`,
    },
    fragmentHead: `varying vec3 spot; varying vec2 corner; uniform vec3 sun; uniform vec3 bow; uniform float moon; ${BUMPS}`,
    replaceInFragment: {
      color_fragment: `
        float angle = degrees(acos(clamp(dot(normalize(spot - cameraPosition), -sun), -1.0, 1.0)));
        float band = (angle - 39.4) / 3.6; // violet inside, red outside
        vec3 hue = clamp(vec3(1.5 - abs(band - 0.9) * 4.2, 1.45 - abs(band - 0.52) * 4.6, 1.4 - abs(band - 0.2) * 4.6), 0.0, 1.0);
        hue = mix(hue, vec3(dot(hue, vec3(0.45))), moon * 0.7);
        float veil = smoothstep(1.0, 0.45, length(corner)) * (0.55 + 0.6 * bumps(corner * 3.0 + vec2(time * 0.12, -time * 0.3)));
        diffuseColor.rgb = hue * bow;
        diffuseColor.a = smoothstep(0.0, 0.18, band) * smoothstep(1.0, 0.82, band) * veil * smoothstep(3.0, 12.0, length(spot - cameraPosition));`,
    },
  });

  const parts = {
    foam: new THREE.Mesh(foamGeometry(landing), foam),
    drops: new THREE.Mesh(quads(DROPS), drops),
    wall: new THREE.Mesh(quads(WALL), wall),
    mist: new THREE.Mesh(quads(MISTS), mist),
    rainbow: new THREE.Mesh(quads(1), rainbow),
  };
  Object.values(parts).forEach((mesh, i) => {
    mesh.renderOrder = 3 + i;
    mesh.frustumCulled = false;
    scene.add(mesh);
  });

  return {
    parts,
    uniforms,
    update({ x, z }, storm) {
      const isSeen = Math.hypot(x - landing.x, z - landing.z) < SEEN;
      for (const mesh of Object.values(parts)) mesh.visible = isSeen;
      if (!isSeen) return;
      uniforms.storm.value.copy(storm);
      uniforms.moon.value = look.stars;
      uniforms.bow.value.copy(look.glint).multiplyScalar(0.2 * Math.min(1, look.power / 1.1)); // no sun, no rainbow
      parts.rainbow.visible = look.power * (1 - look.cover) > 0.05;
      for (const material of [foam, drops, wall, mist]) material.color.copy(look.cloud).lerp(WHITE, 0.3 * (1 - look.stars)).add(shine.copy(look.glint).multiplyScalar(0.32 * look.stars)); // the moon lets it shine
    },
  };
}
