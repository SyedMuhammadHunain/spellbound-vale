// Walking, flying and looking around.
import * as THREE from 'three';
import { flowAt, groundHeight, TOWERS, waterAt, waterHeight } from './ground.js';
import { createFlight } from './flight.js';
import { createHand } from './hand-model.js';
import { TALL } from './proportions.js';

const LYING_VIEW = 1.2;
const STROLL_SPEED = 1.6;
const WALK_SPEED = 6;
const RUN_SPEED = 11;
const RUSH_SPEED = 14; // the fast run
const RUSH_AFTER = 1.5; // seconds of running
const RUSH_TIME = 0.8; // from the run to the fast run
const PACE_CHANGE = 12; // how quickly she gets to another speed
const PUSH_MOST = 0.7; // metres per second; so fast does a stream take her along while she stands
const PUSH_DEPTH = 0.7; // metres of water that push with all their strength
const LOOK_SPEED = 0.0022;
const TURN_PACE = 15; // how quickly she turns to where the player looks
const MOVES_FROM = 1; // metres per second; slower than this she counts as still
export const THROW_SPEED = 5; // a push must be at least this fast to knock her over
const LIE_LEAST = 1.2; // seconds
const LIE_MOST = 2;
const DOWN_HEIGHT = 1.5; // her hips are nearer to the ground than this when she has come down
const DOWN_SPEED = 2; // or she lies on something: slower than this
const DOWN_STILL = 0.6; // for this many seconds; at the top of a throw she is slow only for a moment
const RISE_TIME = 0.95;
const SAFE_TIME = 1; // after getting up, before she can be thrown again

const UP = new THREE.Vector3(0, 1, 0);

// eyeHeight: how high her eyes are, see proportions.js
export function createPlayer(camera, physics, { eyeHeight: EYE_HEIGHT } = TALL) {
  const velocity = new THREE.Vector3();
  const before = new THREE.Vector3();
  const keys = new Set();
  const hand = createHand(camera);
  const move = new THREE.Vector3();
  const flight = createFlight();
  const direction = new THREE.Euler(0, 0, 0, 'YXZ');
  const walker = physics.addWalker(new THREE.Vector3(0, groundHeight(0, 8), 8));
  const eyes = walker.feet.clone().setY(walker.feet.y + EYE_HEIGHT);
  // Start by looking at the first tower, so the first fireball hits something.
  let yaw = Math.atan2(eyes.x - TOWERS[0].x, eyes.z - TOWERS[0].z);
  let pitch = 0;
  let facing = yaw; // where she herself looks
  let isSteered = false; // a key moves her
  let body = null; // while she lies: the limp body, see physics.js
  let lyingFor = 0;
  let stillFor = 0;
  let rise = 1; // 0 is lying, 1 is standing
  let safeFor = 0;
  let isStrolling = false;
  let runFor = 0; // seconds she has been running
  const going = new THREE.Vector3(); // over the ground, in metres per second
  const drift = new THREE.Vector3(); // how the stream pushes her

  addEventListener('keydown', (event) => keys.add(event.code));
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  function lie(dt) {
    const { x, y, z } = body.place;
    // Up in the air nobody gets up.
    stillFor = body.speed < DOWN_SPEED ? stillFor + dt : 0;
    if (lyingFor > 0 || y - groundHeight(x, z) < DOWN_HEIGHT || stillFor > DOWN_STILL) lyingFor += dt;
    walker.feet.set(x, Math.max(y - 0.2, groundHeight(x, z)), z);
    if (lyingFor < LIE_LEAST || (lyingFor < LIE_MOST && body.speed > 0.5)) return;
    walker.feet.copy(physics.findPlace(body.place));
    walker.isThere = true;
    body.remove();
    body = null;
  }

  // Through the air, to where she looks
  function fly(dt) {
    const { feet } = walker;
    move.applyEuler(direction.set(pitch, yaw, 0)).normalize();
    const height = flight.mode === 'land' ? physics.heightOver(feet) : 0;
    const motion = flight.update(dt, { wish: move, isFast: isFast(), place: feet, height });
    const { moved, isOnGround } = walker.fly(motion, dt);
    eyes.y += moved.y;
    if (dt > 0) flight.touch(moved.divideScalar(dt), isOnGround);
  }

  function feelStream({ x, y, z }) {
    const water = waterAt(x, z);
    const flow = water && flowAt(x, z);
    const share = flow ? THREE.MathUtils.clamp((waterHeight(water) - y) / PUSH_DEPTH, 0, 1) : 0;
    drift.set(share && flow.x, 0, share && flow.z).clampLength(0, PUSH_MOST).multiplyScalar(share);
  }

  // How fast she wants to go on the ground, in metres per second
  function paceOnLand(dt, isMoving) {
    if (isFast()) isStrolling = false;
    runFor = isFast() && isMoving ? runFor + dt : 0;
    if (!isMoving) return 0;
    if (isStrolling) return STROLL_SPEED;
    return isFast() ? THREE.MathUtils.lerp(RUN_SPEED, RUSH_SPEED, THREE.MathUtils.smoothstep(runFor, RUSH_AFTER, RUSH_AFTER + RUSH_TIME)) : WALK_SPEED;
  }

  const isFast = () => keys.has('ShiftLeft') || keys.has('ShiftRight');

  return {
    hand,
    feet: walker.feet,
    eyes,
    velocity, // how fast the player really moves; up and down counts only in the air
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get facing() { return facing; },

    get flightMode() { return flight.mode; }, // see flight.js
    get lean() { return flight.lean; }, // to her right, on the broom
    changeFlight() { if (this.isUp) flight.next(); },
    // How far she is in the fast run, from 0 to 1
    get rush() { return flight.isFlying ? 0 : THREE.MathUtils.smoothstep(Math.hypot(velocity.x, velocity.z), RUN_SPEED + 0.5, RUSH_SPEED); },
    // Slow walk on or off. Returns whether she walks slowly now.
    changePace() { return (isStrolling = !isStrolling); },

    get isUp() { return !body && rise === 1; },
    get canFall() { return this.isUp && safeFor <= 0; },
    // How far down she is, or null while she stands
    get fall() { return this.isUp ? null : { body, rise }; },

    goLimp(limpBody) {
      body = limpBody;
      lyingFor = stillFor = 0;
      rise = 0;
      flight.stop();
      walker.isThere = false;
    },

    // Turns her to where the player looks, if she moves or mustTurn is set. Else she stays as she is.
    face(dt, mustTurn) {
      if (!mustTurn && !isSteered && Math.hypot(velocity.x, velocity.z) < MOVES_FROM) return;
      const rest = Math.atan2(Math.sin(yaw - facing), Math.cos(yaw - facing));
      facing += rest * (1 - Math.exp(-dt * TURN_PACE));
    },

    look(dx, dy) {
      yaw -= dx * LOOK_SPEED;
      pitch = THREE.MathUtils.clamp(pitch - dy * LOOK_SPEED, -1.4, 1.4);
    },

    update(dt, seenHand, time) {
      before.copy(walker.feet);
      move.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'));
      safeFor -= dt;
      if (body) lie(dt);
      else if (rise < 1) {
        rise = Math.min(1, rise + dt / RISE_TIME);
        if (rise === 1) safeFor = SAFE_TIME;
      }
      if (rise < 1) move.set(0, 0, 0);
      isSteered = move.lengthSq() > 0;
      const isInAir = rise === 1 && flight.isFlying;
      const isWalking = !isInAir && move.lengthSq() > 0;
      if (isInAir) {
        fly(dt);
        going.copy(velocity).setY(0).clampLength(0, RUN_SPEED); // she lands running
        runFor = 0;
      } else if (rise < 1) going.set(0, 0, 0);
      else {
        move.normalize().applyAxisAngle(UP, yaw).multiplyScalar(paceOnLand(dt, isWalking));
        going.lerp(move, 1 - Math.exp(-dt * PACE_CHANGE));
        if (!isWalking && going.length() < 0.1) going.set(0, 0, 0);
      }
      if (!isInAir && !body) {
        feelStream(walker.feet);
        walker.move((going.x + drift.x) * dt, (going.z + drift.z) * dt, dt);
      } else drift.set(0, 0, 0);
      const { feet } = walker;
      if (rise < 1) {
        // The view follows her softly, and does not tumble with her.
        const follow = 1 - Math.exp(-dt * (6 + Math.max(0, (body?.speed ?? 0) - 12)));
        velocity.set(0, 0, 0);
        eyes.lerp(move.copy(feet).setY(feet.y + (body ? LYING_VIEW : EYE_HEIGHT)), follow);
        hand.update(dt, seenHand, false, time);
        return;
      }
      if (dt > 0) velocity.subVectors(feet, before).divideScalar(dt);
      if (!isInAir) velocity.y = 0;
      const pushed = drift.length();
      if (pushed > 0) velocity.addScaledVector(drift, -THREE.MathUtils.clamp(velocity.dot(drift) / pushed, 0, pushed) / pushed); // her legs do not walk with it
      eyes.x = feet.x;
      eyes.z = feet.z;
      eyes.y += (feet.y + EYE_HEIGHT - eyes.y) * (1 - Math.exp(-dt * 14)); // steps feel soft
      hand.update(dt, seenHand, isWalking, time);
    },
  };
}
