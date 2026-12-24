// Draws the fog without a new pass: three.js puts the same few lines for its haze into every painted material,
// and here they learn how low the seen place lies. Import this before the first picture is drawn.
import * as THREE from 'three';
import { CLEAR, LAYERS, MOST_HOLES, NEAR, topOf } from './fog.js';

// Shared by all materials. three.js copies vectors and arrays for each material, but hands this kind of list on as it is.
// 0: how thick, height of the top, time. 1: colour of the fog.
// 2: where magic shines, and how brightly. 3: its colour, and how many holes there are. Then the holes: x, z, radius, strength.
const HOLES = 4;
const COUNT = HOLES + MOST_HOLES;
export const fogNumbers = new Float32Array(COUNT * 4);
const f = (number) => number.toFixed(3);

const { ShaderChunk, ShaderLib } = THREE;
for (const { uniforms } of Object.values(ShaderLib)) if (uniforms.fogColor) uniforms.fogs = { value: fogNumbers };

ShaderChunk.fog_pars_vertex += `
#ifdef USE_FOG
  varying vec3 vFogPlace;
#endif`;
ShaderChunk.fog_vertex += `
#ifdef USE_FOG
  vFogPlace = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
#endif`;
ShaderChunk.fog_pars_fragment += `
#ifdef USE_FOG
  varying vec3 vFogPlace;
  uniform vec4 fogs[${COUNT}];
  // How much the layers of fog hide here, see hiddenAt in fog.js
  float fogHides(float far) {
    float low = fogs[0].y - vFogPlace.y;
    if (low < -1.0) return 0.0;
    vec2 at = vFogPlace.xz;
    float time = fogs[0].z;
    float bend = sin(at.y * 0.037 - time * 0.11);
    low += 0.55 * sin(at.x * 0.052 + time * 0.16 + 1.9 * bend) + 0.3 * sin(at.y * 0.13 + at.x * 0.07 - time * 0.23);
    vec3 layers = smoothstep(0.0, ${f(LAYERS.edge)}, low - vec3(0.0, ${f(LAYERS.deep)}, ${f(2 * LAYERS.deep)}));
    float thick = dot(layers, vec3(${LAYERS.most.map(f).join(', ')})) * min(1.0, fogs[0].x * 1.4);
    if (fogs[3].w > 0.0) {
      float ragged = 1.0 + 0.1 * sin(at.x * 1.1 + time) + 0.1 * sin(at.y * 1.3 - time * 1.3);
      for (int i = ${HOLES}; i < ${COUNT}; i++) thick *= 1.0 - fogs[i].w * smoothstep(1.0, 0.72, distance(at, fogs[i].xy) / fogs[i].z * ragged);
    }
    return thick * (${f(NEAR)} * smoothstep(8.0, 16.0, far) + ${f(1 - NEAR)} * smoothstep(${f(CLEAR[0])}, ${f(CLEAR[1])}, far));
  }
#endif`;
ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `
  if (fogs[0].x > 0.0) {
    float shines = 1.0 - 0.75 * smoothstep(1.0, 1.7, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))); // light comes through
    float hidden = vFogDepth < 8.0 ? 0.0 : fogHides(length(vFogPlace - cameraPosition)) * shines;
    vec3 white = fogs[1].rgb;
    if (fogs[2].w > 0.0) {
      vec3 toLight = vFogPlace - fogs[2].xyz;
      float lit = fogs[2].w * exp(-dot(toLight, toLight) / 130.0);
      white += fogs[3].rgb * lit;
      hidden = max(hidden, 0.3 * lit * step(vFogPlace.y, fogs[0].y));
    }
    gl_FragColor.rgb = mix(gl_FragColor.rgb, white, hidden);
    fogFactor *= shines;
  }
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );`);

const pale = new THREE.Color();
// look: the colours of this moment, see day.js
export function updateFog(dt, look) {
  fogNumbers[0] = look.fog;
  fogNumbers[1] = topOf(look.fog);
  fogNumbers[2] += dt;
  pale.copy(look.low).lerp(look.cloud, 0.35).toArray(fogNumbers, 4);
}

const FULL_LIGHT = 130; // power of the lamp of an explosion, see effects.js
// How the fog answers. holes: see fog.js. lamp: the one light that magic has.
export function answerInFog(holes, lamp) {
  lamp.position.toArray(fogNumbers, 8);
  const power = Math.min(1, lamp.intensity / FULL_LIGHT);
  fogNumbers[11] = power < 0.02 ? 0 : power;
  lamp.color.toArray(fogNumbers, 12);
  fogNumbers[15] = holes.length;
  for (let i = 0; i < MOST_HOLES; i++) {
    const { x = 0, z = 0, radius = 1, strength = 0 } = holes[i] ?? {};
    fogNumbers.set([x, z, radius, strength], (HOLES + i) * 4);
  }
}
