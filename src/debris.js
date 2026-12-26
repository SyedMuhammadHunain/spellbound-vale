// Every building and tree is a list of pieces. This file makes them
// break, burn and go back home. physics.js moves what is broken.
import { creak } from './dark-life.js';
import { DARK } from './dark-places.js';
import * as THREE from 'three';
import { drawnScale, matterNumber } from './surface.js';
import { creatureShapes } from './creature-forms.js';
import { createShapeGeometry, materialOf as materialFor } from './shapes.js';
import { LEAN, WIND_WAY } from './storm.js';

const REBUILD_TIME = 0.9;
const BURN_TIME = 4;
const FIRE_REACH = 2.2; // metres to the next piece
const COLLAPSE_BELOW = 0.5; // a layer this empty cannot hold what is above it
const RAIN_QUENCHES = 3; // in rain a piece burns this much faster out,
const RAIN_SPREADS = 0.08; // and this share of the sparks still catches
const HEAL_REACH = 9; // how far from the line of sight heal still finds rubble
const sway = new THREE.Vector3();
const BURSTS = 0.5; // this share of the torn bunches falls apart into single leaves at once, see falling-leaves.js
const BURST_SPEED = 6;
const STILL = new THREE.Vector3();
const CHARCOAL = new THREE.Color('#1d1a19');
const DARK_GLASS = new THREE.Color('#151b26');
const ICE = new THREE.Color('#8fdcf5');
const FREEZES_IN = 0.5; // seconds, and it thaws as fast
const CRACK_SPEED = 16; // metres per second, through the ice of one thing
const CRACK_REACH = 14; // metres
const CRACK_TIME = 0.45; // at most

const FIRST_LIMIT = 256; // pieces of one shape
const FEW = 16; // of a creature; they move all the time, and a short list is sent faster

const random = (size) => (Math.random() - 0.5) * 2 * size;
// How far a blast throws each material
const lightness = (piece) => (piece.leaf ? 1.3 : piece.burns ? 1.15 : 0.8);

// options: shape, position, rotation (Euler), scale, color, layer, burns, leaf, dry (it burns fast, and nothing is left), burnTime,
// matter (what it is made of, see surface.js), isWindow (it shines at night, see foliage.js), moves (while it is whole, see motion.js),
// waves (metres from the pole of its flag), isChimneyTop (see chimney-smoke.js), lives (a door, a shutter, a vine ..., see house-life.js)
// Says what happens to a piece, for its sound, see breaking-sounds.js: 'burns', 'freezes', 'shatters', 'home'
let tell = () => {};
export const onTold = (listener = () => {}) => { tell = listener; };

export function createPiece(options) {
  const home = {
    position: options.position.clone(),
    rotation: new THREE.Quaternion().setFromEuler(options.rotation ?? new THREE.Euler()),
    scale: options.scale.clone(),
    color: new THREE.Color(options.color),
  };
  return {
    matter: typeof options.matter === 'number' ? options.matter : matterNumber(options.matter ?? 'plain', home.position),
    shape: options.isWindow && options.shape !== 'room' ? 'pane' : options.shape,
    isWindow: options.isWindow ?? false,
    layer: options.layer ?? 0,
    burns: options.burns ?? false,
    leaf: options.leaf ?? false,
    dry: options.dry ?? false,
    moves: options.moves ?? false,
    lives: options.lives ?? null,
    waves: options.waves ?? 0,
    isChimneyTop: options.isChimneyTop ?? false,
    burnTime: options.burnTime ?? (options.dry ? 1.6 : BURN_TIME),
    home,
    position: home.position.clone(),
    rotation: home.rotation.clone(),
    scale: home.scale.clone(),
    color: home.color.clone(),
    radius: Math.min(home.scale.x, home.scale.y, home.scale.z) / 2,
    velocity: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    state: 'solid', // solid, joined, loose, resting, held, returning, swallowed (see black-hole.js), gone
    part: null, // see join()
    delay: 0,
    burning: 0,
    black: false, // it burns with black fire: no water and no ice puts it out
    isBursting: false, // a bunch of leaves that falls apart
    charred: false,
    frozen: 0, // seconds left
    frost: 0, // how blue it is, from 0 to 1
    thawed: null, // its colour without the ice
    crackIn: null, // seconds until it bursts
    changed: true,
    body: null, // belongs to physics.js
  };
}

// A window that leaves its wall, or has burnt, shines no more.
export function putOut(piece) {
  if (piece.isWindow) (piece.thawed ?? piece.color).copy(DARK_GLASS);
}

export function loosen(piece, velocity, delay = 0) {
  if (piece.isFixed || isGone(piece)) return;
  putOut(piece);
  piece.state = 'loose';
  piece.isBursting = piece.leaf && !piece.frozen && Math.random() < BURSTS; // a full crown would be too much for the physics
  piece.velocity.copy(velocity);
  piece.spin.set(random(6), random(6), random(6));
  piece.delay = delay;
}

// These pieces move as one body from now on, until something hits it hard.
// It either leans over in a direction, or flies off with a velocity.
export function join(pieces, { direction = null, velocity = null }) {
  const part = { pieces: pieces.filter((piece) => !piece.isFixed && !isGone(piece)), direction, velocity: new THREE.Vector3().copy(velocity ?? { x: 0, y: 0, z: 0 }) };
  for (const piece of part.pieces) {
    piece.state = 'joined';
    putOut(piece);
    piece.part = part;
  }
}

// Drops every layer that has lost too much of the layer below it.
export function collapse(structure, push = new THREE.Vector3()) {
  if (structure.foe) return; // a creature holds itself together, see foes.js
  const layers = [];
  for (const piece of structure.pieces) (layers[piece.layer] ??= []).push(piece);
  const holds = (piece) => !piece.lives?.hangs; // a curtain or a vine carries nothing

  let falling = false;
  for (const layer of layers) {
    if (!layer) continue;
    const solid = layer.filter((p) => p.state === 'solid');
    if (falling) {
      for (const p of solid) {
        const velocity = push.clone().add(new THREE.Vector3(random(1.5), 0, random(1.5)));
        loosen(p, velocity, Math.random() * 0.25);
      }
    } else if (solid.filter(holds).length / layer.filter(holds).length < COLLAPSE_BELOW) {
      falling = true;
    }
  }
}

// How fast a blast pushes somebody who stands at a place. Beyond its radius nothing is felt.
export function pushOf(point, radius, force, place) {
  const push = place.clone().sub(point);
  const distance = push.length();
  if (distance > radius) return push.set(0, 0, 0);
  push.normalize().multiplyScalar(force * (0.35 + 1 - distance / radius));
  push.y += force * 0.2;
  return push;
}

export function explode(structures, point, radius, force, fire) {
  const away = new THREE.Vector3();
  for (const structure of structures) {
    let hit = false;
    for (const piece of structure.pieces) {
      if (piece.state === 'held' || isGone(piece) || (structure.foe && piece.state === 'solid')) continue;
      const distance = piece.position.distanceTo(point);
      if (distance > radius) continue;
      hit = true;
      if (piece.frozen > 0) {
        crack(structure, point);
        continue;
      }
      const strength = 1 - distance / radius;
      away.copy(piece.position).sub(point).normalize().multiplyScalar(force * (0.35 + strength));
      away.y += force * 0.35 * Math.random();
      away.multiplyScalar(lightness(piece));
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
  if (piece.charred || piece.burning > 0 || piece.isFixed || piece.frozen > 0 || isGone(piece)) return;
  if (piece.thawed) melt(piece);
  if (piece.burns) {
    piece.burning = piece.burnTime * (0.7 + Math.random() * 0.6);
    tell('burns', piece);
  } else {
    piece.color.lerp(CHARCOAL, 0.55); // stone only gets sooty
    putOut(piece);
    piece.charred = true;
  }
  piece.changed = true;
}

// Black fire, see black-flame.js. It takes what is wet or frozen too, stone as well, and only heal or time ends it.
export function igniteBlack(piece, seconds) {
  if (piece.isFixed || isGone(piece) || piece.state === 'returning' || (piece.black && piece.burning > 0)) return false;
  if (piece.thawed) melt(piece);
  if (piece.charred && piece.burns) return false; // burnt out already
  piece.burning = seconds;
  piece.black = piece.changed = true;
  tell('burns', piece);
  return true;
}

function updateFire(piece, structure, dt, rain) {
  const { black } = piece;
  const wet = black ? 0 : rain;
  piece.burning -= dt * (1 + (RAIN_QUENCHES - 1) * wet);
  const spreads = black ? 0 : 1 + (RAIN_SPREADS - 1) * wet; // the dragon has taken what it takes
  piece.color.lerp(CHARCOAL, dt * (black && !piece.burns ? 0.14 : 0.9)); // stone only gets sooty
  if (piece.leaf || piece.dry) piece.scale.multiplyScalar(Math.exp(-dt * (piece.dry ? 1.2 : 0.7)));
  const burnsDown = structure.site?.burnsDown;
  const catches = (other) => other.burns && other.position.distanceTo(piece.position) < FIRE_REACH;
  if (burnsDown) {
    if (Math.random() < dt * spreads * (piece.dry ? 4 : 1.2)) {
      const next = structure.pieces.filter((p) => !p.charred && !p.burning && catches(p));
      if (next.length > 0) ignite(next[Math.floor(Math.random() * next.length)]);
    }
  } else if (Math.random() < dt * spreads * 2.5) {
    const other = structure.pieces[Math.floor(Math.random() * structure.pieces.length)];
    if (other !== piece && catches(other)) ignite(other); // itself it would set on fire again in its last moment
  }
  if (piece.burning <= 0) {
    piece.burning = 0;
    piece.black = false;
    piece.charred = true;
    putOut(piece);
    if (piece.leaf || piece.dry) piece.scale.setScalar(0.001);
    if (burnsDown && (piece.burns || !black) && piece.state === 'solid') { // it cannot hold anything any more
      loosen(piece, STILL);
      collapse(structure);
    }
  }
  piece.changed = true;
}

// Fallen fruit does not go back to its tree; new fruit grows there, see fruit.js.
export const isDamaged = (structure) => structure.kind !== 'fruit' && !structure.foe &&
  structure.pieces.some((p) => (p.state !== 'solid' && p.state !== 'returning') || p.charred || p.burning > 0 || p.thawed);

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

// One piece flies back to its place.
export function sendHome(piece) {
  if (piece.state !== 'solid' || piece.charred || piece.burning > 0 || piece.thawed) tell('home', piece);
  piece.from = {
    position: piece.position.clone(),
    rotation: piece.rotation.clone(),
    scale: piece.scale.clone(),
    color: piece.color.clone(),
  };
  piece.state = 'returning';
  piece.isBursting = false;
  piece.progress = -piece.layer * 0.12; // bottom layers go first
  piece.burning = 0;
  piece.black = false;
  piece.charred = false;
  Object.assign(piece, { frozen: 0, frost: 0, thawed: null, crackIn: null });
}

export function rebuild(structure) {
  structure.pieces.forEach(sendHome);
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

// Swallowed or gone: magic has taken it away until it is healed.
export const isGone = ({ state }) => state === 'gone' || state === 'swallowed';

// Ice holds a piece for some seconds: it cannot burn, and breaks at the next hit.
export function freeze(piece, seconds) {
  if (piece.isFixed || isGone(piece) || piece.state === 'returning' || (piece.black && piece.burning > 0)) return;
  if (!(piece.frozen > 0)) tell('freezes', piece);
  piece.burning = 0;
  piece.isBursting = false;
  piece.thawed ??= piece.color.clone();
  piece.frozen = seconds;
}

function melt(piece) {
  piece.color.copy(piece.thawed);
  Object.assign(piece, { frozen: 0, frost: 0, thawed: null, changed: true });
}

// A crack runs from a point through all the ice of this thing.
export function crack(structure, point) {
  for (const piece of structure.pieces) {
    if (!(piece.frozen > 0)) continue;
    const distance = piece.position.distanceTo(point);
    if (distance < CRACK_REACH) piece.crackIn ??= Math.min(CRACK_TIME, distance / CRACK_SPEED);
  }
}

// Takes a piece away. Healing brings it back like one that has burnt.
export function vanish(piece) {
  if (piece.isFixed) return;
  if (piece.frozen > 0) tell('shatters', piece);
  if (piece.thawed) melt(piece);
  putOut(piece);
  Object.assign(piece, { state: 'gone', burning: 0, black: false, crackIn: null, isBursting: false, delay: 0, changed: true });
  piece.velocity.set(0, 0, 0);
  piece.scale.setScalar(0.001);
}

// A boss keeps what he wears until his own rules take it: shattered ice and the purple ball take nothing from him.
// Without this, one ice spell too many would leave nothing of him that a spell can reach.
export function keepWorn(parts = []) {
  for (const { isWorn, piece } of parts) {
    if (!isWorn || piece.state === 'solid') continue;
    Object.assign(piece, { state: 'solid', burning: 0, frozen: 0, frost: 0, thawed: null, crackIn: null, changed: true });
    piece.color.copy(piece.home.color);
    piece.scale.copy(piece.home.scale);
  }
}

// Returns whether it has just burst.
function updateIce(piece, dt) {
  if (piece.crackIn !== null && (piece.crackIn -= dt) <= 0) return true;
  piece.frozen = Math.max(0, piece.frozen - dt);
  const frost = THREE.MathUtils.clamp(piece.frost + (piece.frozen > 0 ? dt : -dt) / FREEZES_IN, 0, 1);
  if (frost === 0 && piece.frozen === 0) melt(piece);
  else if (frost !== piece.frost) {
    piece.frost = frost;
    // Light and dark stay, so that windows and beams can still be told apart.
    const light = piece.thawed.r * 0.3 + piece.thawed.g * 0.55 + piece.thawed.b * 0.15;
    piece.color.copy(ICE).multiplyScalar(piece.isWindow ? 0.45 : 1.05 + 0.9 * Math.min(light, 0.6)).lerpColors(piece.thawed, tone.copy(piece.color), frost);
    piece.changed = true;
  }
  return false;
}
const tone = new THREE.Color();

// rain: how strong it is, from 0 to 1. onShatter(piece, structure) is called for each piece of ice that bursts, before it is gone.
export function updateStructures(structures, dt, rain = 0, onShatter = () => {}) {
  for (const structure of structures) {
    let isShattered = false;
    for (const piece of structure.pieces) {
      if (piece.thawed && updateIce(piece, dt)) {
        onShatter(piece, structure);
        vanish(piece);
        isShattered = true;
      }
      if (piece.state === 'returning') updateReturning(piece, dt);
      if (piece.burning > 0) updateFire(piece, structure, dt, rain);
      if (piece.isBursting && piece.state !== 'held' && piece.scale.x > 0.001) {
        piece.scale.multiplyScalar(Math.exp(-dt * BURST_SPEED));
        if (piece.scale.x < 0.03) piece.scale.setScalar(0.001);
        piece.changed = true;
      }
    }
    if (isShattered) collapse(structure);
  }
}

// How far the wind moves this piece out of its place. This is only drawn; physics does not know.
// storm holds the storm's x and z, and its strength in w; in z the wind of the weather, see storm.js.
export function swayOf(piece, { kind, center }, time, storm) {
  sway.set(0, 0, 0);
  if (piece.state !== 'solid') return sway;
  if (piece.waves) return sway.setZ(Math.sin(time * 5 - piece.waves * 3.5) * 0.11 * piece.waves);
  if (kind !== 'tree') return sway;
  // The great trees of the dark forest are too heavy to swing far, see foliage.js.
  const bend = Math.min(Math.hypot(center.x - DARK.x, center.z - DARK.z) < DARK.r ? 1.2 : 6, Math.max(0, (piece.position.y - center.y) / 6) ** 2);
  sway.x = Math.sin(time * 1.1 + center.x * 0.4 + center.z * 0.3) * 0.16 * bend;
  sway.z = Math.sin(time * 0.8 + center.x) * 0.07 * bend;
  const dx = center.x - storm.x;
  const dz = center.z - storm.y;
  const pull = storm.w * Math.exp(-(dx * dx + dz * dz) / 150) * bend * (1 + 0.3 * Math.sin(time * 9));
  const distance = Math.hypot(dx, dz) + 0.01;
  sway.x += (-dz / distance) * pull;
  sway.z += (dx / distance) * pull;
  const lean = storm.z * Math.min(bend, LEAN.most) * (LEAN.steady + LEAN.swing * (0.5 + 0.5 * Math.sin(time * LEAN.quick + center.x * 0.06 + center.z * 0.05)));
  sway.x += WIND_WAY.x * lean;
  sway.z += WIND_WAY.z * lean;
  if (piece.turns) creak(sway, piece, center, time); // a bough of the dark forest turns after her
  return sway;
}

// Draws all pieces of one shape in a single call, which keeps the game fast.
// materials has one for each kind of shape, see foliage.js.
export function createPieceRenderer(scene, materials) {
  const drawn = {}; // shape name → { mesh, free }
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const shown = new THREE.Color();
  const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);

  function createMesh(geometry, material, limit) {
    makeRoom(geometry, limit);
    const mesh = new THREE.InstancedMesh(geometry, material, limit);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    mesh.count = 0;
    mesh.customDepthMaterial = material.shadow;
    mesh.castShadow = true;
    mesh.receiveShadow = material !== materials.leaves;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }

  // What each piece is made of, one number for each of them
  function makeRoom(geometry, limit) {
    const { inside, matter } = geometry.attributes;
    if (!inside) return; // leaves and windows
    const longer = new THREE.InstancedBufferAttribute(new Float32Array(limit), 1);
    if (matter) longer.array.set(matter.array);
    geometry.setAttribute('matter', longer);
  }

  // A place in the list for one more piece. A full list is replaced by one twice as long.
  function takePlace(shape) {
    const entry = drawn[shape] ??= { mesh: createMesh(createShapeGeometry(shape), materials[materialFor(shape)], creatureShapes[shape] ? FEW : FIRST_LIMIT), free: [] };
    if (entry.free.length > 0) return entry.free.pop();
    const { mesh } = entry;
    if (mesh.count === mesh.instanceMatrix.count) {
      const bigger = createMesh(mesh.geometry, mesh.material, mesh.count * 2);
      bigger.instanceMatrix.needsUpdate = bigger.instanceColor.needsUpdate = true;
      bigger.instanceMatrix.array.set(mesh.instanceMatrix.array);
      bigger.instanceColor.array.set(mesh.instanceColor.array);
      bigger.count = mesh.count;
      scene.remove(mesh);
      mesh.dispose();
      entry.mesh = bigger;
    }
    return entry.mesh.count++;
  }

  return {
    draw(structures, { time, storm }) {
      for (const structure of structures) {
        const isTree = structure.kind === 'tree';
        for (const piece of structure.pieces) {
          if (piece.worn) continue; // drawn with the body that wears it, see raja-shape.js
          if (!piece.changed && !((isTree || piece.waves) && piece.state === 'solid')) continue;
          const isNew = piece.index === undefined;
          piece.index ??= takePlace(piece.shape);
          const { mesh } = drawn[piece.shape];
          const { matter } = mesh.geometry.attributes;
          if (isNew && matter) {
            matter.array[piece.index] = piece.matter;
            matter.needsUpdate = true;
          }
          place.copy(piece.position).addScaledVector(swayOf(piece, structure, time, storm), 1 - piece.frost); // ice stands still
          matrix.compose(place, piece.rotation, drawnScale(piece.scale, piece.leaf, size));
          mesh.visible = true;
          mesh.setMatrixAt(piece.index, matrix);
          mesh.instanceMatrix.needsUpdate = true;
          mesh.getColorAt(piece.index, shown);
          if (isNew || Math.abs(shown.r - piece.color.r) + Math.abs(shown.g - piece.color.g) + Math.abs(shown.b - piece.color.b) > 1e-4) { // most only move
            mesh.setColorAt(piece.index, piece.color);
            mesh.instanceColor.needsUpdate = true;
          }
          piece.changed = false;
        }
      }
    },

    // These pieces are gone, or drawn by somebody else now.
    forget({ pieces }) {
      for (const piece of pieces) {
        if (piece.index === undefined) continue;
        const { mesh, free } = drawn[piece.shape];
        mesh.setMatrixAt(piece.index, nowhere);
        mesh.instanceMatrix.needsUpdate = true;
        free.push(piece.index);
        mesh.visible = free.length < mesh.count; // an empty list costs a call for each shadow, too
        piece.index = undefined;
        piece.changed = true;
      }
    },
  };
}
