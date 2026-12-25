// Where everything in Clatterburg stands. Only numbers, no pictures. Metres from the middle of the town;
// +x is east, where the gate is and Nell camps. The market is in the west, the King's yard behind it.
export const MIDDLE = { x: -390, z: -110 };
export const WALL = 38; // metres from the middle
export const GATE = 0.11; // half of the gate, as an angle
const PARTS = 36; // of the wall, the gate is two of them

// Angles go from east (0) towards south (+z)
const on = (angle, far) => ({ x: Math.cos(angle) * far, z: Math.sin(angle) * far });

// The wall in straight parts; none where the gate is
export const WALL_PARTS = Array.from({ length: PARTS }, (_, i) => [(i - 1) / PARTS, i / PARTS].map((t) => t * Math.PI * 2 + Math.PI / PARTS))
  .map(([a, b]) => [on(a, WALL), on(b, WALL)])
  .filter((part, i) => i !== 0 && i !== 1);

export const TOWERS = [0.2, -0.2, 1.25, 2.25, -2.25, -1.25].map((angle, i) => ({ ...on(angle, WALL), high: i < 2 ? 9 : 7 + (i % 3) * 1.6, lean: (i % 2 ? 1 : -1) * 0.07 }));
export const MARKET = { x: -7, z: 0, turn: Math.PI / 2 }; // it looks east
export const YARD = { x: -24, z: 0, r: 12.5 };
export const DRUMS = [{ x: 14, z: -11 }, { x: 4, z: 13 }, { x: -6, z: -17 }];
export const CATAPULTS = [{ x: 22, z: 9, turn: 1.6 }, { x: 8, z: -8, turn: 1.55 }];
export const RAM = { x: 27, z: -7, turn: 1.2 };
export const HUTS = [[18, -22, 0.5], [3, -27, 0.15], [-14, -25, -0.5], [20, 22, -2.5], [5, 27, -3.1], [-13, 24, 2.6], [29, -16, 1.0], [30, 15, -1.9]]
  .map(([x, z, turn]) => ({ x, z, turn }));
export const STALLS = [{ x: 9, z: 7, turn: 2.6 }, { x: 16, z: -5.5, turn: 0.35 }, { x: 0, z: -9, turn: 0.5 }, { x: -1, z: 9.5, turn: 2.5 }];
export const THINGS = { bath: { x: 12, z: 17 }, bell: { x: -2, z: 19 }, signpost: { x: 30, z: 3.6 }, boat: { x: 13, z: -18 }, barrel: { x: 19, z: 5 } };
export const BUNTING = [20, 10, 1];

// Where the 72 live and what they do there: rows along the street from the gate to the market, so that
// who comes in sees them all at once.
function homes() {
  const list = [];
  const add = (x, z, does, more) => list.push({ x, z, does, ...more });
  // Three at each great drum, beating it
  for (const drum of DRUMS) {
    for (const [dx, dz] of [[1.9, 0], [-0.7, 1.8], [-0.7, -1.8]]) add(drum.x + dx, drum.z + dz, 'drum', { kind: 'drummer', face: Math.atan2(dx, dz) });
  }
  // Hammering at the catapults and the ram
  for (const { x, z } of [...CATAPULTS, RAM]) for (const [dx, dz] of [[1.8, 1.2], [-1.6, -1.4]]) add(x + dx, z + dz, 'work', { face: Math.atan2(dx, dz) });
  // Behind and beside the stalls and the market
  for (const { x, z } of STALLS) for (const [dx, dz] of [[1.6, 0.4], [-1.3, 1.2], [0.2, -1.8]]) add(x + dx, z + dz, dx > 1 ? 'tease' : 'work');
  for (const dz of [-6, -3.6, -1.2, 1.2, 3.6, 6]) add(MARKET.x + 4.3, dz, Math.abs(dz) > 4 ? 'cheer' : 'idle', { face: -Math.PI / 2 });
  // Loose knots along the street
  const does = ['cheer', 'idle', 'tease', 'idle', 'work'];
  for (let i = 0; list.length < 72; i++) {
    const x = 25 - ((i * 7.3) % 27);
    const side = i % 2 ? 1 : -1;
    const z = side * (2.2 + ((i * 3.7) % 6.5));
    add(x + Math.sin(i * 5.1) * 0.8, z + Math.cos(i * 3.3) * 0.8, does[i % does.length]);
  }
  return list;
}

const world = ({ x, z, ...more }) => ({ ...more, x: x + MIDDLE.x, z: z + MIDDLE.z });
// Round things that goblins go round
const CIRCLES = [...DRUMS.map((d) => ({ ...d, r: 1.3 })), ...HUTS.map((h) => ({ ...h, r: 2.6 })), ...TOWERS.map((t) => ({ ...t, r: 1.7 })),
  ...CATAPULTS.map((c) => ({ ...c, r: 1.3 })), { ...THINGS.barrel, r: 0.8 }, { ...THINGS.bath, r: 1.2 }, { ...THINGS.boat, r: 2 }];

// For createGoblins (goblin-crowd.js), in places of the world
export const goblinPlaces = () => ({
  middle: { x: MIDDLE.x, y: 0, z: MIDDLE.z },
  radius: WALL + 14,
  homes: homes().map(world),
  walls: WALL_PARTS.map(([a, b]) => [a.x + MIDDLE.x, a.z + MIDDLE.z, b.x + MIDDLE.x, b.z + MIDDLE.z]),
  circles: CIRCLES.map(world),
  water: world(THINGS.barrel),
});
