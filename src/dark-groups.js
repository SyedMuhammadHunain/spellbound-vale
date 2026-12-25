// The creatures beside the way through the dark forest. Each group sleeps at its place: wolves as a heap of roots,
// ghosts as a dim lantern, the knight as empty armour that kneels. When she comes near they wake, see combat.meet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBody } from './creature-shapes.js';
import { createPiece } from './debris.js';
import { GROUPS, QUIET } from './dark-places.js';
import { groundHeight } from './ground.js';
import { createShapeGeometry } from './shapes.js';
import { looks as plantLooks } from './trees.js';

const TOO_HIGH = 12; // metres: flying above, she wakes nothing
const REACHED = 10; // metres to a quiet place
const FORGOTTEN_AT = 150; // metres: so long as she is further away than this,
const FORGOTTEN_AFTER = 180; // seconds, a beaten group comes back
const ENDS_BEYOND = 9; // metres past the arena she has run away
const ENDS_ABOVE = 16;
const SEEN_TO = 70; // metres: further off nobody is drawn asleep
const TRUNK = 0.5; // metres of a trunk for a tree of size 1
const SUNK = 0.45; // metres the sleeping wolves are in the ground
const DIM = 0.55; // of the light of what sleeps

// Trees and rocks of the arena, as createPack wants its stones: { x, z, r, high }
export function treesNear(sites, { x, z, r }) {
  return sites.filter((site) => Math.hypot(site.x - x, site.z - z) < r + 2)
    .map((site) => ({ x: site.x, z: site.z, r: plantLooks[site.look]?.isStone ? site.reach * 0.7 : TRUNK * site.size, high: site.height }));
}

// One creature as it sleeps, put together from the pieces of its body
function asleep(kind, x, z, facing, parts) {
  const sunk = kind === 'wolf' ? SUNK : 0;
  const creature = { kind, at: new THREE.Vector3(x, groundHeight(x, z), z), up: -sunk, facing, state: kind === 'wolf' ? 'announcing' : 'calm', share: 0.5,
    move: 'cut', announce: 0, age: 0, life: 1, full: 1, shield: 1, lost: new Set() };
  const body = createBody(creature);
  body.update(0);
  const own = new THREE.Matrix4();
  for (const piece of body.pieces) {
    if (kind === 'wolf' && piece.glow) continue;
    if (kind === 'ghost' && piece.bone !== 'lantern') continue;
    if (kind === 'knight' && piece.glow === 'eye') continue;
    const made = createShapeGeometry(piece.shape);
    const geometry = made.index ? made.toNonIndexed() : made;
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'color'].includes(name)) geometry.deleteAttribute(name);
    const { position, color } = geometry.attributes;
    const shown = piece.glow ? piece.color.clone().multiplyScalar(DIM) : piece.color;
    if (!color) geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
    const tint = geometry.attributes.color;
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, tint.getX(i) * shown.r, tint.getY(i) * shown.g, tint.getZ(i) * shown.b);
    geometry.applyMatrix4(own.compose(piece.position, piece.rotation, piece.scale));
    if (kind === 'ghost') geometry.translate(0, -1.2, 0); // the lantern stands on the ground
    parts[piece.glow ? 'glow' : 'solid'].push(geometry);
  }
}

// Where each of a group sleeps and where it looks: round its middle, and clear of the trees
function sleepersOf({ x, z, kinds }, trees) {
  return kinds.map((kind, i) => {
    const out = kinds.length > 1 ? 2.2 : 0;
    let place;
    for (let tries = 0; tries < 40; tries++) {
      const angle = i * 2.3 + tries * 0.45;
      const far = out + Math.floor(tries / 14) * 0.9;
      place = { kind, x: x + Math.cos(angle) * far, z: z + Math.sin(angle) * far, facing: angle + 1 };
      if (trees.every((tree) => Math.hypot(place.x - tree.x, place.z - tree.z) > tree.r + 0.8)) break;
    }
    return place;
  });
}

// What spells meet of a group while it sleeps: nothing that is drawn, and nothing that she walks into.
// Whatever reaches it wakes them.
function sleepingTarget(sleepers, wake) {
  const pieces = sleepers.map(({ x, z }) => {
    const piece = createPiece({ shape: 'glow-ball', position: new THREE.Vector3(x, groundHeight(x, z) + 0.8, z), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', lives: { part: 'sleeper' } });
    piece.radius = 0.8;
    piece.changed = false;
    return piece;
  });
  const center = pieces[0].position;
  const foe = {
    isAlive: true, state: 'sleeping', announce: 0, middle: center,
    keeps() { wake(); return true; },
    hit: wake,
    freeze() { wake(); return []; },
    cut(plane) { if (pieces.some((p) => plane.isCrossed(p.position, 0.8))) wake(); return []; },
    lift() { wake(); return []; },
  };
  return { kind: 'sleeper', center, pieces, site: {}, foe };
}

// What is seen of a group while it sleeps: at most two calls to draw
function sleepingLook(sleepers) {
  const parts = { solid: [], glow: [] };
  for (const { kind, x, z, facing } of sleepers) asleep(kind, x, z, facing, parts);
  const look = new THREE.Group();
  const materials = { solid: new THREE.MeshLambertMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  for (const [name, list] of Object.entries(parts)) {
    if (list.length === 0) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), materials[name]);
    mesh.castShadow = mesh.receiveShadow = name === 'solid';
    look.add(mesh);
  }
  return look;
}

// sites: all trees and rocks (world.plantSites). structures: what spells can hit. isTalking(): somebody is speaking with her.
export function createDarkGroups({ scene, combat, player, sites, structures = [], isTalking = () => false }) {
  const groups = GROUPS.map((own) => {
    const stones = treesNear(sites, own);
    const sleepers = sleepersOf(own, stones);
    const group = { ...own, stones, sleepers, isBeaten: false, isArmed: true, isHit: false, away: 0, look: sleepingLook(sleepers) };
    group.target = sleepingTarget(sleepers, () => { group.isHit = true; });
    return group;
  });
  for (const { look } of groups) scene.add(look);
  function show(group, isAsleep) {
    group.look.visible = isAsleep;
    const at = structures.indexOf(group.target);
    if (isAsleep && at < 0) structures.push(group.target);
    else if (!isAsleep && at >= 0) structures.splice(at, 1);
  }
  let quiet = QUIET[0]; // where she stands up again
  let awake = null;

  function wake(group) {
    const { feet } = player;
    const middle = new THREE.Vector3(group.x, groundHeight(group.x, group.z), group.z);
    const hasBegun = combat.meet({
      // who has hit them from far off has not run away
      place: { middle, radius: group.r, stones: group.stones, endsAt: Math.max(group.r, Math.hypot(feet.x - group.x, feet.z - group.z)) + ENDS_BEYOND, endsAbove: ENDS_ABOVE, tidy() {} },
      kinds: group.sleepers,
      from: new THREE.Vector3(quiet.x, groundHeight(quiet.x, quiet.z), quiet.z),
      onWon() { group.isBeaten = true; },
    });
    if (!hasBegun) return;
    awake = group;
    group.isArmed = false;
    show(group, false);
  }

  return {
    get looks() { return groups.map((group) => group.look); },
    get sleepers() { return groups.map((group) => group.sleepers); },

    update(dt) {
      const { feet } = player;
      quiet = QUIET.find((place) => Math.hypot(place.x - feet.x, place.z - feet.z) < REACHED) ?? quiet;
      if (awake && !combat.fight.isOn && combat.foes.isEmpty) awake = null; // won, lost or run away, and all of it gone
      for (const group of groups) {
        const far = Math.hypot(group.x - feet.x, group.z - feet.z);
        if (group.isBeaten) {
          group.away = far > FORGOTTEN_AT ? group.away + dt : 0;
          if (group.away >= FORGOTTEN_AFTER) Object.assign(group, { isBeaten: false, away: 0 });
        }
        // Who has just been woken sleeps till she has gone and comes anew.
        if (far > group.wakes && group !== awake) group.isArmed = true;
        const mayWake = !group.isBeaten && group !== awake && !combat.fight.isOn && !isTalking() && feet.y - groundHeight(feet.x, feet.z) <= TOO_HIGH;
        if (mayWake && (group.isHit || (group.isArmed && far < group.wakes))) wake(group);
        group.isHit = false;
        show(group, !group.isBeaten && group !== awake && far < SEEN_TO);
      }
    },
  };
}
