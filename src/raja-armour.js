// What the Demon Raja wears: black armour, great horns, an iron crown, a sword. All made here, in pieces.
// Modelled in metres round him as he stands with his arms out; he faces +z and his right is -x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance } from './noise.js';

const { PI, sin, cos, abs, sign, max } = Math;
const { lerp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const BLACK = '#211d2b';
export const DARK = '#141019';
const IRON = '#77708c';
const GOLD = '#8a6a3c';
const BONE = '#d8cbb8';
export const PURPLE = '#b45cff';
const RED = '#6e1424';

// Every corner has a colour, how strongly cracks of light run over it, and how much it shines by itself.
function finish(points, normals, colors, cracks, shines) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('crack', new THREE.Float32BufferAttribute(cracks, 1));
  geometry.setAttribute('shine', new THREE.Float32BufferAttribute(shines, 1));
  if (!normals) geometry.computeVertexNormals();
  return geometry;
}

// Flat faces from corners [a, b, c], [a, b, c] ... each with its look
function faces(list) {
  const points = [];
  const colors = [];
  const cracks = [];
  const shines = [];
  const tone = new THREE.Color();
  for (const { corners, color, crack = 0, shine = 0 } of list) {
    tone.set(color);
    for (const p of corners) {
      points.push(p.x, p.y, p.z);
      colors.push(tone.r, tone.g, tone.b);
      cracks.push(crack);
      shines.push(shine);
    }
  }
  return finish(points, null, colors, cracks, shines);
}
const quad = (a, b, c, d, look) => [{ corners: [a, b, c], ...look }, { corners: [a, c, d], ...look }];

// A curved plate: rings from below to above, each [y, half width, half depth, x, z]. It runs from angle `from` to `to`,
// 0 is in front and positive towards +x. square: how boxy it is. keel: how far its front comes to an edge.
export function shell(rings, { from = -PI, to = PI, around = 18, thick = 0.025, square = 0.8, keel = 0, color = BLACK, trim = IRON, crack = 1, lip = 0.018, inside = DARK } = {}) {
  const isRound = to - from > 2 * PI - 0.01;
  const power = (v) => sign(v) * abs(v) ** square;
  const at = ([y, rx, rz, x = 0, z = 0], angle, out) => V(
    x + power(sin(angle)) * (rx + out),
    y,
    z + power(cos(angle)) * (rz + out) + keel * max(0, cos(angle)) ** 8);
  // A narrow band at each end, standing a little out, is its rim.
  const [low, high] = [rings[0], rings.at(-1)];
  const towards = (a, b, share) => a.map((v, i) => lerp(v ?? 0, b[i] ?? 0, share));
  const size = (ring, next) => Math.min(1, lip / max(0.001, abs((next[0] ?? 0) - ring[0])));
  const all = [
    { ring: low, out: 0.008, trim: true }, { ring: towards(low, rings[1], size(low, rings[1])), out: 0.008, trim: true },
    { ring: towards(low, rings[1], size(low, rings[1])), out: 0 }, ...rings.slice(1, -1).map((ring) => ({ ring, out: 0 })),
    { ring: towards(high, rings.at(-2), size(high, rings.at(-2))), out: 0 }, { ring: towards(high, rings.at(-2), size(high, rings.at(-2))), out: 0.008, trim: true }, { ring: high, out: 0.008, trim: true },
  ];
  const list = [];
  const step = (to - from) / around;
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < around; i++) {
    const [a, b] = [from + i * step, from + (i + 1) * step];
    const [one, two] = [all[j], all[j + 1]];
    const isTrim = one.trim && two.trim;
    const look = { color: isTrim ? trim : color, crack: isTrim ? 0 : crack };
    list.push(...quad(at(one.ring, a, one.out), at(one.ring, b, one.out), at(two.ring, b, two.out), at(two.ring, a, two.out), look));
    list.push(...quad(at(one.ring, b, one.out - thick), at(one.ring, a, one.out - thick), at(two.ring, a, two.out - thick), at(two.ring, b, two.out - thick), { color: inside }));
  }
  for (const [end, isTop] of [[all[0], false], [all.at(-1), true]]) for (let i = 0; i < around; i++) { // its edges
    const [a, b] = [from + i * step, from + (i + 1) * step];
    const corners = [at(end.ring, a, end.out), at(end.ring, b, end.out), at(end.ring, b, end.out - thick), at(end.ring, a, end.out - thick)];
    list.push(...quad(...(isTop ? corners : corners.reverse()), { color: trim }));
  }
  if (!isRound) for (const [angle, isLast] of [[from, false], [to, true]]) for (let j = 0; j < all.length - 1; j++) {
    const [one, two] = [all[j], all[j + 1]];
    const corners = [at(one.ring, angle, one.out), at(one.ring, angle, one.out - thick), at(two.ring, angle, two.out - thick), at(two.ring, angle, two.out)];
    list.push(...quad(...(isLast ? corners.reverse() : corners), { color: trim }));
  }
  return faces(list);
}

// A horn or spike along places, thinner to its tip. ridges: rings that stand out
export function spike(places, radius, { sides = 6, steps = 3, color = BONE, tip = null, ridges = 0, crack = 0, shine = 0, flat = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(places.map((p) => V(...p)));
  const count = (places.length - 1) * steps * (ridges ? 3 : 1);
  const tone = new THREE.Color();
  const [base, end] = [new THREE.Color(color), new THREE.Color(tip ?? color)];
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const middle = curve.getPoint(t);
    const ahead = curve.getTangent(t);
    const side = V(0, 0, 0).crossVectors(ahead, abs(ahead.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)).normalize();
    const up = V(0, 0, 0).crossVectors(side, ahead).normalize();
    const wide = radius * (1 - t) ** 0.85 * (ridges && i % 3 === 0 && t < 0.75 ? 1 + ridges : 1) + 0.002;
    tone.lerpColors(base, end, t ** 1.3);
    return { color: `#${tone.getHexString()}`, corners: Array.from({ length: sides }, (_, j) => {
      const angle = (j / sides) * 2 * PI;
      return middle.clone().addScaledVector(side, cos(angle) * wide).addScaledVector(up, sin(angle) * wide * flat);
    }) };
  });
  const list = [];
  for (let i = 0; i < count; i++) for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides;
    list.push(...quad(rings[i].corners[j], rings[i].corners[k], rings[i + 1].corners[k], rings[i + 1].corners[j], { color: rings[i].color, crack, shine }));
  }
  const middle = V(...places[0]);
  for (let j = 0; j < sides; j++) list.push({ corners: [rings[0].corners[(j + 1) % sides], rings[0].corners[j], middle], color: DARK });
  return faces(list);
}

// A flat thing cut out of a plate: outline [x, y] points, pushed `thick` deep along z, sharpened to its edges
export function slab(outline, thick, { color = BLACK, edge = IRON, crack = 1, shine = 0 } = {}) {
  const middle = outline.reduce((sum, [x, y]) => [sum[0] + x / outline.length, sum[1] + y / outline.length], [0, 0]);
  const list = [];
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length];
    const [a, b] = [V(x, y, 0), V(u, v, 0)];
    const [inA, inB] = [[x, y], [u, v]].map(([p, q]) => V(lerp(p, middle[0], 0.3), lerp(q, middle[1], 0.3), thick / 2));
    for (const s of [1, -1]) {
      const [c, d] = [inA.clone().setZ(s * thick / 2), inB.clone().setZ(s * thick / 2)];
      const rim = [a, b, d, c];
      list.push(...quad(...(s > 0 ? rim : rim.reverse()), { color: edge, shine }));
      list.push({ corners: s > 0 ? [c, d, V(middle[0], middle[1], thick / 2)] : [d, c, V(middle[0], middle[1], -thick / 2)], color, crack, shine });
    }
  });
  return faces(list);
}

// The mark on his chest: a jagged crack that runs down and aside, with one cut stone in it
function chestMark(cy, z) {
  const ran = [[[-0.19, 0.22], [-0.08, 0.15], [-0.11, 0.09], [0, 0.04], [0.07, -0.06], [0.03, -0.09], [0.11, -0.17]], [[0, 0.04], [0.09, 0.09], [0.08, 0.14], [0.17, 0.19]]];
  const at = ([x, y]) => [x, cy + y, z - 0.9 * x * x];
  return [
    ...ran.flatMap((line) => line.slice(1).map((end, i) => spike([at(line[i]), at([(line[i][0] + end[0]) / 2, (line[i][1] + end[1]) / 2]), at(end)], 0.014, { color: PURPLE, sides: 4, shine: 3 }))),
    gem([0, cy + 0.04, z + 0.008], [0.045, 0.075, 0.035], { shine: 2.6 }),
  ];
}

// A cut stone
export function gem(at, [w, h, d], { color = PURPLE, shine = 2.2 } = {}) {
  const p = [V(w, 0, 0), V(0, h, 0), V(-w, 0, 0), V(0, -h, 0), V(0, 0, d), V(0, 0, -d)].map((v) => v.add(V(...at)));
  const list = [];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [p[i], p[(i + 1) % 4]];
    list.push({ corners: [a, b, p[4]], color, shine }, { corners: [b, a, p[5]], color, shine });
  }
  return faces(list);
}

const moved = (geometry, x, y, z) => geometry.translate(x, y, z);
const merge = (...list) => mergeGeometries(list.flat());
// The same for the other side of him: turned round, so that its outer side stays outside
export function mirrored(geometry) {
  const made = geometry.clone().scale(-1, 1, 1);
  for (const { array, itemSize } of Object.values(made.attributes)) {
    for (let i = 0; i < array.length; i += 3 * itemSize) for (let k = 0; k < itemSize; k++) [array[i + itemSize + k], array[i + 2 * itemSize + k]] = [array[i + 2 * itemSize + k], array[i + itemSize + k]];
  }
  return made;
}

// Rings along y become rings along x: a sleeve. s: +1 for his left arm (+x), -1 for his right. [x, up, deep, y, z]
function sleeve(s, x, rings, options) {
  const made = shell(rings.map(([along, ry, rz]) => [along, ry, rz]), options).rotateZ(-PI / 2); // +y of the sleeve goes to +x
  return moved(s > 0 ? made : mirrored(made), s * x[0], x[1], x[2]);
}

// ---- The pieces ----
// joints: place of each bone, by name. Returns [{ name, bone, geometry, group, isInner }].
// group: what is lost together. isInner: stays when the armour bursts.
export function armour(joints) {
  const parts = [];
  const add = (name, bone, geometry, more = {}) => parts.push({ name, bone, geometry, group: name, ...more });
  const [pelvis, chest, head] = [joints.pelvis, joints.spine_03, joints.Head];
  const py = pelvis.y;
  const cy = chest.y;
  const hy = head.y;

  // ---- Body ----
  // The great breastplate: broad at the top, narrowing to the waist, with a sharp keel
  add('cuirass', 'spine_03', merge(
    shell([[cy - 0.2, 0.28, 0.215, 0, -0.02], [cy - 0.02, 0.37, 0.27, 0, -0.01], [cy + 0.17, 0.43, 0.285, 0, -0.03], [cy + 0.3, 0.33, 0.22, 0, -0.06]], { keel: 0.08, square: 0.72, around: 24, thick: 0.035 }),
    ...chestMark(cy, 0.355),
  ));
  // Under it, what stays when it bursts
  add('harness', 'spine_03', merge(
    shell([[cy - 0.19, 0.25, 0.185, 0, -0.02], [cy + 0.02, 0.32, 0.22, 0, -0.01], [cy + 0.2, 0.36, 0.23, 0, -0.03], [cy + 0.27, 0.28, 0.18, 0, -0.05]], { around: 18, color: DARK, trim: GOLD, crack: 1.6, keel: 0.03 }),
    ...chestMark(cy, 0.265),
  ), { isInner: true });
  add('belly', 'spine_02', merge(
    ...[0, 1, 2].map((i) => shell([[cy - 0.43 + i * 0.1, 0.255 + i * 0.014, 0.19 + i * 0.012], [cy - 0.29 + i * 0.1, 0.237 + i * 0.016, 0.172 + i * 0.012]], { keel: 0.04, around: 18, square: 0.75 })),
  ), { isInner: true });
  add('belt', 'pelvis', merge(
    shell([[py + 0.0, 0.285, 0.215, 0, -0.01], [py + 0.13, 0.27, 0.2, 0, -0.01]], { color: GOLD, crack: 0, around: 20 }),
    gem([0, py + 0.06, 0.23], [0.075, 0.1, 0.05]),
    ...[-1, 1].map((s) => spike([[s * 0.06, py + 0.07, 0.215], [s * 0.13, py + 0.12, 0.2], [s * 0.2, py + 0.02, 0.16]], 0.022, { color: GOLD })),
  ), { isInner: true });
  // Plates that hang over hips and thighs; they go with the legs
  for (const [s, side] of [[-1, 'r'], [1, 'l']]) {
    add(`tasset-${side}`, `thigh_${side}`, merge(
      ...[0, 1, 2].map((i) => shell([[py - 0.2 - i * 0.14, 0.185 + i * 0.012, 0.21 + i * 0.008, s * (0.17 + i * 0.012), -0.01], [py - 0.03 - i * 0.14, 0.165 + i * 0.012, 0.19 + i * 0.008, s * (0.165 + i * 0.012), -0.01]],
        { from: s > 0 ? 0.25 : -2.6, to: s > 0 ? 2.6 : -0.25, around: 10, thick: 0.02 })),
    ));
  }

  // ---- The high collar, which frames his head ----
  add('collar', 'spine_03', merge(
    shell([[cy + 0.25, 0.27, 0.2, 0, -0.07], [cy + 0.37, 0.24, 0.19, 0, -0.08]], { from: -PI, to: PI, around: 18, square: 0.9 }),
    shell([[cy + 0.33, 0.24, 0.19, 0, -0.08], [cy + 0.5, 0.33, 0.24, 0, -0.1], [cy + 0.66, 0.43, 0.27, 0, -0.1]], { from: 1.75, to: 2 * PI - 1.75, around: 14, color: BLACK, inside: RED, trim: GOLD, thick: 0.02 }),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => {
      const angle = s * (1.85 + i * 0.42);
      const from = [sin(angle) * 0.42, cy + 0.64, cos(angle) * 0.27 - 0.1];
      return spike([from, [from[0] * 1.14, from[1] + 0.1, from[2] - 0.03], [from[0] * 1.2, from[1] + 0.25 - i * 0.04, from[2] - 0.05]], 0.03, { color: IRON, tip: '#c9b8ff', sides: 4 });
    })),
  ));

  // ---- Arms ----
  for (const [s, side, big] of [[-1, 'r', 'R'], [1, 'l', 'L']]) {
    const [shoulder, elbow, hand] = [joints[`upperarm_${side}`], joints[`lowerarm_${side}`], joints[`hand_${side}`]];
    const x = abs(shoulder.x);
    const y = shoulder.y;
    const z = shoulder.z;
    // Huge layered pauldrons with horns of their own
    const dome = (dx, dy, rx, rz, high) => shell([[y + dy - 0.07, rx, rz], [y + dy + high * 0.45, rx * 0.9, rz * 0.9], [y + dy + high * 0.85, rx * 0.55, rz * 0.58], [y + dy + high, rx * 0.06, rz * 0.06]], { around: 18, square: 0.85, thick: 0.02, trim: GOLD })
      .translate(-0, 0, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(0, -(y + dy), 0)).rotateZ(-s * 0.32).translate(s * (x + dx), y + dy, z);
    add(`plate${big}`, `clavicle_${side}`, merge(
      dome(0.05, 0.055, 0.27, 0.27, 0.2),
      dome(0.16, -0.02, 0.22, 0.245, 0.15),
      dome(0.25, -0.095, 0.17, 0.21, 0.12),
      spike([[s * (x + 0.04), y + 0.2, z], [s * (x + 0.2), y + 0.38, z - 0.02], [s * (x + 0.24), y + 0.62, z - 0.07]], 0.07, { color: IRON, tip: BONE, ridges: 0.18 }),
      spike([[s * (x + 0.19), y + 0.14, z + 0.09], [s * (x + 0.38), y + 0.24, z + 0.12], [s * (x + 0.48), y + 0.41, z + 0.11]], 0.048, { color: IRON, tip: BONE }),
      spike([[s * (x + 0.19), y + 0.12, z - 0.12], [s * (x + 0.36), y + 0.21, z - 0.19], [s * (x + 0.43), y + 0.36, z - 0.24]], 0.048, { color: IRON, tip: BONE }),
      gem([s * (x + 0.13), y + 0.06, z + 0.232], [0.032, 0.048, 0.03]),
    ), { group: `plate${big}` });
    add(`rerebrace-${side}`, `upperarm_${side}`, sleeve(s, [0, y, z], [[x + 0.04, 0.125, 0.135], [x + 0.2, 0.13, 0.135], [abs(elbow.x) - 0.05, 0.105, 0.11]], { around: 14 }), { isInner: true });
    add(`vambrace-${side}`, `lowerarm_${side}`, merge(
      sleeve(s, [0, elbow.y, elbow.z], [[abs(elbow.x) + 0.03, 0.105, 0.11], [abs(elbow.x) + 0.16, 0.125, 0.13], [abs(hand.x) - 0.11, 0.1, 0.105], [abs(hand.x) - 0.02, 0.13, 0.135]], { around: 14, trim: GOLD }),
      spike([[s * (abs(elbow.x) + 0.02), elbow.y, elbow.z - 0.09], [s * (abs(elbow.x) - 0.03), elbow.y + 0.03, elbow.z - 0.22], [s * (abs(elbow.x) - 0.12), elbow.y + 0.05, elbow.z - 0.33]], 0.05, { color: IRON, tip: BONE }),
      ...[0, 1, 2].map((i) => spike([[s * (abs(elbow.x) + 0.11 + i * 0.075), elbow.y + 0.11, elbow.z - 0.02], [s * (abs(elbow.x) + 0.06 + i * 0.075), elbow.y + 0.21 - i * 0.02, elbow.z - 0.05]], 0.026, { color: IRON, tip: BONE, sides: 4 })),
    ));
    // A great fist with claws, closed round what it holds
    const hx = abs(hand.x);
    add(`gauntlet-${side}`, `hand_${side}`, merge(
      sleeve(s, [0, hand.y, hand.z], [[hx - 0.03, 0.085, 0.1], [hx + 0.05, 0.095, 0.13], [hx + 0.13, 0.085, 0.125], [hx + 0.18, 0.045, 0.1]], { around: 12, square: 0.6, crack: 0.5 }),
      ...[-1.5, -0.5, 0.5, 1.5].map((f) => spike([[s * (hx + 0.12), hand.y + 0.08, hand.z + f * 0.055], [s * (hx + 0.2), hand.y + 0.09, hand.z + f * 0.062], [s * (hx + 0.235), hand.y + 0.02, hand.z + f * 0.068]], 0.026, { color: IRON, tip: BONE, sides: 4 })),
      spike([[s * (hx + 0.02), hand.y - 0.06, hand.z + 0.09], [s * (hx + 0.09), hand.y - 0.1, hand.z + 0.12], [s * (hx + 0.16), hand.y - 0.08, hand.z + 0.09]], 0.04, { color: BLACK, tip: BONE, sides: 5 }),
    ), { isInner: true });
  }

  // ---- Legs ----
  for (const [s, side] of [[-1, 'r'], [1, 'l']]) {
    const [hip, knee, ankle] = [joints[`thigh_${side}`], joints[`calf_${side}`], joints[`foot_${side}`]];
    add(`cuisse-${side}`, `thigh_${side}`, shell([[knee.y + 0.08, 0.112, 0.12, knee.x, knee.z], [knee.y + 0.3, 0.15, 0.165, lerp(knee.x, hip.x, 0.4), lerp(knee.z, hip.z, 0.4)], [hip.y - 0.1, 0.165, 0.18, hip.x, hip.z]], { around: 16 }), { isInner: true });
    add(`greave-${side}`, `calf_${side}`, merge(
      shell([[ankle.y + 0.08, 0.1, 0.11, ankle.x, ankle.z], [ankle.y + 0.34, 0.14, 0.16, knee.x, lerp(ankle.z, knee.z, 0.4) - 0.015], [knee.y - 0.05, 0.115, 0.13, knee.x, knee.z]], { around: 16, keel: 0.035, trim: GOLD }),
      shell([[knee.y - 0.11, 0.1, 0.1, knee.x, knee.z + 0.075], [knee.y + 0.03, 0.135, 0.13, knee.x, knee.z + 0.075], [knee.y + 0.15, 0.06, 0.07, knee.x, knee.z + 0.06]], { from: -1.9, to: 1.9, around: 10, keel: 0.05, trim: GOLD }),
      spike([[knee.x, knee.y + 0.02, knee.z + 0.19], [knee.x + s * 0.01, knee.y + 0.1, knee.z + 0.3], [knee.x + s * 0.02, knee.y + 0.25, knee.z + 0.33]], 0.045, { color: IRON, tip: BONE }),
    ), { isInner: true });
    const foot = ankle;
    add(`sabaton-${side}`, `foot_${side}`, merge(
      shell([[0.0, 0.125, 0.19, foot.x, foot.z + 0.08], [0.09, 0.115, 0.17, foot.x, foot.z + 0.065], [0.17, 0.1, 0.12, foot.x, foot.z + 0.01], [foot.y + 0.13, 0.11, 0.12, foot.x, foot.z]], { around: 14, square: 0.7 }),
    ), { isInner: true });
    const ball = joints[`ball_${side}`];
    add(`toe-${side}`, `ball_${side}`, merge(
      spike([[ball.x, 0.065, ball.z - 0.04], [ball.x, 0.055, ball.z + 0.13], [ball.x, 0.11, ball.z + 0.27]], 0.11, { color: BLACK, tip: BONE, sides: 8, crack: 1, flat: 0.6 }),
    ), { isInner: true });
  }

  // ---- Head ----
  const top = hy + 0.34;
  const back = head.z - 0.01;
  add('helm', 'Head', merge(
    // the cap, and what comes down behind and beside the face
    shell([[hy + 0.205, 0.158, 0.19, 0, back + 0.015], [hy + 0.29, 0.155, 0.185, 0, back + 0.01], [hy + 0.37, 0.11, 0.135, 0, back], [hy + 0.41, 0.012, 0.015, 0, back - 0.01]], { around: 20, keel: 0.02, square: 0.9, trim: IRON }),
    shell([[hy + 0.02, 0.19, 0.19, 0, back - 0.02], [hy + 0.12, 0.158, 0.175, 0, back], [hy + 0.22, 0.158, 0.19, 0, back + 0.015]], { from: 1.15, to: 2 * PI - 1.15, around: 14, square: 0.9 }),
    // cheek guards with points that reach forwards
    ...[-1, 1].map((s) => spike([[s * 0.14, hy + 0.15, back + 0.09], [s * 0.125, hy + 0.04, back + 0.15], [s * 0.08, hy - 0.07, back + 0.2]], 0.04, { color: BLACK, tip: IRON, flat: 0.5, crack: 1 })),
    // a heavy brow that leaves his eyes in shadow, and a point down between them
    spike([[0, hy + 0.235, back + 0.19], [-0.085, hy + 0.245, back + 0.175], [-0.17, hy + 0.3, back + 0.09]], 0.038, { color: IRON, flat: 0.7 }),
    spike([[0, hy + 0.235, back + 0.19], [0.085, hy + 0.245, back + 0.175], [0.17, hy + 0.3, back + 0.09]], 0.038, { color: IRON, flat: 0.7 }),
    spike([[0, hy + 0.25, back + 0.2], [0, hy + 0.19, back + 0.215], [0, hy + 0.145, back + 0.205]], 0.026, { color: IRON, sides: 4 }),
  ), { isInner: true });
  // The great horns: out, up and forwards
  for (const [s, big] of [[-1, 'R'], [1, 'L']]) {
    add(`horn${big}`, 'Head', merge(
      spike([[s * 0.13, hy + 0.26, back], [s * 0.34, hy + 0.3, back - 0.05], [s * 0.5, hy + 0.47, back - 0.05], [s * 0.53, hy + 0.69, back + 0.04], [s * 0.45, hy + 0.86, back + 0.17]], 0.092, { sides: 8, steps: 4, color: '#3a3044', tip: BONE, ridges: 0.14 }),
      spike([[s * 0.44, hy + 0.39, back - 0.06], [s * 0.57, hy + 0.41, back - 0.13], [s * 0.66, hy + 0.52, back - 0.17]], 0.036, { color: '#3a3044', tip: BONE }),
    ));
  }
  add('crown', 'Head', merge(
    shell([[top - 0.105, 0.172, 0.207, 0, back + 0.012], [top - 0.04, 0.174, 0.209, 0, back + 0.012]], { around: 24, color: GOLD, trim: GOLD, crack: 0, thick: 0.02 }),
    ...Array.from({ length: 9 }, (_, i) => {
      const angle = ((i - 4) / 9) * 2 * PI;
      const high = i === 4 ? 0.27 : i === 3 || i === 5 ? 0.17 : 0.11 + 0.03 * chance(i, 2, 5);
      const from = [sin(angle) * 0.17, top - 0.06, cos(angle) * 0.205 + back + 0.012];
      return spike([from, [from[0] * 1.08, from[1] + high * 0.55, (from[2] - back) * 1.06 + back], [from[0] * 1.06, from[1] + high, (from[2] - back) * 1.04 + back]], 0.034, { color: GOLD, tip: '#e8d6a8', sides: 4, flat: 0.5 });
    }),
    gem([0, top - 0.06, back + 0.232], [0.032, 0.055, 0.025]),
  ));
  add('eyes', 'Head', merge(
    ...[-1, 1].map((s) => gem([s * 0.052, hy + 0.17, back + 0.17], [0.03, 0.011, 0.014], { color: '#ff3aa8', shine: 6 })),
  ), { isInner: true });

  // ---- The sword, in his right hand. In this pose it points ahead. ----
  const hand = joints.hand_r;
  const [gx, gy, gz] = [hand.x - 0.085, hand.y - 0.005, hand.z];
  // Its blade lies flat in x, so that a swing from the side shows all of it.
  const along = (geometry) => geometry.rotateY(-PI / 2).rotateZ(PI / 2).translate(gx, gy, gz); // outline x runs along +z, y along x
  add('hilt', 'hand_r', merge(
    spike([[gx, gy, gz + 0.14], [gx, gy, gz - 0.06], [gx, gy, gz - 0.26]], 0.036, { color: '#40202c', sides: 6 }),
    gem([gx, gy, gz - 0.27], [0.055, 0.055, 0.07]),
    ...[-1, 1].map((s) => spike([[gx, gy, gz + 0.15], [gx + s * 0.16, gy, gz + 0.13], [gx + s * 0.26, gy, gz + 0.27]], 0.055, { color: IRON, tip: BONE, flat: 0.55 })),
    gem([gx, gy, gz + 0.165], [0.075, 0.07, 0.06]),
  ), { isInner: true, group: 'hilt' });
  const blade = (from, to, wide, teeth) => along(slab([[from, -wide], [lerp(from, to, 0.3), -wide * 0.8], [lerp(from, to, 0.34), -wide * (1 + teeth)], [lerp(from, to, 0.62), -wide * 0.85], [to, 0], [lerp(from, to, 0.66), wide * 0.9], [lerp(from, to, 0.5), wide * (1 + teeth)], [lerp(from, to, 0.46), wide * 0.8], [from, wide]], 0.045, { color: '#17121f', edge: '#b9a6e8', crack: 2.2 }));
  add('blade', 'hand_r', merge(
    blade(0.17, 1.02, 0.095, 0.45),
    along(slab([[0.22, -0.022], [0.95, -0.006], [0.95, 0.006], [0.22, 0.022]], 0.056, { color: PURPLE, edge: PURPLE, shine: 2.6, crack: 0 })),
  ), { isInner: true, group: 'hilt' });
  add('point', 'hand_r', merge(
    along(slab([[1.02, -0.08], [1.25, -0.1], [1.62, 0.02], [1.3, 0.05], [1.22, 0.1], [1.02, 0.08]], 0.042, { color: '#17121f', edge: '#d9ccff', crack: 2.2 })),
    along(slab([[1.02, -0.014], [1.45, 0.002], [1.02, 0.014]], 0.052, { color: PURPLE, edge: PURPLE, shine: 2.6, crack: 0 })),
  ), { group: 'sword' });
  return parts;
}

// Where his sword begins and ends in the same pose, for its fire
export const swordLine = (joints) => {
  const hand = joints.hand_r;
  return [V(hand.x - 0.085, hand.y, hand.z + 0.2), V(hand.x - 0.085, hand.y, hand.z + 1.55)];
};
