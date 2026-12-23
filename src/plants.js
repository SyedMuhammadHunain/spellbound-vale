// Draws the plants that go along with the player. The graphics chip does the work: every plant
// keeps its place in the world, and one that is left behind stands up again ahead.
import * as THREE from 'three';
import { createTexture, extend } from './ground-shader.js';
import { MAP_SIZE } from './land.js';
import { LAND_CELL, LAND_SIZE } from './ground.js';
import { createMeadow, SCAR_SIZE } from './meadow.js';
import { createPaint, weather } from './paint.js';
import { landHeights } from './surface.js';

const AHEAD = 0.55; // of the reach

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

// Three stems with a blossom each, and pointed leaves near the ground.
// u is -2 on a stem and -3 on a leaf; the blossoms have their place in the picture.
function flowerGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  const petals = 7;
  for (const [angle, out, high, size] of [[0.4, 0.12, 0.98, 0.2], [2.6, 0.26, 0.8, 0.17], [4.5, 0.3, 0.88, 0.16]]) {
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const first = points.length / 3;
    points.push(-0.012, 0, 0, 0.012, 0, 0, x, high, z, x, high - 0.03, z);
    uvs.push(-2, 0, -2, 0, -2, 0, 0, 0);
    index.push(first, first + 1, first + 2);
    for (let i = 0; i < petals; i++) {
      const turn = (i / petals) * Math.PI * 2;
      const [u, v] = [Math.cos(turn), Math.sin(turn)];
      points.push(x + u * size, high + 0.04 + v * size * 0.55, z + 0.06 - v * size * 0.83);
      uvs.push(u, v);
      index.push(first + 3, first + 4 + i, first + 4 + ((i + 1) % petals));
    }
  }
  for (let i = 0; i < 4; i++) {
    const [dx, dz] = [Math.cos(i * 1.7), Math.sin(i * 1.7)];
    const first = points.length / 3;
    for (const [out, up, side] of [[0, 0, 0], [0.2, 0.34, -0.065], [0.2, 0.34, 0.065], [0.42, 0.42 + i * 0.05, 0]]) {
      points.push(dx * out - dz * side, up, dz * out + dx * side);
      uvs.push(-3, 0);
    }
    index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  return toGeometry(points, uvs, index);
}

// Stems with three round leaves each. v is 0 in the middle of the leaves and 1 at their edge.
function cloverGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i < 4; i++) {
    const [x, z, high] = [Math.cos(i * 1.9) * 0.45, Math.sin(i * 1.9) * 0.45, 0.7 + 0.1 * i];
    const stem = points.length / 3;
    points.push(x * 0.4 - 0.03, 0, z * 0.4, x * 0.4 + 0.03, 0, z * 0.4, x, high, z);
    uvs.push(0, 0, 0, 0, 0, 0);
    index.push(stem, stem + 1, stem + 2);
    for (let n = 0; n < 3; n++) {
      const first = points.length / 3;
      for (const [turn, out] of [[0, 0], [-0.75, 0.3], [-0.35, 0.46], [0.35, 0.46], [0.75, 0.3]]) {
        const angle = i + n * 2.09 + turn;
        points.push(x + Math.cos(angle) * out, high + out * 0.25, z + Math.sin(angle) * out);
        uvs.push(0, out / 0.46);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3, first, first + 3, first + 4);
    }
  }
  return toGeometry(points, uvs, index);
}

// Puts simple bodies together: [geometry, u] pairs. u tells the paint which part it is.
function joinBodies(bodies) {
  const [points, normals, uvs, index] = [[], [], [], []];
  for (const [body, u] of bodies) {
    const { position, normal } = body.attributes;
    const first = points.length / 3;
    for (const n of body.index?.array ?? position.array.keys().take(position.count)) index.push(first + n);
    points.push(...position.array);
    normals.push(...normal.array);
    for (let i = 0; i < position.count; i++) uvs.push(u, 0);
  }
  const geometry = toGeometry(points, uvs, index);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

// Three mushrooms: u is 0 on a stem and 1 on a cap
function mushroomGeometry() {
  const profile = [[0.4, 0.62], [0.28, 0.88], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  return joinBodies([[0, 0, 1], [0.5, 0.2, 0.62], [-0.2, 0.46, 0.5]].flatMap(([x, z, size]) => [
    [new THREE.CylinderGeometry(0.09, 0.13, 0.7, 4, 1, true).translate(0, 0.35, 0), 0],
    [new THREE.LatheGeometry(profile, 6), 1],
    [new THREE.CircleGeometry(0.4, 6).rotateX(Math.PI / 2).translate(0, 0.62, 0), 0],
  ].map(([body, u]) => [body.scale(size, size, size).translate(x, 0, z), u])));
}

// Two flat stones with hard edges
function pebbleGeometry() {
  return joinBodies([[0, 0, 1, 0.4], [1.5, 0.7, 0.6, 1.9]].map(([x, z, size, turn]) => [
    new THREE.IcosahedronGeometry(1, 0).rotateY(turn).rotateZ(0.3).scale(size * 1.1, size * 0.65, size * 0.85).translate(x, size * 0.25, z), 0,
  ]));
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

// A round heap of bunches of leaves that turn towards the viewer, with small blossoms on it (u = -2)
function bushGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  const leaf = [];
  const rings = [[5, 0.52, 0.24, 0.46], [5, 0.4, 0.56, 0.44], [3, 0.16, 0.82, 0.4]]; // bunches, distance, height, size
  rings.forEach(([count, out, y, size], ring) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + ring * 0.6;
      const first = points.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        points.push(Math.cos(angle) * out, y, Math.sin(angle) * out);
        uvs.push((u + 1) / 2, (v + 1) / 2);
        leaf.push(u * size, v * size);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  });
  for (let i = 0; i < 9; i++) {
    const y = 0.3 + 0.08 * i;
    const out = 0.95 * Math.sqrt(1 - y * y * 0.7);
    for (let petal = 0; petal < 5; petal++) {
      const first = points.length / 3;
      for (const [turn, size] of [[0, 0], [-0.5, 0.085], [0.5, 0.085]]) {
        points.push(Math.cos(i * 2.4) * out, y, Math.sin(i * 2.4) * out);
        uvs.push(-2, size && 1);
        leaf.push(Math.cos(petal * 1.257 + turn) * size, Math.sin(petal * 1.257 + turn) * size);
      }
      index.push(first, first + 1, first + 2);
    }
  }
  return toGeometry(points, uvs, index, leaf);
}

// Tall blades, and between them three stems with brown heads (these have u = 1)
function reedGeometry() {
  const blades = tuftGeometry({ blades: 6, width: 0.035 });
  const points = [...blades.attributes.position.array].map((v, i) => (i % 3 === 1 ? v : v * 1.3));
  const uvs = [...blades.attributes.uv.array];
  const index = [...blades.index.array];
  for (const [x, z, high] of [[0.1, 0.05, 1.05], [-0.18, 0.12, 0.95], [0.05, -0.2, 0.88]]) {
    for (const [from, to, wide, u] of [[0, high, 0.01, 0], [high - 0.2, high - 0.04, 0.035, 1]]) {
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const first = points.length / 3;
        for (const [side, y] of [[-1, from], [1, from], [-1, to], [1, to]]) {
          points.push(x + dx * side * wide, y, z + dz * side * wide);
          uvs.push(u, 0);
        }
        index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }
  }
  return toGeometry(points, uvs, index);
}

// Where each kind of flower is in its picture: middle and half of its size
const BLOSSOMS = [[0.236, 0.776, 0.235], [0.77, 0.768, 0.225], [0.518, 0.488, 0.19], [0.217, 0.218, 0.22], [0.822, 0.206, 0.21]];
const BLOSSOM_COLORS = ['#ffd9ae', '#b58ce6', '#f79aa5', '#f0503a', '#ffdf3c'];

// reach: metres from the middle of the field to its edge. The middle lies ahead of the player.
// share: how large a plant is here because of the place, from 0 to 1. paint: its colour, painted.a
// is how much of the picture is seen. wide: how wide it is; as large as it is high if not given.
// isStiff: does not bend in the wind and has light and dark sides. growth.x is what meadow.js says, luck is another number for every plant.
const LUCKY = 'smoothstep(luck, luck + 0.12, growth.x)';
const BLADES = 'min(1.0, size * 4.0)';
const GRASS_SHARE = 'smoothstep(0.06, 0.3, ground.a) * (0.4 + 0.6 * ground.a)';
const GRASS_PAINT = `
  painted = vec4(ground.rgb * mix(0.84, 1.1, position.y) + vec3(0.05, 0.06, 0.0) * position.y * (0.35 + gust * 1.5), 0.0);
  painted.rgb = mix(painted.rgb, ground.rgb, smoothstep(0.45, 0.95, away));`;
export const FIELDS = [
  { reach: 15, count: 7000, height: 0.42, geometry: () => tuftGeometry({ blades: 5, width: 0.044 }), wide: BLADES, share: GRASS_SHARE, paint: GRASS_PAINT },
  { reach: 46, count: 20000, height: 0.42, geometry: () => tuftGeometry({ blades: 4, width: 0.074 }), wide: BLADES, share: GRASS_SHARE, paint: GRASS_PAINT },
  {
    reach: 42, count: 6200, height: 0.74, geometry: flowerGeometry, picture: 'flowers', plant: 'flowers',
    share: `${LUCKY} * step(0.6, scar.r)`,
    paint: `
      painted = uv.x < -1.5 ? vec4(ground.rgb * vec3(0.38, 0.72, 0.5) * (0.7 + position.y), 0.0) : vec4(vec3(1.25), 1.0);
      vec3 blossom = blossoms[int(growth.y * 255.0 + 0.5)];
      vMapUv = blossom.xy + (uv.x < -1.5 ? vec2(0.0) : uv * blossom.z);`,
  },
  {
    reach: 48, count: 5200, height: 0.8, geometry: fernGeometry, picture: 'fern', plant: 'ferns', share: LUCKY,
    paint: 'painted = vec4(mix(vec3(0.5, 0.75, 0.6), vec3(1.15, 1.35, 0.9), position.y * uv.y), 1.0);',
  },
  {
    reach: 85, count: 2600, height: 1.05, geometry: bushGeometry, picture: 'leaves', plant: 'bushes', share: LUCKY,
    paint: `
      painted = vec4(mix(vec3(0.025, 0.12, 0.04), vec3(0.11, 0.27, 0.035), luck * 1.5) * (0.85 + uv.y) * (0.55 + position.y), 2.0);
      float blooms = 1.0;
      if (uv.x < -1.5) {
        blooms = step(0.55, fract(luck * 7.3));
        painted = vec4(mix(vec3(0.95, 0.72, 0.3), mix(vec3(0.85, 0.25, 0.38), vec3(0.95, 0.85, 0.75), step(0.5, fract(luck * 31.0))), uv.y), 0.0);
        vMapUv = vec2(0.5);
      }`,
  },
  {
    reach: 46, count: 7000, height: 1.75, geometry: reedGeometry, plant: 'reeds', wide: BLADES, share: LUCKY,
    paint: 'painted = vec4(uv.x > 0.5 ? vec3(0.2, 0.09, 0.03) : mix(vec3(0.06, 0.2, 0.05), vec3(0.36, 0.5, 0.12), position.y), 0.0);',
  },
  {
    reach: 23, count: 2500, height: 0.36, geometry: cloverGeometry, plant: 'clover', share: `${LUCKY} * smoothstep(0.1, 0.3, ground.a)`,
    paint: 'painted = vec4(mix(vec3(0.3, 0.6, 0.2), vec3(0.04, 0.27, 0.07), smoothstep(0.1, 0.75, uv.y)) * (0.85 + luck * 0.4), 0.0);',
  },
  {
    reach: 32, count: 1000, height: 0.45, geometry: mushroomGeometry, plant: 'mushrooms', isStiff: true, share: `${LUCKY} * smoothstep(0.03, 0.12, ground.a)`,
    paint: `
      vec3 cap = mix(vec3(0.85, 0.24, 0.04), vec3(0.42, 0.2, 0.5), step(0.75, fract(luck * 13.0)));
      painted = vec4(uv.x > 0.5 ? mix(cap * 1.25, cap, smoothstep(0.35, 0.65, position.y)) : vec3(0.75, 0.62, 0.42), 0.0);`,
  },
  {
    reach: 30, count: 2000, height: 0.16, geometry: pebbleGeometry, plant: 'pebbles', isStiff: true, share: LUCKY,
    paint: 'painted = vec4(mix(vec3(0.42, 0.45, 0.5), vec3(0.68, 0.65, 0.6), fract(luck * 17.0)), 0.0);',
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

function createField({ reach, count, height, geometry: createGeometry, picture, share, paint, wide = 'size', isStiff }, growth, isNear, map, uniforms, storm) {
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
        vec2 growth = ${growth ? 'texture2D(growthMap, onMap(seat)).rg' : 'vec2(1.0, 0.0)'};
        ${isStiff ? 'objectNormal = vec3(normal.x, normal.y, normal.z); objectNormal.xz = turn * objectNormal.xz;' : ''}`,
      begin_vertex: `${SWAY}
        float size = tall * spot.w * scar.r * smoothstep(1.0, 0.74, away) * ${share};
        vec3 transformed = vec3(seat.x, floorHeight - 0.02, seat.y);
        transformed.xz += turn * position.xz * ${wide}${isStiff ? '' : ' + push * bend * size'};
        transformed.y += position.y * size * (1.0 - 0.25 * gust * bend);
        if (size < 0.03) transformed = vec3(0.0, -1000.0, 0.0);
        ${paint}
        painted.rgb = mix(BURNT, painted.rgb, scar.g);`,
      ...(isBunch && {
        project_vertex: `
          vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
          mvPosition.xy += leaf * size * blooms;
          gl_Position = projectionMatrix * mvPosition;`,
      }),
    },
    fragmentHead: 'varying vec4 painted;',
    weather: 'grass',
    replaceInFragment: {
      // painted.a: 0 is one plain colour, 1 the picture's own colours, 2 a grey picture on a colour
      color_fragment: picture === 'leaves' ? 'diffuseColor.rgb = painted.rgb * (painted.a > 1.0 ? 0.62 + 1.5 * diffuseColor.r : 1.0);'
        : 'diffuseColor.rgb = painted.rgb * mix(vec3(1.0), diffuseColor.rgb, painted.a);',
      normal_fragment_begin: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', // both sides are lit alike
    },
  });
  const field = new THREE.Mesh(geometry, material);
  field.frustumCulled = false;
  field.receiveShadow = true;
  // Moves with the player. isAll: also draw it where none of its plants are.
  field.follow = ({ x, z }, ahead, isAll) => {
    middle.value.set(x + ahead.x * reach * AHEAD, z + ahead.z * reach * AHEAD);
    field.visible = isAll || isNear(middle.value.x, middle.value.y, reach);
  };
  return field;
}

// Tells whether a plant grows anywhere in a square around a place. Looks at large cells, so it is quick.
export function createPresence(shares) {
  const CELL = 16; // points of the map
  const row = Math.ceil(MAP_SIZE / CELL);
  const has = new Uint8Array(row * row);
  shares.forEach((share, n) => {
    if (share > 0) has[Math.floor(Math.floor(n / MAP_SIZE) / CELL) * row + Math.floor((n % MAP_SIZE) / CELL)] = 1;
  });
  const toCell = (metres) => Math.min(row - 1, Math.max(0, Math.floor((metres + LAND_SIZE / 2) / LAND_CELL / CELL)));
  return (x, z, reach) => {
    for (let j = toCell(z - reach); j <= toCell(z + reach); j++) {
      for (let i = toCell(x - reach); i <= toCell(x + reach); i++) if (has[j * row + i]) return true;
    }
    return false;
  };
}

// How much of a plant grows at each point, and of which kind. Kinds must not be blended, so no filter.
function createGrowthTexture(shares, kinds) {
  const data = Uint8Array.from({ length: shares.length * 2 }, (_, i) => (i % 2 ? kinds[i >> 1] : shares[i >> 1] * 255));
  const texture = createTexture(data, MAP_SIZE, THREE.RGFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.unpackAlignment = 1;
  return texture;
}

export function createPlants(scene, { heights, colors, grass, flowers, flowerKinds, crowns, ...others }, wind, pictures) {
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
  weather.snowMap.value = scarMap.value;
  const uniforms = {
    heightMap: { value: createTexture(Uint16Array.from({ length: heights.length * 2 }, (_, i) => THREE.DataUtils.toHalfFloat((i % 2 ? crowns : heights)[i >> 1])), MAP_SIZE, THREE.RGFormat, THREE.HalfFloatType) },
    colorMap: { value: createTexture(paints, MAP_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.SRGBColorSpace) },
    scarMap,
    time: wind.time,
  };
  landHeights.value = uniforms.heightMap.value;

  const plants = { flowers, ...others };
  const fields = FIELDS.map((look) => {
    const growth = look.plant && createGrowthTexture(plants[look.plant], flowerKinds);
    const isNear = look.plant ? createPresence(plants[look.plant]) : () => true;
    return createField(look, growth, isNear, pictures[look.picture], uniforms, wind.storm);
  });
  scene.add(...fields);
  const ahead = new THREE.Vector3();
  let drawn = 0;

  return {
    meadow,
    groundUniforms: uniforms,

    // The ground between the plants: the same colour, the same wind, the same scars
    landMaterial: extend(createPaint({}), uniforms, {
      vertexHead: 'varying vec2 place;',
      replaceInVertex: { begin_vertex: 'vec3 transformed = position; place = position.xz;' },
      fragmentHead: 'varying vec2 place;',
      weather: 'puddles',
      replaceInFragment: {
        color_fragment: `
          vec4 ground = texture2D(colorMap, onMap(place));
          diffuseColor.rgb = ground.rgb * (1.0 + gustAt(place) * ground.a * 0.16);
          diffuseColor.rgb = mix(BURNT, diffuseColor.rgb, 0.15 + 0.85 * texture2D(scarMap, onScars(place)).g);`,
      },
    }),

    draw(camera) {
      camera.getWorldDirection(ahead).setY(0).normalize();
      drawn++;
      for (const field of fields) field.follow(camera.position, ahead, drawn < 4); // all once, behind the menu
      // The first change of a part of this picture makes the graphics card wait.
      // Done once behind the menu, it does not stop the game at the first burnt grass.
      if (drawn !== 2) return;
      scarMap.value.addUpdateRange(0, 4);
      scarMap.value.needsUpdate = true;
    },
  };
}
