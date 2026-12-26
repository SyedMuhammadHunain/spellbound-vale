// The materials of trees and stones. Leaves are painted pictures of a whole bunch, which always
// turn towards the viewer; that looks full and costs almost nothing.
import * as THREE from 'three';
import { her as shroomLight } from './dark-glow.js';
import { DARK as FOREST } from './dark-places.js';
import { createPaint, weathered } from './paint.js';
import { LEAN, WIND_WAY } from './storm.js';
import { painted } from './surface.js';

const SEEN_FROM = 0.4; // more transparent parts of a picture are left out

// The wind in a sleeping tree. The same movement as swayOf() in debris.js, so that nobody sees it wake up.
const SWAY = `
  uniform float time;
  uniform vec4 storm;
  vec3 swayAt(vec3 place, vec3 foot) {
    // The great trees of the dark forest are too heavy to swing far.
    float most = distance(foot.xz, vec2(${FOREST.x.toFixed(1)}, ${FOREST.z.toFixed(1)})) < ${FOREST.r.toFixed(1)} ? 1.2 : 6.0;
    float bend = min(most, pow(max(0.0, (place.y - foot.y) / 6.0), 2.0));
    vec2 toStorm = foot.xz - storm.xy;
    float far = length(toStorm) + 0.01;
    float pull = storm.w * exp(-dot(toStorm, toStorm) / 150.0) * bend * (1.0 + 0.3 * sin(time * 9.0));
    float lean = storm.z * min(bend, ${LEAN.most.toFixed(3)}) * (${LEAN.steady.toFixed(3)} + ${LEAN.swing.toFixed(3)} * (0.5 + 0.5 * sin(time * ${LEAN.quick.toFixed(3)} + foot.x * 0.06 + foot.z * 0.05)));
    return vec3(${WIND_WAY.x}, 0.0, ${WIND_WAY.z}) * lean + vec3(sin(time * 1.1 + foot.x * 0.4 + foot.z * 0.3) * 0.16 * bend - toStorm.y / far * pull, 0.0,
      sin(time * 0.8 + foot.x) * 0.07 * bend + toStorm.x / far * pull);
  }`;

const place = (isSwaying) => `
  vec4 placed = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  ${isSwaying ? 'placed.xyz += swayAt(placed.xyz, (modelMatrix * instanceMatrix[3]).xyz);' : ''}
  vec4 mvPosition = viewMatrix * placed;`;

// The villages draw many sleeping buildings together (a BatchedMesh): each has its matrix there.
function batchable(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <batching_vertex>', `#include <batching_vertex>
    #ifdef USE_BATCHING
      mat4 instanceMatrix = batchingMatrix;
    #endif`);
}

// leaf: how far this corner is from the middle of its bunch, in x and y, and how the picture is turned
const TURN_TO_VIEWER = `
  vec2 across = leaf.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  float roll = leaf.z + atan(instanceMatrix[0].y, length(instanceMatrix[0].xz));
  mvPosition.xy += mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * across;`;

// How much of its light a window still has. Broken and burnt ones are dark, see debris.js.
const [DARK, SHINING] = [0.032, 0.046];
export const shineOf = ({ r, g, b }) => THREE.MathUtils.smoothstep(0.3 * r + 0.55 * g + 0.15 * b, DARK, SHINING);

// Behind a door there is a flat block with a picture of a room. The picture is worked out from where the
// eye looks through the doorway, so that the room looks deep. All in metres, from the middle of the threshold.
const ROOM_VERTEX = `
  attribute float deep;
  varying float isRoom;
  varying vec3 roomAt;
  varying vec3 roomEye;
  flat varying float roomLuck;`;
const ROOM_PLACE = `
  isRoom = deep;
  if (deep > 0.5) {
    vec3 wide = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vec3 eye = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.0)).xyz;
    roomAt = (position + vec3(0.0, 0.5, -0.5)) * wide;
    roomEye = (eye + vec3(0.0, 0.5, -0.5)) * wide;
    roomLuck = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71);
  }`;
const ROOM_PAINT = `
  varying float isRoom;
  varying vec3 roomAt;
  varying vec3 roomEye;
  flat varying float roomLuck;
  float boxAt(vec2 p, vec2 middle, vec2 size) { vec2 d = abs(p - middle) - size; return 1.0 - smoothstep(-0.008, 0.008, max(d.x, d.y)); }
  vec3 paintRoom(vec3 light) {
    if (roomAt.z < -0.01) return vec3(0.16, 0.1, 0.06);
    vec3 way = roomAt - roomEye;
    way.z = min(way.z, -0.001);
    float side = roomLuck < 0.5 ? 1.0 : -1.0;
    vec3 far = vec3(way.x > 0.0 ? 1.7 : -1.7, way.y > 0.0 ? 2.3 : 0.0, -2.7);
    vec3 until = (far - roomAt) / (way + vec3(equal(way, vec3(0.0))) * 0.0001);
    float t = min(until.x, min(until.y, until.z));
    vec3 p = roomAt + way * t;
    vec3 wall = mix(vec3(0.86, 0.62, 0.36), vec3(0.76, 0.6, 0.42), roomLuck);
    vec3 wood = vec3(0.36, 0.19, 0.09);
    // The light says what kind of room it is: a home, a chapel, or a store with hay (green: with plants).
    bool isChapel = light.b > 0.8;
    bool isStore = light.b < 0.45;
    if (isChapel) wall = vec3(0.6, 0.58, 0.56);
    vec3 color;
    if (t == until.y) {
      color = mix(vec3(0.5, 0.29, 0.14), vec3(0.42, 0.23, 0.11), step(0.5, fract(p.x / 0.5)));
      if (way.y > 0.0) color = mix(vec3(0.42, 0.26, 0.14), wood, step(0.7, fract(p.z / 0.8)));
      else {
        float rug = length((p.xz - vec2(0.0, -1.35)) * vec2(1.0, 1.25));
        if (!isStore) color = mix(color, mix(vec3(0.85, 0.7, 0.45), vec3(0.62, 0.16, 0.13), step(rug, 0.72)), step(rug, 0.85));
      }
    } else {
      bool isBack = t == until.z;
      vec2 q = vec2(isBack ? p.x * side : p.z + 1.3, p.y);
      color = mix(wall, wood * 1.25, step(q.y, 0.75));
      color = mix(color, wood, boxAt(q, vec2(0.0, 0.77), vec2(9.0, 0.03)));
      if (isStore) {
        float heap = q.y - (0.95 + 0.25 * sin(q.x * 3.0 + roomLuck * 9.0) + 0.08 * sin(q.x * 11.0));
        vec3 hay = light.g > light.r ? vec3(0.3, 0.55, 0.16) : vec3(0.9, 0.66, 0.25);
        color = mix(hay * (0.75 + 0.25 * step(0.5, fract(q.y * 5.0 + q.x * 2.0))), color, smoothstep(-0.01, 0.01, heap));
      } else if (isChapel && isBack) { // a high window of coloured glass, and candles below it
        float top = 1.0 - smoothstep(0.38, 0.4, length((q - vec2(0.0, 1.7)) * vec2(1.0, 0.9)));
        vec3 glass = mix(vec3(0.3, 0.7, 1.1), vec3(1.2, 0.6, 0.35), step(0.5, fract(q.y * 1.7 + floor(q.x * 5.0) * 0.5)));
        color = mix(color, glass, max(top, boxAt(q, vec2(0.0, 1.35), vec2(0.39, 0.38))));
        color = mix(color, wood, boxAt(q, vec2(0.0, 0.45), vec2(0.75, 0.32)));
        color = mix(color, vec3(1.4, 1.1, 0.6), boxAt(vec2(abs(q.x), q.y), vec2(0.6, 0.9), vec2(0.035, 0.12)));
      } else if (isBack) { // a hearth, and beside it a shelf with pots
        color = mix(color, vec3(0.5, 0.45, 0.4), boxAt(q, vec2(0.55, 0.65), vec2(0.62, 0.65)));
        color = mix(color, wood, boxAt(q, vec2(0.55, 1.33), vec2(0.72, 0.05)));
        float fire = length((q - vec2(0.55, 0.2)) * vec2(1.0, 0.75));
        color = mix(color, mix(vec3(1.5, 0.8, 0.2), vec3(0.75, 0.2, 0.05), smoothstep(0.05, 0.4, fire)), step(fire, 0.4) * step(0.1, q.y));
        for (int row = 0; row < 2; row++) {
          float high = 1.05 + 0.5 * float(row);
          color = mix(color, wood, boxAt(q, vec2(-0.75, high), vec2(0.5, 0.025)));
          for (int i = 0; i < 4; i++) {
            float dice = fract(sin(float(i + row * 4) * 12.9 + roomLuck * 78.0) * 43.7);
            vec3 pot = mix(vec3(0.75, 0.3, 0.18), vec3(0.2, 0.45, 0.5), step(0.5, dice));
            color = mix(color, pot, boxAt(q, vec2(-1.1 + 0.24 * float(i), high + 0.08 + 0.05 * dice), vec2(0.075, 0.06 + 0.05 * dice)));
          }
        }
      } else {
        color = mix(color, wood, boxAt(q, vec2(0.0, 1.5), vec2(0.36, 0.28)));
        color = mix(color, vec3(0.45, 0.65, 0.6), boxAt(q, vec2(0.0, 1.5), vec2(0.3, 0.22)));
      }
    }
    return color * mix(1.15, 0.5, smoothstep(0.4, 3.0, distance(p, vec3(0.5 * side, 1.1, -2.0))));
  }`;

// A pane of glass that shines warmly. windows says how much, from 0 by day to 1 at night.
function createPane(windows) {
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windows = windows;
    batchable(shader);
    weathered(shader);
    shader.vertexShader = `${ROOM_VERTEX}\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${ROOM_PLACE}`);
    shader.fragmentShader = `uniform float windows;\n${ROOM_PAINT}\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', `
      if (isRoom > 0.5) {
        // Broken or burnt, it is a dark board.
        float isLit = smoothstep(${DARK}, ${SHINING}, dot(vColor.rgb, vec3(0.3, 0.55, 0.15)));
        vec3 room = paintRoom(vColor.rgb) * vColor.rgb;
        diffuseColor.rgb = mix(vec3(0.11, 0.075, 0.05), room * 0.25, isLit);
        totalEmissiveRadiance += room * mix(0.55, 0.9, windows) * isLit;
      } else {
      float clear = max(max(vColor.r, vColor.g), max(vColor.b, 0.001));
      vec3 glass = vColor.rgb / clear; // coloured glass colours its light
      totalEmissiveRadiance += mix(vec3(1.45, 0.72, 0.17), glass * 1.1, 0.3 * clear) * windows * smoothstep(${DARK}, ${SHINING}, dot(vColor.rgb, vec3(0.3, 0.55, 0.15)));
      }`);
  };
  material.customProgramCacheKey = () => 'pane';
  return material;
}

function createMaterial(create, { map, isLeaf, isTwoSided, isSwaying, wind }) {
  const material = create({ ...(map && { map, alphaTest: SEEN_FROM }), side: isTwoSided ? THREE.DoubleSide : THREE.FrontSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time: wind.time, storm: wind.storm });
    batchable(shader);
    if (material.isMeshToonMaterial && !map) painted(shader);
    if (material.isMeshToonMaterial) weathered(shader);
    shader.vertexShader = `${isSwaying ? SWAY : ''}\n${isLeaf ? 'attribute vec3 leaf; varying vec3 puff;' : ''}\n${shader.vertexShader}`
      .replace('#include <project_vertex>', `${place(isSwaying)}
        ${isLeaf ? `${TURN_TO_VIEWER}
          puff = vec3(normalize(leaf.xy) * mat2(cos(roll), -sin(roll), sin(roll), cos(roll)), 0.0) + 0.45 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;` : ''}
        gl_Position = projectionMatrix * mvPosition;`);
    if (!map || !shader.fragmentShader.includes('#define TOON')) return;
    // Every bunch is lit like a soft ball. The picture only makes it lighter and darker.
    const normal = isLeaf ? 'normalize(puff + vec3(0.0, 0.0, 0.55))' : 'normalize(vNormal)';
    shader.fragmentShader = `${isLeaf ? 'varying vec3 puff;' : ''}\n${shader.fragmentShader}`
      .replace('#include <map_fragment>', `vec4 picture = texture2D(map, vMapUv);
        diffuseColor.a *= picture.a;
        diffuseColor.rgb *= ${isLeaf ? '0.62 + 1.5 * picture.r' : 'mix(0.62, 1.25, vMapUv.y)'};`)
      .replace('#include <normal_fragment_begin>', `vec3 normal = ${normal}; vec3 nonPerturbedNormal = normal;`);
  };
  // three.js would otherwise take all of these for one and the same shader
  material.customProgramCacheKey = () => `foliage ${Boolean(map)} ${Boolean(isLeaf)} ${isSwaying}`;
  return material;
}

// The cap of a mushroom: it shines a little, and brightly when she comes near, see dark-glow.js.
function createShroom() {
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.her = { value: shroomLight };
    batchable(shader);
    weathered(shader);
    shader.vertexShader = `uniform vec3 her; varying float near;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      near = smoothstep(12.0, 4.0, distance((modelMatrix * instanceMatrix[3]).xz, her.xz));`);
    shader.fragmentShader = `varying float near;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance += diffuseColor.rgb * (0.15 + 1.25 * near);`);
  };
  material.customProgramCacheKey = () => 'shroom';
  return material;
}

// Returns one material for each kind of shape, and the same for their shadows.
export function createFoliage(pictures, wind, isSwaying, windows = { value: 0 }) {
  const kinds = {
    solid: {},
    leaves: { map: pictures.leaves, isLeaf: true },
    fir: { map: pictures.needles, isTwoSided: true },
  };
  const foliage = { shroom: createShroom(), pane: createPane(windows), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) }; // glow: the lights of creatures and signs
  for (const [name, kind] of Object.entries(kinds)) {
    foliage[name] = createMaterial((options) => createPaint({ ...options, vertexColors: true }), { ...kind, isSwaying, wind });
    foliage[name].shadow = createMaterial((options) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...options }), { ...kind, isSwaying, wind });
  }
  return foliage;
}

export function loadPictures() {
  const loader = new THREE.TextureLoader();
  return Object.fromEntries(['leaves', 'needles', 'flowers', 'fern'].map((name) => {
    const map = loader.load(`/nature/${name}.png`);
    if (name === 'flowers' || name === 'fern') map.colorSpace = THREE.SRGBColorSpace; // the others only make a colour lighter or darker
    map.anisotropy = 4;
    return [name, map];
  }));
}
