// Orrud as he is seen: some 420 stones on 16 parts, his face, the moss, trees and hut on him, glowing cracks and birds.
// Nothing here has a physics body while it is on him. A stone that breaks off meets only the ground, and crumbles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece, loosen, vanish } from './debris.js';
import { chance, noise } from './noise.js';
import { createPaint } from './paint.js';
import { packRocks } from './rocks.js';
import { markSurface, matterNumber } from './surface.js';
import { PARTS, PLATES, POSES, solve, SPLINTER } from './stone-giant-pose.js';

const CRUMBLES = 5; // seconds that a broken-off stone lies
const MOST_LOOSE = 100;
export const MOST_STONES = 430;

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);
const smooth = THREE.MathUtils.smoothstep;
const luck = (i, n) => chance(i, n, 311);

const GREYS = ['#a6a496', '#9c9c92', '#aba593', '#97998f', '#a29e90'];
const MOSSY = ['#8d9478', '#969a80', '#838c74', '#9da088'];
const TURF = ['#819a55', '#8fa35c', '#76904e', '#9aa766'];
const PLATE = '#76808a';
const BARK = '#80624a';
const CROWNS = ['#5f9440', '#79ab48', '#4d8140', '#93b852'];
export const AMBER = new THREE.Color('#ffb23c');
export const RED = new THREE.Color('#ff2a1e');

// What each part is made of: rounded blobs { at, r: radii, size: of one stone, n: stones on its surface }, in its own frame.
// y runs up the limb, z to his back.
const BLOBS = {
  hips: [{ at: [0, 0, 0], r: [7, 4, 5], size: 4, n: 18 }],
  chest: [{ at: [0, 1.6, -0.3], r: [8.8, 5.6, 5.6], size: 4.6, n: 34 }, { at: [0, -4.4, -0.3], r: [6, 3.4, 4.4], size: 3.8, n: 14 },
    { at: [-7.2, 3.4, 0], r: [3.4, 3.6, 3.8], size: 3.2, n: 9 }, { at: [7.2, 3.4, 0], r: [3.4, 3.6, 3.8], size: 3.2, n: 9 }],
  back: [{ at: [0, 0.6, 0], r: [7, 5.4, 4.2], size: 4.2, n: 18 }],
  head: [{ at: [0, 0.6, 0.9], r: [3.9, 4.2, 3.3], size: 2.6, n: 16 }],
  upperArm: [{ at: [0, 2.4, 0], r: [2.9, 4.2, 2.9], size: 3, n: 8 }, { at: [0, -3, 0], r: [2.4, 3.8, 2.4], size: 2.6, n: 6 }],
  forearm: [{ at: [0, 2.6, 0], r: [2.3, 3.6, 2.3], size: 2.4, n: 6 }, { at: [0, -2, 0], r: [3.1, 4, 3.1], size: 2.9, n: 10 }],
  hand: [{ at: [0, 0, 0], r: [2.3, 2.3, 1.9], size: 2.2, n: 8 }],
  thigh: [{ at: [0, 2, 0], r: [3.4, 4.6, 3.6], size: 3.4, n: 10 }, { at: [0, -3.4, 0], r: [2.7, 3, 2.9], size: 2.8, n: 6 }],
  shin: [{ at: [0, 2.6, 0], r: [2.6, 3.4, 2.7], size: 2.6, n: 6 }, { at: [0, -2.4, 0], r: [3.4, 4, 3.5], size: 3.2, n: 10 }],
  foot: [{ at: [0, -0.1, -0.4], r: [3.1, 1.6, 4.3], size: 2.6, n: 14 }],
};
// The toes, three great stones
const TOES = [-2.1, 0, 2.1].map((x) => ({ at: [x, -0.5, -4.4], scale: [2.1, 1.9, 2.6] }));
// The fingers of a hand: each two stones, hanging down and curled a little
const FINGERS = [-1.6, -0.55, 0.55, 1.6].flatMap((x) => [{ at: [x, -2.5, -0.3], scale: [1, 1.9, 1.1] }, { at: [x, -3.9, -0.8], scale: [0.85, 1.5, 0.95] }]);

// Things that stay level on him: the garden on his back with its hut, and the trees. on: the part, at: in its frame
export const PLATEAU = { on: 'chest', at: [3.4, 3.8, 9.4], wide: 10, deep: 9 };
// The goat path up the sleeping hill, in his frame. The last step is the garden.
export const PATH = [[21, 0, 23], [20, 6, 9], [16.5, 12, -3]];
const [FLAT, PAST, WIDE, NARROW] = [2.5, 1.5, 4, 2.5]; // metres: the level landing at each bend, and half widths
// The path as strips { a, b, half }, from its foot to `garden`. At each bend it is level and wide for a few metres and
// reaches past the bend, so that she can cut a corner or walk too far.
export function goatWay(garden) {
  const points = [...PATH.map((p) => v(...p)), garden];
  const along = (from, to, far) => to.clone().sub(from).setY(0).setLength(far).add(from);
  const strips = [];
  let start = points[0];
  for (let i = 1; i + 1 < points.length; i++) {
    const bend = points[i];
    const [into, out] = [along(bend, points[i - 1], FLAT), along(bend, points[i + 1], FLAT)];
    strips.push({ a: start, b: into, half: NARROW },
      { a: into, b: along(bend, points[i - 1], -PAST), half: WIDE },
      { a: along(bend, points[i + 1], -PAST), b: out, half: WIDE });
    start = out;
  }
  strips.push({ a: start, b: garden, half: NARROW });
  return strips;
}
const HUT = [3.3, 3.2]; // on the garden: to its right and back
export const TREES = [
  { on: 'chest', at: [-7.6, 6.6, 2.4], high: 6.5 }, { on: 'chest', at: [-7.4, 2.4, 7.4], high: 5 }, { on: 'chest', at: [10.2, 5.4, -0.6], high: 5 },
  { on: 'chest', at: [-9.4, 5.6, -1.4], high: 4 }, { on: 'back', at: [-2.4, -3.4, 3.4], high: 4.4 }, { on: 'chest', at: [-8.6, 1.6, 6], high: 3.8 },
];

const quatTo = (normal, roll = 0) => new THREE.Quaternion().setFromUnitVectors(v(0, 0, -1), normal.clone().normalize())
  .multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), roll));
const matrixOf = (at, scale, quaternion = new THREE.Quaternion()) => new THREE.Matrix4().compose(at, quaternion, scale);
const kindOf = (name) => name.replace(/[LR]$/, '');

const standing = solve(POSES.stand);
const lying = solve(POSES.sleep);

// How much a place on a part looks up, standing and asleep. Moss grows where it does.
function skyward(part, normal) {
  const up = (pose) => normal.clone().applyQuaternion(pose.parts[part].quaternion).y;
  return Math.max(up(standing), up(lying));
}

function stone(list, part, at, scale, quaternion, more = {}) {
  list.push({ part, at, scale, quaternion, geometry: 'b', color: GREYS[list.length % GREYS.length], matter: 'rock', ...more });
  return list[list.length - 1];
}

// All stones of his body, as data: { part, at, scale, quaternion, geometry, color, matter, plate?, isLoose? }
export function buildStones() {
  const list = [];
  let seed = 0;
  for (const part of PARTS) {
    const side = part.endsWith('L') ? -1 : part.endsWith('R') ? 1 : 0;
    for (const { at, r, size, n } of BLOBS[kindOf(part)]) {
      const middle = v(...at);
      const radii = v(...r);
      // A core stone, so that one never looks through him
      // The core is the great rock that the part is; the others lie on it like scales. A wide part has two, turned
      // differently, so that no face of a rock is large enough to look flat.
      const cores = part === 'head' ? [] : radii.x > 5.5 ? [-0.36, 0.36] : [0];
      for (const off of cores) {
        const wide = radii.clone().multiply(v(off ? 0.82 : 1.45, off ? 1.2 : 1.45, off ? 1.2 : 1.45));
        const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(off * 1.1, (seed % 5) * 0.3 - 0.6 + off * 3, off * 0.8));
        stone(list, part, middle.clone().add(v(off * radii.x, 0, 0)), wide, turn, { geometry: 'a', color: '#8f9087', isCore: true });
      }
      for (let i = 0; i < n; i++) {
        seed += 1;
        const y = 1 - (2 * i + 1) / n;
        const flat = Math.sqrt(1 - y * y);
        const angle = i * 2.39996 + seed;
        const normal = v(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
        if (part === 'head' && normal.z < -0.45 && normal.y < 0.6) continue; // the face is there
        const place = normal.clone().multiply(radii).multiplyScalar(0.8).add(middle);
        const grown = Math.min(5.2, size * (0.85 + 0.45 * luck(seed, 1) ** 2));
        const outward = normal.clone().divide(radii).normalize();
        const moss = skyward(part, outward);
        const isMossy = moss > 0.45 && luck(seed, 2) < moss;
        const twist = new THREE.Quaternion().setFromAxisAngle(UP, luck(seed, 3) * 6.28);
        const lean = new THREE.Quaternion().setFromUnitVectors(UP, outward.y < -0.9 ? v(0, -1, 0.1).normalize() : outward);
        stone(list, part, place, v(grown * (1.1 + 0.25 * luck(seed, 4)), grown * (0.55 + 0.2 * luck(seed, 5)), grown * (1.05 + 0.25 * luck(seed, 6))), lean.multiply(twist), {
          geometry: grown > 3.3 || kindOf(part) === 'foot' ? 'a' : 'b',
          color: isMossy ? MOSSY[seed % MOSSY.length] : GREYS[seed % GREYS.length],
          matter: isMossy ? 'mossy' : 'rock',
        });
      }
    }
    if (kindOf(part) === 'foot') for (const toe of TOES) stone(list, part, v(...toe.at), v(...toe.scale), new THREE.Quaternion(), { geometry: 'a' });
    if (kindOf(part) === 'hand') {
      for (const f of FINGERS) stone(list, part, v(...f.at), v(...f.scale), new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), 0.25), { geometry: 'b', color: '#989990' });
      stone(list, part, v(-side * 2.4, -1.4, -0.9), v(1.2, 2.6, 1.3), new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -side * 0.5), { geometry: 'b' });
    }
  }
  // Great stones round his face, so that it looks out of the rock: a heavy cap, temples, jaws
  const FRAME = [[0, 5.2, -1.7, 3.8, 3, 4.4, 0.05, 'mossy'], [-2.9, 4.7, -1.3, 3.6, 2.8, 4, 0.45, 'mossy'], [2.9, 4.8, -1.2, 3.5, 2.7, 3.8, -0.4], [-4.6, 2.6, -1.4, 2.8, 4.6, 3.8, 0.3], [4.6, 2.4, -1.4, 2.8, 4.8, 3.8, -0.35], [-4.4, -2, -1.6, 2.6, 4.4, 3.4, -0.2],
    [4.4, -2.2, -1.6, 2.6, 4.2, 3.4, 0.25], [-2.4, -5, -1.4, 3.4, 2.2, 3, 0.35], [2.4, -5.1, -1.4, 3.4, 2.2, 3, -0.35]];
  FRAME.forEach(([x, y, z, wide, high, deep, roll, matter], i) => {
    stone(list, 'head', v(x, y, z), v(wide, high, deep), new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), roll), { geometry: 'a', color: matter ? MOSSY[1] : GREYS[i % GREYS.length], matter: matter ?? 'rock' });
  });
  // The plates: a slab of dark slate with a few lesser ones on it
  for (const [name, { part, at, normal, wide, high }] of Object.entries(PLATES)) {
    const out = v(...normal).normalize();
    const turned = quatTo(out);
    const across = v(1, 0, 0).applyQuaternion(turned);
    const upward = v(0, 1, 0).applyQuaternion(turned);
    const place = (x, y, z) => v(...at).addScaledVector(across, x * wide).addScaledVector(upward, y * high).addScaledVector(out, z);
    stone(list, part, place(0, 0, 0), v(wide, high, 1.5), turned, { geometry: 'a', color: PLATE, plate: name });
    [[-0.3, 0.27], [0.31, 0.25], [-0.27, -0.29], [0.29, -0.27]].forEach(([x, y], i) => {
      seed += 1;
      stone(list, part, place(x, y, 0.55), v(wide * 0.36, high * 0.34, 1), quatTo(out, luck(seed, 7) - 0.5), { geometry: 'c', color: i % 2 ? '#828b92' : '#6b757f', plate: name });
    });
  }
  // Turf on everything that lies uppermost while he sleeps, so that he is a green hill. Much of it falls off when he rises.
  const tops = [];
  for (let x = -16; x <= 16; x += 4.1) {
    for (let z = -13; z <= 17; z += 4.1) {
      const jx = x + (luck(tops.length + x, z) - 0.5) * 2;
      const jz = z + (luck(z, x) - 0.5) * 2;
      let best = null;
      for (const s of list) {
        if (s.part === 'head' || s.plate) continue;
        const world = s.at.clone().applyMatrix4(lying.parts[s.part].matrix);
        const reach = Math.max(s.scale.x, s.scale.z) * 0.5;
        if (Math.hypot(world.x - jx, world.z - jz) > reach + 1.2) continue;
        const top = world.y + s.scale.y * 0.4;
        if (!best || top > best.top) best = { top, part: s.part };
      }
      if (best && best.top > 2) tops.push({ ...best, x: jx, z: jz });
    }
  }
  tops.forEach(({ x, z, top, part }, i) => {
    const inverse = lying.parts[part].matrix.clone().invert();
    // Rounded humps that lie along the slope of the hill
    const slope = new THREE.Quaternion().setFromUnitVectors(UP, v(x / 30, 1, (z - 3) / 30).normalize());
    const world = new THREE.Matrix4().compose(v(x, top - 0.9, z), slope.multiply(new THREE.Quaternion().setFromAxisAngle(UP, i * 1.7)), v(5.8, 2.6 + luck(i, 40), 5.4));
    const local = inverse.multiply(world);
    const [at, quaternion, scale] = [v(0, 0, 0), new THREE.Quaternion(), v(0, 0, 0)];
    local.decompose(at, quaternion, scale);
    if (list.length < MOST_STONES) stone(list, part, at, scale, quaternion, { geometry: 'b', color: TURF[i % TURF.length], matter: 'mossy', isLoose: i % 3 !== 0, isTurf: true, top: v(x, top + 0.35, z) });
  });
  return list;
}

// Places in the lists that are not stones of his body: a boulder of six, pebbles that hop, and the trunks of his trees
const BOULDER = [[0, 0, 0, 3.6], [1.3, 0.5, 0.2, 2], [-1.1, 0.7, -0.6, 2.2], [0.2, -1.1, 0.8, 2], [-0.4, 0.2, 1.4, 1.8], [0.5, 1.2, -0.9, 1.7]];
const PEBBLES = 28;
const EXTRA = { a: BOULDER.length, c: PEBBLES + 6 };

// ---- Made shapes ----
// A rock of the pack in a box of one metre
function unitRock(source) {
  const geometry = source.clone();
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(v(0, 0, 0));
  const middle = geometry.boundingBox.getCenter(v(0, 0, 0));
  geometry.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  // The paint of the world's pieces takes a colour at each corner too.
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3));
  return markSurface(geometry);
}

const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - (((y - cy) / ry) ** 2));

// How far the face stands out at (u, w), both from -1 to 1: one face of stone, old and full of sorrow.
export function faceAt(u, w) {
  const side = Math.abs(u);
  let out = 0.9 * Math.sqrt(Math.max(0, 1 - u * u * 0.8 - w * w * 0.55)); // the roundness of the head
  // The brow hangs heavy, and its inner ends are drawn up: sorrow.
  const brow = 0.36 - 0.22 * Math.min(1, side / 0.75);
  out += 0.9 * Math.exp(-(((w - brow) / 0.11) ** 2)) * smooth(side, 0.02, 0.14) * (1 - smooth(side, 0.7, 0.9));
  out -= 0.8 * bump(side, w, 0.36, 0.07, 0.22, 0.14); // the sockets of his eyes
  out += 0.26 * bump(side, w, 0.36, 0.035, 0.17, 0.085); // the heavy lids in them
  out -= 0.2 * Math.exp(-(((w - (0.03 - 0.3 * (side - 0.36) ** 2)) / 0.018) ** 2)) * bump(side, 0, 0.36, 0, 0.17, 1); // the line where a lid closes
  // A long nose
  const long = smooth(w, -0.34, -0.22) * (1 - smooth(w, 0.14, 0.32));
  out += long * (0.62 - 0.5 * w) * Math.exp(-((u / (0.11 - 0.07 * Math.min(0, w))) ** 2));
  out += 0.2 * bump(side, w, 0.15, -0.25, 0.08, 0.06);
  out += 0.22 * bump(side, w, 0.55, -0.14, 0.2, 0.14); // cheeks
  // The mouth, with its corners drawn down
  const mouth = -0.48 - 0.16 * Math.min(1, side / 0.46) ** 2;
  const wide = 1 - smooth(side, 0.4, 0.52);
  out -= 0.3 * Math.exp(-(((w - mouth) / 0.035) ** 2)) * wide;
  out += 0.22 * Math.exp(-(((w - mouth - 0.075) / 0.045) ** 2)) * wide + 0.17 * Math.exp(-(((w - mouth + 0.085) / 0.05) ** 2)) * wide;
  // Deep folds from the nose down past the mouth
  out -= 0.14 * Math.exp(-(((side - (0.2 + 0.55 * Math.max(0, -0.2 - w))) / 0.04) ** 2)) * smooth(w, -0.72, -0.6) * (1 - smooth(w, -0.28, -0.18));
  out += 0.3 * bump(u, w, 0, -0.82, 0.34, 0.14); // chin
  for (const line of [0.55, 0.68]) out -= 0.07 * Math.exp(-(((w - line + 0.05 * Math.cos(u * 5)) / 0.022) ** 2)) * (1 - smooth(side, 0.4, 0.7));
  return out;
}

// The face as a mesh, one metre wide and high, looking to -z. Grooves are dark and moss sits on what looks up.
export function faceGeometry() {
  const COLUMNS = 44;
  const ROWS = 52;
  const points = [];
  const colors = [];
  const index = [];
  const [stoneColor, dark, moss] = ['#a29f90', '#35383a', '#728f42'].map((c) => new THREE.Color(c));
  const shade = new THREE.Color();
  for (let j = 0; j <= ROWS; j++) {
    const w = (j / ROWS) * 2 - 1;
    const half = Math.sqrt(Math.max(0, 1 - Math.abs(w) ** 3 * 0.8)) * (w < 0 ? 1 + w * 0.18 : 1);
    for (let i = 0; i <= COLUMNS; i++) {
      const u = ((i / COLUMNS) * 2 - 1) * half;
      const rough = (noise(u * 7, w * 7, 41) - 0.5) * 0.09 + (noise(u * 19, w * 19, 42) - 0.5) * 0.035;
      const out = faceAt(u, w);
      const rim = Math.max(smooth(Math.abs(i / COLUMNS * 2 - 1), 0.86, 1), smooth(Math.abs(w), 0.88, 1));
      points.push(u / 2, w / 2, -(out + rough) * 0.3 + rim * 0.22);
      const around = (faceAt(u - 0.05, w) + faceAt(u + 0.05, w) + faceAt(u, w - 0.05) + faceAt(u, w + 0.05)) / 4;
      shade.copy(stoneColor).lerp(dark, THREE.MathUtils.clamp((around - out) * 24, 0, 1)).multiplyScalar(0.9 + noise(u * 4, w * 4, 43) * 0.22);
      shade.lerp(dark, 0.7 * bump(Math.abs(u), w, 0.36, 0.07, 0.19, 0.12)); // the dark of his eyes
      const grown = smooth(faceAt(u, w - 0.03) - faceAt(u, w + 0.03), 0.02, 0.16) * smooth(noise(u * 5, w * 5, 44), 0.35, 0.65);
      shade.lerp(moss, Math.max(grown, smooth(w, 0.66, 0.9) * smooth(noise(u * 6, w * 6, 45), 0.3, 0.6)));
      colors.push(shade.r, shade.g, shade.b);
      if (i < COLUMNS && j < ROWS) {
        const a = j * (COLUMNS + 1) + i;
        const b = a + COLUMNS + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
export const FACE = { at: v(0, -0.1, -2.5), size: v(8.8, 10, 7.6) }; // on the head

// A lumpy ball, for crowns, tufts of grass and hanging moss
function lumpGeometry() {
  const geometry = new THREE.IcosahedronGeometry(0.5, 1); // 80 triangles, there are many of them
  const { position } = geometry.attributes;
  const at = v(0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    at.multiplyScalar(0.72 + 0.6 * noise(at.x * 7 + at.y * 3, at.z * 7 - at.y * 5, 57));
    position.setXYZ(i, at.x, at.y, at.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function birdGeometry() {
  const wing = (s) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.25, s, 0.28, 0.12, 0, 0, 0.2, 0, 0, -0.25, 0, 0, 0.2, s, 0.28, 0.12], 3));
  const bird = mergeGeometries([wing(1), wing(-1)]);
  bird.computeVertexNormals();
  return bird;
}

// Glowing lines on him: zigzags over the surface. [part, from, to]
const CRACKS = [
  ['chest', [-5.4, 4.6, -5.2], [-1, 1.4, -6.6]], ['chest', [-1, 1.4, -6.6], [-3, -3.6, -4.7]], ['chest', [1.2, 0.6, -6.6], [6.2, -1.6, -5]], ['chest', [0.6, 3.6, -6], [4, 5.4, -4.6]],
  ['upperArmL', [-2.2, 3, -2.3], [-1.4, -3, -2.5]], ['upperArmR', [2.2, 3, -2.3], [1.4, -3, -2.5]], ['forearmL', [-1, 3, -2.5], [-1.8, -4, -3]], ['forearmR', [1, 3, -2.5], [1.8, -4, -3]],
  ['thighL', [-1, 3, -3.6], [0.6, -4, -3]], ['thighR', [1, 3, -3.6], [-0.6, -4, -3]], ['shinL', [1, 1, -3.3], [-1, -4.6, -3.4]], ['shinR', [-1, 1, -3.3], [1, -4.6, -3.4]],
  ['back', [-4, 3, 3.6], [1, -3, 4]], ['hips', [-3, 1.6, -4.8], [2, -2, -4.6]],
];

// The shepherd's hut on his back: plaster walls, a thatched roof, a dark door and a warm window, all in one shape.
export function hutGeometry() {
  const boxes = [
    ['#e6d6b4', [4.2, 2.6, 3.2], [0, 1.3, 0]], ['#7a5a3a', [4.4, 0.25, 3.4], [0, 2.6, 0]], ['#8d8a80', [4.5, 0.5, 3.5], [0, 0.1, 0]],
    ['#b98a4a', [5, 0.3, 2.5], [0, 3.45, -0.95], 0.66], ['#a87a3f', [5, 0.3, 2.5], [0, 3.45, 0.95], -0.66], ['#8a6434', [5.1, 0.25, 0.4], [0, 4.22, 0]],
    ['#d9c7a2', [4.1, 0.6, 2], [0, 2.95, 0]], ['#d9c7a2', [4.1, 0.55, 1], [0, 3.5, 0]],
    ['#5a3b26', [0.9, 1.7, 0.15], [-0.8, 0.95, -1.62]], ['#ffd98a', [0.8, 0.7, 0.15], [1, 1.5, -1.62]], ['#7a5a3a', [1, 0.12, 0.2], [1, 1.5, -1.65]],
    ['#8d8a80', [0.6, 1.7, 0.6], [1.4, 4, 0.5]],
    ['#8b8b80', [4.1, 2.4, 3.1], [0, -1.2, 0]], ['#77786f', [3.2, 3, 2.4], [0, -3.6, 0]], // the footing that reaches into the hill
  ];
  return mergeGeometries(boxes.map(([color, size, at, roll = 0]) => {
    const geometry = new THREE.BoxGeometry(...size).rotateX(roll).translate(...at).toNonIndexed();
    const c = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }));
}

// ---- The body in the world ----
// scene, materials: world.pieceMaterials. structureSite: kept on each of the 16 structures.
export function createStoneGiantShape(scene, materials) {
  const root = new THREE.Matrix4();
  const at = v(0, 0, 0);
  let facing = 0;
  const pose = solve(POSES.sleep);
  const worlds = Object.fromEntries(PARTS.map((name) => [name, new THREE.Matrix4()]));
  const pieces = Object.fromEntries(PARTS.map((name) => [name, []]));
  const all = [];
  const loose = [];

  const stones = buildStones();
  const sources = { a: unitRock(packRocks.round0.far), b: unitRock(packRocks.round1.far), c: unitRock(packRocks.slab0.far) };
  const lists = {};
  const firstExtra = {}; // where the places begin that are no stone of his
  const group = new THREE.Group();
  group.name = 'stone-giant';
  scene.add(group);
  function instanced(geometry, material, count, { shadows = true, depth = null } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    mesh.castShadow = mesh.receiveShadow = shadows;
    if (depth) mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }
  for (const key of ['a', 'b', 'c']) {
    const mine = stones.filter((s) => s.geometry === key);
    if (mine.length === 0) continue;
    const room = mine.length + (EXTRA[key] ?? 0);
    const matter = new THREE.InstancedBufferAttribute(new Float32Array(room).fill(matterNumber('rock', v(0, 0, 0))), 1);
    sources[key].setAttribute('matter', matter);
    lists[key] = instanced(sources[key], materials.solid, room, { depth: materials.solid.shadow });
    firstExtra[key] = mine.length;
    for (let i = mine.length; i < room; i++) lists[key].setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    mine.forEach((s, i) => {
      const piece = createPiece({ shape: 'giant-rock', position: s.at, scale: s.scale, color: s.color, matter: matterNumber(s.matter, s.at), lives: { part: 'creature' } });
      piece.worn = true; // drawn here
      piece.passes = true; // loose, it meets only the ground
      piece.radius = Math.min(s.scale.x, s.scale.y, s.scale.z) / 2;
      matter.array[i] = piece.matter;
      const own = { piece, data: s, key, i, local: matrixOf(s.at, s.scale, s.quaternion), age: 0 };
      pieces[s.part].push(piece);
      all.push(own);
    });
  }
  const owner = new Map(all.map((own) => [own.piece, own]));

  const faceMaterial = createPaint({ vertexColors: true, side: THREE.DoubleSide });
  const face = new THREE.Mesh(faceGeometry(), faceMaterial);
  face.castShadow = face.receiveShadow = true;
  face.matrixAutoUpdate = false;
  group.add(face);
  const faceLocal = matrixOf(FACE.at, FACE.size);

  // ---- Leaves: trees, grass, hanging moss ----
  const leaves = []; // { on | mount, local, color, shiver, falls, isGone }
  const logs = []; // the same, drawn as stones are
  TREES.forEach((tree, t) => {
    const trunk = tree.high * 0.55;
    logs.push({ mount: tree, local: matrixOf(v(0, trunk / 2 - 0.4, 0), v(tree.high * 0.13, trunk + 0.8, tree.high * 0.13)), color: BARK });
    [[0, 0.72, 0, 0.62], [-0.22, 0.56, 0.1, 0.42], [0.24, 0.6, -0.08, 0.4], [0.02, 0.95, 0.03, 0.38]].forEach(([x, y, z, size], i) => {
      leaves.push({ mount: tree, local: matrixOf(v(x * tree.high, y * tree.high, z * tree.high), v(size, size * 0.8, size).multiplyScalar(tree.high), new THREE.Quaternion().setFromAxisAngle(UP, t * 2 + i)), color: CROWNS[(t + i) % CROWNS.length], shiver: t + i });
    });
  });
  // Tufts on the turf, and bearded moss that hangs under chin, arms and belly
  stones.filter((s) => s.isTurf).forEach((s, i) => {
    for (let k = 0; k < 2; k++) {
      const world = matrixOf(s.top.clone().add(v(luck(i, k) * 3 - 1.5, 0.2, luck(k, i) * 3 - 1.5)), v(1.3, 0.75 + luck(i, k + 4), 1.3).multiplyScalar(0.6 + luck(i, k + 8)), new THREE.Quaternion().setFromAxisAngle(UP, i + k));
      leaves.push({ on: s.part, local: lying.parts[s.part].matrix.clone().invert().multiply(world), color: TURF[(i + k) % TURF.length], falls: k === 1 && i % 2 === 0 });
    }
  });
  const BEARDS = [
    ['head', 0, -4.6, -2.6, 1.2, 5], ['head', -1.6, -4.2, -2.4, 1, 3.6], ['head', 1.7, -4.3, -2.4, 0.9, 3.9], ['head', -0.8, -4.9, -2, 0.8, 3], ['head', 0.9, -5, -1.9, 0.9, 3.4],
    ['upperArmL', -1.4, -5.4, 0.6, 1.2, 3.4], ['upperArmR', 1.4, -5.4, 0.6, 1.1, 3], ['forearmL', -2.6, 0.6, 1.4, 1, 3.4], ['forearmR', 2.6, 0.2, 1.4, 1, 3.6], ['chest', -10, 1, 1.4, 1.4, 4.4], ['chest', 10, 1.2, 1.2, 1.4, 4],
    ['chest', -5, -5.4, -4, 1.3, 3.4], ['chest', 4.6, -5.6, -3.8, 1.2, 3], ['hips', -5, -3.2, -2, 1.4, 4], ['hips', 5.4, -3.2, -1.4, 1.4, 4.4], ['back', -4.6, -4.6, 2, 1.6, 4.6], ['back', 4, -4.8, 2.2, 1.5, 4],
  ];
  BEARDS.forEach(([on, x, y, z, thick, long], i) => {
    for (let k = 0; k < 2; k++) {
      leaves.push({ on, local: matrixOf(v(x + k * 0.5 - 0.25, y - k * long * 0.4, z), v(thick * (1 - k * 0.3), long * (1 - k * 0.3), thick * 0.7)), color: i % 2 ? '#7d8f56' : '#93a066', shiver: i, isMoss: true });
    }
  });
  const leafMesh = instanced(lumpGeometry(), createPaint({ color: '#ffffff' }), leaves.length);
  const trunkPlace = (i) => firstExtra.c + PEBBLES + i;
  const shown = new THREE.Color();
  leaves.forEach((leaf, i) => leafMesh.setColorAt(i, shown.set(leaf.color)));
  logs.forEach((log, i) => {
    lists.c.setColorAt(trunkPlace(i), shown.set(log.color));
    lists.c.geometry.attributes.matter.array[trunkPlace(i)] = matterNumber('bark', v(i, 0, 0));
  });
  // The goat path: flat pale rocks, one over the edge of the next, so that she sees from its foot where to walk
  const stepGeometry = unitRock(packRocks.slab0.far);
  const stepPlaces = goatWay(v(...PLATEAU.at).applyMatrix4(lying.parts[PLATEAU.on].matrix)).flatMap(({ a, b }, i) => {
    const way = b.clone().sub(a);
    const count = Math.ceil(Math.hypot(way.x, way.z) / 1.1);
    const yaw = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(way.x, way.z));
    return Array.from({ length: count }, (_, k) => {
      const askew = new THREE.Quaternion().setFromAxisAngle(UP, (luck(k, i) - 0.5) * 0.6);
      // thick, so that it rests on the slope instead of hanging in the air; its top is where she walks
      return matrixOf(a.clone().lerp(b, k / count).add(v(luck(i, k + 3) - 0.5, -0.85, 0)), v(2.8 + luck(i, k), 1.7, 1.9), askew.multiply(yaw));
    });
  });
  const stepMesh = instanced(stepGeometry, createPaint({ color: '#ffffff' }), stepPlaces.length, { shadows: false });
  stepMesh.matrixAutoUpdate = false;
  stepPlaces.forEach((place, i) => {
    stepMesh.setMatrixAt(i, place);
    stepMesh.setColorAt(i, new THREE.Color(i % 2 ? '#e3d3a4' : '#cdb982'));
  });
  const hutMaterial = createPaint({ vertexColors: true });
  const hut = new THREE.Mesh(hutGeometry(), hutMaterial);
  hut.castShadow = hut.receiveShadow = true;
  hut.matrixAutoUpdate = false;
  group.add(hut);
  const hutLocal = new THREE.Matrix4().makeTranslation(HUT[0], 0, HUT[1]);

  // ---- Glow: cracks, the red splinter, his eyes ----
  const glows = [];
  CRACKS.forEach(([part, from, to], n) => {
    const [a, b] = [v(...from), v(...to)];
    const STEPS = 6;
    let before = a.clone();
    for (let i = 1; i <= STEPS; i++) {
      const next = a.clone().lerp(b, i / STEPS);
      if (i < STEPS) next.add(v(luck(n, i) - 0.5, (luck(i, n) - 0.5) * 0.4, (luck(n + i, 3) - 0.5) * 0.5).multiplyScalar(1.5));
      const way = next.clone().sub(before);
      glows.push({ part, kind: 'crack', local: matrixOf(before.clone().add(next).multiplyScalar(0.5), v(0.6 - i * 0.05, way.length() + 0.25, 0.6), new THREE.Quaternion().setFromUnitVectors(UP, way.normalize())) });
      before = next;
    }
  });
  // On a plate they show only when it is cracked, more with each stage.
  for (const [name, { part, at: middle, normal, wide, high }] of Object.entries(PLATES)) {
    const turned = quatTo(v(...normal));
    for (let stage = 1; stage <= 2; stage++) {
      for (let i = 0; i < 6; i++) {
        const angle = stage * 1.3 + i * 1.047;
        const reach = 0.3 + 0.16 * (i % 2);
        const spot = v(Math.cos(angle) * wide * reach * 0.6, Math.sin(angle) * high * reach * 0.6, -1.3).applyQuaternion(turned).add(v(...middle));
        const along = turned.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), angle - Math.PI / 2 + (i % 3 - 1) * 0.5));
        glows.push({ part, kind: 'plate', plate: name, stage, local: matrixOf(spot, v(0.3, Math.min(wide, high) * reach, 0.3), along) });
      }
    }
    // The old sign on each plate, so that she sees where to strike
    for (const [x, y, roll, long] of [[0, 0.1, 0, 0.45], [-0.11, 0.05, 0.75, 0.25], [0.11, 0.05, -0.75, 0.25], [0, -0.2, 1.57, 0.22]]) {
      const spot = v(x * wide, y * high, -1.4).applyQuaternion(turned).add(v(...middle));
      glows.push({ part, kind: 'sign', plate: name, local: matrixOf(spot, v(0.22, long * high, 0.22), turned.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), roll))) });
    }
  }
  for (let i = 0; i < 7; i++) {
    const lean = i ? new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(i * 2.6) * 0.9, 0, Math.cos(i * 2.6) * 0.9)) : new THREE.Quaternion();
    glows.push({ part: SPLINTER.part, kind: 'splinter', local: matrixOf(SPLINTER.at.clone().add(v(0, 0.4, i ? -0.2 : -0.6).applyQuaternion(lean)), v(i ? 0.8 : 1.5, i ? 3.2 : 5.2, i ? 0.8 : 1.5), lean) });
  }
  for (const side of [-1, 1]) {
    const x = side * 0.18 * FACE.size.x;
    const where = v(FACE.at.x + x, FACE.at.y + 0.02 * FACE.size.y, FACE.at.z - (faceAt(side * 0.36, 0.035) * 0.3) * FACE.size.z - 0.06);
    glows.push({ part: 'head', kind: 'eye', local: matrixOf(where, v(1.7, 0.6, 0.5), new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -side * 0.2)) });
  }
  const glowMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });
  const glowMesh = instanced(new THREE.OctahedronGeometry(0.5, 0), glowMaterial, glows.length, { shadows: false });
  glows.forEach((_, i) => glowMesh.setColorAt(i, AMBER));

  // ---- Birds ----
  const BIRDS = 14;
  const birdMesh = instanced(birdGeometry(), new THREE.MeshBasicMaterial({ color: '#2d3140', side: THREE.DoubleSide }), BIRDS, { shadows: false });
  let flown = 0; // 0 they sit in the trees, 1 they circle him

  const matrix = new THREE.Matrix4();
  const mounts = new Map(); // mount → matrix in the world
  const [place, size, spot] = [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)];
  const turn = new THREE.Quaternion();
  const yaw = new THREE.Quaternion();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let time = 0;

  const fallen = new Map(); // part of a lost arm → where it lies, instead of where it hung
  const falls = []; // { parts, from: Matrix4 of the forearm, to, age }
  const pebbles = []; // { at, velocity }
  const gone = new Set(); // plates and arms that are off: their glow and face go with them
  const armOf = { forearmL: 'armL', handL: 'armL', forearmR: 'armR', handR: 'armR' };
  let lost = new Set(); // 'armL', 'armR'

  // A level place on him, in the world: it moves with its part, but never tips.
  function mountPoint(mount, out = v(0, 0, 0)) {
    return out.set(...mount.at).applyMatrix4(worlds[mount.on]);
  }

  function setPose(next, where, turnedTo) {
    at.copy(where);
    facing = turnedTo;
    solve(next, pose);
    root.makeRotationY(facing).setPosition(at);
    for (const name of PARTS) worlds[name].multiplyMatrices(root, pose.parts[name].matrix);
    yaw.setFromAxisAngle(UP, facing);
    for (const mount of [PLATEAU, ...TREES]) {
      const m = mounts.get(mount) ?? mounts.set(mount, new THREE.Matrix4()).get(mount);
      m.compose(mountPoint(mount, place), yaw, size.set(1, 1, 1));
    }
  }

  // Whether a place of his is in the way of her view, when she is on him. see: { from, to, floor }
  const sight = v(0, 0, 0);
  const near = v(0, 0, 0);
  function isInTheWay(x, y, z, r, see) {
    if (!see || y < see.floor + 0.2) return false;
    sight.subVectors(see.to, see.from);
    const share = THREE.MathUtils.clamp(near.set(x, y, z).sub(see.from).dot(sight) / (sight.lengthSq() || 1), 0, 0.92);
    return near.copy(see.from).addScaledVector(sight, share).distanceTo(spot.set(x, y, z)) < r + 1.2;
  }

  function drawStones(dt, warn, see) {
    loose.length = 0;
    for (const own of all) {
      const { piece, data, key, i } = own;
      const mesh = lists[key];
      if (piece.state === 'solid') {
        matrix.multiplyMatrices(fallen.get(data.part) ?? worlds[data.part], own.local);
        if (warn && warn.part === data.part) {
          matrix.elements[12] += Math.sin(time * 41 + i) * 0.14 * warn.share;
          matrix.elements[13] += Math.sin(time * 47 + i * 2) * 0.14 * warn.share;
        }
        matrix.decompose(piece.position, piece.rotation, size);
        piece.home.position.copy(piece.position);
        const { x, y, z } = piece.position;
        mesh.setMatrixAt(i, isInTheWay(x, y, z, Math.max(size.x, size.y, size.z) / 2, see) ? hidden : matrix);
      } else if (piece.state === 'gone' || piece.state === 'swallowed' || piece.scale.x < 0.01) mesh.setMatrixAt(i, hidden);
      else {
        if (piece.state === 'loose' || piece.state === 'resting') {
          own.age += dt;
          loose.push(own);
        }
        mesh.setMatrixAt(i, matrix.compose(piece.position, piece.rotation, piece.scale));
      }
      mesh.setColorAt(i, piece.color);
    }
    // Nothing lies about for ever, and never too much at once.
    const over = loose.length - MOST_LOOSE;
    if (over > 0) loose.sort((a, b) => b.age - a.age);
    loose.forEach((own, i) => {
      if (i < over || own.age > CRUMBLES) own.isCrumbled = true;
      if (!own.isCrumbled) return;
      own.piece.scale.multiplyScalar(Math.exp(-dt * 5));
      if (own.piece.scale.x < 0.12) vanish(own.piece);
    });
    for (const key in lists) lists[key].instanceMatrix.needsUpdate = lists[key].instanceColor.needsUpdate = true;
  }

  function drawLeaves(shiver, see) {
    const set = (mesh, list, place) => list.forEach((leaf, i) => {
      if (leaf.isGone) return mesh.setMatrixAt(place(i), hidden);
      matrix.multiplyMatrices(leaf.mount ? mounts.get(leaf.mount) : fallen.get(leaf.on) ?? worlds[leaf.on], leaf.local);
      if (leaf.shiver !== undefined) {
        const sway = 0.09 * Math.sin(time * 1.3 + leaf.shiver * 2.1) + shiver * 0.5 * Math.sin(time * 27 + leaf.shiver);
        matrix.elements[12] += sway;
        matrix.elements[14] += sway * 0.6;
      }
      const e = matrix.elements;
      mesh.setMatrixAt(place(i), isInTheWay(e[12], e[13], e[14], Math.hypot(e[0], e[1], e[2]) / 2, see) ? hidden : matrix);
    });
    set(leafMesh, leaves, (i) => i);
    set(lists.c, logs, trunkPlace);
    leafMesh.instanceMatrix.needsUpdate = lists.c.instanceMatrix.needsUpdate = true;
  }

  // eyes, heart: from 0 to 1. anger: cracks turn from amber to red. plates: { name: stage }
  function drawGlow({ eyes = 0, anger = 0, heart = 0.3, plates = {}, wake = 1, warn = null, night = 0 }) {
    const beat = 0.75 + 0.25 * Math.sin(time * (2 + anger * 3));
    glows.forEach((glow, i) => {
      let isShown = !lost.has(armOf[glow.part]) && !(glow.plate && gone.has(glow.plate));
      let strength = 1;
      shown.copy(AMBER).lerp(RED, anger);
      if (glow.kind === 'crack') strength = wake * (0.9 + 0.9 * beat);
      if (glow.kind === 'sign') strength = wake * (1.1 + 0.6 * beat);
      if (glow.kind === 'plate') {
        isShown &&= (plates[glow.plate] ?? 0) >= glow.stage;
        shown.copy(RED);
        strength = 2.4 * beat;
      }
      if (glow.kind === 'splinter') {
        shown.copy(RED);
        strength = (1.2 + 2.6 * heart) * beat;
        isShown &&= wake > 0.2;
      }
      if (glow.kind === 'eye') {
        shown.copy(AMBER).lerp(RED, anger * 0.7);
        strength = 4.5 * eyes;
        isShown &&= eyes > 0.02;
      }
      if (warn && warn.part === glow.part) {
        shown.copy(RED);
        strength = 2 + 2 * Math.sin(time * 22);
      }
      glowMesh.setColorAt(i, shown.multiplyScalar(strength));
      if (isShown) matrix.multiplyMatrices(worlds[glow.part], glow.local);
      // At night his eyes burn twice as large, so that they are seen from far.
      if (isShown && glow.kind === 'eye') matrix.scale(size.setScalar(1 + Math.min(1, night) * 0.9));
      glowMesh.setMatrixAt(i, isShown ? matrix : hidden);
    });
    glowMesh.instanceMatrix.needsUpdate = glowMesh.instanceColor.needsUpdate = true;
  }

  function drawBirds(dt, isUp) {
    flown = THREE.MathUtils.clamp(flown + (isUp ? dt / 2.5 : -dt / 4), 0, 1);
    const wake = smooth(flown, 0, 1);
    for (let i = 0; i < BIRDS; i++) {
      const angle = time * (0.32 + (i % 3) * 0.05) * (i % 2 ? 1 : -1) + i * 1.9;
      const far = 9 + (i % 5) * 3.2;
      place.set(Math.cos(angle) * far, 0, Math.sin(angle) * far).add(spot.setFromMatrixPosition(worlds.chest));
      place.y += 6 + (i % 4) * 2.6 + Math.sin(time * 0.9 + i) * 1.4;
      mountPoint(TREES[i % TREES.length], spot).y += TREES[i % TREES.length].high * 1.02;
      place.lerp(spot.addScalar((i % 3) * 0.2), 1 - wake);
      const flap = flown > 0.02 ? Math.sin(time * 9 + i * 2) : -1;
      turn.setFromAxisAngle(UP, -angle + (i % 2 ? Math.PI : 0));
      birdMesh.setMatrixAt(i, matrix.compose(place, turn, size.set(0.65, 0.25 + 0.8 * flap, 0.65)));
    }
    birdMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    at, pieces, stones: all, worlds, group,
    hutAt: (out = v(0, 0, 0)) => out.set(HUT[0], 1.8, HUT[1]).applyMatrix4(mounts.get(PLATEAU)),
    get facing() { return facing; },
    get pose() { return pose; },
    setPose,
    mountPoint,
    // A place on a part, in the world
    pointOn: (part, local, out = v(0, 0, 0)) => out.copy(local).applyMatrix4(worlds[part]),
    plateAt: (name, out = v(0, 0, 0)) => out.set(...PLATES[name].at).applyMatrix4(worlds[PLATES[name].part]),
    // look: see drawGlow, and { shiver: from 0 to 1, birds: whether they are up }
    draw(dt, look = {}) {
      time += dt;
      drawStones(dt, look.warn, look.see);
      drawLeaves(look.shiver ?? 0, look.see);
      drawGlow(look);
      face.matrix.multiplyMatrices(worlds.head, faceLocal);
      face.matrixWorldNeedsUpdate = true;
      hut.matrix.multiplyMatrices(mounts.get(PLATEAU), hutLocal);
      hut.matrixWorldNeedsUpdate = true;
      drawBirds(dt, look.birds ?? false);
      stepMesh.visible = look.path ?? false;
      stepMesh.matrix.copy(root);
      stepMesh.matrixWorldNeedsUpdate = true;
    },
    // A stone breaks off him.
    breakOff(piece, velocity) {
      const own = owner.get(piece);
      if (!own || piece.state !== 'solid') return false;
      own.age = 0;
      own.isCrumbled = false;
      loosen(piece, velocity);
      piece.spin.multiplyScalar(0.3);
      return true;
    },
    // The stones of a plate, of a part that are not its core, or of the turf that falls when he rises
    platePieces: (name) => all.filter((o) => o.data.plate === name && o.piece.state === 'solid').map((o) => o.piece),
    loosePieces: () => all.filter((o) => o.data.isLoose && o.piece.state === 'solid').map((o) => o.piece),
    shedTufts() { for (const leaf of leaves) if (leaf.falls) leaf.isGone = true; },
    losePlate(name) { gone.add(name); },
    // The boulder that he tears from his back. at: its middle, or null: none
    drawBoulder(at, spin = 0) {
      BOULDER.forEach(([x, y, z, size], i) => {
        if (!at) return lists.a.setMatrixAt(firstExtra.a + i, hidden);
        turn.setFromEuler(new THREE.Euler(spin + i, spin * 0.7 + i * 2, i));
        place.set(x, y, z).applyAxisAngle(UP, spin).add(at);
        lists.a.setMatrixAt(firstExtra.a + i, matrix.compose(place, turn, spot.setScalar(size)));
        lists.a.setColorAt(firstExtra.a + i, shown.set(i ? '#8d8f87' : '#77796f'));
      });
      lists.a.instanceMatrix.needsUpdate = lists.a.instanceColor.needsUpdate = true;
    },
    // Little stones hop up around a place where something heavy has come down.
    hop(at, strength = 1) {
      pebbles.length = 0;
      for (let i = 0; i < PEBBLES; i++) {
        const angle = i * 2.4;
        const far = 3 + (i % 7) * 1.1;
        pebbles.push({ at: v(at.x + Math.cos(angle) * far, at.y, at.z + Math.sin(angle) * far), floor: at.y, size: 0.2 + 0.4 * luck(i, 9), velocity: v(Math.cos(angle) * 2, (3 + 5 * luck(i, 12)) * strength, Math.sin(angle) * 2) });
      }
    },
    drawPebbles(dt) {
      for (let i = 0; i < PEBBLES; i++) {
        const p = pebbles[i];
        if (!p || p.at.y < p.floor - 0.4) {
          lists.c.setMatrixAt(firstExtra.c + i, hidden);
          continue;
        }
        p.velocity.y -= 18 * dt;
        p.at.addScaledVector(p.velocity, dt);
        turn.setFromEuler(new THREE.Euler(p.at.x * 3, p.at.y * 2, i));
        lists.c.setMatrixAt(firstExtra.c + i, matrix.compose(p.at, turn, spot.setScalar(p.size)));
        lists.c.setColorAt(firstExtra.c + i, shown.set('#8f8d80'));
      }
      lists.c.instanceMatrix.needsUpdate = lists.c.instanceColor.needsUpdate = true;
    },
    // The arm below the elbow comes off, falls, and stays lying. floorY: of the ground. Returns where it will lie.
    dropArm(side, floorY) {
      const fore = worlds[`forearm${side}`];
      const from = { position: v(0, 0, 0), quaternion: new THREE.Quaternion() };
      fore.decompose(from.position, from.quaternion, size);
      const out = v(side === 'L' ? -1 : 1, 0, -0.35).applyAxisAngle(UP, facing).normalize();
      const to = { position: from.position.clone().addScaledVector(out, 7).setY(floorY + 2.6), quaternion: new THREE.Quaternion().setFromUnitVectors(UP, out.clone().negate()) };
      const hand = fore.clone().invert().multiply(worlds[`hand${side}`]);
      falls.push({ side, from, to, hand, age: 0, matrix: new THREE.Matrix4().copy(fore), handMatrix: new THREE.Matrix4().copy(worlds[`hand${side}`]), landed: false });
      fallen.set(`forearm${side}`, falls.at(-1).matrix);
      fallen.set(`hand${side}`, falls.at(-1).handMatrix);
      lost.add(`arm${side}`);
      gone.add(`forearm${side}`);
      return to.position.clone().addScaledVector(out, 2);
    },
    // Returns the places of arms that have just struck the ground.
    fallArms(dt) {
      const struck = [];
      for (const one of falls) {
        if (one.landed) continue;
        one.age += dt;
        const t = Math.min(1, one.age / 1.3);
        place.lerpVectors(one.from.position, one.to.position, t);
        place.y = THREE.MathUtils.lerp(one.from.position.y, one.to.position.y, t * t);
        turn.slerpQuaternions(one.from.quaternion, one.to.quaternion, t * t);
        one.matrix.compose(place, turn, size.set(1, 1, 1));
        one.handMatrix.multiplyMatrices(one.matrix, one.hand);
        if (t === 1) {
          one.landed = true;
          struck.push(one.to.position);
        }
      }
      return struck;
    },
    // Fire: what grows near a place is black afterwards. Storm: the hanging moss near it is torn off.
    burnLeaves(at, reach, isTornOff = false) {
      let count = 0;
      leaves.forEach((leaf, i) => {
        if (leaf.isGone || spot.setFromMatrixPosition(matrix.multiplyMatrices(leaf.mount ? mounts.get(leaf.mount) : worlds[leaf.on], leaf.local)).distanceTo(at) > reach) return;
        if (isTornOff) leaf.isGone = leaf.isMoss || i % 3 === 0;
        else leafMesh.setColorAt(i, shown.set('#3a2f26'));
        count += 1;
      });
      if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
      return count;
    },
    // Stones that may be torn out near a place: not a core, not a plate
    stonesNear: (part, at, count) => all.filter((o) => o.data.part === part && !o.data.isCore && !o.data.plate && o.piece.state === 'solid')
      .sort((a, b) => a.piece.position.distanceToSquared(at) - b.piece.position.distanceToSquared(at)).slice(0, count).map((o) => o.piece),
    // Whole again, as at the start
    mend() {
      fallen.clear();
      falls.length = 0;
      leaves.forEach((leaf, i) => leafMesh.setColorAt(i, shown.set(leaf.color)));
      leafMesh.instanceColor.needsUpdate = true;
      gone.clear();
      lost = new Set();
      for (const leaf of leaves) leaf.isGone = false;
      for (const own of all) {
        const { piece, data } = own;
        own.age = 0;
        own.isCrumbled = false;
        piece.scale.copy(data.scale);
        piece.color.set(data.color);
        Object.assign(piece, { state: 'solid', part: null, burning: 0, charred: false, frozen: 0, frost: 0, thawed: null, crackIn: null, isBursting: false, black: false });
      }
    },
    dispose() {
      scene.remove(group);
      group.traverse((mesh) => { if (mesh.isMesh) { mesh.dispose?.(); mesh.geometry.dispose(); } });
      faceMaterial.dispose();
      hutMaterial.dispose();
    },
  };
}
