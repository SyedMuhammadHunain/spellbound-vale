// What her face does by itself: blinking, shutting her eyes, opening her mouth.
import * as THREE from 'three';

const BLINK_EVERY = [1.8, 5.5]; // seconds
const BLINK_TIME = 0.2;
const MOUTH = 0.55; // how far it opens for a spell
const PACE = 14;

// parts: the meshes of the face. Each has the movements 'blink' and 'open'.
export function createFace(parts) {
  let untilBlink = 2;
  let shut = 0;
  let mouth = 0;

  return {
    update(dt, { isThrown = false, isCasting = false } = {}) {
      const follow = 1 - Math.exp(-dt * PACE);
      shut += ((isThrown ? 1 : 0) - shut) * follow;
      mouth += ((isCasting ? MOUTH : 0) - mouth) * follow;
      untilBlink -= dt;
      if (untilBlink < -BLINK_TIME) untilBlink = THREE.MathUtils.randFloat(...BLINK_EVERY);
      const blink = untilBlink < 0 ? Math.min(1, 1.3 * Math.sin((-untilBlink / BLINK_TIME) * Math.PI)) : 0;
      for (const { morphTargetDictionary: names, morphTargetInfluences: shares } of parts) {
        shares[names.blink] = Math.max(shut, blink);
        shares[names.open] = mouth;
      }
    },
  };
}
