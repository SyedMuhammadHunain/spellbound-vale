// Walking on a body that moves. Pure: only places.
// A deck is a flat strip that one can stand on: { id, a, b, half }: the two ends of its middle line, and half its width.
// Where she stands is kept as a share along it and metres across it, so she goes wherever the deck goes.
import * as THREE from 'three';
import { PLATEAU } from './stone-giant-shape.js';

export const SLIDES_FROM = 40; // degrees; steeper than this she slides down,
export const HOLDS_NOBODY = 65; // and steeper than this it is no floor
const SLIDE = 7; // metres a second on the steepest
const STEP_UP = 0.7; // metres
const STEP_DOWN = 1.1;
const RADIUS = 0.45; // of her, against his sides

const v = (x, y, z) => new THREE.Vector3(x, y, z);

// How thick a limb is, seen from above, at its two ends
const RAMPS = {
  upperArm: { from: 'shoulder', to: 'elbow', thick: [3.2, 2.6], half: 2.2 },
  forearm: { from: 'elbow', to: 'wrist', thick: [2.6, 2.9], half: 2.2 },
  thigh: { from: 'hip', to: 'knee', thick: [3.6, 3], half: 2.4 },
  shin: { from: 'knee', to: 'ankle', thick: [3, 2.8], half: 2 },
};
const HAND_REACH = 8.5; // metres from the wrist to where the fingers touch the ground
// Level places on top of him. on: the part, at: in its frame
const LEVELS = {
  plateau: PLATEAU,
  shoulderL: { on: 'chest', at: [-9, 7.6, 0], wide: 6.5, deep: 6.5 },
  shoulderR: { on: 'chest', at: [9, 7.6, 0], wide: 6.5, deep: 6.5 },
  head: { on: 'head', at: [0, 5, 0.6], wide: 5, deep: 5 },
};
const BRIDGES = [['plateau', 'shoulderR', 2.2], ['plateau', 'shoulderL', 2.2], ['shoulderL', 'shoulderR', 2]];
// The goat path up the sleeping hill, in his frame. The last step is the garden.
export const PATH = [[21, 0, 23], [20, 6, 9], [16.5, 12, -3]];
export const PATH_HALF = 2;

const deck = (into, id) => {
  let found = into.byId.get(id);
  if (!found) {
    found = { id, a: v(0, 0, 0), b: v(0, 0, 0), half: 1, isOn: false };
    into.byId.set(id, found);
  }
  found.isOn = true;
  return found;
};

// A strip reaches a little past its joint, so that no gap is left where a limb bends.
function lengthen({ a, b }, by) {
  const way = b.clone().sub(a).setLength(by);
  a.sub(way);
  b.add(way);
}

// The top of a round limb: straight up from its line, as far as it is thick.
function topOf(from, to, joint, thick, out) {
  const way = to.clone().sub(from).normalize();
  const up = v(0, 1, 0).addScaledVector(way, -way.y);
  if (up.lengthSq() < 0.01) return out.copy(joint);
  return out.copy(joint).addScaledVector(up.normalize(), thick);
}

// pose: what solve() of stone-giant-pose.js returns. root: from his frame into the world. facing: his yaw.
// isAsleep: whether the goat path is there. gone: Set of parts that have broken off.
// into: kept from picture to picture. Returns the decks that are there now.
export function decksOf({ pose, root, facing, isAsleep = false, gone = new Set() }, into = { byId: new Map(), list: [] }) {
  for (const one of into.byId.values()) one.isOn = false;
  const { joints, parts } = pose;
  const world = (p) => p.applyMatrix4(root);
  const ahead = v(-Math.sin(facing), 0, -Math.cos(facing));
  const middles = {};
  for (const [name, { on, at, wide, deep }] of Object.entries(LEVELS)) {
    const middle = world(v(...at).applyMatrix4(parts[on].matrix));
    middles[name] = middle;
    const one = deck(into, name);
    one.a.copy(middle).addScaledVector(ahead, -deep / 2);
    one.b.copy(middle).addScaledVector(ahead, deep / 2);
    one.half = wide / 2;
  }
  for (const [from, to, half] of BRIDGES) {
    const one = deck(into, `${from}-${to}`);
    one.a.copy(middles[from]);
    one.b.copy(middles[to]);
    one.half = half;
  }
  for (const s of ['L', 'R']) {
    for (const [name, { from, to, thick, half }] of Object.entries(RAMPS)) {
      if (gone.has(`${name}${s}`)) continue;
      const [j, k] = [joints[`${from}${s}`], joints[`${to}${s}`]];
      const one = deck(into, `${name}${s}`);
      world(topOf(j, k, j, thick[0], one.a));
      world(topOf(j, k, k, thick[1], one.b));
      lengthen(one, 1.2);
      one.half = half;
    }
    // His hand lies before the forearm, and its fingers are a step onto it.
    if (gone.has(`hand${s}`)) continue;
    const wrist = joints[`wrist${s}`];
    if (wrist.y < 4.5) {
      const elbow = joints[`elbow${s}`];
      const out = wrist.clone().sub(elbow).setY(0).normalize();
      const one = deck(into, `hand${s}`);
      topOf(elbow, wrist, wrist, RAMPS.forearm.thick[1], one.a);
      one.b.copy(wrist).addScaledVector(out, HAND_REACH).setY(0);
      world(one.a);
      world(one.b);
      one.half = 2.2;
    }
    const foot = parts[`foot${s}`];
    if (gone.has(`foot${s}`)) continue;
    const one = deck(into, `foot${s}`);
    world(one.a.set(0, 1.9, 3).applyMatrix4(foot.matrix));
    world(one.b.set(0, 1.9, -4).applyMatrix4(foot.matrix));
    one.half = 2.6;
  }
  // His back, when he is bent so far that one can walk on it
  const back = deck(into, 'back');
  world(back.a.set(0, -6, 7).applyMatrix4(parts.chest.matrix));
  world(back.b.set(0, 4, 8).applyMatrix4(parts.chest.matrix));
  back.half = 4;
  if (isAsleep) {
    const points = [...PATH.map((p) => world(v(...p))), middles.plateau];
    for (let i = 0; i + 1 < points.length; i++) {
      const one = deck(into, `path${i}`);
      one.a.copy(points[i]);
      one.b.copy(points[i + 1]);
      one.half = PATH_HALF;
    }
  }
  into.list.length = 0;
  for (const one of into.byId.values()) if (one.isOn && slopeOf(one) <= HOLDS_NOBODY) into.list.push(one);
  return into;
}

export function slopeOf({ a, b }) {
  return (Math.atan2(Math.abs(b.y - a.y), Math.hypot(b.x - a.x, b.z - a.z)) * 180) / Math.PI;
}

// The place on a deck: share along it, across metres to its side
export function placeOn({ a, b }, share, across, out = v(0, 0, 0)) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = Math.hypot(dx, dz) || 1;
  return out.set(a.x + dx * share - (dz / long) * across, a.y + (b.y - a.y) * share, a.z + dz * share + (dx / long) * across);
}

// Where (x, z) lies on a deck: { share, across, y }, or null beside it
export function seenOn({ a, b, half }, x, z) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = dx * dx + dz * dz;
  if (long < 1e-4) return null;
  const share = ((x - a.x) * dx + (z - a.z) * dz) / long;
  const across = ((z - a.z) * dx - (x - a.x) * dz) / Math.sqrt(long);
  return share < 0 || share > 1 || Math.abs(across) > half ? null : { share, across, y: a.y + (b.y - a.y) * share };
}

// The highest deck at (x, z) whose top is between low and high
function deckAt(list, x, z, low, high) {
  let best = null;
  for (const one of list) {
    const on = seenOn(one, x, z);
    if (on && on.y >= low && on.y <= high && (!best || on.y > best.y)) best = { deck: one, ...on };
  }
  return best;
}

// Keeps her on him. decks(): the decks as they are now.
export function createRider(decks) {
  let on = null; // { id, share, across }
  const base = v(0, 0, 0);
  const rider = {
    get isOn() { return on !== null; },
    get deck() { return on?.id ?? null; },
    drop() { on = null; },
    // She stands on a deck and wants to go dx, dz. Returns how she moves this picture, or null when nothing carries her.
    carry(feet, dx, dz, dt) {
      if (!on) return null;
      const under = decks().find((d) => d.id === on.id);
      if (!under) {
        on = null;
        return null;
      }
      placeOn(under, on.share, on.across, base);
      let [x, z] = [base.x + dx, base.z + dz];
      const steep = slopeOf(under);
      if (steep > SLIDES_FROM) {
        const slide = (SLIDE * dt * (steep - SLIDES_FROM)) / (HOLDS_NOBODY - SLIDES_FROM) + 2 * dt;
        const down = under.a.y < under.b.y ? v(under.a.x - under.b.x, 0, under.a.z - under.b.z) : v(under.b.x - under.a.x, 0, under.b.z - under.a.z);
        down.normalize();
        x += down.x * slide;
        z += down.z * slide;
      }
      const next = deckAt(decks(), x, z, base.y - STEP_DOWN, base.y + STEP_UP);
      if (!next) {
        on = null;
        return v(x - feet.x, base.y - feet.y, z - feet.z);
      }
      on = { id: next.deck.id, share: next.share, across: next.across };
      return v(x - feet.x, next.y - feet.y, z - feet.z);
    },
    // She has moved from before (her height) to feet. Returns how much she has to be lifted onto a deck, or null.
    land(feet, before = feet.y) {
      const found = deckAt(decks(), feet.x, feet.z, feet.y - 0.05, Math.max(before, feet.y) + STEP_UP);
      if (!found) return null;
      on = { id: found.deck.id, share: found.share, across: found.across };
      return found.y - feet.y;
    },
  };
  return rider;
}

// His sides stop her and the camera. shapes: [{ a, b, r }]: round limbs from a to b.
// As thick as the stones on him are, so that no eye gets into them
const SOLID = [['hips', 'neck', 7.2, 'trunk'], ['hipL', 'kneeL', 4.2], ['kneeL', 'ankleL', 4.2], ['hipR', 'kneeR', 4.2], ['kneeR', 'ankleR', 4.2],
  ['shoulderL', 'elbowL', 3.4], ['elbowL', 'wristL', 3.4], ['shoulderR', 'elbowR', 3.4], ['elbowR', 'wristR', 3.4]];
export function shapesOf({ pose, root, gone = new Set() }, into = []) {
  const { joints, parts } = pose;
  let n = 0;
  const add = (a, b, r) => {
    const one = into[n] ?? (into[n] = { a: v(0, 0, 0), b: v(0, 0, 0), r: 0 });
    one.a.copy(a).applyMatrix4(root);
    one.b.copy(b).applyMatrix4(root);
    one.r = r;
    n += 1;
  };
  for (const [from, to, r] of SOLID) {
    if (gone.has(from.replace(/^elbow/, 'forearm'))) continue;
    add(from === 'hips' ? parts.hips.position : joints[from], joints[to], r);
  }
  add(parts.head.position, parts.head.position, 4.6);
  for (const s of ['L', 'R']) add(parts[`foot${s}`].position, parts[`foot${s}`].position, 4);
  into.length = n;
  return into;
}

const [line, near] = [new THREE.Line3(), v(0, 0, 0)];
const closest = (shape, point) => (shape.a.equals(shape.b) ? near.copy(shape.a) : line.set(shape.a, shape.b).closestPointToPoint(point, true, near));
const middle = v(0, 0, 0);

// How far out of his sides she has to be moved, over the ground. Returns a Vector3, or null.
export function pushOut(shapes, feet) {
  let push = null;
  middle.set(feet.x, feet.y + 0.9, feet.z);
  for (const shape of shapes) {
    const at = closest(shape, middle);
    const room = shape.r + RADIUS;
    const apart = middle.distanceTo(at);
    if (apart >= room || feet.y > at.y + shape.r - STEP_UP) continue; // beside it, or on top of it
    const flat = Math.hypot(middle.x - at.x, middle.z - at.z);
    const need = Math.sqrt(Math.max(0, room * room - (middle.y - at.y) ** 2)) - flat;
    if (need <= 0) continue;
    push ??= v(0, 0, 0);
    push.x += (flat > 0.01 ? (middle.x - at.x) / flat : 1) * need;
    push.z += (flat > 0.01 ? (middle.z - at.z) / flat : 0) * need;
  }
  return push;
}

// How far a camera can go from `from` before it is inside him
const along = v(0, 0, 0);
export function freeWay(shapes, from, direction, distance) {
  for (let far = 0.3; far <= distance; far += 0.3) {
    along.copy(from).addScaledVector(direction, far);
    if (shapes.some((s) => along.distanceTo(closest(s, along)) < s.r + 0.2)) return Math.max(0, far - 0.3);
  }
  return distance;
}

