// The slash: cutting things along a line drawn across the view.
import * as THREE from 'three';
import { collapse, join, loosen } from './debris.js';
import { groundHeight, waterAt, waterHeight } from './ground.js';

const PINCH_GAP = 0.35; // between thumb and index tips, compared with the palm
const PINCH_GAP_PULLING = 0.55; // more forgiving once the pull has begun
const REACH = 1.4; // the hand need not go to the very edge of the camera picture
const SHORTEST_PULL = 0.2; // part of the screen
const OPEN_TIME = 0.07; // fingers must be open this long, so a flicker does not end the pull
const LOST_TIME = 0.25; // the camera may lose the hand this long
const PURPLE_IN = 0.15; // seconds after letting go
export const CUT_AT = 0.6;
const PURPLE_OUT = 0.5;
const FULL_SWEEP = 1.1; // radians to each side
const SMALLEST_CIRCLE = 2.2;
const CIRCLE_SIZE = 1.65; // compared with the building
const CUT_RANGE = 60;
const WATER_POINTS = 52;
const PUSH = 1.6; // how fast the cut part moves in the direction of the pull
const THROUGH = 0.35; // a building falls when the line cuts this much of the wall
const DOWNHILL = 3; // extra speed when the cut is slanted
const FOLD_SPEED = 0.8; // how fast the walls of a wide building fold over, for each metre of height

// joints are MediaPipe's 21 hand points: 0 wrist, 4 thumb tip, 8 index tip, 9 middle knuckle.
// gesture is what MediaPipe itself saw. It has no pinch, so a pinch is 'None' there.
export function isPinching(joints, gesture, wasPinching) {
  if (gesture !== 'None') return false;
  const distance = (a, b) => Math.hypot(joints[a].x - joints[b].x, joints[a].y - joints[b].y, joints[a].z - joints[b].z);
  const palm = distance(0, 9);
  const isIndexOut = distance(0, 8) > palm * 0.85; // in a fist the fingertip is near the wrist
  return isIndexOut && distance(4, 8) < palm * (wasPinching ? PINCH_GAP_PULLING : PINCH_GAP);
}

// From a place in the camera picture (0 to 1) to a place on the screen (-1 to 1).
export function toScreen({ x, y }) {
  const stretch = (value) => Math.max(-0.97, Math.min(0.97, (0.5 - value) * 2 * REACH));
  return { x: stretch(x), y: stretch(y) };
}

// Follows a pull across the screen. Points go from -1 to 1 in x and y.
// point is null when the hand cannot be seen. onShort: the pull was too short to cut.
export function createSlasher(onCut, onShort = () => {}) {
  let line = null;
  let heldAt = 0;

  function finish() {
    const { from, to } = line;
    line = null;
    if (Math.hypot(to.x - from.x, to.y - from.y) / 2 >= SHORTEST_PULL) onCut(from, to);
    else onShort();
  }

  return {
    get line() { return line; },
    cancel() { line = null; },

    // mirrored: the line grows from the middle of the screen to both sides
    update(point, isHeld, now, mirrored = false) {
      if (point && isHeld) {
        heldAt = now;
        const isNew = !line || line.to.x !== point.x || line.to.y !== point.y;
        line ??= { from: { ...point }, path: [] };
        line.to = { ...point };
        if (mirrored) line.from = { x: -point.x, y: -point.y };
        if (isNew) line.path.push(line.to);
        if (line.path.length > 40) line.path = line.path.filter((_, i) => i % 2 === 0 || i === 40);
        if (mirrored) line.path = [line.from, line.to];
      } else if (line && point && now - heldAt > OPEN_TIME) {
        finish();
      } else if (line && !point && now - heldAt > LOST_TIME) {
        line = null;
      }
    },
  };
}

// What happens between letting go and the cut. Values go from 0 to 1.
export function createSlashMoment() {
  let age = Infinity;
  let onCut = null;
  const { clamp, smoothstep } = THREE.MathUtils;
  const fade = () => clamp(1 - (age - CUT_AT) / PURPLE_OUT, 0, 1);

  return {
    get isWaiting() { return onCut !== null; },
    get purple() { return Math.min(age / PURPLE_IN, fade()); },
    get circle() { return Math.min(smoothstep(age, PURPLE_IN, CUT_AT), fade()); },
    get stretch() { return smoothstep(age, 0, PURPLE_IN * 1.5); },
    get sinceCut() { return age - CUT_AT; },

    place: null, // what is needed to draw it: eyes, from, to, target

    start(cutNow, place) {
      this.place = place;
      age = OPEN_TIME; // the fingers have been open this long already
      onCut = cutNow;
    },

    update(dt) {
      age += dt;
      if (!onCut || age < CUT_AT) return;
      const cutNow = onCut;
      onCut = null;
      cutNow();
    },
  };
}

// The flat sheet from the player's eyes through both ends of the line.
// Things nearer than nearest are not cut: they are behind her, see view.js.
export function createCutPlane(eyes, from, to, nearest = 0) {
  const a = from.clone().sub(eyes).normalize();
  const b = to.clone().sub(eyes).normalize();
  const normal = a.clone().cross(b).normalize();
  if (normal.y < 0) normal.negate();
  const middle = a.clone().add(b).normalize();
  const reach = a.dot(middle); // cosine of half the angle the line covers
  const offset = new THREE.Vector3();

  return {
    eyes,
    normal,
    height: (point) => offset.copy(point).sub(eyes).dot(normal), // above or below the sheet

    // Could the sheet reach into this ball?
    comesNear(point, radius) {
      const height = this.height(point);
      const distance = offset.length();
      if (Math.abs(height) > radius || distance > CUT_RANGE + nearest + radius) return false;
      return distance < radius * 2 || offset.dot(middle) / distance > Math.cos(Math.min(Math.PI, Math.acos(reach) + radius / distance));
    },

    // Is this point on the sheet, between the two ends of the line?
    isCrossed(point, size) {
      const height = this.height(point);
      const distance = offset.length();
      if (Math.abs(height) > size || distance > CUT_RANGE + nearest || offset.dot(middle) < nearest) return false;
      return offset.addScaledVector(normal, -height).normalize().dot(middle) > reach;
    },
  };
}

// Where the line meets water: points along it, from one end to the other
export function crossesWater(eyes, from, to, nearest) {
  const points = [];
  const way = new THREE.Vector3();
  const a = from.clone().sub(eyes).normalize();
  const b = to.clone().sub(eyes).normalize();
  for (let i = 0; i <= WATER_POINTS; i++) {
    way.copy(a).lerp(b, i / WATER_POINTS).normalize();
    if (way.y > -0.01) continue;
    for (let far = nearest + 0.5; far < CUT_RANGE + nearest; far += 0.5) {
      const [x, y, z] = [eyes.x + way.x * far, eyes.y + way.y * far, eyes.z + way.z * far];
      const water = waterAt(x, z);
      if (water && y < waterHeight(water)) {
        points.push(new THREE.Vector3(x, waterHeight(water), z));
        break;
      }
      if (y < groundHeight(x, z)) break;
    }
  }
  return points;
}

// Something wider than it is high cannot tip over. A house is, a tower or a tree is not.
function isWide(pieces) {
  if (pieces.some((p) => p.leaf)) return false;
  const box = new THREE.Box3().setFromPoints(pieces.map((p) => p.position));
  const { x, y, z } = box.getSize(new THREE.Vector3());
  return Math.min(x, z) > y;
}

// Its walls lose their hold and fold over to one side, the top fastest.
function fold(pieces, direction) {
  const bottom = Math.min(...pieces.map((p) => p.position.y));
  for (const piece of pieces) {
    loosen(piece, direction.clone().multiplyScalar((piece.position.y - bottom) * FOLD_SPEED));
    piece.spin.multiplyScalar(0.1);
  }
}

// The line as it lies in the world, at some distance. share 0 is as drawn, 1 is across the whole view.
export function createSweep(eyes, from, to, distance) {
  const a = from.clone().sub(eyes).normalize();
  const b = to.clone().sub(eyes).normalize();
  const middle = a.clone().add(b).normalize();
  const side = b.clone().addScaledVector(middle, -b.dot(middle)).normalize();
  const half = a.angleTo(b) / 2;
  return (share, start, end) => {
    const angle = THREE.MathUtils.lerp(half, Math.max(half, FULL_SWEEP), share);
    for (const [point, sign] of [[start, -1], [end, 1]]) {
      point.copy(eyes).addScaledVector(middle, Math.cos(angle) * distance).addScaledVector(side, sign * Math.sin(angle) * distance);
    }
  };
}

// A circle in the sheet of the cut, a little wider than the building there.
export function circleAround(structure, eyes, from, to) {
  const plane = createCutPlane(eyes, from, to);
  const onSheet = structure.pieces.filter((p) => Math.abs(plane.height(p.position)) < sizeOf(p));
  const crossed = onSheet.filter((p) => plane.isCrossed(p.position, sizeOf(p)));
  const center = new THREE.Box3().setFromPoints(crossed.map((p) => p.position)).getCenter(new THREE.Vector3());
  center.addScaledVector(plane.normal, -plane.height(center));
  const reach = Math.max(...crossed.map((p) => p.position.distanceTo(center) + sizeOf(p)));
  const away = center.clone().sub(eyes).normalize();
  return {
    center,
    radius: Math.max(SMALLEST_CIRCLE, reach * CIRCLE_SIZE),
    normal: plane.normal,
    side: away.cross(plane.normal).normalize(),
  };
}

const sizeOf = (piece) => Math.max(piece.scale.x, piece.scale.y, piece.scale.z) / 2;

// The building or tree that the line crosses, the nearest one if there are several
export function findTarget(structures, eyes, from, to, nearest) {
  const plane = createCutPlane(eyes, from, to, nearest);
  const isHit = (p) => (p.state === 'solid' || p.state === 'joined') && plane.isCrossed(p.position, sizeOf(p));
  return structures
    .filter((s) => s.pieces.some(isHit))
    .sort((a, b) => a.center.distanceTo(eyes) - b.center.distanceTo(eyes))[0] ?? null;
}

// Returns the pieces the line went through, so sparks can fly there.
export function cut(structures, eyes, from, to, nearest) {
  const plane = createCutPlane(eyes, from, to, nearest);
  // Straight down, but bent so that it runs along the sheet.
  const downhill = new THREE.Vector3(0, -1, 0).addScaledVector(plane.normal, plane.normal.y);
  const push = to.clone().sub(from).normalize().multiplyScalar(PUSH);
  if (push.dot(downhill) < 0) push.negate(); // nothing slides uphill
  push.addScaledVector(downhill, DOWNHILL);
  // The top falls away from a slanted cut, and to the side of the pull after a level one.
  const lean = push.clone().addScaledVector(plane.normal, DOWNHILL).setY(0).normalize();
  const touched = [];

  for (const structure of [...structures]) {
    if (structure.foe?.isAlive) {
      touched.push(...structure.foe.cut(plane, push));
      continue;
    }
    // Cut again, a part that is already falling breaks up.
    const falling = structure.pieces.filter((p) => p.state === 'joined' && plane.isCrossed(p.position, sizeOf(p)));
    for (const piece of falling) loosen(piece, push);
    touched.push(...falling);

    const solid = structure.pieces.filter((p) => p.state === 'solid');
    const onSheet = solid.filter((p) => Math.abs(plane.height(p.position)) < sizeOf(p));
    const crossed = onSheet.filter((p) => plane.isCrossed(p.position, sizeOf(p)));
    if (crossed.length === 0) continue;
    touched.push(...crossed);

    // A short line only knocks out what it touched.
    const isThrough = crossed.length > onSheet.length * THROUGH;
    if (isThrough) {
      const top = solid.filter((p) => plane.height(p.position) > 0);
      if (structure.kind !== 'stone' && !structure.site?.tips && isWide(top)) fold(top, lean);
      else if (top.length > 0) join(top, { direction: lean });
    } else {
      for (const piece of crossed) loosen(piece, push);
    }
    collapse(structure, push);
  }
  return touched;
}
