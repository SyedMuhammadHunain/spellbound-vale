// Draws the picture, and adds a soft glow around everything brighter than white.
// Ordinary surfaces stay below GLOWS_ABOVE; magic and the sun are made brighter on purpose.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const STRENGTH = 0.4;
const RADIUS = 0.5;
const IN_FOG = { stronger: 0.9, from: 0.5 }; // at night in thick fog windows and lanterns glow too, which are not so bright
const FLOODS = 1.5; // how strongly the glow is held back in dark fog, or a big lit wall would turn the whole picture white
const GLOWS_ABOVE = 1.4;
const WATCH_TIME = 2; // seconds
const SLOW = 1 / 35; // seconds per picture

// The choices of the player. sharpest: pictures per point of the screen; lighter: what to try when that is too slow.
// shadows: points along each side of their picture, which is drawn anew for every so many pictures.
export const LEVELS = {
  high: { sharpest: 1.5, lighter: [1, 0.75, 0.6], shadows: 2048, shadowsEvery: 1, hasGlow: true },
  medium: { sharpest: 0.8, lighter: [0.7, 0.6], shadows: 1024, shadowsEvery: 1, hasGlow: true },
  low: { sharpest: 0.6, lighter: [0.5], shadows: 1024, shadowsEvery: 2, hasGlow: false },
};

// How sharp the picture is: as the level says, and lower step by step while the computer is too slow.
export function createSharpness(ofScreen) {
  let level = LEVELS.high;
  let value = Math.min(ofScreen, level.sharpest);
  return {
    get value() { return value; },
    choose(name) {
      level = LEVELS[name];
      return (value = Math.min(ofScreen, level.sharpest));
    },
    lower: () => (value = level.lighter.find((next) => next < value) ?? value),
  };
}

// Turns the world dark purple. What shines like gold keeps its colour.
const PURPLE = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0 }, lift: { value: 1 } },
  vertexShader: `
    varying vec2 place;
    void main() { place = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    uniform float lift;
    varying vec2 place;
    void main() {
      vec4 seen = texture2D(tDiffuse, place);
      float bright = min(dot(seen.rgb, vec3(0.3, 0.55, 0.15)) * lift, 1.0);
      vec3 purple = mix(vec3(0.012, 0.0, 0.035), vec3(0.27, 0.045, 0.6), pow(bright, 1.15));
      float gold = smoothstep(0.7, 1.5, seen.r) * smoothstep(0.55, 0.3, seen.b / max(seen.r, 0.001));
      gl_FragColor = vec4(mix(seen.rgb, purple, amount * (1.0 - gold)), seen.a);
    }`,
};

// Calls onSlow each time the last two seconds were too slow on average.
export function createSpeedWatch(onSlow) {
  let time = 0;
  let pictures = 0;
  return (dt) => {
    time += dt;
    pictures++;
    if (time < WATCH_TIME) return;
    if (time / pictures > SLOW) onSlow();
    time = pictures = 0;
  };
}

// What is left of a glow. fog: as in the picture, from 0 to 1. The shader below does the same.
export const softest = (glow, fog) => glow / (1 + FLOODS * fog * glow);

// Returns the number that holds the glow back; 0 leaves it as it is.
export function limitGlow(bloom) {
  const material = bloom.compositeMaterial;
  const limit = { value: 0 };
  material.uniforms.limit = limit;
  material.fragmentShader = `uniform float limit;\n${material.fragmentShader}`
    .replace('float bloomAlpha =', 'bloom /= 1.0 + limit * max(bloom.r, max(bloom.g, bloom.b));\n float bloomAlpha =');
  return limit;
}

export function createPicture(renderer, scene, camera) {
  const sharpness = createSharpness(devicePixelRatio);
  let shadowsEvery = 1;
  let pictures = 0;
  const composer = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), STRENGTH, RADIUS, GLOWS_ABOVE);
  const limit = limitGlow(bloom);
  const setBloomSize = bloom.setSize.bind(bloom);
  bloom.setSize = (width, height) => setBloomSize(width / 2, height / 2); // soft anyway, and faster
  composer.addPass(new RenderPass(scene, camera));
  const tint = new ShaderPass(PURPLE);
  composer.addPass(tint);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new FXAAPass()); // smooth edges
  composer.setPixelRatio(sharpness.value);

  const watchSpeed = createSpeedWatch(() => {
    const before = sharpness.value;
    if (sharpness.lower() !== before) composer.setPixelRatio(sharpness.value);
  });

  function setShadows(size) {
    const { shadow } = scene.children.find((child) => child.isDirectionalLight);
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.dispose();
    shadow.map = null; // made anew with the next picture
  }

  let isFirst = true;

  return {
    get sharpness() { return sharpness.value; },
    // 'low', 'medium' or 'high'
    set level(name) {
      const { shadows, hasGlow } = LEVELS[name];
      ({ shadowsEvery } = LEVELS[name]);
      composer.setPixelRatio(sharpness.choose(name));
      bloom.enabled = hasGlow;
      renderer.shadowMap.autoUpdate = shadowsEvery === 1;
      renderer.shadowMap.needsUpdate = true;
      setShadows(shadows);
    },
    // share: how much fog there is in the dark, from 0 to 1
    set fog(share) {
      bloom.strength = STRENGTH * (1 + IN_FOG.stronger * share);
      bloom.threshold = GLOWS_ABOVE + (IN_FOG.from - GLOWS_ABOVE) * share;
      limit.value = FLOODS * share;
    },
    // purple goes from 0 to 1. At night the purple world is lifted, or nothing could be told apart.
    draw(dt, purple, night = 0) {
      tint.enabled = purple > 0 || isFirst; // costs nothing the rest of the time. The first picture prepares it.
      isFirst = false;
      tint.uniforms.amount.value = purple;
      tint.uniforms.lift.value = 1 + 2 * night;
      watchSpeed(dt);
      if (shadowsEvery > 1 && pictures++ % shadowsEvery === 0) renderer.shadowMap.needsUpdate = true;
      composer.render();
    },
    setSize: (width, height) => composer.setSize(width, height),
  };
}
