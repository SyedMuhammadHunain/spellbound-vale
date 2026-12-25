// The ground plan of the pyramid: rooms, the ways between them and where the walls stand. Only numbers, nothing is drawn.
// Places are metres from the middle of the pyramid. z grows to the south; the door looks north.
export const PYRAMID = { x: -365, z: 265, half: 28, steps: 6, stepHigh: 5 };
export const WALL = 1; // metres thick; a room loses half of it on each side
export const DOOR_HIGH = 5; // of every way through a wall

export const ROOMS = [
  { id: 'entrance', x0: -3, x1: 3, z0: -28, z1: -20, high: 5 },
  { id: 'light', x0: -17, x1: 3, z0: -20, z1: -7, high: 8 }, // Hall of Light
  { id: 'garden', x0: -23, x1: -17, z0: -17, z1: -11, high: 5 }, // the dry garden, behind a golden crack
  { id: 'sand', x0: 3, x1: 11, z0: -17, z1: -11, high: 6 }, // the sand passage
  { id: 'statues', x0: 11, x1: 22, z0: -21, z1: -5, high: 9 }, // Hall of Statues
  { id: 'weight', x0: 11, x1: 17, z0: -5, z1: 9, high: 6 }, // the passage of the swinging weight
  { id: 'king', x0: -11, x1: 11, z0: -3, z1: 19, high: 11 }, // the King's Hall, 22 by 22
];

// The ways through the walls. along 'x': the wall runs along x, at z = at. door: what shuts it until a puzzle is solved.
export const WAYS = [
  { from: 'out', to: 'entrance', along: 'x', at: -28, a: -2.75, b: 2.75 },
  { from: 'entrance', to: 'light', along: 'x', at: -20, a: -2.75, b: 2.75 },
  { from: 'light', to: 'garden', along: 'z', at: -17, a: -16.5, b: -11.5, door: 'crack' },
  { from: 'light', to: 'sand', along: 'z', at: 3, a: -16.75, b: -11.25, door: 'light' },
  { from: 'sand', to: 'statues', along: 'z', at: 11, a: -16.75, b: -11.25 },
  { from: 'statues', to: 'weight', along: 'x', at: -5, a: 11.25, b: 16.75, door: 'statues' },
  { from: 'weight', to: 'king', along: 'z', at: 11, a: 2, b: 7.5 },
];

export const roomOf = (id) => ROOMS.find((room) => room.id === id);

// The room at a place in the world, or null. margin: how far inside the walls it has to be.
export function roomAt(x, z, margin = 0) {
  const [dx, dz] = [x - PYRAMID.x, z - PYRAMID.z];
  return ROOMS.find((r) => dx >= r.x0 + margin && dx <= r.x1 - margin && dz >= r.z0 + margin && dz <= r.z1 - margin) ?? null;
}

// Every wall once, though two rooms share it: { along, at, a, b, high, rooms }, without the ways. Above a way there is a
// piece that begins at DOOR_HIGH: it has from: DOOR_HIGH.
export function walls() {
  const lines = new Map(); // 'x:-20' → [{ a, b, high, room }]
  for (const room of ROOMS) {
    for (const [along, at, a, b] of [['x', room.z0, room.x0, room.x1], ['x', room.z1, room.x0, room.x1], ['z', room.x0, room.z0, room.z1], ['z', room.x1, room.z0, room.z1]]) {
      const key = `${along}:${at}`;
      if (!lines.has(key)) lines.set(key, []);
      lines.get(key).push({ a, b, high: room.high, room: room.id });
    }
  }
  const made = [];
  for (const [key, spans] of lines) {
    const [along, text] = key.split(':');
    const at = Number(text);
    const ways = WAYS.filter((way) => way.along === along && way.at === at);
    const stops = [...new Set([...spans, ...ways].flatMap(({ a, b }) => [a, b]))].sort((p, q) => p - q);
    for (let i = 0; i < stops.length - 1; i++) {
      const [a, b] = [stops[i], stops[i + 1]];
      const own = spans.filter((s) => s.a <= a && s.b >= b);
      if (own.length === 0) continue;
      const high = Math.max(...own.map((s) => s.high));
      const isWay = ways.some((w) => w.a <= a && w.b >= b);
      made.push({ along, at, a, b, high, from: isWay ? DOOR_HIGH : 0, rooms: own.map((s) => s.room) });
    }
  }
  return made.filter((wall) => wall.high > wall.from);
}

// Whether a way from a to b on the floor goes through a wall. open(door): whether that door is open.
export function isWalled(from, to, open = () => true) {
  const [p, q] = [{ x: from.x - PYRAMID.x, z: from.z - PYRAMID.z }, { x: to.x - PYRAMID.x, z: to.z - PYRAMID.z }];
  const shut = WAYS.filter((way) => way.door && !open(way.door));
  return [...walls().filter((w) => w.from === 0), ...shut].some(({ along, at, a, b }) => {
    const [u, v] = along === 'x' ? ['z', 'x'] : ['x', 'z'];
    if ((p[u] - at) * (q[u] - at) >= 0) return false;
    const cross = p[v] + ((at - p[u]) / (q[u] - p[u])) * (q[v] - p[v]);
    return cross >= a && cross <= b;
  });
}
