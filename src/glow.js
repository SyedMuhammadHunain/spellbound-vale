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
const DAZZLES = 3; // how strongly the glow is held back when much of it is close by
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

// The purple of the slash and the ball
export const PURPLE = { dark: new THREE.Color(0.012, 0, 0.035), light: new THREE.Color(0.27, 0.045, 0.6) };

// Lays one deep colour over the world, for the scenes of the spells, see scenes.js.
// What shines keeps its own colour. dark and light stand for black and for white.
const TINT = {
  uniforms: {
    tDiffuse: { value: null }, amount: { value: 0 }, lift: { value: 1 }, dark: { value: new THREE.Color() }, light: { value: new THREE.Color() }, keeps: { value: 0 },
    ink: { value: 0 }, lines: { value: 0 }, frost: { value: 0 }, bend: { value: 0 }, center: { value: new THREE.Vector2(0.5, 0.5) }, wide: { value: 1 }, dot_: { value: new THREE.Vector2(0.001, 0.001) }, clock: { value: 0 }, night: { value: 0 },
  },
  vertexShader: `
    varying vec2 place;
    void main() { place = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    uniform float lift;
    uniform vec3 dark;
    uniform vec3 light;
    uniform float keeps; // 0: only what shines like gold; 1: all that is brighter than white
    uniform float ink;
    uniform float lines;
    uniform float frost;
    uniform float bend;
    uniform vec2 center;
    uniform float wide; // the picture, compared with its height
    uniform vec2 dot_; // one point of the picture
    uniform float clock;
    uniform float night;
    varying vec2 place;
    float dice(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    float brightness(vec3 seen) { return min(dot(seen, vec3(0.3, 0.55, 0.15)) * lift, 1.0); }

    // One frost leaf with small leaves on both sides. at.y goes from its foot to its tip.
    float leaf(vec2 at, float high) {
      float away = abs(at.x);
      if (at.y > high || away > (high - at.y) * 0.5) return 0.0;
      float barb = abs(fract((at.y - away * 0.75) * 21.0) - 0.5) * 2.0;
      return max(step(away, 0.0035 + 0.004 * (high - at.y)), step(barb, 0.5 - away * 1.8));
    }
    // Leaves that grow in from one edge. in_: how far from that edge, along: where on it
    float leaves(float in_, float along, float seed) {
      float found = 0.0;
      for (int layer = 0; layer < 2; layer++) {
        float size = layer == 0 ? 0.17 : 0.1;
        float cell = floor(along / size);
        for (int side = -1; side <= 1; side++) {
          float n = cell + float(side) + seed + float(layer) * 31.0;
          float lean = (dice(n + 0.5) - 0.5) * 1.1;
          vec2 at = vec2(along - (cell + float(side) + 0.5) * size, in_ + 0.01);
          at = vec2(at.x * cos(lean) - at.y * sin(lean), at.y * cos(lean) + at.x * sin(lean));
          found = max(found, leaf(at, (0.1 + 0.21 * dice(n)) * (layer == 0 ? 1.0 : 0.6) * frost));
        }
      }
      return found;
    }

    void main() {
      vec2 away = (place - center) * vec2(wide, 1.0);
      float far = length(away);
      vec2 at = place;
      vec4 seen;
      if (bend > 0.0) {
        // Light swings round the place and is drawn out towards it
        float strong = bend * exp(-far * 3.2);
        float turn = strong * 1.5;
        vec2 swung = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * away * (1.0 + 0.5 * strong);
        seen = vec4(0.0);
        for (int i = 0; i < 5; i++) seen += texture2D(tDiffuse, clamp(center + swung * (1.0 + float(i) * 0.05 * strong) / vec2(wide, 1.0), 0.001, 0.999)) * 0.2;
        seen.rgb = mix(texture2D(tDiffuse, place).rgb, seen.rgb, smoothstep(0.02, 0.12, far)); // the black sun itself stays round
      } else seen = texture2D(tDiffuse, at);

      float bright = brightness(seen.rgb);
      vec3 color = mix(dark, light, pow(bright, 1.15));
      float gold = smoothstep(0.7, 1.5, seen.r) * smoothstep(0.55, 0.3, seen.b / max(seen.r, 0.001));
      float kept = mix(gold, smoothstep(1.02, 1.22, max(seen.r, max(seen.g, seen.b))), keeps);

      if (ink > 0.0) {
        // Flat steps, and a black line where light and dark meet
        float across = brightness(texture2D(tDiffuse, place + vec2(dot_.x * 1.5, 0.0)).rgb) - brightness(texture2D(tDiffuse, place - vec2(dot_.x * 1.5, 0.0)).rgb);
        float down = brightness(texture2D(tDiffuse, place + vec2(0.0, dot_.y * 1.5)).rgb) - brightness(texture2D(tDiffuse, place - vec2(0.0, dot_.y * 1.5)).rgb);
        float hatch = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.11));
        vec3 drawn = bright > 0.42 ? light * 1.25 : bright > 0.2 ? mix(light * 0.55, light * 1.1, hatch * 0.5) : bright > 0.07 ? mix(dark, light * 0.4, hatch) : dark;
        drawn = mix(drawn, dark, step(0.09, abs(across) + abs(down)));
        color = mix(color, drawn, ink);
      }
      if (lines > 0.0) {
        // Thin wedges that point at the place, drawn 12 times a second
        float angle = atan(away.y, away.x) * 19.1 + 60.0;
        float n = floor(angle) + floor(clock * 12.0) * 7.0;
        float wedge = abs(fract(angle) - 0.35 - 0.3 * dice(n + 0.3));
        float from = 0.24 + 0.55 * dice(n);
        float line = step(dice(n + 0.7), 0.62) * step(wedge, (far - from) * 0.3 * (0.35 + dice(n + 0.1)));
        color = mix(color, ink > 0.0 ? dark : light * 1.7, line * lines);
        kept *= 1.0 - line * lines;
      }
      vec3 shown = mix(seen.rgb, color, amount * (1.0 - kept));
      if (frost > 0.0) {
        vec2 in_ = min(place, 1.0 - place) * vec2(wide, 1.0);
        float ice = max(leaves(in_.y, place.x * wide, place.y < 0.5 ? 3.0 : 57.0), leaves(in_.x, place.y, place.x < 0.5 ? 111.0 : 163.0));
        float rim = smoothstep(0.16 * frost, 0.0, min(in_.x, in_.y));
        float dim = 1.0 - 0.65 * night;
        shown = mix(shown, vec3(0.42, 0.72, 0.86) * dim, rim * 0.55 * frost);
        shown = mix(shown, vec3(0.55, 0.8, 0.95) * dim, ice * 0.85);
      }
      gl_FragColor = vec4(shown, seen.a);
    }`,
};

const NO_LOOK = { amount: 0, ink: 0, lines: 0, frost: 0, bend: 0, dark: PURPLE.dark, light: PURPLE.light, place: null };

// The numbers of TINT for the purple of slash and ball and the look of a scene together.
// dark and light are filled in. Returns how much colour there is.
export function mixColors(purple, look, dark, light) {
  const share = purple > 0 ? purple / (purple + look.amount) : 0;
  dark.lerpColors(look.dark, PURPLE.dark, share);
  light.lerpColors(look.light, PURPLE.light, share);
  return Math.max(purple, look.amount);
}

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
  const tint = new ShaderPass(TINT);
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

  let inFog = 0;
  let isFirst = true;
  const seenAt = new THREE.Vector3();

  return {
    get sharpness() { return sharpness.value; },
    // Makes the shaders of a part of the scene (or all of it) beside the game. Returns a promise. They are other ones for
    // the screen than for a picture that is still worked on, so it must know where the scene is drawn.
    prepare(part = scene) {
      renderer.setRenderTarget(composer.readBuffer);
      const ready = renderer.compileAsync(part, camera, scene);
      renderer.setRenderTarget(null);
      return ready;
    },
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
      inFog = FLOODS * share;
    },
    // How much bright magic is right before her eyes, from 0 to 1: the more, the less each of it glows.
    set glare(share) { limit.value = Math.max(inFog, DAZZLES * share); },
    // purple goes from 0 to 1. At night the coloured world is lifted, or nothing could be told apart.
    // look: of the scene of a spell, see scenes.js. magic: how fast drawn magic goes
    draw(dt, purple, night = 0, look = NO_LOOK, magic = 1) {
      const { uniforms } = tint;
      uniforms.amount.value = mixColors(purple, look, uniforms.dark.value, uniforms.light.value);
      let isAhead = false;
      if (look.lines > 0 || look.bend > 0) {
        seenAt.copy(look.place).project(camera);
        isAhead = seenAt.z < 1 && Math.max(Math.abs(seenAt.x), Math.abs(seenAt.y)) < 1.5;
        uniforms.center.value.set(seenAt.x, seenAt.y).multiplyScalar(0.5).addScalar(0.5);
      }
      uniforms.wide.value = camera.aspect;
      uniforms.ink.value = look.ink;
      uniforms.frost.value = look.frost;
      uniforms.lines.value = isAhead ? look.lines : 0;
      uniforms.bend.value = isAhead ? look.bend : 0;
      uniforms.keeps.value = purple > 0 ? 0 : 1;
      uniforms.clock.value = (uniforms.clock.value + dt * magic) % 60;
      // Costs nothing the rest of the time. The first picture prepares it.
      tint.enabled = isFirst || uniforms.amount.value > 0 || look.frost > 0 || uniforms.bend.value > 0;
      isFirst = false;
      const own = purple / (purple + look.amount || 1); // a scene is lifted less: it must never be brighter than the night was
      uniforms.lift.value = 1 + night * (0.5 + 1.5 * own);
      uniforms.night.value = night;
      watchSpeed(dt);
      if (shadowsEvery > 1 && pictures++ % shadowsEvery === 0) renderer.shadowMap.needsUpdate = true;
      composer.render();
    },
    setSize(width, height) {
      composer.setSize(width, height);
      tint.uniforms.dot_.value.set(1 / width, 1 / height);
    },
  };
}
