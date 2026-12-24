// Finds out when something heavy just misses her.
import * as THREE from 'three';

const NEAR = 2; // metres from the middle of her body
const COMING = 7; // from here it is watched
const FAST = 5; // metres per second
const HEAVY = 0.05; // cubic metres
const LOOK = 0.05; // seconds between two looks
const MIDDLE = 0.7; // metres above her feet
const HIT_FOR = 0.8; // seconds after something hit her

const [away, way] = [new THREE.Vector3(), new THREE.Vector3()];

export function createNearMiss() {
  const coming = new Map(); // piece: how near it was
  let untilLook = 0;
  let sinceHit = Infinity;

  return {
    hit() { sinceHit = 0; },

    // True in the moment when something has missed her
    update(dt, structures, feet) {
      sinceHit += dt;
      if ((untilLook -= dt) > 0) return false;
      untilLook = LOOK;
      let hasMissed = false;
      for (const [piece, nearest] of coming) {
        away.copy(piece.position).sub(feet).y -= MIDDLE;
        // The nearest place on its way since the last look
        way.copy(piece.velocity).multiplyScalar(-LOOK);
        const share = way.lengthSq() > 0 ? THREE.MathUtils.clamp(-away.dot(way) / way.lengthSq(), 0, 1) : 0;
        const now = Math.min(nearest, away.clone().addScaledVector(way, share).length());
        coming.set(piece, now);
        const isPast = piece.state !== 'loose' || away.dot(piece.velocity) >= 0;
        if (!isPast) continue;
        coming.delete(piece);
        if (now < NEAR && sinceHit > HIT_FOR) hasMissed = true;
      }
      for (const { center, pieces } of structures) {
        if (Math.hypot(center.x - feet.x, center.z - feet.z) > 45) continue;
        for (const piece of pieces) {
          if (piece.state !== 'loose' || piece.leaf || coming.has(piece)) continue;
          const { x, y, z } = piece.scale;
          if (x * y * z < HEAVY || piece.velocity.lengthSq() < FAST * FAST) continue;
          away.copy(piece.position).sub(feet).y -= MIDDLE;
          if (away.lengthSq() < COMING * COMING && away.dot(piece.velocity) < 0) coming.set(piece, away.length());
        }
      }
      return hasMissed;
    },
  };
}
