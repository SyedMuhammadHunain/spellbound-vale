// The kinds of buildings: the towers and houses of the garden, and those of the villages.
// All are put together from parts, see building-parts.js.
import * as THREE from 'three';
import { CHAPEL, COLORS, createBuilder, GLASSHOUSE, settle, STORE } from './building-parts.js';
import { createPiece } from './debris.js';
import { groundHeight } from './ground.js';
import { TOWN_KINDS } from './town-buildings.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);

const IVY = ['#4f8f3a', '#457f35', '#5f8f46'];
const UNTURNED = new THREE.Quaternion();

// Puts a building of the garden together from parts
function construct(kind, x, z, build) {
  const base = vec(x, groundHeight(x, z), z);
  const builder = createBuilder(Math.round(x * 7 + z * 13), (dx, dz) => groundHeight(x + dx, z + dz) - base.y);
  build(builder);
  return { kind, center: base, pieces: builder.parts.map((part) => createPiece({ ...part, lives: settle(part.lives, UNTURNED, base), position: part.position.add(base) })) };
}

const TOWER = {
  radius: 2.2, rows: 12, high: 0.6, // of the round wall
  // half: half of the width. from, to: the first row, and the row above the last
  openings: [
    { angle: 0, half: 0.6, from: 0, to: 3 }, // the door
    { angle: 0, half: 0.36, from: 6, to: 8 }, { angle: 2.1, half: 0.36, from: 8, to: 10 }, { angle: 4.2, half: 0.36, from: 4, to: 6 },
  ],
};

export function createTower(x, z, roofColor) {
  return construct('tower', x, z, (b) => {
    const { radius, rows, high, openings } = TOWER;
    const layerAt = (y) => Math.min(rows - 1, Math.floor(y / high));
    for (let r = 0; r < rows; r++) {
      const gap = openings.find(({ from, to }) => r >= from && r < to);
      const [begin, wide] = gap ? [gap.angle + Math.asin(gap.half / radius), 2 * (Math.PI - Math.asin(gap.half / radius))] : [0, Math.PI * 2];
      const count = Math.round(wide * radius);
      // Every second row starts with half a stone, so that no two joints lie above each other.
      const joints = Array.from({ length: count + 1 }, (_, i) => i);
      if (r % 2) joints.splice(1, count - 1, ...joints.slice(0, count).map((i) => i + 0.5));
      for (let i = 1; i < joints.length; i++) {
        const share = (joints[i] - joints[i - 1]) / count;
        const angle = begin + ((joints[i] + joints[i - 1]) / 2 / count) * wide;
        b.add('box', [Math.sin(angle) * radius, (r + 0.5) * high, Math.cos(angle) * radius], [share * wide * radius * 1.02, high * 0.98, 0.6],
          r < 2 && b.random() < 0.2 ? COLORS.moss : COLORS.stone, { turn: [0, angle, 0], layer: r });
      }
    }

    const [door, ...windows] = openings;
    for (const way of [-1, 1]) {
      for (const r of [0, 1]) b.add('box', [way * 0.31, 0.475 + r * 0.95, radius + 0.2], [0.61, 0.95, 0.22], COLORS.door, { layer: r, burns: true });
      b.add('box', [way * 0.1, 0.95, radius + 0.34], [0.1, 0.2, 0.12], '#e0a92e', { layer: 0 });
    }
    b.archFrame(door.angle, radius + 0.24, { half: door.half, bottom: 0, spring: 1.3, layerAt });
    for (const { angle, half, from, to } of windows) {
      const bottom = from * high;
      const at = (out, y) => [Math.sin(angle) * (radius + out), y, Math.cos(angle) * (radius + out)];
      for (let r = from; r < to; r++) { // no piece is higher than a stone: it would hold the top of a cut tower like a nail
        b.add('box', at(0.1, (r + 0.5) * high), [half * 2, high, 0.24], COLORS.window, { turn: [0, angle, 0], layer: r, isWindow: true });
        b.add('box', at(0.25, (r + 0.5) * high), [0.1, high, 0.12], COLORS.beam, { turn: [0, angle, 0], layer: r, burns: true });
      }
      b.add('box', at(0.25, bottom + 0.62), [half * 2, 0.1, 0.12], COLORS.beam, { turn: [0, angle, 0], layer: from, burns: true });
      b.archFrame(angle, radius + 0.24, { half, bottom, spring: bottom + 0.76, stone: 0.22, hasSill: true, layerAt });
    }

    // Supports, and the wider top on them
    b.ring(2.62, 6.9, 14, { high: 0.62, deep: 0.5, color: COLORS.frame, layer: rows - 1, at: () => ({ wide: 0.36 }) });
    b.ring(2.6, 7.4, 16, { high: 0.4, deep: 0.9, color: '#8e897f', matter: 'stone', layer: rows });
    b.ring(2.8, 7.9, 16, { high: 0.6, deep: 0.4, color: COLORS.stone, layer: rows + 1, begin: 0.5 });

    const { top } = b.spire(3.35, 8.1, [0.55, 0.75, 0.85, 0.8, 0.65, 0.5], { color: roofColor, layer: rows + 2 });
    for (let i = 0; i < 5; i++) {
      b.add('box', [0.2 + i * 0.28, top + 1.35, 0], [0.3, 0.66 - i * 0.1, 0.1], roofColor, { layer: rows + 9, burns: true, matter: 'plain', waves: 0.15 + i * 0.28 });
    }
    b.add('log', [0, top + 0.05, 0], [0.85, 0.3, 0.85], '#e0a92e', { layer: rows + 7 });
    // Square: a round one would roll down the hill for ever.
    b.post([0, 0], top + 0.2, top + 1.8, { wide: 0.12, layer: rows + 8, size: 0.8 });
  });
}

export function createHouse(x, z, roofColor) {
  const [width, depth, rise] = [7, 5, 2.5];
  return construct('house', x, z, (b) => {
    const windows = [{ side: 0, at: 1 }, { side: 0, at: 5 }, { side: 2, at: 1 }, { side: 2, at: 5 }, ...[1, 3].flatMap((side) => [{ side, at: 1 }, { side, at: 3 }])];
    b.walls({ width, depth, rows: 3, color: COLORS.plaster, burns: true, matter: 'plaster', shutters: roofColor, hasBox: false, hasVines: false, doors: [{ side: 0, at: 3, sill: 0.2, lampAt: 1.17, signUp: 2.08 }], windows });
    b.timber({ width, depth, rows: 3, every: 2.3 }); // its posts stand between the windows
    b.roof({ width, depth, from: 2.7, rise, color: roofColor, layer: 4, gable: COLORS.boards });
    b.chimney([2, -1], 4, 3.1 + rise, { layer: 6 });

    // Flower boxes under the windows in front and at the back
    for (const way of [-1, 1]) for (const at of [-2, 2]) {
      const out = way * (depth / 2 + 0.34);
      b.add('box', [at, 0.76, out], [1.1, 0.22, 0.28], COLORS.beam, { layer: 1, burns: true });
      ['#5f9f3f', '#f08fb0', '#f6d04a', '#5f9f3f', '#e8604f'].forEach((color, i) => {
        b.add('leaves', [at + (i - 2) * 0.22, 0.96 + (i % 2) * 0.06, out], [0.3, 0.3, 0.3], color, { layer: 1, burns: true, dry: true });
      });
    }

    // A step, and a small roof over the door
    const front = depth / 2 + 0.17;
    b.add('box', [0, 0.1, front + 0.35], [1.5, 0.2, 0.7], COLORS.frame, { layer: 0 });
    for (const way of [-1, 1]) {
      b.add('box', [way * 0.75, 1.9, front + 0.3], [0.12, 0.12, 0.75], COLORS.beam, { turn: [-0.6, 0, 0], layer: 1, burns: true });
      b.add('box', [way * 0.47, 2.2, front + 0.34], [0.95, 0.14, 0.95], roofColor, { turn: [0.5, 0, 0], layer: 2, burns: true, matter: 'tiles' });
      // A window under the roof, at both ends
      const out = way * (width / 2 + 0.17);
      b.add('box', [out, 3.45, 0], [0.08, 0.85, 0.85], COLORS.beam, { layer: 3, burns: true });
      b.add('box', [out + way * 0.04, 3.45, 0], [0.08, 0.64, 0.64], COLORS.window, { layer: 3, isWindow: true });
      b.add('box', [out + way * 0.07, 3.45, 0], [0.1, 0.64, 0.1], COLORS.beam, { layer: 3, burns: true });
      b.add('box', [out + way * 0.07, 3.45, 0], [0.1, 0.1, 0.64], COLORS.beam, { layer: 3, burns: true });
    }
  });
}

// Each kind has a width along x and a depth along z, a reach to the sides, a height, and build(builder, site), which adds its parts around 0, 0, 0.
// Its front looks towards +z.
// door: where it is, if not in the middle of the front.
// burnsDown: fire eats all of it, and it falls together.
export const KINDS = {
  ...TOWN_KINDS,
  farmhouse: {
    width: 7, depth: 5, reach: 5.6, height: 7,
    build(b, { roof, width, depth, plaster = COLORS.plaster, rise = 2.8 }) {
      b.walls({ width, depth, rows: 3, color: plaster, burns: true, matter: 'plaster', shutters: roof,
        doors: [{ side: 0, at: Math.floor(width / 2) }],
        windows: [{ side: 0, at: 1 }, { side: 0, at: width - 2 }, { side: 2, at: 1 }, { side: 2, at: width - 2 }, { side: 1, at: 2 }, { side: 3, at: 2 }] });
      b.timber({ width, depth, rows: 3 });
      b.eaves({ width, depth, y: 2.5, layer: 2 });
      b.roof({ width, depth, from: 2.7, rise, color: roof, layer: 4, gable: COLORS.boards });
      b.chimney([width / 2 - 1.4, -0.9], 4, 3.4 + rise, { layer: 6 });
    },
  },
  barn: {
    width: 10, depth: 7, door: [5, 0], reach: 7, height: 6.3, burnsDown: true,
    build(b, { roof, width, depth, boards = ['#b5442f', '#a83c2b', '#bf4d36'] }) {
      const white = '#f3ead9';
      b.walls({ width, depth, rows: 3, size: 1.25, color: boards, burns: true, frame: white,
        windows: [{ side: 0, at: 1 }, { side: 0, at: 6 }, { side: 2, at: 1 }, { side: 2, at: 6 }] });
      b.timber({ width, depth, rows: 3, color: white, every: 5, wide: 0.2 });
      b.roof({ width, depth, from: 2.7, rise: 3.4, line: 'bent', rows: 5, size: 1.3, color: roof, layer: 4, gable: boards, sag: 0.2 });
      // The big door, with a white cross on each half, and the hatch for the hay above it
      const front = width / 2 + 0.24;
      b.doorway([width / 2 + 0.29, 0, 0], Math.PI / 2, { wide: 3.2, high: 2.38, thick: 0.24, leaves: 2, leaf: 0.99, color: '#8c3223', cross: white, room: STORE });
      b.row([front + 0.05, 2.5, 1.7], [front + 0.05, 2.5, -1.7], { high: 0.18, deep: 0.16, color: white, layer: 2, burns: true });
      b.add('box', [front, 4.4, 0], [0.16, 1.1, 1.2], '#8c3223', { layer: 3, burns: true });
      b.add('box', [front + 0.45, 5.3, 0], [1.1, 0.18, 0.18], COLORS.beam, { layer: 4, burns: true });
    },
  },
  shed: { // the roof leans to one side
    width: 4, depth: 3, reach: 3.4, height: 4, burnsDown: true,
    build(b, { roof, width, depth, boards = COLORS.boards }) {
      b.walls({ width, depth, rows: 2, color: boards, burns: true, doors: [{ side: 0, at: 1 }], windows: [{ side: 0, at: 3 }, { side: 1, at: 1 }] });
      b.timber({ width, depth, rows: 2, every: 4 });
      for (let i = 0; i < width; i++) b.add('box', [i + 0.5 - width / 2, 2.35, depth / 2], [0.99, 1.1, 0.3], boards, { layer: 2, burns: true });
      for (const x of [-width / 2, width / 2]) for (let i = 0; i < 3; i++) {
        b.add('box', [x, 1.8 + 0.18 * (i + 0.5), i + 0.5 - depth / 2], [0.3, 0.36 * (i + 0.5), 0.99], boards, { layer: 2, burns: true });
      }
      const slope = Math.atan2(1.15, depth);
      for (let r = 0; r < 4; r++) for (let i = 0; i < width + 1; i++) {
        const z = (r + 0.5) * 1.02 - depth / 2 - 0.5;
        b.add('box', [i - width / 2, 1.95 + (z + depth / 2) * (1.15 / depth) + 0.12, z], [0.98, 0.16, 1.12], roof, { turn: [-slope, Math.PI, 0], layer: 3 + r, burns: true, matter: 'tiles' });
      }
    },
  },
  greenhouse: { // of wood and glass, for young plants
    width: 5, depth: 3.4, reach: 3.6, height: 3.8,
    build(b, { width, depth, glass = ['#bfe3dc', '#cdeae2', '#b2dbd6'], frame = '#f3ead9' }) {
      const [w, d, wall, rise] = [width / 2, depth / 2, 1.9, 1.15];
      const pane = { isWindow: true, matter: 'plain' };
      const wood = { burns: true, matter: 'wood' };
      const slope = Math.atan2(rise, d);
      for (const side of [-1, 1]) {
        for (let i = 0; i < width; i++) {
          const x = i + 0.5 - w;
          const isDoor = side > 0 && i === 2;
          if (isDoor) b.doorway([x, 0, d], 0, { wide: 0.88, high: 1.86, thick: 0.1, leaf: 0.98, room: GLASSHOUSE });
          else {
            b.add('box', [x, 0.22, side * d], [0.98, 0.44, 0.2], COLORS.stone, { layer: 0 });
            b.add('box', [x, 1.15, side * d], [0.88, 1.36, 0.06], glass, { layer: 1, ...pane });
          }
          for (const r of [0, 1]) { // the roof, from the eaves to the top
            const share = (r + 0.5) / 2;
            b.add('box', [x, wall + 0.05 + rise * share, side * (d + 0.12) * (1 - share)], [0.9, 0.05, Math.hypot(rise, d) / 2 - 0.06], glass, { turn: [side * slope, 0, 0], layer: 3 + r, ...pane });
          }
        }
        for (let i = 0; i <= width; i++) {
          b.add('box', [i - w, 1.12, side * d], [0.1, 1.5, 0.12], frame, { layer: 1, ...wood });
          b.add('box', [i - w, wall + 0.08 + rise / 2, (side * (d + 0.12)) / 2], [0.09, 0.1, Math.hypot(rise, d) + 0.16], frame, { turn: [side * slope, 0, 0], layer: 3, ...wood });
        }
        b.row([-w - 0.05, wall, side * d], [w + 0.05, wall, side * d], { size: 1.7, high: 0.12, deep: 0.14, color: frame, layer: 2, ...wood });
        // The two short sides
        for (const z of [-0.5, -1 / 6, 1 / 6, 0.5]) b.add('box', [side * w, 1.12, z * depth], [0.12, 1.5, 0.1], frame, { layer: 1, ...wood });
        b.row([side * w, wall, -d], [side * w, wall, d], { size: 1.7, high: 0.12, deep: 0.14, color: frame, layer: 2, ...wood });
        for (let i = 0; i < 3; i++) {
          const z = ((i + 0.5) / 3 - 0.5) * depth;
          b.add('box', [side * w, 0.22, z], [0.2, 0.44, depth / 3 - 0.02], COLORS.stone, { layer: 0 });
          b.add('box', [side * w, 1.15, z], [0.06, 1.36, depth / 3 - 0.12], glass, { layer: 1, ...pane });
          b.add('box', [side * w, wall + 0.05 + (i === 1 ? 0.45 : 0.17), z * 0.9], [0.05, i === 1 ? 0.9 : 0.36, depth / 3 - 0.14], glass, { layer: 3, ...pane });
        }
      }
      b.row([-w - 0.1, wall + rise + 0.1, 0], [w + 0.1, wall + rise + 0.1, 0], { size: 1.7, high: 0.12, deep: 0.16, color: frame, layer: 5, ...wood });
    },
  },
  stall: { // of a market, under striped cloth
    width: 3, depth: 2, reach: 2.6, height: 3.4, burnsDown: true,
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
        b.add('box', [(i - 3) * 0.5, 2.42 - z * 0.27 + 0.1, z], [0.5, 0.07, 1.02], i % 2 ? '#fbf3e2' : roof, { turn: [slope, 0, 0], layer: 3, burns: true, matter: 'plain' });
      }
      for (let i = 0; i < 7; i++) {
        b.add('box', [(i - 3) * 0.5, 1.92, 1.6], [0.48, 0.34, 0.05], i % 2 ? '#fbf3e2' : roof,
          { layer: 3, burns: true, matter: 'plain', lives: { part: 'cloth', n: i, hinge: [0, 2.09, 1.6], axis: [1, 0, 0], hangs: true } });
      }
      b.bunting([-width / 2, 2.62, -depth / 2 - 0.1], [width / 2, 2.62, -depth / 2 - 0.1], 0, { layer: 3 });
    },
  },
  stiltHouse: { // on legs in the water, with a porch in front
    width: 5, depth: 4, reach: 5, height: 5.4, isOnWater: true, burnsDown: true, tips: true,
    build(b, { roof, width, depth, boards = COLORS.boards, shutters = '#3f8f9a', rise = 2.2 }) {
      const floor = 0.8;
      for (const x of [-width / 2, 0, width / 2]) for (const z of [-depth / 2 + 0.2, depth / 2 + 1.1]) b.leg([x, z], floor);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        b.add('box', [(i - 2) * 1.16, floor, (j - 2) * 1.16 + 0.55], [1.15, 0.16, 1.14], COLORS.boards, { layer: 2, burns: true });
      }
      b.walls({ width, depth, from: floor + 0.08, rows: 2, color: boards, layer: 3, burns: true, shutters,
        doors: [{ side: 0, at: 2 }], windows: [{ side: 0, at: 0 }, { side: 0, at: 4 }, { side: 2, at: 2 }, { side: 1, at: 1 }, { side: 3, at: 2 }] });
      b.roof({ width, depth, from: floor + 1.88, rise, over: 0.75, color: roof, layer: 6, gable: boards, thick: 0.26, sag: 0.18 });
      // The porch has a rail, open in the middle and at the right end
      const [out, high] = [depth / 2 + 1.35, floor + 0.85];
      for (const x of [-2.7, -0.8, 0.8, 2.7]) b.post([x, out], floor, high, { wide: 0.12, layer: 3 });
      for (const way of [-1, 1]) b.row([way * 2.7, high, out], [way * 0.8, high, out], { size: 2, high: 0.1, deep: 0.12, color: COLORS.beam, layer: 3, burns: true });
      b.row([-2.7, high, out], [-2.7, high, depth / 2], { size: 2, high: 0.1, deep: 0.12, color: COLORS.beam, layer: 3, burns: true });
      // There is no ground for a garden: flowers stand on the porch, and something hangs over the rail to dry.
      b.flowerBox([1.95, floor + 0.19, out - 0.3], 0, { wide: 0.9, layer: 3, hangs: false });
      [[-2.25, 0.55, b.style.curtain], [-1.5, 0.42, '#fbf6ea']].forEach(([x, wide, color], n) => {
        b.add('box', [x, high - 0.24, out + 0.09], [wide, 0.56, 0.025], color, { layer: 3, burns: true, dry: true, matter: 'plain',
          lives: { part: 'cloth', n, hinge: [x, high + 0.04, out + 0.09], axis: [1, 0, 0], hangs: true, isWashing: true } });
      });
    },
  },
  smokehouse: { // narrow and high; fish is smoked in it
    width: 3, depth: 3, reach: 3, height: 6.4, burnsDown: true,
    build(b, { roof, width, depth, boards = ['#6f4a35', '#64422f', '#7a523b'] }) {
      b.walls({ width, depth, rows: 3, color: boards, burns: true, doors: [{ side: 0, at: 1 }], windows: [{ side: 1, at: 1 }], windowRow: 2 });
      b.timber({ width, depth, rows: 3, every: 3 });
      b.roof({ width, depth, from: 2.7, rise: 3, rows: 5, over: 0.4, end: 0.35, color: roof, layer: 4, gable: boards, sag: 0 });
      b.chimney([0, 0], 5, 6.3, { layer: 8, wide: 0.5 });
    },
  },
  cabin: { // of round logs, under a roof with moss
    width: 6, depth: 4.8, reach: 5.6, height: 5.6, burnsDown: true,
    build(b, { roof, width, depth, logs = COLORS.logs, rise = 2.5, porch = false }) {
      const ends = Math.round((width + 0.7) / 1.2) - 1;
      const wall = 6 * 0.423 + 0.2;
      b.eaves({ width, depth, y: porch ? 2.05 : 2.5, out: porch ? 1.72 : 0.5, layer: porch ? 2 : 5 });
      b.logWalls({ width, depth, rows: 6, color: logs, shutters: roof, doors: [{ side: 0, at: Math.floor(ends / 2) }],
        windows: [{ side: 0, at: ends - 1 }, { side: 2, at: 1 }, { side: 1, at: 2 }, { side: 3, at: 2 }] });
      b.roof({ width, depth, from: wall, rise, rows: 4, over: 0.7, end: 0.6, color: roof, layer: 6, gable: logs, thick: 0.28, sag: 0.16, size: 1.15 });
      b.chimney([-width / 2 + 1.2, -0.8], wall + 0.5, wall + rise + 0.6, { layer: 7, wide: 0.75 });
      if (!porch) return;
      const out = depth / 2 + 1.6;
      for (const x of [-width / 2, -1, 1, width / 2]) b.post([x, out], 0, 2.1, { shape: 'log', wide: 0.22, color: logs, size: 1.1 });
      b.row([-width / 2 - 0.3, 2.15, out], [width / 2 + 0.3, 2.15, out], { size: 1.6, high: 0.2, deep: 0.2, color: COLORS.beam, layer: 2, burns: true });
      const slope = Math.atan2(0.5, 1.7);
      for (const share of [0, 1]) {
        b.row([-width / 2 - 0.5, 2.36 + share * 0.27, out + 0.1 - share * 0.9], [width / 2 + 0.5, 2.36 + share * 0.27, out + 0.1 - share * 0.9],
          { size: 1.15, high: 0.14, deep: 1, color: roof, layer: 3 + share, burns: true, matter: 'tiles', at: () => ({ turn: [slope, 0, 0] }) });
      }
      for (const way of [-1, 1]) b.row([way * width / 2, 0.85, out], [way, 0.85, out], { size: 2, high: 0.12, deep: 0.12, color: COLORS.beam, layer: 0, burns: true });
    },
  },
  lookout: { // high above the trees, on four legs
    width: 3.6, depth: 3.6, reach: 4.6, height: 20.1, burnsDown: true, tips: true,
    build(b, { roof, width, tall = 15.5 }) {
      const w = width / 2 - 0.3;
      const steps = 10;
      const lean = 0.07;
      const outAt = (y) => w + (tall - y) * lean;
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        b.post([x * w, z * w], 0, tall, { shape: 'log', wide: 0.34, color: COLORS.logs, size: tall / steps, lean: [x * lean, z * lean] });
      }
      // Crossed beams on all four sides
      const braces = 4;
      for (let r = 0; r < braces; r++) {
        const [y0, y1] = [0.4 + (r * (tall - 0.8)) / braces, 0.4 + ((r + 1) * (tall - 0.8)) / braces];
        const layer = Math.floor((y0 / tall) * steps) + 1;
        for (const side of [-1, 1]) for (const way of [-1, 1]) {
          const [a, c] = [outAt(y0), outAt(y1)];
          const options = { size: 1.6, high: 0.15, deep: 0.12, color: COLORS.beam, layer, burns: true };
          b.row([-way * a, y0, side * a], [way * c, y1, side * c], options);
          b.row([side * a, y0, -way * a], [side * c, y1, way * c], options);
        }
      }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        b.add('box', [(i - 1) * 1.3, tall + 0.08, (j - 1) * 1.3], [1.29, 0.18, 1.29], COLORS.boards, { layer: steps, burns: true });
      }
      const edge = 1.85;
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.post([x * edge, z * edge], tall + 0.17, tall + 2.4, { wide: 0.2, layer: steps + 1, size: 1.1 });
      for (const y of [0.55, 1]) for (const side of [-1, 1]) {
        const rail = { size: 1.9, high: 0.12, deep: 0.1, color: COLORS.beam, layer: steps + 1, burns: true };
        b.row([side * edge, tall + 0.17 + y, edge], [side * edge, tall + 0.17 + y, -edge], rail);
        b.row([-edge, tall + 0.17 + y, side * edge], [edge, tall + 0.17 + y, side * edge], rail);
      }
      b.roof({ width: 3.7, depth: 3.7, from: tall + 2.4, rise: 1.9, rows: 3, over: 0.5, end: 0.5, color: roof, layer: steps + 3, gable: COLORS.boards, sag: 0.06 });
      // The ladder leans on the front
      const foot = outAt(0) + 0.75;
      for (const x of [-0.32, 0.32]) b.row([x, 0, foot], [x, tall + 0.3, w + 0.42], { size: 1.4, high: 0.1, deep: 0.1, color: COLORS.beam, layer: 1, burns: true });
      for (let i = 1; i < 16; i++) {
        const share = i / 16;
        b.add('box', [0, share * (tall + 0.3), foot + share * (w + 0.42 - foot)], [0.62, 0.07, 0.07], COLORS.boards, { layer: 1 + Math.floor(share * 9), burns: true });
      }
    },
  },
  windmill: { // hub: the middle of its sails, see motion.js
    width: 5, depth: 5, reach: 6.2, height: 13, motion: 'turning', hub: [0, 7.7, 2.9],
    build(b, { roof, hub, cloth = '#fbf3e2' }) {
      const rows = 8;
      for (let r = 0; r < rows; r++) {
        const radius = 2.6 - r * 0.11;
        b.ring(radius, 0.47 + r * 0.94, 14 - Math.floor(r / 2), {
          high: 0.94, layer: r, begin: (r % 2) / 2, color: r < 2 ? COLORS.stone : COLORS.plaster,
          at: (angle, i) => {
            if ((r === 3 || r === 5) && i % 4 === (r === 3 ? 0 : 2)) return { color: COLORS.window, isWindow: true };
            return {};
          },
        });
      }
      b.doorway([0, 0, 2.86], 0, { wide: 1.05, thick: 0.3, room: STORE });
      for (const way of [-1, 1]) b.add('box', [way * 0.62, 0.92, 2.86], [0.2, 1.84, 0.36], COLORS.beam, { layer: 0, burns: true });
      b.add('box', [0, 1.93, 2.86], [1.5, 0.18, 0.42], COLORS.beam, { layer: 1, burns: true });
      b.lantern([1.05, 2.4, 2.5], 0, 2);
      b.ring(2.05, 7.6, 12, { high: 0.22, deep: 0.7, color: COLORS.beam, layer: rows, burns: true });
      [12, 10, 8, 5, 3].forEach((count, r) => {
        b.ring(1.95 - r * 0.42, 8 + r * 0.55, count, { high: 0.6, deep: 0.75, color: roof, layer: rows + 1 + r, burns: true, matter: 'tiles' });
      });
      // Four sails on one axle: each has a long beam and cloth on one side of it
      const [, y, z] = hub;
      const own = { moves: true, burns: true };
      b.add('log', [0, y, z - 0.35], [0.4, 1.3, 0.4], COLORS.beam, { ...own, turn: [Math.PI / 2, 0, 0], layer: rows + 6 });
      for (let sail = 0; sail < 4; sail++) {
        const angle = (sail * Math.PI) / 2;
        const [up, side] = [[-Math.sin(angle), Math.cos(angle)], [Math.cos(angle), Math.sin(angle)]];
        const part = (along, out, size, color, dz = 0, extra = {}) => b.add('box',
          [up[0] * along + side[0] * out, y + up[1] * along + side[1] * out, z + dz], size, color,
          { ...own, turn: [0, 0, angle], layer: rows + 7, ...extra });
        for (let i = 0; i < 4; i++) part(0.65 + i * 1.3, 0, [0.17, 1.29, 0.15], COLORS.beam);
        for (let i = 0; i < 3; i++) {
          part(2 + i * 1.18, 0.55, [0.92, 1.16, 0.05], cloth, -0.03, { matter: 'plain' });
          part(1.45 + i * 1.18, 0.55, [1.05, 0.09, 0.12], COLORS.beam);
        }
      }
    },
  },
  stoneHouse: {
    width: 6, depth: 4.6, reach: 5, height: 6.4,
    build(b, { roof, width, depth, stone = COLORS.stone, rise = 2.6, shutters = '#4f7a8f' }) {
      const last = Math.round(width / 1.1) - 1;
      b.walls({ width, depth, rows: 3, color: stone, thick: 0.5, size: 1.1, shutters,
        doors: [{ side: 0, at: Math.floor(last / 2) }],
        windows: [{ side: 0, at: 0 }, { side: 0, at: last }, { side: 2, at: 1 }, { side: 2, at: last - 1 }, { side: 1, at: 1 }, { side: 3, at: 2 }] });
      b.eaves({ width, depth, y: 2.5, layer: 2 });
      b.roof({ width, depth, from: 2.7, rise, color: roof, layer: 4, gable: stone, gableBurns: false, sag: 0.05, thick: 0.18, over: 0.45, end: 0.35, size: 0.95 });
      b.chimney([-width / 2 + 1, 0.7], 3.6, 3.3 + rise, { layer: 6, wide: 0.75, color: stone });
    },
  },
  chapel: { // a steep roof, and a bell under the top of its tower
    width: 7, depth: 4.4, door: [3.5, 0], reach: 7, height: 11.4,
    build(b, { roof, width, depth, stone = COLORS.stone }) {
      const glass = ['#7fc4e8', '#e88fa8', '#f0c35a'];
      b.walls({ width, depth, rows: 3, color: stone, thick: 0.5, size: 1.16, hasLantern: true, doors: [{ side: 1, at: 1, room: CHAPEL }] });
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 2 + 0.3;
        b.add('box', [x, 1.65, side * (depth / 2 + 0.24)], [0.62, 1.3, 0.1], glass[i], { layer: 1, isWindow: true });
        b.add('box', [x, 2.4, side * (depth / 2 + 0.24)], [0.44, 0.44, 0.1], glass[i], { turn: [0, 0, Math.PI / 4], layer: 2, isWindow: true });
      }
      b.roof({ width, depth, from: 2.7, rise: 3.6, rows: 4, color: roof, layer: 4, gable: stone, gableBurns: false, sag: 0, over: 0.4, end: 0.3, size: 1.2, thick: 0.18 });
      const middle = -width / 2 - 1; // of the tower
      const half = 1.15;
      const [bottom, top] = [7.2, 8.9]; // of the room with the bell
      for (let r = 0; r < 8; r++) {
        const y = (r + 0.5) * (bottom / 8);
        const options = { size: 1.25, high: bottom / 8 * 0.99, deep: 0.45, color: stone, layer: r };
        for (const way of [-1, 1]) {
          b.row([middle - half - 0.2, y, way * half], [middle + half + 0.2, y, way * half], options);
          b.row([middle + way * half, y, half - 0.25], [middle + way * half, y, 0.25 - half], options);
        }
      }
      b.row([middle, bottom + 0.06, half + 0.35], [middle, bottom + 0.06, -half - 0.35], { size: 1, high: 0.18, deep: 2.9, color: stone, layer: 8 });
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.post([middle + x, z], bottom + 0.15, top, { wide: 0.32, color: stone, layer: 9, size: 0.9, burns: false });
      b.add('box', [middle, top - 0.12, 0], [0.16, 0.16, 2], COLORS.beam, { layer: 10, burns: true });
      b.add('log', [middle, top - 0.62, 0], [0.66, 0.72, 0.66], '#e0a92e', { layer: 10 });
      b.add('log', [middle, top - 1, 0], [0.92, 0.16, 0.92], '#c98f1f', { layer: 10 });
      [2.9, 2, 1.1].forEach((wide, r) => {
        for (const x of [-1, 1]) for (const z of [-1, 1]) {
          b.add('box', [middle + (x * wide) / 4, top + 0.35 + r * 0.68, (z * wide) / 4], [wide / 2, 0.68, wide / 2], roof, { layer: 11 + r, burns: true, matter: 'tiles' });
        }
      });
      b.add('log', [middle, top + 2.25, 0], [0.22, 0.6, 0.22], '#e0a92e', { layer: 14 });
    },
  },
  ruinedTower: { // tall: rows of stone on its best side. ruin: the angle where it broke, and how many rows are gone there
    width: 5.6, depth: 5.6, reach: 4, height: 10,
    build(b, { tall, ruin: [side, gone], flag }) {
      const count = 13;
      const heightAt = (angle) => tall - (gone * (1 + Math.cos(angle - side))) / 2 + Math.sin(angle * 5) * 0.5;
      for (let r = 0; r < tall + 1; r++) {
        b.ring(2.5 - Math.min(r, 3) * 0.06, (r + 0.5) * 0.85, count, {
          high: 0.84, deep: 0.62, layer: r, begin: (r % 2) / 2, color: COLORS.stone,
          at: (angle, i) => {
            const left = heightAt(angle) - r;
            if (left <= 0 || (r < 3 && i === 0)) return null; // the way in has no door any more
            if (r === 5 && i % 4 === 2 && left > 2) return { color: '#4a5260' };
            return left < 1.2 && b.random() < 0.6 ? { color: COLORS.moss } : {};
          },
        });
      }
      b.add('box', [0, 0.85 * 3 - 0.12, 2.4], [1.7, 0.34, 0.75], COLORS.stone, { layer: 2 });
      // Ivy climbs the side that still stands
      for (const turn of [0.5, 2.6]) {
        const from = side + Math.PI + turn;
        const at = (along, up, out) => [Math.sin(from + along / 2.6) * (2.72 + out), up, Math.cos(from + along / 2.6) * (2.72 + out)];
        b.vine(at, { high: Math.min(4.6, tall * 0.55), count: 14, greens: IVY });
      }
      if (!flag) return;
      // An old flag still hangs from the highest side
      const [x, z] = [-Math.sin(side) * 2.3, -Math.cos(side) * 2.3];
      const top = Math.floor(heightAt(side + Math.PI)) * 0.85;
      b.post([x, z], top, top + 3, { shape: 'log', wide: 0.14, layer: Math.floor(tall), size: 1 });
      for (let i = 0; i < 3; i++) b.add('box', [x + 0.38 + i * 0.52, top + 2.5 - i * 0.1, z], [0.52, 0.9 - i * 0.22, 0.05], flag,
        { layer: Math.floor(tall) + 2, burns: true, matter: 'plain', lives: { part: 'flag', n: i, hinge: [x, top, z], axis: [0, 1, 0], hangs: true } });
    },
  },
  gate: { // two square towers, and an arch between them
    width: 8.6, depth: 2.6, reach: 5.2, height: 7.4,
    build(b) {
      const high = 0.85;
      const [half, gap] = [1.1, 3];
      for (const [way, tall] of [[-1, 8], [1, 5.6]]) {
        const middle = way * (gap / 2 + half + 0.2);
        for (let r = 0; r < tall; r++) {
          const y = (r + 0.5) * high;
          const options = { size: 1.25, high: high * 0.99, deep: 0.5, color: r + 1 >= tall ? COLORS.moss : COLORS.stone, layer: r };
          for (const z of [-half, half]) b.row([middle - half - 0.2, y, z], [middle + half + 0.2, y, z], options);
          for (const x of [-half, half]) b.row([middle + x, y, half - 0.25], [middle + x, y, 0.25 - half], { ...options, size: 1.8 });
        }
        if (way < 0) for (const x of [-1, 0, 1]) for (const z of [-half, half]) b.add('box', [middle + x, 8.25 * high, z], [0.55, 0.6, 0.55], COLORS.stone, { layer: 8 });
      }
      // The arch: three stones leaning against each other, and a wall on top
      for (const way of [-1, 1]) b.add('box', [way * 1.02, 3.5, 0], [1.15, 0.6, 1.5], COLORS.stone, { turn: [0, 0, -way * 0.5], layer: 4 });
      b.add('box', [0, 3.78, 0], [1.2, 0.62, 1.55], COLORS.stone, { layer: 4 });
      b.row([-1.6, 4.45, 0], [1.6, 4.45, 0], { size: 1.05, high: 0.75, deep: 1.4, color: COLORS.stone, layer: 5 });
      b.row([-1.6, 5.1, 0], [0.6, 5.1, 0], { size: 1.05, high: 0.55, deep: 1.2, color: COLORS.moss, layer: 6 });
      b.vine((along, up, out) => [-3.9 + along, up, 1.38 + out], { high: 5, count: 14, greens: IVY });
      b.vine((along, up, out) => [3.9 - along, up, 1.38 + out], { high: 3.6, wide: 1.6, greens: IVY });
      // What is left of the iron and wood in it
      for (const x of [-1.05, -0.35, 0.35]) b.post([x, 0], 2.1 + Math.abs(x) * 0.3, 3.5, { wide: 0.12, color: '#4a4f57', layer: 5, burns: false });
      for (const x of [-1.05, 0.35]) b.post([x + (x > 0 ? 1.05 : 0), 0.95], 0, 2.4, { wide: 0.26, layer: 0 });
    },
  },
  hall: { // where they ate; its roof is long gone
    width: 10, depth: 6.4, door: [5, 0], reach: 7, height: 5,
    build(b, { width, depth }) {
      const [w, d] = [width / 2, depth / 2];
      const windows = (share) => (Math.abs(((share * 4) % 1) - 0.5) < 0.17 ? -2.2 : 0);
      b.ruin([-w, d], [w, d], { rows: 6, heightAt: (s) => 4.6 - s * 1.8 + windows(s) });
      b.ruin([w, -d], [-w, -d], { rows: 6, heightAt: (s) => 3.2 + s * 1.8 + windows(s) });
      b.ruin([-w, -d + 0.6], [-w, d - 0.6], { rows: 7, heightAt: (s) => 6.4 - Math.abs(s - 0.5) * 3 });
      for (const way of [-1, 1]) b.ruin([w, way * (d - 0.6)], [w, way * 1.1], { rows: 4, heightAt: () => 2.4 });
      for (const [x, z, high] of [[-2, -1.4, 3.6], [-2, 1.4, 4], [1.6, -1.4, 2.2], [1.6, 1.4, 3.1]]) {
        b.add('box', [x, 0.15, z], [0.9, 0.3, 0.9], COLORS.stone, { layer: 0 });
        b.post([x, z], 0.3, high, { shape: 'log', wide: 0.62, color: COLORS.stone, layer: 0, burns: false });
      }
      b.vine((along, up, out) => [-w + along, up, d + 0.36 + out], { high: 3.6, wide: 2.6, count: 14, greens: IVY });
      // A long table, and beams of the roof on the floor
      b.row([-3.6, 0.72, 0], [0.6, 0.72, 0], { size: 1.05, high: 0.12, deep: 0.95, color: COLORS.boards, layer: 1, burns: true });
      for (const x of [-3.3, -1.5, 0.3]) b.add('box', [x, 0.33, 0], [0.16, 0.66, 0.8], COLORS.beam, { layer: 0, burns: true });
      b.row([2.5, 0.15, -2.2], [3.4, 2.1, 2.2], { size: 1.2, high: 0.26, deep: 0.26, color: COLORS.beam, layer: 0, burns: true });
    },
  },
};
