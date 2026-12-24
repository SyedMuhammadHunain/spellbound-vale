// What stands in the streets of the town. Like THINGS in things.js.
import { COLORS } from './building-parts.js';

const PAVING = ['#e2d8c0', '#d6ccb4', '#eae0c9', '#cbc3b0', '#ddd2b2', '#bcc49a']; // the last one with moss

const PADDLES = 12;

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
};
