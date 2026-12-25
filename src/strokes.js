// Magic drawn as brush strokes: flat shapes with hard edges and 2 or 3 colours,
// whose outline jumps 12 times a second, as in drawn animation.
// The graphics card moves them: a stroke is written down once and then left alone.
import * as THREE from 'three';
import { lightDirection } from './day.js';

const WIND = new THREE.Vector3(0.5, 0, 0.2); // metres per second, for smoke

const WHITE = new THREE.Color('#ffffff');

// What a stroke looks like. x is across, y along it, both from -1 to 1. Above 0 is inside.
const SHAPES = {
  // A tongue with a sharp tip at y = 1
  tongue: `
    float along = place.y * 0.5 + 0.5;
    float bend = (noise(vec2(along * 2.2 - drawn * 1.7, seed)) - 0.5) * 1.1 * along;
    float width = 0.72 * sqrt(min(along * 5.0, 1.0)) * pow(1.0 - along, 0.75);
    float licks = noise(vec2(place.x * 3.5 + seed, along * 4.0 - drawn * 3.0)) * 0.42 * along;
    return (width - abs(place.x + bend) - licks) * 1.9;`,
  // A leaf with a light and a dark half
  leaf: `
    float side = place.x + (noise(vec2(seed, place.y)) - 0.5) * 0.12;
    return abs(side) > 0.62 * pow(1.0 - place.y * place.y, 0.8) ? -1.0 : abs(side) < 0.06 ? 0.1 : side > 0.0 ? 1.0 : 0.3;`,
  // Five round petals about a small middle
  flower: `
    float angle = atan(place.y, place.x) + seed + drawn * 0.02;
    float away = length(place);
    float edge = 0.62 + 0.36 * abs(cos(angle * 2.5));
    return away > edge ? -1.0 : away < 0.24 ? 1.0 : abs(sin(angle * 2.5)) > 0.97 || away < 0.34 ? 0.1 : 0.3;`,
  // A round, uneven lump
  lump: `
    float angle = atan(place.y, place.x);
    float edge = noise(vec2(cos(angle), sin(angle)) * 1.6 + seed + drawn * 0.9);
    return 1.0 - length(place) - edge * 0.45;`,
  // A lump with a light and a dark side. It opens in front of the eyes, so that nobody is blind in it.
  puff: `
    float angle = atan(place.y, place.x);
    vec2 way = vec2(cos(angle), sin(angle));
    float bumps = noise(way * 2.4 + seed + drawn * 0.12) * 0.3 + noise(way * 5.0 - seed) * 0.1;
    float light = dot(place, toSun) + (noise(place * 2.6 + seed) - 0.5) * 0.7;
    bool isOpen = noise(place * 3.5 + seed) > (far - 1.0) / 4.0;
    return isOpen || 1.0 - length(place) - bumps < 0.0 ? -1.0 : light > -0.12 ? 1.0 : 0.1;`,
  // A star with long, sharp rays of different length
  star: `
    float turn = (atan(place.y, place.x) / 6.2832 + 0.5) * 13.0;
    float ray = abs(fract(turn) - 0.5) * 2.0;
    float tip = 0.45 + 0.55 * dice(vec2(floor(turn), floor(drawn)));
    return mix(tip, 0.2, sqrt(ray)) - length(place);`,
  // A thin ring, here and there thinner
  ring: `
    float angle = atan(place.y, place.x);
    float thick = 0.01 + 0.06 * noise(vec2(cos(angle), sin(angle)) * 2.5 + seed) * (1.0 - age);
    return (thick - abs(length(place) - 0.88)) * 9.0;`,
  // A splinter of ice with a light and a dark side
  splinter: `
    float wide = 0.8 * (place.y > 0.35 ? (1.0 - place.y) / 0.65 : (place.y + 1.0) / 1.35);
    float ridge = place.x + 0.12 * sin(seed);
    return abs(place.x) > wide ? -1.0 : abs(ridge) < 0.13 * wide ? 1.0 : ridge < 0.0 ? 0.3 : 0.1;`,
};
const shapeNames = Object.keys(SHAPES);

// colors go from the middle to the edge. glow makes them brighter than white, see glow.js.
// Sizes are half widths in metres; long is how much longer than wide; grows from birth to end.
// along: 1 points where it flies, -1 backwards; without it, it stands upright.
// foot: 1 begins at its place instead of lying around it.
// drifts: goes with the wind. leans: the tip bends with the wind and the storm.
// isLit: it has no light of its own, so it is dim and blue at night.
// blinds: so bright that close to her eyes it stays small and softer, or a fight would be one white picture.
// near: drawn this much closer to the eyes, so that what burns does not hide its flames.
const WATER = ['#ffffff', '#c4ecff', '#5fb4ee'];
const FIRE = ['#fff3b0', '#ff9d2b', '#d4380d'];
// Later ones are drawn over earlier ones at the same place.
export const KINDS = {
  smoke: { shape: 'puff', isLit: true, colors: ['#77717d', '#565060'], limit: 400, slows: 1.6, drifts: true, grows: [0.45, 1.25], tears: 0.35 },
  dust: { shape: 'puff', isLit: true, colors: ['#d8cdb8', '#b3a690'], limit: 300, slows: 1.5, drifts: true, grows: [0.4, 1.1], tears: 0.25 },
  // Dust in the black castle: dark, and it never grows large on the picture
  gloom: { shape: 'puff', isLit: true, colors: ['#544a6b', '#3a3350'], limit: 40, slows: 1.5, drifts: true, grows: [0.4, 1.1], tears: 0.25, most: 0.12 },
  chimney: { shape: 'puff', isLit: true, colors: ['#ffffff', '#dfe3ea'], limit: 400, grows: [0.4, 1.3], tears: 0.3 },
  storm: { shape: 'puff', isLit: true, colors: ['#aeb8c4', '#7d8796'], limit: 400, grows: [0.5, 1.1], tears: 0.45 },
  fire: { shape: 'lump', blinds: true, colors: FIRE, glow: 1.7, limit: 120, slows: 5, grows: [0.4, 1.15], tears: 0.3 },
  ray: { shape: 'tongue', blinds: true, colors: FIRE, glow: 1.9, limit: 200, long: 5, along: 1, slows: 2, falls: 9, grows: [1, 0.5], tears: 0.7 },
  boltRay: { shape: 'tongue', blinds: true, colors: ['#ffffff', '#a8dcff', '#4a8dff'], glow: 2.2, limit: 200, long: 6, along: 1, slows: 3, falls: 5, grows: [1, 0.5], tears: 0.7 },
  flame: { shape: 'tongue', blinds: true, colors: FIRE, glow: 1.5, limit: 700, long: 1.9, foot: 1, leans: 0.5, near: 0.6, grows: [0.7, 1], tears: 0.45 },
  blaze: { shape: 'tongue', blinds: true, colors: FIRE, glow: 1.5, limit: 80, long: 2.4, foot: 1, leans: 0.8, near: 1, grows: [0.6, 1], tears: 0.5 },
  crown: { shape: 'tongue', isLit: true, colors: WATER, glow: 1.2, limit: 120, long: 2.6, foot: 1, grows: [0.3, 1], tears: 0.45 },
  drop: { shape: 'tongue', isLit: true, colors: WATER, glow: 1.2, limit: 500, long: 2.4, along: 1, falls: 14, grows: [1, 0.6], tears: 0.75 },
  ember: { shape: 'lump', colors: ['#fff3b0', '#ff9d2b'], glow: 2, limit: 200, drifts: true, slows: 0.8, grows: [1, 0.4], tears: 0.8 },
  ring: { shape: 'ring', colors: ['#ffffff', '#fff1cf'], glow: 1.6, limit: 16, grows: [0.15, 1], tears: 0.6 },
  comet: { shape: 'tongue', colors: FIRE, glow: 1.9, limit: 48, long: 2.2, along: -1, foot: 1 },
  trail: { shape: 'tongue', colors: FIRE, glow: 1.5, limit: 200, long: 2.2, along: 1, grows: [1, 0.35], tears: 0.35 },
  boltRing: { shape: 'ring', colors: ['#ffffff', '#8fc4ff'], glow: 1.6, limit: 16, grows: [0.15, 1], tears: 0.6 },
  boltStar: { shape: 'star', blinds: true, colors: ['#ffffff', '#8fc4ff'], glow: 1.8, limit: 16, grows: [0.6, 1], tears: 0.7 },
  star: { shape: 'star', blinds: true, colors: ['#ffffff', '#ffe9a8'], glow: 2.4, limit: 16, grows: [0.6, 1], tears: 0.7 },
  grip: { shape: 'tongue', colors: ['#fbf0ff', '#c77dff', '#7a2ff0'], glow: 1.8, limit: 120, long: 7, along: 1, grows: [0.5, 1], tears: 0.45 },
  leaf: { shape: 'leaf', colors: ['#c9ffb0', '#4fdc6a', '#2f9e4c'], glow: 1.25, limit: 300, long: 1.9, along: 1, slows: 0.7, drifts: true, grows: [0.5, 1], tears: 0.7 },
  petal: { shape: 'leaf', isLit: true, colors: ['#ffd9e6', '#ffb3cf', '#f590b8'], limit: 40, long: 1.3, drifts: true, grows: [1, 1], tears: 0.92 },
  bloom: { shape: 'ring', colors: ['#f2ffe6', '#7dff9a'], glow: 1.5, limit: 8, grows: [0.15, 1], tears: 0.5 },
  shard: { shape: 'splinter', colors: ['#ffffff', '#a8f0ff', '#3fa3d6'], glow: 1.35, limit: 300, long: 2, along: 1, slows: 0.6, falls: 11, grows: [1, 0.7], tears: 0.75 },
  icicle: { shape: 'splinter', colors: ['#ffffff', '#a8f0ff', '#4fb4de'], glow: 1.7, limit: 8, long: 6, along: 1 },
  iceRing: { shape: 'ring', colors: ['#ffffff', '#a8f0ff'], glow: 1.5, limit: 16, grows: [0.15, 1], tears: 0.6 },
  iceStar: { shape: 'star', blinds: true, colors: ['#ffffff', '#8fe4ff'], glow: 1.5, limit: 16, grows: [0.5, 1], tears: 0.6 },
  violet: { shape: 'tongue', colors: ['#ffe6ff', '#e04bff', '#7a12c9'], glow: 1.7, limit: 200, long: 5, along: 1, slows: 1.5, grows: [1, 0.5], tears: 0.6 },
  darkBolt: { shape: 'tongue', colors: ['#12021f', '#2a0650', '#a63cf0'], limit: 60, long: 8, along: 1, grows: [0.7, 1], tears: 0.5 },
  violetRing: { shape: 'ring', colors: ['#ffe6ff', '#e04bff'], glow: 1.6, limit: 16, grows: [0.15, 1], tears: 0.6 },
  pull: { shape: 'tongue', colors: ['#ffe2c4', '#ff6a5a', '#7a1420'], glow: 1.15, limit: 160, long: 9, along: 1, grows: [0.6, 1], tears: 0.8 },
  darkPull: { shape: 'tongue', colors: ['#080206', '#1a060e', '#8a1c2a'], limit: 120, long: 9, along: 1, grows: [0.6, 1], tears: 0.8 },
  holeRing: { shape: 'ring', colors: ['#ffe2c4', '#ff6a5a'], glow: 1.6, limit: 8, grows: [0.1, 1], tears: 0.5 },
  // For the scenes of the spells, see scene-view.js
  gather: { shape: 'tongue', colors: ['#fff3b0', '#ffb03a', '#e04a10'], glow: 2, limit: 80, long: 10, along: 1, grows: [1, 0.4], tears: 0.9 },
  pebble: { shape: 'lump', isLit: true, colors: ['#b9b3c9', '#8a83a0'], limit: 80, slows: 1.6, grows: [0.8, 1], tears: 0.8 },
  gust: { shape: 'tongue', colors: ['#f2fffb', '#a9e8dc', '#5fb3a8'], glow: 1.3, limit: 160, long: 13, along: 1, grows: [0.5, 1], tears: 0.6 },
  blossom: { shape: 'flower', colors: ['#ffd84a', '#ffe3ee', '#ff8fb8'], glow: 1.3, limit: 60, slows: 0.8, drifts: true, grows: [0.2, 1], tears: 0.75 },
  thread: { shape: 'tongue', colors: ['#fbffe0', '#a6ff7a', '#2fc75a'], glow: 1.8, limit: 120, long: 12, along: 1, grows: [0.7, 1], tears: 0.7 },
  burst: { shape: 'star', blinds: true, colors: ['#fff0b8', '#ff8a2b'], glow: 1.9, limit: 8, grows: [0.7, 1], tears: 0.5 },
  wall: { shape: 'tongue', blinds: true, colors: ['#ffb347', '#ee5f16', '#8f1c06'], glow: 1.3, limit: 160, long: 2.6, foot: 1, near: 0.8, grows: [0.5, 1], tears: 0.5 },
  beam: { shape: 'tongue', colors: ['#d8ffb0', '#7cf06a', '#2fae55'], glow: 1.35, limit: 60, long: 26, along: 1, slows: 1, grows: [0.6, 1], tears: 0.6 },
  eclipse: { shape: 'star', colors: ['#ffe9c9', '#ff7a3a'], glow: 1.8, limit: 8, grows: [0.4, 1], tears: 0.6 },
  blueLight: { shape: 'lump', colors: ['#f0fbff', '#4aa8ff'], glow: 2, limit: 200, grows: [1, 0.3], tears: 0.7 },
  redLight: { shape: 'lump', colors: ['#fff0f0', '#ff4a5e'], glow: 2, limit: 200, grows: [1, 0.3], tears: 0.7 },
  core: { shape: 'lump', colors: ['#fffbe6', '#ffd257'], glow: 2.6, limit: 16 },
};

// Random dots, from which every outline and every hole is made
function createDots() {
  const SIZE = 64;
  const data = Uint8Array.from({ length: SIZE * SIZE }, () => Math.random() * 256);
  const dots = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat);
  dots.wrapS = dots.wrapT = THREE.RepeatWrapping;
  dots.minFilter = dots.magFilter = THREE.LinearFilter;
  dots.needsUpdate = true;
  return dots;
}

const VERTEX = `
  uniform float most; // of the distance to the eyes
  const float MOST_BLINDING = 0.09; // the same for what blinds, right before her eyes
  uniform float blinds;
  attribute vec3 from;
  attribute vec3 velocity;
  attribute vec4 timing; // birth, life, size, seed
  uniform float clock;
  uniform float stretch;
  uniform float along;
  uniform float foot;
  uniform float slows;
  uniform float falls;
  uniform vec2 grows;
  uniform vec3 drift;
  uniform float leans;
  uniform float near;
  uniform vec4 storm; // x, z, wind of the weather, strength
  uniform vec3 sun;
  varying vec2 toSun;
  varying float far;
  varying vec2 place;
  varying float age;
  varying float seed;
  varying float drawn;
  varying float bright;
  void main() {
    float time = clock - timing.x;
    age = time / timing.y;
    seed = timing.w;
    place = position.xy;
    if (!(age >= 0.0 && age < 1.0)) { // not yet, no more, or an empty place:
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    drawn = floor(time * 12.0) + seed;
    float way = slows > 0.0 ? (1.0 - exp(-slows * time)) / slows : time;
    vec3 now = from + velocity * way - vec3(0.0, falls * 0.5 * time * time, 0.0) + drift * time * (1.0 + 2.5 * storm.z);
    vec4 seen = viewMatrix * vec4(now, 1.0);
    far = -seen.z;
    seen.xyz *= 1.0 - min(near / max(-seen.z, 0.1), 0.4);
    float size = timing.z * mix(grows.x, grows.y, 1.0 - pow(1.0 - age, 3.0));
    float away = max(smoothstep(3.0, 16.0, -seen.z), 1.0 - blinds);
    size = min(size, -seen.z * mix(MOST_BLINDING, most, away));
    bright = mix(0.75, 1.0, away); // never fills the picture
    toSun = normalize((viewMatrix * vec4(sun, 0.0)).xy + vec2(0.0, 0.4));
    vec2 up = vec2(0.0, 1.0);
    float length_ = stretch;
    if (along != 0.0) {
      // Seen from behind it is short, seen from the side it is long
      vec3 flies = normalize(mat3(viewMatrix) * velocity + 1e-5);
      vec2 flat_ = flies.xy - seen.xy / min(seen.z, -0.1) * flies.z;
      float side = clamp(length(flat_), 0.0, 1.0);
      up = side > 0.02 ? normalize(flat_) * along : up;
      length_ = mix(1.0, stretch, side);
    }
    vec2 corner = vec2(up.y, -up.x) * position.x + up * (position.y + foot * 0.8) * length_;
    if (leans > 0.0) {
      vec2 away = now.xz - storm.xy;
      vec2 swirl = normalize(vec2(-away.y, away.x) + 0.001) * storm.w * exp(-dot(away, away) / 90.0) * 2.5;
      float high = position.y * 0.5 + 0.5;
      corner += (mat3(viewMatrix) * vec3(0.45 + swirl.x + storm.z * 1.1, 0.0, 0.2 + swirl.y + storm.z * 0.6)).xy * leans * high * high * stretch;
    }
    seen.xy += corner * size;
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = `
  uniform vec3 colors[3];
  uniform int shape;
  uniform float tears;
  uniform vec3 daylight;
  varying vec2 toSun;
  varying float far;
  varying vec2 place;
  varying float age;
  varying float seed;
  varying float drawn;
  varying float bright;
  uniform sampler2D dots;
  float dice(vec2 at) { return texture2D(dots, (floor(at) + 0.5) / 64.0).r; }
  // Soft hills between the random dots; the graphics card mixes the four nearest
  float noise(vec2 at) {
    vec2 t = fract(at);
    return texture2D(dots, (floor(at) + t * t * (3.0 - 2.0 * t) + 0.5) / 64.0).r;
  }
  ${shapeNames.map((name) => `float ${name}() {${SHAPES[name]}\n  }`).join('\n')}
  void main() {
    float inside = 0.0;
    ${shapeNames.map((name, i) => `if (shape == ${i}) inside = ${name}();`).join('\n    ')}
    // Holes grow in it until nothing is left
    float gone = (age - tears) / (1.0 - tears);
    if (inside < 0.0 || noise(place * 3.0 + seed * 3.0) < gone) discard;
    vec3 color = inside > 0.5 ? colors[0] : inside > 0.22 ? colors[1] : colors[2];
    gl_FragColor = vec4(color * daylight * bright, 1.0);
    #include <colorspace_fragment>
  }`;

function createKind(scene, kind, order, shared) {
  const { shape, colors, glow = 1, limit, long = 1, along = 0, foot = 0, slows = 0, falls = 0, grows = [1, 1], drifts = false, leans = 0, near = 0, tears = 0.5, isLit = false, blinds = false, most = 0.32 } = kind;
  const { clock, daylight } = shared;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attributes = {
    from: new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3),
    velocity: new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3),
    timing: new THREE.InstancedBufferAttribute(new Float32Array(limit * 4), 4),
  };
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
  geometry.instanceCount = limit;
  const shades = [0, 1, 2].map((i) => {
    const color = new THREE.Color(colors[Math.min(i, colors.length - 1)]);
    return color.multiplyScalar(1 + (glow - 1) * (1 - i / 2)); // the middle glows most
  });
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      ...shared, colors: { value: shades }, shape: { value: shapeNames.indexOf(shape) }, tears: { value: tears }, stretch: { value: long },
      along: { value: along }, foot: { value: foot }, slows: { value: slows }, falls: { value: falls }, grows: { value: new THREE.Vector2(...grows) },
      drift: { value: drifts ? WIND : new THREE.Vector3() }, sun: { value: lightDirection },
      leans: { value: leans }, near: { value: near }, blinds: { value: blinds ? 1 : 0 }, most: { value: most }, daylight: isLit ? daylight : { value: WHITE },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);

  const ends = new Float64Array(limit).fill(-1); // when each stroke is over
  const numbers = new Uint32Array(limit); // so that an old handle cannot end a newer stroke
  let next = 0;
  let last = -1;

  return {
    alive: () => ends.reduce((sum, end) => sum + (end > clock.value ? 1 : 0), 0),
    add(position, velocity, size, life, delay) {
      const i = next;
      next = (next + 1) % limit;
      const number = ++numbers[i];
      position.toArray(attributes.from.array, i * 3);
      velocity.toArray(attributes.velocity.array, i * 3);
      attributes.timing.array.set([clock.value + delay, life, size, Math.random() * 40], i * 4);
      for (const attribute of Object.values(attributes)) {
        attribute.addUpdateRange(i * attribute.itemSize, attribute.itemSize);
        attribute.needsUpdate = true;
      }
      ends[i] = clock.value + delay + life;
      last = Math.max(last, ends[i]);
      const isAlive = () => numbers[i] === number && ends[i] > clock.value;
      return {
        isAlive,
        end() {
          if (!isAlive()) return;
          ends[i] = -1;
          attributes.timing.array[i * 4 + 1] = 0.0001;
          attributes.timing.addUpdateRange(i * 4, 4);
          attributes.timing.needsUpdate = true;
        },
      };
    },
    show(isFirst) { mesh.visible = isFirst || last > clock.value; },
  };
}

// storm is { x, y (= z in the world), w: strength }, see world.wind. daylight: the colour of white things now.
export function createStrokes(scene, storm = new THREE.Vector4(), daylight = WHITE) {
  const clock = { value: 0 };
  const shared = { clock, daylight: { value: daylight }, storm: { value: storm }, dots: { value: createDots() } };
  const kinds = Object.fromEntries(Object.entries(KINDS).map(([name, kind], order) => [name, createKind(scene, kind, order, shared)]));
  let isFirst = true;
  return {
    // Returns { isAlive(), end() }.
    add: (kind, position, velocity, size, life, delay = 0) => kinds[kind].add(position, velocity, size, life, delay),
    alive: (kind) => kinds[kind].alive(),
    update(dt) {
      clock.value += dt;
      // The first picture, behind the menu, prepares them all, so that no spell stops the game.
      for (const kind of Object.values(kinds)) kind.show(isFirst);
      isFirst = false;
    },
  };
}
