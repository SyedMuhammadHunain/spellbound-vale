// Walking, flying and looking around.
import * as THREE from 'three';
import { flowAt, groundHeight, TOWERS, WALK_RADIUS, waterAt, waterHeight } from './ground.js';
import { createCloudPush } from './dark-cloud.js';
import { createFlight, HIGHEST } from './flight.js';
import { createHand } from './hand-model.js';
import { EYE_HEIGHT } from './proportions.js';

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
const LEAP = { far: 5, time: 0.35, again: 1 }; // metres, seconds, and seconds until the next one
const LEAP_EASE = 1.6; // quick at first, softer at the end

const UP = new THREE.Vector3(0, 1, 0);

export function createPlayer(camera, physics) {
  const velocity = new THREE.Vector3();
  const before = new THREE.Vector3();
  const keys = new Set();
  const hand = createHand(camera);
  const move = new THREE.Vector3();
  const flight = createFlight();
  const cloud = createCloudPush(); // the storm cloud over the black castle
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
  let dtOfLast = 1 / 60;
  const going = new THREE.Vector3(); // over the ground, in metres per second
  const drift = new THREE.Vector3(); // how the stream pushes her
  const leapWay = new THREE.Vector3();
  let leapAge = Infinity; // seconds since the last leap began
  let isHeldDown = false; // she has swooned, and lies until standAt()
  let pulledTo = null; // while the world is upside down, see realm.js
  let noFly = false; // inside a building
  let isBanned = false; // by the fight, see bind in combat.js
  let isSteady = false; // in a fight in the sky: nothing knocks her off
  let slow = 1; // share of her pace, while something holds her
  let rider = null; // carries her on a moving body, see createRider() in stone-giant-walk.js

  addEventListener('keydown', (event) => keys.add(event.code));
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  function lie(dt) {
    const { x, y, z } = body.place;
    // Up in the air nobody gets up.
    stillFor = body.speed < DOWN_SPEED ? stillFor + dt : 0;
    if (lyingFor > 0 || y - groundHeight(x, z) < DOWN_HEIGHT || stillFor > DOWN_STILL) lyingFor += dt;
    walker.feet.set(x, Math.max(y - 0.2, groundHeight(x, z)), z);
    if (isHeldDown || lyingFor < LIE_LEAST || (lyingFor < LIE_MOST && body.speed > 0.5)) return;
    walker.feet.copy(physics.findPlace(body.place));
    walker.isThere = true;
    body.remove();
    body = null;
  }

  // Where the keys want her to go
  function readKeys() {
    move.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'));
  }

  // The next step of a leap. Walls stop her, as they do when she runs or flies.
  function leapOn(dt) {
    const { feet } = walker;
    const share = (age) => 1 - (1 - Math.min(1, age / LEAP.time)) ** LEAP_EASE;
    const far = LEAP.far * (share(leapAge + dt) - share(leapAge));
    move.copy(leapWay).multiplyScalar(far);
    if (!flight.isFlying) {
      walker.move(move.x, move.z, dt);
      return;
    }
    const isOutside = Math.hypot(feet.x + move.x, feet.z + move.z) > WALK_RADIUS - 1;
    if (isOutside) move.x = move.z = 0;
    move.y = Math.min(move.y, Math.max(0, flight.top - feet.y));
    if (dt > 0) eyes.y += walker.fly(move.divideScalar(dt), dt).moved.y;
  }

  // Carried by what she stands on. Returns false when nothing is under her.
  function stayOn(dx, dz, dt) {
    const step = dt > 0 && rider?.carry(walker.feet, dx, dz, dt);
    if (!step) return false;
    eyes.y += step.y;
    walker.fly(step.divideScalar(dt), dt);
    return true;
  }
  // Coming down on it: she is set on top.
  function landOnIt(before, dt) {
    const lift = rider?.land(walker.feet, before) ?? null;
    if (lift === null) return false;
    if (dt > 0) walker.fly(move.set(0, lift / dt, 0), dt);
    return true;
  }

  // Through the air, to where she looks
  function fly(dt) {
    const { feet } = walker;
    move.applyEuler(direction.set(pitch, yaw, 0)).normalize();
    const own = move.lengthSq() === 0 && api.autoFly?.(feet); // in a sky fight the broom goes by itself, see sky-fight.js
    if (own) move.copy(own);
    const height = flight.mode === 'land' ? physics.heightOver(feet) : 0;
    const motion = flight.update(dt, { wish: move.multiplyScalar(slow), isFast: isFast(), place: feet, height, pulledTo });
    const high = feet.y;
    const { moved, isOnGround } = walker.fly(motion, dt);
    eyes.y += moved.y;
    const isOnIt = moved.y <= 0 && landOnIt(high, dt);
    if (dt > 0) flight.touch(moved.divideScalar(dt), isOnGround || isOnIt);
    if (flight.isFlying) rider?.drop();
  }

  // The storm cloud moves her, through everything, until she stands before the gate.
  function ride(dt, { velocity: way, isDown }) {
    walker.feet.addScaledVector(way, dt);
    eyes.y += way.y * dt;
    if (!isDown) return;
    walker.feet.copy(physics.findPlace(cloud.spot));
    walker.isThere = true;
    flight.stop();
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

  const api = {
    autoFly: null, // (feet) => where to go while no key is pressed, or null
    hand,
    feet: walker.feet,
    eyes,
    velocity, // how fast the player really moves; up and down counts only in the air
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get facing() { return facing; },

    get flightMode() { return flight.mode; }, // see flight.js
    get lean() { return flight.lean; }, // to her right, on the broom
    changeFlight() { if (this.isUp && !cloud.isOn && pulledTo === null && !((noFly || isBanned) && !flight.isFlying)) flight.next(); },
    // Into the air, as after a fall in a fight in the sky
    takeOff() { if (!noFly && !isBanned && !flight.isFlying) flight.next(); },
    get flightBanned() { return isBanned; },
    set flightBanned(is) {
      isBanned = is;
      if (is) flight.stop();
    },
    get noFly() { return noFly; },
    // Sets her down, and keeps her down
    set noFly(is) {
      noFly = is;
      if (is) flight.stop();
    },
    get ceiling() { return flight.ceiling === HIGHEST ? undefined : flight.ceiling; },
    set ceiling(y) { flight.ceiling = y; },
    get isSteady() { return isSteady; },
    set isSteady(is) { isSteady = is; },
    get slow() { return slow; },
    set slow(share) { slow = share; },
    // Something that she stands on takes her along, such as the back of the stone giant. way: metres
    carry(way) { if (this.isUp && dtOfLast > 0) eyes.y += walker.fly(move.copy(way).divideScalar(dtOfLast), dtOfLast).moved.y; },
    stopFlight() {
      flight.stop();
      velocity.set(0, 0, 0);
    },
    // The world upside down draws her up to this height; null: it is over, and she comes down softly.
    setPull(height) {
      if (height !== null && this.isUp) {
        if (flight.mode === 'walk' || flight.mode === 'land') flight.next();
      } else if (height === null && pulledTo !== null) flight.comeDown();
      pulledTo = height;
    },
    get isPushed() { return cloud.isOn; }, // by the storm cloud, see dark-cloud.js
    set rider(value) { rider = value; },
    get rider() { return rider; },
    // How far she is in the fast run, from 0 to 1
    get rush() { return flight.isFlying ? 0 : THREE.MathUtils.smoothstep(Math.hypot(velocity.x, velocity.z), RUN_SPEED + 0.5, RUSH_SPEED); },
    // Slow walk on or off. Returns whether she walks slowly now.
    changePace() { return (isStrolling = !isStrolling); },

    get isUp() { return !body && rise === 1; },
    get canFall() { return this.isUp && safeFor <= 0 && pulledTo === null && !(isSteady && flight.isFlying); },
    // How far down she is, or null while she stands
    get fall() { return this.isUp ? null : { body, rise }; },

    // Something draws her: so many metres further, whatever her keys say.
    drift(dx, dz, dt) {
      if (!this.isUp) return;
      if (flight.isFlying) eyes.y += walker.fly(move.set(dx, 0, dz).divideScalar(dt), dt).moved.y;
      else walker.move(dx, dz, dt);
    },
    // A quick leap to where she runs or flies, else backwards. Returns whether she could.
    leap(isAgain = false) {
      if (!this.isUp || (!isAgain && leapAge < LEAP.again)) return false;
      readKeys();
      if (move.lengthSq() === 0) leapWay.set(Math.sin(facing), 0, Math.cos(facing));
      else if (flight.isFlying) leapWay.copy(move).applyEuler(direction.set(pitch, yaw, 0)).normalize();
      else leapWay.copy(move).normalize().applyAxisAngle(UP, yaw);
      leapAge = 0;
      return true;
    },
    // From 0 to 1 while she leaps, else null; and which way
    get leapShare() { return leapAge < LEAP.time ? leapAge / LEAP.time : null; },
    leapWay,

    // Her strength is gone. limpBody: see goLimp; null: she only sinks down, because the view through her eyes must not tumble.
    swoon(limpBody) {
      if (limpBody) this.goLimp(limpBody);
      else {
        rise = 0;
        flight.stop();
      }
      isHeldDown = true;
      leapAge = Infinity;
    },
    // She gets up again at this place.
    standAt(place) {
      body?.remove();
      body = null;
      isHeldDown = false;
      rider?.drop(); // put somewhere else, nothing carries her any more
      walker.feet.copy(place.flying ? place : physics.findPlace(place)); // in the air there is no ground to look for
      walker.isThere = true;
      eyes.copy(walker.feet).setY(walker.feet.y + LYING_VIEW);
    },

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

    // Somebody has brought her to a new place: she looks straight ahead that way.
    lookTo(newYaw) {
      yaw = facing = newYaw;
      pitch = 0;
    },
    look(dx, dy) {
      yaw -= dx * LOOK_SPEED;
      pitch = THREE.MathUtils.clamp(pitch - dy * LOOK_SPEED, -1.4, 1.4);
    },

    update(dt, seenHand, time) {
      if (dt > 0) dtOfLast = dt;
      before.copy(walker.feet);
      readKeys();
      safeFor -= dt;
      if (body) lie(dt);
      else if (rise < 1 && !isHeldDown) {
        rise = Math.min(1, rise + dt / RISE_TIME);
        if (rise === 1) safeFor = SAFE_TIME;
      }
      if (rise < 1) move.set(0, 0, 0);
      isSteered = move.lengthSq() > 0;
      const isInAir = rise === 1 && flight.isFlying;
      const isWalking = !isInAir && move.lengthSq() > 0;
      const isLeaping = leapAge < LEAP.time && rise === 1;
      const carried = cloud.update(dt, walker.feet, flight.isFlying && rise === 1, velocity);
      if (carried) {
        ride(dt, carried);
        going.set(0, 0, 0);
        runFor = 0;
      } else if (isLeaping) {
        leapOn(dt);
        going.copy(leapWay).setY(0).multiplyScalar(isWalking ? WALK_SPEED : 0); // she runs on, or stands
        runFor = 0;
      } else if (isInAir) {
        fly(dt);
        going.copy(velocity).setY(0).clampLength(0, RUN_SPEED); // she lands running
        runFor = 0;
      } else if (rise < 1) going.set(0, 0, 0);
      else {
        move.normalize().applyAxisAngle(UP, yaw).multiplyScalar(paceOnLand(dt, isWalking) * slow);
        going.lerp(move, 1 - Math.exp(-dt * PACE_CHANGE));
        if (!isWalking && going.length() < 0.1) going.set(0, 0, 0);
      }
      leapAge += dt;
      if (!isInAir && !body && !isLeaping && !carried) {
        feelStream(walker.feet);
        const [dx, dz] = [(going.x + drift.x) * dt, (going.z + drift.z) * dt];
        if (!stayOn(dx, dz, dt)) {
          const high = walker.feet.y;
          walker.move(dx, dz, dt);
          landOnIt(high, dt);
        }
      } else drift.set(0, 0, 0);
      if (body || carried) rider?.drop();
      const { feet } = walker;
      if (rise < 1) {
        // The view follows her softly, and does not tumble with her.
        const follow = 1 - Math.exp(-dt * (6 + Math.max(0, (body?.speed ?? 0) - 12)));
        velocity.set(0, 0, 0);
        eyes.lerp(move.copy(feet).setY(feet.y + (body || isHeldDown ? LYING_VIEW : EYE_HEIGHT)), follow);
        hand.update(dt, seenHand, false, time);
        return;
      }
      if (dt > 0) velocity.subVectors(feet, before).divideScalar(dt);
      if (!isInAir && !carried) velocity.y = 0;
      const pushed = drift.length();
      if (pushed > 0) velocity.addScaledVector(drift, -THREE.MathUtils.clamp(velocity.dot(drift) / pushed, 0, pushed) / pushed); // her legs do not walk with it
      eyes.x = feet.x;
      eyes.z = feet.z;
      eyes.y += (feet.y + EYE_HEIGHT - eyes.y) * (1 - Math.exp(-dt * 14)); // steps feel soft
      hand.update(dt, seenHand, isWalking, time);
    },
  };
  return api;
}
