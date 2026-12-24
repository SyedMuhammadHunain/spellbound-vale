// What stands in the streets of the town. Like THINGS in things.js.
import { COLORS } from './building-parts.js';

const PAVING = ['#e2d8c0', '#d6ccb4', '#eae0c9', '#cbc3b0', '#ddd2b2', '#bcc49a']; // the last one with moss

export const TOWN_THINGS = {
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
