// The three traps of the pyramid, as pure rules: sand that runs under her feet, jets of sand out of the walls, and a
// stone weight that swings. Each shows itself 1.2 s before it can do anything. They take no life: she is put back at
// the door of the room. Places are [x, z] from the middle of the pyramid.

export const WARNS = 1.2; // seconds
const STEP = 0.05; // the longest step in which the time is taken, so that no warning is ever jumped over

export const TRAPS = [
  { id: 'runs', room: 'sand', x0: 5.5, x1: 8.5, z0: -16.5, z1: -11.5, rests: 2.6, acts: 2.2, back: [3.8, -14] },
  { id: 'jets', room: 'weight', x0: 11.5, x1: 16.5, z0: -2.8, z1: -0.8, rests: 2.2, acts: 1, back: [14, -4] },
  { id: 'weight', room: 'weight', x0: 11.5, x1: 16.5, z0: 3.4, z1: 5, rests: 2, acts: 1.4, back: [14, -4] },
];
// Where the weight hangs in its swing, from -1 (in the west wall) to 1 (in the east wall)
export const swing = (share, side) => -Math.cos(share * Math.PI) * side;
const WEIGHT = { middle: 14, out: 3.4, half: 1.1 }; // metres

export function createTraps() {
  const traps = TRAPS.map((t) => ({ ...t, state: 'resting', age: 0, share: 0, side: 1, hasHit: false }));
  function step(dt, feet, isInRoom, happened) {
    for (const trap of traps) {
      trap.age += dt;
      const lasts = { resting: trap.rests, warning: WARNS, acting: trap.acts }[trap.state];
      if (trap.state === 'resting' && !isInRoom(trap.room)) trap.age = Math.min(trap.age, trap.rests / 2);
      if (trap.age >= lasts) {
        trap.age = 0;
        trap.state = { resting: 'warning', warning: 'acting', acting: 'resting' }[trap.state];
        trap.hasHit = false;
        if (trap.state === 'resting') trap.side = -trap.side; // the weight swings back next time
        happened.push({ trap, what: trap.state });
      }
      trap.share = trap.age / { resting: trap.rests, warning: WARNS, acting: trap.acts }[trap.state];
      if (trap.state !== 'acting' || trap.hasHit || !feet) continue;
      const [x, z, high] = feet;
      if (x < trap.x0 || x > trap.x1 || z < trap.z0 || z > trap.z1) continue;
      // She leaps over running sand; the weight and the jets reach up.
      if (trap.id === 'runs' && high > 0.5) continue;
      if (trap.id === 'weight' && Math.abs(x - (WEIGHT.middle + swing(trap.share, trap.side) * WEIGHT.out)) > WEIGHT.half) continue;
      trap.hasHit = true;
      happened.push({ trap, what: 'caught', back: trap.back });
    }
  }
  return {
    traps,
    // feet: [x, z, metres above the floor] from the middle of the pyramid, or null while nothing can catch her.
    // isInRoom(id): a trap begins only while she is there. Returns what happened: [{ trap, what, back }]
    update(dt, feet, isInRoom = () => true) {
      const happened = [];
      for (let left = dt; left > 1e-6; left -= STEP) step(Math.min(STEP, left), feet, isInRoom, happened);
      return happened;
    },
    reset() { for (const trap of traps) Object.assign(trap, { state: 'resting', age: 0, share: 0 }); },
  };
}
