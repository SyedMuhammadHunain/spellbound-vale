// The mountains: their peaks, how high they are at each place, and how they are painted.
import { chance, noise, smooth } from './noise.js';

const INSIDE = 495; // metres from the middle of the world; the mountains at the edge begin here
const FEET = 34; // height of the green land they stand on
// Rows of peaks around the world, each one higher than the one before it. out: metres from the middle.
const ROWS = [
  { count: 15, out: 640, low: 88, high: 122 },
  { count: 17, out: 800, low: 118, high: 160 },
  { count: 15, out: 985, low: 150, high: 192 },
];

export const PEAKS = ROWS.flatMap(({ count, out, low, high }, row) => Array.from({ length: count }, (_, i) => {
  const luck = (n) => chance(i, row, 200 + n);
  const angle = ((i + row * 0.5 + (luck(0) - 0.5) * 0.55) / count) * Math.PI * 2;
  const away = out + (luck(1) - 0.5) * 60;
  const height = low + (high - low) * luck(2);
  return { x: Math.cos(angle) * away, z: Math.sin(angle) * away, height, r: Math.min(height * (1.2 + luck(3) * 0.35), 210), turn: luck(4) * 6.28 };
}));

// Ridges run down from the top. 1 on a ridge, 0 in the fold between two.
function ridgeAt(angle, turn, share) {
  const bend = angle + turn + share * 0.8;
  return 0.65 * Math.abs(Math.sin(bend * 2.5)) + 0.35 * Math.abs(Math.sin(bend * 4.5 + 1.3));
}

const found = { height: 0, fold: 0 };

// The far waterfall between the two peaks that stand closest together, opposite to where she first looks from.
// x and z: places by their distance from the cliff, outwards, and to the side.
const [LEFT, RIGHT] = [PEAKS[11], PEAKS[12]];
const FALL_ANGLE = Math.atan2(LEFT.z + RIGHT.z, LEFT.x + RIGHT.x);
const CLIFF_AWAY = Math.hypot(LEFT.x + RIGHT.x, LEFT.z + RIGHT.z) / 2 + 12;
const STEEP = 14; // metres from the foot of the cliff to its edge
export const FAR_FALL = {
  x: (away, side = 0) => Math.cos(FALL_ANGLE) * (CLIFF_AWAY + away) - Math.sin(FALL_ANGLE) * side,
  z: (away, side = 0) => Math.sin(FALL_ANGLE) * (CLIFF_AWAY + away) + Math.cos(FALL_ANGLE) * side,
  lip: STEEP + 1, top: 131, foot: 32,
};

function raiseCliff(x, z) {
  const away = x * Math.cos(FALL_ANGLE) + z * Math.sin(FALL_ANGLE) - CLIFF_AWAY;
  const torn = noise(x / 17, z / 17, 9);
  const straight = Math.abs(z * Math.cos(FALL_ANGLE) - x * Math.sin(FALL_ANGLE));
  const side = straight + torn * 16 * smooth((straight - 9) / 12); // no straight edges beside the water
  if (away < -90 || away > 200 || side > 66) return;
  if (away <= 0) { // room for the water before it
    const lower = Math.min(found.height, FAR_FALL.foot);
    found.height += (lower - found.height) * smooth((48 - side) / 26) * smooth((away + 90) / 50);
    return;
  }
  const high = FAR_FALL.top - 1 + Math.max(0, away - STEEP) * 0.12 + (side * 0.25 + torn * 12) * smooth((straight - 9) / 12); // a little lower where the water runs
  const share = smooth((66 - side) / 42) * smooth((200 - away) / 90);
  const wanted = FAR_FALL.foot + (high - FAR_FALL.foot) * smooth(away / STEEP);
  const wall = Math.min(found.height, FAR_FALL.foot) + (wanted - Math.min(found.height, FAR_FALL.foot)) * share;
  found.height = away < STEEP && side < 48 ? found.height + (wall - found.height) * share : Math.max(found.height, wall);
}

// The land at the edge. fold: how deep in a fold between two ridges a place lies, from 0 to 1.
export function edgeAt(x, z) {
  found.height = found.fold = 0;
  const far = Math.hypot(x, z) - INSIDE;
  if (far <= 0) return found;
  const feet = smooth(far / 110) * FEET * (1 + noise(x / 60, z / 60, 3) * 0.5);
  let best = 0;
  let second = 0;
  for (const peak of PEAKS) {
    const [dx, dz] = [x - peak.x, z - peak.z];
    if (Math.abs(dx) > peak.r || Math.abs(dz) > peak.r) continue;
    const share = Math.hypot(dx, dz) / peak.r;
    if (share >= 1) continue;
    const ridge = ridgeAt(Math.atan2(dz, dx), peak.turn, share);
    const height = (peak.height - FEET) * Math.max(0, 1 - share * (1.5 - 0.5 * ridge)) ** 1.55;
    if (height > best) {
      second = best;
      best = height;
      found.fold = 1 - ridge;
    } else second = Math.max(second, height);
  }
  const rough = noise(x / 22, z / 22, 8) * 5 * smooth(best / 30);
  found.height = (feet + best + second * 0.12 + rough) * smooth(far / 60);
  raiseCliff(x, z);
  return found;
}

// The big mountain that she can climb. A path winds up around it to a level place on the top.
export const BIG = { x: 130, z: 330, r: 150, height: 130 };
const SHAPE = 1.5; // more than 1: steep above, gentle below
export const TOP = 22; // metres, half of the level place; wide enough for Vorrak, see SPEC-dragons.md
const TRAIL = { from: -1.78, turns: 1.45, low: 5, wide: 2.6, edge: 4.5 }; // from: the angle where it begins, beside the waterfall
const TRAIL_HIGH = BIG.height * (1 - TOP / BIG.r) ** SHAPE;

// The near waterfall, on the side towards the garden. x and z: places by their distance from the middle of the
// mountain and to the side. lip: where the water leaves the rock, pool: the middle of the pool. All in metres.
const FALL_TURN = -1.43;
export const FALL = {
  x: (away, side = 0) => BIG.x + Math.cos(FALL_TURN) * away - Math.sin(FALL_TURN) * side,
  z: (away, side = 0) => BIG.z + Math.sin(FALL_TURN) * away + Math.cos(FALL_TURN) * side,
  lip: 92, pool: 113, top: 53, level: 8, wide: 8,
};

const slopeAt = (away) => BIG.height * Math.max(0, 1 - Math.max(away, TOP) / BIG.r) ** SHAPE;
const awayAt = (height) => BIG.r * (1 - (height / BIG.height) ** (1 / SHAPE));
const TURN = Math.PI * 2;

const WHOLE = TRAIL.turns * TURN; // radians the path goes around
const STEPS = 700;

// How high the path is after each step around the mountain, if it climbs equally steeply all the way.
function climb(steepness) {
  const heights = [TRAIL.low];
  for (let i = 0; i < STEPS; i++) heights.push(heights[i] + steepness * awayAt(heights[i]) * (WHOLE / STEPS));
  return heights;
}
function findSteepness() {
  let [low, high] = [0.05, 0.4];
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (climb(middle).at(-1) < TRAIL_HIGH) low = middle;
    else high = middle;
  }
  return low;
}
const trailHeights = climb(findSteepness());

// The height of the path after this many radians
function trailHeight(way) {
  const at = Math.min(STEPS - 0.001, (way / WHOLE) * STEPS);
  const i = Math.floor(at);
  return trailHeights[i] + (trailHeights[i + 1] - trailHeights[i]) * (at - i);
}

// Places on the path, from the foot to the top
export const TRAIL_PLACES = Array.from({ length: 91 }, (_, i) => {
  const way = (i / 90) * WHOLE;
  const away = awayAt(trailHeight(way));
  return [BIG.x + Math.cos(TRAIL.from - way) * away, BIG.z + Math.sin(TRAIL.from - way) * away];
});

// The rolling of the land under the mountain (see hills() in ground.js). On the top it is taken out again, so that
// the wide place is really level.
const roll = (x, z) => Math.sin(x * 0.09) * 1.5 + Math.cos(z * 0.08) * 1.5 + Math.sin((x + z) * 0.05) * 1.3 + noise(x / 130, z / 130, 1) * 6;
const ROLL_TOP = roll(BIG.x, BIG.z);
const EVENS = 9; // metres beyond the top, over which the rolling comes back

const onBig = { height: 0, fold: 0, plain: 0 }; // plain: the height without ridges, steps and path

// The big mountain, on top of the land that is there: ridges and rock steps, and a level strip where the path runs.
export function bigAt(x, z) {
  onBig.height = onBig.fold = onBig.plain = 0;
  const [dx, dz] = [x - BIG.x, z - BIG.z];
  const away = Math.hypot(dx, dz);
  if (away >= BIG.r) return onBig;
  const angle = Math.atan2(dz, dx);
  const plain = slopeAt(away);
  const ridge = ridgeAt(angle, 0.6, away / 90);
  const rugged = smooth(plain / 40) * smooth((away - TOP) / 14);
  const step = noise(x / 17, z / 17, 81) * 6 + noise(x / 8, z / 8, 82) * 2.2;
  let height = plain + ((ridge - 0.55) * 20 + step) * rugged;
  const past = ((TRAIL.from - angle) % TURN + TURN) % TURN; // how far the path has come here, in its first turn
  for (let way = past; way <= WHOLE; way += TURN) {
    const path = trailHeight(way);
    const off = Math.abs(away - awayAt(path));
    if (off < TRAIL.wide + TRAIL.edge) height = path + (height - path) * smooth(Math.max((off - TRAIL.wide) / TRAIL.edge, (TOP + 2 - away) / 2));
  }
  // The rock that carries the waterfall stands out from the slope.
  const [out, side] = [dx * Math.cos(FALL_TURN) + dz * Math.sin(FALL_TURN), dz * Math.cos(FALL_TURN) - dx * Math.sin(FALL_TURN)];
  const carries = smooth((15 - Math.abs(side)) / 7) * smooth((out - 74) / 8) * smooth((FALL.lip + 5 - out) / 3);
  if (carries > 0) height = Math.max(height, height + (FALL.top - 4.6 - height) * carries);
  if (away < TOP + EVENS) height -= (roll(x, z) - ROLL_TOP) * smooth((TOP + EVENS - away) / EVENS);
  onBig.height = height;
  onBig.plain = plain;
  onBig.fold = (1 - ridge) * rugged;
  return onBig;
}
