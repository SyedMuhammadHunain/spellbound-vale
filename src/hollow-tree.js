// The old hollow tree in the great forest, in which Rolf sits: one mighty living tree. It is built of pieces,
// like every building, so that it can break, burn and heal.
import { putTogether } from './building-parts.js';
import { HOLLOW, WAY } from './dark-places.js';
import { groundHeight } from './ground.js';
import { TRUNK_TAPER } from './shapes.js';
import { crown } from './tree-kinds.js';

const BARK = ['#6b4630', '#765038', '#5f402e', '#7f5a3e'];
const INSIDE = '#9a7048';
const MOSS = ['#5c7a50', '#6d8a5c', '#4d6a48'];
const LEAVES = ['#24524c', '#2e605a', '#1f4652', '#356852'];
const GLOW = ['#8fd8ff', '#c79bff'];
const FOOT = 2.5; // metres from the middle to the outside of the trunk at the ground
const NECK = 1.7; // and where the crown begins
const TRUNK = 7.4; // metres high is the trunk
const STAVES = 18; // columns of bark side by side make the trunk
const PIECE = 1.5; // the longest piece of a column
const OPENING = 4.3; // metres to the tip of the pointed opening
const HALF = 0.68; // radians to each side of the front at its foot
const SITS = 0.9; // metres from the middle towards the opening
const SEAT_HIGH = 0.5; // like a bench
const LOG = 0.52; // how thick the log he sits on is

// The opening looks to the way
const TURN = Math.atan2(WAY[1].x - HOLLOW.x, WAY[1].z - HOLLOW.z);
export const SEAT = { x: HOLLOW.x + Math.sin(TURN) * SITS, z: HOLLOW.z + Math.cos(TURN) * SITS, turn: TURN };

const round = (angle, out, y) => [Math.sin(angle) * out, y, Math.cos(angle) * out];
const radiusAt = (y) => FOOT + (NECK - FOOT) * Math.min(1, Math.max(0, y / TRUNK)) ** 0.6; // it flares at its foot
const fromFront = (angle) => Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));

// A round piece that runs from one place to another
function limb(b, from, to, wide, color, extra, shape = 'trunk') {
  const [dx, dy, dz] = to.map((v, i) => v - from[i]);
  const long = Math.hypot(dx, dy, dz);
  b.add(shape, from.map((v, i) => (v + to[i]) / 2), [wide, long * 1.08, wide], color,
    { turn: [Math.acos(dy / long), Math.atan2(dx, dz), 0, 'YXZ'], burns: true, matter: 'bark', ...extra });
}

// ground: how high the ground is at a place of the tree, seen from its foot
function build(b, ground) {
  // The trunk
  for (let i = 0; i < STAVES; i++) {
    const angle = ((i + 0.5) / STAVES) * Math.PI * 2;
    const beside = fromFront(angle);
    const from = beside < HALF ? OPENING * (1 - (beside / HALF) ** 1.6) + 0.5 : -0.4;
    const top = TRUNK + ((i * 5) % 4) * 0.28;
    const count = Math.ceil((top - from) / PIECE);
    const long = (top - from) / count;
    const deep = 0.6 + (i % 3) * 0.12; // ridges and furrows of the bark
    for (let r = 0; r < count; r++) {
      const [low, high] = [from + r * long, from + (r + 1) * long];
      const wide = ((2 * Math.PI * radiusAt((low + high) / 2)) / STAVES) * (1.65 + ((i + r) % 3) * 0.08);
      const at = (y) => round(angle + Math.sin(y * 0.5 + i) * 0.03, radiusAt(y) - (wide * deep) / 2, y);
      const [a, c] = [at(low), at(high)];
      const lean = Math.atan2(radiusAt(low) - radiusAt(high), long);
      b.add(r === 0 && from < 0 ? 'log' : 'trunk', a.map((v, k) => (v + c[k]) / 2), [wide, long * 1.08, wide * deep], BARK[(i * 3 + Math.floor(r / 2)) % BARK.length],
        { turn: [-lean, angle, 0, 'YXZ'], layer: Math.floor(Math.max(0, low)), burns: true, matter: 'bark' });
    }
    if (i % 4 === 1 && beside > HALF) for (let k = 0; k < 3; k++) {
      const y = 1.4 + ((i + k * 2) % 5) * 0.75;
      b.add('leaves', round(angle, radiusAt(y) + 0.06, y), [0.55, 0.9, 0.55], MOSS[(i + k) % MOSS.length], { turn: [0, angle + k, 0], layer: Math.floor(y), leaf: true, burns: true });
    }
  }
  // The pale wood round the opening, up to its point
  for (const way of [-1, 1]) {
    const lip = (share) => {
      const beside = HALF * (1 - share) ** (1 / 1.6);
      const y = 0.1 + (OPENING + 0.45) * share;
      return round(way * (beside + 0.05), radiusAt(y) - 0.16, y);
    };
    const steps = [0, 0.22, 0.46, 0.7, 0.9, 1];
    steps.slice(1).forEach((share, k) => limb(b, lip(steps[k]), lip(share), 0.4 - k * 0.025, INSIDE, { layer: Math.floor(OPENING * steps[k]), matter: 'wood' }));
  }
  // Thick roots that run out into the ground, none before the opening
  [1.15, 1.95, 2.65, 3.4, 4.05, 4.75, 5.2].forEach((angle, i) => {
    const bent = angle + (i % 2 ? 0.16 : -0.16);
    const far = FOOT + 2.1 + (i % 3) * 0.3;
    const [x, , z] = round(bent, far, 0);
    const knee = round(angle, FOOT + 0.7, ground(...round(angle, FOOT + 0.7, 0)) + 0.3);
    const hip = round(angle, FOOT - 0.05, 0.75);
    limb(b, round(angle, FOOT - 0.65, 1.6), hip, 0.75, BARK[i % 4], { layer: 0 });
    limb(b, hip, knee, 0.8, BARK[i % 4], { layer: 0 });
    limb(b, knee, [x, ground(x, 0, z) - 0.15, z], 0.56, BARK[(i + 1) % 4], { layer: 0 }, 'log');
  });
  // A few great branches, and the top of the trunk that goes on
  const ends = [[0.5, 5.2, 9.6], [1.75, 4.6, 10.8], [3.0, 5.4, 9.9], [4.3, 4.8, 11], [5.45, 5, 10.2]];
  ends.forEach(([angle, far, high], i) => {
    const from = round(angle, NECK - 0.6, TRUNK - 1.4 + (i % 3) * 0.5);
    const bend = round(angle + 0.12, far * 0.55, high - 1.5);
    limb(b, from, bend, 1.1, BARK[i % 4], { layer: 7 });
    limb(b, bend, round(angle, far, high), 0.6, BARK[(i + 2) % 4], { layer: 8 }, 'log');
  });
  limb(b, [0, TRUNK - 1.2, 0], [0.3, 11, -0.2], 1.7, BARK[1], { layer: 7 }, 'log');
  // A dark crown, in round heaps on the branches
  const heaps = [[0.3, 12.1, -0.2, 2.2], ...ends.map(([angle, far, high]) => [...round(angle, far, high + 0.5), 1.9]),
    ...ends.map(([angle, far, high]) => [...round(angle + 0.63, far * 0.55, high + 1.1), 1.7])];
  for (const { position, scale, color } of crown(9, { heaps, colors: LEAVES, layer: 9 })) {
    b.add('leaves', position.toArray(), scale.toArray(), `#${color.getHexString()}`, { layer: 9, leaf: true, burns: true });
  }
  // Moss that hangs from it
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4;
    const far = 2.8 + (i % 4) * 0.8;
    const long = 1.3 + (i % 3) * 0.6;
    b.add('leaves', round(angle, far, 8.7 + (i % 5) * 0.2 - long / 2), [0.38, long, 0.38], MOSS[i % MOSS.length], { turn: [0, i, 0], layer: 9, leaf: true, burns: true });
  }
  // Mushrooms that glow between the roots
  [1.55, 3.0, 4.4].forEach((angle, i) => {
    for (let k = 0; k < 3; k++) {
      const [x, , z] = round(angle + k * 0.09, FOOT + 0.35 + k * 0.24, 0);
      const [foot, high] = [ground(x, 0, z), 0.36 - k * 0.07];
      b.add('log', [x, foot + high / 2, z], [0.07, high, 0.07], '#e8e0ff', { layer: 0, matter: 'plain' });
      b.add('log', [x, foot + high + 0.03, z], [0.26 - k * 0.04, 0.1, 0.26 - k * 0.04], GLOW[i % 2], { turn: [0, k, 0], layer: 0, isWindow: true, matter: 'plain' });
    }
  });
  // The log he sits on, across the opening
  const seat = ground(0, 0, SITS) + SEAT_HIGH;
  b.add('log', [0, seat - LOG / 2, SITS - 0.06], [LOG, 1.5, LOG], INSIDE, { turn: [0, 0, Math.PI / 2], layer: 0, burns: true, matter: 'wood' });
  // A small warm lantern that hangs inside
  const [x, y, z] = [-0.75, 1.75, -0.2];
  limb(b, [x, y + 0.2, z], [x, y + 1.9, z], 0.04, BARK[0], { layer: 3 });
  b.add('box', [x, y, z], [0.24, 0.3, 0.24], '#ffc76a', { layer: 2, isWindow: true, matter: 'plain' });
  for (const high of [-0.18, 0.19]) b.add('box', [x, y + high, z], [0.32, 0.07, 0.32], '#2b2230', { layer: 2, matter: 'plain' });
}

export function hollowSites() {
  const site = { kind: 'hollowTree', x: HOLLOW.x, z: HOLLOW.z, turn: TURN, seed: 31, isBuilding: false, isSeenFar: true, reach: 5.5, height: 14, build: null };
  site.y = groundHeight(site.x, site.z);
  const [sin, cos] = [Math.sin(TURN), Math.cos(TURN)];
  const ground = (x, _, z) => groundHeight(site.x + x * cos + z * sin, site.z - x * sin + z * cos) - site.y;
  site.build = (b) => build(b, ground);
  site.create = () => putTogether(site);
  return [site];
}
