// Broad, soft rays of the morning sun that fall around her, between the trees most of all.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { COMMON } from './ground-shader.js';
import { chance } from './noise.js';

export const MOST_RAYS = 12;
const REACH = 27; // metres around her
const LONG = 26;

export function createSunRays(scene, groundUniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seats = Float32Array.from({ length: MOST_RAYS * 4 }, (_, i) => chance(i, 3, 450));
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(seats, 4));
  geometry.instanceCount = MOST_RAYS;
  const own = { eyes: { value: new THREE.Vector3() }, sun: { value: lightDirection }, power: { value: 0 }, clock: { value: 0 }, tint: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...groundUniforms, ...own },
    vertexShader: `
      ${COMMON}
      attribute vec4 seat; // place, how wide, luck
      uniform vec3 eyes;
      uniform vec3 sun;
      uniform float power;
      uniform float clock;
      varying vec2 at;
      varying float shown;
      void main() {
        at = position.xy;
        const float WIDE = ${(REACH * 2).toFixed(1)};
        vec2 place = eyes.xz + mod(seat.xy * WIDE - eyes.xz, WIDE) - WIDE * 0.5;
        vec4 land = texture2D(heightMap, onMap(place));
        vec3 foot = vec3(place.x, land.r - 0.3, place.y);
        vec3 middle = foot + sun * ${(LONG * 0.35).toFixed(1)};
        vec3 view = normalize(middle - eyes);
        vec3 side = normalize(cross(sun, view));
        float near = length(place - eyes.xz);
        float towards = pow(max(dot(normalize(view.xz), normalize(sun.xz)), 0.0), 2.0);
        shown = power * (0.3 + 0.7 * towards) * (0.55 + 0.45 * land.g) * (0.7 + 0.3 * sin(clock * 0.35 + seat.w * 40.0))
          * smoothstep(3.5, 9.0, near) * smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.7).toFixed(1)}, near);
        vec3 corner = foot + sun * position.y * ${LONG.toFixed(1)} + side * position.x * (0.7 + 1.5 * seat.z) * (1.0 + 0.25 * position.y);
        gl_Position = shown < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(corner, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 at;
      varying float shown;
      void main() {
        float soft = 1.0 - abs(at.x);
        soft = soft * soft * (3.0 - 2.0 * soft);
        float along = smoothstep(0.0, 0.18, at.y) * smoothstep(1.0, 0.35, at.y);
        gl_FragColor = vec4(tint * (0.8 + 0.2 * smoothstep(0.45, 0.6, soft)), soft * along * shown * 0.34);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  let isFirst = true;
  return {
    update(dt, eyes, look, { rays }) {
      own.eyes.value.copy(eyes);
      own.clock.value += dt;
      own.power.value = rays;
      own.tint.value.copy(look.light);
      mesh.visible = isFirst || rays > 0.01; // the first picture, behind the menu, prepares them
      isFirst = false;
    },
  };
}
