// The storm cloud over the black castle. Whoever flies into it is pushed softly down to the gate, so that
// she comes to the castle on foot. Only the rule; dark-air.js draws the cloud.
import * as THREE from 'three';
import { LANDING, liftedShare } from './dark-forest.js';
import { CASTLE, GATE } from './dark-places.js';
import { groundHeight } from './ground.js';

export const CLOUD_REACH = 52; // metres from the middle of the castle
const PACE = 13; // metres per second
const SOFT = 2.2; // how quickly the push takes her over
const HIGH = 30; // metres over the gate, while she is far from it: over the walls
const LONGEST = 25; // seconds; then she is there, whatever happened
const WITHIN = Math.hypot(GATE.x - CASTLE.x, GATE.z - CASTLE.z) - 1; // metres; nearer than this she is inside the walls

export function createCloudPush() {
  const velocity = new THREE.Vector3();
  const wish = new THREE.Vector3();
  const spot = new THREE.Vector3(LANDING.x, groundHeight(LANDING.x, LANDING.z), LANDING.z);
  let age = null; // seconds since it took her; null while it does not
  let hasWalkedIn = false; // through the gate; until she leaves the reach of the cloud

  return {
    spot,
    get isOn() { return age !== null; },

    // moving: how fast she flies now. Returns how she is moved, as { velocity, isDown }, or null while she is free.
    // When isDown, she stands on spot.
    update(dt, place, isFlying, moving) {
      if (!isFlying) age = null;
      if (age === null) {
        const far = Math.hypot(place.x - CASTLE.x, place.z - CASTLE.z);
        if (far > CLOUD_REACH) hasWalkedIn = false;
        else if (!isFlying && far < WITHIN) hasWalkedIn = true;
        if (!isFlying || hasWalkedIn || liftedShare() >= 0.5 || far > CLOUD_REACH) return null;
        age = 0;
        velocity.copy(moving);
      }
      age += dt;
      const [dx, dz] = [spot.x - place.x, spot.z - place.z];
      const far = Math.hypot(dx, dz);
      const height = Math.max(spot.y + Math.min(HIGH, Math.max(0, far - 2) * 1.2), groundHeight(place.x, place.z) + Math.min(3, far));
      const up = THREE.MathUtils.clamp((height - place.y) * 1.6, -9, 11);
      // First up, then over, so that no wall holds her
      const share = THREE.MathUtils.clamp(1 - (height - place.y - 4) / 10, 0.2, 1);
      const pace = Math.min(PACE, far * 1.4) * share;
      wish.set(far > 0.01 ? (dx / far) * pace : 0, up, far > 0.01 ? (dz / far) * pace : 0);
      velocity.lerp(wish, 1 - Math.exp(-dt * SOFT));
      const isDown = (far < 0.6 && place.y - spot.y < 0.25) || age > LONGEST;
      if (isDown) age = null;
      return { velocity, isDown };
    },
  };
}
