// After the end the goblins mend their wall: a few run to what is broken, hammer, and piece by piece it goes back.
import { sendHome } from './debris.js';
import { MIDDLE, WALL } from './goblin-places.js';

export const WORKERS = 3; // for one hole
const RING = 5; // metres: what stands so near to the ring of the wall is wall
const LOOKS_EVERY = 1.5; // seconds
const PIECE_EVERY = 0.5;
const INSIDE = 2.2; // metres inside the wall, where they stand
const AT_WORK = 2; // metres from their spot

const isWall = (s) => !s.foe && s.center && Math.abs(Math.hypot(s.center.x - MIDDLE.x, s.center.z - MIDDLE.z) - WALL) < RING;
const isOff = (piece) => piece.state !== 'solid' && piece.state !== 'returning';

export function createMending({ crowd, structures }) {
  let wall = null;
  let workers = [];
  let untilLook = 0;
  let untilPiece = 0;

  function stop() {
    for (const goblin of workers) if (goblin.state === 'mending') crowd.go(goblin, 'home');
    workers = [];
    wall = null;
  }

  function begin() {
    wall = structures.find((s) => isWall(s) && s.pieces.some(isOff)) ?? null;
    if (!wall) return;
    const { x, z } = wall.center;
    const far = Math.hypot(x - MIDDLE.x, z - MIDDLE.z);
    const at = { x: x - ((x - MIDDLE.x) / far) * INSIDE, z: z - ((z - MIDDLE.z) / far) * INSIDE };
    const near = (g) => Math.hypot(g.at.x - at.x, g.at.z - at.z);
    workers = crowd.goblins.filter((g) => g.kind !== 'drummer' && ['home', 'wander'].includes(g.state)).sort((a, b) => near(a) - near(b)).slice(0, WORKERS);
    workers.forEach((goblin, i) => {
      goblin.spot.set(at.x + (i - 1) * 0.9 * ((z - MIDDLE.z) / far), at.z - (i - 1) * 0.9 * ((x - MIDDLE.x) / far));
      crowd.go(goblin, 'mending', 40);
    });
  }

  return {
    get wall() { return wall; },
    get workers() { return workers; },
    update(dt, isPeaceful) {
      if (!isPeaceful) return stop();
      if (!wall) {
        if ((untilLook -= dt) <= 0) {
          untilLook = LOOKS_EVERY;
          begin();
        }
        return;
      }
      const broken = wall.pieces.filter(isOff);
      // Her magic has chased them off, or there is nothing left to do.
      const busy = workers.filter((g) => g.state === 'mending');
      if (broken.length === 0 || busy.length === 0 || !structures.includes(wall)) return stop();
      if (!busy.some((g) => Math.hypot(g.at.x - g.spot.x, g.at.z - g.spot.y) < AT_WORK)) return;
      if ((untilPiece -= dt) > 0) return;
      untilPiece = PIECE_EVERY;
      sendHome(broken.sort((a, b) => a.home.position.y - b.home.position.y)[0]);
    },
  };
}
