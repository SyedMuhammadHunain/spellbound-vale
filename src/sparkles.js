// Small lights that flash up on the ground near her: dew on the grass in the morning, and glitter on the snow.
// The graphics card places them; each one stays where it is in the world.
import * as THREE from 'three';
import { COMMON } from './ground-shader.js';

const COUNT = 3600;
const WIDE = 44; // metres; the square around her that is filled

export function createSparkles(scene, groundUniforms) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: COUNT * 3 }, () => Math.random()), 3)); // place, and luck
  const own = { eyes: { value: new THREE.Vector3() }, clock: { value: 0 }, dew: { value: 0 }, white: { value: 0 }, light: { value: new THREE.Color() }, screen: { value: 1080 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...groundUniforms, ...own },
    vertexShader: `
      ${COMMON}
      uniform vec3 eyes;
      uniform float clock;
      uniform float dew;
      uniform float white;
      uniform vec3 light;
      uniform float screen;
      varying vec3 color;
      varying float hides; // on white snow light alone would not be seen
      void main() {
        float luck = position.z;
        vec2 place = eyes.xz + mod(position.xy * ${WIDE.toFixed(1)} - eyes.xz, ${WIDE.toFixed(1)}) - ${(WIDE / 2).toFixed(1)};
        float grass = texture2D(colorMap, onMap(place)).a;
        vec4 scar = texture2D(scarMap, onScars(place));
        float snow = white * scar.b;
        float wet = dew * smoothstep(0.08, 0.25, grass) * scar.g * (1.0 - snow);
        float isSnow = step(wet, snow);
        vec3 at = vec3(place.x, texture2D(heightMap, onMap(place)).r + mix(0.12 + 0.3 * fract(luck * 71.0), 0.06, isSnow), place.y);
        float far = length(at - eyes);
        // A flash when time or her own steps turn it to the light
        float turn = clock * (0.35 + 0.6 * fract(luck * 37.0)) + luck * 90.0 + dot(at - eyes, vec3(0.5, 0.2, 0.7)) * 0.35;
        float flash = pow(0.5 + 0.5 * sin(turn), 6.0);
        float shown = max(snow, wet) * flash * smoothstep(${(WIDE / 2).toFixed(1)}, 9.0, far) * smoothstep(0.8, 2.2, far);
        vec3 own = luck < 0.5 ? vec3(1.0) : luck < 0.72 ? vec3(0.62, 0.86, 1.2) : luck < 0.88 ? vec3(1.2, 0.95, 0.55) : vec3(1.15, 0.7, 0.95);
        color = own * light * shown * mix(1.9, 2.6, isSnow);
        hides = shown * isSnow;
        gl_PointSize = clamp(screen * (0.1 + 0.13 * fract(luck * 13.0)) / far, 5.0, 30.0) * (0.6 + 0.4 * flash);
        gl_Position = shown < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      varying vec3 color;
      varying float hides;
      void main() {
        vec2 at = abs(gl_PointCoord - 0.5) * 2.0;
        float star = smoothstep(1.02, 0.55, sqrt(at.x) + sqrt(at.y)) + 0.25 * smoothstep(0.5, 0.0, length(at));
        gl_FragColor = vec4(color * star, min(1.0, hides * star));
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);
  let isFirst = true;
  return {
    update(dt, eyes, look, { dew }) {
      own.eyes.value.copy(eyes);
      own.clock.value += dt;
      own.dew.value = dew;
      own.white.value = THREE.MathUtils.smoothstep(look.white, 0.35, 0.8) * (1 - 0.35 * look.snow);
      own.light.value.copy(look.light).multiplyScalar(look.stars > 0.4 ? 0.8 : 1);
      own.screen.value = globalThis.innerHeight ?? 1080;
      points.visible = isFirst || own.dew.value + own.white.value > 0.02;
      isFirst = false;
    },
  };
}
