// What moves without being broken: boats rock on the water, sails of a windmill turn.
// Every such site has a clock. It stands still at 0 while something is broken, so a healed boat goes on from there.
import * as THREE from 'three';
import { isDamaged } from './debris.js';

const FRONT = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const matrix = new THREE.Matrix4();
const middle = new THREE.Vector3();
const spin = new THREE.Quaternion();
const facing = new THREE.Quaternion();
const back = new THREE.Vector3();

const MOTIONS = {
  // The angle, and how far up
  rocking: (clock) => [Math.sin(clock * 0.9) * 0.05, Math.sin(clock * 1.3) * 0.05],
  turning: (clock) => [clock * 0.55, 0],
};

// How the moving pieces are away from home now. They turn around site.hub, which looks to the front.
export function motionOf(site) {
  const [angle, up] = MOTIONS[site.motion](site.clock);
  facing.setFromAxisAngle(UP, site.turn);
  middle.set(...(site.hub ?? [0, 0, 0])).applyQuaternion(facing).add(site);
  spin.setFromAxisAngle(back.copy(FRONT).applyQuaternion(facing), angle);
  return matrix.makeRotationFromQuaternion(spin).setPosition(
    middle.clone().sub(middle.clone().applyQuaternion(spin)).addScaledVector(UP, up));
}

export function updateMotion(sites, dt) {
  for (const site of sites) {
    const pieces = site.isAwake ? site.structure.pieces : [];
    if (pieces.length > 0 && (isDamaged(site.structure) || pieces.some((p) => p.state !== 'solid'))) {
      site.clock = 0;
      continue;
    }
    site.clock += dt;
    if (pieces.length === 0) continue;
    const now = motionOf(site);
    spin.setFromRotationMatrix(now);
    for (const piece of pieces) {
      if (!piece.moves) continue;
      piece.position.copy(piece.home.position).applyMatrix4(now);
      piece.rotation.copy(piece.home.rotation).premultiply(spin);
      piece.changed = true;
    }
  }
}
