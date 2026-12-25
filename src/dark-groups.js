// The creatures beside the way through the dark forest. Each group sleeps at its place: wolves as a heap of roots,
// ghosts as a dim lantern, the knight as empty armour that kneels. When she comes near they wake, see combat.meet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBody } from './creature-shapes.js';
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

// What is seen of a group while it sleeps: at most two calls to draw
function sleepingLook({ x, z, kinds }) {
  const parts = { solid: [], glow: [] };
  kinds.forEach((kind, i) => {
    const angle = i * 2.3;
    const out = kinds.length > 1 ? 2.2 : 0;
    asleep(kind, x + Math.cos(angle) * out, z + Math.sin(angle) * out, angle + 1, parts);
  });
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

// sites: all trees and rocks (world.plantSites). isTalking(): somebody is speaking with her.
export function createDarkGroups({ scene, combat, player, sites, isTalking = () => false }) {
  const groups = GROUPS.map((own) => ({ ...own, stones: null, isBeaten: false, isArmed: true, away: 0, look: sleepingLook(own) }));
  for (const { look } of groups) scene.add(look);
  let quiet = QUIET[0]; // where she stands up again
  let awake = null;

  function wake(group) {
    group.stones ??= treesNear(sites, group);
    const middle = new THREE.Vector3(group.x, groundHeight(group.x, group.z), group.z);
    const hasBegun = combat.meet({
      place: { middle, radius: group.r, stones: group.stones, endsAt: group.r + ENDS_BEYOND, endsAbove: ENDS_ABOVE, tidy() {} },
      kinds: group.kinds,
      from: new THREE.Vector3(quiet.x, groundHeight(quiet.x, quiet.z), quiet.z),
      onWon() { group.isBeaten = true; },
    });
    if (!hasBegun) return;
    awake = group;
    group.isArmed = false;
  }

  return {
    get looks() { return groups.map((group) => group.look); },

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
        const canWake = !group.isBeaten && group.isArmed && !combat.fight.isOn && !isTalking();
        if (canWake && far < group.wakes && feet.y - groundHeight(feet.x, feet.z) <= TOO_HIGH) wake(group);
        group.look.visible = !group.isBeaten && group !== awake && far < SEEN_TO;
      }
    },
  };
}
