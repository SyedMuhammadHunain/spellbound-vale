// What lives in the dark forest and does no harm: eyes that are gone when she looks, ravens that fly up,
// and boughs that creak and turn after her. Only the rules; dark-air.js draws them.
import * as THREE from 'three';
import { her } from './dark-glow.js';
import { chance, smooth } from './noise.js';

// Eyes
const SEEN = [9, 38]; // metres: nearer they are gone, further off nobody sees them
const LOOKED_AT = Math.cos(0.24); // radians from where she looks
const STAYS_AWAY = 4; // seconds after she has looked away
const [SHUTS, OPENS] = [0.12, 0.9]; // seconds
const BLINK = { every: [2, 6], for: 0.14 };

// spots: where a pair can be, { x, y, z }
export function createEyes(spots) {
  const list = spots.map(({ x, y, z }, i) => ({ position: new THREE.Vector3(x, y, z), open: 0, away: 0, blinkIn: BLINK.every[0] + chance(i, 1, 640) * BLINK.every[1], luck: chance(i, 2, 640) }));
  const way = new THREE.Vector3();
  return {
    list,
    // eyes: where the player looks from; forward: where to
    update(dt, eyes, forward) {
      for (const one of list) {
        const far = way.subVectors(one.position, eyes).length();
        if (far > 60) { one.open = 0; continue; }
        const isLooked = way.dot(forward) > far * LOOKED_AT;
        one.away = isLooked ? STAYS_AWAY : Math.max(0, one.away - dt);
        one.blinkIn -= dt;
        if (one.blinkIn < -BLINK.for) one.blinkIn = BLINK.every[0] + one.luck * (BLINK.every[1] - BLINK.every[0]);
        const isThere = one.away === 0 && far > SEEN[0] && far < SEEN[1];
        const goal = isThere && one.blinkIn > 0 ? 1 : 0;
        const step = dt / (goal > one.open ? (one.blinkIn < BLINK.for || !isThere ? OPENS : BLINK.for) : SHUTS);
        one.open = goal > one.open ? Math.min(goal, one.open + step) : Math.max(goal, one.open - step);
      }
    },
  };
}

// Ravens
const SCARES = 11; // metres
const FLIES_FOR = 3.5; // seconds until one is lost among the crowns
const BACK_AFTER = 30; // seconds, and only while she is away
const AWAY = 30; // metres
const RISES = 6; // metres per second
const FLEES = 5;

// spots: where one sits, { x, y, z }
export function createRavens(spots) {
  const list = spots.map(({ x, y, z }, i) => ({
    home: new THREE.Vector3(x, y, z), position: new THREE.Vector3(x, y, z), velocity: new THREE.Vector3(),
    state: 'sits', time: 0, yaw: chance(i, 1, 641) * 6.28, luck: chance(i, 2, 641),
  }));
  return {
    list,
    update(dt, feet) {
      for (const one of list) {
        const { position, velocity, home, luck } = one;
        one.time += dt;
        const far = Math.hypot(home.x - feet.x, home.z - feet.z);
        if (one.state === 'sits' && position.distanceTo(feet) < SCARES) {
          const angle = Math.atan2(home.z - feet.z, home.x - feet.x) + (luck - 0.5) * 2;
          velocity.set(Math.cos(angle) * FLEES, RISES * (0.7 + 0.6 * luck), Math.sin(angle) * FLEES);
          one.yaw = Math.atan2(velocity.x, velocity.z);
          Object.assign(one, { state: 'flies', time: -luck * 0.4 }); // not all at the same moment
        } else if (one.state === 'flies' && one.time > 0) {
          position.addScaledVector(velocity, dt);
          if (one.time > FLIES_FOR) Object.assign(one, { state: 'gone', time: 0 });
        } else if (one.state === 'gone' && one.time > BACK_AFTER && far > AWAY) {
          position.copy(home);
          one.state = 'sits';
        }
      }
    },
  };
}

// Boughs
const TURNS = 0.09; // radians, towards her
const CREAKS = 0.02;
const TURNS_FROM = 13; // metres from the trunk; further off the tree may be asleep, and nothing of it moves

// Adds to sway how far this part of a tree has turned round its trunk. center: the foot of the tree.
export function creak(sway, { position }, center, time) {
  const [x, z] = [position.x - center.x, position.z - center.z];
  const [hx, hz] = [her.x - center.x, her.z - center.z];
  const near = smooth((TURNS_FROM - Math.hypot(hx, hz)) / 6);
  if (near === 0) return sway;
  const between = Math.atan2(x * hz - z * hx, x * hx + z * hz); // from the bough to her
  const angle = near * (Math.sin(between) * TURNS + Math.sin(time * 0.7 + position.y + center.x) * CREAKS);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  sway.x += x * cos - z * sin - x;
  sway.z += x * sin + z * cos - z;
  return sway;
}
