// Draws grass that goes along with the player. The graphics chip does the work: every tuft
// keeps its place in the world, and one that is left behind stands up again ahead.
import * as THREE from 'three';
import { LAND_CELL, LAND_SIZE } from './ground.js';
import { MAP_SIZE } from './land.js';
import { createMeadow, SCAR_SIZE } from './meadow.js';
import { createPaint } from './paint.js';

// reach: metres from the middle of the field to its edge. The middle lies ahead of the player.
const GRASS = [
  { reach: 15, count: 8500, blades: 5, width: 0.034, height: 0.44 },
  { reach: 46, count: 26000, blades: 4, width: 0.06, height: 0.42 },
];
const AHEAD = 0.55; // of the reach

// What both the ground and the plants need to know
const COMMON = `
  uniform sampler2D heightMap;
  uniform sampler2D colorMap; // how much grass there is stands in its alpha
  uniform sampler2D scarMap; // x: height that is left, y: 0 is burnt
  uniform float time;
  vec2 onMap(vec2 place) { return (place / ${LAND_CELL.toFixed(1)} + ${((MAP_SIZE - 1) / 2).toFixed(1)} + 0.5) / ${MAP_SIZE.toFixed(1)}; }
  vec2 onScars(vec2 place) { return place / ${LAND_SIZE.toFixed(1)} + 0.5; }
  // Waves of wind that run over the grass, from 0 to 1
  float gustAt(vec2 place) {
    float bend = sin(place.x * 0.021 + place.y * 0.047) * 2.2 + sin(place.y * 0.11 - time * 0.3) * 0.5;
    return smoothstep(0.25, 1.0, sin(dot(place, vec2(0.085, 0.05)) - time * 1.25 + bend));
  }
  const vec3 BURNT = vec3(0.021, 0.016, 0.012);`;

// Lets a painted material take part in this file's own shader code.
function extend(material, uniforms, { vertexHead = '', replaceInVertex = {}, fragmentHead = '', replaceInFragment = {} }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const swap = (code, changes) => Object.entries(changes).reduce((text, [part, own]) => text.replace(`#include <${part}>`, own), code);
    shader.vertexShader = `${COMMON}\n${vertexHead}\n` + swap(shader.vertexShader, replaceInVertex);
    shader.fragmentShader = `${COMMON}\n${fragmentHead}\n` + swap(shader.fragmentShader, replaceInFragment);
  };
  return material;
}

// A few bent blades. y goes from 0 at the root to 1 at the tip.
function tuftGeometry({ blades, width }) {
  const points = [];
  const index = [];
  for (let i = 0; i < blades; i++) {
    const angle = i * 2.4 + 0.3;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const far = 0.05 + 0.13 * ((i * 0.618) % 1);
    const high = 0.72 + 0.28 * ((i * 0.38) % 1);
    const lean = 0.3 + 0.25 * ((i * 0.73) % 1);
    const first = points.length / 3;
    for (const [up, wide] of [[0, 1], [0.55, 0.85], [1, 0]]) {
      const out = far + lean * up * up;
      for (const side of wide ? [-1, 1] : [0]) {
        points.push(dx * out - dz * side * width * wide, up * high, dz * out + dx * side * width * wide);
      }
    }
    index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2, first + 2, first + 3, first + 4);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(index);
  return geometry;
}

// The first half of every plant's vertex shader: where it stands and how big it is there.
const STAND = `
  vec2 seat = middle + mod(spot.xy - middle + reach, 2.0 * reach) - reach;
  float away = length(seat - middle) / reach;
  vec4 ground = texture2D(colorMap, onMap(seat));
  vec4 scar = texture2D(scarMap, onScars(seat));
  float floorHeight = texture2D(heightMap, onMap(seat)).r;
  vec2 slope = vec2(texture2D(heightMap, onMap(seat - vec2(2.0, 0.0))).r - texture2D(heightMap, onMap(seat + vec2(2.0, 0.0))).r,
    texture2D(heightMap, onMap(seat - vec2(0.0, 2.0))).r - texture2D(heightMap, onMap(seat + vec2(0.0, 2.0))).r);
  vec3 objectNormal = normalize(vec3(slope.x, 4.0, slope.y)); // lit like the ground below, so both look the same
  float gust = gustAt(seat);
  mat2 turn = mat2(cos(spot.z), sin(spot.z), -sin(spot.z), cos(spot.z));`;

const SWAY = `
  float bend = position.y * position.y;
  vec2 toStorm = seat - storm.xy;
  float pull = storm.w * exp(-dot(toStorm, toStorm) / 60.0);
  vec2 push = vec2(0.85, 0.5) * (0.1 + gust * 0.42) + 0.05 * vec2(sin(time * 2.3 + seat.x * 1.7), cos(time * 1.9 + seat.y * 1.9));
  push += normalize(vec2(-toStorm.y, toStorm.x) + 0.001) * pull * 1.1;`;

function createField({ reach, count, height, ...look }, uniforms, storm) {
  const geometry = tuftGeometry(look);
  const spots = new Float32Array(count * 4); // x, z, angle, size
  for (let i = 0; i < spots.length; i += 4) {
    spots.set([Math.random() * reach * 2, Math.random() * reach * 2, Math.random() * 6.28, 0.65 + Math.random() * 0.5], i);
  }
  geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4));
  geometry.instanceCount = count;
  const middle = { value: new THREE.Vector2() };
  const material = extend(createPaint({ side: THREE.DoubleSide }), { ...uniforms, storm, middle, reach: { value: reach }, tall: { value: height } }, {
    vertexHead: `
      attribute vec4 spot;
      uniform vec2 middle;
      uniform float reach;
      uniform float tall;
      uniform vec4 storm;
      varying vec3 bladeColor;`,
    replaceInVertex: {
      beginnormal_vertex: STAND,
      begin_vertex: `${SWAY}
        float size = tall * spot.w * scar.r * smoothstep(1.0, 0.74, away) * smoothstep(0.06, 0.3, ground.a) * (0.4 + 0.6 * ground.a);
        vec3 transformed = vec3(seat.x, floorHeight - 0.02, seat.y);
        transformed.xz += turn * position.xz * min(1.0, size * 4.0) + push * bend * size;
        transformed.y += position.y * size * (1.0 - 0.25 * gust * bend);
        if (size < 0.03) transformed = vec3(0.0, -1000.0, 0.0);
        bladeColor = ground.rgb * mix(0.6, 1.22, position.y) + vec3(0.05, 0.06, 0.0) * position.y * (0.35 + gust * 1.5);
        bladeColor = mix(bladeColor, ground.rgb, smoothstep(0.45, 0.95, away));
        bladeColor = mix(BURNT, bladeColor, scar.g);`,
    },
    fragmentHead: 'varying vec3 bladeColor;',
    replaceInFragment: {
      color_fragment: 'diffuseColor.rgb = bladeColor;',
      normal_fragment_begin: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', // both sides are lit alike
    },
  });
  const field = new THREE.Mesh(geometry, material);
  field.frustumCulled = false;
  field.receiveShadow = true;
  field.follow = ({ x, z }, ahead) => middle.value.set(x + ahead.x * reach * AHEAD, z + ahead.z * reach * AHEAD);
  return field;
}

function createTexture(data, size, format, type, colorSpace = THREE.NoColorSpace) {
  const texture = new THREE.DataTexture(data, size, size, format, type);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createPlants(scene, { heights, colors, grass }, wind) {
  const paints = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  const color = new THREE.Color();
  for (let n = 0; n < grass.length; n++) {
    color.fromArray(colors, n * 3).convertLinearToSRGB();
    paints.set([color.r * 255, color.g * 255, color.b * 255, grass[n] * 255], n * 4);
  }
  const scarMap = { value: null };
  const meadow = createMeadow((start, count) => {
    scarMap.value.addUpdateRange(start, count);
    scarMap.value.needsUpdate = true;
  });
  scarMap.value = createTexture(meadow.scars, SCAR_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  const uniforms = {
    heightMap: { value: createTexture(Uint16Array.from(heights, THREE.DataUtils.toHalfFloat), MAP_SIZE, THREE.RedFormat, THREE.HalfFloatType) },
    colorMap: { value: createTexture(paints, MAP_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.SRGBColorSpace) },
    scarMap,
    time: wind.time,
  };

  const fields = GRASS.map((look) => createField(look, uniforms, wind.storm));
  scene.add(...fields);
  const ahead = new THREE.Vector3();

  return {
    meadow,

    // The ground between the plants: the same colour, the same wind, the same scars
    landMaterial: extend(createPaint({}), uniforms, {
      vertexHead: 'varying vec2 place;',
      replaceInVertex: { begin_vertex: 'vec3 transformed = position; place = position.xz;' },
      fragmentHead: 'varying vec2 place;',
      replaceInFragment: {
        color_fragment: `
          vec4 ground = texture2D(colorMap, onMap(place));
          diffuseColor.rgb = ground.rgb * (1.0 + gustAt(place) * ground.a * 0.16);
          diffuseColor.rgb = mix(BURNT, diffuseColor.rgb, 0.15 + 0.85 * texture2D(scarMap, onScars(place)).g);`,
      },
    }),

    draw(camera) {
      camera.getWorldDirection(ahead).setY(0).normalize();
      for (const field of fields) field.follow(camera.position, ahead);
    },
  };
}
