// The rules of flying: how fast, how softly, how high, and how she comes down.
import * as THREE from 'three';
import { ceilingElsewhere, groundHeight, LAND_CELL, waterAt, WALK_RADIUS, waterHeight } from './ground.js';

const FLY = { slow: 10, fast: 20, stopTime: 1 }; // metres per second, seconds
const BROOM = { slow: 22, fast: 40, stopTime: 2 };
const ABOVE_LOWEST = 185; // metres she can rise above the lowest land
const LIFT = 2; // metres she rises when she takes off
const LIFT_PACE = 4;
const EDGE_PACE = 1.6; // how softly she is slowed at the edges of the world
const SKIM = 0.7; // metres the broom stays above the ground
const SKIM_PACE = 5;
const SKIM_AHEAD = 0.25; // seconds she sees a slope coming
const DOWN_FASTEST = 60;
const DOWN_PACE = 1.6;
const DOWN_SLOWEST = 0.7;
const LEAN_MOST = 0.75; // radians, into a turn
const GENTLE = 12; // slower than this, touching the ground in free flight is a landing
const NEXT = { walk: 'fly', fly: 'broom', broom: 'land', land: 'fly' };

function lowestLand() {
  let lowest = Infinity;
  for (let x = -WALK_RADIUS; x <= WALK_RADIUS; x += LAND_CELL * 5) {
    for (let z = -WALK_RADIUS; z <= WALK_RADIUS; z += LAND_CELL * 5) {
      if (Math.hypot(x, z) < WALK_RADIUS) lowest = Math.min(lowest, groundHeight(x, z));
    }
  }
  return lowest;
}
export const HIGHEST = lowestLand() + ABOVE_LOWEST;

const surfaceAt = (x, z) => {
  const pond = waterAt(x, z);
  return pond ? Math.max(groundHeight(x, z), waterHeight(pond)) : groundHeight(x, z);
};

// Or less high over another ground, see realm.js
const PULL_RISE = 4; // metres per second, while the world is upside down

export function createFlight() {
  const velocity = new THREE.Vector3(); // what she has gathered
  const motion = new THREE.Vector3(); // how she moves now, with lifting and bobbing
  let mode = 'walk';
  let lift = 0;
  let lean = 0;
  let time = 0;
  let ceiling = HIGHEST; // a fight may raise it
  const top = () => ceilingElsewhere() ?? ceiling;

  // Slows her on the way out, so that there is no wall to bang into.
  function stayInside({ x, y, z }) {
    motion.y = Math.min(motion.y, (top() - y) * EDGE_PACE);
    const far = Math.hypot(x, z);
    if (far < 1) return;
    const outwards = (motion.x * x + motion.z * z) / far;
    const tooFast = outwards - Math.max(0, WALK_RADIUS - 1 - far) * EDGE_PACE;
    if (tooFast <= 0) return;
    motion.x -= (tooFast * x) / far;
    motion.z -= (tooFast * z) / far;
  }

  function skim({ x, y, z }) {
    const ahead = surfaceAt(x + motion.x * SKIM_AHEAD, z + motion.z * SKIM_AHEAD);
    const lowest = Math.max(surfaceAt(x, z), ahead) + SKIM;
    motion.y = Math.max(motion.y, (lowest - y) * SKIM_PACE);
  }

  // The broom leans to where she is pulled, to her right or left.
  function leanOver(dt) {
    const ahead = Math.hypot(velocity.x, velocity.z);
    const pull = ahead < 0.5 ? 0 : (motion.z * velocity.x - motion.x * velocity.z) / ahead; // motion is still what she wants
    lean += (THREE.MathUtils.clamp(pull / 26, -1, 1) * LEAN_MOST - lean) * (1 - Math.exp(-dt * 7));
  }

  return {
    get lean() { return lean; },
    velocity,
    get mode() { return mode; },
    // How high she may rise; a fight in the air can raise it. undefined: as always
    get ceiling() { return ceiling; },
    get top() { return top(); }, // as high as she may fly now
    set ceiling(y = HIGHEST) { ceiling = Math.max(HIGHEST, y); },
    get isFlying() { return mode !== 'walk'; },

    // The key was pressed.
    next() {
      if (mode === 'walk') {
        velocity.set(0, 0, 0);
        lift = LIFT;
      }
      mode = NEXT[mode];
    },
    stop() {
      mode = 'walk';
      velocity.set(0, 0, 0);
      lift = lean = 0;
    },

    // To the ground, softly
    comeDown() { if (mode !== 'walk') mode = 'land'; },

    // wish: where the player wants to go, one long, or zero. height: metres to what is below her.
    // pulledTo: while the world is upside down, the height that draws her up; else null
    // Returns how fast she moves, and where to.
    update(dt, { wish, isFast, place, height, pulledTo = null }) {
      time += dt;
      const { slow, fast, stopTime } = mode === 'broom' ? BROOM : FLY;
      const speed = mode === 'land' ? 0 : isFast ? fast : slow;
      const follow = 1 - Math.exp((-dt * 4) / stopTime);
      motion.copy(wish).multiplyScalar(speed);
      leanOver(dt);
      velocity.lerp(motion, follow);
      motion.copy(velocity);
      if (mode === 'land') {
        // Fast at first, soft at the end
        const down = Math.min(DOWN_FASTEST, DOWN_SLOWEST + Math.max(0, height) * DOWN_PACE);
        motion.y = velocity.y = -down;
      } else {
        const rise = lift * (1 - Math.exp(-dt * LIFT_PACE));
        lift -= rise;
        if (dt > 0) motion.y += rise / dt;
        motion.y += Math.cos(time * 1.9) * 0.13 / (1 + velocity.length());
        if (mode === 'broom') skim(place);
      }
      if (pulledTo !== null) motion.y = Math.min(PULL_RISE, (pulledTo - place.y) * 0.9) + Math.min(0, velocity.y) * 0.5; // looking down, she can dive a little
      stayInside(place);
      return motion;
    },

    // What came of it: moved is how fast she really went, isOnGround whether her feet touch something.
    touch(moved, isOnGround) {
      if (moved.distanceTo(motion) > 0.05 * motion.length() + 0.05) velocity.copy(moved);
      const isLanding = mode === 'land' || (mode === 'fly' && lift < 0.2 && motion.y < -0.5 && motion.length() < GENTLE);
      if (isOnGround && isLanding) this.stop();
    },
  };
}
