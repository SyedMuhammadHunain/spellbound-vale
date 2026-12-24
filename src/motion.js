// What moves without being broken: boats rock on the water, sails of a windmill turn, cloths of a scarecrow flutter,
// buckets of wells go down and up.
// Every such site has a clock. It stands still at 0 while something is broken, so a healed boat goes on from there.
import * as THREE from 'three';
import { isDamaged } from './debris.js';
import { waterAt, waterHeight } from './ground.js';
import { waveHeight } from './waves.js';

// The long arm of a well: how far it leans up, and metres from where it turns to where the rope hangs
export const TILT = 0.36;
export const ARM = 2.14;
const DIPS = 0.68; // radians, until the bucket is in the water

const FRONT = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const matrix = new THREE.Matrix4();
const middle = new THREE.Vector3();
const spin = new THREE.Quaternion();
const facing = new THREE.Quaternion();
const back = new THREE.Vector3();

const MOTIONS = {
  // The angle, and how far up. A boat follows the wave below it, softly at first when it has been healed.
  rocking({ clock, x, z, turn }) {
    const pond = waterAt(x, z);
    if (!pond) return [0, 0];
    const [dx, dz] = [Math.cos(turn), -Math.sin(turn)]; // along the boat
    const share = Math.min(1, clock);
    const slope = (waveHeight(pond, x + dx, z + dz) - waveHeight(pond, x - dx, z - dz)) / 2;
    return [(Math.atan(slope) * 0.8 + Math.sin(clock * 0.9) * 0.03) * share, (waveHeight(pond, x, z) - waterHeight(pond)) * share];
  },
  fluttering: ({ clock, x }) => [0.1 * Math.sin(clock * 2.1 + x) + 0.05 * Math.sin(clock * 5.3), 0],
  turning: ({ clock }) => [clock * 0.55, 0],
  tilting: ({ draw = 0 }) => [-DIPS * draw, 0],
  drawing: () => [0, 0],
};
// How far the bucket of a well is away: to the side and up
const HANGS = {
  drawing: ({ draw = 0 }) => [0, -1.2 * draw],
  tilting: ({ draw = 0 }) => [Math.cos(TILT - DIPS * draw) - Math.cos(TILT), Math.sin(TILT - DIPS * draw) - Math.sin(TILT)].map((v) => v * ARM),
};

// Some things have several parts that turn, each about an own line: { at, axis }, seen from the front of the site.
// Their angles come from clock.js.
function turnAbout(site, { at, axis }, angle) {
  facing.setFromAxisAngle(UP, site.turn);
  middle.set(...at).applyQuaternion(facing).add(site);
  spin.setFromAxisAngle(back.set(...axis).applyQuaternion(facing), angle);
  return matrix.makeRotationFromQuaternion(spin).setPosition(middle.clone().sub(middle.clone().applyQuaternion(spin)));
}

// How the moving pieces are away from home now. They turn around site.hub, which looks to the front.
// part: what a piece says in moves. Of wells also: 'hangs' on the rope, 'fills' the bucket, 'glints' on the water
export function motionOf(site, part = true) {
  if (site.axes) return turnAbout(site, site.axes[part], site.angles?.[part] ?? 0);
  if (part === 'glints') {
    middle.copy(site);
    spin.setFromAxisAngle(UP, site.clock * 0.35);
    return matrix.makeRotationFromQuaternion(spin).setPosition(middle.clone().sub(middle.clone().applyQuaternion(spin)));
  }
  if (part !== true) {
    const [side, up] = HANGS[site.motion](site);
    middle.set(side + Math.sin(site.clock * 1.3 + site.x) * 0.025, up, Math.sin(site.clock * 1.7) * 0.02);
    if (part === 'fills' && !site.isFull) middle.y -= 0.12; // below the rim
    return matrix.makeTranslation(middle.applyAxisAngle(UP, site.turn));
  }
  const [angle, up] = MOTIONS[site.motion](site);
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
    let last;
    for (const piece of pieces) {
      if (!piece.moves) continue;
      if (piece.moves !== last) motionOf(site, last = piece.moves); // sets matrix
      spin.setFromRotationMatrix(matrix);
      piece.position.copy(piece.home.position).applyMatrix4(matrix);
      piece.rotation.copy(piece.home.rotation).premultiply(spin);
      piece.changed = true;
    }
  }
}
