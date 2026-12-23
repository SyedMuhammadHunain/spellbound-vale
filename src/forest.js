// Where the thousands of trees and stones stand. They sleep until something comes near, see sleepers.js.
import * as THREE from 'three';
import { chance, courses, groundHeight, HOUSES, noise, pondAt, PONDS, regionAt, riverAt, shoreDistance, TOWERS, TREES, VILLAGES, WALK_RADIUS } from './ground.js';
import { BIG, FALL } from './mountains.js';
import { pathDistance } from './paths.js';
import { createPlant, looks } from './trees.js';

const CELL = 5.2; // there is at most one tree or stone in a cell of this size

// How likely a cell holds a tree, and how likely a stone, in each region
const TREE_SHARE = { meadow: 0.006, hills: 0.018, stones: 0.008, wood: 0.17, forest: 0.74, slopes: 0.5, peak: 0.12 };
const STONE_SHARE = { meadow: 0.013, hills: 0.05, stones: 0.52, wood: 0.02, forest: 0.03, slopes: 0.05, peak: 0.13 };
// How many of 100 trees are of which kind
const KINDS = {
  meadow: { oak: 58, blossom: 22, small: 20 },
  hills: { pine: 58, oak: 27, small: 15 },
  stones: { pine: 45, birch: 40, small: 15 },
  wood: { birch: 48, oak: 17, blossom: 16, maple: 5, small: 14 },
  slopes: { pine: 46, tall: 24, birch: 14, small: 16 },
  peak: { pine: 62, small: 38 },
  forest: { tall: 52, pine: 20, oak: 15, small: 13 },
};
// Fruit trees stand round every village and round the garden. Close together there is mostly one kind.
const ORCHARDS = [
  { x: 0, z: 0, from: 17, to: 46, share: 0.08, kinds: ['apple', 'orange', 'plum', 'mango'] },
  ...Object.entries({ farm: ['apple', 'plum'], lake: ['mango', 'orange'], forest: ['plum', 'apple'], hill: ['apple', 'orange'], fort: ['orange', 'mango'] })
    .map(([name, kinds]) => ({ ...VILLAGES[name], from: VILLAGES[name].r, to: VILLAGES[name].r + 32, share: 0.13, kinds })),
];

// At the shore of each lake. The small ponds of the garden stay clear.
const LAKES = PONDS.filter((pond) => pond.wobble).map((pond, i) => ({ pond, kinds: [['willow', 'palm'], ['palm'], ['willow'], ['palm', 'willow']][i] }));
const SHORE_SHARE = 0.17;
const SHORE = 15; // metres
const STEEP = 1.15; // no tree holds on where the ground rises more than this for each metre
const UNDER_TREES = 0.17; // small trees between the tall ones, for each cell of the forest

// Which of two kinds grows here. Close together there is mostly one of them.
const byPatch = (kinds, x, z) => kinds[Math.floor(Math.min(0.99, Math.max(0, 0.5 + noise(x / 16, z / 16, 27) * 0.8)) * kinds.length)];

// The kind for a number from 0 to 1
function pick(kinds, share) {
  let left = share * 100;
  return Object.entries(kinds).find(([, part]) => (left -= part) < 0)[0];
}

// The kind of fruit tree that grows here, if there is one
function fruitAt(x, z, i, j) {
  const orchard = ORCHARDS.find((o) => Math.hypot(o.x - x, o.z - z) < o.to && Math.hypot(o.x - x, o.z - z) > o.from);
  if (!orchard || chance(i, j, 26) > orchard.share) return null;
  return byPatch(orchard.kinds, x, z);
}

function lakeTreeAt(x, z, i, j) {
  if (chance(i, j, 28) > SHORE_SHARE) return null;
  const lake = LAKES.find(({ pond }) => shoreDistance(pond, x, z) > -SHORE);
  if (lake) return byPatch(lake.kinds, x, z);
  const river = riverAt(x, z);
  return river?.edge > 3 && river.off - river.half < 9 ? 'willow' : null; // not up on the mountain
}

function shareOf(table, region) {
  let share = table.meadow;
  for (const [name, part] of Object.entries(region)) share += (table[name] - share) * part;
  return share;
}

// On a slope things stand as deep as the ground on their lower side.
const seatAt = (x, z, r) => Math.min(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => groundHeight(x + dx, z + dz)), groundHeight(x, z));
const isSteep = (x, z) => Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2 > STEEP;

function isOpen(x, z, room) {
  if (Math.hypot(x, z - 8) < 9) return false; // where the game begins
  if (Math.hypot(x, z) > WALK_RADIUS + 25) return false;
  if ([...TOWERS, ...HOUSES].some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 4 + room)) return false;
  if (Object.values(VILLAGES).some((v) => Math.hypot(v.x - x, v.z - z) < v.r + room)) return false;
  if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 4 + room)) return false;
  if (pathDistance(x, z) < 2.6 + room) return false;
  if (Math.hypot(x - BIG.x, z - BIG.z) < 9) return false; // the view from the top
  const river = riverAt(x, z);
  if (river && river.off - river.half < 1.5 + room) return false;
  if (Math.hypot(x - FALL.x(FALL.pool), z - FALL.z(FALL.pool)) < 27 + room) return false; // the waterfall is seen from all sides
  return !PONDS.some((p) => shoreDistance(p, x, z) > -2.5 - room);
}

function treeSite(look, x, z, i, j) {
  const tint = new THREE.Color(1, 1, 1).multiplyScalar(0.88 + chance(i, j, 14) * 0.2);
  tint.r *= 0.92 + chance(i, j, 15) * 0.2;
  const size = 0.76 + chance(i, j, 16) * 0.52;
  return { look, x, y: seatAt(x, z, 0.4) - 0.08, z, size, angle: chance(i, j, 17) * 6.28, tint };
}

function stoneSite(x, z, i, j) {
  const size = 0.55 + 4.4 * chance(i, j, 18) ** 5 + 0.9 * chance(i, j, 21);
  const look = (size > 1.3 ? 'boulder' : 'stone') + (chance(i, j, 19) > 0.5 ? 1 : 0);
  const stretch = new THREE.Vector3(1 + chance(i, j, 22) * 0.35, 0.8 + chance(i, j, 23) * 0.45, 1);
  const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color('#e8dcc4'), chance(i, j, 24)).multiplyScalar(0.88 + chance(i, j, 25) * 0.2);
  return { look, x, y: seatAt(x, z, size * 0.4), z, size, angle: chance(i, j, 17) * 6.28, tint, stretch };
}

// Flat stones across the river and the stream, just above the water. They are stones like all others.
const CROSSINGS = [{ course: 0, at: { x: FALL.x(70), z: FALL.z(70) }, apart: 1.15 }, { course: 1, at: { x: 160, z: 122 }, apart: 1.25 }, { course: 1, at: { x: 185, z: 186 }, apart: 1.3 }];
export function steppingStones() {
  return CROSSINGS.flatMap(({ course, at, apart }, c) => {
    const far = (p) => Math.hypot(p.x - at.x, p.z - at.z);
    const place = courses[course].reduce((best, p) => (far(p) < far(best) ? p : best));
    const count = 2 * Math.ceil(place.half / apart - 0.4) + 1;
    return Array.from({ length: count }, (_, i) => {
      const off = (i - (count - 1) / 2) * apart;
      const slip = (chance(i, c, 30) - 0.5) * 0.5;
      const [x, z] = [place.x - place.dz * off + place.dx * slip, place.z + place.dx * off + place.dz * slip];
      const size = apart * (0.86 + chance(i, c, 31) * 0.1);
      const r = size * 0.45;
      const y = Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => groundHeight(x + dx, z + dz))) - 0.05;
      const stretch = new THREE.Vector3(1.05, (place.level + 0.16 - y) / (0.72 * size), 1);
      return { look: i % 2 ? 'stone1' : 'stone0', x, y, z, size, angle: chance(i, c, 32) * 6.28, tint: new THREE.Color(0.95, 0.95, 0.92), stretch, isStep: true };
    });
  });
}

// The great rocks on both sides of the water where it leaps. The waterfall hangs on them, so they hold for ever.
const LEDGE = [
  { away: 91.5, side: -9.6, y: 48.9, size: 13, turn: 0.12 },
  { away: 90.5, side: 10, y: 48.6, size: 14, turn: 3.3 },
  { away: 91, side: 0, y: 49.4, size: 7.2, turn: 1.6 }, // under it
];
const ledgeSites = () => LEDGE.map(({ away, side, y, size, turn }) => (
  { look: 'great0', x: FALL.x(away, side), y, z: FALL.z(away, side), size, angle: Math.atan2(FALL.x(1) - FALL.x(0), FALL.z(1) - FALL.z(0)) + turn, tint: new THREE.Color(0.92, 0.94, 1), stretch: new THREE.Vector3(1, 1, 1), isFixed: true }));

// Where everything stands. The same on every start.
export function forestSites() {
  const sites = TREES.map(({ x, z }) => ({ look: 'oak', x, y: groundHeight(x, z), z, size: 1, angle: 0, tint: new THREE.Color(1, 1, 1) }));
  const small = [];
  const cells = Math.ceil((WALK_RADIUS + 25) / CELL);
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const x = (i + 0.18 + chance(i, j, 10) * 0.64) * CELL;
      const z = (j + 0.18 + chance(i, j, 11) * 0.64) * CELL;
      if (Math.hypot(x, z) > WALK_RADIUS + 25) continue;
      const region = regionAt(x, z);
      const cluster = 1 + noise(x / 28, z / 28, 12) * 0.9; // things like to stand together
      const trees = shareOf(TREE_SHARE, region) * (region.forest > 0.5 || region.slopes > 0.5 ? 1 : cluster);
      const stones = shareOf(STONE_SHARE, region) * cluster;
      const share = chance(i, j, 13);
      const special = lakeTreeAt(x, z, i, j) ?? fruitAt(x, z, i, j);
      if (special && isOpen(x, z, 1)) sites.push(treeSite(special, x, z, i, j));
      else if (share < trees) {
        const name = Object.entries(region).sort((a, b) => b[1] - a[1])[0];
        const look = pick(KINDS[name[1] > 0.3 ? name[0] : 'meadow'], chance(i, j, 20));
        if (isOpen(x, z, 2) && !isSteep(x, z)) sites.push(treeSite(look, x, z, i, j));
      } else if (share < trees + stones && isOpen(x, z, 0) && !pondAt(x, z)) sites.push(stoneSite(x, z, i, j));
      // A small one in the corner between four cells
      const [cx, cz] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
      if (chance(i, j, 29) > UNDER_TREES * regionAt(cx, cz).forest || !isOpen(cx, cz, 1)) continue;
      small.push(treeSite('small', cx, cz, i + 1000, j));
    }
  }
  sites.push(...small.filter((own) => !sites.some((s) => Math.abs(s.x - own.x) < 2 && Math.hypot(s.x - own.x, s.z - own.z) < 2)));
  sites.push(...steppingStones(), ...ledgeSites());
  for (const site of sites) {
    const { reach, height, isStone } = looks[site.look];
    site.reach = reach * site.size * (isStone ? 1.3 : 1);
    site.height = height * site.size * (isStone ? site.stretch.y : 1);
    site.create = () => createPlant(site);
  }
  return sites;
}
