// Moves everything that is broken. The only file that talks to Rapier, the physics engine.
//
// Each piece says what it wants through its state, velocity and spin.
// This file gives it a matching body, and writes back where the body went.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { groundHeight, HOUSES, TOWERS, WALK_RADIUS } from './ground.js';

const GRAVITY = -9.81;
const STEP = 1 / 60;
const MOST_STEPS = 3; // per picture; a very slow computer gets slow motion instead of a jam
const DENSITY = { stone: 2.4, wood: 0.6, leaf: 0.15 }; // water is 1
const FRICTION = 0.7;
const BOUNCE = 0.12;
const SHRINK = 0.94; // a little smaller than drawn, so neighbours do not push each other away
const FAST = 20; // from here on, extra care that nothing jumps through a wall
const STILL = 0.05; // when everything is slower than this for a second, it may sleep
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
const EVERYTHING = 0xffff;
const groups = (is, touches) => (is << 16) | touches;

await RAPIER.init();

export const materialOf = (piece) => (piece.leaf ? 'leaf' : piece.burns ? 'wood' : 'stone');

function createShape({ shape, scale, leaf }, shrink) {
  if (shape === 'ball') return RAPIER.ColliderDesc.ball((leaf ? 0.25 : 0.5) * scale.y);
  if (shape === 'log') return RAPIER.ColliderDesc.cylinder((scale.y / 2) * shrink, scale.x * 0.46 * shrink);
  return RAPIER.ColliderDesc.cuboid((scale.x / 2) * shrink, (scale.y / 2) * shrink, (scale.z / 2) * shrink);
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
  if (piece.state === 'held' || piece.state === 'sliding') return 'carried';
  return 'moving';
}

export function createPhysics(structures) {
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  world.timestep = STEP;
  addLand(world);
  const moving = new Set();
  let unspent = 0;
  let stillTime = 0;

  function removeBody(piece) {
    const { body } = piece;
    if (!body) return;
    if (body.rigid) world.removeRigidBody(body.rigid);
    if (body.collider) world.removeCollider(body.collider, true);
    moving.delete(piece);
    piece.body = null;
  }

  function addBody(piece, kind) {
    const { position, rotation, velocity, spin, leaf } = piece;
    const body = { kind, damping: leaf ? 1.2 : 0.1 };
    piece.body = body;
    if (kind === 'none') return;
    const shape = createShape(piece, kind === 'fixed' ? 1 : SHRINK)
      .setDensity(DENSITY[materialOf(piece)]).setFriction(FRICTION).setRestitution(BOUNCE);

    if (kind === 'fixed') {
      shape.setTranslation(position.x, position.y, position.z).setRotation(rotation);
      shape.setCollisionGroups(groups(leaf ? CROWN : WALL, EVERYTHING));
      body.collider = world.createCollider(shape);
      return;
    }
    // Leaves only touch what stands still, because a crown is full of leaves inside each other.
    shape.setCollisionGroups(leaf ? groups(LEAF, GROUND | WALL) : groups(CHUNK, EVERYTHING & ~LEAF));
    const description = kind === 'moving'
      ? RAPIER.RigidBodyDesc.dynamic().setLinearDamping(body.damping).setAngularDamping(body.damping * 3)
      : RAPIER.RigidBodyDesc.kinematicPositionBased();
    description.setTranslation(position.x, position.y, position.z).setRotation(rotation);
    body.rigid = world.createRigidBody(description);
    world.createCollider(shape, body.rigid);
    if (kind === 'carried') return;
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
    }
    if (!spin.equals(body.spin)) {
      body.rigid.setAngvel(spin, true);
      body.spin.copy(spin);
    }
  }

  function prepare(dt) {
    for (const structure of structures) {
      for (const piece of structure.pieces) {
        if (piece.delay > 0) piece.delay -= dt;
        const kind = wantedBody(piece);
        if (piece.body?.kind !== kind) {
          removeBody(piece);
          addBody(piece, kind);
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

  function step() {
    world.step();
    let fastest = 0;
    for (const { body } of moving) {
      const { rigid, from, to } = body;
      from.position.copy(to.position);
      from.rotation.copy(to.rotation);
      if (rigid.isSleeping()) continue;
      keepInside(rigid, to.position);
      to.position.copy(rigid.translation());
      to.rotation.copy(rigid.rotation());
      const { x, y, z } = rigid.linvel();
      fastest = Math.max(fastest, Math.hypot(x, y, z));
    }
    stillTime = fastest < STILL ? stillTime + STEP : 0;
    if (stillTime > 1) for (const { body } of moving) body.rigid.sleep();
  }

  // Pictures come between two steps, so draw the pieces between two places.
  function writeBack(part) {
    for (const piece of moving) {
      const { rigid, from, to, velocity, spin } = piece.body;
      const isAsleep = rigid.isSleeping();
      if (isAsleep && piece.state === 'resting') continue;
      piece.state = isAsleep ? 'resting' : 'loose';
      piece.position.lerpVectors(from.position, to.position, isAsleep ? 1 : part);
      piece.rotation.slerpQuaternions(from.rotation, to.rotation, isAsleep ? 1 : part);
      piece.velocity.copy(velocity.copy(rigid.linvel()));
      piece.spin.copy(spin.copy(rigid.angvel()));
      piece.changed = true;
    }
  }

  prepare(0);
  world.step(); // the first step is slow, so take it before the game begins

  return {
    update(dt) {
      prepare(dt);
      unspent = Math.min(unspent + dt, STEP * MOST_STEPS);
      while (unspent >= STEP) {
        step();
        unspent -= STEP;
      }
      writeBack(unspent / STEP);
    },
  };
}
