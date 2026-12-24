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
  inn: { width: 9, depth: 5.8, reach: 7, height: 10, build: plain },
  cornerHouse: { width: 6.4, depth: 5.2, reach: 6, height: 10.4, build: plain },
  gableHouse: { width: 4.6, depth: 6, reach: 5, height: 10.4, build: plain },
  jettyHouse: { width: 6, depth: 5, reach: 5.6, height: 9.4, build: plain },
  pottery: { width: 5.6, depth: 4.4, reach: 5.4, height: 6, build: plain },
  candleShop: { width: 5.2, depth: 4.4, reach: 5, height: 6.4, build: plain },
  marketHall: { width: 7.8, depth: 5.2, reach: 6.4, height: 9.6, build: plain },
  bakery: { width: 6.2, depth: 4.8, reach: 6.4, height: 8, build: plain },
  smithy: { width: 6.2, depth: 5, reach: 5.8, height: 6.6, build: plain },
  mill: { width: 5.4, depth: 4.6, reach: 5.2, height: 9, build: plain },
  weaver: { width: 6, depth: 4.6, reach: 5.6, height: 7, build: plain },
};
