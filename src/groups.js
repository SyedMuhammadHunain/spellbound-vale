// A region's own kinds of creatures, and groups of them that sleep at their places till she comes near.
//
// A kind is one plain object, registered once with registerKind(kind). Then combat.meet knows it like a wolf:
//
//   registerKind({
//     id: 'yeti',
//     // rules (all have a default but life, attacks and answers; see the built-in KINDS in creatures.js)
//     life: 90, pace: 3, near: 4, wide: 0.9, from: 9,     // metres a second; how close it likes to be; half width
//     half: 1.1,                                          // metres from its feet to its middle
//     heavy: false,                                       // true: as the stone giant (not lifted or swept, topples)
//     // attacks: at least one, each announced for 0.5 s or more. It takes one whose range holds her.
//     attacks: {
//       swipe: { announces: 0.9, lasts: 0.6, rests: 1.4, waits: [1, 2.5], life: 18, range: [0, 6],
//         strikesAt: 0.5, ahead: 1.2, reach: 1.6 },       // it strikes there by itself; or give your own:
//       // begin(creature, her, tools) {}, during(creature, dt, her, tools) {}
//       //   tools: strike({ at, reach, life }), move(dx, dz), look(dt, x, z), floorAt(x, z),
//       //          ring(at, { up, far, life }) a slam ring, bolt(at, velocity, life) a ball that flies at her
//     },
//     // all ten spells, as in ANSWERS of creatures.js
//     answers: { fireball: { does: 'its fur catches', life: 30, burns: 3, stuns: 0.4, breaks: 3 }, ...nine more },
//     // the body, one of the two:
//     shape: {                                            // pieces on bones, like the built-in creatures
//       bones: { body: [null, 0, 1.1, 0], head: ['body', 0, 0.6, -0.2] },     // [parent, x, y, z]; it looks along -z
//       parts: [part('body', 'box', [0, 0, 0], [0, 0, 0], [0.8, 1, 0.6], '#e8f0ff', { core: true }), ...],
//       pose(creature, { set, lift, time, speed }) { set('head', creature.announce * 0.5, 0, 0); },
//       eyes: ['#9fd8ff', '#ff5a5a'],                     // of parts with glow: 'eye', calm and before it attacks
//     },
//     // body(creature) { return myBody; }                // or a body of its own, e.g. createActorBody of actor-body.js
//     //   (its asleep: { look(x, z, facing) → Object3D } says what is seen while it sleeps; left out: nothing)
//     // asleep: { state: 'calm', sunk: 0, keep: (piece) => true },  // or asleep: { look(x, z, facing) → Object3D }
//   });
//
// Own shapes of pieces: addForm(name, geometry) with a geometry in metres round its bone, then part(bone, name, ...).
// Names that begin with 'glow-' shine.
//
// Creatures on a floor that is not the land: place.floorAt(x, z) of combat.meet. createGroups passes its own floorAt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addForm as addCreatureForm } from './creature-forms.js';
import { addPlan, asleepOf, createBody, hasParts } from './creature-shapes.js';
import { addKind } from './creatures.js';
import { treesNear } from './dark-groups.js';
import { createPiece } from './debris.js';
import { groundHeight } from './ground.js';
import { addShape, createShapeGeometry } from './shapes.js';

export { part } from './creature-shapes.js';

export function addForm(name, geometry, options) {
  const { geometry: made } = addCreatureForm(name, geometry, options);
  addShape(name, () => made.clone());
}

export function registerKind({ id, shape, body, asleep = {}, ...rules }) {
  if (!shape && !body) throw new Error(`${id}: a kind needs a shape or a body`);
  addKind(id, rules);
  addPlan(id, shape ? { middle: rules.half ?? 1, ...shape } : { make: body }, asleep);
}

const TOO_HIGH = 12; // metres: flying above, she wakes nothing
const FORGOTTEN_AT = 150; // metres: so long as she is further away than this,
const FORGOTTEN_AFTER = 180; // seconds, a beaten group comes back
const ENDS_BEYOND = 9; // metres past the arena she has run away
const ENDS_ABOVE = 16;
const SEEN_TO = 70; // metres: further off nobody is drawn asleep
const REACHED = 10; // metres to a quiet place
const DIM = 0.55; // of the light of what sleeps

// One creature as it sleeps, put together from the pieces of its body
function sleeper(sleeping, { kind, x, z, facing }, floorAt, parts, group) {
  if (sleeping.look) {
    const look = sleeping.look(x, z, facing);
    look.position.set(x, floorAt(x, z), z);
    group.add(look);
    return;
  }
  if (!hasParts(kind)) return; // a body of its own says how it sleeps, with asleep.look
  const creature = { kind, at: new THREE.Vector3(x, floorAt(x, z), z), up: -(sleeping.sunk ?? 0), facing, state: sleeping.state ?? 'calm',
    share: 0.5, move: 'cut', announce: 0, age: 0, life: 1, full: 1, shield: 1, lost: new Set() };
  const body = createBody(creature);
  body.update(0);
  const own = new THREE.Matrix4();
  for (const piece of body.pieces) {
    if (piece.glow === 'eye' || (sleeping.keep && !sleeping.keep(piece))) continue;
    const made = createShapeGeometry(piece.shape);
    const geometry = made.index ? made.toNonIndexed() : made;
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'color'].includes(name)) geometry.deleteAttribute(name);
    const { position } = geometry.attributes;
    const shown = piece.glow ? piece.color.clone().multiplyScalar(DIM) : piece.color;
    if (!geometry.attributes.color) geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
    const tint = geometry.attributes.color;
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, tint.getX(i) * shown.r, tint.getY(i) * shown.g, tint.getZ(i) * shown.b);
    geometry.applyMatrix4(own.compose(piece.position, piece.rotation, piece.scale));
    parts[piece.glow ? 'glow' : 'solid'].push(geometry);
  }
}

// Where each of a group sleeps and where it looks: round its middle, and clear of the trees
function placesOf({ x, z, kinds }, trees) {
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
function sleepingTarget(sleepers, floorAt, wake) {
  const pieces = sleepers.map(({ x, z }) => {
    const piece = createPiece({ shape: 'glow-ball', position: new THREE.Vector3(x, floorAt(x, z) + 0.8, z), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', lives: { part: 'sleeper' } });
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

// The sleeping looks of those made of pieces become two calls to draw.
function lookOf(sleepers, floorAt) {
  const parts = { solid: [], glow: [] };
  const look = new THREE.Group();
  for (const one of sleepers) sleeper(asleepOf(one.kind), one, floorAt, parts, look);
  const materials = { solid: new THREE.MeshLambertMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  const merged = [];
  for (const [name, list] of Object.entries(parts)) {
    if (list.length === 0) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), materials[name]);
    mesh.castShadow = mesh.receiveShadow = name === 'solid';
    look.add(mesh);
    merged.push(mesh);
  }
  return { look, dispose() { for (const mesh of merged) mesh.geometry.dispose(); for (const one of Object.values(materials)) one.dispose(); } };
}

// groups: [{ x, z, r, wakes, kinds: ['yeti', 'yeti'] }]: middle and radius of the fight, and how near wakes them.
// quiet: places [{ x, z }] where she stands up after falling; left out: where she came from.
// sites: all trees and rocks (world.plantSites). structures: what spells can hit (world.structures).
// floorAt: what they stand on. isTalking(): somebody is speaking with her. onWon(group).
export function createGroups({ scene, combat, player, groups, quiet = [], sites = [], structures = [], floorAt = groundHeight, isTalking = () => false, onWon = () => {} }) {
  const list = groups.map((own) => {
    const stones = own.stones ?? treesNear(sites, own); // stones: what the group's arena has of its own
    const sleepers = placesOf(own, stones);
    const group = { ...own, stones, sleepers, isBeaten: false, isArmed: true, isHit: false, away: 0, ...lookOf(sleepers, floorAt) };
    group.target = sleepingTarget(sleepers, floorAt, () => { group.isHit = true; });
    scene.add(group.look);
    return group;
  });
  function show(group, isAsleep) {
    group.look.visible = isAsleep;
    const at = structures.indexOf(group.target);
    if (isAsleep && at < 0) structures.push(group.target);
    else if (!isAsleep && at >= 0) structures.splice(at, 1);
  }
  let stands = quiet[0] ?? null;
  let awake = null;

  function wake(group) {
    const { feet } = player;
    const middle = new THREE.Vector3(group.x, floorAt(group.x, group.z), group.z);
    const from = stands ? new THREE.Vector3(stands.x, floorAt(stands.x, stands.z), stands.z) : feet.clone();
    const hasBegun = combat.meet({
      // who has hit them from far off has not run away
      place: { middle, radius: group.r, stones: group.stones, endsAt: Math.max(group.r, Math.hypot(feet.x - group.x, feet.z - group.z)) + ENDS_BEYOND, endsAbove: ENDS_ABOVE, floorAt, tidy() {} },
      kinds: group.sleepers,
      from,
      onWon() { group.isBeaten = true; onWon(group); },
    });
    if (!hasBegun) return;
    awake = group;
    group.isArmed = false;
    show(group, false);
  }

  return {
    get looks() { return list.map((group) => group.look); },
    get sleepers() { return list.map((group) => group.sleepers); },

    update(dt) {
      const { feet } = player;
      stands = quiet.find((place) => Math.hypot(place.x - feet.x, place.z - feet.z) < REACHED) ?? stands;
      if (awake && !combat.fight.isOn && combat.foes.isEmpty) awake = null; // won, lost or run away, and all of it gone
      for (const group of list) {
        const far = Math.hypot(group.x - feet.x, group.z - feet.z);
        if (group.isBeaten) {
          group.away = far > FORGOTTEN_AT ? group.away + dt : 0;
          if (group.away >= FORGOTTEN_AFTER) Object.assign(group, { isBeaten: false, away: 0 });
        }
        // Who has just been woken sleeps till she has gone and comes anew.
        if (far > group.wakes && group !== awake) group.isArmed = true;
        const mayWake = !group.isBeaten && group !== awake && !combat.fight.isOn && !isTalking() && Math.abs(feet.y - floorAt(feet.x, feet.z)) <= TOO_HIGH; // nor from far below a floor in the air
        if (mayWake && (group.isHit || (group.isArmed && far < group.wakes))) wake(group);
        group.isHit = false;
        show(group, !group.isBeaten && group !== awake && far < SEEN_TO);
      }
    },

    // When the region is put away
    dispose() {
      for (const group of list) {
        show(group, false);
        scene.remove(group.look);
        group.dispose();
      }
    },
  };
}
