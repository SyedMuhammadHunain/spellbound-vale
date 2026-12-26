// The wind of the temple in the clouds. Only rules, nothing is drawn: who connects it moves her where this says.
// Three kites on the north shore of the lake mark it. After the guide's word it lifts whoever steps into it to the
// steps in 8 s. Who falls from the temple is set down on the shore like a feather; in a fight she is thrown back to the
// edge. Before the quest is open the clouds are closed and push her softly back. Nobody lands in the lake.
import * as THREE from 'three';
import { groundHeight } from './ground.js';
import { FLOOR, MIDDLE, placeAt, RADIUS, STEPS, templeFloor } from './sky-temple.js';

export const SHORE = { x: -95, z: -386 };
export const WIND_COLUMN = { x: SHORE.x, z: SHORE.z, r: 3 };
export const KITES = [[-5, 2], [0, -5], [5, 2]].map(([x, z]) => ({ x: SHORE.x + x, z: SHORE.z + z }));
export const RIDE = 8; // seconds
export const FELL = 12; // metres under the floor
export const TOSS = { seconds: 1.8, life: 10, edge: RADIUS - 5 };
export const FEATHER = { down: 14, across: 9 }; // metres a second, at most
const MOVED = 6; // metres between two pictures: more than the wind or a fall moves her
const STAYS = 5; // seconds after a fight in which a fall still ends on the terrace
export const CLOSED = { radius: 48, from: 80, push: 9 }; // from: that far over the lake the closed clouds begin

const { clamp, smoothstep } = THREE.MathUtils;
const TOP = () => new THREE.Vector3(MIDDLE.x, FLOOR - STEPS.count * STEPS.down + 0.2, MIDDLE.z + RADIUS + STEPS.count - 1.4); // the lowest step

// A place on a way through the air: up first, then over to the steps
function ridePlace(from, share, out = new THREE.Vector3()) {
  const to = TOP();
  const over = new THREE.Vector3(to.x, to.y + 9, to.z + 9);
  const up = new THREE.Vector3(from.x, to.y + 6, from.z);
  const t = smoothstep(share, 0, 1);
  const s = 1 - t;
  return out.set(0, 0, 0).addScaledVector(from, s ** 3).addScaledVector(up, 3 * s * s * t).addScaledVector(over, 3 * s * t * t).addScaledVector(to, t ** 3);
}

export function createWind() {
  let ride = null; // { from, age }
  let toss = null; // { from, to, age }
  let feather = null;
  let wasOn = false; // she has stood on the temple or flown near over it
  let last = null; // where it last carried her to
  let calm = Infinity; // seconds since a fight
  let rests = false; // set down on the shore, she is left there until she steps out of the column

  const wind = {
    isLifting: false, // the guide has said her word
    isOpen: false, // the quest is open: the clouds part
    get carries() { return ride ? 'ride' : toss ? 'toss' : feather ? 'feather' : null; },
    // Puts an end to it: F flies at once.
    letGo() { ride = toss = feather = null; wasOn = false; },

    // feet: where she is; fighting, flying. Returns { at } while the wind carries her (put her there),
    // { push } while the closed clouds push her, else null. hurts: life that this takes, see fight.js; never the last point.
    update(dt, state) {
      const { feet } = state;
      // Somebody else has put her elsewhere, as the fight does when it stands her up again: the wind lets her be.
      if (last && feet.distanceTo(last) > MOVED) wind.letGo();
      calm = state.fighting ? 0 : calm + dt;
      const said = step(dt, state);
      last = said?.at?.clone() ?? null;
      return said;
    },
  };
  function step(dt, { feet, fighting = false, flying = false, life = 100 }) {
    if (ride) {
      ride.age += dt;
      const at = ridePlace(ride.from, Math.min(1, ride.age / RIDE));
      if (ride.age >= RIDE) ride = null;
      wasOn = true;
      return { at };
    }
    if (toss) {
      toss.age += dt;
      const share = Math.min(1, toss.age / TOSS.seconds);
      const at = toss.from.clone().lerp(toss.to, smoothstep(share, 0, 1));
      at.y += Math.sin(share * Math.PI) * 6 * (1 - share * 0.4);
      if (share >= 1) toss = null;
      return { at };
    }
    if (feather) {
      if (flying) {
        wind.letGo();
        return null;
      }
      const at = feet.clone();
      const way = new THREE.Vector3(SHORE.x - at.x, 0, SHORE.z - at.z);
      way.clampLength(0, FEATHER.across * dt);
      at.add(way);
      const ground = groundHeight(at.x, at.z);
      const ashore = groundHeight(SHORE.x, SHORE.z);
      const isThere = Math.hypot(SHORE.x - at.x, SHORE.z - at.z) < 0.5;
      // High over the water until she is over the shore
      const least = isThere ? ground : ashore + 6;
      at.y = Math.max(least, at.y - FEATHER.down * clamp((at.y - least) / 30, 0.25, 1) * dt);
      if (isThere && at.y <= ground + 0.05) [feather, rests] = [null, true];
      return { at };
    }

    const floor = templeFloor(feet.x, feet.z);
    if (floor !== null && feet.y > floor - 1 && feet.y < floor + 30) wasOn = true;
    const far = Math.hypot(feet.x - MIDDLE.x, feet.z - MIDDLE.z);
    if (!wind.isOpen && flying && feet.y > CLOSED.from && far < CLOSED.radius) {
      const much = clamp((CLOSED.radius - far) / 8, 0.15, 1);
      return { push: new THREE.Vector3(feet.x - MIDDLE.x, 0, feet.z - MIDDLE.z).normalize().multiplyScalar(CLOSED.push * much * dt) };
    }
    if (wasOn && !flying && feet.y < FLOOR - FELL && far < 90) {
      wasOn = false;
      // Just after a fight, as after the last blow, she stays up on the terrace too.
      if (!fighting && calm > STAYS) {
        feather = {};
        return { at: feet.clone() };
      }
      const angle = Math.atan2(feet.x - MIDDLE.x, feet.z - MIDDLE.z);
      toss = { from: feet.clone(), to: placeAt(angle, TOSS.edge), age: 0 };
      return { at: feet.clone(), hurts: fighting ? clamp(life - 1, 0, TOSS.life) : 0 };
    }
    if (far > 90) wasOn = false;
    const isIn = Math.hypot(feet.x - WIND_COLUMN.x, feet.z - WIND_COLUMN.z) < WIND_COLUMN.r;
    rests &&= isIn;
    if (wind.isLifting && !flying && !rests && isIn && feet.y < FLOOR - 60) {
      ride = { from: feet.clone(), age: 0 };
      return { at: feet.clone() };
    }
    return null;
  }
  return wind;
}
