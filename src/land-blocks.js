// The land as the physics engine feels it. Only what is needed stands there: around
// the player and under everything that moves. Squares nobody needs are taken away.
import RAPIER from '@dimforge/rapier3d-compat';
import { CASTLE, FLOORS, groundHeight, HOUSES, LAND_CELL, riverAt, TOWERS, TOWN_GROUND, VILLAGES } from './ground.js';

const CELLS = 5; // each square is this many land cells wide
const SQUARE = CELLS * LAND_CELL;
const DEPTH = 2;
const PILE_REACH = 14; // rubble of a tower or house lies within this distance
const UNNEEDED = 4; // seconds until a square is taken away

const buildings = [...TOWERS, ...HOUSES];
const villages = [...Object.values(VILLAGES), CASTLE];
// In the town, but not at the edge of the canal: there she climbs out more easily on joined land.
const isInTown = (x, z) => TOWN_GROUND.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 2) && !(riverAt(x, z)?.off < riverAt(x, z)?.half + 5);

// The land is made of thick three-sided blocks, because on a thin sheet big piles
// never stop trembling. Around buildings each block stands alone, which is calmest.
// The rest of a square is joined into one shape, which is fastest.
export function createLandBlocks(add, remove) {
  const squares = new Map(); // by number: { colliders, neededAt }
  const waiting = [];
  let time = 0;
  const floors = new Map(); // the floors in the air that are solid now, see ground.js: floor → collider

  function keepFloors() {
    for (const floor of FLOORS) {
      if (floors.has(floor)) continue;
      const { x, z, r, y } = floor;
      floors.set(floor, add(RAPIER.ColliderDesc.cylinder(DEPTH / 2, r).setTranslation(x, y - DEPTH / 2, z)));
    }
    for (const [floor, collider] of floors) {
      if (FLOORS.has(floor)) continue;
      remove(collider);
      floors.delete(floor);
    }
  }

  function build(i, j) {
    const colliders = [];
    const joined = [];
    const heights = [];
    for (let b = 0; b <= CELLS; b++) {
      for (let a = 0; a <= CELLS; a++) heights.push(groundHeight(i * SQUARE + a * LAND_CELL, j * SQUARE + b * LAND_CELL));
    }
    function addBlock(corners) {
      const points = new Float32Array(corners.flatMap(([a, b]) => {
        const [x, y, z] = [i * SQUARE + a * LAND_CELL, heights[b * (CELLS + 1) + a], j * SQUARE + b * LAND_CELL];
        return [x, y, z, x, y - DEPTH, z];
      }));
      const isNearBuilding = buildings.some((s) => Math.hypot(s.x - points[0], s.z - points[2]) < PILE_REACH)
        || villages.some((v) => Math.hypot(v.x - points[0], v.z - points[2]) < v.r + PILE_REACH / 2)
        || isInTown(points[0], points[2]);
      if (isNearBuilding) colliders.push(add(RAPIER.ColliderDesc.convexHull(points)));
      else joined.push(new RAPIER.ConvexPolyhedron(points, null));
    }
    for (let b = 0; b < CELLS; b++) {
      for (let a = 0; a < CELLS; a++) {
        addBlock([[a, b], [a + 1, b], [a, b + 1]]);
        addBlock([[a + 1, b], [a + 1, b + 1], [a, b + 1]]);
      }
    }
    if (joined.length > 0) {
      const places = joined.map(() => ({ x: 0, y: 0, z: 0 }));
      const turns = joined.map(() => ({ x: 0, y: 0, z: 0, w: 1 }));
      colliders.push(add(RAPIER.ColliderDesc.compound(joined, places, turns)));
    }
    return { colliders, neededAt: time };
  }

  const numberOf = (i, j) => (i + 500) * 1000 + j + 500;

  function forSquares(x, z, reach, act) {
    for (let i = Math.floor((x - reach) / SQUARE); i <= Math.floor((x + reach) / SQUARE); i++) {
      for (let j = Math.floor((z - reach) / SQUARE); j <= Math.floor((z + reach) / SQUARE); j++) act(i, j, numberOf(i, j));
    }
  }

  return {
    get count() { return squares.size; },

    // The ground is another one now: nothing of the old one may stay.
    clear() {
      for (const { colliders } of squares.values()) colliders.forEach(remove);
      for (const collider of floors.values()) remove(collider);
      squares.clear();
      floors.clear();
      waiting.length = 0;
    },

    // There must be land within reach of this place, now.
    need(x, z, reach) {
      forSquares(x, z, reach, (i, j, number) => {
        const square = squares.get(number);
        if (square) square.neededAt = time;
        else squares.set(number, build(i, j));
      });
    },

    // There should be land soon. One square is built at a time, so no picture is held up.
    expect(x, z, reach) {
      forSquares(x, z, reach, (i, j, number) => {
        const square = squares.get(number);
        if (square) square.neededAt = time;
        else if (!waiting.some((w) => w.number === number)) waiting.push({ i, j, number });
      });
    },

    update(dt) {
      time += dt;
      keepFloors();
      const next = waiting.shift();
      if (next && !squares.has(next.number)) squares.set(next.number, build(next.i, next.j));
    },

    // Call this after everything that lies on the land has said so.
    tidy() {
      for (const [number, { colliders, neededAt }] of squares) {
        if (time - neededAt < UNNEEDED) continue;
        colliders.forEach(remove);
        squares.delete(number);
      }
    },
  };
}
