// The small gardens at the houses: a low fence, beds with vegetables, flowers and a line with washing.
// Every house with shutters gets one where there is free ground beside or behind it. Asleep and awake like the houses.
import { COLORS, putTogether } from './building-parts.js';
import { cropShapes } from './crop-shapes.js';
import { fieldSites } from './field-things.js';
import { fieldAt } from './fields.js';
import { chance, groundHeight, HOUSES, TOWERS, TREES, VILLAGES, waterAt } from './ground.js';
import { pathDistance } from './paths.js';
import { TOWN_TREES, townSites } from './town.js';
import { villageSites } from './villages.js';

// Trees that stand already
const OLD_TREES = [...TREES, ...TOWN_TREES.map(([, x, z]) => ({ x, z }))];

// Everything that has houses. A new list of sites, such as that of a town, belongs in here.
const everything = () => [...villageSites(), ...fieldSites(), ...townSites()];

const SIZES = [[7, 4.4], [6, 4], [5, 3.5], [4, 3]]; // metres along the wall, and away from it
const GAP = 0.8; // between the house and its garden
const FROM_PATH = 2; // metres from the middle of a path
const FROM_TREES = 1.6;
const STEEPEST = 0.75; // metres from the lowest to the highest corner
const ORCHARDS = 0.6; // this share of the gardens has fruit trees beside it
const [FROM_WALLS, FROM_FENCE] = [2.9, 1.5]; // metres of a fruit tree
const FRUIT = ['apple', 'plum', 'orange'];

const SOIL = ['#6f4d31', '#7a5638', '#674629'];
const FLOWERS = [['#f08fb0', '#fbf3e2'], ['#f6d04a', '#e8604f'], ['#9f7fd8', '#f6d04a'], ['#e8604f', '#fbf3e2'], ['#6f9fe8', '#f08fb0']];
const FENCES = [COLORS.boards, ['#f1ead9', '#e8e0cc'], COLORS.logs, ['#b9a07a', '#ad9470']];
const VEGETABLES = ['cabbage', 'lettuce', 'pumpkin', 'tomato'];
const CLOTHS = ['#fbf6ea', '#f3e3c0', '#cfe0ea', '#e6a59a', '#8fb3c9', '#d9c27a', '#b9cf9a'];

const still = { part: 'still' };
const plant = { part: 'plant' }; // nobody is stopped by it

// Place of a point of a site in the world
const placeOf = ({ x, z, turn }, dx, dz) => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
// Metres from a place to the walls of a site; less than 0 inside
function wallsTo({ x, z, turn = 0, width, depth }, px, pz) {
  const [dx, dz] = [px - x, pz - z];
  const [across, along] = [Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) - width / 2, Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) - depth / 2];
  return Math.max(across, along) > 0 ? Math.hypot(Math.max(0, across), Math.max(0, along)) : Math.max(across, along);
}
const roomTo = (site, x, z) => (site.width ? wallsTo(site, x, z) : site.long ? wallsTo({ ...site, width: site.long, depth: 0.3 }, x, z) : Math.hypot(site.x - x, site.z - z) - (site.reach ?? 1));

const isHome = (site) => site.isBuilding && !site.isOnWater && site.create().pieces.some((piece) => piece.lives?.part === 'shutter');

// Is all of a garden on free, nearly level ground?
function isFree(garden, home, others) {
  const { width, depth } = garden;
  const village = VILLAGES[home.village];
  const heights = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) {
    const [x, z] = placeOf(garden, (i / steps - 0.5) * width, (j / steps - 0.5) * depth);
    if (pathDistance(x, z) < FROM_PATH || waterAt(x, z) || fieldAt(x, z)?.inside > -0.6) return false;
    if (village && Math.hypot(x - village.x, z - village.z) > village.r) return false;
    if (others.some((site) => site !== home && Math.hypot(site.x - x, site.z - z) < 14 && roomTo(site, x, z) < (site.isBuilding ? 1.1 : 0.35))) return false;
    if (OLD_TREES.some((tree) => Math.hypot(tree.x - x, tree.z - z) < FROM_TREES)) return false;
    heights.push(groundHeight(x, z));
  }
  return Math.max(...heights) - Math.min(...heights) < STEEPEST;
}

function findGarden(home, others) {
  const seed = Math.round(home.x * 5 + home.z * 11);
  const sides = chance(seed, 1, 300) < 0.5 ? [1, -1, 2] : [-1, 1, 2]; // right or left of the house, or else behind it
  for (const [width, depth] of SIZES) for (const side of sides) {
    const isBehind = side === 2;
    const out = (isBehind ? home.depth : home.width) / 2 + GAP + depth / 2;
    const back = isBehind ? 0 : Math.max(0, (width - home.depth) / 2 + 0.2); // not in front of the house
    const [x, z] = placeOf(home, isBehind ? 0 : side * out, isBehind ? -out : -back);
    const garden = { x, z, turn: home.turn + (side * Math.PI) / 2, width, depth, seed, home, village: home.village ?? 'garden' };
    if (isFree(garden, home, others)) return garden;
  }
  return null;
}

let found = null; // worked out once: [{ garden, trees }]
function findAll() {
  const others = [...everything(), ...HOUSES.map(({ x, z }) => ({ x, z, turn: 0, width: 7, depth: 5, isBuilding: true, isGardenHouse: true })),
    ...TOWERS.map(({ x, z }) => ({ x, z, width: 5.5, depth: 5.5, isBuilding: true }))];
  const homes = others.filter((site) => site.isGardenHouse || (site.create && isHome(site)));
  const gardens = [];
  for (const home of homes) {
    const garden = findGarden(home, [...others, ...gardens]);
    if (garden) gardens.push(garden);
  }
  const trees = [];
  for (const garden of gardens) {
    if (chance(garden.seed, 2, 300) > ORCHARDS) continue;
    const { home, seed } = garden;
    const village = VILLAGES[home.village];
    const look = FRUIT[Math.floor(chance(seed, 3, 300) * FRUIT.length)];
    let left = 1 + Math.round(chance(seed, 4, 300));
    for (let i = 0; i < 40 && left > 0; i++) {
      const angle = i * 2.4 + seed;
      const far = 5.5 + (i / 40) * 3.5;
      const [x, z] = [garden.x + Math.cos(angle) * far, garden.z + Math.sin(angle) * far];
      if (pathDistance(x, z) < 2.8 || waterAt(x, z) || fieldAt(x, z)?.inside > -2) continue;
      if (village && Math.hypot(x - village.x, z - village.z) > village.r - 1) continue;
      if (others.some((site) => roomTo(site, x, z) < (site.isBuilding ? FROM_WALLS : 1.3))) continue;
      if (gardens.some((other) => wallsTo(other, x, z) < FROM_FENCE)) continue;
      if ([...OLD_TREES, ...trees].some((tree) => Math.hypot(tree.x - x, tree.z - z) < 4.5)) continue;
      trees.push({ look, x, z, seed });
      left--;
    }
  }
  return { gardens, trees };
}

// A garden, seen from the house: x runs along the wall and +z away from it.
function build(b, { width, depth, seed }) {
  const luck = (n) => chance(seed, n, 301);
  const choose = (list, n) => list[Math.floor(luck(n) * list.length)];
  const [w, d] = [width / 2 - 0.15, depth / 2 - 0.15];
  const up = (x, z) => b.groundAt(x, z);

  // The fence on three sides; the house closes the fourth, with a way in on both sides of it.
  const paint = choose(FENCES, 1);
  const isPicket = luck(2) < 0.5;
  const gate = luck(3) < 0.5 ? -1 : 1; // and one in the long side
  for (const [x0, z0, x1, z1, isLong] of [[-w, -d, -w, d], [-w, d, w, d, true], [w, d, w, -d]]) {
    const long = Math.hypot(x1 - x0, z1 - z0);
    const posts = Math.round(long / 1.45);
    const turn = [0, Math.atan2(-(z1 - z0), x1 - x0), 0];
    const at = (share) => [x0 + (x1 - x0) * share, z0 + (z1 - z0) * share];
    for (let i = 0; i <= posts; i++) {
      const [x, z] = at(i / posts);
      if (i > 0 || !isLong) b.add('box', [x, up(x, z) + 0.36, z], [0.11, 0.84, 0.11], paint, { turn, layer: 0, burns: true, matter: 'wood', lives: still });
      if (i === posts || (isLong && i === Math.floor(posts / 2 + gate))) continue;
      const [mx, mz] = at((i + 0.5) / posts);
      for (const high of isPicket ? [0.5] : [0.3, 0.6]) {
        b.add('box', [mx, up(mx, mz) + high, mz], [long / posts, 0.09, 0.05], paint, { turn, layer: 1, burns: true, matter: 'wood', lives: still });
      }
      if (isPicket) for (const part of [0.3, 0.7]) {
        const [px, pz] = at((i + part) / posts);
        b.add('box', [px, up(px, pz) + 0.38, pz], [0.13, 0.66, 0.04], paint, { turn, layer: 1, burns: true, matter: 'wood', lives: still });
      }
    }
  }

  // Beds along the wall, each with one kind of vegetable
  const beds = Math.max(1, Math.min(3, Math.floor(width / 2.3)));
  const each = (width - 1.2) / beds;
  const first = Math.floor(luck(4) * VEGETABLES.length);
  for (let i = 0; i < beds; i++) {
    const [x, z] = [(i - (beds - 1) / 2) * each, -0.35];
    const [long, deep] = [each - 0.55, Math.min(1.5, depth - 2.4)];
    b.add('box', [x, up(x, z) + 0.05, z], [long, 0.26, deep], SOIL, { layer: 0, matter: 'plain', lives: still });
    const kind = VEGETABLES[(first + i) % VEGETABLES.length];
    const { x: sx, y: sy, z: sz } = cropShapes[`${kind}-loose`].size;
    const size = { cabbage: 0.42, lettuce: 0.38, pumpkin: 0.44, tomato: 0.17 }[kind] / Math.max(sx, sz);
    for (let n = 0; n < 6; n++) {
      const [px, pz] = [x + ((n % 3) - 1) * long * 0.31, z + (n < 3 ? -1 : 1) * deep * 0.24];
      const grown = size * (0.8 + 0.35 * b.random());
      const own = { layer: 0, burns: true, dry: true, matter: 'plain', lives: plant };
      if (kind === 'tomato' || kind === 'pumpkin') b.add('leaves', [px, up(px, pz) + (kind === 'tomato' ? 0.52 : 0.26), pz], kind === 'tomato' ? [0.36, 0.55, 0.36] : [0.42, 0.26, 0.42], ['#5f9f3f', '#558f3a'], own);
      b.add(`crop-${kind}`, [px + (kind === 'tomato' ? 0.12 : 0), up(px, pz) + 0.18 + (kind === 'tomato' ? 0.3 : (sy * grown) / 2), pz + 0.14], [sx * grown, sy * grown, sz * grown], '#ffffff', { ...own, turn: [0, n * 1.7, 0] });
    }
  }

  // Flowers inside the fence
  const colors = choose(FLOWERS, 5);
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - 0.5) * (width - 1);
    if (Math.abs(x) < 0.3) continue;
    const z = d - 0.3 - 0.1 * (i % 2);
    b.add('leaves', [x, up(x, z) + 0.16, z], [0.4, 0.32, 0.4], '#5f9f3f', { layer: 0, burns: true, dry: true, matter: 'plain', lives: plant });
    b.add('leaves', [x + 0.05, up(x, z) + 0.33, z], [0.27, 0.22, 0.27], colors[i % 2], { layer: 0, burns: true, dry: true, matter: 'plain', lives: plant });
  }

  // Against the wall of the house: a barrel for rain water, a bench, or nothing
  const extra = luck(7);
  const wallAt = -d + 0.15;
  if (extra < 0.35) {
    const y = up(0, wallAt);
    b.add('log', [0, y + 0.4, wallAt], [0.6, 0.8, 0.6], COLORS.boards, { layer: 0, burns: true, lives: still });
    for (const high of [0.18, 0.66]) b.add('log', [0, y + high, wallAt], [0.63, 0.07, 0.63], '#4a4f57', { layer: 0, lives: still });
    b.add('log', [0, y + 0.8, wallAt], [0.5, 0.03, 0.5], '#5fb0d8', { layer: 1, matter: 'plain', lives: still });
  } else if (extra < 0.7) {
    const y = up(0, wallAt);
    for (const x of [-0.45, 0.45]) b.add('box', [x, y + 0.2, wallAt], [0.1, 0.42, 0.3], COLORS.beam, { layer: 0, burns: true, lives: still });
    b.add('box', [0, y + 0.44, wallAt], [1.25, 0.07, 0.38], paint, { layer: 1, burns: true, matter: 'wood', lives: still });
  }

  if (luck(6) < 0.72) washing(b, { from: -w + 0.7, to: w - 0.7, z: d - 1.05, luck, choose, up });
}

// Washing on a line between two posts. What hangs on one peg flutters and flies away as one, see house-life.js.
function washing(b, { from, to, z, luck, choose, up }) {
  const high = 1.95;
  for (const x of [from, to]) b.post([x, z], up(x, z) - 0.1, up(x, z) + high + 0.1, { wide: 0.1, size: 1.1, lives: still });
  const [y0, y1] = [up(from, z) + high, up(to, z) + high];
  const long = to - from;
  const pieces = Math.round(long);
  const yAt = (share) => y0 + (y1 - y0) * share - 0.14 * Math.sin(share * Math.PI);
  for (let i = 0; i < pieces; i++) {
    const [a, c] = [i / pieces, (i + 1) / pieces];
    b.row([from + a * long, yAt(a), z], [from + c * long, yAt(c), z], { size: 2, high: 0.03, deep: 0.03, color: '#e6dcc0', layer: 2, burns: true, matter: 'plain', lives: still });
  }
  let x = from + 0.35;
  for (let n = 0; x < to - 0.75; n++) {
    const kind = ['shirt', 'sheet', 'towel', 'trousers'][Math.floor(luck(20 + n) * 4)];
    const wide = { shirt: 0.72, sheet: 1, towel: 0.42, trousers: 0.44 }[kind];
    if (x + wide > to - 0.2) break;
    const middle = x + wide / 2;
    const y = yAt((middle - from) / long);
    const color = choose(CLOTHS, 30 + n);
    const cloth = (dx, down, size) => b.add('box', [middle + dx, y - down - size[1] / 2, z], [...size, 0.025], color,
      { layer: 3, burns: true, dry: true, matter: 'plain', lives: { part: 'cloth', n, hinge: [middle, y, z], axis: [1, 0, 0], hangs: true, isWashing: true } });
    if (kind === 'shirt') { cloth(0, 0, [0.42, 0.62]); for (const side of [-1, 1]) cloth(side * 0.285, 0.02, [0.15, 0.3]); }
    else if (kind === 'trousers') { cloth(0, 0, [0.42, 0.26]); for (const side of [-1, 1]) cloth(side * 0.115, 0.26, [0.18, 0.52]); }
    else cloth(0, 0, kind === 'sheet' ? [0.98, 0.95] : [0.4, 0.68]);
    x += wide + 0.16;
  }
}

// home: the house it belongs to, with its x and z
export function gardenSites() {
  found ??= findAll();
  return found.gardens.map((garden) => {
    const site = { ...garden, kind: 'garden', isGarden: true, isBuilding: false, y: groundHeight(garden.x, garden.z), reach: Math.hypot(garden.width, garden.depth) / 2 + 0.2, height: 2.4, build };
    site.create = () => putTogether(site);
    return site;
  });
}

// Fruit trees beside some gardens: [{ look, x, z, seed }]
export const orchardTrees = () => (found ??= findAll()).trees;

// Do these two belong together, a house and its garden?
export function belongs(one, other) {
  const isOf = ({ site }, { center }) => Boolean(site?.isGarden) && site.home.x === center.x && site.home.z === center.z;
  return isOf(one, other) || isOf(other, one);
}
