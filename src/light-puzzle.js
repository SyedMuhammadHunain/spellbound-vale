// The two light puzzles of the pyramid, as pure rules: beams of light, mirrors that turn an eighth, and what a beam meets.
// Places are [x, z] from the middle of the pyramid. Directions are eighths: 0 east, 2 south, 4 west, 6 north.
// A mirror only turns, it never moves and never breaks, and a turn can always be turned on again: nothing is ever lost.

const REACH = 0.45; // metres from the middle of a mirror or a receiver that a beam still meets it
const MOST = 12; // bounces
const EIGHTH = Math.PI / 4;
const unit = (k) => [Math.cos(k * EIGHTH), Math.sin(k * EIGHTH)];

// source: a mirror under a hole in the ceiling; it throws the light the way it faces.
export const PUZZLES = {
  light: {
    door: 'light',
    mirrors: [
      { id: 'a', at: [-7, -13.5], turn: 0, isSource: true },
      { id: 'b', at: [-13, -13.5], turn: 0 },
      { id: 'c', at: [-13, -18.5], turn: 2 },
    ],
    receivers: [{ id: 'sun', at: [2, -18.5] }],
    walls: [],
    solution: { a: 4, b: 3, c: 1 },
  },
  statues: {
    door: 'statues',
    mirrors: [
      { id: 'd', at: [16.5, -13.5], turn: 0, isSource: true },
      { id: 'e', at: [16.5, -17], turn: 0 },
      { id: 'f', at: [18, -17], turn: 1 },
      { id: 'g', at: [14, -9.5], turn: 2, isSource: true },
      { id: 'h', at: [12.4, -9.5], turn: 0 },
      { id: 'i', at: [12.4, -6.5], turn: 1 },
    ],
    receivers: [{ id: 'east', at: [18, -6.5] }, { id: 'west', at: [16, -6.5] }],
    walls: [{ id: 'crack', a: [14.4, -7.4], b: [14.4, -5.6] }], // a cracked wall that has to be broken
    solution: { d: 6, e: 1, f: 3, g: 4, h: 1, i: 3 },
  },
};

// How far along a ray from p in d it meets the wall a–b, or Infinity
function meets([px, pz], [dx, dz], { a, b }) {
  const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
  const cross = dx * ez - dz * ex;
  if (Math.abs(cross) < 1e-9) return Infinity;
  const t = ((a[0] - px) * ez - (a[1] - pz) * ex) / cross;
  const u = ((a[0] - px) * dz - (a[1] - pz) * dx) / cross;
  return t > 0.01 && u >= 0 && u <= 1 ? t : Infinity;
}

// The first mirror or receiver that a ray from p in d meets: { along, thing }
function firstOn([px, pz], [dx, dz], things) {
  let best = null;
  for (const thing of things) {
    const [x, z] = [thing.at[0] - px, thing.at[1] - pz];
    const along = x * dx + z * dz;
    if (along < 0.1 || Math.abs(x * dz - z * dx) > REACH) continue;
    if (!best || along < best.along) best = { along, thing };
  }
  return best;
}

// The eighth a mirror that is turned to k throws a beam on that goes in d, or null if it only meets its edge
export function bounce(d, k) {
  const [n, way] = [unit(k), unit(d)];
  const dot = way[0] * n[0] + way[1] * n[1];
  if (Math.abs(dot) < 0.01) return null;
  const angle = Math.atan2(way[1] - 2 * dot * n[1], way[0] - 2 * dot * n[0]);
  return (Math.round(angle / EIGHTH) + 8) % 8;
}

// room(at, d): metres until the walls of the room. Returns the path of each beam and which receivers are lit.
export function trace(puzzle, turns, broken = new Set(), room = () => 22) {
  const paths = [];
  const lit = new Set();
  for (const source of puzzle.mirrors.filter((m) => m.isSource)) {
    const path = [source.at];
    let [from, d, last] = [source.at, turns[source.id], source];
    for (let n = 0; n < MOST && d !== null; n++) {
      const way = unit(d);
      const found = firstOn(from, way, [...puzzle.mirrors, ...puzzle.receivers].filter((t) => t !== last));
      const wall = Math.min(room(from, way), ...puzzle.walls.filter((w) => !broken.has(w.id)).map((w) => meets(from, way, w)));
      if (!found || found.along > wall) {
        path.push([from[0] + way[0] * wall, from[1] + way[1] * wall]);
        break;
      }
      const { thing } = found;
      path.push(thing.at);
      if (puzzle.receivers.includes(thing)) {
        lit.add(thing.id);
        break;
      }
      // Another beam's own mirror stands under its hole: it catches nothing from the side.
      d = thing.isSource ? null : bounce(d, turns[thing.id]);
      [from, last] = [thing.at, thing];
    }
    paths.push(path);
  }
  return { paths, lit };
}

export function createPuzzle(puzzle, { room } = {}) {
  const turns = Object.fromEntries(puzzle.mirrors.map((m) => [m.id, m.turn]));
  const broken = new Set();
  let solved = false;
  let now = trace(puzzle, turns, broken, room);
  function look() {
    now = trace(puzzle, turns, broken, room);
    solved ||= now.lit.size === puzzle.receivers.length;
  }
  return {
    ...puzzle, turns, broken,
    get paths() { return now.paths; },
    get lit() { return now.lit; },
    get isSolved() { return solved; }, // once solved, the door stays open
    turn(id, by = 1) {
      if (!(id in turns)) return;
      turns[id] = (turns[id] + by + 8) % 8;
      look();
    },
    // The mirror nearest to a place, within reach metres, or null
    mirrorAt([x, z], reach = 2.2) {
      let best = null;
      let least = reach;
      for (const m of puzzle.mirrors) {
        const far = Math.hypot(m.at[0] - x, m.at[1] - z);
        if (far < least) [best, least] = [m.id, far];
      }
      return best;
    },
    breakWall(id) {
      broken.add(id);
      look();
    },
    // For a saved game
    solve() {
      Object.assign(turns, puzzle.solution);
      for (const w of puzzle.walls) broken.add(w.id);
      look();
    },
  };
}

// What is still wrong in an unsolved puzzle, for the golden light: { mirror, at } to turn by E, then { wall, at } to
// break, or null. A mirror that only reflects does the same when turned half round; the one under the hole does not.
export function nextToDo(puzzle) {
  if (puzzle.isSolved) return null;
  const wrong = puzzle.mirrors.find((m) => (puzzle.turns[m.id] - puzzle.solution[m.id]) % (m.isSource ? 8 : 4) !== 0);
  if (wrong) return { mirror: wrong.id, at: wrong.at };
  const wall = puzzle.walls.find((w) => !puzzle.broken.has(w.id));
  return wall ? { wall: wall.id, at: [(wall.a[0] + wall.b[0]) / 2, (wall.a[1] + wall.b[1]) / 2] } : null;
}
