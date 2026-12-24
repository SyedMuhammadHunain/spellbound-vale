// Where people can walk: not through walls and things, not in water, not on steep ground. And the way from one place to another.
import { groundHeight, waterAt } from './ground.js';

const CELL = 0.8; // metres
const BODY = 0.36; // metres from the middle of a person to a wall
const SHORE = 0.7; // and to water
const STEEP = 0.75; // height for each metre
const MOST_LOOKED_AT = 9000; // cells; then there is no way
const SLIM = 0.2;
const CLOSE = 4; // cells; so near is near enough when the place itself is shut in

// What the things without a width take up: half of it along x, half along z, and how far beside the middle
const THINGS = {
  fence: ({ long }) => [long / 2, 0.15], stoneWall: ({ long }) => [long / 2, 0.35], fallenWall: ({ long }) => [long / 2, 1.4],
  haystack: () => [1.3, 1.3], bale: () => [0.75, 0.75], cart: () => [1.9, 0.95], barrel: () => [0.4, 0.4], crate: () => [0.55, 0.55],
  lantern: () => [0.25, 0.25], streetLamp: () => [0.25, 0.25], fishRack: () => [1.5, 0.45], woodPile: () => [1.15, 0.5, 0, 0.55], bench: () => [0.85, 0.35],
  sign: () => [0.55, 0.25, 0.35], basket: () => [0.4, 0.4], waterWheel: () => [2, 0.7], jetty: ({ long }) => [long / 2, 0.8],
  canalSteps: () => [1.5, 2], canalEdge: () => null, paving: () => null, boat: () => null,
};
// Porches, ovens and stairs that stand out from the walls: more room in front, and at the left side
const FRONT = { cabin: 1.7, stiltHouse: 1.5, inn: 1.3, cornerHouse: 1, weaver: 1.5, lookout: 1.6, clockTower: 0.2, windmill: 0.5, bakery: 0.8 };
const LEFT = { bakery: 2.6, chapel: 2.3 };

// The place a site takes up, as a turned box: { x, z, cos, sin, wide, deep }
function boxOf(site) {
  const { kind, x, z, turn = 0, width, depth } = site;
  let [wide, deep, asideX, asideZ] = [width / 2, depth / 2, 0, 0];
  if (width) {
    const [front, left] = [FRONT[kind] ?? 0, LEFT[kind] ?? 0];
    [wide, deep, asideX, asideZ] = [wide + 0.25 + left / 2, deep + 0.25 + front / 2, -left / 2, front / 2];
  } else {
    const own = THINGS[kind] ? THINGS[kind](site) : [site.reach, site.reach];
    if (!own) return null;
    [wide, deep, asideX = 0, asideZ = 0] = own;
  }
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: x + asideX * cos + asideZ * sin, z: z - asideX * sin + asideZ * cos, cos, sin, wide, deep, far: Math.hypot(wide, deep) + 1.5 };
}

// middle: { x, z, r }, where the people of a village stay. sites: all that stands there. trees: { x, z, thick }
export function createWays(middle, sites, trees = []) {
  const isHere = ({ x, z }) => Math.hypot(x - middle.x, z - middle.z) < middle.r + 10;
  const boxes = sites.filter(isHere).map(boxOf).filter(Boolean);
  const trunks = trees.filter(isHere);
  const count = Math.ceil((middle.r * 2) / CELL);
  const [left, top] = [middle.x - middle.r, middle.z - middle.r];
  const known = new Int8Array(count * count); // 0: not looked at yet, 1: free, -1: not

  function isFree(x, z, room = BODY) {
    if (Math.hypot(x - middle.x, z - middle.z) > middle.r) return false;
    for (const box of boxes) {
      const [dx, dz] = [x - box.x, z - box.z];
      if (Math.abs(dx) > box.far || Math.abs(dz) > box.far) continue;
      if (Math.abs(dx * box.cos - dz * box.sin) < box.wide + room && Math.abs(dx * box.sin + dz * box.cos) < box.deep + room) return false;
    }
    for (const tree of trunks) if (Math.hypot(x - tree.x, z - tree.z) < tree.thick + room) return false;
    for (const [dx, dz] of [[0, 0], [SHORE, 0], [-SHORE, 0], [0, SHORE], [0, -SHORE]]) if (waterAt(x + dx, z + dz)) return false;
    return Math.hypot(groundHeight(x + 0.5, z) - groundHeight(x - 0.5, z), groundHeight(x, z + 0.5) - groundHeight(x, z - 0.5)) < STEEP;
  }
  const cellOf = (x, z) => [Math.floor((x - left) / CELL), Math.floor((z - top) / CELL)];
  const placeOf = (i, j) => [left + (i + 0.5) * CELL, top + (j + 0.5) * CELL];
  function isOpen(i, j) {
    if (i < 0 || j < 0 || i >= count || j >= count) return false;
    const n = j * count + i;
    if (known[n] === 0) known[n] = isFree(...placeOf(i, j)) ? 1 : -1;
    return known[n] === 1;
  }
  // The free cell nearest to a place
  function openNear(x, z, most = 12) {
    const [i, j] = cellOf(x, z);
    for (let ring = 0; ring <= most; ring++) {
      let best = null;
      for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== ring || !isOpen(i + a, j + b)) continue;
        const far = Math.hypot(...placeOf(i + a, j + b).map((v, k) => v - [x, z][k]));
        if (!best || far < best.far) best = { far, cell: [i + a, j + b] };
      }
      if (best) return best.cell;
    }
    return null;
  }
  function isStraight([x0, z0], [x1, z1]) {
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3);
    for (let i = 1; i < steps; i++) if (!isFree(x0 + ((x1 - x0) * i) / steps, z0 + ((z1 - z0) * i) / steps, SLIM)) return false;
    return true;
  }

  let next = 0; // the cell that is looked at next, see learn

  return {
    isFree,
    // Looks at some more cells beforehand, so that no search for a way has to look at thousands at once.
    learn(some) {
      for (const end = Math.min(known.length, next + some); next < end; next++) isOpen(next % count, Math.floor(next / count));
      return next === known.length;
    },
    nearest(x, z) {
      if (isFree(x, z)) return [x, z];
      const cell = openNear(x, z);
      return cell && placeOf(...cell);
    },

    // Places to walk through, one after the other, or null when there is no way. The first is not where one stands.
    find(from, to) {
      const [start, end] = [openNear(...from), openNear(...to)];
      if (!start || !end) return null;
      let goal = end[1] * count + end[0];
      let closest = CLOSE;
      let instead = null;
      const first = start[1] * count + start[0];
      const costs = new Map([[first, 0]]);
      const came = new Map();
      const done = new Set();
      const heap = [[0, first]];
      const swap = (a, b) => { [heap[a], heap[b]] = [heap[b], heap[a]]; };
      while (heap.length > 0 && done.size < MOST_LOOKED_AT) {
        const [, n] = heap[0];
        const last = heap.pop();
        if (heap.length > 0) {
          heap[0] = last;
          for (let k = 0; ;) {
            const small = [2 * k + 1, 2 * k + 2].reduce((best, c) => (c < heap.length && heap[c][0] < heap[best][0] ? c : best), k);
            if (small === k) break;
            swap(k, small);
            k = small;
          }
        }
        if (done.has(n)) continue;
        done.add(n);
        if (n === goal) break;
        const [i, j] = [n % count, Math.floor(n / count)];
        const rest = Math.hypot(i - end[0], j - end[1]);
        if (rest < closest) [closest, instead] = [rest, n];
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          if ((!a && !b) || !isOpen(i + a, j + b)) continue;
          if (a && b && (!isOpen(i + a, j) || !isOpen(i, j + b))) continue; // not round a corner
          const next = (j + b) * count + i + a;
          const cost = costs.get(n) + (a && b ? 1.414 : 1);
          if (cost >= (costs.get(next) ?? Infinity)) continue;
          costs.set(next, cost);
          came.set(next, n);
          heap.push([cost + Math.hypot(i + a - end[0], j + b - end[1]), next]);
          for (let k = heap.length - 1; k > 0 && heap[k][0] < heap[(k - 1) >> 1][0]; k = (k - 1) >> 1) swap(k, (k - 1) >> 1);
        }
      }
      const isThere = done.has(goal);
      if (!isThere && instead === null) return null;
      if (!isThere) goal = instead;
      const cells = [];
      for (let n = goal; n !== undefined; n = came.get(n)) cells.unshift(placeOf(n % count, Math.floor(n / count)));
      if (isThere && isFree(...to)) cells.push(to);
      // Straight where nothing is in the way
      const way = [];
      let at = 0;
      while (at < cells.length - 1) {
        let next = at + 1;
        while (next + 1 < cells.length && next - at < 14 && isStraight(cells[at], cells[next + 1])) next++;
        way.push(cells[next]);
        at = next;
      }
      return way.length > 0 ? way : [cells[0]];
    },
  };
}
