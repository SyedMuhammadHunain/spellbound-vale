// What stands around the buildings of a village, made of the same parts.
import { COLORS } from './building-parts.js';

const HAY = ['#e6c14f', '#dcb342', '#efcf66'];
const IRON = '#4a4f57';

// Like KINDS in buildings.js. width and depth: no grass grows there. isLight: it can be lifted whole.
export const THINGS = {
  well: {
    width: 2.2, depth: 2.2, reach: 1.4, height: 3,
    build(b, { roof = '#8a5a3a' }) {
      for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
        const angle = ((i + r / 2) / 9) * Math.PI * 2;
        b.add('box', [Math.sin(angle) * 0.85, 0.24 + r * 0.45, Math.cos(angle) * 0.85], [0.62, 0.44, 0.32], COLORS.stone, { turn: [0, angle, 0], layer: r });
      }
      b.add('log', [0, 0.35, 0], [1.4, 0.5, 1.4], '#3f8fb8', { layer: 0 });
      for (const x of [-0.95, 0.95]) b.post([x, 0], 0, 2.2, { wide: 0.16, layer: 0 });
      b.add('log', [0, 1.75, 0], [0.16, 1.8, 0.16], COLORS.beam, { turn: [0, 0, Math.PI / 2], layer: 2, burns: true });
      b.add('box', [0, 1.4, 0], [0.04, 0.6, 0.04], '#d9c79a', { layer: 2, burns: true });
      b.add('log', [0, 1.05, 0], [0.34, 0.32, 0.34], COLORS.boards, { layer: 2, burns: true });
      b.roof({ width: 2, depth: 1.4, from: 2.2, rise: 0.75, over: 0.25, end: 0.2, rows: 2, size: 0.8, thick: 0.1, sag: 0, color: roof, layer: 3, ridge: null });
    },
  },
  field: { // rows of earth with wheat
    width: 8.4, depth: 5.4, reach: 5, height: 1.2,
    build(b) {
      for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) {
        const [x, z] = [(i - 3) * 1.18, (r - 1.5) * 1.3];
        b.add('box', [x, 0.06, z], [1.16, 0.24, 0.75], ['#7a5638', '#6f4d31'], { layer: 0 });
        b.add('leaves', [x + (b.random() - 0.5) * 0.3, 0.55, z], [0.85, 0.85, 0.85], ['#e8c34e', '#d9b23f', '#c9c052'], { layer: 1, burns: true, leaf: true });
      }
    },
  },
  fence: {
    reach: 4.2, height: 1.2,
    build(b, { long }) {
      const posts = Math.round(long / 1.6);
      for (let i = 0; i <= posts; i++) b.add('log', [(i / posts - 0.5) * long, 0.55, 0], [0.2, 1.15 + b.random() * 0.15, 0.2], COLORS.logs, { layer: 0, burns: true });
      for (const y of [0.45, 0.85]) {
        b.row([-long / 2, y, 0.1], [long / 2, y, 0.1], { size: 1.6, high: 0.13, deep: 0.07, color: COLORS.boards, layer: 1, burns: true,
          at: () => ({ turn: [0, 0, (b.random() - 0.5) * 0.08] }) });
      }
    },
  },
  haystack: {
    reach: 1.7, height: 2.4, burnsDown: true,
    build(b, { size = 1 }) {
      const lump = (x, y, z, wide, layer) => b.add('log', [x * size, y * size, z * size], [wide * size, 0.8 * size, wide * size], HAY, { turn: [0, b.random() * 6, 0], layer, burns: true, dry: true });
      for (let i = 0; i < 6; i++) lump(Math.sin(i * 1.047) * 0.85, 0.38, Math.cos(i * 1.047) * 0.85, 1.2, 0);
      for (let i = 0; i < 4; i++) lump(Math.sin(i * 1.571 + 0.5) * 0.5, 1.1, Math.cos(i * 1.571 + 0.5) * 0.5, 1.1, 1);
      lump(0, 1.8, 0, 1.15, 2);
      b.add('log', [0, 1.5 * size, 0], [0.09, 2.1 * size, 0.09], COLORS.beam, { layer: 2, burns: true, dry: true });
    },
  },
  bale: { // rolled up
    reach: 0.8, height: 1.2, isLight: true, burnsDown: true,
    build(b) {
      for (const z of [-0.4, 0.4]) b.add('log', [0, 0.6, z], [1.25, 0.79, 1.25], HAY, { turn: [z > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0], layer: 0, burns: true, dry: true });
    },
  },
  cart: {
    reach: 1.9, height: 1.5, isLight: true,
    build(b) {
      for (const z of [-0.72, 0.72]) {
        b.add('log', [0, 0.55, z], [1.15, 0.12, 1.15], COLORS.beam, { turn: [Math.PI / 2, 0, 0], layer: 0, burns: true });
        b.add('log', [0, 0.55, z * 1.08], [0.3, 0.12, 0.3], IRON, { turn: [Math.PI / 2, 0, 0], layer: 0 });
      }
      b.row([-1.1, 0.72, 0], [1.1, 0.72, 0], { size: 1.1, high: 0.12, deep: 1.15, color: COLORS.boards, layer: 1, burns: true });
      for (const z of [-0.56, 0.56]) b.row([-1.1, 1, z], [1.1, 1, z], { size: 1.1, high: 0.44, deep: 0.08, color: COLORS.boards, layer: 2, burns: true });
      b.add('box', [1.1, 1, 0], [0.08, 0.44, 1.15], COLORS.boards, { layer: 2, burns: true });
      for (const z of [-0.45, 0.45]) b.add('box', [-1.75, 0.62, z], [1.4, 0.1, 0.1], COLORS.beam, { turn: [0, 0, 0.14], layer: 1, burns: true });
      for (const x of [-0.5, 0.45]) b.add('log', [x, 1.15, 0], [0.95, 0.6, 0.95], HAY, { layer: 2, burns: true, dry: true });
    },
  },
  barrel: {
    reach: 0.4, height: 1, isLight: true,
    build(b) {
      b.add('log', [0, 0.27, 0], [0.72, 0.54, 0.72], COLORS.boards, { turn: [Math.PI, 0, 0], layer: 0, burns: true });
      b.add('log', [0, 0.77, 0], [0.72, 0.46, 0.72], COLORS.boards, { layer: 1, burns: true });
      for (const y of [0.24, 0.8]) b.add('log', [0, y, 0], [0.73, 0.07, 0.73], IRON, { layer: y > 0.5 ? 1 : 0 });
    },
  },
  crate: {
    reach: 0.6, height: 0.8, isLight: true,
    build(b) {
      b.add('box', [0, 0.4, 0], [0.74, 0.74, 0.74], COLORS.boards, { layer: 0, burns: true });
      for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) b.add('box', [x * 0.36, 0.4, z * 0.36], [0.12, 0.8, 0.12], COLORS.beam, { layer: 0, burns: true });
      for (const [y, w, d, x, z] of [[0.75, 0.8, 0.1, 0, 0.37], [0.75, 0.8, 0.1, 0, -0.37]]) b.add('box', [x, y, z], [w, 0.1, d], COLORS.beam, { layer: 0, burns: true });
    },
  },
  lantern: {
    reach: 0.5, height: 2.5,
    build(b) {
      b.post([0, 0], 0, 2.3, { wide: 0.13, shape: 'log' });
      b.add('box', [0.22, 2.2, 0], [0.55, 0.08, 0.08], COLORS.beam, { layer: 2, burns: true });
      b.add('box', [0.42, 1.92, 0], [0.24, 0.32, 0.24], '#ffd98a', { layer: 2 });
      b.add('log', [0.42, 2.12, 0], [0.34, 0.1, 0.34], IRON, { layer: 2 });
    },
  },
};
