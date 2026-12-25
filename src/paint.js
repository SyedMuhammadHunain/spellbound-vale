// The anime look: every surface has two clean tones, lit and in shadow, with a soft edge.
import * as THREE from 'three';
import { chance, DRY_PLACES, LAND_SIZE } from './ground.js';

const TONES = 64;
const SHADOW = 0.1; // how much sunlight is left on the side turned away
const EDGE_FROM = 0.5; // 0 is turned away from the sun, 0.5 sideways, 1 straight towards it
const EDGE_TO = 0.62;

export const SKY_LIGHT = '#cfdcff'; // shadows are lit by the sky, which makes them bluish
export const GROUND_LIGHT = '#93a9b8';

export function toneAt(towardsSun) {
  return SHADOW + (1 - SHADOW) * THREE.MathUtils.smoothstep(towardsSun, EDGE_FROM, EDGE_TO);
}

const tones = new THREE.DataTexture(
  Uint8Array.from({ length: TONES }, (_, i) => Math.round(toneAt(i / (TONES - 1)) * 255)), TONES, 1, THREE.RedFormat);
tones.minFilter = tones.magFilter = THREE.LinearFilter;
tones.needsUpdate = true;

// What the weather leaves on the world. sheen: the sky that wet things mirror. snowMap: where fire has
// melted the snow, see meadow.js. Set by world.js and plants.js.
const DICE = 64; // the unevenness of rain and snow repeats after so many cells
const dice = new THREE.DataTexture(
  Uint8Array.from({ length: DICE * DICE }, (_, i) => chance(i % DICE, Math.floor(i / DICE), 90) * 255), DICE, DICE, THREE.RedFormat);
dice.wrapS = dice.wrapT = THREE.RepeatWrapping;
dice.minFilter = dice.magFilter = THREE.LinearFilter;
dice.needsUpdate = true;

export const weather = {
  dice: { value: dice },
  snowMap: { value: null },
  wet: { value: 0 }, pools: { value: 0 }, white: { value: 0 }, sheen: { value: new THREE.Color() },
  icy: { value: 0 }, // 1 while plants are frozen somewhere, see ice.js
  frost: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, // x, z, radius, how frozen
};

const WEATHER_HEAD = `
  uniform float wet;
  uniform float pools;
  uniform float white;
  uniform vec3 sheen;
  uniform sampler2D snowMap;
  uniform sampler2D dice;
  float weatherDice(vec2 cell) { return texture2D(dice, (cell + 0.5) / ${DICE.toFixed(1)}).r; }
  float weatherNoise(vec2 at) { // read from a picture: reckoned for every leaf, it would halve the speed
    vec2 cell = floor(at);
    return texture2D(dice, (cell + smoothstep(0.0, 1.0, at - cell) + 0.5) / ${DICE.toFixed(1)}).r;
  }`;

// Rain makes single dark spots first, which grow and run together. Fully wet is wet everywhere.
const WET = `
  if (wet > 0.0) {
  float spots = weatherNoise(spotAt.xz * 2.6 + spotAt.y * 1.9) * 0.6 + weatherNoise(spotAt.xz * 0.55 - spotAt.y * 0.4) * 0.4;
  float damp = smoothstep(0.0, 0.2, wet * 1.2 - smoothstep(0.2, 0.8, spots));
  diffuseColor.rgb *= 1.0 - 0.36 * damp * smoothstep(-0.3, 0.5, upward);
  totalEmissiveRadiance += sheen * damp * 0.22 * flatness * smoothstep(0.2, 0.8, upward);
  }`;
const PUDDLES = `
  float puddle = smoothstep(0.62, 0.66, weatherNoise(spotAt.xz * 0.45) * 0.75 + weatherNoise(spotAt.xz * 1.9) * 0.25 + 0.2 * pools - 0.2) * smoothstep(0.0, 0.3, pools) * smoothstep(0.55, 0.15, ground.a); // not where grass grows
  // soil: earth of the fields, how high it is there. Water stands in the furrows; far away nobody can tell them apart.
  float low = mix(smoothstep(0.36, 0.26, soil.y + 0.34 * weatherNoise(spotAt.xz * 1.1)), 0.35, smoothstep(25.0, 70.0, length(vViewPosition)));
  puddle = mix(puddle, low * smoothstep(0.15, 0.7, pools), soil.x);
  diffuseColor.rgb *= 1.0 - 0.5 * puddle;
  totalEmissiveRadiance += sheen * puddle * (0.25 + 0.6 * flatness);`;

// Flat places get white first, steep ones last and walls never. The edge is uneven. The ground follows later,
// under trees last of all; before that a thin dust lies on everything.
const LATE = 'pow(max(0.0, (white - 0.12 - 0.2 * crowns) / (0.88 - 0.2 * crowns)), 1.7) * (1.0 - 0.12 * crowns)';
const SNOW = `
  float up = smoothstep(20.0, 130.0, spotAt.y); // mountains get white from the top down
  float lies = min(1.5, SHARE * (1.0 + 2.0 * up)) * texture2D(snowMap, spotAt.xz / ${LAND_SIZE.toFixed(1)} + 0.5).b;
  if (white < 1.0) {
    float dust = smoothstep(0.0, 0.4, white) * smoothstep(1.0, 0.6, white) * smoothstep(0.15, 0.7, upward);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.87, 0.97), dust * 0.55 * smoothstep(0.45, 0.75, weatherNoise(spotAt.xz * 9.0 + spotAt.y * 7.0)));
  }
  float uneven = weatherNoise(spotAt.xz * 1.7 + spotAt.y * 1.3) * 0.7 + weatherNoise(spotAt.xz * 5.3 - spotAt.y * 3.1) * 0.3 - 0.5;
  float needs = mix(1.25, 0.12, smoothstep(0.15, 0.7, upward)) + looksOut;
  float snowed = smoothstep(0.0, 0.08, lies * 1.12 - needs - uneven * (0.75 - 0.55 * lies));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.87, 0.97) * (0.86 + 0.14 * smoothstep(0.35, 0.6, weatherNoise(spotAt.xz * 0.12))), snowed);`;

// Here and there a tuft of grass still looks out of the snow.
const TUFTS = '1.1 * smoothstep(0.62, 0.78, weatherNoise(spotAt.xz * 0.75 + 3.0))';

// Magic ice on land and plants
const ICE_HEAD = `
  uniform float icy;
  uniform vec4 frost[6];`;
const ICE = `
    if (icy > 0.0) {
      vec3 iceAt = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
      float jagged = (weatherNoise(iceAt.xz * 2.3) - 0.5) * 1.8;
      float ice = 0.0;
      for (int i = 0; i < 6; i++) ice = max(ice, frost[i].w * (1.0 - smoothstep(frost[i].z - 0.35, frost[i].z, length(iceAt.xz - frost[i].xy) + jagged)));
      float light = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96) * (0.72 + 0.7 * min(light, 0.6)), ice * 0.92);
    }`;

// In the dry places of the regions nothing gets wet or white, see dry in region-list.js
const OPEN = DRY_PLACES.map(({ x, z, from, to }) => `openSky *= smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, length(spotAt.xz - vec2(${x.toFixed(1)}, ${z.toFixed(1)})));`).join(' ');
const underDrySky = (code) => (OPEN ? `float openSky = 1.0; ${OPEN}
      float wetHere = wet * openSky; float poolsHere = pools * openSky; float whiteHere = white * openSky;
      ${code.replace(/\b(wet|pools|white)\b/g, '$1Here')}` : code);

// Lets the shader of a painted material get wet and white. Not used for her, her hand and her broom.
export function weathered(shader, { hasPuddles = false, isGrass = false } = {}) {
  const isLand = hasPuddles || isGrass;
  Object.assign(shader.uniforms, weather);
  shader.fragmentShader = `${WEATHER_HEAD}${isLand ? ICE_HEAD : ''}\n${shader.fragmentShader}`.replace('#include <lights_toon_fragment>', `
    if (wet + pools + white > 0.0) {
      vec3 spotAt = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
      float upward = (vec4(normal, 0.0) * viewMatrix).y;
      float flatness = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0);
      ${underDrySky(`
  ${WET}
      ${hasPuddles ? PUDDLES : ''}
      float looksOut = ${isGrass ? TUFTS : !hasPuddles ? '0.0' : '0.45 * soil.x * (1.0 - soil.y) * smoothstep(1.0, 0.8, white)'};
      if (white > 0.0) {
        ${isLand ? 'float crowns = texture2D(heightMap, onMap(spotAt.xz)).g;' : ''}
        ${SNOW.replace('SHARE', isLand ? LATE : 'white')}
      }`)}
    }${isLand ? ICE : ''}
    #include <lights_toon_fragment>`);
}

export const createPaint = (options) => new THREE.MeshToonMaterial({ gradientMap: tones, ...options });
