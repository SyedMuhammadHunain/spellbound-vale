// Every building and tree is a list of pieces. This file makes them
// break, fall, burn and go back home.
import * as THREE from 'three';
import { groundHeight, WALK_RADIUS } from './ground.js';

const GRAVITY = -20;
const BOUNCE = 0.3;
const FRICTION = 0.75;
const REBUILD_TIME = 0.9;
const BURN_TIME = 4;
const COLLAPSE_BELOW = 0.5; // a layer this empty cannot hold what is above it
const HEAL_REACH = 9; // how far from the line of sight heal still finds rubble
const CHARCOAL = new THREE.Color('#1d1a19');

const random = (size) => (Math.random() - 0.5) * 2 * size;
const spinStep = new THREE.Quaternion();
const spinAxis = new THREE.Vector3();
const normal = new THREE.Vector3();

// options: shape, position, rotation (Euler), scale, color, layer, burns, leaf
export function createPiece(options) {
  const home = {
    position: options.position.clone(),
    rotation: new THREE.Quaternion().setFromEuler(options.rotation ?? new THREE.Euler()),
    scale: options.scale.clone(),
    color: new THREE.Color(options.color),
  };
  return {
    shape: options.shape,
    layer: options.layer ?? 0,
    burns: options.burns ?? false,
    leaf: options.leaf ?? false,
    home,
    position: home.position.clone(),
    rotation: home.rotation.clone(),
    scale: home.scale.clone(),
    color: home.color.clone(),
    radius: Math.min(home.scale.x, home.scale.y, home.scale.z) / 2,
    velocity: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    state: 'solid', // solid, sliding, loose, resting, held, returning
    slideTime: 0,
    delay: 0,
    quietTime: 0,
    burning: 0,
    charred: false,
    changed: true,
  };
}

export function loosen(piece, velocity, delay = 0) {
  piece.state = 'loose';
  piece.velocity.copy(velocity);
  piece.spin.set(random(6), random(6), random(6));
  piece.delay = delay;
  piece.quietTime = 0;
}

// Moves together with everything else that was cut off, and then falls.
export function slide(piece, velocity, seconds) {
  piece.state = 'sliding';
  piece.velocity.copy(velocity);
  piece.slideTime = seconds;
}

function updateSliding(piece, dt) {
  piece.position.addScaledVector(piece.velocity, dt);
  piece.changed = true;
  piece.slideTime -= dt;
  if (piece.slideTime > 0) return;
  const wobble = new THREE.Vector3(random(1.2), random(0.5), random(1.2));
  loosen(piece, wobble.add(piece.velocity));
}

export function updateLoosePiece(piece, dt, heightAt = groundHeight) {
  if (piece.delay > 0) {
    piece.delay -= dt;
    return;
  }
  const { position, velocity, spin } = piece;
  velocity.y += GRAVITY * dt;
  position.addScaledVector(velocity, dt);

  const angle = spin.length() * dt;
  if (angle > 0) {
    spinStep.setFromAxisAngle(spinAxis.copy(spin).normalize(), angle);
    piece.rotation.premultiply(spinStep);
  }

  const floor = heightAt(position.x, position.z) + piece.radius;
  if (position.y < floor) {
    position.y = floor;
    normal.set(
      heightAt(position.x - 0.3, position.z) - heightAt(position.x + 0.3, position.z),
      0.6,
      heightAt(position.x, position.z - 0.3) - heightAt(position.x, position.z + 0.3),
    ).normalize();
    const into = velocity.dot(normal);
    if (into < 0) velocity.addScaledVector(normal, -into * (1 + BOUNCE));
    const slow = Math.exp(-FRICTION * 4 * dt);
    velocity.multiplyScalar(slow);
    spin.multiplyScalar(slow);
    piece.quietTime = velocity.length() < 0.7 ? piece.quietTime + dt : 0;
    if (piece.quietTime > 0.4) piece.state = 'resting';
  }
  piece.changed = true;
}

// Drops every layer that has lost too much of the layer below it.
export function collapse(structure, push = new THREE.Vector3()) {
  const layers = [];
  for (const piece of structure.pieces) (layers[piece.layer] ??= []).push(piece);

  let falling = false;
  for (const layer of layers) {
    if (!layer) continue;
    const solid = layer.filter((p) => p.state === 'solid');
    if (falling) {
      for (const p of solid) {
        const velocity = push.clone().add(new THREE.Vector3(random(1.5), 0, random(1.5)));
        loosen(p, velocity, Math.random() * 0.25);
      }
    } else if (solid.length / layer.length < COLLAPSE_BELOW) {
      falling = true;
    }
  }
}

export function explode(structures, point, radius, force, fire) {
  const away = new THREE.Vector3();
  for (const structure of structures) {
    let hit = false;
    for (const piece of structure.pieces) {
      if (piece.state === 'held') continue;
      const distance = piece.position.distanceTo(point);
      if (distance > radius) continue;
      hit = true;
      const strength = 1 - distance / radius;
      away.copy(piece.position).sub(point).normalize().multiplyScalar(force * (0.35 + strength));
      away.y += force * 0.35 * Math.random();
      loosen(piece, away);
      if (fire) ignite(piece);
    }
    if (hit) {
      const push = structure.center.clone().sub(point).setY(0).normalize().multiplyScalar(2);
      collapse(structure, push);
    }
  }
}

export function ignite(piece) {
  if (piece.charred || piece.burning > 0) return;
  if (piece.burns) piece.burning = BURN_TIME * (0.7 + Math.random() * 0.6);
  else {
    piece.color.lerp(CHARCOAL, 0.55); // stone only gets sooty
    piece.charred = true;
  }
  piece.changed = true;
}

function updateFire(piece, structure, dt) {
  piece.burning -= dt;
  piece.color.lerp(CHARCOAL, dt * 0.9);
  if (piece.leaf) piece.scale.multiplyScalar(Math.exp(-dt * 0.7));
  if (Math.random() < dt * 2.5) {
    const other = structure.pieces[Math.floor(Math.random() * structure.pieces.length)];
    if (other.burns && other.position.distanceTo(piece.position) < 2.2) ignite(other);
  }
  if (piece.burning <= 0) {
    piece.burning = 0;
    piece.charred = true;
    if (piece.leaf) piece.scale.setScalar(0.001);
  }
  piece.changed = true;
}

export const isDamaged = (structure) =>
  structure.pieces.some((p) => (p.state !== 'solid' && p.state !== 'returning') || p.charred || p.burning > 0);

// The broken building closest to the line from the player's eyes to the aimed point.
export function findBroken(structures, eyes, point) {
  const sight = new THREE.Line3(eyes.clone().setY(0), point.clone().setY(0));
  const closest = new THREE.Vector3();
  let best;
  let bestDistance = HEAL_REACH;
  for (const structure of structures) {
    if (!isDamaged(structure)) continue;
    const center = structure.center.clone().setY(0);
    const distance = sight.closestPointToPoint(center, true, closest).distanceTo(center);
    if (distance < bestDistance) [best, bestDistance] = [structure, distance];
  }
  return best;
}

export function rebuild(structure) {
  for (const piece of structure.pieces) {
    piece.from = {
      position: piece.position.clone(),
      rotation: piece.rotation.clone(),
      scale: piece.scale.clone(),
      color: piece.color.clone(),
    };
    piece.state = 'returning';
    piece.progress = -piece.layer * 0.12; // bottom layers go first
    piece.burning = 0;
    piece.charred = false;
  }
}

function updateReturning(piece, dt) {
  piece.progress += dt / REBUILD_TIME;
  const t = THREE.MathUtils.smoothstep(piece.progress, 0, 1);
  const { from, home } = piece;
  piece.position.lerpVectors(from.position, home.position, t);
  piece.rotation.slerpQuaternions(from.rotation, home.rotation, t);
  piece.scale.lerpVectors(from.scale, home.scale, t);
  piece.color.lerpColors(from.color, home.color, t);
  if (piece.progress >= 1) piece.state = 'solid';
  piece.changed = true;
}

export function updateStructures(structures, dt) {
  for (const structure of structures) {
    for (const piece of structure.pieces) {
      if (piece.state === 'loose') {
        updateLoosePiece(piece, dt);
        const { position } = piece;
        if (Math.hypot(position.x, position.z) > WALK_RADIUS + 30) piece.velocity.set(0, piece.velocity.y, 0);
      } else if (piece.state === 'returning') updateReturning(piece, dt);
      else if (piece.state === 'sliding') updateSliding(piece, dt);
      if (piece.burning > 0) updateFire(piece, structure, dt);
    }
  }
}

// Draws all pieces of one shape in a single call, which keeps the game fast.
export function createPieceRenderer(scene) {
  const material = new THREE.MeshLambertMaterial({ flatShading: true });
  const meshes = {};
  const shapes = {
    box: [new THREE.BoxGeometry(1, 1, 1), 1400],
    ball: [new THREE.IcosahedronGeometry(0.5, 1), 1000],
    log: [new THREE.CylinderGeometry(0.42, 0.5, 1, 8), 300],
  };
  for (const [name, [geometry, limit]] of Object.entries(shapes)) {
    const mesh = new THREE.InstancedMesh(geometry, material, limit);
    mesh.count = 0;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    meshes[name] = mesh;
  }

  const matrix = new THREE.Matrix4();
  return function draw(structures) {
    for (const structure of structures) {
      for (const piece of structure.pieces) {
        if (!piece.changed) continue;
        const mesh = meshes[piece.shape];
        piece.index ??= mesh.count++;
        matrix.compose(piece.position, piece.rotation, piece.scale);
        mesh.setMatrixAt(piece.index, matrix);
        mesh.setColorAt(piece.index, piece.color);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        piece.changed = false;
      }
    }
  };
}
