// Where the thousands of trees and stones stand. They sleep until something comes near, see sleepers.js.
import * as THREE from 'three';
import { chance, groundHeight, HOUSES, noise, pondAt, PONDS, regionAt, shoreDistance, TOWERS, TREES, VILLAGES, WALK_RADIUS } from './ground.js';
import { pathDistance } from './paths.js';
import { createPlant, looks } from './trees.js';

const CELL = 5.2; // there is at most one tree or stone in a cell of this size

// How likely a cell holds a tree, and how likely a stone, in each region
const TREE_SHARE = { meadow: 0.006, hills: 0.018, stones: 0.008, wood: 0.16, forest: 0.62 };
const STONE_SHARE = { meadow: 0.013, hills: 0.05, stones: 0.52, wood: 0.02, forest: 0.03 };
const KINDS = {
  meadow: ['oak', 'oak', 'blossom', 'oak'],
  hills: ['pine', 'pine', 'oak'],
  stones: ['pine', 'birch'],
  wood: ['birch', 'birch', 'oak', 'blossom', 'birch'],
  forest: ['tall', 'tall', 'pine', 'tall', 'oak'],
};

const pick = (list, share) => list[Math.floor(share * list.length)];

function shareOf(table, region) {
  let share = table.meadow;
  for (const [name, part] of Object.entries(region)) share += (table[name] - share) * part;
  return share;
}

function isOpen(x, z, room) {
  if (Math.hypot(x, z - 8) < 9) return false; // where the game begins
  if (Math.hypot(x, z) > WALK_RADIUS + 25) return false;
  if ([...TOWERS, ...HOUSES].some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 4 + room)) return false;
  if (Object.values(VILLAGES).some((v) => Math.hypot(v.x - x, v.z - z) < v.r + room)) return false;
  if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 4 + room)) return false;
  if (pathDistance(x, z) < 2.6 + room) return false;
  return !PONDS.some((p) => shoreDistance(p, x, z) > -2.5 - room);
}

function treeSite(look, x, z, i, j) {
  const tint = new THREE.Color(1, 1, 1).multiplyScalar(0.88 + chance(i, j, 14) * 0.2);
  tint.r *= 0.92 + chance(i, j, 15) * 0.2;
  const size = (look === 'tall' || look === 'pine' ? 0.95 : 0.9) + chance(i, j, 16) * 0.5;
  return { look, x, y: groundHeight(x, z) - 0.08, z, size, angle: chance(i, j, 17) * 6.28, tint };
}

function stoneSite(x, z, i, j) {
  const size = 0.55 + 4.4 * chance(i, j, 18) ** 5 + 0.9 * chance(i, j, 21);
  const look = (size > 1.3 ? 'boulder' : 'stone') + (chance(i, j, 19) > 0.5 ? 1 : 0);
  const stretch = new THREE.Vector3(1 + chance(i, j, 22) * 0.35, 0.8 + chance(i, j, 23) * 0.45, 1);
  const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color('#e8dcc4'), chance(i, j, 24)).multiplyScalar(0.88 + chance(i, j, 25) * 0.2);
  return { look, x, y: groundHeight(x, z), z, size, angle: chance(i, j, 17) * 6.28, tint, stretch };
}

// Where everything stands. The same on every start.
export function forestSites() {
  const sites = TREES.map(({ x, z }) => ({ look: 'oak', x, y: groundHeight(x, z), z, size: 1, angle: 0, tint: new THREE.Color(1, 1, 1) }));
  const cells = Math.ceil((WALK_RADIUS + 25) / CELL);
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const x = (i + 0.18 + chance(i, j, 10) * 0.64) * CELL;
      const z = (j + 0.18 + chance(i, j, 11) * 0.64) * CELL;
      if (Math.hypot(x, z) > WALK_RADIUS + 25) continue;
      const region = regionAt(x, z);
      const cluster = 1 + noise(x / 28, z / 28, 12) * 0.9; // things like to stand together
      const trees = shareOf(TREE_SHARE, region) * (region.forest > 0.5 ? 1 : cluster);
      const stones = shareOf(STONE_SHARE, region) * cluster;
      const share = chance(i, j, 13);
      if (share < trees) {
        const name = Object.entries(region).sort((a, b) => b[1] - a[1])[0];
        const look = pick(KINDS[name[1] > 0.3 ? name[0] : 'meadow'], chance(i, j, 20));
        if (isOpen(x, z, 2)) sites.push(treeSite(look, x, z, i, j));
      } else if (share < trees + stones && isOpen(x, z, 0) && !pondAt(x, z)) sites.push(stoneSite(x, z, i, j));
    }
  }
  for (const site of sites) {
    const { reach, height, isStone } = looks[site.look];
    site.reach = reach * site.size * (isStone ? 1.3 : 1);
    site.height = height * site.size * (isStone ? site.stretch.y : 1);
    site.create = () => createPlant(site);
  }
  return sites;
}
