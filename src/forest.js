// Where the thousands of trees and stones stand. They sleep until something comes near, see sleepers.js.
import * as THREE from 'three';
import { darkGrowthSites, darkTreeSites, inDark, isKept } from './dark-forest.js';
import { CASTLE, chance, ditchAt, groundHeight, HOUSES, noise, pondAt, PONDS, regionAt, growAt, isLevelled, riverAt, shoreDistance, TOWERS, TREES, VILLAGES, WALK_RADIUS } from './ground.js';
import { isKeptClear } from './story-places.js';
import { BIG, FALL } from './mountains.js';
import { fieldSites } from './field-things.js';
import { fieldAt } from './fields.js';
import { pathDistance } from './paths.js';
import { ledgeStones, oldStone, packStones, seatAt, steppingStones } from './stones.js';
import { TOWN_TREES, townSites } from './town.js';
import { DARK_KINDS } from './dark-trees.js';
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

const FIELD_SITES = [...fieldSites(), ...townSites()];
// Single ones beside the fields: look, x, z
export const FRUIT_TREES = [
  ['apple', 300, -33], ['orange', 204, -27], ['plum', 246, -33.5], ['apple', 279, -33.5], ['orange', 299.5, -20],
  ['plum', 301, 4], ['apple', 301.5, 19], ['mango', 246, 73], ['orange', 321.5, 57], ['plum', 295.5, 90.5],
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
  return (river?.edge > 3 || river?.isBuilt) && river.off - river.half < 9 ? 'willow' : null; // not up on the mountain
}

function shareOf(table, region) {
  let share = table.meadow;
  for (const [name, part] of Object.entries(region)) share += (table[name] - share) * part;
  return share;
}

const isSteep = (x, z) => Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2 > STEEP;

// Whether nothing is there that needs its place, such as a house or a path
function isClear(x, z, room) {
  if (Math.hypot(x, z - 8) < 9) return false; // where the game begins
  if (Math.hypot(x, z) > WALK_RADIUS + 25) return false;
  if ([...TOWERS, ...HOUSES].some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 4 + room)) return false;
  if (Object.values(VILLAGES).some((v) => Math.hypot(v.x - x, v.z - z) < v.r + Math.max(0, room))) return false;
  if (Math.hypot(CASTLE.x - x, CASTLE.z - z) < CASTLE.r + 2 + room || ditchAt(x, z) > 0) return false;
  // One sees the gate from the way; only mushrooms, which come with less than no room, may stand there
  if (room >= 0 && Math.abs(x - CASTLE.x) < 7 + room && z > CASTLE.z && z < CASTLE.z + 66) return false;
  if (FIELD_SITES.some((s) => Math.hypot(s.x - x, s.z - z) < s.reach + 1.8 + room)) return false;
  if ([...FRUIT_TREES, ...TOWN_TREES].some(([, tx, tz]) => Math.hypot(tx - x, tz - z) < 5 + room)) return false;
  if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 4 + room)) return false;
  if (pathDistance(x, z) < 2.6 + room) return false;
  if (isKeptClear(x, z, room)) return false;
  if (fieldAt(x, z)?.inside > -1.8 - room) return false;
  if (Math.hypot(x - BIG.x, z - BIG.z) < 9) return false; // the view from the top
  const water = riverAt(x, z);
  if (water?.isBuilt && water.off - water.half < 2.2 + room) return false; // the edges of the canal
  return true;
}

// The same, and not close to water
function isOpen(x, z, room) {
  if (!isClear(x, z, room)) return false;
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

// How large it is, and how to make its pieces
function finish(site) {
  const { reach, height, isStone } = looks[site.look];
  site.reach = reach * site.size * (isStone ? 1.3 : 1);
  site.height = height * site.size * (isStone ? site.stretch.y : 1);
  site.create = () => createPlant(site);
  return site;
}

// The ferns, thorns and mushrooms of the dark forest. They are not among the trees: no bird sits on them.
export const growthSites = (all) => darkGrowthSites(isOpen, seatAt, all.filter((s) => s.look in DARK_KINDS)).map(finish);

// One more tree at a place of its own. i and j are its luck.
export const plantedTree = (look, x, z, i, j) => finish(treeSite(look, x, z, i, j + 6000));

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
        if (!inDark(x, z) && isOpen(x, z, 2) && !isSteep(x, z)) sites.push(treeSite(look, x, z, i, j)); // there the great ones stand
      } else if (share < trees + stones && isOpen(x, z, 0) && !pondAt(x, z)) sites.push(oldStone(x, z, i, j));
      // A small one in the corner between four cells
      const [cx, cz] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
      if (inDark(cx, cz) || chance(i, j, 29) > UNDER_TREES * regionAt(cx, cz).forest || !isOpen(cx, cz, 1)) continue;
      small.push(treeSite('small', cx, cz, i + 1000, j));
    }
  }
  sites.push(...small.filter((own) => !sites.some((s) => Math.abs(s.x - own.x) < 2 && Math.hypot(s.x - own.x, s.z - own.z) < 2)));
  sites.push(...FRUIT_TREES.map(([look, x, z], i) => treeSite(look, x, z, i, 5000)));
  sites.push(...TOWN_TREES.map(([look, x, z], i) => treeSite(look, x, z, i, 5001)));
  const great = darkTreeSites(isOpen, seatAt);
  sites.push(...great);
  sites.push(...steppingStones(), ...ledgeStones());
  sites.push(...packStones(isClear, isOpen, sites));
  // No stone in a great trunk, and none where the story needs its place
  const isInTheWay = (s) => looks[s.look].isStone && inDark(s.x, s.z) && (isKept(s.x, s.z, 1) || great.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 2.6));
  return sites.filter((s) => !isInTheWay(s) && isAllowed(s)).map(finish);
}

// What the regions leave of it: see level, clear and grows in region-list.js
function isAllowed({ look, x, z }) {
  if (isLevelled(x, z, 1)) return false;
  const share = growAt(x, z, looks[look].isStone ? 'stones' : 'trees');
  return share === 1 || chance(Math.round(x * 7), Math.round(z * 7), 931) < share;
}
