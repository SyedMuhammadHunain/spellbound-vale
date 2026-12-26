// What the three trials share. All are bosses in the form of boss.js of the region kit: rules and data only.
import * as THREE from 'three';
import { ARENAS } from './beast-places.js';

export const HER_HIGH = 2; // metres above the floor up to which a blow on the floor reaches her
const way = new THREE.Vector3();
const { sin, cos, atan2, abs, hypot } = Math;

export const ahead = (facing, out = new THREE.Vector3()) => out.set(-sin(facing), 0, -cos(facing));
// The angle between where he looks and a place, without sign
export const off = (b, place) => {
  const turn = atan2(b.at.x - place.x, b.at.z - place.z) - b.facing;
  return abs(atan2(sin(turn), cos(turn)));
};
export const onFloor = (b, feet) => feet.y - b.floorAt(feet.x, feet.z) < HER_HIGH;
// Whether she stands in a fan before him, `far` long and `half` radians to each side
export const inFan = (b, feet, far, half) => onFloor(b, feet) && b.flat(b.at, feet) < far && off(b, feet) < half;
// A blow that lands on her wherever she is: the caller has looked whether she is in its way
export const hits = (b, feet) => b.strike({ at: feet.clone(), reach: 1 });
// Once in each attack
export const once = (b, from = 0.5) => {
  if (b.data.hasStruck || b.share < from) return false;
  b.data.hasStruck = true;
  return true;
};
export const stillOn = (b) => { b.data.hasStruck = false; };
// Whether a round stone or column stands between two places
export function hidden(b, from, to) {
  way.set(to.x - from.x, 0, to.z - from.z);
  const long = way.length() || 1;
  return (b.arena.stones ?? []).some((stone) => {
    const along = ((stone.x - from.x) * way.x + (stone.z - from.z) * way.z) / long;
    if (along <= 0 || along >= long) return false;
    return hypot(from.x + (way.x / long) * along - stone.x, from.z + (way.z / long) * along - stone.z) < stone.r;
  });
}
// Where a leap takes him: from where he is to `b.data.target`, in an arc
export function leap(b, high) {
  const share = Math.min(1, b.share / 0.85);
  b.at.lerpVectors(b.data.from, b.data.target, share);
  b.keepIn();
  b.at.y = b.floorAt(b.at.x, b.at.z);
  b.data.up = 4 * high * share * (1 - share);
}
export const arenaOf = (name) => {
  const { x, z, radius, standAt } = ARENAS[name];
  return { middle: { x, z }, radius, standAt, stones: [], endsAt: radius + 14, endsAbove: 30 };
};

// A howl or a roar pushes her away. The rules note it down, and the region's content carries her (see player.carry).
const SHOVE = 0.45; // seconds
export const shove = {
  // arena: she is pushed to its edge at most, for who leaves it far behind ends the fight
  begin(data, from, feet, metres, arena = null) {
    const [x, z] = [feet.x - from.x, feet.z - from.z];
    const long = Math.hypot(x, z) || 1;
    let [toX, toZ] = [feet.x + (x / long) * metres, feet.z + (z / long) * metres];
    if (arena) {
      const { middle, radius } = arena;
      const keeps = Math.max(radius - 1, Math.hypot(feet.x - middle.x, feet.z - middle.z));
      const out = Math.hypot(toX - middle.x, toZ - middle.z);
      if (out > keeps) [toX, toZ] = [middle.x + ((toX - middle.x) * keeps) / out, middle.z + ((toZ - middle.z) * keeps) / out];
    }
    data.shove = { x: toX - feet.x, z: toZ - feet.z, left: SHOVE };
  },
  update(data, player, dt) {
    const push = data.shove;
    if (!push) return;
    const share = Math.min(dt, push.left) / SHOVE;
    player.carry(new THREE.Vector3(push.x * share, 0, push.z * share));
    push.left -= dt;
    if (push.left <= 1e-6) data.shove = null;
  },
};
