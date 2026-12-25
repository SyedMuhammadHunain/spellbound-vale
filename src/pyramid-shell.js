// The outside of the pyramid: six broad steps with bands of terracotta and teal, the door in the north and two stone
// needles before it. All in metres from the middle of the pyramid, y from its floor.
import { HUES } from './pyramid-art.js';
import { PYRAMID } from './pyramid-plan.js';
import { chance } from './noise.js';

const SAND = ['#e6b877', '#dcab6c', '#edc286', '#d5a266'];
const LEDGE = ['#f0ca92', '#e8bd82'];
const BAND = ['#2f9a92', '#c4603c'];
export const DOOR_WIDE = 6; // metres of the gap in the lowest step

const tone = (list, i, k) => list[Math.floor(chance(i, k, 41) * list.length)];

// add(shape, [x, y, z], [wide, high, deep], colour, turn)
export function shell(add) {
  const { half, steps, stepHigh } = PYRAMID;
  for (let step = 0; step < steps; step++) {
    const out = half - step * 4;
    const y = step * stepHigh;
    // One side of a step, from corner to corner: north (the door), south, west, east
    for (let side = 0; side < 4; side++) {
      const turn = side < 2 ? 0 : Math.PI / 2;
      const sign = side % 2 ? 1 : -1;
      const row = (from, long, high, deep, up, colors, back = 0) => {
        const count = Math.max(1, Math.round((out * 2) / long));
        const wide = (out * 2) / count;
        for (let i = 0; i < count; i++) {
          let along = -out + (i + 0.5) * wide;
          let width = wide - 0.03;
          if (side === 0 && up < stepHigh && step === 0 && Math.abs(along) < DOOR_WIDE / 2 + wide / 2) { // beside the door
            const edge = along + (wide / 2) * Math.sign(along || 1);
            width = Math.abs(edge) - DOOR_WIDE / 2;
            if (width <= 0.1 || Math.sign(along) === 0) continue;
            along = Math.sign(along) * (DOOR_WIDE / 2 + width / 2);
          }
          const at = sign * (out - deep / 2 - back);
          add('box', side < 2 ? [along, y + up, at] : [at, y + up, along], [width, high, deep], tone(colors, i + from, step * 4 + side), turn);
        }
      };
      row(0, 4, 3.8, 1, 1.9, SAND);
      row(31, 8, 0.45, 1.1, 4.02, [BAND[step % 2]], -0.08);
      row(57, 4, 0.5, 1, 4.5, SAND);
      // The ledge on top of the step, under which the next one begins. Over the door it lies higher.
      if (step < steps - 1) {
        const deep = 4.4;
        const long = out * 2 - deep;
        const count = Math.max(1, Math.round(long / 6.6));
        for (let i = 0; i < count; i++) {
          const along = -long / 2 + (i + 0.5) * (long / count) + (side < 2 ? -sign : sign) * (deep / 2);
          const at = sign * (out - deep / 2 + 0.25);
          const up = y + 5 + (step === 0 && side === 0 && Math.abs(along) < 6 ? 0.35 : 0);
          add('box', side < 2 ? [along, up, at] : [at, up, along], [long / count - 0.03, 0.55, deep + 0.3], tone(LEDGE, i, step + side), turn);
        }
      }
    }
  }
  const top = steps * stepHigh;
  const last = half - (steps - 1) * 4;
  add('box', [0, top + 0.3, 0], [last * 2 - 0.8, 0.6, last * 2 - 0.8], HUES.teal);
  for (let i = 0; i < 4; i++) add('box', [0, top + 1 + i * 0.85, 0], [6.4 - i * 1.6, 0.85, 6.4 - i * 1.6], i % 2 ? '#f2b843' : '#ffd25e'); // the golden cap

  // The door: two leaning towers, a heavy lintel and the emblem, a seed in a ring of six sides
  const face = -half;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) add('box', [s * (4.3 - i * 0.07), 0.6 + i * 1.2, face - 0.5], [2.5 - i * 0.16, 1.18, 2 - i * 0.12], i === 4 ? HUES.teal : tone(LEDGE, i, 3));
    add('box', [s * 3.95, 7.4, face - 0.5], [2.1, 0.45, 1.7], HUES.gold);
    add('box', [s * 3.95, 7.85, face - 0.5], [1.5, 0.45, 1.3], HUES.terracotta);
    // A stone needle
    const x = s * 9;
    add('box', [x, 0.4, face - 7], [2.2, 0.8, 2.2], HUES.plinth);
    for (let i = 0; i < 5; i++) add('box', [x, 1.75 + i * 1.9, face - 7], [1.35 - i * 0.14, 1.88, 1.35 - i * 0.14], i % 2 ? SAND[0] : SAND[2]);
    add('box', [x, 2.3, face - 7], [1.42, 0.3, 1.42], HUES.teal);
    add('box', [x, 10.75, face - 7], [0.66, 0.66, 0.66], '#ffd25e', 0, [Math.PI / 4, 0, Math.PI / 4]);
  }
  add('box', [0, 5.55, face - 0.45], [6.6, 1.1, 1.7], LEDGE[0]);
  add('box', [0, 6.25, face - 0.45], [7.2, 0.35, 1.9], HUES.teal);
  for (let i = 0; i < 6; i++) { // the ring
    const a = (i / 6) * Math.PI * 2;
    add('box', [Math.cos(a) * 1.3, 8.2 + Math.sin(a) * 1.3, face - 0.2], [0.3, 1.45, 0.3], '#f2b843', 0, [0, 0, a]);
  }
  add('box', [0, 8.2, face - 0.3], [0.62, 1.2, 0.34], '#3fc3b4');
  add('box', [0, 8.2, face - 0.3], [0.9, 0.62, 0.3], '#3fc3b4');
}
