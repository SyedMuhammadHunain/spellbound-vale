// Moves everything that is broken. The only file that talks to Rapier, the physics engine.
//
// Each piece says what it wants through its state, velocity and spin.
// This file gives it a matching body, and writes back where the body went.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { explode, loosen } from './debris.js';
import { groundHeight, HOUSES, pondAt, TOWERS, WALK_RADIUS, waveHeight } from './ground.js';

const GRAVITY = -9.81;
const STEP = 1 / 60;
const MOST_STEPS = 2; // per picture; below 30 pictures a second it is slow motion, not a jam
const DENSITY = { stone: 2.4, wood: 0.6, leaf: 0.15 }; // water is 1
const FRICTION = 0.7;
const BOUNCE = 0.12;
const SHRINK = 0.94; // a little smaller than drawn, so neighbours do not push each other away
const FAST = 20; // from here on, extra care that nothing jumps through a wall
const STILL = 0.05; // when everything is slower than this for a second, it may sleep
const TIP_SPEED = 0.3; // radians per second; no push once it turns faster than this
const TIP_GROWTH = 1.5; // the push grows this fast, per second
const TIP_MOST = 2.5; // times its weight; then the stones it is caught on give way
const TIP_UNTIL = Math.cos(Math.PI / 3); // it leans 60 degrees
const BREAK_FROM = Math.cos(Math.PI / 6); // upright, its stones would stay piled up; so it leans 30 degrees first
const BREAK_JOLT = 3; // a sudden change of speed that breaks a falling part
const BREAK_JOLT_TREE = 11; // a felled tree stays in one piece
// A hit is as hard as the hitter is heavy and quickly stopped.
const HARD_JOLT = 3.5; // slower than this is never a hit
const HEAVY = 15; // this much weight also crushes what it only leans on
const CRUSH_JOLT = 0.4;
const SMASH_SPEED = 3; // what is hit breaks loose and falls; it does not fly
const STRENGTH = { stone: 9, wood: 5, leaf: 2 }; // the hit that a standing piece can take
const WATER_DRAG = 2.5;
const SPLASH_SPEED = 2;
const PLAYER_HEIGHT = 1.8;
const PLAYER_WIDTH = 0.9;
const PLAYER_MASS = 1; // stone blocks weigh 1 to 2, wooden ones much less
const STEP_UP = 0.65; // one block of a tower can simply be walked onto
const LAND_CELL = 2.2;
const LAND_DEPTH = 2;
const PILE_REACH = 14; // rubble of a tower or house lies within this distance
const EDGE = WALK_RADIUS + 30; // nothing flies further out than this

// Which things can touch each other
const GROUND = 1;
const WALL = 2; // standing pieces
const CROWN = 4; // leaves on a standing tree
const CHUNK = 8; // broken pieces
const LEAF = 16; // fallen leaves
const PLAYER = 32;
const EVERYTHING = 0xffff;
const groups = (is, touches) => (is << 16) | touches;

const UP = new THREE.Vector3(0, 1, 0);
const NO_TURN = { x: 0, y: 0, z: 0, w: 1 };
const place = new THREE.Vector3();
const turned = new THREE.Quaternion();

await RAPIER.init();

export const materialOf = (piece) => (piece.leaf ? 'leaf' : piece.burns ? 'wood' : 'stone');

function createShape({ shape, scale, leaf }, shrink) {
  if (shape === 'ball') return RAPIER.ColliderDesc.ball((leaf ? 0.25 : 0.5) * scale.y);
  if (shape === 'log') return RAPIER.ColliderDesc.cylinder((scale.y / 2) * shrink, scale.x * 0.46 * shrink);
  return RAPIER.ColliderDesc.cuboid((scale.x / 2) * shrink, (scale.y / 2) * shrink, (scale.z / 2) * shrink);
}

function createCollider(piece, shrink) {
  // Leaves only touch what stands still, because a crown is full of leaves inside each other.
  const touches = piece.leaf ? groups(LEAF, GROUND | WALL) : groups(CHUNK, EVERYTHING & ~LEAF);
  return createShape(piece, shrink).setCollisionGroups(touches)
    .setDensity(DENSITY[materialOf(piece)]).setFriction(FRICTION).setRestitution(BOUNCE);
}

// The land is made of thick three-sided blocks, because on a thin sheet big piles
// never stop trembling. Around buildings each block stands alone, which is calmest.
// The rest is joined into one shape, which is fastest.
function addLand(world) {
  const blocks = [];
  const add = (shape) => world.createCollider(shape.setFriction(FRICTION).setCollisionGroups(groups(GROUND, EVERYTHING)));
  function addBlock(corners) {
    const points = corners.flatMap(([x, z]) => {
      const y = groundHeight(x, z);
      return [x, y, z, x, y - LAND_DEPTH, z];
    });
    const [x, z] = corners[0];
    const isNearBuilding = [...TOWERS, ...HOUSES].some((s) => Math.hypot(s.x - x, s.z - z) < PILE_REACH);
    if (isNearBuilding) add(RAPIER.ColliderDesc.convexHull(new Float32Array(points)));
    else blocks.push(new RAPIER.ConvexPolyhedron(new Float32Array(points), null));
  }
  const last = Math.ceil(EDGE / LAND_CELL);
  for (let i = -last; i < last; i++) {
    for (let j = -last; j < last; j++) {
      const [x, z, right, back] = [i, j, i + 1, j + 1].map((n) => n * LAND_CELL);
      if (Math.hypot(x, z) > EDGE + LAND_CELL * 2) continue;
      addBlock([[x, z], [right, z], [x, back]]);
      addBlock([[right, z], [right, back], [x, back]]);
    }
  }
  const places = blocks.map(() => ({ x: 0, y: 0, z: 0 }));
  const turns = blocks.map(() => ({ x: 0, y: 0, z: 0, w: 1 }));
  add(RAPIER.ColliderDesc.compound(blocks, places, turns));
}

// fixed: stands still. moving: falls and rolls. carried: goes where the game puts it.
function wantedBody(piece) {
  if (piece.state === 'returning' || piece.scale.x < 0.01) return 'none';
  if (piece.state === 'solid' || piece.delay > 0) return 'fixed';
  if (piece.state === 'held') return 'carried';
  if (piece.state === 'joined') return 'joined';
  return 'moving';
}

const jolt = new THREE.Vector3();

// onHit(point, strength) is called when something heavy lands,
// onSplash(point, speed) when something falls into a pond.
export function createPhysics(structures, { onHit = () => {}, onSplash = () => {} } = {}) {
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = STEP;
  addLand(world);
  const moving = new Set(); // pieces
  const owners = new Map(); // which standing piece a collider belongs to
  let hits = [];
  const parts = new Set(); // made by join() in debris.js
  let unspent = 0;
  let stillTime = 0;
  let time = 0;

  function removeBody(piece) {
    const { body } = piece;
    if (!body) return;
    if (body.rigid) world.removeRigidBody(body.rigid);
    if (body.collider) owners.delete(body.collider.handle);
    if (body.collider) world.removeCollider(body.collider, true);
    moving.delete(piece);
    piece.body = null;
  }

  function addBody(piece, kind, structure) {
    const { position, rotation, velocity, spin, leaf } = piece;
    const body = { kind, damping: leaf ? 1.2 : 0.1 };
    piece.body = body;
    if (kind === 'none' || kind === 'joined') return;
    const shape = createCollider(piece, kind === 'fixed' ? 1 : SHRINK);
    if (kind === 'fixed') {
      shape.setTranslation(position.x, position.y, position.z).setRotation(rotation);
      shape.setCollisionGroups(groups(leaf ? CROWN : WALL, EVERYTHING));
      body.collider = world.createCollider(shape);
      owners.set(body.collider.handle, { piece, structure });
      return;
    }
    const description = kind === 'moving'
      ? RAPIER.RigidBodyDesc.dynamic().setLinearDamping(body.damping).setAngularDamping(body.damping * 3)
      : RAPIER.RigidBodyDesc.kinematicPositionBased();
    description.setTranslation(position.x, position.y, position.z).setRotation(rotation);
    body.rigid = world.createRigidBody(description);
    world.createCollider(shape, body.rigid);
    if (kind === 'carried') return;
    body.before = velocity.clone(); // one step ago
    body.velocity = new THREE.Vector3(); // what the engine last said
    body.spin = new THREE.Vector3();
    body.from = { position: position.clone(), rotation: rotation.clone() }; // one step ago
    body.to = { position: position.clone(), rotation: rotation.clone() };
    moving.add(piece);
    tell(piece);
  }

  // The game changed the speed of a piece: pass it on.
  function tell(piece) {
    const { body, velocity, spin } = piece;
    if (!velocity.equals(body.velocity)) {
      body.rigid.setLinvel(velocity, true);
      body.rigid.enableCcd(velocity.length() > FAST);
      body.velocity.copy(velocity);
      body.before.copy(velocity);
    }
    if (!spin.equals(body.spin)) {
      body.rigid.setAngvel(spin, true);
      body.spin.copy(spin);
    }
  }

  function addPart(part) {
    const { pieces, direction } = part;
    pieces.forEach(removeBody);
    const center = pieces.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(pieces.length);
    const rigid = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(center.x, center.y, center.z));
    for (const piece of pieces) {
      const offset = piece.position.clone().sub(center);
      piece.body = { kind: 'joined', offset, turn: piece.rotation.clone() };
      world.createCollider(createCollider(piece, SHRINK)
        .setTranslation(offset.x, offset.y, offset.z).setRotation(piece.rotation), rigid);
    }
    part.rigid = rigid;
    part.home = structures.filter((s) => pieces.some((p) => s.pieces.includes(p)));
    part.breakJolt = pieces.some((p) => p.leaf) ? BREAK_JOLT_TREE : BREAK_JOLT;
    part.from = { position: center.clone(), rotation: new THREE.Quaternion() };
    part.to = { position: center.clone(), rotation: new THREE.Quaternion() };
    part.spin = new THREE.Vector3();
    parts.add(part);
    part.stillTime = 0;
    if (direction) tipOver(part);
    rigid.setLinvel(part.velocity, true);
    rigid.setAngvel(part.spin, true);
    rigid.enableCcd(true);
  }

  // It stands on its edge, so its weight holds it back until it leans far enough.
  // A slow push gets it there; from then on only gravity pulls it down.
  function tipOver(part) {
    const { pieces, direction, rigid } = part;
    const edge = Math.max(...pieces.map((p) => p.body.offset.dot(direction)));
    const axis = new THREE.Vector3().crossVectors(UP, direction);
    const force = rigid.mass() * -GRAVITY * edge;
    part.tip = { axis, force, most: force * TIP_MOST };
  }

  const leans = ({ tip, to }) => !tip || place.copy(UP).applyQuaternion(to.rotation).y < BREAK_FROM;

  // Loosens the standing stones that hold a part from the side.
  function crumbleTeeth({ rigid }) {
    for (let i = 0; i < rigid.numColliders(); i++) {
      const collider = rigid.collider(i);
      world.contactPairsWith(collider, (other) => {
        const piece = owners.get(other.handle)?.piece;
        if (piece?.state !== 'solid' || Math.abs(piece.position.y - collider.translation().y) > piece.scale.y * 0.6) return;
        loosen(piece, new THREE.Vector3());
        piece.spin.set(0, 0, 0);
      });
    }
  }

  // A cut is rough and can stop the part, so push on until it really falls.
  // If it comes to rest leaning on something, it falls to pieces there.
  function keepTipping(part) {
    const { rigid, tip, velocity, spin } = part;
    const isUpright = place.copy(UP).applyQuaternion(part.to.rotation).y > TIP_UNTIL;
    if (isUpright && spin.dot(tip.axis) < TIP_SPEED) {
      if (tip.force < tip.most) tip.force *= 1 + STEP * TIP_GROWTH;
      else crumbleTeeth(part);
      rigid.applyTorqueImpulse(jolt.copy(tip.axis).multiplyScalar(tip.force * STEP), true);
    }
    const isStill = leans(part) && velocity.length() + spin.length() < 0.2;
    part.stillTime = isStill ? part.stillTime + STEP : 0;
    if (part.stillTime > 1 && part.breakJolt === BREAK_JOLT) breakPart(part);
  }

  // Ends a part. What is still joined goes on by itself, as fast as it was going.
  function breakPart(part) {
    const { position, rotation } = part.to;
    for (const piece of part.pieces) {
      if (piece.state !== 'joined' || piece.part !== part) continue;
      const { offset, turn } = piece.body;
      const arm = offset.clone().applyQuaternion(rotation);
      piece.position.copy(position).add(arm);
      piece.rotation.multiplyQuaternions(rotation, turn);
      loosen(piece, part.spin.clone().cross(arm).add(part.velocity).multiplyScalar(0.7));
      piece.spin.multiplyScalar(0.4).add(part.spin);
    }
    world.removeRigidBody(part.rigid);
    parts.delete(part);
  }

  function prepare(dt) {
    for (const part of parts) {
      if (part.pieces.some((p) => p.state !== 'joined' || p.part !== part)) breakPart(part);
    }
    for (const structure of structures) {
      for (const piece of structure.pieces) {
        if (piece.delay > 0) piece.delay -= dt;
        if (piece.state === 'joined' && !piece.part.rigid) addPart(piece.part);
        const kind = wantedBody(piece);
        if (piece.body?.kind !== kind) {
          removeBody(piece);
          addBody(piece, kind, structure);
        } else if (kind === 'moving') tell(piece);
        else if (kind === 'carried') {
          piece.body.rigid.setNextKinematicTranslation(piece.position);
          piece.body.rigid.setNextKinematicRotation(piece.rotation);
        }
      }
    }
  }

  // Nothing leaves the garden or sinks through the land.
  function keepInside(rigid, { x, y, z }) {
    const floor = groundHeight(x, z);
    if (y < floor - 1) rigid.setTranslation({ x, y: floor + 0.5, z }, true);
    if (Math.hypot(x, z) > EDGE) rigid.setLinvel({ x: 0, y: rigid.linvel().y, z: 0 }, true);
  }

  // Water carries a piece by the share of it that is under the surface.
  // Returns that share.
  function float(rigid, piece, position) {
    const pond = pondAt(position.x, position.z);
    if (!pond) return 0;
    const surface = waveHeight(pond, time);
    const size = piece.leaf ? piece.scale.y / 2 : Math.min(piece.scale.x, piece.scale.y, piece.scale.z);
    const share = THREE.MathUtils.clamp((surface - position.y) / size + 0.5, 0, 1);
    if (share > 0) {
      const volume = piece.leaf ? size ** 3 / 2 : piece.scale.x * piece.scale.y * piece.scale.z * SHRINK ** 3;
      rigid.applyImpulseAtPoint({ x: 0, y: -GRAVITY * volume * share * STEP, z: 0 }, position, materialOf(piece) !== 'stone');
    }
    return share;
  }

  function slowInWater(thing, position, share) {
    const { rigid } = thing;
    if (share > 0) {
      const slow = Math.exp(-WATER_DRAG * share * STEP);
      const speed = jolt.copy(rigid.linvel());
      if (!thing.isWet && -speed.y > SPLASH_SPEED) {
        onSplash(place.copy(position).setY(waveHeight(pondAt(position.x, position.z), time)).clone(), -speed.y);
      }
      rigid.setLinvel(speed.multiplyScalar(slow), false);
      rigid.setAngvel(jolt.copy(rigid.angvel()).multiplyScalar(slow), false);
    }
    thing.isWet = share > 0;
  }

  // Was this body stopped suddenly? Then remember what it ran into.
  // home is the building it comes from. Only a hard hit breaks that, and not before it leans.
  function noticeHit(rigid, before, home, canBreakHome = true) {
    const change = jolt.copy(before).sub(rigid.linvel()).length();
    const strength = change * rigid.mass();
    const isHard = change > HARD_JOLT;
    if (strength < STRENGTH.leaf || !(isHard || (rigid.mass() > HEAVY && change > CRUSH_JOLT))) return change;
    let struck = null;
    for (let i = 0; i < rigid.numColliders(); i++) {
      const collider = rigid.collider(i);
      world.contactPairsWith(collider, (other) => {
        const owner = owners.get(other.handle);
        if (!owner || struck || (!(isHard && canBreakHome) && home.includes(owner.structure)) || strength < STRENGTH[materialOf(owner.piece)]) return;
        world.contactPair(collider, other, (contact) => { if (contact.numContacts() > 0) struck = owner; });
      });
    }
    if (struck || isHard) hits.push({ struck, strength, speed: change, point: (struck?.piece.position ?? place.copy(rigid.translation())).clone() });
    return change;
  }

  // Breaks what was hit. The harder the hit, the bigger the hole.
  function smash() {
    const now = hits;
    hits = [];
    for (const { struck, strength, speed, point } of now) {
      if (struck?.piece.state === 'solid') {
        const radius = Math.min(4, 0.55 * Math.cbrt(strength));
        explode([struck.structure], point, radius, Math.min(SMASH_SPEED, speed * 0.3), false);
      }
      onHit(point, strength);
    }
  }

  function movePart(part) {
    const { rigid, from, to, velocity, spin } = part;
    from.position.copy(to.position);
    from.rotation.copy(to.rotation);
    to.position.copy(rigid.translation());
    to.rotation.copy(rigid.rotation());
    const change = noticeHit(rigid, velocity, part.home, leans(part));
    if (change > part.breakJolt && leans(part)) {
      breakPart(part);
      return;
    }
    let wet = 0;
    for (const piece of part.pieces) {
      place.copy(piece.body.offset).applyQuaternion(to.rotation).add(to.position);
      wet += float(rigid, piece, place) / part.pieces.length;
    }
    if (pondAt(to.position.x, to.position.z)) slowInWater(part, to.position, wet);
    velocity.copy(rigid.linvel());
    spin.copy(rigid.angvel());
    if (part.tip) keepTipping(part);
  }

  function step() {
    time += STEP;
    world.step();
    parts.forEach(movePart);
    let fastest = 0;
    for (const piece of moving) {
      const { body } = piece;
      const { rigid, from, to } = body;
      from.position.copy(to.position);
      from.rotation.copy(to.rotation);
      if (rigid.isSleeping()) continue;
      keepInside(rigid, to.position);
      noticeHit(rigid, body.before, []);
      slowInWater(body, to.position, float(rigid, piece, to.position));
      body.before.copy(rigid.linvel());
      to.position.copy(rigid.translation());
      to.rotation.copy(rigid.rotation());
      const { x, y, z } = rigid.linvel();
      fastest = Math.max(fastest, Math.hypot(x, y, z));
    }
    stillTime = fastest < STILL ? stillTime + STEP : 0;
    if (stillTime > 1) for (const { body } of moving) body.rigid.sleep();
  }

  // Pictures come between two steps, so draw the pieces between two places.
  function writeBack(share) {
    for (const part of parts) {
      if (part.rigid.isSleeping()) continue;
      place.lerpVectors(part.from.position, part.to.position, share);
      turned.slerpQuaternions(part.from.rotation, part.to.rotation, share);
      for (const piece of part.pieces) {
        piece.position.copy(piece.body.offset).applyQuaternion(turned).add(place);
        piece.rotation.multiplyQuaternions(turned, piece.body.turn);
        piece.changed = true;
      }
    }
    for (const piece of moving) {
      const { rigid, from, to, velocity, spin } = piece.body;
      const isAsleep = rigid.isSleeping();
      if (isAsleep && piece.state === 'resting') continue;
      piece.state = isAsleep ? 'resting' : 'loose';
      piece.position.lerpVectors(from.position, to.position, isAsleep ? 1 : share);
      piece.rotation.slerpQuaternions(from.rotation, to.rotation, isAsleep ? 1 : share);
      piece.velocity.copy(velocity.copy(rigid.linvel()));
      piece.spin.copy(spin.copy(rigid.angvel()));
      piece.changed = true;
    }
  }

  // Somebody who walks: stopped by walls, up over low things, and pushing light ones.
  function addWalker(start) {
    const radius = PLAYER_WIDTH / 2;
    const middle = PLAYER_HEIGHT / 2 + 0.02;
    const feet = start.clone();
    const shape = RAPIER.ColliderDesc.capsule(PLAYER_HEIGHT / 2 - radius, radius)
      .setTranslation(feet.x, feet.y + middle, feet.z).setCollisionGroups(groups(PLAYER, CHUNK));
    const collider = world.createCollider(shape);
    const inner = new RAPIER.Capsule(PLAYER_HEIGHT / 2 - radius, radius * 0.6); // is something inside the player?
    const control = world.createCharacterController(0.02);
    control.enableAutostep(STEP_UP, 0.2, true);
    control.enableSnapToGround(0.4);
    control.setMaxSlopeClimbAngle(Math.PI * 0.3);
    control.setMinSlopeSlideAngle(Math.PI * 0.35);
    control.setApplyImpulsesToDynamicBodies(true);
    control.setCharacterMass(PLAYER_MASS);
    let falling = 0;

    return {
      feet,
      move(dx, dz, dt) {
        const at = { x: feet.x, y: feet.y + middle, z: feet.z };
        // A wall can close around the player. Then only the ground counts, so they can walk out.
        const isCaught = world.intersectionWithShape(at, NO_TURN, inner, undefined, groups(PLAYER, WALL | CHUNK));
        const obstacles = isCaught ? GROUND : GROUND | WALL | CHUNK;
        falling = Math.max(falling + GRAVITY * dt, -30);
        const wish = { x: dx, y: falling * dt, z: dz };
        control.computeColliderMovement(collider, wish, undefined, groups(PLAYER, obstacles));
        const step = control.computedMovement();
        if (control.computedGrounded()) falling = 0;
        if (Math.hypot(feet.x + step.x, feet.z + step.z) < WALK_RADIUS) {
          feet.x += step.x;
          feet.z += step.z;
        }
        feet.y = Math.max(feet.y + step.y, groundHeight(feet.x, feet.z) - 0.2);
        collider.setTranslation({ x: feet.x, y: feet.y + middle, z: feet.z });
      },
    };
  }

  // How far a ball can go before it touches the ground, a building or rubble that lies still.
  function freeWay(from, direction, distance, radius) {
    const isStill = (collider) => {
      const rigid = collider.parent();
      if (!rigid) return true;
      const { x, y, z } = rigid.linvel();
      return Math.hypot(x, y, z) < 1;
    };
    const hit = world.castShape(from, NO_TURN, direction, new RAPIER.Ball(radius), 0, distance, true,
      undefined, groups(PLAYER, GROUND | WALL | CROWN | CHUNK), undefined, undefined, isStill);
    return hit ? hit.time_of_impact : distance;
  }

  prepare(0);
  world.step(); // the first step is slow, so take it before the game begins

  return {
    addWalker,
    freeWay,

    update(dt) {
      prepare(dt);
      unspent = Math.min(unspent + dt, STEP * MOST_STEPS);
      while (unspent >= STEP) {
        step();
        smash();
        prepare(0);
        unspent -= STEP;
      }
      writeBack(unspent / STEP);
    },
  };
}
