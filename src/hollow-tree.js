// The old hollow tree in the great forest, in which Rolf sits. It is built of pieces, like every building.
import { putTogether } from './building-parts.js';
import { HOLLOW, WAY } from './dark-places.js';
import { groundHeight } from './ground.js';
import { TRUNK_TAPER } from './shapes.js';

const BARK = ['#4a3428', '#563c2c', '#3f2c24', '#604430'];
const INSIDE = '#8a6440';
const MOSS = ['#5f7a48', '#6f8a52', '#4f6a44'];
const LEAVES = ['#2f5a48', '#3a6650', '#28495a', '#45624a'];
const GLOW = ['#8fd8ff', '#c79bff'];
const WIDE = 2.1; // metres from the middle to the wall
const STAVES = 17; // trunks side by side make the wall
const DOOR = 0.62; // radians to each side of the front
const ROW = 0.95;
const SITS = 0.9; // metres from the middle towards the opening

// The opening looks to the way
const TURN = Math.atan2(WAY[1].x - HOLLOW.x, WAY[1].z - HOLLOW.z);
export const SEAT = { x: HOLLOW.x + Math.sin(TURN) * SITS, z: HOLLOW.z + Math.cos(TURN) * SITS, turn: TURN };

function build(b) {
  const round = (angle, out, y) => [Math.sin(angle) * out, y, Math.cos(angle) * out];
  for (let i = 0; i < STAVES; i++) {
    const angle = (i / STAVES) * Math.PI * 2;
    const beside = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
    const rows = 4 + ((i * 7) % 3); // the broken top
    let wide = (2 * Math.PI * WIDE) / STAVES + 0.3 + (i % 3) * 0.07; // each trunk is smooth from foot to tip
    for (let r = 0; r < rows; r++, wide *= TRUNK_TAPER) {
      if (beside < DOOR && r < 3) continue; // the way in
      const high = ROW * (r === rows - 1 ? 0.7 + (i % 3) * 0.3 : 1);
      b.add(r === 0 ? 'log' : 'trunk', round(angle, WIDE - r * 0.05, r * ROW + high / 2), [wide, high * 1.01, wide * 0.8], BARK[(i * 5) % BARK.length],
        { turn: [0, angle, 0], layer: r, burns: true, matter: 'bark' });
    }
    if (i % 3 === 1 && beside > DOOR) b.add('box', round(angle, WIDE + 0.34, 1.6 + (i % 2) * 1.3), [0.34, 0.9, 0.1], MOSS[i % 3], { turn: [0, angle, 0], layer: 2, burns: true });
  }
  // Roots, and mushrooms that glow between them
  for (let i = 0; i < 7; i++) {
    const angle = DOOR + 0.25 + (i / 6) * (Math.PI * 2 - 2 * DOOR - 0.5);
    b.add('log', round(angle, WIDE + 0.75, 0.28), [0.42, 1.9, 0.42], BARK[i % 4], { turn: [-1.25, angle + Math.PI, 0, 'YXZ'], layer: 0, burns: true, matter: 'bark' });
    if (i % 2 === 0) for (let k = 0; k < 3; k++) {
      const [x, , z] = round(angle + 0.2 + k * 0.09, WIDE + 0.65 + k * 0.22, 0);
      const high = 0.34 - k * 0.07;
      b.add('log', [x, high / 2, z], [0.06, high, 0.06], '#e8e0ff', { layer: 0, matter: 'plain' });
      b.add('log', [x, high + 0.03, z], [0.24 - k * 0.04, 0.09, 0.24 - k * 0.04], GLOW[i % 2], { turn: [0, k, 0], layer: 0, isWindow: true, matter: 'plain' });
    }
  }
  // The stump he sits on
  b.add('log', [0, 0.2, SITS], [0.62, 0.4, 0.62], INSIDE, { layer: 0, burns: true, matter: 'wood' });
  // Branches and a dark crown
  for (let i = 0; i < 6; i++) {
    const angle = 0.5 + i * 1.07;
    const [high, far] = [4.6 + (i % 3) * 0.55, 2.6 + (i % 2) * 0.7];
    b.add('log', round(angle, (WIDE + far) / 2, high), [0.3, far - WIDE + 1.9, 0.3], BARK[i % 4], { turn: [1.05, angle, 0, 'YXZ'], layer: 5, burns: true, matter: 'bark' });
    for (let k = 0; k < 4; k++) {
      const size = 1.5 - (k % 2) * 0.4;
      b.add('leaves', round(angle + (k - 1.5) * 0.22, far + 0.2 + (k % 3) * 0.35, high + 0.55 + (k % 2) * 0.5), [size, size * 0.8, size], LEAVES[(i + k) % LEAVES.length], { turn: [0, i + k, 0], layer: 6, leaf: true, burns: true });
    }
  }
}

export function hollowSites() {
  const site = { kind: 'hollowTree', x: HOLLOW.x, z: HOLLOW.z, turn: TURN, seed: 31, isBuilding: false, reach: 3.8, height: 7, build };
  site.y = groundHeight(site.x, site.z);
  site.create = () => putTogether(site);
  return [site];
}
