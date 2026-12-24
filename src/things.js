// What stands around the buildings of a village, made of the same parts.
import { COLORS } from './building-parts.js';
import { ARM, TILT } from './motion.js';
import { cropShapes } from './crop-shapes.js';
import { TOWN_THINGS } from './town-things.js';

const HAY = ['#e6c14f', '#dcb342', '#efcf66'];
const IRON = '#4a4f57';
const WATER = '#3f8fb8';

// Vegetables on a heap, wide metres across
function heap(b, goods, count, [x, y, z], wide, layer) {
  for (let i = 0; i < count; i++) {
    const kind = goods[i % goods.length];
    const { x: sx, y: sy, z: sz } = cropShapes[`${kind}-loose`].size;
    const size = Math.min(1.1, 0.34 / Math.min(sx, sz, 0.42), 0.5 / Math.max(sx, sy, sz)) * (0.85 + b.random() * 0.25);
    const [angle, out] = [i * 2.4 + b.random(), i === 0 ? 0 : wide * (0.22 + 0.12 * b.random())];
    const isLong = sy > sx * 2;
    b.add(`crop-${kind}`, [x + Math.cos(angle) * out, y + (i === 0 ? 0.12 : 0), z + Math.sin(angle) * out], [sx * size, sy * size, sz * size], '#ffffff',
      { turn: [isLong ? 1.3 : b.random() * 0.6, angle, isLong ? 0.4 : 0], layer, burns: true, dry: true, matter: 'plain' });
  }
}

// A bucket on its rope. Its water is hidden inside until it has been drawn, see motion.js.
function bucket(b, y, rope) {
  const own = { layer: 3, burns: true, moves: 'hangs' };
  b.add('log', [0, y, 0], [0.42, 0.36, 0.42], COLORS.boards, { ...own, turn: [Math.PI, 0, 0] });
  b.add('log', [0, y + 0.1, 0], [0.45, 0.05, 0.45], IRON, { ...own, burns: false });
  b.add('log', [0, y + 0.17, 0], [0.35, 0.05, 0.35], '#6fc3e6', { ...own, burns: false, moves: 'fills', matter: 'plain' });
  b.add('box', [0, y + 0.2 + rope / 2, 0], [0.04, rope, 0.04], '#d9c79a', { ...own, matter: 'plain' });
}

// The water at the bottom, with light on it that turns slowly
function water(b, y, wide) {
  b.add('log', [0, y - 0.2, 0], [wide, 0.4, wide], WATER, { layer: 0, matter: 'plain' });
  for (const [x, z, long] of [[0.2, 0.24, 0.42], [-0.28, 0.04, 0.3], [0.06, -0.32, 0.36]]) {
    b.add('box', [x, y + 0.012, z], [long, 0.02, 0.05], '#d8f3ff', { turn: [0, z * 5, 0], layer: 0, matter: 'plain', moves: 'glints' });
  }
}

// Like KINDS in buildings.js. width and depth: no grass grows there. isLight: it can be lifted whole.
// motion: see motion.js.
export const THINGS = {
  ...TOWN_THINGS,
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
  roundWell: { // of stone, with a wide rim, under a pointed roof with tiles
    width: 2.9, depth: 2.9, reach: 1.9, height: 3.9, motion: 'drawing', hub: [0, 2.05, 0],
    build(b, { roof = '#c9553f' }) {
      for (let r = 0; r < 2; r++) b.ring(1.02, 0.22 + r * 0.42, 11, { high: 0.43, deep: 0.34, color: COLORS.stone, begin: r / 2, layer: r });
      b.ring(1.08, 0.94, 10, { high: 0.14, deep: 0.56, color: COLORS.frame, layer: 2 });
      water(b, 0.55, 1.7);
      for (const x of [-1.05, 1.05]) b.post([x, 0], 0.98, 2.35, { wide: 0.15, layer: 2 });
      b.add('log', [0, 2.05, 0], [0.18, 2, 0.18], COLORS.beam, { turn: [0, 0, Math.PI / 2], layer: 3, burns: true });
      b.add('box', [1.3, 1.95, 0], [0.06, 0.36, 0.06], IRON, { layer: 3 });
      b.add('box', [1.42, 1.79, 0], [0.24, 0.06, 0.06], IRON, { layer: 3 });
      bucket(b, 1.42, 1.5);
      const { top } = b.spire(1.62, 2.25, [0.4, 0.36, 0.3], { count: 8, thick: 0.1, color: roof, layer: 4 });
      b.add('log', [0, top + 0.05, 0], [0.62, 0.34, 0.62], roof, { layer: 7, burns: true, matter: 'tiles' });
      b.add('log', [0, top + 0.3, 0], [0.14, 0.22, 0.14], COLORS.beam, { layer: 7, burns: true });
    },
  },
  leverWell: { // a long arm on a fork dips the bucket. hub: where it turns
    width: 2.2, depth: 2.2, reach: 4.1, height: 4.2, motion: 'tilting', hub: [-2, 2.35, 0],
    build(b, { hub: [px, py] }) {
      for (let r = 0; r < 2; r++) b.ring(0.82, 0.2 + r * 0.38, 9, { high: 0.39, deep: 0.3, color: COLORS.stone, begin: r / 2, layer: r });
      b.ring(0.84, 0.82, 8, { high: 0.1, deep: 0.4, color: COLORS.boards, layer: 2, burns: true });
      water(b, 0.5, 1.4);
      b.post([px, 0], -0.1, py - 0.15, { wide: 0.26, shape: 'log', color: COLORS.logs });
      for (const z of [-0.17, 0.17]) b.add('box', [px, py, z], [0.16, 0.6, 0.1], COLORS.beam, { layer: 2, burns: true });
      const own = { turn: [0, 0, TILT - Math.PI / 2], layer: 3, burns: true, moves: true };
      const at = (along) => [px + Math.cos(TILT) * along, py + Math.sin(TILT) * along, 0];
      for (const along of [-1.25, -0.25, 0.75, 1.7]) b.add('log', at(along), [0.17, 1, 0.17], COLORS.logs, own);
      b.add('box', at(-1.65), [0.5, 0.46, 0.44], COLORS.stone, { ...own, burns: false }); // the stone that lifts the bucket
      bucket(b, 1.36, py + Math.sin(TILT) * ARM - 1.56);
    },
  },
  basket: {
    reach: 0.6, height: 0.9, isLight: true, burnsDown: true,
    build(b, { goods = ['tomato'] }) {
      b.add('log', [0, 0.17, 0], [0.74, 0.34, 0.74], ['#c99a5a', '#d6a868'], { turn: [Math.PI, 0, 0], layer: 0, burns: true });
      b.add('log', [0, 0.35, 0], [0.8, 0.07, 0.8], '#b98848', { layer: 0, burns: true });
      heap(b, goods, 6, [0, 0.46, 0], 0.78, 1);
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
      for (let i = 0; i <= posts; i++) b.add('log', [(i / posts - 0.5) * long, 0.55 + b.groundAt((i / posts - 0.5) * long, 0), 0], [0.2, 1.15 + b.random() * 0.15, 0.2], COLORS.logs, { layer: 0, burns: true });
      for (const y of [0.45, 0.85]) for (let i = 0; i < posts; i++) { // from post to post, as the ground goes
        const [from, to] = [i, i + 1].map((n) => (n / posts - 0.5) * long);
        b.row([from, y + b.groundAt(from, 0), 0.1], [to, y + b.groundAt(to, 0), 0.1], { size: 1.6, high: 0.13, deep: 0.07, color: COLORS.boards, layer: 1, burns: true,
          at: () => ({ turn: [0, 0, (b.random() - 0.5) * 0.08] }) });
      }
    },
  },
  scarecrow: { // hub: its cloths swing around the shoulders
    reach: 1.4, height: 2.9, motion: 'fluttering', hub: [0, 1.75, 0],
    build(b, { shirt = '#b8433a', cloth = ['#e8c34e', '#4f7fae'] }) {
      b.post([0, 0], -0.1, 2.1, { wide: 0.11, shape: 'log', color: COLORS.logs });
      b.add('log', [0, 1.75, 0], [0.09, 2, 0.09], COLORS.logs, { turn: [0, 0, Math.PI / 2 + 0.06], layer: 2, burns: true });
      b.add('box', [0, 1.38, 0], [0.56, 0.82, 0.3], shirt, { layer: 2, burns: true, matter: 'plain' });
      for (const side of [-1, 1]) {
        b.add('box', [side * 0.55, 1.74, 0], [0.58, 0.26, 0.24], shirt, { turn: [0, 0, 0.06], layer: 2, burns: true, matter: 'plain' });
        b.add('log', [side * 0.96, 1.74, 0], [0.16, 0.24, 0.16], HAY, { turn: [0, 0, Math.PI / 2], layer: 3, burns: true, dry: true });
        for (let i = 0; i < 3; i++) {
          b.add('box', [side * (0.4 + i * 0.2), 1.42 - (i % 2) * 0.06, 0.02], [0.15, 0.46 + (i % 2) * 0.14, 0.03], cloth[(i + (side > 0 ? 1 : 0)) % cloth.length],
            { layer: 3, burns: true, matter: 'plain', moves: true, waves: 0.25 });
        }
      }
      b.add('log', [0, 0.94, 0], [0.5, 0.16, 0.34], HAY, { layer: 2, burns: true, dry: true });
      b.add('log', [0, 2.22, 0], [0.42, 0.44, 0.42], ['#dcc08a'], { layer: 3, burns: true, matter: 'plain' });
      for (const x of [-0.09, 0.09]) b.add('box', [x, 2.26, 0.2], [0.06, 0.07, 0.04], '#3a2c22', { layer: 3, burns: true, matter: 'plain' });
      b.add('box', [0, 2.12, 0.2], [0.2, 0.03, 0.04], '#3a2c22', { layer: 3, burns: true, matter: 'plain' });
      b.add('log', [0, 2.44, 0], [0.86, 0.06, 0.86], ['#c99a3c', '#d6a94a'], { turn: [0.08, 0, 0.1], layer: 4, burns: true, dry: true });
      b.add('log', [0, 2.6, 0], [0.42, 0.3, 0.42], ['#c99a3c', '#d6a94a'], { turn: [0.08, 0, 0.1], layer: 4, burns: true, dry: true });
      b.add('box', [0, 2.5, 0], [0.44, 0.08, 0.44], cloth[0], { turn: [0.08, 0, 0.1], layer: 4, burns: true, matter: 'plain' });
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
    reach: 1.9, height: 1.7, isLight: true,
    build(b, { goods }) {
      for (const z of [-0.72, 0.72]) {
        b.add('log', [0, 0.55, z], [1.15, 0.12, 1.15], COLORS.beam, { turn: [Math.PI / 2, 0, 0], layer: 0, burns: true });
        b.add('log', [0, 0.55, z * 1.08], [0.3, 0.12, 0.3], IRON, { turn: [Math.PI / 2, 0, 0], layer: 0 });
      }
      b.row([-1.1, 0.72, 0], [1.1, 0.72, 0], { size: 1.1, high: 0.12, deep: 1.15, color: COLORS.boards, layer: 1, burns: true });
      for (const z of [-0.56, 0.56]) b.row([-1.1, 1, z], [1.1, 1, z], { size: 1.1, high: 0.44, deep: 0.08, color: COLORS.boards, layer: 2, burns: true });
      b.add('box', [1.1, 1, 0], [0.08, 0.44, 1.15], COLORS.boards, { layer: 2, burns: true });
      for (const z of [-0.45, 0.45]) b.add('box', [-1.75, 0.62, z], [1.4, 0.1, 0.1], COLORS.beam, { turn: [0, 0, 0.14], layer: 1, burns: true });
      if (goods) for (const x of [-0.6, 0.1, 0.7]) heap(b, goods, 4, [x, 1.02, 0], 0.9, 3);
      else for (const x of [-0.5, 0.45]) b.add('log', [x, 1.15, 0], [0.95, 0.6, 0.95], HAY, { layer: 2, burns: true, dry: true });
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
      b.add('box', [0.42, 1.92, 0], [0.24, 0.32, 0.24], '#ffd98a', { layer: 2, isWindow: true });
      b.add('log', [0.42, 2.12, 0], [0.34, 0.1, 0.34], IRON, { layer: 2 });
    },
  },
  jetty: { // long planks on legs, from the shore (+x) into the water
    reach: 4.4, height: 1.6, isOnWater: true, burnsDown: true, tips: true,
    build(b, { long, wide = 1.7 }) {
      const legs = Math.max(1, Math.round(long / 2.6));
      for (let i = 0; i < legs; i++) for (const z of [-wide / 2, wide / 2]) {
        const x = (i / legs - 0.5) * long + 0.2;
        b.leg([x, z], i % 2 ? 0.45 : 0.95, { wide: 0.22 });
      }
      for (let i = 0, count = Math.round(long / 0.62); i < count; i++) {
        b.add('box', [((i + 0.5) / count - 0.5) * long, 0.45, (b.random() - 0.5) * 0.1], [long / count - 0.03, 0.12, wide], COLORS.boards, { layer: 2, burns: true });
      }
    },
  },
  boat: {
    reach: 2.4, height: 0.9, motion: 'rocking', floats: true, isLight: true, burnsDown: true,
    build(b, { paint = '#c9553f', sail }) {
      const add = (at, size, color, extra) => b.add('box', at, size, color, { layer: 0, burns: true, moves: true, ...extra });
      for (const x of [-1.05, 0, 1.05]) {
        add([x, -0.12, 0], [1.05, 0.12, 0.9], COLORS.boards);
        for (const way of [-1, 1]) {
          add([x, 0.06, way * 0.56], [1.05, 0.36, 0.09], COLORS.boards, { turn: [way * 0.4, 0, 0], layer: 1 });
          add([x, 0.34, way * 0.68], [1.08, 0.26, 0.1], paint, { turn: [way * 0.25, 0, 0], layer: 2 });
        }
      }
      for (const way of [-1, 1]) { // the pointed front
        add([1.95, 0.08, way * 0.29], [0.98, 0.36, 0.09], COLORS.boards, { turn: [0, way * 0.6, 0.12], layer: 1 });
        add([2, 0.38, way * 0.35], [1.06, 0.26, 0.1], paint, { turn: [0, way * 0.64, 0.12], layer: 2 });
      }
      add([-1.6, 0.16, 0], [0.1, 0.6, 1.2], paint, { layer: 1 });
      for (const x of [-0.9, 0.35]) add([x, 0.26, 0], [0.32, 0.07, 1.22], COLORS.beam, { layer: 2 });
      if (sail) {
        for (let i = 0; i < 3; i++) add([0.75, 0.45 + i, 0], [0.12, 1, 0.12], COLORS.beam, { layer: 3 + i });
        for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) {
          add([0.55 - (i + 0.5) * 0.62, 1.15 + r * 0.66, 0.05], [0.61, 0.65, 0.05], r % 2 ? '#fbf3e2' : sail, { layer: 4 + r, matter: 'plain' });
        }
      } else {
        for (const way of [-1, 1]) add([-0.2, 0.5, way * 0.5], [2.1, 0.07, 0.09], COLORS.logs, { turn: [0, way * 0.12, 0], layer: 2 });
      }
    },
  },
  fishRack: {
    reach: 1.8, height: 1.9,
    build(b) {
      for (const x of [-1.4, 1.4]) for (const way of [-1, 1]) {
        b.add('log', [x, 0.9, way * 0.3], [0.12, 1.9, 0.12], COLORS.logs, { turn: [way * -0.32, 0, 0], layer: 0, burns: true });
      }
      b.row([-1.6, 1.72, 0], [1.6, 1.72, 0], { size: 1.6, high: 0.1, deep: 0.1, color: COLORS.beam, layer: 1, burns: true });
      for (let i = 0; i < 7; i++) b.add('box', [(i - 3) * 0.38, 1.42, 0], [0.09, 0.46, 0.2], ['#9fb8c4', '#b5c8cf', '#d8a06a'], { layer: 1, burns: true });
    },
  },
  woodPile: { // split logs, and a stump to chop on
    reach: 1.9, height: 1.4, burnsDown: true,
    build(b) {
      for (const x of [-1.05, 1.05]) b.add('box', [x, 0.62, 0], [0.12, 1.24, 0.12], COLORS.beam, { layer: 0, burns: true });
      for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - (r % 2); i++) {
        b.add('log', [(i - 2 + (r % 2) / 2) * 0.38, 0.2 + r * 0.33, 0], [0.38, 1.1 + b.random() * 0.15, 0.38], COLORS.logs, { turn: [Math.PI / 2, 0, 0], layer: r, burns: true });
      }
      b.add('log', [0.2, 0.25, 1.35], [0.7, 0.5, 0.7], COLORS.logs, { layer: 0, burns: true });
      b.add('box', [0.2, 0.78, 1.35], [0.06, 0.75, 0.06], COLORS.beam, { turn: [0, 0, 0.5], layer: 1, burns: true });
      b.add('box', [0.36, 0.54, 1.35], [0.3, 0.2, 0.08], IRON, { turn: [0, 0, 0.5], layer: 1 });
    },
  },
  stoneWall: { // low, of loose stones
    reach: 4.5, height: 1.1,
    build(b, { long }) {
      for (const [r, wide] of [[0, 0.62], [1, 0.5]]) {
        b.row([-long / 2 + r * 0.3, 0.2 + r * 0.42, 0], [long / 2 - r * 0.3, 0.2 + r * 0.42, 0], { size: 0.9, high: 0.46, deep: wide, color: COLORS.stone, layer: r,
          at: () => ({ turn: [0, (b.random() - 0.5) * 0.2, (b.random() - 0.5) * 0.08] }) });
      }
      b.row([-long / 2 + 0.5, 0.92, 0], [long / 2 - 0.5, 0.92, 0], { size: 1.1, high: 0.18, deep: 0.62, color: ['#8f9a72', '#a9a498', '#b9b3a6'], layer: 2 });
    },
  },
  bench: {
    reach: 1, height: 1, isLight: true,
    build(b) {
      for (const x of [-0.65, 0.65]) b.add('box', [x, 0.2, 0], [0.25, 0.4, 0.42], COLORS.stone, { layer: 0 });
      for (const x of [-0.45, 0.45]) {
        b.add('box', [x, 0.45, 0.02], [0.9, 0.1, 0.5], COLORS.boards, { layer: 1, burns: true });
        b.add('box', [x, 0.8, -0.24], [0.9, 0.28, 0.08], COLORS.boards, { turn: [-0.15, 0, 0], layer: 2, burns: true });
        b.add('box', [x, 0.6, -0.22], [0.1, 0.4, 0.08], COLORS.beam, { turn: [-0.15, 0, 0], layer: 2, burns: true });
      }
    },
  },
  fallenWall: { // of the old fort; some of its stones lie beside it
    reach: 6, height: 2.6,
    build(b, { long }) {
      b.ruin([-long / 2, 0], [long / 2, 0], { rows: 3, heightAt: (share) => 1.9 + Math.sin(share * 9 + long) * 1.1 });
      for (let i = 0; i < 5; i++) {
        const size = 0.45 + b.random() * 0.45;
        b.add('box', [(i / 4 - 0.5) * long * 0.9, size * 0.36, (i % 2 ? 1 : -1) * (1 + b.random() * 0.5)], [size * 1.3, size * 0.8, size],
          i % 3 ? COLORS.stone : COLORS.moss, { turn: [0, b.random() * 3, 0], layer: 0 });
      }
    },
  },
};
