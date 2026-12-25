// The temple in the clouds, over the lake: where its parts stand, what she can walk on, and how it mends itself.
// The shapes are in sky-temple-shapes.js, clouds and light in sky-temple-view.js. Nothing is drawn here.
// Angles are atan2(x, z) from the middle: 0 is south, where the steps go down.
//
// Its parts are sites like those of the castle (see sleepers.js). The floor cannot be broken; columns and mirrors
// break, and 20 s later they are whole again. temple.update(dt) does that, mend() does it at once.
import * as THREE from 'three';
import { putTogether } from './building-parts.js';
import { isDamaged, rebuild, vanish } from './debris.js';
import { groundHeight } from './ground.js';
import * as part from './sky-temple-shapes.js';

export const MIDDLE = { x: -95, z: -335 };
export const FLOOR = 107; // 110 m above the water of the lake
export const RADIUS = 22; // of the terrace
export const RING = 18; // of the fight
export const CEILING = 176;
export const STEPS = { count: 8, deep: 1, down: 0.35, half: 4 }; // to the south
export const GARDEN = { radius: 6, out: 34, angles: [Math.PI / 2, -Math.PI / 2, (5 * Math.PI) / 6] };
export const BRIDGE_HALF = 1.3;
export const PILLAR = { out: 19.5, r: 0.75, count: 12 };
export const MIRROR = { out: 16, count: 6, wide: 2.4, high: 3.4, up: 2.3 }; // up: its middle above the floor
export const GREAT_MIRROR = { out: 20.6, radius: 4.2 };
export const MENDS = 20; // seconds after something broke
export const GONE = 2; // seconds that a loose piece lies about
export const MOST_LOOSE = 150;
const CELL = 7; // metres: the floor is cut into parts of this size

const { sin, cos, PI, hypot } = Math;
export const placeAt = (angle, out, y = FLOOR) => new THREE.Vector3(MIDDLE.x + sin(angle) * out, y, MIDDLE.z + cos(angle) * out);

export const pillarPlaces = Array.from({ length: PILLAR.count }, (_, i) => placeAt(((i + 0.5) / PILLAR.count) * PI * 2, PILLAR.out));
// Each with where it stands, and the middle of its glass, which the sun lance finds
export const mirrorPlaces = Array.from({ length: MIRROR.count }, (_, i) => {
  const angle = ((i + 0.5) / MIRROR.count) * PI * 2;
  return { n: i, angle, at: placeAt(angle, MIRROR.out), glass: placeAt(angle, MIRROR.out, FLOOR + MIRROR.up) };
});
export const gardenPlaces = GARDEN.angles.map((angle) => ({ angle, at: placeAt(angle, GARDEN.out) }));

// The height of what one can stand on there; null where there is only air.
export function templeFloor(x, z) {
  const [dx, dz] = [x - MIDDLE.x, z - MIDDLE.z];
  if (hypot(dx, dz) <= RADIUS) return FLOOR;
  const step = dz - (RADIUS - 0.6);
  if (step >= 0 && Math.abs(dx) <= STEPS.half && step < STEPS.count * STEPS.deep) return FLOOR - Math.ceil((step + 1e-9) / STEPS.deep) * STEPS.down;
  for (const { angle } of gardenPlaces) {
    const along = dx * sin(angle) + dz * cos(angle);
    const aside = Math.abs(dx * cos(angle) - dz * sin(angle));
    if (aside <= BRIDGE_HALF && along > 0 && along <= GARDEN.out) return FLOOR;
    if (hypot(along - GARDEN.out, aside) <= GARDEN.radius) return FLOOR;
  }
  return null;
}
// For creatures, foes and things that drop: the temple, or the land far below.
export const floorAt = (x, z) => templeFloor(x, z) ?? groundHeight(x, z);

// One part. build(builder) adds its pieces around x, FLOOR, z.
function site(name, x, z, { turn = 0, reach, height, isFixed = false, build }) {
  const own = { kind: name, part: name, x, y: FLOOR, z, turn, reach, height, seed: 1, isBuilding: true, village: 'temple', isFixed };
  own.create = () => {
    const structure = putTogether({ ...own, build });
    structure.site = own;
    for (const piece of structure.pieces) piece.isFixed = isFixed;
    return structure;
  };
  return own;
}

// The floor and all that carries her, cut into parts by a grid, so that no part is larger than a sleeper may be.
function floors() {
  const cells = new Map();
  for (const tile of part.floorTiles()) {
    const key = `${Math.round(tile.x / CELL)},${Math.round(tile.z / CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(tile);
  }
  return [...cells.values()].map((tiles) => {
    const x = tiles.reduce((s, t) => s + t.x, 0) / tiles.length;
    const z = tiles.reduce((s, t) => s + t.z, 0) / tiles.length;
    const reach = Math.min(8, Math.max(...tiles.map((t) => hypot(t.x - x, t.z - z))) + 2.2);
    return site('templeFloor', MIDDLE.x + x, MIDDLE.z + z, { reach, height: 1, isFixed: true, build: (b) => part.tiles(b, tiles, x, z) });
  });
}

export function templeSites() {
  const at = (name, place, options) => site(name, place.x, place.z, options);
  const columns = pillarPlaces.map((place) => at('templeColumn', place, { reach: 1.6, height: 9, build: (b) => part.column(b) }));
  const mirrors = mirrorPlaces.map((m) => at('templeMirror', m.at, { turn: m.angle + PI, reach: 1.9, height: 5, build: (b) => part.mirror(b) }));
  const great = at('templeGreatMirror', placeAt(PI, GREAT_MIRROR.out), { reach: 5.2, height: 11, build: (b) => part.greatMirror(b, GREAT_MIRROR.radius) });
  const gardens = gardenPlaces.map((g, i) => at('templeGarden', g.at, { turn: g.angle + PI, reach: 7.2, height: 6, build: (b) => part.garden(b, i) }));
  const lamps = [-1, 1].map((way) => at('templeLamp', placeAt(way * 0.22, RADIUS - 1), { reach: 1.2, height: 3, build: (b) => part.lamp(b) }));
  return [...floors(), ...columns, ...mirrors, great, ...gardens, ...lamps].map((own, i) => Object.assign(own, { seed: i + 1 }));
}

// What breaks lies 2 s and is gone; 20 s after it broke, it is all whole again.
export function createMending(structures) {
  const lies = new Map(); // piece → seconds that it has been loose
  const broke = new Map(); // structure → seconds since
  function mend() {
    for (const structure of structures) if (isDamaged(structure) || structure.pieces.some((p) => p.state !== 'solid')) rebuild(structure);
    lies.clear();
    broke.clear();
  }
  return {
    mend,
    get loose() { return lies.size; },
    update(dt) {
      for (const structure of structures) {
        let isBroken = false;
        for (const piece of structure.pieces) {
          if (piece.state === 'solid' || piece.state === 'returning') {
            lies.delete(piece);
            continue;
          }
          isBroken = true;
          if (piece.state !== 'loose' && piece.state !== 'resting') continue;
          const seconds = (lies.get(piece) ?? 0) + dt;
          lies.set(piece, seconds);
          if (seconds >= GONE) {
            vanish(piece);
            lies.delete(piece);
          }
        }
        if (!isBroken) broke.delete(structure);
        else if ((broke.get(structure) ?? 0) + dt < MENDS) broke.set(structure, (broke.get(structure) ?? 0) + dt);
        else {
          broke.delete(structure);
          rebuild(structure);
        }
      }
      let over = lies.size - MOST_LOOSE; // the oldest first
      for (const piece of lies.keys()) {
        if (over-- <= 0) break;
        vanish(piece);
        lies.delete(piece);
      }
    },
  };
}
