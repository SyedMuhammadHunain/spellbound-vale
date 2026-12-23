// The kinds of buildings. The towers and houses of the garden are described piece by piece,
// those of the villages are put together from parts, see building-parts.js.
import * as THREE from 'three';
import { COLORS, createBuilder } from './building-parts.js';
import { createPiece } from './debris.js';
import { groundHeight } from './ground.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

const STONE = ['#b9b3a6', '#a9a498', '#c7c1b3', '#9f9a90'];
const WALL = ['#f4e3bf', '#efdab0', '#f8ebcf'];
const WOOD = '#7a4a28';

function createStructure(kind, x, z, build) {
  const base = vec(x, groundHeight(x, z), z);
  const pieces = [];
  build((shape, position, scale, color, extra = {}) => {
    pieces.push(createPiece({ shape, position: position.add(base), scale, color, ...extra }));
  });
  return { kind, center: base, pieces };
}

export function createTower(x, z, roofColor) {
  return createStructure('tower', x, z, (add) => {
    function ring(layer, y, radius, count, height, color, depth = 0.6, extra = {}) {
      const width = (2 * Math.PI * radius) / count;
      for (let i = 0; i < count; i++) {
        const angle = ((i + (layer % 2) / 2) / count) * Math.PI * 2;
        const position = vec(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
        const rotation = new THREE.Euler(0, angle, 0);
        add('box', position, vec(width, height, depth), color(i), { layer, rotation, ...extra });
      }
    }

    for (let layer = 0; layer < 12; layer++) {
      ring(layer, 0.3 + layer * 0.6, 2.2, 14, 0.58, (i) => {
        if (layer < 3 && (i === 0 || i === 13)) return WOOD;
        if ((layer === 6 || layer === 7) && i % 5 === 0) return '#2f4259';
        return pick(STONE);
      });
    }
    ring(12, 7.4, 2.6, 16, 0.4, () => '#8e897f', 0.9);
    ring(13, 7.9, 2.8, 16, 0.6, (i) => pick(STONE), 0.4);

    [14, 12, 10, 8, 6, 3].forEach((count, i) => {
      const color = new THREE.Color(roofColor).offsetHSL(0, 0, (i % 2) * 0.04);
      ring(14 + i, 8.45 + i * 0.6, 2.6 - i * 0.45, count, 0.65, () => color, 0.8, { burns: true });
    });
    add('box', vec(0, 12.6, 0), vec(0.1, 1.6, 0.1), WOOD, { layer: 20, burns: true });
    add('box', vec(0.55, 13.1, 0), vec(1, 0.55, 0.06), roofColor, { layer: 21, burns: true });
  });
}

export function createHouse(x, z, roofColor) {
  const width = 7;
  const depth = 5;
  const wallTop = 2.7;
  const roofRise = 2.2;
  return createStructure('house', x, z, (add) => {
    for (let layer = 0; layer < 3; layer++) {
      const y = 0.45 + layer * 0.9;
      for (let i = 0; i < width; i++) {
        const px = i - 3;
        const isDoor = i === 3 && layer < 2;
        const isWindow = (i === 1 || i === 5) && layer === 1;
        const color = isDoor ? WOOD : isWindow ? '#7cc4e8' : pick(WALL);
        add('box', vec(px, y, depth / 2), vec(0.98, 0.88, 0.35), color, { layer, burns: true });
        const backColor = isWindow ? '#7cc4e8' : pick(WALL);
        add('box', vec(px, y, -depth / 2), vec(0.98, 0.88, 0.35), backColor, { layer, burns: true });
      }
      for (let i = 0; i < depth - 1; i++) {
        const pz = i - 1.5;
        for (const side of [-1, 1]) {
          add('box', vec(side * 3.32, y, pz), vec(0.35, 0.88, 1), pick(WALL), { layer, burns: true });
        }
      }
    }

    // Triangular ends under the roof
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) {
        const size = vec(0.35, roofRise / 3, depth * (1 - (row + 0.8) / 3.2));
        add('box', vec(side * 3.32, wallTop + (row + 0.5) * (roofRise / 3), 0), size, pick(WALL), { layer: 3, burns: true });
      }
    }

    const half = depth / 2 + 0.5;
    const slope = Math.atan2(roofRise, depth / 2);
    const slabLength = half / Math.cos(slope) / 4;
    for (let row = 0; row < 4; row++) {
      const outward = half * (1 - (row + 0.5) / 4);
      const y = wallTop + roofRise * (1 - outward / (depth / 2)) + 0.15;
      const color = new THREE.Color(roofColor).offsetHSL(0, 0, (row % 2) * 0.05);
      for (let i = 0; i < 8; i++) {
        for (const side of [-1, 1]) {
          const rotation = new THREE.Euler(side * slope, 0, 0);
          add('box', vec(i - 3.5, y, side * outward), vec(0.98, 0.2, slabLength * 1.06), color, { layer: 4 + row, rotation, burns: true });
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      add('box', vec(2, 4.4 + i * 0.5, -1), vec(0.7, 0.5, 0.7), '#a65f4a', { layer: 5 + i });
    }
  });
}

const UP = new THREE.Vector3(0, 1, 0);

// Each kind has a width along x and a depth along z, a reach to the sides, a height, and build(builder, site), which adds its parts around 0, 0, 0.
// Its front looks towards +z.
export const KINDS = {
  farmhouse: {
    width: 7, depth: 5, reach: 5.6, height: 7,
    build(b, { roof, width, depth, plaster = COLORS.plaster, rise = 2.8 }) {
      b.walls({ width, depth, rows: 3, color: plaster, burns: true, shutters: roof,
        doors: [{ side: 0, at: Math.floor(width / 2) }],
        windows: [{ side: 0, at: 1 }, { side: 0, at: width - 2 }, { side: 2, at: 1 }, { side: 2, at: width - 2 }, { side: 1, at: 2 }, { side: 3, at: 2 }] });
      b.timber({ width, depth, rows: 3 });
      b.roof({ width, depth, from: 2.7, rise, color: roof, layer: 4, gable: COLORS.boards });
      b.chimney([width / 2 - 1.4, -0.9], 4, 3.4 + rise, { layer: 6 });
    },
  },
  barn: {
    width: 10, depth: 7, reach: 7, height: 6.3,
    build(b, { roof, width, depth, boards = ['#b5442f', '#a83c2b', '#bf4d36'] }) {
      const white = '#f3ead9';
      b.walls({ width, depth, rows: 3, size: 1.25, color: boards, burns: true, frame: white,
        windows: [{ side: 0, at: 1 }, { side: 0, at: 6 }, { side: 2, at: 1 }, { side: 2, at: 6 }] });
      b.timber({ width, depth, rows: 3, color: white, every: 5, wide: 0.2 });
      b.roof({ width, depth, from: 2.7, rise: 3.4, line: 'bent', rows: 5, size: 1.3, color: roof, layer: 4, gable: boards, sag: 0.2 });
      // The big door, with a white cross on each half, and the hatch for the hay above it
      const front = width / 2 + 0.24;
      for (const side of [-1, 1]) {
        for (const y of [0.6, 1.8]) b.add('box', [front, y, side * 0.82], [0.14, 1.18, 1.55], '#8c3223', { layer: 0, burns: true });
        for (const tilt of [-1, 1]) for (const up of [-1, 1]) {
          b.add('box', [front + 0.1, 1.2 + up * 0.55, side * 0.82 + tilt * up * 0.36], [0.07, 1.25, 0.14], white, { turn: [tilt * 0.58, 0, 0], layer: 1, burns: true });
        }
      }
      b.row([front + 0.05, 2.5, 1.7], [front + 0.05, 2.5, -1.7], { high: 0.18, deep: 0.16, color: white, layer: 2, burns: true });
      b.add('box', [front, 4.4, 0], [0.16, 1.1, 1.2], '#8c3223', { layer: 3, burns: true });
      b.add('box', [front + 0.45, 5.3, 0], [1.1, 0.18, 0.18], COLORS.beam, { layer: 4, burns: true });
    },
  },
  shed: { // the roof leans to one side
    width: 4, depth: 3, reach: 3.4, height: 4,
    build(b, { roof, width, depth }) {
      b.walls({ width, depth, rows: 2, color: COLORS.boards, burns: true, doors: [{ side: 0, at: 1 }], windows: [{ side: 0, at: 3 }, { side: 1, at: 1 }] });
      b.timber({ width, depth, rows: 2, every: 4 });
      for (let i = 0; i < width; i++) b.add('box', [i + 0.5 - width / 2, 2.35, depth / 2], [0.99, 1.1, 0.3], COLORS.boards, { layer: 2, burns: true });
      for (const x of [-width / 2, width / 2]) for (let i = 0; i < 3; i++) {
        b.add('box', [x, 1.8 + 0.18 * (i + 0.5), i + 0.5 - depth / 2], [0.3, 0.36 * (i + 0.5), 0.99], COLORS.boards, { layer: 2, burns: true });
      }
      const slope = Math.atan2(1.15, depth);
      for (let r = 0; r < 4; r++) for (let i = 0; i < width + 1; i++) {
        const z = (r + 0.5) * 1.02 - depth / 2 - 0.5;
        b.add('box', [i - width / 2, 1.95 + (z + depth / 2) * (1.15 / depth) + 0.12, z], [0.98, 0.16, 1.12], roof, { turn: [-slope, 0, 0], layer: 3 + r, burns: true });
      }
    },
  },
  stall: { // of a market, under striped cloth
    width: 3, depth: 2, reach: 2.6, height: 3.4,
    build(b, { roof, goods = ['#e2622f', '#f0b429', '#7fae3a'], width, depth }) {
      for (const x of [-width / 2, width / 2]) {
        b.post([x, depth / 2], 0, 2.1, { wide: 0.14 });
        b.post([x, -depth / 2], 0, 2.7, { wide: 0.14 });
      }
      b.row([-width / 2, 0.45, 0.5], [width / 2, 0.45, 0.5], { high: 0.86, deep: 0.7, color: COLORS.boards, layer: 0, burns: true });
      b.row([-width / 2 - 0.1, 0.93, 0.55], [width / 2 + 0.1, 0.93, 0.55], { high: 0.1, deep: 0.95, color: COLORS.beam, layer: 1, burns: true });
      for (let i = 0; i < 8; i++) {
        const [x, z] = [-1.2 + (i % 4) * 0.8, 0.35 + Math.floor(i / 4) * 0.42];
        b.add('log', [x, 1.1, z], [0.5, 0.26, 0.5], goods[Math.floor((i % 4) / 1.4)], { layer: 2, burns: true });
      }
      const slope = Math.atan2(0.75, depth + 0.8);
      for (let i = 0; i < 7; i++) for (let r = 0; r < 3; r++) {
        const z = (r - 1) * 0.98 + 0.1;
        b.add('box', [(i - 3) * 0.5, 2.42 - z * 0.27 + 0.1, z], [0.5, 0.07, 1.02], i % 2 ? '#fbf3e2' : roof, { turn: [slope, 0, 0], layer: 3, burns: true });
      }
      for (let i = 0; i < 7; i++) b.add('box', [(i - 3) * 0.5, 1.92, 1.6], [0.48, 0.34, 0.05], i % 2 ? '#fbf3e2' : roof, { layer: 3, burns: true });
    },
  },
};

export function createBuilding(site) {
  const { kind, x, y, z, turn, seed } = site;
  const builder = createBuilder(seed + Math.round(x * 7 + z * 13));
  KINDS[kind].build(builder, site);
  const center = vec(x, y, z);
  const rotation = new THREE.Quaternion().setFromAxisAngle(UP, turn);
  const pieces = builder.parts.map((part) => {
    const piece = createPiece({ ...part, position: part.position.applyQuaternion(rotation).add(center) });
    piece.rotation.premultiply(rotation);
    piece.home.rotation.copy(piece.rotation);
    return piece;
  });
  return { kind: 'house', center, pieces, site };
}
