// What stands in the streets of the town. Like THINGS in things.js.
import { COLORS } from './building-parts.js';
import { cropShapes } from './crop-shapes.js';

const PAVING = ['#e2d8c0', '#d6ccb4', '#eae0c9', '#cbc3b0', '#ddd2b2', '#bcc49a']; // the last one with moss

const PADDLES = 12;
const IRON = '#4a4f57';
const WATER = '#5fb6dc';

// What a sign shows, on both of its sides: [shape, x, y, wide, high, deep, colour, turn]
const PICTURES = {
  mug: [['log', -0.06, 0, 0.34, 0.42, 0.34, '#d9a441', 0], ['log', -0.06, 0.25, 0.38, 0.12, 0.38, '#fff6e0', 0], ['box', 0.19, 0.02, 0.1, 0.24, 0.1, '#d9a441', 0]],
  bread: [['log', 0, 0, 0.3, 0.68, 0.3, '#d99a4e', 1.35], ['box', -0.12, 0.05, 0.06, 0.24, 0.33, '#f0c88a', 0.5], ['box', 0.1, 0.05, 0.06, 0.24, 0.33, '#f0c88a', 0.5]],
  hammer: [['box', 0, -0.08, 0.09, 0.56, 0.24, '#9c6a42', 0], ['box', 0, 0.2, 0.48, 0.18, 0.28, '#5a606b', 0]],
  pot: [['log', 0, -0.06, 0.44, 0.4, 0.34, '#c8663c', 0], ['log', 0, 0.2, 0.28, 0.12, 0.3, '#e08a5a', 0]],
  candle: [['log', 0, -0.06, 0.16, 0.42, 0.26, '#fff6e0', 0], ['box', 0, 0.24, 0.1, 0.16, 0.26, '#ff9a3a', Math.PI / 4]],
  yarn: [['log', 0, 0, 0.36, 0.34, 0.36, '#8a5bc4', 0], ['log', 0, 0.21, 0.42, 0.08, 0.32, '#e0a63a', 0], ['log', 0, -0.21, 0.42, 0.08, 0.32, '#e0a63a', 0]],
};

export const TOWN_THINGS = {
  waterWheel: { // x runs along the water. axes: what turns, see clock.js
    reach: 2.6, height: 2.4, motion: 'wheeling', isOnWater: true, above: 1.35, axes: { wheel: { at: [0, 0, 0], axis: [0, 0, 1] } },
    build(b) {
      const own = { layer: 2, burns: true, moves: 'wheel' };
      const put = (angle, out, z, size, color, more) => b.add('box', [Math.cos(angle) * out, Math.sin(angle) * out, z], size, color, { ...own, turn: [0, 0, angle], ...more });
      b.add('log', [0, 0, 0], [0.5, 1.5, 0.5], COLORS.logs, { ...own, turn: [Math.PI / 2, 0, 0], layer: 1 });
      for (let i = 0; i < PADDLES; i++) {
        const angle = (i / PADDLES) * Math.PI * 2;
        for (const z of [-0.5, 0.5]) put(angle + Math.PI / PADDLES, 1.62, z, [0.22, 0.86, 0.12], COLORS.beam, { layer: 3 });
        put(angle, 1.62, 0, [0.62, 0.1, 0.96], COLORS.boards, { layer: 4 });
        if (i % 2 === 0) for (const z of [-0.5, 0.5]) put(angle, 0.82, z, [1.3, 0.13, 0.11], COLORS.beam);
      }
      b.add('log', [0, 0, -0.95], [0.26, 1.1, 0.26], '#4a4f57', { turn: [Math.PI / 2, 0, 0], layer: 1 }); // the axle into the mill
      b.add('log', [0, 0, 0.85], [0.26, 0.5, 0.26], '#4a4f57', { turn: [Math.PI / 2, 0, 0], layer: 1 });
      // Two legs in the water carry its other end
      for (const way of [-1, 1]) {
        b.add('box', [way * 0.38, -1, 1.05], [0.2, 2.3, 0.2], COLORS.beam, { turn: [0, 0, way * 0.32], layer: 0, burns: true });
      }
      b.add('box', [0, -0.14, 1.05], [0.6, 0.2, 0.3], COLORS.beam, { layer: 0, burns: true });
    },
  },
  paving: { // stones: { x, y, z, wide, deep, turn, isStep }, from the middle of this thing
    reach: 7, height: 0.5,
    build(b, { stones }) {
      for (const { x, y, z, wide, deep, turn, isStep } of stones) {
        const high = isStep ? 0.42 : 0.2;
        b.add('box', [x, y + 0.07 - high / 2 + (b.random() - 0.5) * 0.045, z], [wide * (0.94 + b.random() * 0.08), high, deep * (0.94 + b.random() * 0.08)], PAVING,
          { turn: [turn[0], turn[1] + (b.random() - 0.5) * 0.09, turn[2], 'YXZ'], layer: 0, matter: 'stone' });
      }
    },
  },
  fountain: { // two basins; the falling water is made of drops, see clock.js. spout: where it comes out
    width: 4.2, depth: 4.2, reach: 2.4, height: 3.4, motion: 'springing', axes: {}, spout: 2.95,
    build(b) {
      for (let r = 0; r < 2; r++) b.ring(1.9, 0.2 + r * 0.32, 12, { high: 0.33, deep: 0.36, color: COLORS.stone, begin: r / 2, layer: r });
      b.ring(1.92, 0.74, 12, { high: 0.14, deep: 0.56, color: COLORS.frame, layer: 2 });
      b.add('log', [0, 0.3, 0], [3.5, 0.5, 3.5], WATER, { layer: 0, matter: 'plain' });
      for (const [x, z, long] of [[1, 0.5, 0.6], [-0.9, 0.8, 0.5], [0.3, -1.2, 0.7], [-1.1, -0.6, 0.4], [0.9, -0.8, 0.4]]) {
        b.add('box', [x, 0.56, z], [long, 0.02, 0.07], '#e2f7ff', { turn: [0, z * 4, 0], layer: 0, matter: 'plain' });
      }
      b.add('log', [0, 0.65, 0], [0.8, 0.5, 0.8], COLORS.frame, { layer: 0, matter: 'rock' });
      b.add('log', [0, 1.2, 0], [0.46, 0.8, 0.46], COLORS.frame, { layer: 1, matter: 'rock' });
      b.add('log', [0, 1.7, 0], [1, 0.3, 1], COLORS.stone, { turn: [Math.PI, 0, 0], layer: 2 });
      b.ring(0.84, 1.95, 8, { high: 0.26, deep: 0.24, color: COLORS.frame, layer: 3 });
      b.add('log', [0, 1.92, 0], [1.46, 0.2, 1.46], WATER, { layer: 3, matter: 'plain' });
      b.add('log', [0, 2.3, 0], [0.26, 0.7, 0.26], COLORS.frame, { layer: 4, matter: 'rock' });
      b.add('log', [0, 2.72, 0], [0.42, 0.2, 0.42], '#e0a92e', { layer: 5 });
      // Thin water runs over the rim of the upper basin
      for (let i = 0; i < 8; i++) {
        const angle = ((i + 0.5) / 8) * Math.PI * 2;
        b.add('box', [Math.sin(angle) * 1.05, 1.32, Math.cos(angle) * 1.05], [0.2, 1.5, 0.05], '#bfe9fa', { turn: [-0.1, angle, 0, 'YXZ'], layer: 3, matter: 'plain' });
      }
    },
  },
  sign: { // a board on an arm; picture: see PICTURES
    reach: 1.4, height: 3.1, motion: 'hanging', axes: { board: { at: [0.72, 2.66, 0], axis: [1, 0, 0] } },
    build(b, { picture, board = '#f3e4c2' }) {
      b.post([0, 0], 0, 2.95, { wide: 0.17, size: 1 });
      b.add('box', [0.62, 2.72, 0], [1.3, 0.11, 0.11], COLORS.beam, { layer: 3, burns: true });
      b.add('box', [0.3, 2.44, 0], [0.62, 0.08, 0.08], IRON, { turn: [0, 0, 0.72], layer: 3 });
      const own = { layer: 4, moves: 'board', matter: 'plain' };
      for (const x of [0.42, 1.02]) b.add('box', [x, 2.55, 0], [0.04, 0.24, 0.04], IRON, own);
      b.add('box', [0.72, 2, 0], [0.92, 0.86, 0.1], board, { ...own, burns: true });
      for (const y of [1.56, 2.44]) b.add('box', [0.72, y, 0], [1, 0.09, 0.14], COLORS.beam, { ...own, burns: true });
      for (const [shape, x, y, wide, high, deep, color, tilt] of PICTURES[picture]) b.add(shape, [0.72 + x, 2 + y, 0], [wide, high, deep], color, { ...own, turn: [0, 0, tilt], burns: true });
    },
  },
  streetLamp: { // of iron, with four panes
    reach: 0.5, height: 3.5,
    build(b) {
      b.add('box', [0, 0.16, 0], [0.42, 0.32, 0.42], COLORS.stone, { layer: 0 });
      b.post([0, 0], 0.32, 2.55, { wide: 0.12, shape: 'log', color: IRON, size: 1.12, burns: false });
      b.add('box', [0, 2.6, 0], [0.42, 0.08, 0.42], IRON, { layer: 2 });
      b.add('box', [0, 2.86, 0], [0.32, 0.44, 0.32], '#ffd98a', { layer: 3, isWindow: true });
      b.add('box', [0, 3.13, 0], [0.5, 0.1, 0.5], IRON, { layer: 3 });
      b.add('box', [0, 3.25, 0], [0.26, 0.16, 0.26], IRON, { layer: 3 });
    },
  },
  bed: { // of vegetables, between boards
    width: 2.7, depth: 1.6, reach: 1.7, height: 1,
    build(b, { goods, width, depth }) {
      for (const way of [-1, 1]) {
        b.row([-width / 2, 0.16, way * (depth / 2)], [width / 2, 0.16, way * (depth / 2)], { size: 1.35, high: 0.34, deep: 0.1, color: COLORS.boards, layer: 0, burns: true });
        b.add('box', [way * (width / 2), 0.16, 0], [0.1, 0.34, depth], COLORS.boards, { layer: 0, burns: true });
      }
      for (const x of [-0.66, 0.66]) b.add('box', [x, 0.12, 0], [1.3, 0.3, depth - 0.12], '#6b4a34', { layer: 0, matter: 'plain' });
      goods.forEach((kind, row) => {
        const { x, y, z } = cropShapes[`${kind}-loose`].size;
        const size = 0.42 / Math.max(x, z, y * 0.7);
        const stands = y > x * 1.6; // carrots and beets stick in the earth
        for (let i = 0; i < 5; i++) {
          const at = [-1.06 + i * 0.53 + (b.random() - 0.5) * 0.08, 0.27 + (y * size) * (stands ? 0.12 : 0.42), (row - (goods.length - 1) / 2) * 0.68];
          b.add(`crop-${kind}`, at, [x * size, y * size, z * size], '#ffffff', { turn: [stands ? Math.PI : 0, b.random() * 6, 0], layer: 1, burns: true, dry: true, matter: 'plain' });
          for (const way of [-1, 1]) b.add('box', [at[0] + way * 0.08, 0.34 + (stands ? 0.16 : 0), at[2] + way * 0.05], [0.09, 0.34, 0.26], ['#6fae3f', '#5f9d38', '#82bf4c'], { turn: [way * 0.5, i, way * 0.6], layer: 1, burns: true, dry: true, matter: 'plain' });
        }
      });
    },
  },
};
