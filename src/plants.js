// Draws the plants that go along with the player. The graphics chip does the work: every plant
// keeps its place in the world, and one that is left behind stands up again ahead.
import * as THREE from 'three';
import { createTexture, extend } from './ground-shader.js';
import { WET_SHORE } from './waves.js';
import { SOIL } from './fields.js';
import { TRACK } from './paths.js';
import { MAP_SIZE } from './land.js';
import { LAND_CELL, LAND_SIZE } from './ground.js';
import { createMeadow, FLOWER_NAMES, PICTURED, SCAR_SIZE } from './meadow.js';
import {
  bellflowerGeometry, berryBushGeometry, broadBushGeometry, bushGeometry, cloverGeometry, daisyGeometry, earsGeometry, fernGeometry,
  flowerGeometry, lavenderGeometry, lowBushGeometry,
  mushroomGeometry, pebbleGeometry, reedGeometry, tuftGeometry, tulipGeometry,
} from './plant-shapes.js';
import { createPaint, weather } from './paint.js';
import { createPressedGrass, PRESSED_SIZE } from './pressed-grass.js';
import { landHeights } from './surface.js';

const AHEAD = 0.55; // of the reach
const LOOK_AGAIN = 1; // metres
const NO_GRASS = 0.06; // of the grass map: with this little, no blade has any size, see GRASS_SHARE
const FAR_GRASS = { from: 20, to: 40, share: 0.4 }; // metres from the eyes; so many of the far blades are left out

// Where each kind of flower is in its picture: middle and half of its size
const BLOSSOMS = [[0.236, 0.776, 0.235], [0.77, 0.768, 0.225], [0.518, 0.488, 0.19], [0.217, 0.218, 0.22], [0.822, 0.206, 0.21]];
// All flowers, in the order of FLOWER_NAMES
export const BLOSSOM_COLORS = ['#ffd9ae', '#b58ce6', '#f79aa5', '#f0503a', '#ffdf3c', '#ffffff', '#ff6f7d', '#7d8cf0', '#a884e8'];

// reach: metres from the middle of the field to its edge. The middle lies ahead of the player.
// share: how large a plant is here because of the place, from 0 to 1. paint: its colour, painted.a
// is how much of the picture is seen. wide: how wide it is; as large as it is high if not given.
// leafColor: a bush; it shakes and loses leaves when she runs through, and is not pressed down.
// glow: the light that it has at night, as a colour that rests on painted and uv.
// isStiff: does not bend in the wind and has light and dark sides. growth.x is what meadow.js says, luck is another number for every plant.
export const plantGlow = { value: 0 }; // how much of it there is now, from 0 to 1
const LUCKY = 'smoothstep(luck, luck + 0.12, growth.x)';
const BLADES = 'min(1.0, size * 4.0)';
const GRASS_SHARE = `smoothstep(${NO_GRASS}, 0.3, ground.a) * (0.4 + 0.6 * ground.a)`;
const GRASS_PAINT = `
  painted = vec4(ground.rgb * mix(0.84, 1.1, position.y) + vec3(0.05, 0.06, 0.0) * position.y * (0.35 + gust * 1.5), 0.0);
  painted.rgb = mix(painted.rgb, ground.rgb, smoothstep(0.45, 0.95, away)) * (1.0 - 0.22 * down); // pressed blades are darker`;
// A flower that is built from parts: u is 0 on green, 1 on a petal, 2 in the middle.
const ownFlower = (plant, height, geometry, petal, glow) => ({
  reach: 32, count: 2600, height, geometry, plant, glow, share: `${LUCKY} * step(0.6, scar.r)`,
  paint: `
    vec3 petal = ${petal};
    painted = vec4(uv.x < 0.5 ? ground.rgb * vec3(0.4, 0.74, 0.5) * (0.7 + position.y * 0.6) : uv.x > 1.5 ? vec3(1.0, 0.62, 0.06) * (0.85 + 0.3 * uv.y) : petal, 0.0);`,
});
export const FIELDS = [
  { reach: 15, count: 7000, height: 0.42, geometry: () => tuftGeometry({ blades: 5, width: 0.044 }), wide: BLADES, share: GRASS_SHARE, paint: GRASS_PAINT },
  { reach: 46, count: 20000, height: 0.42, geometry: () => tuftGeometry({ blades: 4, width: 0.074 }), wide: BLADES, share: GRASS_SHARE, paint: GRASS_PAINT, thin: FAR_GRASS },
  {
    reach: 42, count: 6200, height: 0.74, geometry: flowerGeometry, picture: 'flowers', plant: 'flowers',
    share: `${LUCKY} * step(0.6, scar.r)`,
    paint: `
      painted = uv.x < -1.5 ? vec4(ground.rgb * vec3(0.38, 0.72, 0.5) * (0.7 + position.y), 0.0) : vec4(vec3(1.25), 1.0);
      vec3 blossom = blossoms[int(growth.y * 255.0 + 0.5)];
      vMapUv = blossom.xy + (uv.x < -1.5 ? vec2(0.0) : uv * blossom.z);`,
  },
  {
    reach: 34, count: 4200, height: 0.98, geometry: earsGeometry, plant: 'ears', wide: BLADES, share: LUCKY,
    paint: 'painted = vec4(uv.x > 0.5 ? mix(vec3(0.5, 0.4, 0.13), vec3(0.8, 0.66, 0.3), uv.y) : mix(ground.rgb * 0.75, vec3(0.5, 0.52, 0.16), position.y * 0.85), 0.0);',
  },
  {
    reach: 22, count: 7000, height: 0.25, geometry: () => tuftGeometry({ blades: 5, width: 0.024 }), plant: 'fine', wide: BLADES, share: LUCKY,
    paint: 'painted = vec4(mix(ground.rgb * mix(0.86, 1.22, position.y), ground.rgb, smoothstep(0.45, 0.95, away)) * (1.0 - 0.22 * down), 0.0);',
  },
  ownFlower('daisies', 0.56, daisyGeometry, 'mix(vec3(0.86, 0.88, 0.95), vec3(1.0), uv.y)'),
  ownFlower('tulips', 0.66, tulipGeometry, `mix(vec3(0.95, 0.62, 0.2), luck < 0.2 ? vec3(0.95, 0.2, 0.18) : luck < 0.45 ? vec3(1.0, 0.42, 0.55) : luck < 0.7 ? vec3(1.0, 0.72, 0.16) : vec3(0.98, 0.9, 0.86), smoothstep(0.0, 0.5, uv.y))`),
  ownFlower('bellflowers', 0.68, bellflowerGeometry, 'mix(vec3(0.2, 0.2, 0.66), vec3(0.48, 0.52, 1.0), uv.y)', 'uv.x < 0.5 ? vec3(0.0) : uv.x > 1.5 ? vec3(0.9, 0.8, 0.4) : vec3(0.16, 0.42, 1.0) * (0.4 + 0.9 * uv.y)'),
  ownFlower('lavender', 0.72, lavenderGeometry, 'mix(vec3(0.26, 0.16, 0.56), vec3(0.66, 0.48, 0.98), uv.y)', 'uv.x < 0.5 ? vec3(0.0) : vec3(0.52, 0.2, 0.95) * (0.25 + 0.75 * uv.y)'),
  {
    reach: 48, count: 5200, height: 0.8, geometry: fernGeometry, picture: 'fern', plant: 'ferns', share: LUCKY,
    paint: 'painted = vec4(mix(vec3(0.5, 0.75, 0.6), vec3(1.15, 1.35, 0.9), position.y * uv.y), 1.0);',
  },
  {
    reach: 85, count: 1900, height: 1.05, geometry: bushGeometry, picture: 'leaves', plant: 'bushes', leafColor: '#4d8f2f', share: LUCKY,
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
    reach: 64, count: 1300, height: 1.2, geometry: berryBushGeometry, picture: 'leaves', plant: 'berries', leafColor: '#3f8f4a', share: LUCKY,
    paint: `
      painted = vec4(mix(vec3(0.02, 0.13, 0.06), vec3(0.06, 0.24, 0.06), luck * 1.5) * (0.85 + uv.y) * (0.55 + position.y), 2.0);
      float blooms = 1.0;
      if (uv.x < -1.5) {
        vec3 berry = fract(luck * 7.3) < 0.6 ? vec3(0.9, 0.05, 0.07) : vec3(0.16, 0.2, 0.75);
        painted = vec4(berry * (1.25 - 0.45 * uv.y) + 0.12 * (1.0 - uv.y), 0.0);
        vMapUv = vec2(0.5);
      }`,
  },
  {
    reach: 56, count: 1000, height: 1.0, geometry: broadBushGeometry, plant: 'broad', leafColor: '#57a53a', share: LUCKY,
    paint: `
      float along = mod(uv.y, 2.0);
      painted = vec4(mix(vec3(0.015, 0.1, 0.03), vec3(0.09, 0.36, 0.04), along * (0.75 + luck * 0.4)) * (uv.y >= 2.0 ? 1.25 : 0.85), 0.0);
      painted.rgb = mix(vec3(0.16, 0.42, 0.06), painted.rgb, smoothstep(0.0, 0.45, abs(uv.x - 0.5)));`,
  },
  {
    reach: 64, count: 1500, height: 0.62, geometry: lowBushGeometry, picture: 'leaves', plant: 'low', leafColor: '#86ab3c', share: LUCKY,
    paint: `
      painted = vec4(mix(vec3(0.08, 0.18, 0.03), vec3(0.2, 0.3, 0.05), luck * 1.5) * (0.8 + uv.y) * (0.6 + position.y * 0.6), 2.0);
      float blooms = 1.0;
      if (uv.x < -1.5) {
        blooms = step(0.35, fract(luck * 7.3));
        painted = vec4(mix(vec3(1.0, 0.75, 0.2), fract(luck * 31.0) < 0.5 ? vec3(1.0, 0.96, 0.9) : vec3(0.98, 0.66, 0.82), uv.y), 0.0);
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
    reach: 32, count: 1000, height: 0.45, geometry: mushroomGeometry, plant: 'mushrooms', isStiff: true, glow: 'uv.x > 0.5 ? mix(vec3(0.1, 0.95, 0.75), vec3(0.65, 0.35, 1.0), step(0.75, fract(luck * 13.0))) * (1.0 - 0.45 * smoothstep(0.35, 0.7, position.y)) : vec3(0.08, 0.4, 0.34)', share: `${LUCKY} * smoothstep(0.03, 0.12, ground.a)`,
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
  float away = length(seat - middle) / reach;`;
export const GROUND_BELOW = `
  vec4 ground = texture2D(colorMap, onMap(seat));
  vec4 scar = texture2D(scarMap, onScars(seat));
  float floorHeight = texture2D(heightMap, onMap(seat)).r;
  vec2 slope = vec2(texture2D(heightMap, onMap(seat - vec2(2.0, 0.0))).r - texture2D(heightMap, onMap(seat + vec2(2.0, 0.0))).r,
    texture2D(heightMap, onMap(seat - vec2(0.0, 2.0))).r - texture2D(heightMap, onMap(seat + vec2(0.0, 2.0))).r);
  vec3 objectNormal = normalize(vec3(slope.x, 4.0, slope.y)); // lit like the ground below, so both look the same
  float gust = gustAt(seat);
  float luck = fract(spot.w * 57.3);
  mat2 turn = mat2(cos(spot.z), sin(spot.z), -sin(spot.z), cos(spot.z));`;

export const SWAY = `
  float bend = position.y * position.y;
  vec2 toStorm = seat - storm.xy;
  float pull = storm.w * exp(-dot(toStorm, toStorm) / 60.0);
  vec2 push = vec2(0.85, 0.5) * (0.1 + gust * 0.42 + storm.z * (0.18 + 0.45 * gust)) + 0.05 * vec2(sin(time * 2.3 + seat.x * 1.7), cos(time * 1.9 + seat.y * 1.9));
  push += normalize(vec2(-toStorm.y, toStorm.x) + 0.001) * pull * 1.1;
  vec2 pushed = push;
  vec4 pressed = texture2D(pressedMap, seat / ${PRESSED_SIZE.toFixed(1)});
  float down = pressed.b * (1.0 - smoothstep(12.0, 15.0, length(seat - cameraPosition.xz)));
  push = push * (1.0 - down) + (pressed.rg * 2.0 - 1.0) * down * 1.3;`;

// Bushes tremble where she has just run past.
const SHAKE = `
  down = 0.0;
  push = pushed + pressed.a * 0.45 * vec2(sin(time * 31.0 + seat.x), cos(time * 27.0 + seat.y));`;

// A plant that stands within some metres of a place, or null. It is where the shader puts it.
// growsAt(x, z) is what the growth map says there.
const wrap = (value, center, reach) => center + ((((value - center + reach) % (2 * reach)) + 2 * reach) % (2 * reach)) - reach;
const luckOf = (size) => (size * 57.3) % 1;
export function findPlant(spots, middle, reach, place, near, growsAt) {
  for (let i = 0; i < spots.length; i += 4) {
    const x = wrap(spots[i], middle.x, reach);
    if (Math.abs(x - place.x) > near) continue;
    const z = wrap(spots[i + 1], middle.y, reach);
    if (Math.hypot(x - place.x, z - place.z) > near) continue;
    if (growsAt(x, z) > luckOf(spots[i + 3]) + 0.06) return { x, z, size: spots[i + 3] };
  }
  return null;
}

// The field is round and the corners of its square have no size, so they need not be drawn at all.
// With thin, plants far from the eyes are left out too, more of them the further they are.
export function isLeftOut(x, z, size, middle, reach, eyes, thin) {
  if (Math.hypot(x - middle.x, z - middle.y) > reach + LOOK_AGAIN) return true;
  if (!thin) return false;
  return (size * 91.7) % 1 < thin.share * THREE.MathUtils.smoothstep(Math.hypot(x - eyes.x, z - eyes.z), thin.from, thin.to);
}

// Is there any grass on the points of the map around a place? The shader blends between them.
export function hasGrass(grass, x, z) {
  const i = Math.floor((x + LAND_SIZE / 2) / LAND_CELL);
  const n = Math.floor((z + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + i;
  return grass[n] > NO_GRASS || grass[n + 1] > NO_GRASS || grass[n + MAP_SIZE] > NO_GRASS || grass[n + MAP_SIZE + 1] > NO_GRASS;
}

// Copies the plants that are to be seen where they stand now into kept, and says how many they are.
// The graphics chip gets only these; most places have none of a kind.
export function keepGrowing(spots, kept, middle, reach, growsAt, leftOut = () => false) {
  let count = 0;
  for (let i = 0; i < spots.length; i += 4) {
    const x = wrap(spots[i], middle.x, reach);
    const z = wrap(spots[i + 1], middle.y, reach);
    if (leftOut(x, z, spots[i + 3]) || growsAt(x, z) < luckOf(spots[i + 3]) - 0.01) continue;
    for (let n = 0; n < 4; n++) kept[count * 4 + n] = spots[i + n];
    count++;
  }
  return count;
}

function createField({ reach, count, height, geometry: createGeometry, picture, share, paint, wide = 'size', isStiff, leafColor, glow, thin }, growth, growsAt, isNear, map, uniforms, storm) {
  const geometry = createGeometry();
  const spots = new Float32Array(count * 4); // x, z, angle, size
  for (let i = 0; i < spots.length; i += 4) {
    spots.set([Math.random() * reach * 2, Math.random() * reach * 2, Math.random() * 6.28, 0.65 + Math.random() * 0.5], i);
  }
  const kept = new THREE.InstancedBufferAttribute(spots.slice(), 4);
  geometry.setAttribute('spot', kept);
  geometry.instanceCount = count;
  const middle = { value: new THREE.Vector2() };
  const own = {
    plantGlow, storm, middle, reach: { value: reach }, tall: { value: height }, growthMap: { value: growth },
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
      uniform sampler2D pressedMap;
      uniform vec3 blossoms[${BLOSSOMS.length}];
      varying vec4 painted;
      ${glow ? 'uniform float plantGlow; varying vec3 glows;' : ''}
      ${isBunch ? 'attribute vec2 leaf;' : ''}`,
    replaceInVertex: {
      beginnormal_vertex: `${STAND}
        ${GROUND_BELOW}
        vec2 growth = ${growth ? 'texture2D(growthMap, onMap(seat)).rg' : 'vec2(1.0, 0.0)'};
        ${isStiff ? 'objectNormal = vec3(normal.x, normal.y, normal.z); objectNormal.xz = turn * objectNormal.xz;' : ''}`,
      begin_vertex: `${SWAY}${leafColor ? SHAKE : ''}
        float size = tall * spot.w * scar.r * smoothstep(1.0, 0.74, away) * ${share};
        vec3 transformed = vec3(seat.x, floorHeight - 0.02, seat.y);
        transformed.xz += turn * position.xz * ${wide}${isStiff ? '' : ' + push * bend * size'};
        transformed.y += position.y * size * (1.0 - 0.25 * gust * bend)${isStiff ? '' : ' * (1.0 - 0.72 * down)'};
        if (size < 0.03) transformed = vec3(0.0, -1000.0, 0.0);
        ${paint}
        painted.rgb = mix(BURNT, painted.rgb, scar.g);
        ${glow ? `glows = (${glow}) * plantGlow * scar.g * (0.4 + 0.12 * sin(time * 0.8 + luck * 40.0) + 1.1 * smoothstep(9.0, 2.0, length(seat - cameraPosition.xz)));` : '' /* brighter near her */}`,
      ...(isBunch && {
        project_vertex: `
          vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
          mvPosition.xy += leaf * size * blooms;
          gl_Position = projectionMatrix * mvPosition;`,
      }),
    },
    fragmentHead: `varying vec4 painted;${glow ? ' varying vec3 glows;' : ''}`,
    weather: 'grass',
    replaceInFragment: {
      // painted.a: 0 is one plain colour, 1 the picture's own colours, 2 a grey picture on a colour
      color_fragment: picture === 'leaves' ? 'diffuseColor.rgb = painted.rgb * (painted.a > 1.0 ? 0.62 + 1.5 * diffuseColor.r : 1.0);'
        : 'diffuseColor.rgb = painted.rgb * mix(vec3(1.0), diffuseColor.rgb, painted.a);',
      normal_fragment_begin: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', // both sides are lit alike
      ...(glow && { emissivemap_fragment: 'totalEmissiveRadiance += glows;' }),
    },
  });
  const field = new THREE.Mesh(geometry, material);
  field.frustumCulled = false;
  field.receiveShadow = true;
  field.find = (place, near, growsAt) => findPlant(spots, middle.value, reach, place, near, growsAt);
  // A plant changes its place only at the edge of the field, where it is too small to see. So it is enough
  // to look again when the field has moved a little.
  const lookedAt = new THREE.Vector2(Infinity, Infinity);
  function keepOnlyGrowing(eyes) {
    if (lookedAt.distanceTo(middle.value) < LOOK_AGAIN) return;
    lookedAt.copy(middle.value);
    geometry.instanceCount = keepGrowing(spots, kept.array, middle.value, reach, growsAt, (x, z, size) => isLeftOut(x, z, size, middle.value, reach, eyes, thin));
    kept.clearUpdateRanges();
    kept.addUpdateRange(0, geometry.instanceCount * 4);
    kept.needsUpdate = geometry.instanceCount > 0;
  }

  // Moves with the player. isAll: also draw it where none of its plants are.
  field.follow = (eyes, ahead, isAll) => {
    const { x, z } = eyes;
    middle.value.set(x + ahead.x * reach * AHEAD, z + ahead.z * reach * AHEAD);
    field.visible = isAll || isNear(middle.value.x, middle.value.y, reach);
    if (field.visible && !isAll) keepOnlyGrowing(eyes);
  };
  return field;
}

const mapIndex = (x, z) => Math.round((z + LAND_SIZE / 2) / LAND_CELL) * MAP_SIZE + Math.round((x + LAND_SIZE / 2) / LAND_CELL);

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
export function createGrowthTexture(shares, kinds) {
  const data = new Uint8Array(shares.length * 2);
  for (let n = 0; n < shares.length; n++) {
    data[n * 2] = shares[n] * 255;
    data[n * 2 + 1] = kinds[n];
  }
  const texture = createTexture(data, MAP_SIZE, THREE.RGFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.unpackAlignment = 1;
  return texture;
}
// The share at a place, from 0 to 1, as the graphics chip reads it
export const shareAt = ({ image: { data } }, x, z) => (data[mapIndex(x, z) * 2] ?? 0) / 255;

// Makes of the maps of the land what is kept of them. It stands alone so that nothing below holds on to the maps
// themselves: all of them are 40 MB.
function readMaps({ heights, colors, grass, flowers, flowerKinds, crowns, ...others }) {
  const plants = { flowers, ...others };
  const paints = new Uint8Array(grass.length * 4);
  const ups = new Uint16Array(grass.length * 2); // heights and crowns
  const blossomColors = BLOSSOM_COLORS.map((c) => new THREE.Color(c)); // seen from afar
  const color = new THREE.Color();
  for (let n = 0; n < grass.length; n++) {
    const kind = flowerKinds[n];
    color.fromArray(colors, n * 3).lerp(blossomColors[kind], (kind < PICTURED ? flowers : others[FLOWER_NAMES[kind]])[n] * 0.13).convertLinearToSRGB();
    paints[n * 4] = color.r * 255;
    paints[n * 4 + 1] = color.g * 255;
    paints[n * 4 + 2] = color.b * 255;
    paints[n * 4 + 3] = grass[n] * 255;
    ups[n * 2] = THREE.DataUtils.toHalfFloat(heights[n]);
    ups[n * 2 + 1] = THREE.DataUtils.toHalfFloat(crowns[n]);
  }
  const grassy = Uint8Array.from(grass, (share) => (share > NO_GRASS ? 1 : 0));
  return {
    paints, ups, grassy,
    grownWith: ({ plant }) => plant && createGrowthTexture(plants[plant], flowerKinds),
    presenceOf: ({ plant }) => createPresence(plant ? plants[plant] : grassy),
  };
}

// landMap: see createLandMap in land.js
export function createPlants(scene, landMap, wind, pictures) {
  const { paints, ups, grassy, grownWith, presenceOf } = readMaps(landMap);
  const scarMap = { value: null };
  const meadow = createMeadow((start, count) => {
    scarMap.value.addUpdateRange(start, count);
    scarMap.value.needsUpdate = true;
  });
  scarMap.value = createTexture(meadow.scars, SCAR_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  weather.snowMap.value = scarMap.value;
  const uniforms = {
    heightMap: { value: createTexture(ups, MAP_SIZE, THREE.RGFormat, THREE.HalfFloatType) },
    colorMap: { value: createTexture(paints, MAP_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.SRGBColorSpace) },
    scarMap,
    time: wind.time,
  };
  const pressed = createPressedGrass();
  const plantUniforms = { ...uniforms, pressedMap: { value: pressed.texture } };
  landHeights.value = uniforms.heightMap.value;

  const growths = FIELDS.map(grownWith);
  const presences = FIELDS.map(presenceOf);
  const fields = FIELDS.map((look, i) => {
    const growth = growths[i];
    const growsAt = growth ? (x, z) => shareAt(growth, x, z) : (x, z) => (hasGrass(grassy, x, z) ? 1 : -1);
    return createField(look, growth, growsAt, presences[i], pictures[look.picture], plantUniforms, wind.storm);
  });
  const bushes = FIELDS.flatMap(({ leafColor, height }, i) => (leafColor ? [{ field: fields[i], growth: growths[i], color: new THREE.Color(leafColor), height }] : []));
  scene.add(...fields);
  const ahead = new THREE.Vector3();
  let drawn = 0;

  return {
    meadow,
    pressed,

    // The bush she touches: { x, z, size, color, height }, or null. Cut and burnt ones do not count.
    bushAt(place, near) {
      for (const { field, growth, color, height } of bushes) {
        const growsAt = (x, z) => (meadow.heightAt(x, z) < 0.6 ? 0 : shareAt(growth, x, z));
        const bush = field.visible && field.find(place, near, growsAt);
        if (bush) return { ...bush, color, height: height * bush.size };
      }
      return null;
    },
    groundUniforms: uniforms,
    plantUniforms, // and what presses them down

    // The ground between the plants: the same colour, the same wind, the same scars
    landMaterial: extend(createPaint({}), uniforms, {
      vertexHead: 'varying vec2 place; varying float up;',
      replaceInVertex: { begin_vertex: 'vec3 transformed = position; place = position.xz; up = position.y;' },
      fragmentHead: `varying vec2 place; varying float up; ${WET_SHORE} ${SOIL} ${TRACK}`,
      weather: 'puddles',
      replaceInFragment: {
        color_fragment: `
          vec4 ground = texture2D(colorMap, onMap(place));
          diffuseColor.rgb = ground.rgb * (1.0 + gustAt(place) * ground.a * 0.16);
          diffuseColor.rgb *= 1.0 - 0.3 * wetShoreAt(place, up);
          float track = trackAt(place);
          float trodden = 0.92 + 0.12 * sin(place.x * 6.0 + sin(place.y * 5.0) * 2.0) * sin(place.y * 5.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.25, 0.12) * trodden, track * 0.85);
          vec3 soil = soilAt(place);
          if (soil.x > 0.0) {
            float crumbs = sin(place.x * 9.0 + sin(place.y * 7.0) * 1.7) * sin(place.y * 8.0 + sin(place.x * 5.0));
            float away = length(cameraPosition.xz - place);
            float row = mix(smoothstep(0.35, 0.6, soil.y + 0.1 * crumbs), 0.5, smoothstep(25.0, 70.0, away)); // no flicker far away
            vec3 earth = mix(vec3(0.085, 0.04, 0.02), vec3(0.19, 0.095, 0.045), row) * (0.94 + 0.1 * crumbs);
            diffuseColor.rgb = mix(diffuseColor.rgb, earth, soil.x);
          }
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
