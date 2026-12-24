// The materials of trees and stones. Leaves are painted pictures of a whole bunch, which always
// turn towards the viewer; that looks full and costs almost nothing.
import * as THREE from 'three';
import { createPaint, weathered } from './paint.js';
import { LEAN, WIND_WAY } from './storm.js';
import { painted } from './surface.js';

const SEEN_FROM = 0.4; // more transparent parts of a picture are left out

// The wind in a sleeping tree. The same movement as swayOf() in debris.js, so that nobody sees it wake up.
const SWAY = `
  uniform float time;
  uniform vec4 storm;
  vec3 swayAt(vec3 place, vec3 foot) {
    float bend = pow(max(0.0, (place.y - foot.y) / 6.0), 2.0);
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

// leaf: how far this corner is from the middle of its bunch, in x and y, and how the picture is turned
const TURN_TO_VIEWER = `
  vec2 across = leaf.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
  float roll = leaf.z + atan(instanceMatrix[0].y, length(instanceMatrix[0].xz));
  mvPosition.xy += mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * across;`;

// How much of its light a window still has. Broken and burnt ones are dark, see debris.js.
const [DARK, SHINING] = [0.032, 0.046];
export const shineOf = ({ r, g, b }) => THREE.MathUtils.smoothstep(0.3 * r + 0.55 * g + 0.15 * b, DARK, SHINING);

// A pane of glass that shines warmly. windows says how much, from 0 by day to 1 at night.
function createPane(windows) {
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windows = windows;
    weathered(shader);
    shader.fragmentShader = `uniform float windows;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', `
      float clear = max(max(vColor.r, vColor.g), max(vColor.b, 0.001));
      vec3 glass = vColor.rgb / clear; // coloured glass colours its light
      totalEmissiveRadiance += mix(vec3(1.45, 0.72, 0.17), glass * 1.1, 0.3 * clear) * windows * smoothstep(${DARK}, ${SHINING}, dot(vColor.rgb, vec3(0.3, 0.55, 0.15)));`);
  };
  material.customProgramCacheKey = () => 'pane';
  return material;
}

function createMaterial(create, { map, isLeaf, isTwoSided, isSwaying, wind }) {
  const material = create({ ...(map && { map, alphaTest: SEEN_FROM }), side: isTwoSided ? THREE.DoubleSide : THREE.FrontSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time: wind.time, storm: wind.storm });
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

// Returns one material for each kind of shape, and the same for their shadows.
export function createFoliage(pictures, wind, isSwaying, windows = { value: 0 }) {
  const kinds = {
    solid: {},
    leaves: { map: pictures.leaves, isLeaf: true },
    fir: { map: pictures.needles, isTwoSided: true },
  };
  const foliage = { pane: createPane(windows) };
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
