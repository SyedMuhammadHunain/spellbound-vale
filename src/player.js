// Walking and looking around.
import * as THREE from 'three';
import { groundHeight, TOWERS } from './ground.js';
import { createHand } from './hand-model.js';

const EYE_HEIGHT = 1.75;
const WALK_SPEED = 6;
const RUN_SPEED = 11;
const LOOK_SPEED = 0.0022;

const UP = new THREE.Vector3(0, 1, 0);

export function createPlayer(camera, physics) {
  const velocity = new THREE.Vector3();
  const before = new THREE.Vector3();
  const keys = new Set();
  const hand = createHand(camera);
  const move = new THREE.Vector3();
  const walker = physics.addWalker(new THREE.Vector3(0, groundHeight(0, 8), 8));
  const eyes = walker.feet.clone().setY(walker.feet.y + EYE_HEIGHT);
  // Start by looking at the first tower, so the first fireball hits something.
  let yaw = Math.atan2(eyes.x - TOWERS[0].x, eyes.z - TOWERS[0].z);
  let pitch = 0;

  addEventListener('keydown', (event) => keys.add(event.code));
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  return {
    hand,
    feet: walker.feet,
    eyes,
    velocity, // how fast the player really moves, not counting up and down
    get yaw() { return yaw; },
    get pitch() { return pitch; },

    look(dx, dy) {
      yaw -= dx * LOOK_SPEED;
      pitch = THREE.MathUtils.clamp(pitch - dy * LOOK_SPEED, -1.4, 1.4);
    },

    update(dt, seenHand, time) {
      before.copy(walker.feet);
      move.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'));
      const isWalking = move.lengthSq() > 0;
      if (isWalking) {
        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;
        move.normalize().applyAxisAngle(UP, yaw).multiplyScalar(speed * dt);
      }
      walker.move(move.x, move.z, dt);
      const { feet } = walker;
      if (dt > 0) velocity.subVectors(feet, before).setY(0).divideScalar(dt);
      eyes.x = feet.x;
      eyes.z = feet.z;
      eyes.y += (feet.y + EYE_HEIGHT - eyes.y) * (1 - Math.exp(-dt * 14)); // steps feel soft
      hand.update(dt, seenHand, isWalking, time);
    },
  };
}
