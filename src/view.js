// Where the camera is: in her eyes, or behind her.
import * as THREE from 'three';

const CAMERA_BACK = 3.2; // metres behind her
const FAST_BACK = 1.5; // and more when she flies fast
const FAST_WIDER = 8; // degrees
const FAST = [12, 40]; // metres per second
const CAMERA_SIDE = 0.6; // to the right, so she does not cover the aiming point
const CAMERA_ROUND = 0.2; // when the player looks at her from the front
const CAMERA_UP = 0.22;
const CHANGE_TIME = 0.3; // seconds from one view to the other
const CAMERA_SIZE = 0.22; // kept free around the camera
const SHAKE_TIME = 0.4; // seconds
const SHAKE_MOST = 0.022; // radians
const PULL_UP = 0.3; // metres higher for each metre that a giant's fight pulls the camera back
const PULLS = 1.2; // how quickly it goes back and comes again
const TOO_CLOSE = 0.85; // nearer than this she would fill the screen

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
  let pulled = 0; // metres further back, for what is very big
  let side = CAMERA_SIDE;
  let fast = 0;
  const { fov } = camera;
  let shakeLeft = 0;
  let shakeSize = 0;
  let quakeTime = 0;

  // Moves as far as nothing is in the way.
  let blocker = null; // (from, direction, distance) → how far the camera may go past a moving body

  function freeWay(from, direction, distance) {
    const free = physics.freeWay(from, direction, distance, CAMERA_SIZE);
    return blocker ? Math.min(free, blocker(from, direction, distance)) : free;
  }
  function moveFreely(from, direction, distance, to) {
    return to.copy(from).addScaledVector(direction, freeWay(from, direction, distance));
  }

  return {
    get isBehind() { return isBehind; },
    get isInEyes() { return share === 0; },
    get isGirlVisible() { return camera.position.distanceTo(eyes) > TOO_CLOSE; },
    toggle() { isBehind = !isBehind; },
    set blocker(value) { blocker = value; },
    isCalm: false, // true: no shaking, and the picture does not widen

    // A blast nearby, seen through her eyes. speed is how hard it pushes.
    shake(speed) {
      if (shakeLeft > 0 || this.isCalm) return;
      shakeLeft = SHAKE_TIME;
      shakeSize = Math.min(speed / 12, 1) * SHAKE_MOST;
    },

    // The point on the line of sight that is level with her. Nothing nearer can be a target.
    aimStart(point) {
      camera.getWorldDirection(forward);
      const distance = point.subVectors(eyes, camera.position).dot(forward);
      return point.copy(camera.position).addScaledVector(forward, Math.max(0, distance));
    },

    // speed: how fast she flies. turned: how far the camera is round her, from 0 behind her to 1 in front.
    // pull (degrees) and quake (radians): from the scene of a spell, see scenes.js
    // away: metres that the camera goes back in a fight with a giant, also from her eyes (arena.pull, see boss.js)
    update(dt, newEyes, yaw, pitch, { speed = 0, turned = 0, pull = 0, quake = 0, sink = 0, away = 0 } = {}) {
      eyes.copy(newEyes).y -= sink; // she is on her knees
      const shaking = shakeSize * (shakeLeft / SHAKE_TIME) ** 2;
      quakeTime = quake > 0 ? quakeTime + dt : 0;
      camera.rotation.set(pitch + shaking * Math.sin(shakeLeft * 48) + quake * Math.sin(quakeTime * 71), yaw + shaking * 0.6 * Math.cos(shakeLeft * 37) + quake * 0.7 * Math.sin(quakeTime * 53), 0);
      shakeLeft = Math.max(0, shakeLeft - dt);
      camera.position.copy(eyes);
      pulled += (away - pulled) * (1 - Math.exp(-dt * PULLS));
      if (away === 0 && pulled < 0.05) pulled = 0;
      share = THREE.MathUtils.clamp(share + (isBehind || pulled > 0 ? dt : -dt) / CHANGE_TIME, 0, 1);
      if (share > 0) {
        fast += (THREE.MathUtils.smoothstep(speed, ...FAST) - fast) * (1 - Math.exp(-dt * 3));
        side += (THREE.MathUtils.lerp(CAMERA_SIDE, CAMERA_ROUND, turned) - side) * (1 - Math.exp(-dt * 8));
        const wanted = CAMERA_BACK + FAST_BACK * fast + pulled;
        way.set(side, CAMERA_UP + pulled * PULL_UP, 0).applyEuler(camera.rotation);
        const sideways = way.length();
        moveFreely(eyes, way.normalize(), sideways, shoulder);
        way.set(0, 0, 1).applyEuler(camera.rotation);
        const free = freeWay(shoulder, way, wanted);
        back = Math.min(free, back + (wanted - back) * (1 - Math.exp(-dt * 8))); // in at once, out softly
        behind.copy(shoulder).addScaledVector(way, back);
        camera.position.lerp(behind, THREE.MathUtils.smoothstep(share, 0, 1));
      } else {
        back = CAMERA_BACK;
        fast = 0;
      }
      const wider = fov + (this.isCalm ? 0 : FAST_WIDER * fast * share - pull);
      if (Math.abs(wider - camera.fov) > 0.01) {
        camera.fov = wider;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
    },
  };
}
