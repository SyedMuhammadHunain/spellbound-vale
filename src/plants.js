// Draws the plants that go along with the player. The graphics chip does the work: every plant
// keeps its place in the world, and one that is left behind stands up again ahead.
import * as THREE from 'three';
import { LAND_CELL, LAND_SIZE } from './ground.js';
import { MAP_SIZE } from './land.js';
import { createMeadow, SCAR_SIZE } from './meadow.js';
import { createPaint } from './paint.js';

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
  // three.js would otherwise take all of these for one and the same shader
  material.customProgramCacheKey = () => JSON.stringify([vertexHead, replaceInVertex, fragmentHead, replaceInFragment]);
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
  return toGeometry(points, points.map(() => 0).slice(0, (points.length / 3) * 2), index);
}

// uvs: place in the picture. leaf: how far a corner is spread towards the viewer's sides.
function toGeometry(points, uvs, index, leaf) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (leaf) geometry.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 2));
  geometry.setIndex(index);
  return geometry;
}

// A stem and a round, slightly hollow blossom that looks up and to one side. The stem has u = -2.
function flowerGeometry() {
  const points = [-0.012, 0, 0, 0.012, 0, 0, 0, 0.98, 0.03, 0, 0.95, 0.05];
  const uvs = [-2, 0, -2, 0, -2, 0, 0, 0];
  const index = [0, 1, 2];
  const petals = 9;
  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    const [u, v] = [Math.cos(angle), Math.sin(angle)];
    points.push(u * 0.23, 1.02 + v * 0.13, 0.1 - v * 0.19);
    uvs.push(u, v);
    index.push(3, 4 + i, 4 + ((i + 1) % petals));
  }
  return toGeometry(points, uvs, index);
}

// Fronds that rise from one point and bend down again
function fernGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.05 + (i % 2) * 0.25;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const first = points.length / 3;
    for (const [out, up] of [[0, 0], [0.35, 0.75], [0.75, 1], [1.1, 0.7]]) {
      for (const side of [-1, 1]) {
        points.push(dx * out - dz * side * 0.27, up, dz * out + dx * side * 0.27);
        uvs.push((side + 1) / 2, out / 1.1);
      }
    }
    for (const n of [0, 2, 4]) index.push(first + n, first + n + 1, first + n + 2, first + n + 1, first + n + 3, first + n + 2);
  }
  return toGeometry(points, uvs, index);
}

// Bunches of leaves that turn towards the viewer
function bushGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  const leaf = [];
  for (const [x, y, z, size] of [[0, 0.45, 0, 0.75], [0.5, 0.3, 0.2, 0.6], [-0.45, 0.3, 0.3, 0.6], [0.1, 0.28, -0.5, 0.6], [-0.2, 0.75, -0.1, 0.55], [0.3, 0.7, 0.1, 0.5]]) {
    const first = points.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      points.push(x, y, z);
      uvs.push((u + 1) / 2, (v + 1) / 2);
      leaf.push(u * size, v * size);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return toGeometry(points, uvs, index, leaf);
}

// Where each kind of flower is in its picture: middle and half of its size
const BLOSSOMS = [[0.236, 0.776, 0.235], [0.77, 0.768, 0.225], [0.518, 0.488, 0.19], [0.217, 0.218, 0.22], [0.822, 0.206, 0.21]];
const BLOSSOM_COLORS = ['#ffd9ae', '#b58ce6', '#f79aa5', '#f0503a', '#ffdf3c'];

// reach: metres from the middle of the field to its edge. The middle lies ahead of the player.
// share: how large a plant is here because of the place, from 0 to 1. paint: its colour, painted.a
// is how much of the picture is seen. growth.x is what meadow.js says, luck is another number for every plant.
const LUCKY = 'smoothstep(luck, luck + 0.12, growth.x)';
const GRASS_SHARE = 'smoothstep(0.06, 0.3, ground.a) * (0.4 + 0.6 * ground.a)';
const GRASS_PAINT = `
  painted = vec4(ground.rgb * mix(0.6, 1.22, position.y) + vec3(0.05, 0.06, 0.0) * position.y * (0.35 + gust * 1.5), 0.0);
  painted.rgb = mix(painted.rgb, ground.rgb, smoothstep(0.45, 0.95, away));`;
const FIELDS = [
  { reach: 15, count: 8500, height: 0.44, geometry: () => tuftGeometry({ blades: 5, width: 0.034 }), share: GRASS_SHARE, paint: GRASS_PAINT },
  { reach: 46, count: 26000, height: 0.42, geometry: () => tuftGeometry({ blades: 4, width: 0.06 }), share: GRASS_SHARE, paint: GRASS_PAINT },
  {
    reach: 42, count: 15000, height: 0.56, geometry: flowerGeometry, picture: 'flowers', plant: 'flowers',
    share: `${LUCKY} * step(0.6, scar.r)`,
    paint: `
      painted = uv.x < -1.5 ? vec4(ground.rgb * 0.8, 0.0) : vec4(vec3(1.25), 1.0);
      vec3 blossom = blossoms[int(growth.y * 255.0 + 0.5)];
      vMapUv = blossom.xy + (uv.x < -1.5 ? vec2(0.0) : uv * blossom.z);`,
  },
  {
    reach: 48, count: 5200, height: 0.8, geometry: fernGeometry, picture: 'fern', plant: 'ferns', share: LUCKY,
    paint: 'painted = vec4(mix(vec3(0.5, 0.75, 0.6), vec3(1.15, 1.35, 0.9), position.y * uv.y), 1.0);',
  },
  {
    reach: 85, count: 2600, height: 1.05, geometry: bushGeometry, picture: 'leaves', plant: 'bushes', share: LUCKY,
    paint: 'painted = vec4(mix(vec3(0.025, 0.12, 0.04), vec3(0.11, 0.27, 0.035), luck * 1.5) * (0.85 + 1.0 * uv.y) * (0.7 + position.y * 0.7), 2.0);',
  },
];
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
  float luck = fract(spot.w * 57.3);
  mat2 turn = mat2(cos(spot.z), sin(spot.z), -sin(spot.z), cos(spot.z));`;

const SWAY = `
  float bend = position.y * position.y;
  vec2 toStorm = seat - storm.xy;
  float pull = storm.w * exp(-dot(toStorm, toStorm) / 60.0);
  vec2 push = vec2(0.85, 0.5) * (0.1 + gust * 0.42) + 0.05 * vec2(sin(time * 2.3 + seat.x * 1.7), cos(time * 1.9 + seat.y * 1.9));
  push += normalize(vec2(-toStorm.y, toStorm.x) + 0.001) * pull * 1.1;`;

function createField({ reach, count, height, geometry: createGeometry, picture, share, paint }, growth, map, uniforms, storm) {
  const geometry = createGeometry();
  const spots = new Float32Array(count * 4); // x, z, angle, size
  for (let i = 0; i < spots.length; i += 4) {
    spots.set([Math.random() * reach * 2, Math.random() * reach * 2, Math.random() * 6.28, 0.65 + Math.random() * 0.5], i);
  }
  geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4));
  geometry.instanceCount = count;
  const middle = { value: new THREE.Vector2() };
  const own = {
    storm, middle, reach: { value: reach }, tall: { value: height }, growthMap: { value: growth },
    blossoms: { value: BLOSSOMS.map((b) => new THREE.Vector3(...b)) },
  };
  const material = createPaint({ side: THREE.DoubleSide, ...(map && { map, alphaTest: 0.4 }) });
  const isBunch = Boolean(geometry.attributes.leaf);
  extend(material, { ...uniforms, ...own }, {
    vertexHead: `
      attribute vec4 spot;
      uniform vec2 middle;
      uniform float reach;
      uniform float tall;
      uniform vec4 storm;
      uniform sampler2D growthMap;
      uniform vec3 blossoms[${BLOSSOMS.length}];
      varying vec4 painted;
      ${isBunch ? 'attribute vec2 leaf;' : ''}`,
    replaceInVertex: {
      beginnormal_vertex: `${STAND}
        vec2 growth = ${growth ? 'texture2D(growthMap, onMap(seat)).rg' : 'vec2(1.0, 0.0)'};`,
      begin_vertex: `${SWAY}
        float size = tall * spot.w * scar.r * smoothstep(1.0, 0.74, away) * ${share};
        vec3 transformed = vec3(seat.x, floorHeight - 0.02, seat.y);
        transformed.xz += turn * position.xz * ${picture ? 'size' : 'min(1.0, size * 4.0)'} + push * bend * size;
        transformed.y += position.y * size * (1.0 - 0.25 * gust * bend);
        if (size < 0.03) transformed = vec3(0.0, -1000.0, 0.0);
        ${paint}
        painted.rgb = mix(BURNT, painted.rgb, scar.g);`,
      ...(isBunch && {
        project_vertex: `
          vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
          mvPosition.xy += leaf * size;
          gl_Position = projectionMatrix * mvPosition;`,
      }),
    },
    fragmentHead: 'varying vec4 painted;',
    replaceInFragment: {
      // painted.a: 0 is one plain colour, 1 the picture's own colours, 2 a grey picture on a colour
      color_fragment: picture === 'leaves' ? 'diffuseColor.rgb = painted.rgb * (0.62 + 1.5 * diffuseColor.r);'
        : 'diffuseColor.rgb = painted.rgb * mix(vec3(1.0), diffuseColor.rgb, painted.a);',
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

// How much of a plant grows at each point, and of which kind. Kinds must not be blended, so no filter.
function createGrowthTexture(shares, kinds) {
  const data = Uint8Array.from({ length: shares.length * 2 }, (_, i) => (i % 2 ? kinds[i >> 1] : shares[i >> 1] * 255));
  const texture = createTexture(data, MAP_SIZE, THREE.RGFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.unpackAlignment = 1;
  return texture;
}

export function createPlants(scene, { heights, colors, grass, flowers, flowerKinds, ferns, bushes }, wind, pictures) {
  const paints = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  const blossomColors = BLOSSOM_COLORS.map((c) => new THREE.Color(c)); // seen from afar
  const color = new THREE.Color();
  for (let n = 0; n < grass.length; n++) {
    color.fromArray(colors, n * 3).lerp(blossomColors[flowerKinds[n]], flowers[n] * 0.13).convertLinearToSRGB();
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

  const plants = { flowers, ferns, bushes };
  const fields = FIELDS.map((look) => {
    const growth = look.plant && createGrowthTexture(plants[look.plant], flowerKinds);
    return createField(look, growth, pictures[look.picture], uniforms, wind.storm);
  });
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
