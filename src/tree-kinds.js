// The kinds of trees, described piece by piece. Every tree of one kind is built alike;
// size, angle and colour make them different.
import * as THREE from 'three';
import { chance } from './ground.js';
import { LOG_TAPER, TRUNK_TAPER } from './shapes.js';

const MOST_FRUIT = 14; // on one tree
const GOLDEN = 2.4; // this angle spreads leaves evenly
const PART = 0.7; // metres, one part of a trunk
const UP = new THREE.Vector3(0, 1, 0);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// A log from one place to another. It is widest where it begins.
function limb(from, to, wide, options, shape = 'log') {
  const way = to.clone().sub(from);
  return {
    shape, position: from.clone().lerp(to, 0.5), scale: vec(wide, way.length() + 0.03, wide),
    turn: new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()), burns: true, matter: 'bark', ...options,
  };
}

// Roots (layer 0), then a trunk of count parts, then branches. bend moves its top to the side.
// branches: [how high they begin, angle, how far out and how high they end]. They belong to the layer of the
// crown, so that they never hold it up without a trunk.
function trunk(count, thickness, color, { bend = 0, branches = [], roots = 4 } = {}) {
  const joint = (i) => vec(i === 0 ? 0 : Math.sin(i) * 0.05 * thickness + bend * (i / count) ** 2, i * PART, 0);
  const out = (angle, far, y, x = 0) => vec(Math.cos(angle) * far + x, y, Math.sin(angle) * far);
  let wide = thickness * 1.25;
  const parts = Array.from({ length: count }, (_, i) => {
    const part = limb(joint(i), joint(i + 1), wide, { color, layer: i + 1 }, i === 0 ? 'log' : 'trunk');
    wide *= i === 0 ? LOG_TAPER : TRUNK_TAPER;
    return part;
  });
  for (let i = 0; i < roots; i++) {
    const angle = i * ((Math.PI * 2) / roots) + 0.5 + Math.sin(i * 5) * 0.25;
    parts.push(limb(out(angle, thickness * 0.2, 0.42), out(angle, thickness * 1.05, -0.12), thickness * 0.46, { color, layer: 0 }));
  }
  for (const [high, angle, far, top] of branches) {
    const from = joint(high / PART);
    parts.push(limb(from, out(angle, far, top, from.x), thickness * 0.42, { color, layer: count + 1 }));
  }
  return parts;
}

// Leaves are cool and dark at the bottom of a crown, warm and light at its top.
const COOL = new THREE.Color(0.46, 0.62, 0.84);
const WARM = new THREE.Color(1.42, 1.28, 0.8);
const lightAt = (share) => COOL.clone().lerp(WARM, share);

// A crown of several round heaps of leaves. heaps: [x, y, z, radius]; each gets so many bunches, most of them
// on its upper side. Every heap is light on top and dark below, and so is the crown.
export function crown(each, { heaps, colors, layer, flat = 0.85 }) {
  const low = Math.min(...heaps.map(([, y, , r]) => y - r));
  const high = Math.max(...heaps.map(([, y, , r]) => y + r));
  return heaps.flatMap(([x, y, z, radius], h) => Array.from({ length: each }, (_, i) => {
    const up = 1 - (i / (each - 1)) * 1.6; // from the top to below the middle
    const angle = (i + h * 0.37) * GOLDEN;
    const out = Math.sqrt(1 - up * up) * radius * 0.62;
    const big = radius * (1.12 + 0.3 * chance(i, h + each, 2));
    const position = vec(x + Math.cos(angle) * out, y + up * radius * 0.55, z + Math.sin(angle) * out);
    const share = THREE.MathUtils.clamp(0.65 * (up + 0.6) / 1.6 + 0.75 * (position.y - low) / (high - low) - 0.2, 0, 1);
    const color = new THREE.Color(colors[Math.floor(chance(i, h + each, 3) * colors.length)]).multiply(lightAt(share));
    return { shape: 'leaves', position, scale: vec(big, big * flat, big), color, layer, heap: h, burns: true, leaf: true };
  }));
}
export const heapsOf = (parts) => Object.values(Object.groupBy(parts.filter((p) => p.heap !== undefined), (p) => p.heap));

// Long, narrow bunches that hang down all round a crown
function curtain(count, { far, y, long, colors, layer }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const out = far * (i % 2 ? 1 : 0.72);
    const high = long * (0.8 + 0.4 * chance(i, count, 7));
    const color = new THREE.Color(colors[i % colors.length]).multiply(lightAt(0.1 + 0.3 * chance(i, count, 8)));
    return { shape: 'leaves', position: vec(Math.cos(angle) * out, y - high * 0.42, Math.sin(angle) * out), scale: vec(1.15, high, 1.15), color, layer, burns: true, leaf: true };
  });
}

// Rings of long leaves that arch down from the top of a trunk
function fronds(rings, colors, layer) {
  return rings.map(([x, y, wide, high], i) => ({
    shape: 'frond', turn: new THREE.Quaternion().setFromAxisAngle(UP, i * 0.45), position: vec(x, y, 0), scale: vec(wide, high, wide),
    color: new THREE.Color(colors[i % colors.length]).multiply(lightAt(0.35 + (0.5 * i) / rings.length)), layer, burns: true, leaf: true,
  }));
}

// The same crown for far away: every second bunch, but larger.
export function farCrown(leaves) {
  const grown = leaves[0].shape === 'leaves' ? 1.16 : 1.1;
  return leaves.filter((_, i) => i % 2 === 0).map((leaf) => ({ ...leaf, scale: leaf.scale.clone().multiplyScalar(grown) }));
}

// Fir branches in rings, wide at the bottom and small at the top. Each ring is turned, so that their gaps never meet.
function firCrown(count, { from, to, radius, colors, layer }) {
  return Array.from({ length: count }, (_, i) => {
    const share = i / (count - 1);
    const wide = 2 * radius * (1 - share * 0.8) * (0.9 + 0.2 * chance(i, count, 1));
    const color = new THREE.Color(colors[i % colors.length]).multiply(lightAt(share));
    return { shape: 'fir', turn: new THREE.Quaternion().setFromAxisAngle(UP, i * 1.1), position: vec(0, from + share * (to - from), 0), scale: vec(wide, 1.5 - share * 0.35, wide), color, layer, burns: true, leaf: true };
  });
}

// heaps in a ring round the trunk: [how far out, height, radius]
const ring = (count, far, y, radius, from = 0, x = 0) => Array.from({ length: count }, (_, i) => {
  const angle = from + (i * Math.PI * 2) / count;
  return [x + Math.cos(angle) * far, y + (chance(i, count, 5) - 0.5) * 0.3, Math.sin(angle) * far, radius * (0.93 + 0.14 * chance(i, count, 6))];
});

// Where fruit can hang: round the lower half of the outer heaps, half hidden in the leaves.
function fruitIn(parts, { colors, sizes }) {
  const heaps = heapsOf(parts).map((leaves) => leaves.reduce((sum, p) => sum.add(p.position), vec(0, 0, 0)).divideScalar(leaves.length));
  const middle = heaps.reduce((sum, p) => sum.add(p), vec(0, 0, 0)).divideScalar(heaps.length);
  const outer = heaps.filter((heap) => Math.hypot(heap.x - middle.x, heap.z - middle.z) > 0.5);
  const places = Array.from({ length: MOST_FRUIT }, (_, i) => {
    const heap = outer[i % outer.length];
    const angle = Math.atan2(heap.z - middle.z, heap.x - middle.x) + (chance(i, 1, 41) - 0.5) * 2.4;
    const out = 1.15 + 0.2 * chance(i, 2, 41);
    return vec(heap.x + Math.cos(angle) * out, heap.y - 0.75 + 0.9 * chance(i, 3, 41), heap.z + Math.sin(angle) * out);
  });
  return { colors, sizes: vec(...sizes), places: places.map((position) => ({ position, holder: nearestLeaf(parts, position) })) };
}

function nearestLeaf(parts, position) {
  const far = (part) => (part.leaf ? part.position.distanceTo(position) : Infinity);
  return parts.indexOf(parts.reduce((best, part) => (far(part) < far(best) ? part : best)));
}

// reach: how far a kind goes out from its middle. height: with its crown. Both for size 1.
export const KINDS = {
  oak: { reach: 3.2, height: 7, parts: [
    ...trunk(5, 0.8, '#7a4a28', { branches: [[2.2, 0.6, 1.25, 3.5], [2.5, 2.9, 1.15, 3.7], [2.3, 4.8, 1.2, 3.4]] }),
    ...crown(8, { heaps: [[0, 5.5, 0, 1.45], ...ring(4, 1.35, 4.15, 1.4, 0.6)], colors: ['#4fae3d', '#62c04a', '#3f9a38', '#7ccf55'], layer: 6 })] },
  tall: { reach: 3.2, height: 11, parts: [
    ...trunk(10, 0.85, '#6b4630', { branches: [[4.5, 0.4, 1.4, 5.9], [4.9, 2.6, 1.4, 6.3], [4.6, 4.5, 1.3, 5.8]] }),
    ...crown(7, { heaps: [[0, 9.4, 0, 1.55], ...ring(3, 1.2, 7.9, 1.6, 1.5), ...ring(3, 1.4, 6.2, 1.55, 0.4)], colors: ['#3d9140', '#4a9f45', '#33823c', '#5cae4c'], layer: 11 })] },
  pine: { reach: 2.8, height: 11, parts: [
    ...trunk(12, 0.65, '#5f4230'),
    ...firCrown(13, { from: 2.4, to: 9.6, radius: 2.5, colors: ['#2f8a5c', '#3a9966', '#2a7f58'], layer: 13 })] },
  birch: { reach: 2.6, height: 9, parts: [
    ...trunk(9, 0.45, '#e9e4d8', { bend: 0.4, roots: 3, branches: [[3.1, 0.9, 0.85, 4.3], [3.5, 3.7, 0.85, 4.7]] }),
    ...crown(7, { heaps: [[0.4, 7.7, 0, 1.15], [-0.45, 6.6, 0.45, 1.25], [0.95, 6.2, -0.4, 1.25], [0.75, 4.8, 0.7, 1.25], [-0.5, 4.9, -0.6, 1.25]],
      colors: ['#9ccc4a', '#b4d957', '#86bf43', '#c3de68'], layer: 10 })] },
  blossom: { reach: 3.7, height: 6, parts: [
    ...trunk(5, 0.7, '#6a4638', { bend: 0.6, branches: [[1.9, 0.2, 1.6, 3.2], [2.1, 2.3, 1.5, 3.3], [2, 4.2, 1.5, 3.2]] }),
    ...crown(7, { heaps: [[0.5, 4.7, 0, 1.4], ...ring(5, 1.75, 3.75, 1.25, 0.2, 0.5)], colors: ['#ffb3cf', '#ff9dc2', '#ffc9dc', '#f98bb5'], layer: 6, flat: 0.8 })] },
  apple: { reach: 3, height: 5.4, parts: [
    ...trunk(4, 0.62, '#75503a', { bend: 0.25, branches: [[1.5, 0.3, 1.2, 2.7], [1.7, 2.4, 1.2, 2.9], [1.6, 4.4, 1.15, 2.7]] }),
    ...crown(7, { heaps: [[0.2, 4.3, 0, 1.2], ...ring(4, 1.3, 3.15, 1.15, 0.3, 0.2)], colors: ['#6cc24a', '#7fd056', '#5bb244', '#96d95f'], layer: 5 })] },
  orange: { reach: 2.7, height: 5.2, parts: [
    ...trunk(4, 0.55, '#6d5140', { branches: [[1.6, 0.9, 0.95, 2.8], [1.8, 3.2, 0.95, 3]] }),
    ...crown(8, { heaps: [[0, 4.2, 0, 1.2], ...ring(3, 1.05, 3.1, 1.25, 1)], colors: ['#3f9c48', '#4aab4c', '#358f45', '#5cb955'], layer: 5 })] },
  mango: { reach: 3.9, height: 8, parts: [
    ...trunk(5, 0.95, '#5c4334', { branches: [[2.2, 0.5, 1.7, 4.2], [2.5, 2.7, 1.7, 4.5], [2.3, 4.7, 1.6, 4.1]] }),
    ...crown(8, { heaps: [[0, 6.6, 0, 1.55], ...ring(5, 1.95, 4.9, 1.5, 0.2)], colors: ['#33893e', '#3b9542', '#449c40', '#2f823c'], layer: 6 })] },
  plum: { reach: 2.5, height: 4.8, parts: [
    ...trunk(4, 0.48, '#5d4048', { bend: -0.3, branches: [[1.4, 0.7, 0.95, 2.6], [1.7, 3.6, 0.95, 2.8]] }),
    ...crown(7, { heaps: [[-0.3, 4, 0, 1], ...ring(4, 0.95, 3, 1, 0.8, -0.2)], colors: ['#7fa653', '#93b55c', '#6f9a50', '#a3bf66'], layer: 5 })] },
  maple: { reach: 3.2, height: 8.6, parts: [
    ...trunk(7, 0.7, '#5a3d33', { bend: 0.3, branches: [[3.1, 0.2, 1.4, 4.6], [3.4, 2.3, 1.3, 4.9], [3.2, 4.4, 1.4, 4.5]] }),
    ...crown(7, { heaps: [[0.3, 7.4, 0, 1.3], ...ring(3, 1, 6.2, 1.35, 1.2, 0.2), ...ring(4, 1.5, 5, 1.25, 0.2, 0.2)], colors: ['#ea6a3a', '#ef7b3c', '#e05c38', '#f08a44'], layer: 8 })] },
  willow: { reach: 3.7, height: 7.6, parts: [
    ...trunk(5, 0.95, '#6f5a42', { bend: 0.3, branches: [[2.2, 0.4, 1.4, 4.4], [2.5, 2.5, 1.4, 4.7], [2.3, 4.6, 1.4, 4.3]] }),
    ...crown(7, { heaps: [[0.2, 6.2, 0, 1.45], ...ring(4, 1.4, 5.1, 1.35, 0.5, 0.2)], colors: ['#94c45a', '#a4cf62', '#86b852', '#b2d86c'], layer: 6 }),
    ...curtain(16, { far: 2.65, y: 5, long: 3.1, colors: ['#9ccb5c', '#8abd54', '#aad566'], layer: 6 })] },
  palm: { reach: 3.2, height: 8, parts: [
    ...trunk(9, 0.42, '#a5825a', { bend: 1.3 }),
    ...fronds([[1.3, 5.75, 4.6, 2.6], [1.3, 6.1, 5.8, 2.1], [1.3, 6.5, 5.6, 1.3], [1.3, 6.9, 3.8, 0.7]], ['#4f9f45', '#5fb04a', '#74c052', '#8acb5a'], 10)] },
  small: { reach: 1.4, height: 2.9, parts: [
    ...trunk(2, 0.3, '#80573c', { roots: 3 }),
    ...crown(7, { heaps: [[0, 2.3, 0, 0.72], ...ring(3, 0.45, 1.65, 0.75, 0.5)], colors: ['#86cf52', '#9adb5c', '#72c04b', '#aee36a'], layer: 3 })] },
};

const FRUIT = {
  apple: { colors: ['#f0402f', '#e63535', '#f65d40'], sizes: [0.31, 0.26, 0.31] },
  orange: { colors: ['#ff9a1f', '#ff8a14', '#ffae35'], sizes: [0.29, 0.26, 0.29] },
  mango: { colors: ['#ffc23a', '#ffab38', '#f5d04a'], sizes: [0.27, 0.4, 0.27] },
  plum: { colors: ['#7a3fa0', '#8a48b0', '#693592'], sizes: [0.25, 0.28, 0.25] },
};
for (const [name, look] of Object.entries(FRUIT)) KINDS[name].fruit = fruitIn(KINDS[name].parts, look);

// Coconuts sit close together where the leaves of a palm begin.
KINDS.palm.fruit = {
  colors: ['#8a5a34', '#7a4d2c', '#96683c'], sizes: vec(0.36, 0.38, 0.36),
  places: Array.from({ length: 8 }, (_, i) => {
    const position = vec(1.3 + Math.cos(i * GOLDEN) * 0.38, 6.05 - (i % 2) * 0.28, Math.sin(i * GOLDEN) * 0.38);
    return { position, holder: nearestLeaf(KINDS.palm.parts, position) };
  }),
};
