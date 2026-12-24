// The houses of the town at the canal. Like KINDS in buildings.js, and made with the same parts.
import { COLORS } from './building-parts.js';

const IRON = '#3f434c';
const GOLD = '#e0a92e';
const CREAM = ['#f6ead0', '#f1e3c4', '#faf0da'];
const QUARTER = Math.PI / 2;

// The clock faces: how high their middle is, and how far from the middle of the tower
const FACE = { y: 14.5, out: 2.42 };
const TOWER_AXES = { bell: { at: [0, 19.1, 0], axis: [1, 0, 0] } };
for (let i = 0; i < 4; i++) for (const hand of ['hour', 'minute']) {
  const axis = [Math.sin(i * QUARTER), 0, Math.cos(i * QUARTER)];
  TOWER_AXES[`${hand}${i}`] = { at: [axis[0] * FACE.out, FACE.y, axis[2] * FACE.out], axis };
}

// A square of stones, one row high
function square(b, half, y, count, { high, deep, ...own }) {
  for (let side = 0; side < 4; side++) {
    const [sin, cos] = [Math.sin(side * QUARTER), Math.cos(side * QUARTER)];
    const long = (half * 2) / count;
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) * long - half + deep / 2;
      const { color, ...rest } = { ...own, ...own.at?.(side, i) };
      b.add('box', [cos * along + sin * half, y, -sin * along + cos * half], [long * 0.995, high * 0.995, deep], color, { turn: [0, side * QUARTER, 0], ...rest });
    }
  }
}

function clockFace(b, side, layer) {
  const angle = side * QUARTER;
  const put = (right, up, out, size, color, { tilt = 0, ...own } = {}) => b.add('box',
    [Math.cos(angle) * right + Math.sin(angle) * (FACE.out + out), FACE.y + up, -Math.sin(angle) * right + Math.cos(angle) * (FACE.out + out)],
    size, color, { turn: [0, angle, tilt, 'YXZ'], layer, ...own });
  for (const tilt of [0, Math.PI / 4]) put(0, 0, 0.02 + tilt * 0.02, [2.3, 2.3, 0.1], '#fff0cf', { tilt, isWindow: true });
  for (let i = 0; i < 8; i++) {
    const at = (i / 8) * Math.PI * 2;
    put(Math.sin(at) * 1.42, Math.cos(at) * 1.42, 0.08, [1.2, 0.36, 0.26], i % 2 ? COLORS.frame : '#d9b25a', { tilt: -at, matter: 'stone' });
  }
  for (let i = 0; i < 4; i++) {
    const at = i * QUARTER;
    put(Math.sin(at) * 1.04, Math.cos(at) * 1.04, 0.12, [0.11, 0.3, 0.05], IRON, { tilt: -at });
  }
  put(0, 0.3, 0.17, [0.17, 0.84, 0.05], '#2d3350', { moves: `hour${side}` });
  put(0, 0.46, 0.24, [0.1, 1.22, 0.05], '#2d3350', { moves: `minute${side}` });
  put(0, 0, 0.25, [0.22, 0.22, 0.1], GOLD);
}

// Two floors are two rings of walls; between them lies a band of beams.
const FLOOR = 2.7;
function band(b, width, depth, y, layer, { color = COLORS.beam, high = 0.24, deep = 0.3 } = {}) {
  const [w, d] = [width / 2, depth / 2];
  for (const [x0, z0, x1, z1] of [[-w, d, w, d], [w, d, w, -d], [w, -d, -w, -d], [-w, -d, -w, d]]) {
    b.row([x0, y, z0], [x1, y, z1], { size: 1.7, high, deep, color, layer, burns: color === COLORS.beam });
  }
}

// Crossed beams on the front or the back, between two posts
function cross(b, x, y, z, wide, high, layer) {
  const long = Math.hypot(wide, high);
  for (const way of [-1, 1]) b.add('box', [x, y, z + (way * Math.sign(z)) * 0.01], [long, 0.15, 0.1], COLORS.beam, { turn: [0, 0, way * Math.atan2(high, wide)], layer, burns: true });
}

// A window with its own small roof, looking to the front out of a big one
function dormer(b, x, y, z, roof, layer) {
  b.add('box', [x, y, z - 0.45], [1.05, 1, 1.1], COLORS.plaster, { layer, burns: true });
  b.add('box', [x, y + 0.02, z + 0.13], [0.72, 0.66, 0.08], COLORS.window, { layer, isWindow: true });
  b.add('box', [x, y - 0.4, z + 0.16], [0.95, 0.1, 0.16], COLORS.beam, { layer, burns: true });
  for (const way of [-1, 1]) b.add('box', [x + way * 0.36, y + 0.72, z - 0.35], [0.95, 0.14, 1.5], roof, { turn: [0, 0, -way * 0.72], layer: layer + 1, burns: true, matter: 'tiles' });
}

function awning(b, { x = 0, z, y, wide, deep, color, layer }) {
  const count = Math.round(wide / 0.5);
  for (let i = 0; i < count; i++) {
    b.add('box', [x + ((i + 0.5) / count - 0.5) * wide, y - 0.18, z + deep / 2], [wide / count, 0.06, deep * 1.06], i % 2 ? '#fbf3e2' : color, { turn: [0.34, 0, 0], layer, burns: true, matter: 'plain' });
  }
}

function plain(b, { roof, width, depth }) {
  b.walls({ width, depth, rows: 5, size: 1.3, color: COLORS.plaster, burns: true, doors: [{ side: 0, at: 1 }] });
  b.roof({ width, depth, from: 4.5, rise: 2.6, color: roof, layer: 6, gable: COLORS.plaster, size: 1.3 });
}

export const TOWN_KINDS = {
  clockTower: { // axes: what turns, see clock.js
    width: 5, depth: 5, reach: 4.6, height: 26, motion: 'telling', axes: TOWER_AXES,
    build(b, { roof }) {
      const door = (side, i) => side === 0 && i === 1;
      for (let r = 0; r < 4; r++) {
        square(b, 2.35 - r * 0.04, 0.45 + r * 0.9, 3, { high: 0.9, deep: 0.6, color: COLORS.stone, layer: r,
          at: (side, i) => (door(side, i) && r < 2 ? { color: COLORS.door, burns: true, matter: 'wood' } : {}) });
      }
      for (const way of [-1, 1]) b.add('box', [way * 0.86, 0.95, 2.62], [0.24, 1.9, 0.26], COLORS.frame, { layer: 0 });
      b.add('box', [0, 1.98, 2.62], [2.1, 0.26, 0.34], COLORS.frame, { layer: 1 });
      square(b, 2.36, 3.7, 3, { high: 0.24, deep: 0.8, color: COLORS.frame, layer: 4 });
      for (let r = 0; r < 6; r++) square(b, 1.95, 4.57 + r * 1.5, 3, { high: 1.5, deep: 0.5, color: COLORS.plaster, layer: 5 + r }); // the tall white part
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.post([x * 1.96, z * 1.96], 3.82, 12.73, { wide: 0.46, color: COLORS.frame, layer: 5, size: 1.5, burns: false });
      for (let side = 0; side < 4; side++) for (const y of [6.3, 10]) {
        const [sin, cos] = [Math.sin(side * QUARTER), Math.cos(side * QUARTER)];
        const layer = y > 8 ? 9 : 6;
        b.add('box', [sin * 2.24, y, cos * 2.24], [1.02, 1.5, 0.14], COLORS.frame, { turn: [0, side * QUARTER, 0], layer });
        b.add('box', [sin * 2.3, y, cos * 2.3], [0.62, 1.1, 0.1], COLORS.window, { turn: [0, side * QUARTER, 0], layer, isWindow: true });
      }
      square(b, 2.16, 12.88, 3, { high: 0.3, deep: 0.9, color: COLORS.frame, layer: 12 });
      for (let r = 0; r < 2; r++) square(b, 2.16, 13.78 + r * 1.5, 3, { high: 1.5, deep: 0.5, color: CREAM, matter: 'plaster', layer: 13 + r });
      for (let side = 0; side < 4; side++) clockFace(b, side, 14);
      square(b, 2.24, 16.66, 3, { high: 0.3, deep: 1, color: COLORS.frame, layer: 15 });
      for (let i = 0; i < 3; i++) b.add('box', [(i - 1) * 1.25, 16.7, 0], [1.24, 0.2, 2.6], COLORS.boards, { layer: 15, burns: true });
      // The open room with the bell
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.post([x * 1.95, z * 1.95], 16.8, 19.2, { wide: 0.5, color: COLORS.frame, layer: 16, size: 1.2, burns: false });
      for (const way of [-1, 1]) {
        b.row([-1.7, 17.45, way * 2], [1.7, 17.45, way * 2], { size: 1.7, high: 0.14, deep: 0.16, color: COLORS.beam, layer: 16, burns: true });
        b.row([way * 2, 17.45, 1.7], [way * 2, 17.45, -1.7], { size: 1.7, high: 0.14, deep: 0.16, color: COLORS.beam, layer: 16, burns: true });
      }
      b.row([-1.9, 19.1, 0], [1.9, 19.1, 0], { size: 1.9, high: 0.22, deep: 0.22, color: COLORS.beam, layer: 17, burns: true });
      const swings = { layer: 17, moves: 'bell' };
      b.add('log', [0, 18.62, 0], [0.62, 0.66, 0.62], GOLD, swings);
      b.add('log', [0, 18.2, 0], [0.9, 0.26, 0.9], '#c98f1f', swings);
      b.add('log', [0, 17.98, 0], [0.18, 0.3, 0.18], IRON, swings);
      square(b, 2.24, 19.34, 3, { high: 0.3, deep: 0.7, color: COLORS.frame, layer: 18 });
      const { top } = b.spire(2.95, 19.45, [0.85, 1.1, 1.15, 1.05, 0.9], { count: 8, color: roof, layer: 19 });
      b.add('log', [0, top + 0.02, 0], [1.05, 0.5, 1.05], roof, { layer: 24, burns: true, matter: 'tiles' });
      b.add('log', [0, top + 0.5, 0], [0.3, 0.7, 0.3], GOLD, { layer: 24 });
      b.add('box', [0.3, top + 0.95, 0], [0.8, 0.34, 0.05], GOLD, { layer: 24, waves: 0.3 });
    },
  },
  inn: { // the widest house, with a balcony along its front
    width: 9, depth: 5.8, reach: 7, height: 10, smokes: true,
    build(b, { roof, width, depth }) {
      b.walls({ width: width - 0.3, depth: depth - 0.3, rows: 3, size: 1.45, color: COLORS.stone, thick: 0.5, frame: COLORS.frame,
        doors: [{ side: 0, at: 3 }], windows: [{ side: 0, at: 1 }, { side: 0, at: 4 }, { side: 2, at: 1 }, { side: 2, at: 4 }, { side: 1, at: 1 }] });
      band(b, width, depth, 2.84, 3);
      const up = 2.96;
      b.walls({ width, depth, from: up, rows: 3, size: 1.5, color: CREAM, burns: true, matter: 'plaster', layer: 4, shutters: '#3f7f6a',
        doors: [{ side: 0, at: 2 }], windows: [{ side: 0, at: 0 }, { side: 0, at: 4 }, { side: 0, at: 5 }, { side: 2, at: 1 }, { side: 2, at: 4 }, { side: 1, at: 2 }, { side: 3, at: 1 }] });
      b.timber({ width, depth, from: up, rows: 3, layer: 4, every: 3 });
      b.roof({ width, depth, from: up + FLOOR, rise: 3, rows: 4, size: 1.4, color: roof, layer: 8, gable: CREAM, sag: 0.16, over: 0.6 });
      for (const x of [-2.4, 2.4]) dormer(b, x, up + 3.65, 2.2, roof, 9);
      b.chimney([3.2, -1], 6.6, 9.6, { layer: 10, wide: 0.9 });
      // The balcony stands on posts
      const out = depth / 2 + 1.25;
      b.row([-4.2, up - 0.06, out - 0.55], [4.2, up - 0.06, out - 0.55], { size: 1.2, high: 0.14, deep: 1.4, color: COLORS.boards, layer: 3, burns: true });
      for (const x of [-4.1, -1.45, 1.45, 4.1]) {
        b.post([x, out], 0, up - 0.14, { wide: 0.2, size: 1.4 });
        b.post([x, out], up, up + 1, { wide: 0.13, layer: 4 });
      }
      b.row([-4.1, up + 0.96, out], [4.1, up + 0.96, out], { size: 1.65, high: 0.12, deep: 0.16, color: COLORS.beam, layer: 4, burns: true });
      b.row([-4.1, up + 0.46, out], [4.1, up + 0.46, out], { size: 1.65, high: 0.5, deep: 0.06, color: '#3f7f6a', layer: 4, burns: true });
      for (const way of [-1, 1]) b.add('box', [way * 4.1, up + 0.96, out - 0.6], [0.12, 0.12, 1.2], COLORS.beam, { layer: 4, burns: true });
    },
  },
  cornerHouse: { // with a round tower at one corner of its front
    width: 6.4, depth: 5.2, reach: 6.6, height: 10.8,
    build(b, { roof, width, depth, plaster = COLORS.plaster, shutters = '#a8503a' }) {
      b.walls({ width, depth, rows: 3, size: 1.3, color: COLORS.stone, thick: 0.44, frame: COLORS.frame,
        doors: [{ side: 0, at: 2 }], windows: [{ side: 0, at: 0 }, { side: 2, at: 1 }, { side: 2, at: 3 }, { side: 3, at: 2 }] });
      band(b, width, depth, 2.82, 3, { color: COLORS.frame, deep: 0.56 });
      b.walls({ width, depth, from: 2.94, rows: 2, size: 1.3, color: plaster, burns: true, matter: 'plaster', layer: 4, shutters, windowRow: 0,
        windows: [{ side: 0, at: 0 }, { side: 0, at: 2 }, { side: 2, at: 1 }, { side: 2, at: 3 }, { side: 3, at: 1 }] });
      b.roof({ width, depth, from: 4.74, rise: 2.9, rows: 4, size: 1.35, color: roof, layer: 7, gable: plaster, sag: 0.08 });
      b.chimney([-width / 2 + 1.2, -1], 6, 8.2, { layer: 9 });
      const [cx, cz] = [width / 2 - 0.25, depth / 2 - 0.25];
      const ringAt = (y, high, layer, own) => {
        const count = 8;
        for (let i = 0; i < count; i++) {
          const angle = ((i + 0.5) / count) * Math.PI * 2;
          const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
          if (sin < -0.3 && cos < -0.3) continue; // inside the house
          const { color, ...rest } = own;
          b.add('box', [cx + sin * 1.3, y, cz + cos * 1.3], [1.1, high, 0.4], color, { turn: [0, angle, 0], layer, ...rest });
        }
      };
      for (let r = 0; r < 6; r++) {
        ringAt(0.6 + r * 1.18, 1.175, [0, 1, 2, 4, 5, 7][r], r < 2 ? { color: COLORS.stone } : { color: plaster, matter: 'plaster' });
      }
      for (const [y, layer] of [[3, 2], [5.4, 5]]) for (const angle of [Math.PI / 8, (Math.PI * 5) / 8]) {
        const at = (out) => [cx + Math.sin(angle) * out, y, cz + Math.cos(angle) * out];
        b.add('box', at(1.48), [0.82, 1.12, 0.14], COLORS.frame, { turn: [0, angle, 0], layer });
        b.add('box', at(1.54), [0.52, 0.8, 0.1], COLORS.window, { turn: [0, angle, 0], layer, isWindow: true });
      }
      ringAt(7.15, 0.2, 8, { color: COLORS.frame });
      // Its pointed roof
      let [radius, y] = [1.95, 7.2];
      for (const [r, rise] of [1, 1.05, 0.95].entries()) {
        const inner = radius * 0.62;
        const paint = b.pick(roof);
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const out = (radius + inner) / 2;
          b.add('tile', [cx + Math.sin(angle) * out, y + rise / 2, cz + Math.cos(angle) * out], [2 * Math.tan(Math.PI / 8) * radius * 1.05, 0.18, Math.hypot(rise, radius - inner) * 1.06], paint,
            { turn: [Math.atan2(rise, radius - inner), angle, 0, 'YXZ'], layer: 9 + r, burns: true, matter: 'tiles' });
        }
        [radius, y] = [inner, y + rise];
      }
      b.add('log', [cx, y + 0.05, cz], [0.7, 0.4, 0.7], roof, { layer: 12, burns: true, matter: 'tiles' });
      b.add('log', [cx, y + 0.4, cz], [0.16, 0.5, 0.16], GOLD, { layer: 12 });
    },
  },
  gableHouse: { // narrow and high; its front, to +x, goes up in steps
    width: 6, depth: 4.6, door: [3, 0], reach: 5, height: 10.4,
    build(b, { roof, width, depth, plaster = COLORS.plaster, trim = COLORS.frame, shutters }) {
      const size = 1.45;
      b.walls({ width, depth, rows: 3, size, color: plaster, matter: 'plaster', burns: true, frame: trim, shutters,
        doors: [{ side: 1, at: 1 }], windows: [{ side: 1, at: 2 }, { side: 0, at: 1 }, { side: 2, at: 2 }, { side: 3, at: 1 }] });
      band(b, width, depth, 2.8, 3, { color: trim, high: 0.2, deep: 0.5 });
      b.walls({ width, depth, from: 2.9, rows: 3, size, color: plaster, matter: 'plaster', burns: true, layer: 4, frame: trim, shutters,
        windows: [{ side: 1, at: 0 }, { side: 1, at: 2 }, { side: 0, at: 0 }, { side: 0, at: 2 }, { side: 2, at: 1 }, { side: 3, at: 1 }] });
      b.roof({ width: width - 0.5, depth, from: 5.6, rise: 3, rows: 4, size: 1.35, over: 0.35, end: 0.05, color: roof, layer: 8, sag: 0 });
      // The gables: each row is narrower, with a light stone on both of its ends
      for (const way of [-1, 1]) for (let r = 0; r < 4; r++) {
        const half = depth / 2 + 0.1 - r * 0.58;
        const y = 6 + r * 0.86;
        const x = way * (width / 2 - 0.05);
        const isWindowRow = way > 0 && r === 1;
        b.row([x, y, half - 0.45], [x, y, 0.45 - half], { size: 1.35, high: 0.85, deep: 0.4, color: plaster, matter: 'plaster', layer: 8 + r,
          at: (share) => (isWindowRow && Math.abs(share - 0.5) < 0.2 ? { color: COLORS.window, isWindow: true, matter: 'plain' } : {}) });
        for (const end of [-1, 1]) {
          b.add('box', [x, y, end * (half - 0.2)], [0.5, 0.85, 0.5], trim, { layer: 8 + r, matter: 'stone' });
          b.add('box', [x, y + 0.47, end * (half - 0.24)], [0.62, 0.12, 0.66], COLORS.stone, { layer: 8 + r });
        }
      }
      b.add('box', [width / 2 - 0.05, 9.7, 0], [0.5, 0.7, 0.8], trim, { layer: 12, matter: 'stone' });
      b.add('box', [-width / 2 + 0.05, 9.7, 0], [0.5, 0.7, 0.8], trim, { layer: 12, matter: 'stone' });
      b.add('box', [width / 2 + 0.55, 7.95, 0], [1.1, 0.16, 0.16], COLORS.beam, { layer: 10, burns: true }); // to pull up goods
      b.add('box', [width / 2 + 0.95, 7.55, 0], [0.05, 0.7, 0.05], '#d9c79a', { layer: 10 });
      b.chimney([-1.4, 0.7], 7, 9.6, { layer: 10, wide: 0.6 });
    },
  },
  jettyHouse: { // the upper floor stands out on all sides, on brackets
    width: 6, depth: 5.2, reach: 5.6, height: 9.6,
    build(b, { roof, width, depth, plaster = COLORS.plaster, stone = COLORS.stone, shutters = '#4f7a8f' }) {
      const [w, d] = [width - 1.1, depth - 1.1];
      b.walls({ width: w, depth: d, rows: 3, size: 1.25, color: stone, thick: 0.44, frame: COLORS.frame,
        doors: [{ side: 0, at: 1 }], windows: [{ side: 0, at: 3 }, { side: 2, at: 1 }, { side: 1, at: 1 }, { side: 3, at: 1 }] });
      for (const way of [-1, 1]) for (const x of [-2.2, 0, 2.2]) {
        b.add('box', [x, 2.45, way * (d / 2 + 0.42)], [0.2, 0.2, 0.95], COLORS.beam, { turn: [way * -0.75, 0, 0], layer: 2, burns: true });
      }
      for (const way of [-1, 1]) for (const z of [-1.7, 1.7]) {
        b.add('box', [way * (w / 2 + 0.42), 2.45, z], [0.95, 0.2, 0.2], COLORS.beam, { turn: [0, 0, way * 0.75], layer: 2, burns: true });
      }
      for (let i = 0; i < 5; i++) b.add('box', [(i - 2) * (width / 5), 2.8, 0], [width / 5 - 0.01, 0.16, depth], COLORS.boards, { layer: 3, burns: true });
      band(b, width, depth, 2.8, 3);
      const up = 2.92;
      b.walls({ width, depth, from: up, rows: 3, size: 1.25, color: plaster, burns: true, matter: 'plaster', layer: 4, shutters,
        windows: [{ side: 0, at: 1 }, { side: 0, at: 3 }, { side: 2, at: 2 }, { side: 1, at: 2 }, { side: 3, at: 1 }] });
      b.timber({ width, depth, from: up, rows: 3, layer: 4, every: 2.6, wide: 0.2 });
      for (const way of [-1, 1]) for (const x of [-width / 2 + 0.6, width / 2 - 0.6]) cross(b, x, up + 0.45, way * (depth / 2 + 0.2), 1, 0.8, 4);
      b.roof({ width, depth, from: up + FLOOR, rise: 3.1, rows: 4, size: 1.3, color: roof, layer: 8, gable: plaster, over: 0.5, end: 0.5, sag: 0.14 });
      b.chimney([1.5, -1], 6.9, 9.3, { layer: 10 });
    },
  },
  pottery: { width: 5.6, depth: 4.4, reach: 5.4, height: 6, build: plain },
  candleShop: { width: 5.2, depth: 4.4, reach: 5, height: 6.4, build: plain },
  marketHall: { width: 7.8, depth: 5.2, reach: 6.4, height: 9.6, build: plain },
  bakery: { width: 6.2, depth: 4.8, reach: 6.4, height: 8, build: plain },
  smithy: { width: 6.2, depth: 5, reach: 5.8, height: 6.6, build: plain },
  mill: { width: 5.4, depth: 4.6, reach: 5.2, height: 9, build: plain },
  weaver: { width: 6, depth: 4.6, reach: 5.6, height: 7, build: plain },
};
