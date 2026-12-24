// The shadows of clouds that run over hills and fields by day. As with the fog, three.js puts the same few lines
// into every painted material, so land, trees, houses and she herself all get darker together.
import * as THREE from 'three';
import './fog-shader.js'; // gives the place in the world, which is needed here
import { WIND_WAY } from './storm.js';

const DARK = 0.72; // of the sunlight is lost in the middle of a shadow
const PACE = 5.5; // metres per second
const SIZE = 0.0125; // the higher, the smaller the shadows

// 0: how dark, how far they have wandered over x and z. Handed on as it is, see fog-shader.js
export const shadeNumbers = new Float32Array(4);

const pattern = (x, z) => {
  const [px, pz] = [x * SIZE, z * SIZE];
  const broad = Math.sin(px + 1.3 * Math.sin(pz * 0.8)) * Math.sin(pz * 1.2 + 1.1 * Math.sin(px * 0.7 + 2));
  return broad + 0.22 * Math.sin(px * 3.1 + 1.7 * Math.sin(pz * 2.3)) * Math.sin(pz * 3.4 + px);
};
// How much of a shadow lies at a place, from 0 to 1. The shader reckons the same.
export const cloudShadeAt = (x, z, time) => THREE.MathUtils.smoothstep(pattern(x - time * PACE * WIND_WAY.x, z - time * PACE * WIND_WAY.z), 0.2, 0.5);

const { ShaderChunk, ShaderLib } = THREE;
for (const { uniforms } of Object.values(ShaderLib)) if (uniforms.fogColor) uniforms.shades = { value: shadeNumbers };
// They are so soft that it is enough to reckon them at the corners of each triangle.
ShaderChunk.fog_pars_vertex += `
#ifdef USE_FOG
  uniform vec4 shades[1];
  varying float vCloudShade;
  float cloudShade(vec2 place) {
    vec2 at = (place - shades[0].yz) * ${SIZE.toFixed(4)};
    float broad = sin(at.x + 1.3 * sin(at.y * 0.8)) * sin(at.y * 1.2 + 1.1 * sin(at.x * 0.7 + 2.0));
    return smoothstep(0.2, 0.5, broad + 0.22 * sin(at.x * 3.1 + 1.7 * sin(at.y * 2.3)) * sin(at.y * 3.4 + at.x));
  }
#endif`;
ShaderChunk.fog_vertex += `
#ifdef USE_FOG
  vCloudShade = shades[0].x > 0.0 ? shades[0].x * cloudShade(vFogPlace.xz) : 0.0;
#endif`;
ShaderChunk.fog_pars_fragment += `
#ifdef USE_FOG
  varying float vCloudShade;
#endif`;
ShaderChunk.lights_fragment_end += `
#ifdef USE_FOG
  reflectedLight.directDiffuse *= 1.0 - vCloudShade;
  reflectedLight.indirectDiffuse *= 1.0 - 0.25 * vCloudShade;
#endif`;

let time = 0;
// own: see beautiesOf() in sky-events.js
export function updateCloudShadows(dt, own) {
  time += dt;
  shadeNumbers[0] = DARK * own.shadows;
  shadeNumbers[1] = time * PACE * WIND_WAY.x;
  shadeNumbers[2] = time * PACE * WIND_WAY.z;
}
