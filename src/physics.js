// Moves everything that is broken. The only file that talks to Rapier, the physics engine.
//
// Each piece says what it wants through its state, velocity and spin.
// This file gives it a matching body, and writes back where the body went.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { explode, isGone, loosen } from './debris.js';
import { fallingWaterAt } from './falling-water.js';
import { feltHeight, floorAt, groundHeight, flowAt, waterAt, WALK_RADIUS } from './ground.js';
import { MATTERS } from './surface.js';
import { isSoft } from './house-life.js';
import { waveHeight } from './waves.js';
import { createLandBlocks } from './land-blocks.js';
import { cornersOf } from './shapes.js';

const GRAVITY = -9.81;
const UP_GRAVITY = 2; // while the world is upside down, see setPull
const HOVER = 3; // metres under the highest place where rising things slow down
const STEP = 1 / 60;
const MOST_STEPS = 2; // per picture; below 30 pictures a second it is slow motion, not a jam
const DENSITY = { stone: 2.4, wood: 0.6, leaf: 0.15 }; // water is 1
const FRICTION = 0.7;
const BOUNCE = 0.12;
const FRUIT_BOUNCE = 0.5;
const SMALL = 0.07; // cubic metres; window frames and thin beams fall through other rubble, which is much faster
const SHRINK = 0.94; // a little smaller than drawn, so neighbours do not push each other away
const FAST = 20; // from here on, extra care that nothing jumps through a wall
const STILL = 0.05; // when everything is slower than this for a second, it may sleep
const SUNK = 0.2; // metres its middle may be in the land
const TREMBLE = 0.03; // metres; what stays within this for two seconds only trembles, and may sleep
const TREMBLE_TIME = 2;
const CREEP = 0.15; // metres per second; what is slower than this
const CREEP_TIME = 5; // for so many seconds only creeps, and keeps nobody awake: one that begins to tip over is faster by then
const TIP_SPEED = 0.3; // radians per second; no push once it turns faster than this
const TIP_GROWTH = 1.5; // the push grows this fast, per second
const TIP_MOST = 2.5; // times its weight; then the stones it is caught on give way
const TIP_UNTIL = Math.cos(Math.PI / 3); // it leans 60 degrees
const BREAK_FROM = Math.cos(Math.PI / 6); // upright, its stones would stay piled up; so it leans 30 degrees first
const UPRIGHT_SPIN = 1.5; // radians and
const UPRIGHT_SPEED = 4; // metres per second: more cannot come from its own weight before it leans so far
const BREAK_JOLT = 3; // a sudden change of speed that breaks a falling part
const BREAK_JOLT_ICE = 2;
const BREAK_JOLT_TREE = 11; // a felled tree stays in one piece
// A hit is as hard as the hitter is heavy and quickly stopped.
const HARD_JOLT = 3.5; // slower than this is never a hit
const HEAVY = 15; // this much weight also crushes what it only leans on
const CRUSH_JOLT = 0.4;
const SMASH_SPEED = 3; // what is hit breaks loose and falls; it does not fly
const BUSY = 100; // moving pieces; with more of them and slow pictures, longer steps (1/30 would keep rubble trembling)
const SLOW = 1 / 45; // seconds; a picture that takes longer is slow
const CROWD = 300; // from so many pieces in motion on, steps are longer and what is calm sleeps at once, or the picture stutters
export const stepFor = (awake, dt) => (awake > CROWD + 100 ? 1 / 30 : awake > CROWD || (awake > BUSY && dt > SLOW) ? 1 / 40 : STEP);
const MANY = 300; // pieces moving at once; then the engine works a little less exactly
const STRENGTH = { stone: 9, wood: 5, leaf: 2 }; // the hit that a standing piece can take
const WATER_DRAG = 2.5;
const FALL_DRAG = 3; // how fast falling water takes a thing along
const SPLASH_SPEED = 2;
const KNOCK = 0.7; // metres a second lost in one step, more than gravity takes: it has struck or scraped
const PLAYER_HEIGHT = 1.8;
const PLAYER_WIDTH = 0.9;
const PLAYER_MASS = 1; // stone blocks weigh 1 to 2, wooden ones much less
const STEP_UP = 0.65; // one block of a tower can simply be walked onto
const LIMP_SPRING = 25; // how much her joints pull back to how she stood
const LIMP_BACK = 30; // how quickly a leg turned too far comes back, for each radian
const HIPS_TAKE = 0.8; // the share of that which turns her hips instead of the leg
const LIMP_FLOATS = 1.05; // of her weight, which the water of a stream bears
const LIMP_DAMPING = 6;
const LIMP_FASTEST = 22;
const LIMP_TUMBLE = 0.13; // she lands on her back or front, not on her head
const WAKE_REACH = 1.2; // metres around a moving piece
const LAND_AHEAD = 26; // metres of land around the player
const LAND_BELOW = 35; // metres; higher up she needs no land
const LAND_SOON = 0.7; // seconds she flies until she needs it
const LAND_UNDER = 3; // and around everything that moves
const TIDY_EVERY = 0.5; // seconds
const PILE_REACH = 14; // rubble of a tower or house lies within this distance
const EDGE = WALK_RADIUS + 30; // nothing flies further out than this

// Which things can touch each other
const GROUND = 1;
const WALL = 2; // standing pieces
const CROWN = 4; // leaves on a standing tree
const CHUNK = 8; // broken pieces
const LEAF = 16; // fallen leaves
const PLAYER = 32;
const LIMP = 64; // the girl while she falls
const EVERYTHING = 0xffff;
const groups = (is, touches) => (is << 16) | touches;

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const NO_TURN = { x: 0, y: 0, z: 0, w: 1 };
const place = new THREE.Vector3();
const turned = new THREE.Quaternion();
const parentSpin = new THREE.Vector3();

await RAPIER.init();

export const materialOf = (piece) => (piece.leaf ? 'leaf' : piece.burns ? 'wood' : 'stone');

const isLight = (shape) => shape === 'fruit' || shape.startsWith('crop-');

function createShape({ shape, scale, leaf }, shrink) {
  if (leaf) return RAPIER.ColliderDesc.ball(0.25 * scale.y);
  if (isLight(shape)) { // fruit and vegetables: long ones roll on their side, the others like balls
    const [thin, , wide] = [scale.x, scale.y, scale.z].sort((a, b) => a - b);
    if (wide < thin * 1.8) return RAPIER.ColliderDesc.ball(0.24 * (thin + wide));
    return RAPIER.ColliderDesc.cuboid(scale.x * 0.45, scale.y * 0.45, scale.z * 0.45);
  }
  if (shape === 'log' || shape === 'trunk') return RAPIER.ColliderDesc.cylinder((scale.y / 2) * shrink, scale.x * 0.46 * shrink);
  const corners = cornersOf(shape);
  if (corners) return RAPIER.ColliderDesc.convexHull(new Float32Array(corners.flatMap((c) => place.copy(c).multiply(scale).multiplyScalar(shrink).toArray())));
  return RAPIER.ColliderDesc.cuboid((scale.x / 2) * shrink, (scale.y / 2) * shrink, (scale.z / 2) * shrink);
}

const isSmall = ({ scale: { x, y, z } }) => x * y * z < SMALL;

function createCollider(piece, shrink) {
  if (isLight(piece.shape)) { // it falls out of a crown, and she can kick it
    return createShape(piece, shrink).setCollisionGroups(groups(CHUNK, EVERYTHING & ~LEAF & ~CROWN))
      .setDensity(DENSITY.wood).setFriction(FRICTION).setRestitution(FRUIT_BOUNCE);
  }
  // What passes (the roof of the black castle as it flies off) meets only the ground, or it would knock the castle down.
  if (piece.passes) return createShape(piece, shrink).setCollisionGroups(groups(CHUNK, GROUND)).setDensity(DENSITY[materialOf(piece)]).setFriction(FRICTION).setRestitution(BOUNCE);
  // Leaves only touch what stands still, because a crown is full of leaves inside each other.
  const touches = piece.leaf || isSmall(piece) ? groups(LEAF, GROUND | WALL) : groups(CHUNK, EVERYTHING & ~LEAF);
  return createShape(piece, shrink).setCollisionGroups(touches)
    .setDensity(DENSITY[materialOf(piece)]).setFriction(FRICTION).setRestitution(BOUNCE);
}

// fixed: stands still. moving: falls and rolls. carried: goes where the game puts it.
function wantedBody(piece) {
  if (piece.state === 'joined') return 'joined'; // whatever else happens to it, its part needs it
  if (piece.state === 'returning' || isGone(piece) || piece.scale.x < 0.01 || (piece.state === 'solid' && isSoft(piece))) return 'none';
  if (piece.state === 'solid' && piece.moves) return 'carried';
  if (piece.state === 'solid' || piece.delay > 0) return 'fixed';
  if (piece.state === 'held') return 'carried';
  return 'moving';
}

const jolt = new THREE.Vector3();

// onHit(point, strength) is called when something heavy lands,
// onSplash(point, speed) when something falls into a pond,
// wakeNear(point, reach) where something moves, so that sleeping trees can be hit.
// For their sounds: onBreak(piece, structure) when it comes loose, onFall(part) when many begin to move as one,
// onStrike(piece, speed, part) when one loses speed at once, onForget(pieces) when they are taken away.
export function createPhysics(structures, {
  onHit = () => {}, onSplash = () => {}, onPlayerHit = () => {}, onQuench = () => {}, wakeNear = () => {},
  onBreak = () => {}, onFall = () => {}, onStrike = () => {}, onForget = () => {},
} = {}) {
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  let tick = STEP; // seconds of one step
  let awake = 0; // how many pieces moved in the last step
  world.timestep = tick;
  const land = createLandBlocks(
    (shape) => world.createCollider(shape.setFriction(FRICTION).setCollisionGroups(groups(GROUND, EVERYTHING))),
    (collider) => world.removeCollider(collider, false),
  );
  let untilTidy = TIDY_EVERY;
  const moving = new Set(); // pieces
  const owners = new Map(); // which standing piece a collider belongs to
  let hits = [];
  const movers = new Map(); // which moving piece or part a rigid body belongs to
  let playerHit = null; // the hardest hit since the last picture
  let walkerCollider = null;
  let limp = null;
  const parts = new Set(); // made by join() in debris.js
  let unspent = 0;
  let stillTime = 0;

  function removeBody(piece) {
    const { body } = piece;
    if (!body) return;
    if (body.rigid) {
      movers.delete(body.rigid.handle);
      world.removeRigidBody(body.rigid);
    }
    if (body.collider) owners.delete(body.collider.handle);
    if (body.collider) world.removeCollider(body.collider, true);
    moving.delete(piece);
    piece.body = null;
  }

  function addBody(piece, kind, structure) {
    const { position, rotation, velocity, spin, leaf } = piece;
    const body = { kind, damping: leaf ? 1.2 : isLight(piece.shape) ? 0.5 : 0.1 };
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
      ? RAPIER.RigidBodyDesc.dynamic().setLinearDamping(body.damping).setAngularDamping(piece.shape.startsWith('crop-') ? 4 : body.damping * 3) // a pumpkin is not quite round, so it soon stops
      : RAPIER.RigidBodyDesc.kinematicPositionBased();
    description.setTranslation(position.x, position.y, position.z).setRotation(rotation);
    body.rigid = world.createRigidBody(description);
    world.createCollider(shape, body.rigid);
    if (kind === 'carried') return;
    body.before = velocity.clone(); // one step ago
    body.earlier = velocity.clone(); // two steps ago
    body.velocity = new THREE.Vector3(); // what the engine last said
    body.spin = new THREE.Vector3();
    body.from = { position: position.clone(), rotation: rotation.clone() }; // one step ago
    body.to = { position: position.clone(), rotation: rotation.clone() };
    body.anchor = position.clone(); // where it was when it last really moved
    body.calmFor = body.slowFor = 0;
    body.height = body.usual = position.y; // over the wave, if it floats: now, and most of the time
    body.rides = null; // how high the wave below it was, if it floats on a lake
    moving.add(piece);
    land.need(position.x, position.z, LAND_UNDER);
    movers.set(body.rigid.handle, body);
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
      body.earlier.copy(velocity);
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
    movers.set(rigid.handle, part);
    part.home = structures.filter((s) => pieces.some((p) => s.pieces.includes(p)));
    part.breakJolt = pieces.some((p) => p.leaf) ? BREAK_JOLT_TREE : BREAK_JOLT;
    part.from = { position: center.clone(), rotation: new THREE.Quaternion() };
    part.to = { position: center.clone(), rotation: new THREE.Quaternion() };
    part.spin = new THREE.Vector3();
    parts.add(part);
    for (const { position } of pieces) land.need(position.x, position.z, LAND_UNDER);
    part.stillTime = 0;
    part.earlier = part.velocity.clone(); // one step before velocity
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

  // A cut is rough: the part is wedged in the stones below it, and they can squeeze it out like a cherry stone.
  // While it still stands upright it goes no faster than a fall can make it; downwards it is free.
  function holdDown({ rigid, velocity, spin }) {
    const aside = Math.hypot(velocity.x, velocity.y > 0 ? velocity.y : 0, velocity.z);
    if (aside > UPRIGHT_SPEED) {
      const share = UPRIGHT_SPEED / aside;
      velocity.set(velocity.x * share, velocity.y > 0 ? velocity.y * share : velocity.y, velocity.z * share);
      rigid.setLinvel(velocity, true);
    }
    if (spin.length() > UPRIGHT_SPIN) rigid.setAngvel(spin.setLength(UPRIGHT_SPIN), true);
  }

  // A cut is rough and can stop the part, so push on until it really falls.
  // If it comes to rest leaning on something, it falls to pieces there.
  function keepTipping(part) {
    const { rigid, tip, velocity, spin } = part;
    const isUpright = place.copy(UP).applyQuaternion(part.to.rotation).y > TIP_UNTIL;
    if (isUpright && spin.dot(tip.axis) < TIP_SPEED) {
      if (tip.force < tip.most) tip.force *= 1 + tick * TIP_GROWTH;
      else crumbleTeeth(part);
      rigid.applyTorqueImpulse(jolt.copy(tip.axis).multiplyScalar(tip.force * tick), true);
    }
    const isStill = leans(part) && velocity.length() + spin.length() < 0.2;
    part.stillTime = isStill ? part.stillTime + tick : 0;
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
    movers.delete(part.rigid.handle);
    world.removeRigidBody(part.rigid);
    parts.delete(part);
  }

  const isApart = (part) => part.pieces.some((p) => p.state !== 'joined' || p.part !== part);

  function prepare(dt) {
    for (const part of parts) if (isApart(part)) breakPart(part);
    for (const structure of structures) {
      for (const piece of structure.pieces) {
        if (piece.delay > 0) piece.delay -= dt;
        if (piece.state === 'joined' && !piece.part.rigid) {
          const { part } = piece;
          addPart(part);
          if (isApart(part)) breakPart(part); // struck again in the same moment in which it was cut
          else onFall(part);
        }
        const kind = wantedBody(piece);
        if (piece.body?.kind !== kind) {
          const was = piece.body?.kind;
          if (kind === 'moving' && (was === 'fixed' || was === 'carried' || was === 'joined')) onBreak(piece, structure);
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
  // up: half as thick as a small piece is. A blast can press one into the land, and nothing would lift it out.
  function keepInside(rigid, { x, y, z }, up = 0) {
    let floor = groundHeight(x, z);
    land.need(x, z, LAND_UNDER);
    // It seems to be in the land: ask where the land really is, or what lies well would be lifted and fall again for ever.
    if (y < floor - SUNK || (up > 0 && y < floor + up - 0.06)) floor = feltHeight(x, z);
    if (y < floor - 1) rigid.setTranslation({ x, y: floor + 0.5, z }, true);
    else if (y < floor - SUNK) rigid.setTranslation({ x, y: floor + 0.1, z }, true); // a heavy pile has pressed it down
    else if (up > 0 && y < floor + up - 0.06) rigid.setTranslation({ x, y: floor + up, z }, true);
    if (Math.hypot(x, z) > EDGE) rigid.setLinvel({ x: 0, y: rigid.linvel().y, z: 0 }, true);
  }

  // Water carries a piece by the share of it that is under the surface.
  // Returns that share.
  function float(rigid, piece, position) {
    const pond = waterAt(position.x, position.z);
    if (!pond) return 0;
    const surface = waveHeight(pond, position.x, position.z);
    const size = piece.leaf ? piece.scale.y / 2 : Math.min(piece.scale.x, piece.scale.y, piece.scale.z);
    const share = THREE.MathUtils.clamp((surface - position.y) / size + 0.5, 0, 1);
    if (share > 0.3 && piece.burning > 0 && !piece.black) piece.burning = 0.001; // water puts it out
    if (share > 0) {
      const volume = piece.leaf ? size ** 3 / 2 : piece.scale.x * piece.scale.y * piece.scale.z * SHRINK ** 3;
      rigid.applyImpulseAtPoint({ x: 0, y: -GRAVITY * volume * share * tick, z: 0 }, position, materialOf(piece) !== 'stone');
    }
    return share;
  }

  // Not a stone, nothing that touches the bottom, and not in the river, which takes things along
  const floatsFreely = (piece, { x, y, z }) => (
    materialOf(piece) !== 'stone' && !flowAt(x, z) && y - groundHeight(x, z) > Math.min(piece.radius ?? 0.5, 0.5) + 0.05);

  // What rests on a lake costs the engine nothing. Only its picture is lifted with the waves, because moving the body would wake it.
  function ride(body) {
    const { from, to } = body;
    const { x, z } = to.position;
    const wave = waveHeight(waterAt(x, z), x, z);
    to.position.y += wave - body.rides;
    from.position.copy(to.position);
    body.rides = wave;
    body.isLifted = true;
  }

  // Something has touched it: the body goes to where it is seen.
  function stopRiding(body) {
    body.isLifted = false;
    body.rigid.setTranslation(body.to.position, true);
  }

  // The waterfall takes everything down with it, and puts out fire.
  function carryDown(rigid, piece, position) {
    const water = fallingWaterAt(position, 0.2);
    if (!water) return;
    const speed = jolt.copy(rigid.linvel());
    rigid.setLinvel(speed.lerp(water, 1 - Math.exp(-FALL_DRAG * tick)), true);
    if (piece?.burning > 0.01 && !piece.black) {
      piece.burning = 0.001;
      onQuench(piece.position);
    }
  }

  function slowInWater(thing, position, share) {
    const { rigid } = thing;
    if (share > 0) {
      const slow = Math.exp(-WATER_DRAG * share * tick);
      const speed = jolt.copy(rigid.linvel());
      if (!thing.isWet && -speed.y > SPLASH_SPEED) {
        onSplash(place.copy(position).setY(waveHeight(waterAt(position.x, position.z), position.x, position.z)).clone(), -speed.y);
      }
      speed.multiplyScalar(slow);
      const flow = flowAt(position.x, position.z);
      if (flow) speed.add(place.set(flow.x, 0, flow.z).multiplyScalar(1 - slow)); // it takes over the speed of the stream
      rigid.setLinvel(speed, Boolean(flow));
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
        if (!owner || struck || (!(isHard && canBreakHome) && home.includes(owner.structure)) || strength < STRENGTH[owner.piece.frozen > 0 ? 'leaf' : materialOf(owner.piece)]) return;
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
      if (struck?.piece.state === 'solid' && !struck.structure.hangs) { // hangs: a black hole takes it apart, piece by piece
        const radius = Math.min(4, 0.55 * Math.cbrt(strength));
        explode([struck.structure], point, radius, Math.min(SMASH_SPEED, speed * 0.3), false);
      }
      onHit(point, strength);
    }
  }

  // Ice breaks when it falls on something.
  function burstIce(piece, change) {
    if (piece.frozen > 0 && change > BREAK_JOLT_ICE) piece.crackIn ??= 0;
  }

  function movePart(part) {
    const { rigid, from, to, velocity, spin } = part;
    from.position.copy(to.position);
    from.rotation.copy(to.rotation);
    to.position.copy(rigid.translation());
    to.rotation.copy(rigid.rotation());
    const change = noticeHit(rigid, velocity, part.home, leans(part));
    if (change > KNOCK) onStrike(part.pieces[0], change, part);
    const isIce = part.pieces.some((p) => p.frozen > 0);
    if (change > (isIce ? BREAK_JOLT : part.breakJolt) && leans(part)) {
      breakPart(part);
      for (const piece of part.pieces) burstIce(piece, change);
      return;
    }
    let wet = 0;
    for (const piece of part.pieces) {
      place.copy(piece.body.offset).applyQuaternion(to.rotation).add(to.position);
      land.need(place.x, place.z, 0);
      if (!piece.leaf && velocity.lengthSq() > 1) wakeNear(place, WAKE_REACH);
      wet += float(rigid, piece, place) / part.pieces.length;
    }
    carryDown(rigid, part.pieces[0], to.position);
    if (waterAt(to.position.x, to.position.z)) slowInWater(part, to.position, wet);
    part.earlier.copy(velocity);
    velocity.copy(rigid.linvel());
    spin.copy(rigid.angvel());
    if (!part.tip) return;
    if (!leans(part)) holdDown(part);
    keepTipping(part);
  }

  // Was the player hit by something? The heavier and faster it is, the more it pushes.
  function noticePlayerHit() {
    if (!walkerCollider?.isEnabled()) return;
    world.contactPairsWith(walkerCollider, (other) => {
      const mover = movers.get(other.parent()?.handle);
      if (!mover) return;
      const { rigid } = mover;
      const velocity = mover.earlier; // from before the hit; the touch itself slows it down at once
      const towards = place.copy(walkerCollider.translation()).sub(rigid.translation()).dot(velocity);
      const speed = velocity.length() * (rigid.mass() / (rigid.mass() + PLAYER_MASS));
      if (towards <= 0 || speed <= (playerHit?.length() ?? 0)) return;
      world.contactPair(walkerCollider, other, (contact) => {
        if (contact.numContacts() > 0) playerHit = velocity.clone().setLength(speed);
      });
    });
  }

  // Somebody who has gone limp: a few stiff limbs that hang together.
  // Each limb has two ends, a radius, a mass, the limb it hangs on and the joint between them.
  // A joint with a hinge bends around that axis only, from least to most.
  function addLimpBody(limbs, velocity) {
    limp?.remove();
    land.need(limbs[0].from.x, limbs[0].from.z, LAND_UNDER);
    const middle = limbs[0].from;
    const spin = new THREE.Vector3().crossVectors(UP, velocity).multiplyScalar(LIMP_TUMBLE);
    const made = limbs.map(({ from, to, radius, mass }) => {
      const position = from.clone().lerp(to, 0.5);
      const along = to.clone().sub(from);
      const speed = spin.clone().cross(position.clone().sub(middle)).add(velocity).clampLength(0, LIMP_FASTEST);
      const rigid = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z).setLinearDamping(0.1).setAngularDamping(1.2).setCcdEnabled(true));
      rigid.setLinvel(speed, true);
      rigid.setAngvel(spin, true);
      world.createCollider(RAPIER.ColliderDesc.capsule(along.length() / 2, radius)
        .setRotation(turned.setFromUnitVectors(UP, along.normalize())).setMass(mass)
        .setFriction(0.9).setCollisionGroups(groups(LIMP, GROUND | WALL | CHUNK)), rigid);
      const rest = () => ({ position: position.clone(), rotation: new THREE.Quaternion() });
      return { rigid, start: position, before: rest(), after: rest(), ...rest() };
    });
    limbs.forEach(({ parent, joint, hinge, swing = Infinity }, i) => {
      if (parent === undefined) return;
      const anchors = [parent, i].map((k) => joint.clone().sub(made[k].start));
      const data = hinge ? RAPIER.JointData.revolute(...anchors, hinge.axis) : RAPIER.JointData.spherical(...anchors);
      const link = world.createImpulseJoint(data, made[parent].rigid, made[i].rigid, true);
      if (hinge) {
        link.setLimits(hinge.least, hinge.most);
        link.configureMotorVelocity(0, LIMP_DAMPING / 2);
      } else Object.assign(made[i], { hangsOn: made[parent], swing });
    });
    limp = {
      limbs: made, // where each limb is now, and how it has turned since the start
      get place() { return made[0].position; },
      get speed() { return Math.max(...made.map(({ rigid }) => jolt.copy(rigid.linvel()).length())); },
      remove() {
        for (const { rigid } of made) world.removeRigidBody(rigid);
        if (limp === this) limp = null;
      },
    };
    return limp;
  }

  // A soft spring in her joints, so that arms, legs and neck do not turn all the way round.
  function pullBack({ rigid, after, hangsOn, swing }) {
    turned.copy(hangsOn.after.rotation).invert().premultiply(after.rotation); // how far it is turned away
    if (turned.w < 0) turned.set(-turned.x, -turned.y, -turned.z, -turned.w);
    const spin = jolt.copy(rigid.angvel());
    const away = place.set(turned.x, turned.y, turned.z).multiplyScalar(2 * LIMP_SPRING); // about the angle
    away.addScaledVector(spin, LIMP_DAMPING).addScaledVector(parentSpin.copy(hangsOn.rigid.angvel()), -LIMP_DAMPING);
    spin.addScaledVector(away, -tick);
    const beyond = 2 * Math.acos(Math.min(1, turned.w)) - swing;
    if (beyond > 0) { // a hip has an end, unlike a spring
      const around = place.set(turned.x, turned.y, turned.z).normalize();
      parentSpin.copy(hangsOn.rigid.angvel());
      const back = parentSpin.dot(around) - spin.dot(around) - beyond * LIMP_BACK;
      if (back < 0) {
        spin.addScaledVector(around, back * (1 - HIPS_TAKE));
        hangsOn.rigid.setAngvel(parentSpin.addScaledVector(around, -back * HIPS_TAKE), true);
      }
    }
    rigid.setAngvel(spin, true);
  }

  function moveLimp() {
    for (const limb of limp.limbs) {
      const { rigid, before, after } = limb;
      before.position.copy(after.position);
      before.rotation.copy(after.rotation);
      after.position.copy(rigid.translation());
      after.rotation.copy(rigid.rotation());
      if (limb.hangsOn) pullBack(limb);
      const { x, z } = after.position;
      keepInside(rigid, after.position);
      const speed = jolt.copy(rigid.linvel());
      const far = Math.hypot(x, z);
      const outwards = (speed.x * x + speed.z * z) / (far + 0.001);
      if (far > WALK_RADIUS - 1 && outwards > 0) { // the edge of the garden
        speed.x -= (outwards * x) / far;
        speed.z -= (outwards * z) / far;
        rigid.setLinvel(speed, true);
      }
      const pond = waterAt(x, z);
      const isWet = Boolean(pond) && after.position.y < waveHeight(pond, x, z);
      if (pond) slowInWater(limb, after.position, isWet ? 1 : 0);
      if (isWet && flowAt(x, z)) rigid.applyImpulse({ x: 0, y: -GRAVITY * LIMP_FLOATS * rigid.mass() * tick, z: 0 }, true); // a stream carries her, she does not lie on its bed
      carryDown(rigid, null, after.position);
    }
  }

  // Takes away the land that nothing lies on any more.
  function tidyLand() {
    untilTidy = TIDY_EVERY;
    for (const { body } of moving) land.need(body.to.position.x, body.to.position.z, LAND_UNDER);
    for (const { to } of parts) land.need(to.position.x, to.position.z, LAND_AHEAD);
    if (walkerCollider) {
      const { x, y, z } = walkerCollider.translation();
      if (y - groundHeight(x, z) < LAND_BELOW) land.expect(x, z, LAND_AHEAD);
    }
    land.tidy();
  }

  let pulledTo = null;

  // Also what has lain still moves again, and does not fall asleep at once.
  function wakeAll() {
    stillTime = 0;
    for (const { body } of moving) {
      body.calmFor = body.slowFor = 0;
      body.rigid.wakeUp();
    }
    for (const part of parts) part.rigid.wakeUp();
  }

  // Rising things come to a stop under the highest place, and do not go away into the sky.
  function holdBelow(rigid, y) {
    if (y < pulledTo - HOVER) return;
    const { x, y: up, z } = rigid.linvel();
    const most = Math.max(-1, (pulledTo - y) * 0.6);
    if (up > most) rigid.setLinvel({ x: x * 0.98, y: most, z: z * 0.98 }, true);
  }

  function step() {
    world.numSolverIterations = awake > MANY ? 2 : 4; // what sleeps costs nothing, so it does not count
    world.timestep = tick;
    land.update(tick);
    untilTidy -= tick;
    if (untilTidy <= 0) tidyLand();
    world.step();
    noticePlayerHit();
    if (limp) moveLimp();
    parts.forEach(movePart);
    if (pulledTo !== null) for (const { rigid } of parts) holdBelow(rigid, rigid.translation().y);
    let fastest = 0;
    const isCrowd = awake > CROWD;
    awake = 0;
    for (const piece of moving) {
      const { body } = piece;
      const { rigid, from, to } = body;
      from.position.copy(to.position);
      from.rotation.copy(to.rotation);
      if (rigid.isSleeping()) {
        if (body.rides !== null) ride(body);
        continue;
      }
      awake += 1;
      if (body.isLifted) stopRiding(body);
      if (pulledTo !== null) holdBelow(rigid, to.position.y);
      keepInside(rigid, to.position, isSmall(piece) ? piece.radius : 0);
      if (!piece.leaf && !piece.passes && body.before.lengthSq() > 1) wakeNear(to.position, WAKE_REACH);
      const change = noticeHit(rigid, body.before, []);
      burstIce(piece, change);
      if (change > KNOCK) onStrike(piece, change);
      const share = float(rigid, piece, to.position);
      slowInWater(body, to.position, share);
      const wave = share > 0 && share < 1 && floatsFreely(piece, to.position) ? waveHeight(waterAt(to.position.x, to.position.z), to.position.x, to.position.z) : null;
      carryDown(rigid, piece, to.position);
      body.earlier.copy(body.before);
      body.before.copy(rigid.linvel());
      to.position.copy(rigid.translation());
      to.rotation.copy(rigid.rotation());
      // On a lake only what it does besides going up and down with the waves counts. It may rest where it floats, not while it bobs or dives.
      const height = to.position.y - (wave ?? 0);
      const bob = Math.abs(height - body.height) / tick;
      body.usual += (height - body.usual) * (wave === null ? 1 : tick);
      body.isBobbing = wave !== null && (bob > 0.2 || Math.abs(height - body.usual) > 0.03);
      body.height = height;
      // The river takes things along for ever, and a lake may rock them as long. Neither must keep the rubble on land awake.
      body.isAdrift = body.isBobbing || (share > 0 && Boolean(flowAt(to.position.x, to.position.z)));
      const away = Math.hypot(body.anchor.x - to.position.x, wave === null ? body.anchor.y - to.position.y : 0, body.anchor.z - to.position.z);
      body.rides = wave;
      if (away > TREMBLE) {
        body.anchor.copy(to.position);
        body.calmFor = 0;
      } else body.calmFor += tick;
      const { x, y, z } = rigid.linvel();
      body.slowFor = Math.hypot(x, y, z) < CREEP ? body.slowFor + tick : 0;
      if (isCrowd && wave === null && body.calmFor > TREMBLE_TIME) rigid.sleep();
      // What is small only ever touches the land and walls, so it cannot shake the rubble: a log
      // that still rolls goes on alone and keeps nobody else awake.
      body.isAlone = body.isAdrift || (body.calmFor < TREMBLE_TIME && isSmall(piece));
      if (body.calmFor < TREMBLE_TIME && body.slowFor < CREEP_TIME && !body.isAlone) fastest = Math.max(fastest, Math.hypot(x, wave === null ? y : 0, z));
    }
    stillTime = fastest < STILL ? stillTime + tick : 0;
    if (stillTime > 1) for (const { body } of moving) if (!body.isAlone) body.rigid.sleep();
  }

  // Pictures come between two steps, so draw the pieces between two places.
  function writeBack(share) {
    for (const { before, after, position, rotation } of limp?.limbs ?? []) {
      position.lerpVectors(before.position, after.position, share);
      rotation.slerpQuaternions(before.rotation, after.rotation, share);
    }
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
      if (isAsleep && piece.state === 'resting' && piece.body.rides === null) continue;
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
    walkerCollider = collider;
    land.need(feet.x, feet.z, LAND_AHEAD);
    world.step(); // so that the land is there for the first move
    const inner = new RAPIER.Capsule(PLAYER_HEIGHT / 2 - radius, radius * 0.6); // is something inside the player?
    const control = world.createCharacterController(0.02);
    control.enableAutostep(STEP_UP, 0.2, true);
    control.enableSnapToGround(0.4);
    control.setMaxSlopeClimbAngle(Math.PI * 0.3);
    control.setMinSlopeSlideAngle(Math.PI * 0.35);
    control.setApplyImpulsesToDynamicBodies(true);
    control.setCharacterMass(PLAYER_MASS);
    const glide = world.createCharacterController(0.02); // for the air: no steps, no pull to the ground
    glide.setMaxSlopeClimbAngle(Math.PI / 2);
    glide.setMinSlopeSlideAngle(Math.PI / 2);
    glide.setApplyImpulsesToDynamicBodies(true);
    glide.setCharacterMass(PLAYER_MASS);
    const flown = new THREE.Vector3();
    let falling = 0;

    // A wall can close around the player. Then only the ground counts, so they can walk out.
    function obstaclesAt(at) {
      const isCaught = world.intersectionWithShape(at, NO_TURN, inner, undefined, groups(PLAYER, WALL | CHUNK));
      return isCaught ? GROUND : GROUND | WALL | CHUNK;
    }

    return {
      feet,
      // While she lies on the ground, nobody stands there.
      set isThere(value) { collider.setEnabled(value); falling = 0; },
      move(dx, dz, dt) {
        land.expect(feet.x, feet.z, LAND_AHEAD);
        land.need(feet.x, feet.z, 1);
        const at = { x: feet.x, y: feet.y + middle, z: feet.z };
        const obstacles = obstaclesAt(at);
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

      // Moves her through the air. Returns how far she came and whether she stands on something.
      fly(motion, dt) {
        const height = feet.y - groundHeight(feet.x, feet.z);
        if (height < LAND_BELOW) {
          land.expect(feet.x + motion.x * LAND_SOON, feet.z + motion.z * LAND_SOON, 10);
          land.expect(feet.x, feet.z, 10);
          if (height < 4 - motion.y * dt) land.need(feet.x + motion.x * dt, feet.z + motion.z * dt, 1);
        }
        const at = { x: feet.x, y: feet.y + middle, z: feet.z };
        glide.computeColliderMovement(collider, flown.copy(motion).multiplyScalar(dt), undefined, groups(PLAYER, obstaclesAt(at)));
        flown.copy(glide.computedMovement());
        const floor = groundHeight(feet.x + flown.x, feet.z + flown.z);
        const isLow = feet.y + flown.y < floor + 0.03;
        if (isLow) flown.y = floor + 0.02 - feet.y;
        feet.add(flown);
        collider.setTranslation({ x: feet.x, y: feet.y + middle, z: feet.z });
        falling = 0;
        return { moved: flown, isOnGround: isLow || glide.computedGrounded() };
      },
    };
  }

  // Metres from her feet down to the ground, a roof or rubble. Leaves hold nobody.
  function heightOver({ x, y, z }) {
    const ground = Math.max(0, y - floorAt(x, z, y)); // or a floor in the air of a region
    const hit = world.castShape({ x, y: y + 0.6, z }, NO_TURN, DOWN, new RAPIER.Ball(0.3), 0, ground + 0.6, true,
      undefined, groups(PLAYER, WALL | CHUNK));
    return hit ? Math.min(ground, Math.max(0, hit.time_of_impact - 0.3)) : ground;
  }

  // What she stands on: how many metres it is below her feet, and what the piece is made of; null: the land.
  const sole = new RAPIER.Ball(0.15);
  function underFoot({ x, y, z }) {
    const ground = Math.max(0, y - Math.max(floorAt(x, z, y), feltHeight(x, z)));
    const hit = world.castShape({ x, y: y + 0.45, z }, NO_TURN, DOWN, sole, 0, ground + 0.6, true,
      undefined, groups(PLAYER, WALL | CHUNK));
    const height = hit ? Math.max(0, hit.time_of_impact - 0.3) : Infinity;
    if (height > ground + 0.1) return { height: ground, matter: null }; // cobbles lie in the land
    const piece = (owners.get(hit.collider.handle) ?? movers.get(hit.collider.parent()?.handle))?.piece;
    return { height: Math.min(height, ground), matter: piece ? MATTERS[Math.floor(piece.matter)] : null };
  }

  // Is there a wall or a roof overhead? Leaves let the rain through.
  // A small ball looks for it, because a ray slips through the cracks between the pieces.
  function isUnderRoof({ x, y, z }) {
    return world.castShape({ x, y, z }, NO_TURN, { x: 0, y: 1, z: 0 }, new RAPIER.Ball(0.15), 0, 16, true,
      undefined, groups(PLAYER, WALL | CHUNK)) !== null;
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

  // Is there room to stand here?
  const standing = new RAPIER.Capsule(PLAYER_HEIGHT / 2 - 0.3, 0.27);
  function isFree({ x, y, z }) {
    const middle = { x, y: y + PLAYER_HEIGHT / 2 + 0.1, z };
    return !world.intersectionWithShape(middle, NO_TURN, standing, undefined, groups(PLAYER, WALL | CHUNK));
  }

  // The nearest place where somebody can stand
  function findPlace(near) {
    const from = new THREE.Vector3();
    for (let far = 0; far < 12; far += 0.5) {
      for (let i = 0; i < (far ? 10 : 1); i++) {
        from.set(near.x + Math.sin(i * 0.628) * far, 0, near.z + Math.cos(i * 0.628) * far);
        if (Math.hypot(from.x, from.z) > WALK_RADIUS - 0.5) continue;
        const ground = groundHeight(from.x, from.z);
        from.y = Math.max(near.y, ground) + 0.8;
        const floor = from.y - freeWay(from, DOWN, from.y - ground, 0.25) - 0.25;
        from.y = Math.max(floor, ground);
        if (isFree(from)) return from;
      }
    }
    return from.set(0, groundHeight(0, 8), 8); // where the game begins
  }

  for (const { center } of structures) land.need(center.x, center.z, PILE_REACH);
  prepare(0);
  world.step(); // the first step is slow, so take it before the game begins

  return {
    addWalker,
    freeWay,
    heightOver,
    underFoot,
    isUnderRoof,
    // This structure is not awake any more, see sleepers.js.
    // The ground has changed, see realm.js: it is made again, and everything looks for a new place to lie.
    reshapeLand(at) {
      land.clear();
      land.need(at.x, at.z, LAND_AHEAD);
      wakeAll();
      world.step();
    },
    // The world upside down: loose things rise, up to this height; null: they fall again.
    setPull(height) {
      pulledTo = height;
      world.gravity = { x: 0, y: height === null ? GRAVITY : UP_GRAVITY, z: 0 };
      wakeAll();
    },

    forget({ pieces }) {
      for (const part of parts) if (part.pieces.some((p) => pieces.includes(p))) breakPart(part);
      pieces.forEach(removeBody);
      onForget(pieces);
    },
    // How much it holds, to see that nothing is left behind
    get counts() { return { bodies: world.bodies.len(), colliders: world.colliders.len() }; },
    addLimpBody,
    findPlace,
    isFree,

    update(dt) {
      prepare(dt);
      tick = stepFor(awake, dt);
      unspent = Math.min(unspent + dt, tick * MOST_STEPS);
      while (unspent >= tick) {
        step();
        smash();
        prepare(0);
        unspent -= tick;
      }
      writeBack(unspent / tick);
      if (playerHit) onPlayerHit(playerHit);
      playerHit = null;
    },
  };
}
