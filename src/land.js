// Draws the land: 100 big tiles, coarser the further away they are.
import * as THREE from 'three';
import { BUSH_NAMES, bushesAt, bushKindAt, cloverAt, earsAt, fernsAt, fineAt, FLOWER_NAMES, flowersAt, grassAt, mushroomsAt, pebblesAt, PICTURED, reedsAt } from './meadow.js';
import { pathAt } from './paths.js';
import { ringAt } from './ring-place.js';
import { bigAt, edgeAt } from './mountains.js';
import { REGIONS as LANDS } from './region-list.js';
import { castleAt, chance, ditchAt, duneShade, groundHeight, isNearPond, LAND_CELL, LAND_SIZE, noise, pondAt, PONDS, regionAt, riverAt, shoreDistance, smooth, waterHeight, growAt } from './ground.js';

const CELLS = LAND_SIZE / LAND_CELL;
export const TILE = 64; // cells
const SKIRT = 4; // metres; hides the gaps between fine and coarse tiles
const LEVELS = [{ step: 1, until: 150 }, { step: 2, until: 280 }, { step: 4, until: 480 }, { step: 8, until: Infinity }];
export const MAP_SIZE = CELLS + 1; // points along each side of the maps

const COLORS = Object.fromEntries(Object.entries({
  meadow: '#7cc243', dry: '#a8cc4a', forest: '#4c8f36', wood: '#69b040', hills: '#8cc850', stones: '#a5a47c',
  deep: '#5cab3c', sand: '#e2cf95', mud: '#6b8f7c', path: '#cba873', moss: '#6d9a62', gravel: '#c3bda6', high: '#5f9a4c', woods: '#3f7f4a', rock: '#8597b4', slate: '#565c78', pit: '#2c2b44', shade: '#566c95', top: '#eef3fa',
}).map(([name, hex]) => [name, new THREE.Color(hex)]));

// The colours the regions give their land, see ground in region-list.js
const PAINT = LANDS.flatMap((region) => (region.ground ?? []).map((disc) => ({ x: region.x, z: region.z, soft: 20, ...disc, color: new THREE.Color(disc.color) })));

const DUNE_LIGHT = 0.045; // so much lighter is a crest of sand, and darker a hollow

function paintRegions(x, z, color) {
  for (const { x: cx, z: cz, r, soft, color: own } of PAINT) {
    const far = Math.hypot(x - cx, z - cz);
    if (far < r + soft * 1.5) color.lerp(own, smooth((r + soft - far + noise(x / 14, z / 14, 88) * soft * 0.4) / soft)); // an uneven rim
  }
}

// Green feet, bluish rock with darker folds, snow on the highest tops
function paintMountain(x, z, height, fold, snow, color) {
  const rough = noise(x / 20, z / 20, 8) * 9 + noise(x / 7, z / 7, 9) * 5;
  color.lerp(COLORS.high, smooth(height / 25)).lerp(COLORS.woods, smooth((height - 20 + rough) / 14) * 0.8);
  color.lerp(COLORS.rock, smooth((height - 54 + rough + fold * 14) / 5));
  color.lerp(COLORS.shade, smooth((height - 52 + rough) / 6) * smooth((fold - 0.42) * 6 + rough * 0.06) * 0.8);
  color.lerp(COLORS.top, smooth((height - snow + rough - fold * 34) / 4));
}

// The colour of the ground. Grass takes it too, so nobody sees where the grass ends.
export function groundColor(x, z, height, color = new THREE.Color(), region = regionAt(x, z)) {
  color.copy(COLORS.meadow).lerp(COLORS.dry, smooth(noise(x / 38, z / 38, 7) * 0.7 + 0.2) * 0.7);
  color.lerp(COLORS.deep, smooth(noise(x / 19, z / 19, 70) * 2.6 - 0.9) * 0.75); // wide, soft patches
  for (const name of ['hills', 'wood', 'forest', 'stones']) color.lerp(COLORS[name], region[name] * 0.85);
  if (Math.hypot(x, z) > 510) paintMountain(x, z, height, edgeAt(x, z).fold, 112, color);
  const big = bigAt(x, z);
  if (big.height > 0) {
    paintMountain(x, z, big.height, big.fold, 104, color);
    const steep = Math.hypot(groundHeight(x + 1, z) - height, groundHeight(x, z + 1) - height);
    color.lerp(noise(x / 5, z / 5, 72) > 0.1 ? COLORS.rock : COLORS.shade, smooth((steep - 1.15) / 0.5)); // cliffs
  }
  color.lerp(COLORS.slate, castleAt(x, z) * (0.85 + 0.15 * noise(x / 6, z / 6, 87)));
  color.lerp(COLORS.pit, ditchAt(x, z));
  color.lerp(COLORS.moss, ringAt(x, z) * (0.55 + 0.4 * noise(x / 5, z / 5, 86)));
  paintRegions(x, z, color);
  color.offsetHSL(0, 0, DUNE_LIGHT * duneShade(x, z));
  color.lerp(COLORS.path, pathAt(x, z) * 0.9);
  const river = riverAt(x, z);
  if (river) {
    const shore = river.isBuilt ? 0.8 : 1.9 + noise(x / 5, z / 5, 73) * 1.2;
    color.lerp(COLORS.gravel, smooth((river.half + shore - river.off) / 1.2));
    if (river.off < river.half) color.lerp(COLORS.mud, 0.75);
  }
  for (const pond of PONDS) {
    const beach = pond.beach ?? (pond.wobble ? 5 : 1.2);
    if (!isNearPond(pond, x, z, beach * 2)) continue;
    const shore = shoreDistance(pond, x, z);
    if (shore < -beach * 2) continue;
    const isWet = height < waterHeight(pond) - 0.1;
    color.lerp(pond.beach ? COLORS.gravel : COLORS.sand, smooth(1 + (shore + noise(x / 9, z / 9, 9) * beach * 0.6) / beach));
    if (isWet) color.lerp(COLORS.mud, smooth((waterHeight(pond) - height) / 1.3));
    break;
  }
  return color.offsetHSL(0, 0, (chance(Math.round(x), Math.round(z), 5) - 0.5) * 0.012);
}

// Heights, colours and grass of all points, row by row. crowns: how much of the sky the trees hide. x and z go from -LAND_SIZE / 2 up.
// from, until: only these rows, see land-maps.js
export function createLandMap(from = 0, until = MAP_SIZE) {
  const heights = new Float32Array((until - from) * MAP_SIZE);
  const colors = new Float32Array(heights.length * 3);
  const [grass, flowers, ferns, reeds, clover, mushrooms, pebbles, crowns, ears, fine] = Array.from({ length: 10 }, () => new Float32Array(heights.length));
  const ownFlowers = Object.fromEntries(FLOWER_NAMES.slice(PICTURED).map((name) => [name, new Float32Array(heights.length)]));
  const allBushes = Object.fromEntries(BUSH_NAMES.map((name) => [name, new Float32Array(heights.length)]));
  const flowerKinds = new Uint8Array(heights.length);
  const color = new THREE.Color();
  for (let j = from, n = 0; j < until; j++) {
    for (let i = 0; i < MAP_SIZE; i++, n++) {
      const x = i * LAND_CELL - LAND_SIZE / 2;
      const z = j * LAND_CELL - LAND_SIZE / 2;
      heights[n] = groundHeight(x, z);
      const region = regionAt(x, z);
      groundColor(x, z, heights[n], color, region).toArray(colors, n * 3);
      grass[n] = grassAt(x, z, region);
      crowns[n] = Math.min(1, region.forest + region.slopes * 0.6 + region.wood * 0.5) * growAt(x, z, 'trees');
      reeds[n] = reedsAt(x, z);
      if (grass[n] === 0) continue;
      const { share, kind } = flowersAt(x, z, region, grass[n]);
      flowerKinds[n] = kind;
      (kind < PICTURED ? flowers : ownFlowers[FLOWER_NAMES[kind]])[n] = share;
      ears[n] = earsAt(x, z, region, grass[n]) * (1 - share);
      fine[n] = fineAt(x, z, region, grass[n]);
      ferns[n] = fernsAt(x, z, region, grass[n]);
      const bush = bushesAt(x, z, region, grass[n]);
      if (bush > 0) allBushes[BUSH_NAMES[bushKindAt(x, z, region)]][n] = bush;
      mushrooms[n] = mushroomsAt(x, z, region, grass[n]);
      pebbles[n] = pebblesAt(x, z, region, grass[n]);
      clover[n] = cloverAt(x, z, region, grass[n]);
      grass[n] *= 1 - Math.max(0.6 * clover[n], 0.35 * share, 0.5 * mushrooms[n], 0.5 * fine[n]); // lower, so that they can be seen
      if (LANDS.length > 0) {
        grass[n] *= growAt(x, z, 'grass');
        const small = growAt(x, z, 'small');
        for (const map of [flowers, ...Object.values(ownFlowers), ...Object.values(allBushes), ferns, clover, mushrooms, ears, fine]) map[n] *= small;
      }
    }
  }
  return { heights, colors, grass, flowers, flowerKinds, ferns, reeds, clover, mushrooms, pebbles, crowns, ears, fine, ...ownFlowers, ...allBushes };
}

// The triangles of a tile, with a skirt hanging down along its four sides.
export function tileIndex(step) {
  const row = TILE + 1;
  const index = [];
  for (let j = 0; j < TILE; j += step) {
    for (let i = 0; i < TILE; i += step) {
      const [a, b, c, d] = [j * row + i, j * row + i + step, (j + step) * row + i, (j + step) * row + i + step];
      index.push(a, c, b, b, c, d);
    }
  }
  sides().forEach((side, s) => {
    const under = row * row + s * row;
    for (let i = 0; i < TILE; i += step) {
      index.push(side(i), side(i + step), under + i, under + i, side(i + step), under + i + step);
      index.push(side(i), under + i, side(i + step), under + i, under + i + step, side(i + step));
    }
  });
  return new THREE.BufferAttribute(new Uint16Array(index), 1);
}
export const sides = () => [(i) => i, (i) => TILE * (TILE + 1) + i, (i) => i * (TILE + 1), (i) => i * (TILE + 1) + TILE];

// Only the corners this index uses, so that a coarse tile takes little room
function packed(index, attributes) {
  const used = [...new Set(index)];
  const place = new Map(used.map((old, i) => [old, i]));
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(Array.from(index, (old) => place.get(old)));
  for (const [name, values] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(used.flatMap((old) => values.slice(old * 3, old * 3 + 3)), 3));
  }
  return geometry;
}

// One mesh holds every tile at every fineness, so all the land is drawn with one call.
// What is out of sight is still left out, tile by tile.
export function createLand({ heights }, material) {
  const indexes = LEVELS.map(({ step }) => tileIndex(step).array);
  const tiles = (CELLS / TILE) ** 2;
  const corners = indexes.reduce((sum, index) => sum + new Set(index).size, 0);
  const land = new THREE.BatchedMesh(tiles, tiles * corners, tiles * indexes.reduce((sum, index) => sum + index.length, 0), material);
  land.receiveShadow = true;
  land.renderOrder = 1; // after everything that stands on it: what they hide costs nothing
  const at = (i, j) => heights[Math.min(CELLS, Math.max(0, j)) * MAP_SIZE + Math.min(CELLS, Math.max(0, i))];
  const normal = new THREE.Vector3();
  const made = []; // { id, levels, x, z }

  function createTile(left, top) {
    const position = [];
    const normals = [];
    const add = (i, j, drop) => {
      position.push(i * LAND_CELL - LAND_SIZE / 2, at(i, j) - drop, j * LAND_CELL - LAND_SIZE / 2);
      normal.set(at(i - 1, j) - at(i + 1, j), 2 * LAND_CELL, at(i, j - 1) - at(i, j + 1)).normalize();
      normals.push(normal.x, normal.y, normal.z);
    };
    for (let j = 0; j <= TILE; j++) for (let i = 0; i <= TILE; i++) add(left + i, top + j, 0);
    for (const side of sides()) {
      for (let i = 0; i <= TILE; i++) add(left + (side(i) % (TILE + 1)), top + Math.floor(side(i) / (TILE + 1)), SKIRT);
    }
    const levels = indexes.map((index) => land.addGeometry(packed(index, { position, normal: normals })));
    const middle = (cell) => (cell + TILE / 2) * LAND_CELL - LAND_SIZE / 2;
    made.push({ id: land.addInstance(levels[0]), levels, x: middle(left), z: middle(top) });
  }
  for (let j = 0; j < CELLS; j += TILE) for (let i = 0; i < CELLS; i += TILE) createTile(i, j);

  // Near tiles are fine, far ones coarse.
  land.update = ({ x, z }) => {
    for (const tile of made) {
      const distance = Math.hypot(tile.x - x, tile.z - z);
      const level = tile.levels[LEVELS.findIndex(({ until }) => distance < until)];
      if (land.getGeometryIdAt(tile.id) !== level) land.setGeometryIdAt(tile.id, level);
    }
  };
  return land;
}
