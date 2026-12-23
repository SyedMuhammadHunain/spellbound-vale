// Where the falling water of the waterfall is, and how fast. Only numbers, no drawing.
import { PONDS, waterHeight } from './ground.js';
import { FALL } from './mountains.js';
import * as THREE from 'three';

const GRAVITY = 9.8;
const LEAP = 4.6; // metres per second away from the rock
const THICK = 0.9; // metres
export const HALF = 4; // half as wide as it is at the top

const bottom = waterHeight(PONDS.at(-1));
export const FALL_TIME = Math.sqrt((2 * (FALL.top - bottom)) / GRAVITY); // seconds
const [middleX, middleZ] = [FALL.x(0), FALL.z(0)];
export const OUT = { x: FALL.x(1) - middleX, z: FALL.z(1) - middleZ }; // the way out of the mountain

// Where water is that left the ledge age seconds ago, side metres from the middle
export function fallAt(age, side, out = new THREE.Vector3()) {
  const away = FALL.lip + LEAP * age;
  return out.set(FALL.x(away, side), FALL.top - (GRAVITY / 2) * age * age, FALL.z(away, side));
}

// A place seen from the waterfall. side: metres from its middle, front: metres in front of the water,
// age: seconds that water at this height has been falling. null above and below it.
export function seenFromFall({ x, y, z }) {
  if (y > FALL.top || y < bottom - 1) return null;
  const [dx, dz] = [x - middleX, z - middleZ];
  const age = Math.sqrt((2 * (FALL.top - y)) / GRAVITY);
  return { side: dz * OUT.x - dx * OUT.z, front: dx * OUT.x + dz * OUT.z - FALL.lip - LEAP * age, age };
}

// How fast the water falls at this place, or null where there is none.
// room: how far a thing there reaches to all sides
export function fallingWaterAt(place, room = 0) {
  const seen = seenFromFall(place);
  if (!seen || Math.abs(seen.side) > HALF + room || Math.abs(seen.front) > THICK + room) return null;
  return { x: OUT.x * LEAP, y: -GRAVITY * seen.age, z: OUT.z * LEAP };
}
