// Thousands of trees and stones. Most of them sleep: each is one cheap copy of a shape,
// and nothing else knows them. When magic, a falling thing or the player comes near,
// a sleeper wakes up and turns into the pieces that spells and physics work with.
import * as THREE from 'three';
import { isDamaged } from './debris.js';
import { chance, groundHeight, HOUSES, noise, pondAt, PONDS, regionAt, shoreDistance, TOWERS, TREES, WALK_RADIUS } from './ground.js';
import { createPlant, looks } from './trees.js';

const GRID = 16; // metres; sleepers are found by the square they stand in
const CELL = 5.2; // there is at most one tree or stone in a cell of this size
const WAKE_REACH = 6; // metres around the player; the camera behind her is in it too
const SLEEP_REACH = 12;
const CALM_TIME = 3; // seconds; then an unhurt tree sleeps again
const LOOK_EVERY = 0.25;
const FAST = 14; // metres per second; now she needs less room beside her, but more ahead
const FAST_REACH = 3.2;
const FAST_CALM = 1;
const LOOK_AHEAD = 0.35; // seconds
const MOST_READY = 80; // sleepers that are kept as pieces, because somebody aimed near them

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

const STILL = new THREE.Vector3();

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
  if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 4 + room)) return false;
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
  return sites;
}

// structures is the list of everything awake, which spells and physics share.
// onSleep(structure) is called when they should forget it.
export function createForest(structures, sites, { onSleep = () => {} } = {}) {
  const squares = new Map();
  const ready = new Set(); // sleepers that exist as pieces already
  const awake = new Set();
  const spot = new THREE.Vector3();
  let untilLook = 0;
  let time = 0;

  for (const site of sites) {
    const { reach, height, isStone } = looks[site.look];
    site.reach = reach * site.size * (isStone ? 1.3 : 1);
    site.height = height * site.size * (isStone ? site.stretch.y : 1);
    site.structure = null;
    site.isAwake = false;
    const key = numberOf(site.x, site.z);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(site);
  }

  function numberOf(x, z) { return Math.floor(x / GRID) * 4096 + Math.floor(z / GRID); }

  function sleepersNear({ x, y, z }, reach) {
    const found = [];
    const far = reach + 5;
    for (let i = Math.floor((x - far) / GRID); i <= Math.floor((x + far) / GRID); i++) {
      for (let j = Math.floor((z - far) / GRID); j <= Math.floor((z + far) / GRID); j++) {
        for (const site of squares.get(i * 4096 + j) ?? []) {
          if (site.isAwake || y > site.y + site.height + reach || y < site.y - reach - 2) continue;
          if (Math.hypot(site.x - x, site.z - z) < site.reach + reach) found.push(site);
        }
      }
    }
    return found;
  }

  function structureOf(site) {
    site.structure ??= createPlant(site);
    ready.add(site);
    if (ready.size > MOST_READY) {
      const [oldest] = ready;
      ready.delete(oldest);
      oldest.structure = null;
    }
    return site.structure;
  }

  function wake(site) {
    if (site.isAwake) return;
    structureOf(site);
    ready.delete(site);
    site.isAwake = true;
    site.calmSince = time;
    awake.add(site);
    structures.push(site.structure);
  }

  function sleep(site) {
    structures.splice(structures.indexOf(site.structure), 1);
    onSleep(site.structure);
    site.structure = null;
    site.isAwake = false;
    awake.delete(site);
  }

  return {
    sites,
    get awake() { return awake.size; },

    // The pieces of the sleepers here, to look at. They stay asleep.
    asleepNear: (point, reach) => sleepersNear(point, reach).map(structureOf),
    wakeNear(point, reach) { sleepersNear(point, reach).forEach(wake); },
    wake({ site }) { if (site) wake(site); },
    // isHit(middle, radius) says whether something reaches into this ball.
    wakeWhere(isHit) {
      const middle = new THREE.Vector3();
      for (const site of sites) {
        if (!site.isAwake && isHit(middle.set(site.x, site.y + site.height / 2, site.z), Math.max(site.height / 2, site.reach))) wake(site);
      }
    },

    update(dt, place, velocity = STILL) {
      const speed = velocity.length();
      const isFast = speed > FAST;
      time += dt;
      untilLook -= isFast ? LOOK_EVERY : dt; // at 40 m/s she is 2 m further in every picture
      if (untilLook > 0) return;
      untilLook = LOOK_EVERY;
      if (isFast) {
        for (let ahead = 0; ahead <= speed * LOOK_AHEAD; ahead += FAST_REACH) {
          sleepersNear(spot.copy(velocity).setLength(ahead).add(place), FAST_REACH).forEach(wake);
        }
      } else sleepersNear(place, WAKE_REACH).forEach(wake);
      for (const site of awake) {
        const isNear = Math.hypot(site.x - place.x, site.z - place.z) < SLEEP_REACH + site.reach;
        if (isNear || site.structure.pieces.some((p) => p.state !== 'solid') || isDamaged(site.structure)) site.calmSince = time;
        else if (time - site.calmSince > (isFast ? FAST_CALM : CALM_TIME)) sleep(site);
      }
    },
  };
}
