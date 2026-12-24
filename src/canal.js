// What people have built along the canal: stone edges, steps down to the water, and two bridges where paths cross it.
import { COLORS, putTogether } from './building-parts.js';
import { chance, courses, PONDS, shoreDistance } from './ground.js';
import { pathDistance } from './paths.js';
import { THINGS } from './things.js';

const [, , canal] = courses;
const LENGTH = 12; // metres of the edge that are one thing
const BLOCK = 1; // metres, one stone of the edge
const WALL = 0.45; // metres from the edge of the bed to the middle of the stones, towards the water
const GAPS = 0.12; // this share of the stones has gone long ago; grass hangs over there
const STEPS_AT = [0.2, 0.72]; // of the way
const STEPS_WIDE = 2.6;
const BOATS = [{ at: 0.064, side: 1, paint: '#c9553f' }, { at: 0.487, side: 1, paint: '#3f8f8a' }]; // at: share of the way
const OLD_STONE = ['#dcd4c0', '#cfc7b4', '#d3ccb6', '#bfc0a2', '#aeb78c']; // the last ones with moss

const isInLake = ({ x, z }, room) => PONDS.some((pond) => shoreDistance(pond, x, z) > -room);

// A place beside the canal. off: metres from its middle, to its left
const beside = ({ x, z, dx, dz }, off) => ({ x: x - dz * off, z: z + dx * off });

// The place of the canal nearest to a crossing, and which way the path runs there
function crossingNear(x, z) {
  const row = canal.filter((p) => Math.hypot(p.x - x, p.z - z) < 14);
  const place = row.reduce((best, p) => (pathDistance(p.x, p.z) < pathDistance(best.x, best.z) ? p : best));
  const awayAt = (angle) => [-4, 4].reduce((sum, s) => sum + pathDistance(place.x + Math.cos(angle) * s, place.z + Math.sin(angle) * s), 0);
  let angle = 0;
  for (let a = 0; a < Math.PI; a += 0.05) if (awayAt(a) < awayAt(angle)) angle = a;
  return { ...place, turn: -angle, cross: Math.abs(Math.sin(angle - Math.atan2(place.dz, place.dx))) };
}

const topOf = (x, half, rise) => 0.34 + rise * (1 - Math.min(1, (x / half) ** 2)); // of a bridge, above the water

const KINDS = {
  stoneBridge: {
    build(b, { half }) {
      const [wide, rise, parts] = [2.9, 1.6, 11];
      const step = (half * 2) / parts;
      const across = [-wide / 3, 0, wide / 3];
      for (const way of [-1, 1]) for (const z of across) for (const y of [-0.75, 0]) {
        b.add('box', [way * (half - 0.35), y, z], [1, 0.75, wide / 3], COLORS.stone, { layer: 0 });
      }
      const [arch, inner] = [half - 0.9, 1.22]; // half of its width, and how high it is open: she can wade through
      for (let i = 0; i < 9; i++) {
        const angle = ((i + 0.5) / 9) * Math.PI;
        const [x, y] = [Math.cos(angle) * arch, Math.sin(angle) * (inner + 0.16) - 0.12];
        const turn = [0, 0, Math.atan2(Math.cos(angle) * inner, -Math.sin(angle) * arch)];
        const long = (Math.PI / 9) * Math.hypot(Math.sin(angle) * arch, Math.cos(angle) * inner) * 1.12;
        for (const z of across) b.add('box', [x, y, z], [long, 0.3, wide / 3], z === 0 ? COLORS.stone : COLORS.frame, { turn, layer: 1 });
      }
      for (let i = 0; i < parts; i++) {
        const x = (i + 0.5) * step - half;
        const slope = Math.atan2(topOf(x + 0.1, half, rise) - topOf(x - 0.1, half, rise), 0.2);
        const y = topOf(x, half, rise);
        const turn = [0, 0, slope];
        const long = (step / Math.cos(slope)) * 1.03;
        for (const z of across) b.add('box', [x, y - 0.14, z], [long, 0.28, wide / 3], COLORS.stone, { turn, layer: 2 });
        for (const way of [-1, 1]) {
          const under = Math.sqrt(Math.max(0, 1 - (x / arch) ** 2)) * inner; // the stones between arch and road
          const high = y - 0.26 - under;
          if (high > 0.2) b.add('box', [x, under + high / 2, way * (wide / 2 - 0.14)], [step, high, 0.26], COLORS.stone, { layer: 2 });
          b.add('box', [x, y + 0.3, way * (wide / 2 - 0.13)], [long, 0.62, 0.28], b.random() < 0.25 ? COLORS.moss : COLORS.stone, { turn, layer: 3 });
          b.add('box', [x, y + 0.66, way * (wide / 2 - 0.13)], [long, 0.14, 0.4], COLORS.frame, { turn, layer: 4 });
        }
      }
      for (const x of [-half, half]) for (const way of [-1, 1]) {
        b.add('box', [x, 0.75, way * (wide / 2 - 0.1)], [0.5, 1.1, 0.5], COLORS.stone, { layer: 3 });
        b.add('box', [x, 1.38, way * (wide / 2 - 0.1)], [0.62, 0.18, 0.62], COLORS.frame, { layer: 4 });
        if (x * way > 0) {
          b.add('box', [x, 1.66, way * (wide / 2 - 0.1)], [0.26, 0.36, 0.26], '#ffd98a', { layer: 4, isWindow: true });
          b.add('box', [x, 1.9, way * (wide / 2 - 0.1)], [0.42, 0.12, 0.42], '#4a4a52', { layer: 4 });
        }
      }
    },
  },
  woodBridge: {
    burnsDown: true,
    build(b, { half }) {
      const [wide, rise] = [2.6, 1.05];
      for (const way of [-1, 1]) {
        b.row([way * (half - 0.2), 0.1, -wide / 2], [way * (half - 0.2), 0.1, wide / 2], { size: 0.9, high: 0.4, deep: 0.5, color: COLORS.stone, layer: 0 });
        for (const x of [-1.5, 1.5]) b.leg([x, way * 1.12], topOf(x, half, rise) - 0.2, { wide: 0.26 });
      }
      for (const x of [-1.5, 1.5]) b.add('box', [x, 0.72, 0], [0.16, 0.18, 2.5], COLORS.beam, { layer: 1, burns: true });
      const tilt = (x) => Math.atan2(topOf(x + 0.1, half, rise) - topOf(x - 0.1, half, rise), 0.2);
      const along = (count, make) => { for (let i = 0; i < count; i++) make(((i + 0.5) / count - 0.5) * 2 * half, (2 * half) / count, i); };
      along(8, (x, step) => {
        const turn = [0, 0, tilt(x)];
        for (const way of [-1, 1]) {
          b.add('box', [x, topOf(x, half, rise) - 0.2, way * 0.95], [(step / Math.cos(turn[2])) * 1.03, 0.2, 0.2], COLORS.beam, { turn, layer: 1, burns: true });
          b.add('box', [x, topOf(x, half, rise) + 0.86, way * 1.2], [(step / Math.cos(turn[2])) * 1.03, 0.12, 0.14], COLORS.logs, { turn, layer: 4, burns: true });
        }
      });
      along(22, (x, step) => b.add('box', [x, topOf(x, half, rise) - 0.05, (b.random() - 0.5) * 0.08], [step - 0.03, 0.1, wide], COLORS.boards, { turn: [0, (b.random() - 0.5) * 0.03, tilt(x)], layer: 2, burns: true }));
      along(7, (x) => { for (const way of [-1, 1]) b.add('box', [x, topOf(x, half, rise) + 0.42, way * 1.2], [0.13, 0.95, 0.13], COLORS.beam, { layer: 3, burns: true }); });
    },
  },
  canalEdge: { // stones: { x, y, z, turn, side }, in metres from the middle of this thing
    build(b, { stones }) {
      for (const { x, y, z, turn, side } of stones) {
        const sunk = (b.random() - 0.5) * 0.07;
        const slip = [0, turn + (b.random() - 0.5) * 0.07, (b.random() - 0.5) * 0.05];
        b.add('box', [x, y - 0.2 + sunk, z], [BLOCK * 1.02, 0.95, 0.56], COLORS.stone, { turn: slip, layer: 0 });
        b.add('box', [x, y + 0.35 + sunk, z], [BLOCK * 1.01, 0.16, 0.7], OLD_STONE, { turn: slip, layer: 1, matter: 'stone' });
        // Under water stands a ledge, so that she can climb out everywhere
        b.add('box', [x - Math.sin(turn) * side * 0.5, y - 0.42, z - Math.cos(turn) * side * 0.5], [BLOCK * 1.02, 0.55, 0.5], COLORS.stone, { turn: [0, turn, 0], layer: 0 });
      }
    },
  },
  canalSteps: {
    build(b) { // down to the water, which lies at +z
      for (let i = 0; i < 4; i++) for (const x of [-0.65, 0.65]) {
        b.add('box', [x, 0.12 - i * 0.24, i * 0.42 - 0.35], [1.29, 0.4, 0.62], i > 1 ? ['#8f9a72', '#9aa27e'] : OLD_STONE, { layer: 0, matter: 'stone' });
      }
      for (const way of [-1, 1]) b.add('box', [way * 1.52, 0.14, 0.2], [0.42, 1, 1.7], COLORS.stone, { layer: 0 });
    },
  },
};

const crossings = [
  { kind: 'stoneBridge', ...crossingNear(187, -27) },
  { kind: 'woodBridge', ...crossingNear(146, -74) },
];

function siteOf(kind, options, seed) {
  const site = { kind, turn: 0, seed, isOnCanal: true, isOnWater: true, ...KINDS[kind], ...options };
  site.create = () => putTogether(site);
  return site;
}

function bridges() {
  return crossings.map(({ kind, x, z, level, half, turn, cross }, i) => {
    const long = (half + 0.7) / cross; // from its middle to the bank
    return siteOf(kind, { x, z, y: level, turn, half: long, reach: long + 0.4, height: 3.4, isBuilding: true, width: long * 2, depth: 3 }, 900 + i);
  });
}

// Along both sides, but for the bridges, the steps and the stones that are gone
function edges() {
  const steps = STEPS_AT.map((share, i) => {
    const place = canal[Math.round(share * canal.length)];
    const side = i % 2 ? -1 : 1;
    const { x, z } = beside(place, side * (place.half - WALL + 0.1));
    return siteOf('canalSteps', { x, z, y: place.level, turn: Math.atan2(place.dz * side, -place.dx * side), reach: 2, height: 1, place, side }, 950 + i);
  });
  const things = [];
  for (const side of [-1, 1]) {
    let group = null;
    let way = 0;
    let next = 0;
    for (let i = 1; i < canal.length; i++) {
      const [a, b] = [canal[i - 1], canal[i]];
      const [from, to] = [beside(a, side * (a.half - WALL)), beside(b, side * (b.half - WALL))];
      const long = Math.hypot(to.x - from.x, to.z - from.z);
      for (; next < way + long; next += BLOCK) {
        const share = (next - way) / long;
        const spot = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
        const isTaken = isInLake(spot, 0.5) || crossings.some((c) => pathDistance(spot.x, spot.z) < 1.9 && Math.hypot(c.x - spot.x, c.z - spot.z) < 9)
          || steps.some((s) => Math.hypot(s.x - spot.x, s.z - spot.z) < STEPS_WIDE / 2 + 1);
        if (isTaken || chance(Math.round(next), side + 2, 270) < GAPS) continue;
        const isFar = (stone, room) => Math.hypot(spot.x - stone.x, spot.z - stone.z) > room;
        if (!group || isFar(group[0], LENGTH) || isFar(group.at(-1), 3.5)) things.push(group = []);
        group.push({ ...spot, y: a.level + (b.level - a.level) * share, turn: Math.atan2(-(to.z - from.z), to.x - from.x), side });
      }
      way += long;
    }
  }
  return [...steps, ...things.map((stones, i) => {
    const middle = stones[Math.floor(stones.length / 2)];
    const own = stones.map((s) => ({ ...s, x: s.x - middle.x, y: s.y - middle.y, z: s.z - middle.z }));
    const reach = Math.max(...own.map((s) => Math.hypot(s.x, s.z))) + 0.7;
    return siteOf('canalEdge', { x: middle.x, y: middle.y, z: middle.z, stones: own, reach, height: 0.8 }, 1000 + i);
  })];
}

// They are tied to the edge, along the water.
const boats = () => BOATS.map(({ at, side, paint }, i) => {
  const place = canal[Math.round(at * canal.length)];
  return siteOf('boat', { ...THINGS.boat, ...beside(place, side * (place.half - WALL - 1.1)), y: place.level, turn: Math.atan2(-place.dz, place.dx), clock: 0, paint }, 970 + i);
});

// Everything that stands there. Like the things of the villages it sleeps until she or magic comes near.
export const canalSites = () => [...bridges(), ...edges(), ...boats()];

export const bridgeSites = bridges;
