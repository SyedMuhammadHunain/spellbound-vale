// Where the camera is: in her eyes, or behind her.
import * as THREE from 'three';

const CAMERA_BACK = 3.6; // metres behind her
const CAMERA_SIDE = 0.65; // to the right, so she does not cover the aiming point
const CAMERA_UP = 0.1;
const CHANGE_TIME = 0.3; // seconds from one view to the other
const CAMERA_SIZE = 0.22; // kept free around the camera
const SHAKE_TIME = 0.4; // seconds
const SHAKE_MOST = 0.022; // radians
const TOO_CLOSE = 0.95; // nearer than this she would fill the screen

export function createView(camera, physics) {
  camera.rotation.order = 'YXZ';
  const eyes = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const way = new THREE.Vector3();
  const shoulder = new THREE.Vector3();
  const behind = new THREE.Vector3();
  let isBehind = false;
  let share = 0; // 0 is in her eyes, 1 is behind her
  let back = 0;
  let shakeLeft = 0;
  let shakeSize = 0;

  // Moves as far as nothing is in the way.
  function moveFreely(from, direction, distance, to) {
    return to.copy(from).addScaledVector(direction, physics.freeWay(from, direction, distance, CAMERA_SIZE));
  }

  return {
    get isBehind() { return isBehind; },
    get isInEyes() { return share === 0; },
    get isGirlVisible() { return camera.position.distanceTo(eyes) > TOO_CLOSE; },
    toggle() { isBehind = !isBehind; },

    // A blast nearby, seen through her eyes. speed is how hard it pushes.
    shake(speed) {
      if (shakeLeft > 0) return;
      shakeLeft = SHAKE_TIME;
      shakeSize = Math.min(speed / 12, 1) * SHAKE_MOST;
    },

    // The point on the line of sight that is level with her. Nothing nearer can be a target.
    aimStart(point) {
      camera.getWorldDirection(forward);
      const distance = point.subVectors(eyes, camera.position).dot(forward);
      return point.copy(camera.position).addScaledVector(forward, Math.max(0, distance));
    },

    update(dt, newEyes, yaw, pitch) {
      eyes.copy(newEyes);
      const shaking = shakeSize * (shakeLeft / SHAKE_TIME) ** 2;
      camera.rotation.set(pitch + shaking * Math.sin(shakeLeft * 48), yaw + shaking * 0.6 * Math.cos(shakeLeft * 37), 0);
      shakeLeft = Math.max(0, shakeLeft - dt);
      camera.position.copy(eyes);
      share = THREE.MathUtils.clamp(share + (isBehind ? dt : -dt) / CHANGE_TIME, 0, 1);
      if (share > 0) {
        way.set(CAMERA_SIDE, CAMERA_UP, 0).applyEuler(camera.rotation);
        const sideways = way.length();
        moveFreely(eyes, way.normalize(), sideways, shoulder);
        way.set(0, 0, 1).applyEuler(camera.rotation);
        const free = physics.freeWay(shoulder, way, CAMERA_BACK, CAMERA_SIZE);
        back = Math.min(free, back + (CAMERA_BACK - back) * (1 - Math.exp(-dt * 8))); // in at once, out softly
        behind.copy(shoulder).addScaledVector(way, back);
        camera.position.lerp(behind, THREE.MathUtils.smoothstep(share, 0, 1));
      } else back = CAMERA_BACK;
      camera.updateMatrixWorld();
    },
  };
}
