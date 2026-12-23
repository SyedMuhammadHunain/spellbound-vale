// The anime look: every surface has two clean tones, lit and in shadow, with a soft edge.
import * as THREE from 'three';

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

// What the weather leaves on the world. sheen: the sky that wet things mirror. Set by world.js.
export const weather = { wet: { value: 0 }, white: { value: 0 }, sheen: { value: new THREE.Color() } };

const WEATHER_HEAD = `
  uniform float wet;
  uniform float white;
  uniform vec3 sheen;
  float weatherDice(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
  float weatherNoise(vec2 at) {
    vec2 cell = floor(at);
    vec2 t = smoothstep(0.0, 1.0, at - cell);
    return mix(mix(weatherDice(cell), weatherDice(cell + vec2(1.0, 0.0)), t.x),
      mix(weatherDice(cell + vec2(0.0, 1.0)), weatherDice(cell + 1.0), t.x), t.y);
  }`;
const PUDDLES = `
  float puddle = smoothstep(0.62, 0.66, weatherNoise(spotAt.xz * 0.45) * 0.75 + weatherNoise(spotAt.xz * 1.9) * 0.25 + 0.2 * wet - 0.2) * wet * smoothstep(0.55, 0.15, ground.a); // not where grass grows
  diffuseColor.rgb *= 1.0 - 0.5 * puddle;
  totalEmissiveRadiance += sheen * puddle * (0.25 + 0.6 * flatness);`;

// Lets the shader of a painted material get wet. Not used for her, her hand and her broom.
export function weathered(shader, { hasPuddles = false } = {}) {
  Object.assign(shader.uniforms, weather);
  shader.fragmentShader = `${WEATHER_HEAD}\n${shader.fragmentShader}`.replace('#include <lights_toon_fragment>', `
    if (wet > 0.0) {
      vec3 spotAt = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
      float upward = (vec4(normal, 0.0) * viewMatrix).y;
      float flatness = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0);
      diffuseColor.rgb *= 1.0 - 0.36 * wet * smoothstep(-0.3, 0.5, upward);
      totalEmissiveRadiance += sheen * wet * 0.22 * flatness * smoothstep(0.2, 0.8, upward);
      ${hasPuddles ? PUDDLES : ''}
    }
    #include <lights_toon_fragment>`);
}

export const createPaint = (options) => new THREE.MeshToonMaterial({ gradientMap: tones, ...options });
