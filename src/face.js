// What her face does by itself: blinking, shutting her eyes, opening her mouth.
import * as THREE from 'three';

const BLINK_EVERY = [1.8, 5.5]; // seconds
const BLINK_TIME = 0.2;
const MOUTH = 0.55; // how far it opens for a spell
const PACE = 14;

// parts: the meshes of the face. Each has the movements 'blink' and 'open'.
// The model cannot smile, so the corners of her mouth are lifted here.
const MOUTH_AT = new THREE.Box3(new THREE.Vector3(-0.042, 0.012, 0.05), new THREE.Vector3(0.042, 0.062, 0.12));
const SMILE_UP = 0.0065; // metres
export function addSmile({ geometry }) {
  if (!geometry?.morphAttributes.position || geometry.morphAttributes.position.length > 2) return;
  const { position } = geometry.attributes;
  const lifted = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const place = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (!MOUTH_AT.containsPoint(place.fromBufferAttribute(position, i))) continue;
    const side = Math.abs(place.x) / 0.02;
    const near = THREE.MathUtils.smoothstep(0.042 - Math.abs(place.x), 0, 0.02) * (1 - THREE.MathUtils.smoothstep(Math.abs(place.y - 0.037), 0.01, 0.025));
    lifted.setXYZ(i, 0, SMILE_UP * Math.min(side * side, 1.4) * near, 0);
  }
  geometry.morphAttributes.position.push(lifted);
}

export function createFace(parts) {
  let untilBlink = 2;
  let shut = 0;
  let mouth = 0;
  const SMILE = 2; // the third movement, see addSmile

  return {
    update(dt, { isThrown = false, isCasting = false, squint = 0, smile = 0 } = {}) {
      const follow = 1 - Math.exp(-dt * PACE);
      shut += ((isThrown ? 1 : 0) - shut) * follow;
      mouth += ((isCasting ? MOUTH : 0) - mouth) * follow;
      untilBlink -= dt;
      if (untilBlink < -BLINK_TIME) untilBlink = THREE.MathUtils.randFloat(...BLINK_EVERY);
      const blink = untilBlink < 0 ? Math.min(1, 1.3 * Math.sin((-untilBlink / BLINK_TIME) * Math.PI)) : 0;
      for (const { morphTargetDictionary: names, morphTargetInfluences: shares } of parts) {
        shares[names.blink] = Math.max(shut, blink, squint);
        shares[names.open] = mouth;
        if (shares.length > SMILE) shares[SMILE] = smile;
      }
    },
  };
}
