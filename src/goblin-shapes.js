// The goblins, made in code: three kinds, each near and far, ten bones, and their movements. Nothing is drawn here.
// Front is +z, feet are at 0, a goblin is about 1.1 m. Every hat, face and prop is in the one shape; each
// goblin shows its own (see goblin-view.js), so all of one kind are still one drawing.
import * as THREE from 'three';

export const KINDS = ['grubber', 'barrel', 'drummer'];
export const BONES = ['root', 'chest', 'head', 'earL', 'earR', 'armL', 'armR', 'hand', 'legL', 'legR'];
const PARENT = [-1, 0, 1, 2, 2, 1, 1, 6, 0, 0];
const PIVOT = [[0, 0.34, 0], [0, 0.4, 0], [0, 0.63, 0], [-0.21, 0.86, -0.01], [0.21, 0.86, -0.01],
  [-0.17, 0.59, 0], [0.17, 0.59, 0], [0.27, 0.45, 0.01], [-0.09, 0.33, 0], [0.09, 0.33, 0]];
const [ROOT, CHEST, HEAD, EARL, EARR, ARML, ARMR, HAND, LEGL, LEGR] = BONES.keys();

// What a goblin shows: one hat, one face, one thing in its hands
export const HATS = { none: 0, pot: 1, cap: 2, feather: 3, tuft: 4, standing: 11 };
export const FACES = { grin: 5, shout: 6, dizzy: 7, angry: 8, tongue: 12 };
export const PROPS = { none: 0, weapon: 9, flower: 10, broom: 13 };

// Which colour a corner takes: its own, or one of the goblin's, only darker or lighter
const [FIXED, SKIN, CLOTH, SECOND] = [0, 1, 2, 3];
const WHITE = '#fffdf4';
const DARK = '#1c1418';
const MOUTH = '#541a22';
const TONGUE = '#e8707c';
const PINK = '#ffc3b4';
const WOOD = '#9a6436';
const WOOD_DARK = '#6e4325';
const IRON = '#8b93a0';
const IRON_DARK = '#565d6b';
const BOOT = '#5b3a2a';
const BRASS = '#e5b34a';
const DRUM_SKIN = '#f1dfb6';

// ---- Putting a shape together ----
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();

function createSculptor(detail) {
  const lists = { position: [], normal: [], color: [], bones: [], tag: [] };
  const color = new THREE.Color();

  // geometry: any of three.js. at, turn, scale place it. bone, tint, only: see above. grow: 1 an ear, 2 the nose.
  function add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], bone = ROOT, paint = WHITE, tint = FIXED, only = 0, grow = 0 }) {
    const own = geometry.index ? geometry.toNonIndexed() : geometry;
    own.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...turn)), new THREE.Vector3(...scale)));
    const { position, normal } = own.attributes;
    color.set(paint);
    for (let i = 0; i < position.count; i++) {
      lists.position.push(position.getX(i), position.getY(i), position.getZ(i));
      lists.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      lists.color.push(color.r, color.g, color.b);
      lists.bones.push(bone);
      lists.tag.push(tint, only, grow);
    }
  }
  const half = (n) => Math.max(3, Math.round(n * detail));
  return {
    add,
    ball: (r, w, h, options) => add(new THREE.SphereGeometry(r, half(w), Math.max(2, Math.round(h * detail))), options),
    // A round stick from a to b
    limb(a, b, r0, r1, sides, options) {
      const from = new THREE.Vector3(...a);
      const way = new THREE.Vector3(...b).sub(from);
      const geometry = new THREE.CylinderGeometry(r1, r0, way.length(), detail < 1 ? 3 : sides, 1, true);
      geometry.translate(0, way.length() / 2, 0).applyQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
      add(geometry, { ...options, at: a });
    },
    drum: (r0, r1, high, sides, options, isOpen = false) => add(new THREE.CylinderGeometry(r1, r0, high, half(sides), 1, isOpen), options),
    cone: (r, high, sides, options) => add(new THREE.ConeGeometry(r, high, half(sides), 1, true), options),
    box: (size, options) => add(new THREE.BoxGeometry(...size), options),
    disc: (r, sides, options) => add(new THREE.CircleGeometry(r, half(sides)), options),
    // A flat thing with an outline, seen from both sides
    flat(points, options) {
      const corners = [];
      for (let i = 1; i < points.length - 1; i++) {
        const [a, b, c] = [points[0], points[i], points[i + 1]];
        corners.push(...a, ...b, ...c, ...a, ...c, ...b);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
      geometry.computeVertexNormals();
      add(geometry, options);
    },
    done() {
      const geometry = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color', 'tag']) geometry.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], 3));
      geometry.setAttribute('bone', new THREE.Float32BufferAttribute(lists.bones, 1));
      return geometry;
    },
  };
}

// ---- The head: the part she looks at ----
function head(s, isNear) {
  const skin = { bone: HEAD, tint: SKIN };
  s.ball(0.23, 14, 9, { ...skin, at: [0, 0.83, 0], scale: [1.08, 0.95, 0.98] });
  // Big ears that stand far out, pink inside
  for (const side of [-1, 1]) {
    const bone = side < 0 ? EARL : EARR;
    const ear = (dx, dy, dz) => [side * (0.21 + dx), 0.86 + dy, -0.01 + dz];
    const outline = [ear(-0.03, 0.07, 0), ear(0.16, 0.13, -0.03), ear(0.36, 0.17, -0.07), ear(0.24, 0.02, -0.05), ear(0.13, -0.07, -0.02), ear(-0.03, -0.07, 0)];
    s.flat(outline, { bone, tint: SKIN, grow: 1 });
    if (isNear) {
      s.flat([ear(0.02, 0.035, 0.012), ear(0.14, 0.085, -0.01), ear(0.27, 0.125, -0.035), ear(0.17, 0.005, -0.015), ear(0.03, -0.04, 0.012)], { bone, paint: PINK, grow: 1 });
    }
  }
  // Big eyes high on the face, with a spot of light
  for (const side of [-1, 1]) {
    const x = side * 0.085;
    s.ball(0.066, 8, 5, { bone: HEAD, at: [x, 0.865, 0.185], scale: [1, 1.12, 0.62], paint: WHITE });
    s.disc(0.033, 9, { bone: HEAD, at: [x * 0.9, 0.86, 0.2275], paint: DARK });
    if (!isNear) continue;
    s.disc(0.011, 5, { bone: HEAD, at: [x * 0.9 + 0.012, 0.875, 0.2285], paint: WHITE });
    // Thick brows: raised and cheeky, or slanted and cross
    for (const [only, tilt, up] of [[FACES.grin, 0.16, 0.95], [FACES.shout, 0.3, 0.965], [FACES.tongue, -0.1, 0.95], [FACES.angry, -0.45, 0.93]]) {
      s.box([0.11, 0.028, 0.035], { bone: HEAD, at: [x, up, 0.215], turn: [0, side * 0.3, side * tilt], tint: SKIN, paint: '#777777', only });
    }
    // Eyes that see stars: a cross over each
    for (const turn of [0.8, -0.8]) s.box([0.095, 0.018, 0.012], { bone: HEAD, at: [x, 0.862, 0.232], turn: [0, 0, turn], paint: DARK, only: FACES.dizzy });
  }
  // A long nose that hangs a little
  s.cone(0.058, 0.17, 8, { ...skin, at: [0, 0.795, 0.29], turn: [1.82, 0, 0], grow: 2, paint: '#f2e2e2' });
  s.ball(0.038, 6, 4, { ...skin, at: [0, 0.785, 0.355], grow: 2, paint: '#ffd8d0' });
  if (!isNear) {
    s.box([0.14, 0.03, 0.02], { bone: HEAD, at: [0, 0.72, 0.215], paint: MOUTH });
    return;
  }
  // Mouths. A wide grin from ear to ear, with two teeth that stick out
  const mouth = (points, only, paint = MOUTH, z = 0) => s.flat(points.map(([x, y, dz = 0]) => [x, y, 0.222 + z + dz]), { bone: HEAD, paint, only });
  const grin = [[-0.13, 0.755, -0.03], [-0.05, 0.737], [0.05, 0.737], [0.13, 0.755, -0.03], [0.08, 0.708, -0.008], [0, 0.69], [-0.08, 0.708, -0.008]];
  for (const only of [FACES.grin, FACES.angry, FACES.tongue]) mouth(grin, only);
  for (const x of [-0.055, 0.04]) mouth([[x, 0.738], [x + 0.028, 0.738], [x + 0.016, 0.708]], FACES.grin, WHITE, 0.006);
  for (const x of [-0.06, -0.022, 0.016, 0.054]) mouth([[x - 0.015, 0.735], [x + 0.015, 0.735], [x, 0.712]], FACES.angry, WHITE, 0.006);
  s.ball(0.04, 8, 5, { bone: HEAD, at: [0.035, 0.695, 0.222], scale: [1, 1.3, 0.4], paint: TONGUE, only: FACES.tongue });
  // A round shout
  s.disc(0.063, 10, { bone: HEAD, at: [0, 0.718, 0.226], scale: [1.15, 1, 1], paint: MOUTH, only: FACES.shout });
  s.disc(0.036, 8, { bone: HEAD, at: [0, 0.695, 0.229], scale: [1.2, 0.7, 1], paint: TONGUE, only: FACES.shout });
  // A wavy mouth
  for (const [x, turn] of [[-0.06, 0.5], [-0.02, -0.5], [0.02, 0.5], [0.06, -0.5]]) {
    s.box([0.045, 0.016, 0.012], { bone: HEAD, at: [x, 0.718, 0.225], turn: [0, 0, turn], paint: DARK, only: FACES.dizzy });
  }
}

function hats(s) {
  // A cooking pot, askew, with its handle
  const pot = { bone: HEAD, only: HATS.pot };
  s.drum(0.165, 0.13, 0.15, 10, { ...pot, at: [0.02, 1.06, -0.01], turn: [0, 0, -0.16], paint: IRON });
  s.drum(0.185, 0.185, 0.03, 10, { ...pot, at: [0.008, 0.995, -0.01], turn: [0, 0, -0.16], paint: IRON_DARK });
  s.box([0.18, 0.028, 0.04], { ...pot, at: [0.2, 1.03, -0.01], turn: [0, 0, 0.1], paint: IRON_DARK });
  // A soft cap with a long end that flops to one side
  s.drum(0.19, 0.14, 0.09, 10, { bone: HEAD, only: HATS.cap, at: [0, 1.025, -0.02], tint: CLOTH });
  s.cone(0.14, 0.26, 8, { bone: HEAD, only: HATS.cap, at: [-0.08, 1.14, -0.03], turn: [0, 0, 0.75], tint: CLOTH });
  s.ball(0.04, 6, 4, { bone: HEAD, only: HATS.cap, at: [-0.19, 1.215, -0.03], paint: BRASS });
  // A band with a feather that is far too long
  s.drum(0.228, 0.212, 0.06, 12, { bone: HEAD, only: HATS.feather, at: [0, 0.99, 0], tint: SECOND }, true);
  s.flat([[0.1, 1.0, 0.1], [0.19, 1.16, 0.04], [0.2, 1.38, -0.1], [0.13, 1.22, -0.02]], { bone: HEAD, only: HATS.feather, paint: '#e8604f' });
  // A tuft of red hair
  for (const [x, turn] of [[-0.06, 0.45], [0, 0], [0.06, -0.45]]) {
    s.cone(0.04, 0.17, 5, { bone: HEAD, only: HATS.tuft, at: [x, 1.1, 0], turn: [-0.25, 0, turn], paint: '#d9622e' });
  }
  // All hair on end, after lightning
  for (let i = 0; i < 9; i++) {
    const [a, b] = [((i % 3) - 1) * 0.6, (Math.floor(i / 3) - 1) * 0.55];
    s.cone(0.028, 0.3, 4, { bone: HEAD, only: HATS.standing, at: [Math.sin(a) * 0.23, 0.99 + Math.cos(a) * Math.cos(b) * 0.1, Math.sin(b) * 0.2], turn: [b, 0, -a], paint: '#3a2b22' });
  }
}

// ---- The body: tunic, patches, belt, trousers, boots ----
function body(s, isNear, kind) {
  const cloth = { bone: CHEST, tint: CLOTH };
  s.ball(0.17, 11, 8, { ...cloth, at: [0, 0.49, 0], scale: [1.05, 1.15, 0.92] });
  s.drum(0.2, 0.15, 0.16, 10, { ...cloth, at: [0, 0.38, 0], paint: '#dddddd' }, true);
  s.drum(0.176, 0.176, 0.045, 9, { bone: CHEST, at: [0, 0.43, 0], paint: '#3d2a22' }, true);
  if (isNear) {
    s.box([0.055, 0.055, 0.02], { bone: CHEST, at: [0, 0.43, 0.172], paint: BRASS });
    s.box([0.085, 0.085, 0.012], { bone: CHEST, at: [-0.07, 0.53, 0.155], turn: [0, -0.4, 0.3], tint: SECOND });
    s.box([0.07, 0.06, 0.012], { bone: CHEST, at: [0.08, 0.37, 0.175], turn: [0, 0.45, -0.25], tint: SECOND, paint: '#ffffff' });
    s.drum(0.075, 0.085, 0.05, 8, { bone: CHEST, at: [0, 0.645, 0], tint: SECOND }, true); // a neckerchief
  }
  for (const [side, bone] of [[-1, LEGL], [1, LEGR]]) {
    const x = side * 0.09;
    s.limb([x, 0.35, 0], [x, 0.19, 0.005], 0.075, 0.055, 6, { bone, tint: SECOND, paint: '#bbbbbb' });
    s.limb([x, 0.2, 0.005], [x, 0.07, 0.01], 0.045, 0.045, 5, { bone, tint: SKIN });
    // A big floppy boot
    s.ball(0.075, 7, 4, { bone, at: [x, 0.05, 0.045], scale: [1, 0.72, 1.6], paint: BOOT });
    if (isNear) s.drum(0.06, 0.068, 0.035, 7, { bone, at: [x, 0.105, 0.005], paint: WOOD }, true);
  }
  // Arms: a sleeve, a thin arm, a big hand
  for (const [side, upper, lower] of [[-1, ARML, ARML], [1, ARMR, HAND]]) {
    const shoulder = [side * 0.16, 0.59, 0];
    const elbow = [side * 0.27, 0.45, 0.01];
    const wrist = [side * 0.31, 0.32, 0.04];
    s.limb(shoulder, elbow, 0.055, 0.045, 5, { bone: upper, tint: CLOTH });
    s.limb(elbow, wrist, 0.033, 0.03, 5, { bone: lower, tint: SKIN });
    s.ball(0.062, 6, 4, { bone: lower, at: [side * 0.32, 0.29, 0.05], scale: [0.9, 1, 1], tint: SKIN });
  }
  // A flower, for when her light has made it happy
  if (isNear) {
    s.limb([0.32, 0.29, 0.06], [0.33, 0.5, 0.12], 0.01, 0.01, 4, { bone: HAND, paint: '#5f9f3f', only: PROPS.flower });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      s.disc(0.04, 6, { bone: HAND, at: [0.33 + Math.cos(a) * 0.045, 0.52 + Math.sin(a) * 0.045, 0.125], paint: '#ffb6cf', only: PROPS.flower });
    }
    s.disc(0.03, 6, { bone: HAND, at: [0.33, 0.52, 0.13], paint: '#ffd95a', only: PROPS.flower });
  }
  // A twig broom, for the sweeping after the end
  s.limb([0.3, 0.62, 0], [0.36, 0.14, 0.3], 0.017, 0.017, 4, { bone: HAND, paint: '#8a5a30', only: PROPS.broom });
  s.cone(0.1, 0.2, 5, { bone: HAND, only: PROPS.broom, at: [0.37, 0.07, 0.34], turn: [-0.45, 0, 0], paint: '#d8a24a' });
  PROP[kind](s, isNear);
}

const PROP = {
  // A dented pot lid for a shield, and a ladle
  grubber(s, isNear) {
    const only = PROPS.weapon;
    s.drum(0.17, 0.17, 0.025, 10, { bone: ARML, only, at: [-0.33, 0.33, 0.12], turn: [1.45, 0, 0.1], paint: IRON });
    s.ball(0.04, 6, 4, { bone: ARML, only, at: [-0.33, 0.33, 0.15], paint: BRASS });
    s.limb([0.32, 0.25, 0.04], [0.36, 0.6, 0.12], 0.018, 0.018, 5, { bone: HAND, only, paint: WOOD });
    s.ball(0.075, 8, 5, { bone: HAND, only, at: [0.365, 0.65, 0.13], scale: [1, 0.7, 1], paint: IRON });
    if (isNear) s.disc(0.055, 8, { bone: HAND, only, at: [0.365, 0.705, 0.13], turn: [-1.57, 0, 0], paint: IRON_DARK });
  },
  // A barrel round its middle, on two braces
  barrel(s, isNear) {
    const only = PROPS.weapon;
    for (const [r0, r1, y] of [[0.235, 0.275, 0.36], [0.275, 0.235, 0.52]]) s.drum(r0, r1, 0.16, 11, { bone: CHEST, only, at: [0, y, 0], paint: WOOD }, true);
    for (const [r, y] of [[0.252, 0.31], [0.284, 0.44], [0.252, 0.57]]) s.drum(r, r, 0.035, 11, { bone: CHEST, only, at: [0, y, 0], paint: IRON_DARK }, true);
    if (!isNear) return;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + 0.2;
      s.box([0.012, 0.3, 0.012], { bone: CHEST, only, at: [Math.sin(a) * 0.268, 0.44, Math.cos(a) * 0.268], turn: [0, a, 0], paint: WOOD_DARK });
    }
    for (const side of [-1, 1]) s.box([0.035, 0.14, 0.012], { bone: CHEST, only, at: [side * 0.11, 0.61, 0.16], turn: [-0.5, 0, side * -0.2], paint: BOOT });
  },
  // A drum before the belly and two sticks with round ends
  drummer(s, isNear) {
    const only = PROPS.weapon;
    s.drum(0.17, 0.17, 0.19, 12, { bone: CHEST, only, at: [0, 0.4, 0.27], paint: '#c0442f' }, true);
    for (const y of [0.495, 0.305]) s.drum(0.182, 0.182, 0.028, 12, { bone: CHEST, only, at: [0, y, 0.27], paint: BRASS }, true);
    s.disc(0.17, 12, { bone: CHEST, only, at: [0, 0.496, 0.27], turn: [-1.57, 0, 0], paint: DRUM_SKIN });
    if (isNear) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283;
        s.box([0.012, 0.21, 0.012], { bone: CHEST, only, at: [Math.sin(a) * 0.174, 0.4, 0.27 + Math.cos(a) * 0.174], turn: [0, a, i % 2 ? 0.45 : -0.45], paint: DRUM_SKIN });
      }
    }
    for (const [side, bone] of [[-1, ARML], [1, HAND]]) {
      s.limb([side * 0.32, 0.29, 0.06], [side * 0.22, 0.42, 0.26], 0.015, 0.015, 4, { bone, only, paint: WOOD });
      s.ball(0.038, 6, 4, { bone, only, at: [side * 0.21, 0.435, 0.275], paint: WHITE });
    }
  },
};

export function goblinGeometry(kind, isNear) {
  const s = createSculptor(isNear ? 0.72 : 0.4);
  head(s, isNear);
  if (isNear) hats(s);
  else {
    // From far away a hat is only its colour
    s.cone(0.18, 0.2, 8, { bone: HEAD, at: [0, 1.08, 0], only: HATS.cap, tint: CLOTH });
    s.drum(0.17, 0.14, 0.16, 8, { bone: HEAD, at: [0, 1.06, 0], only: HATS.pot, paint: IRON });
  }
  body(s, isNear, kind);
  return s.done();
}

// ---- The movements ----
// Each gives, for a moment t from 0 to 1, a turn [x, y, z] for some bones; lift moves the whole body.
// A hanging arm goes forward and up with a minus turn about x, and outwards with +z on the right, -z on the left.
const { sin, cos, abs, max, PI } = Math;
const wave = (t, n = 1, shift = 0) => sin((t * n + shift) * PI * 2);
const ears = (up, back = 0) => ({ earL: [0, -back, -up], earR: [0, back, up] });

const MOVES = {
  // Standing about: a little bounce, the head goes to and fro, one ear twitches
  idle: [1.8, (t) => ({
    lift: [0, abs(wave(t, 2)) * 0.018, 0], chest: [0.03, wave(t) * 0.12, 0], head: [wave(t, 2) * 0.05, wave(t, 1, 0.2) * 0.3, wave(t) * 0.14],
    ...ears(wave(t, 2, -0.1) * 0.14 + max(0, wave(t, 1, 0.3) - 0.8) * 2),
    armL: [wave(t) * 0.12, 0, -0.1], armR: [-wave(t) * 0.12, 0, 0.1],
  })],
  walk: [0.8, (t) => ({
    lift: [0, abs(wave(t)) * 0.04, 0], root: [0.06, 0, wave(t) * 0.08], head: [0, 0, -wave(t) * 0.1], ...ears(-wave(t, 2) * 0.22),
    armL: [wave(t) * 0.6, 0, -0.2], armR: [-wave(t) * 0.6, 0, 0.2], legL: [-wave(t) * 0.7, 0, 0], legR: [wave(t) * 0.7, 0, 0],
  })],
  // Head first, arms flung about, ears flat in the wind
  run: [0.46, (t) => ({
    lift: [0, abs(wave(t)) * 0.09, 0], root: [0.28, 0, wave(t) * 0.1], head: [-0.22, 0, -wave(t) * 0.12], ...ears(0.25 + wave(t, 2) * 0.3, 0.7),
    armL: [-1.2 + wave(t) * 1.2, 0, -0.7], armR: [-1.2 - wave(t) * 1.2, 0, 0.7], hand: [-0.5, 0, 0], legL: [-wave(t) * 1.15, 0, 0], legR: [wave(t) * 1.15, 0, 0],
  })],
  // Jumping with both arms up
  cheer: [0.75, (t) => {
    const hop = max(0, wave(t));
    return {
      lift: [0, hop * 0.3, 0], root: [0, wave(t, 1, 0.1) * 0.25, 0], head: [-0.22 - hop * 0.1, 0, wave(t) * 0.14], ...ears(0.45 * wave(t, 1, -0.18)),
      armL: [-0.3, 0, -2.5 - wave(t, 2) * 0.3], armR: [-0.3, 0, 2.5 + wave(t, 2) * 0.3], hand: [0, 0, wave(t, 2) * 0.5],
      legL: [hop * 0.3, 0, -hop * 0.45], legR: [hop * 0.3, 0, hop * 0.45],
    };
  }],
  // Beating a drum, the whole goblin in it
  drum: [0.62, (t) => ({
    lift: [0, abs(wave(t)) * 0.035, 0], root: [0, 0, wave(t) * 0.07], head: [abs(wave(t)) * 0.2 - 0.1, 0, wave(t) * 0.2], ...ears(-abs(wave(t)) * 0.4 + 0.15),
    armL: [-0.35 - max(0, wave(t)) * 0.9, 0, -0.1], armR: [-0.35 - max(0, -wave(t)) * 0.9, 0, 0.1], hand: [-max(0, -wave(t)) * 0.6, 0, 0],
    legR: [-max(0, wave(t, 1, 0.25)) * 0.25, 0, 0],
  })],
  // Thumb to its nose, fingers waving, hopping from foot to foot
  tease: [1.1, (t) => ({
    lift: [wave(t) * 0.05, abs(wave(t, 2)) * 0.06, 0], root: [0.16, 0, wave(t) * 0.18], head: [-0.1, 0, -wave(t) * 0.28], ...ears(wave(t, 4) * 0.35),
    armL: [0, 0, -0.9 - wave(t, 2) * 0.2], armR: [-0.95, 0, -0.35], hand: [-1.55, wave(t, 5) * 0.45, -0.3], chest: [0, wave(t) * 0.2, 0],
    legL: [max(0, wave(t)) * -0.6, 0, -0.1], legR: [max(0, -wave(t)) * -0.6, 0, 0.1],
  })],
  // The ladle goes up and trembles: it is about to strike
  raise: [1, (t) => {
    const up = Math.min(1, t * 2.4);
    const shake = wave(t, 9) * 0.06 * up;
    return {
      lift: [0, up * 0.04, 0], root: [-0.22 * up, 0, shake], head: [-0.2 * up, 0, -shake], ...ears(0.55 * up),
      armL: [-1.1 * up, 0, -0.55 * up], armR: [-2.6 * up, 0, 0.35 * up + shake], hand: [-0.55 * up, 0, 0], legL: [0, 0, -0.2 * up], legR: [0, 0, 0.2 * up],
    };
  }],
  whack: [0.45, (t) => {
    const down = Math.min(1, t * 2.6);
    return {
      lift: [0, 0, down * 0.12], root: [-0.22 + down * 0.75, 0, 0], head: [-0.2 + down * 0.3, 0, 0], ...ears(0.55 - down * 0.9),
      armL: [-1.1, 0, -0.55], armR: [-2.6 + down * 2.2, 0, 0.35 - down * 0.3], hand: [-0.55 + down * 0.3, 0, 0], legL: [down * 0.4, 0, -0.2], legR: [-down * 0.5, 0, 0.2],
    };
  }],
  // All arms and legs in the air
  fly: [0.56, (t) => ({
    head: [wave(t) * 0.25, 0, wave(t, 1, 0.25) * 0.25], ...ears(wave(t, 2) * 0.7),
    armL: [wave(t) * 1.4 - 0.6, 0, -1.9 + wave(t, 1, 0.25) * 0.6], armR: [-wave(t) * 1.4 - 0.6, 0, 1.9 + wave(t, 1, 0.25) * 0.6], hand: [wave(t, 2), 0, 0],
    legL: [-wave(t) * 1.2, 0, -0.45], legR: [wave(t) * 1.2, 0, 0.45],
  })],
  // Sits on its behind with its legs before it, and the head goes round
  dizzy: [1.3, (t) => ({
    lift: [0, -0.24, 0], root: [-0.1 + wave(t) * 0.06, 0, wave(t, 1, 0.25) * 0.1], head: [wave(t) * 0.24, 0, wave(t, 1, 0.25) * 0.3], ...ears(-0.55 + wave(t) * 0.12),
    armL: [-0.15, 0, -0.65], armR: [-0.15, 0, 0.65], legL: [-1.45, 0, -0.35], legR: [-1.45, 0, 0.35],
  })],
  // Crouches with its hands over its head and shakes
  cower: [0.7, (t) => ({
    lift: [wave(t, 8) * 0.008, -0.1, 0], root: [0.32, 0, 0], head: [0.25, wave(t) * 0.35, 0], ...ears(-0.8),
    armL: [-2.5, 0, 0.35], armR: [-2.5, 0, -0.35], hand: [-0.9, 0, 0], legL: [-0.45, 0, -0.3], legR: [-0.45, 0, 0.3],
  })],
  // Holds something up in both hands, as high as it can, and waits
  offer: [2.4, (t) => ({
    lift: [0, 0.012 + wave(t) * 0.012, 0], root: [-0.1, 0, 0], head: [-0.42, 0, 0.12 + wave(t) * 0.05], ...ears(-0.25 + max(0, wave(t) - 0.85) * 2),
    armL: [-2.05, 0, 0.42], armR: [-2.05, 0, -0.42], hand: [-0.25, 0, -0.1], legL: [0, 0, 0.04], legR: [0, 0, -0.04],
  })],
  // Hammering at something before it
  work: [0.9, (t) => ({
    root: [0.3, 0, 0], head: [0.1, wave(t) * 0.1, 0], ...ears(-max(0, wave(t)) * 0.3),
    armL: [-0.8, 0, 0.1], armR: [-0.9 - max(0, -wave(t)) * 1.2 + max(0, wave(t)) * 0.2, 0, 0], hand: [-max(0, -wave(t)) * 0.8, 0, 0],
  })],
  // Sweeps from side to side
  sweep: [1.5, (t) => ({
    root: [0.28, wave(t) * 0.3, 0], head: [0.15, -wave(t) * 0.2, 0], ...ears(wave(t) * 0.15),
    armL: [-0.7, 0, -0.45 + wave(t) * 0.25], armR: [-0.65, 0, -0.2 + wave(t) * 0.5], hand: [0.1, 0, wave(t) * 0.35],
  })],
};

export const FRAMES = 16; // moments of each movement
export const CLIPS = Object.fromEntries(Object.entries(MOVES).map(([name, [seconds]], i) => [name, { from: i * FRAMES, frames: FRAMES, seconds }]));

// Where every bone is at a moment of a movement: one matrix for each, from the rest shape.
export function poseOf(name, t) {
  const pose = MOVES[name][1](t);
  const world = [];
  return BONES.map((bone, i) => {
    const turn = pose[bone] ?? [0, 0, 0];
    const [x, y, z] = PIVOT[i];
    const own = new THREE.Matrix4().makeTranslation(x, y, z);
    if (i === ROOT && pose.lift) own.premultiply(m.makeTranslation(...pose.lift));
    own.multiply(m.makeRotationFromEuler(e.set(...turn))).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
    world[i] = PARENT[i] < 0 ? own : world[PARENT[i]].clone().multiply(own);
    return world[i];
  });
}

// A picture of all bones: one row for each moment, three points of four numbers for each bone.
export function bonePicture() {
  const width = BONES.length * 3;
  const height = Object.keys(MOVES).length * FRAMES;
  const data = new Float32Array(width * height * 4);
  for (const [name, { from }] of Object.entries(CLIPS)) {
    for (let frame = 0; frame < FRAMES; frame++) {
      poseOf(name, frame / FRAMES).forEach((matrix, bone) => {
        const { elements } = matrix;
        for (let row = 0; row < 3; row++) {
          const at = ((from + frame) * width + bone * 3 + row) * 4;
          for (let column = 0; column < 4; column++) data[at + column] = elements[column * 4 + row];
        }
      });
    }
  }
  return { data, width, height };
}

export const PIVOTS = PIVOT;
