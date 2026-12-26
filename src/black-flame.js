// Black flame: a dragon of black and purple fire leaves the wand, winds round what stands in its way, and
// leaves fire that neither water nor ice puts out. Its picture is in black-flame-view.js.
import * as THREE from 'three';
import { collapse, igniteBlack, isGone, loosen } from './debris.js';
import { groundHeight, waterAt, waterHeight } from './ground.js';

export const LONG = 40; // metres of its way ahead; what it winds round comes on top
export const BODY = 19; // metres from its head to its tail
export const SPACING = 0.5; // metres between the places of its way
const SPEED = 18; // metres per second
export const LASTS = 12; // seconds of black fire
const BURNS_EVERY = 0.7; // metres of its way
const REACH = 3; // metres from its head
const MOST_BURNING = 450; // pieces; more would slow the game
const COILS = 2; // things it winds round on one way
const TURN = 3 * Math.PI; // round each: it comes from her side and leaves at the far one
const LOW = 1.7; // metres over the land
const HIGH = 12;
const TRAIL_EVERY = 1.3; // metres between the fires it leaves on the ground
const MOST_TRAIL = 50;
const LIGHTS = 0.04; // a thing with fewer cubic metres than this is torn loose
const CREEPS = 2.6; // metres: so far it takes hold of the next piece
const CREEP = 0.6; // tries a second for each piece that burns

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const random = (size) => (Math.random() - 0.5) * 2 * size;

// The places of its way, SPACING apart. from: the tip of the wand. aim: where she looks.
// obstacles: [{ x, z, half, top }] — the middle of a thing, its half width, and the height of its highest point.
export function dragonPath(from, aim, obstacles = [], floorAt = groundHeight) {
  const ahead = new THREE.Vector3(aim.x, 0, aim.z);
  if (ahead.lengthSq() < 1e-6) ahead.set(0, 0, -1);
  ahead.normalize();
  const aside = new THREE.Vector3(-ahead.z, 0, ahead.x);
  const slope = clamp(aim.y / Math.max(0.2, Math.hypot(aim.x, aim.z)), -0.35, 0.5);
  const points = [from.clone()];
  // Where it flies when nothing is in its way: in a long wave
  function base(far) {
    const open = smoothstep(far, 1, 7);
    // First out to her left and back again, so that she sees it from the side, all of its length
    const sweep = -3 * Math.sin(Math.PI * clamp(far / 16, 0, 1)); // no wider, or it misses what she aims at
    const point = from.clone().addScaledVector(ahead, far).addScaledVector(aside, sweep + Math.sin(far * 0.3) * 1.6 * open);
    const floor = floorAt(point.x, point.z);
    point.y = lerp(from.y, clamp(from.y + slope * far, floor + LOW + 1.4, floor + HIGH), smoothstep(far, 0, 7)) + Math.sin(far * 0.45 + 2) * 0.8 * open;
    point.y = Math.max(point.y, floor + 1);
    return point;
  }

  let far = 2;
  let coils = 0;
  const along = ({ x, z }) => (x - from.x) * ahead.x + (z - from.z) * ahead.z;
  for (const thing of [...obstacles].sort((a, b) => along(a) - along(b))) {
    const at = along(thing);
    const off = (thing.x - from.x) * aside.x + (thing.z - from.z) * aside.z;
    const radius = clamp(thing.half + 1.1, 2, 6);
    if (coils >= COILS || at - radius < far || at > LONG - 2 || Math.abs(off) > thing.half + 3) continue;
    for (; far < at - radius - 1.5; far += 2) points.push(base(far));
    const inwards = base(at - radius);
    const floor = floorAt(thing.x, thing.z);
    const bottom = clamp(inwards.y, floor + 1, floor + LOW + 0.5);
    const top = clamp(thing.top, bottom + 1.2, floor + HIGH);
    const start = Math.atan2(-ahead.z, -ahead.x); // the side towards her
    const way = off > 0 ? 1 : -1;
    for (let share = 0; share <= 1.0001; share += 0.35 / TURN) {
      const angle = start + way * TURN * share;
      const wide = radius * (1 - 0.12 * share);
      points.push(new THREE.Vector3(thing.x + Math.cos(angle) * wide, lerp(bottom, top, smoothstep(share, 0, 1)), thing.z + Math.sin(angle) * wide));
    }
    far = at + radius + 3;
    coils += 1;
  }
  for (; far < LONG; far += 2) points.push(base(far));

  // At the end it rears up into the sky.
  const end = base(Math.max(LONG, far));
  points.push(end);
  for (const [on, up, side] of [[3, 1, 0.8], [5.5, 3.2, 1.4], [6.5, 6.2, 0.4], [5.5, 9, -1]]) {
    points.push(end.clone().addScaledVector(ahead, on).addScaledVector(aside, side).setY(end.y + up));
  }
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  curve.arcLengthDivisions = points.length * 12;
  const places = curve.getSpacedPoints(Math.ceil(curve.getLength() / SPACING));
  for (const place of places) place.y = Math.max(place.y, floorAt(place.x, place.z) + 0.8);
  return places;
}

// The place on the way after so many metres, written into `to`
export function alongPath(path, metres, to = new THREE.Vector3()) {
  const at = clamp(metres / SPACING, 0, path.length - 1);
  const n = Math.min(Math.floor(at), path.length - 2);
  return to.lerpVectors(path[n], path[n + 1], at - n);
}

// What is wide and high enough that a dragon winds round it
function obstacleOf(structure) {
  const { center, pieces, kind } = structure;
  if (kind === 'fruit') return null;
  let half = 0;
  let top = -Infinity;
  let count = 0;
  for (const { state, position, scale } of pieces) {
    if (state !== 'solid') continue;
    count += 1;
    half = Math.max(half, Math.hypot(position.x - center.x, position.z - center.z) + Math.min(scale.x, scale.z) / 2);
    top = Math.max(top, position.y + scale.y / 2);
  }
  return count > 3 && top - groundHeight(center.x, center.z) > 1.4 ? { x: center.x, z: center.z, half: Math.min(half, 6), top } : null;
}

const isLight = (piece, structure) => structure.site?.isLight || piece.leaf || piece.dry || piece.scale.x * piece.scale.y * piece.scale.z < LIGHTS;

// tell(point, radius): what is near is afraid or bursts.
export function createBlackFlame({ camera, aimStart, world, effects, tell = () => {}, onCatch = () => {} }) {
  const { structures, sleepers } = world;
  let dragon = null; // { path, length, s, age, nextBurn, nextTrail, touched }
  const burning = new Map(); // pieces with black fire → the thing they are part of
  let trail = []; // { at, left }: fires on the ground
  let due = 0;
  let creepDue = 0;
  let isShown = false;
  let trailDue = 0;
  const look = new THREE.Vector3();
  const head = new THREE.Vector3();
  const place = new THREE.Vector3();
  const push = new THREE.Vector3();

  function burnPieces(structure) {
    let isTorn = false;
    for (const piece of structure.pieces) {
      if (piece.isFixed || piece.state === 'held' || piece.state === 'returning' || isGone(piece)) continue;
      const wide = Math.max(piece.scale.x, piece.scale.y, piece.scale.z) * 0.4;
      if (piece.position.distanceTo(head) - wide > REACH) continue;
      if (piece.state === 'solid' && isLight(piece, structure)) {
        push.subVectors(piece.position, head).setY(0).setLength(3).addScaledVector(look, 4);
        push.y = 3 + Math.random() * 3;
        loosen(piece, push);
        isTorn = true;
      }
      if (burning.size < MOST_BURNING && igniteBlack(piece, LASTS * (0.9 + Math.random() * 0.2))) {
        burning.set(piece, structure);
        onCatch(piece.position);
      }
    }
    if (isTorn) collapse(structure);
  }

  // Each foe is hit once on a way, in its own manner, see creatures.js.
  function hitFoe(structure) {
    const { foe } = structure;
    if (!foe.isAlive || dragon.touched.has(foe) || foe.middle.distanceTo(head) > REACH + 1.4) return;
    dragon.touched.add(foe);
    foe.hit(head.clone(), 'flame');
    onCatch(head);
    for (const piece of structure.pieces) {
      if (!(piece.burning > 0)) continue;
      piece.black = true;
      burning.set(piece, structure);
    }
  }

  function burn() {
    sleepers.wakeNear(head, REACH + 0.5);
    tell(head, 2.5);
    for (const structure of [...structures]) {
      if (structure.center.distanceTo(head) > 30) continue;
      if (structure.foe) hitFoe(structure);
      else burnPieces(structure);
    }
    const floor = groundHeight(head.x, head.z);
    const water = waterAt(head.x, head.z);
    if (head.y - floor > 3.5 || (water && floor < waterHeight(water))) return;
    place.set(head.x, floor, head.z);
    world.burnPlants(place, 1.4);
    if (dragon.s < dragon.nextTrail) return;
    dragon.nextTrail = dragon.s + TRAIL_EVERY;
    trail.push({ at: place.clone(), left: LASTS });
    if (trail.length > MOST_TRAIL) trail.shift();
  }

  function fly(dt) {
    const { path, length } = dragon;
    dragon.age += dt;
    const before = dragon.s;
    dragon.s = before + SPEED * dt;
    while (dragon.nextBurn <= Math.min(dragon.s, length)) {
      alongPath(path, dragon.nextBurn, head);
      look.subVectors(alongPath(path, dragon.nextBurn + 0.6, place), head).normalize();
      burn();
      dragon.nextBurn += BURNS_EVERY;
    }
    alongPath(path, Math.min(dragon.s, length), head);
    if (dragon.s <= length) effects.light(head, '#a04dff', 45, 0.5);
    else if (before <= length) {
      // It bursts in the sky.
      for (let i = 0; i < 90; i++) {
        push.set(random(1), random(1), random(1)).setLength(3 + Math.random() * 7);
        effects.darkFlame(head, 0.5 + Math.random() * 0.8, 0.5 + Math.random() * 0.7, push);
      }
      effects.light(head, '#c87aff', 90, 0.5);
    }
    if (dragon.s - BODY > length) dragon = null;
  }

  // It climbs over what it has taken hold of. What catches so ends with the one it came from.
  function creep(list, dt) {
    for (creepDue = Math.min(creepDue + dt * list.length * CREEP, 40); creepDue >= 1; creepDue--) {
      const [piece, structure] = list[Math.floor(Math.random() * list.length)];
      if (structure.foe || piece.burning < 4 || burning.size >= MOST_BURNING) continue;
      for (let tries = 0; tries < 8; tries++) {
        const next = structure.pieces[Math.floor(Math.random() * structure.pieces.length)];
        if (next.black || next.charred || next.position.distanceTo(piece.position) > CREEPS || !igniteBlack(next, piece.burning)) continue;
        burning.set(next, structure);
        break;
      }
    }
  }

  function flames(dt) {
    for (const piece of burning.keys()) {
      if (!piece.black || !(piece.burning > 0) || isGone(piece)) burning.delete(piece);
    }
    if (burning.size > 0) {
      const list = [...burning];
      creep(list, dt);
      for (due = Math.min(due + dt * Math.min(330, 12 + burning.size * 3), 40); due >= 1; due--) {
        const [{ position, radius }] = list[Math.floor(Math.random() * list.length)];
        place.set(position.x + random(radius + 0.3), position.y + random(radius), position.z + random(radius + 0.3));
        effects.darkFlame(place, clamp(0.45 + radius * 0.8, 0.45, 1) * (0.7 + Math.random() * 0.6), 0.5 + Math.random() * 0.5);
      }
    }
    for (const fire of trail) fire.left -= dt;
    trail = trail.filter((fire) => fire.left > 0);
    for (trailDue = Math.min(trailDue + dt * trail.length * 3.5, 20); trailDue >= 1 && trail.length > 0; trailDue--) {
      const { at, left } = trail[Math.floor(Math.random() * trail.length)];
      place.set(at.x + random(0.9), at.y + 0.15, at.z + random(0.9));
      effects.darkFlame(place, (0.3 + Math.random() * 0.35) * Math.min(1, left / 2), 0.4 + Math.random() * 0.5);
    }
  }

  return {
    get dragons() { return { flying: dragon, burning: burning.size, ground: trail.length }; },

    // Its head while it flies, and the fire it leaves, for their loops
    get heardNow() {
      const list = [];
      if (dragon) {
        const { path, length, s } = dragon;
        list.push({ key: dragon, spell: 'flame', kind: 'fly', at: alongPath(path, Math.min(s, length)), loud: 1 - clamp((s - length) / BODY, 0, 1) });
      }
      const at = burning.keys().next().value?.position ?? trail[0]?.at;
      if (at) list.push({ key: burning, spell: 'flame', kind: 'loop', at, loud: Math.min(1, 0.4 + (burning.size + trail.length) / 60) });
      return list;
    },

    // from: the tip of her wand
    cast(from) {
      camera.getWorldDirection(look);
      // Where she aims, seen from the tip of the wand
      const target = aimStart(new THREE.Vector3()).addScaledVector(look, LONG * 0.6).sub(from);
      const near = [...structures, ...sleepers.asleepNear(place.copy(from).addScaledVector(look, LONG / 2), LONG / 2)];
      const path = dragonPath(from, target, near.map(obstacleOf).filter(Boolean));
      dragon = { path, length: (path.length - 1) * SPACING, s: 0, age: 0, nextBurn: 1.5, nextTrail: 3, touched: new Set() };
    },

    // dt: seconds of drawn magic. worldDt: of the world, in which the fires burn
    update(dt, worldDt) {
      if (dragon) fly(dt);
      if (burning.size > 0 || trail.length > 0) flames(worldDt);
      if (dragon || isShown) effects.showDragon(dragon); // and once more, when it is gone
      isShown = Boolean(dragon);
    },
  };
}
