// The great old trees of the dark forest, described piece by piece like those of tree-kinds.js:
// huge trunks, roots that one can walk under, dark blue-green and purple crowns, and hanging moss.
// Parts with turns belong to boughs that creak and turn after her, see creak() in dark-life.js.
import * as THREE from 'three';
import { chance } from './noise.js';
import { TRUNK_TAPER } from './shapes.js';

const UP = new THREE.Vector3(0, 1, 0);
const GOLDEN = 2.4;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const around = (angle, far, y) => vec(Math.cos(angle) * far, y, Math.sin(angle) * far);

const BARK = ['#4a3a4a', '#43384c', '#4f3f46'];
const MOSSY_BARK = '#3c5248';
const MOSS = ['#7fa394', '#6b9186', '#90a89c'];
const BLUE_GREEN = ['#1f6b68', '#27807a', '#1b5a68', '#2e7468'];
const PURPLE = ['#5d428c', '#4a3b7e', '#70498f', '#3f4a82'];
const DEEP = ['#1d5862', '#236b72', '#2b4d72', '#34447a'];

// A log from one place to another. It is widest where it begins.
function limb(from, to, wide, options, shape = 'log') {
  const way = to.clone().sub(from);
  return {
    shape, position: from.clone().lerp(to, 0.5), scale: vec(wide, way.length() + wide * 0.16, wide), // into each other, so that no joint gapes
    turn: new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()), burns: true, matter: 'bark', ...options,
  };
}

// A trunk from the height `from` to `to`. It twists and leans a little.
function trunk({ from = 0, to, thick, parts, twist = 0.3, lean = 0 }) {
  const joint = (i) => {
    const share = i / parts;
    return vec(Math.sin(i * 1.9) * twist * Math.sin(share * Math.PI) + lean * share * share, from + (to - from) * share, Math.cos(i * 2.7) * twist * Math.sin(share * Math.PI));
  };
  let wide = thick;
  return Array.from({ length: parts }, (_, i) => {
    const part = limb(joint(i), joint(i + 1), wide, { color: BARK[i % 3], layer: i + 1 }, 'trunk');
    wide *= TRUNK_TAPER ** 1.6;
    return part;
  });
}

// Roots that come out of the trunk high up and reach the ground far away, in two bends: she walks under them.
function archedRoots(count, { from, out, thick }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + 0.4 + Math.sin(i * 7) * 0.2;
    const far = out * (0.88 + 0.24 * chance(i, count, 601));
    const knee = around(angle, far * 0.68, from * 0.74);
    return [
      limb(around(angle, 0.35, from + 0.5), knee, thick, { color: BARK[i % 3], layer: 0 }),
      limb(knee, around(angle + 0.12, far, -0.4), thick * 0.78, { color: MOSSY_BARK, layer: 0 }),
    ];
  }).flat();
}

// Wide, flat walls of root at the foot of a trunk that stands on the ground
function buttresses(count, { high, out, thick }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + 0.2 + Math.sin(i * 5) * 0.25;
    const far = out * (0.75 + 0.5 * chance(i, count, 602));
    return limb(around(angle, far, -0.35), around(angle, 0.3, high), thick, { color: i % 2 ? MOSSY_BARK : BARK[i % 3], layer: 0 });
  });
}

// Heavy boughs: [the height at which they begin, angle, how far out and how high they end]
function boughs(list, thick, layer) {
  return list.flatMap(([high, angle, far, top], i) => {
    const elbow = around(angle - 0.18, far * 0.55, high + (top - high) * 0.72);
    return [
      limb(vec(0, high, 0), elbow, thick, { color: BARK[i % 3], layer }),
      limb(elbow, around(angle + 0.1, far, top), thick * 0.6, { color: BARK[(i + 1) % 3], layer, turns: true }),
    ];
  });
}

const COOL = new THREE.Color(0.66, 0.68, 0.95);
const WARM = new THREE.Color(1.24, 1.3, 1.22);
const lit = (name, share) => new THREE.Color(name).multiply(COOL.clone().lerp(WARM, share));

// Round heaps of leaves. heaps: [x, y, z, radius]
function crown(each, heaps, colors, layer) {
  const low = Math.min(...heaps.map(([, y, , r]) => y - r));
  const high = Math.max(...heaps.map(([, y, , r]) => y + r));
  return heaps.flatMap(([x, y, z, radius], h) => Array.from({ length: each }, (_, i) => {
    const up = 1 - (i / (each - 1)) * 1.5;
    const angle = (i + h * 0.37) * GOLDEN;
    const out = Math.sqrt(1 - up * up) * radius * 0.68;
    const big = radius * (1.02 + 0.34 * chance(i, h + each, 603));
    const position = vec(x + Math.cos(angle) * out, y + up * radius * 0.5, z + Math.sin(angle) * out);
    const share = THREE.MathUtils.clamp(0.5 * (up + 0.5) / 1.5 + 0.8 * (position.y - low) / (high - low) - 0.2, 0, 1);
    return { shape: 'leaves', position, scale: vec(big, big * 0.7, big), color: lit(colors[Math.floor(chance(i, h + each, 604) * colors.length)], share), layer, burns: true, leaf: true };
  }));
}

// Long grey-green strands that hang from the boughs and from under the crown. places: [x, y, z, how long]
function moss(places, layer) {
  return places.map(([x, y, z, long], i) => ({
    shape: 'leaves', position: vec(x, y - long * 0.45, z), scale: vec(0.75 + 0.35 * chance(i, 3, 605), long, 0.8),
    color: lit(MOSS[i % 3], 0.2 + 0.3 * chance(i, 4, 605)), layer, burns: true, leaf: true, turns: true,
  }));
}

// Under the ends of the boughs, two strands each
const hanging = (list, long) => list.flatMap(([, angle, far, top], i) => [
  [Math.cos(angle + 0.1) * far * 0.93, top - 0.2, Math.sin(angle + 0.1) * far * 0.93, long * (0.75 + 0.5 * chance(i, 1, 606))],
  [Math.cos(angle - 0.12) * far * 0.6, top - 1, Math.sin(angle - 0.12) * far * 0.6, long * 0.6 * (0.75 + 0.5 * chance(i, 2, 606))],
]);

const ring = (count, far, y, radius, from = 0) => Array.from({ length: count }, (_, i) => {
  const angle = from + (i * Math.PI * 2) / count;
  return [Math.cos(angle) * far, y + (chance(i, count, 607) - 0.5) * 1.6, Math.sin(angle) * far, radius * (0.88 + 0.24 * chance(i, count, 608))];
});

// Fir boughs in rings, for the tallest of them
function spireCrown(count, { from, to, radius, layer }) {
  return Array.from({ length: count }, (_, i) => {
    const share = i / (count - 1);
    const wide = 2 * radius * (1 - share * 0.78) * (0.86 + 0.28 * chance(i, count, 609));
    return {
      shape: 'fir', turn: new THREE.Quaternion().setFromAxisAngle(UP, i * 1.3), position: vec(0, from + share * (to - from), 0),
      scale: vec(wide, 3.4 - share * 1.4, wide), color: lit(DEEP[i % DEEP.length], share), layer, burns: true, leaf: true,
    };
  });
}

const ELDER = [[14, 0.2, 7, 20], [15.5, 2.3, 6.5, 21.5], [13, 4.3, 7.5, 18.5], [17, 5.4, 5.5, 23]];
const GNARL = [[9, 0.9, 7, 13], [10.5, 2.9, 6.5, 15], [9.5, 4.9, 7.2, 12.5]];
const SPIRE = [[8, 1.1, 4.5, 9.5], [11.5, 4.1, 4, 13]];
const SNAG = [[5, 0.4, 3.4, 8.5], [6.5, 2.5, 2.8, 10], [4, 4.4, 3.8, 6], [8, 5.5, 2, 11.5]];

// reach: how far a kind goes out from its middle, as far as it matters for waking. height: with its crown.
export const DARK_KINDS = {
  // Stands on its roots, high enough to walk under
  elder: { reach: 7, height: 28, parts: [
    ...archedRoots(6, { from: 3.6, out: 4.8, thick: 0.95 }),
    ...trunk({ from: 3.2, to: 21, thick: 2.7, parts: 6 }),
    ...boughs(ELDER, 0.9, 7),
    ...crown(6, [[0, 24.5, 0, 4], ...ring(5, 5, 21.5, 3.6, 0.4)], BLUE_GREEN, 7),
    ...moss(hanging(ELDER, 5.5), 7)] },
  // Short and broad, twisted, with a purple crown
  gnarl: { reach: 7, height: 21, parts: [
    ...buttresses(5, { high: 2.8, out: 3.4, thick: 1.05 }),
    ...trunk({ to: 14, thick: 2.5, parts: 6, twist: 0.38, lean: 1.1 }),
    ...boughs(GNARL, 0.85, 7),
    ...crown(6, [[1.2, 17.5, 0, 3.6], ...ring(5, 4.8, 14.8, 3.2, 1)], PURPLE, 7),
    ...moss(hanging(GNARL, 4.6), 7)] },
  // The tallest: dark fir boughs up to 31 m, on arched roots too
  spire: { reach: 6, height: 31, parts: [
    ...archedRoots(5, { from: 2.9, out: 3.6, thick: 0.8 }),
    ...trunk({ from: 2.5, to: 26, thick: 2, parts: 8, twist: 0.2 }),
    ...boughs(SPIRE, 0.55, 9),
    ...spireCrown(11, { from: 12, to: 29.5, radius: 5.2, layer: 9 })] },
  // A dead one, crooked and bare but for its moss
  snag: { reach: 4, height: 12, parts: [
    ...buttresses(4, { high: 1.3, out: 1.7, thick: 0.55 }),
    ...trunk({ to: 9.5, thick: 1.1, parts: 4, twist: 0.35, lean: 0.7 }),
    ...boughs(SNAG, 0.42, 5),
    ...moss(hanging(SNAG, 2.4).filter((_, i) => i % 2 === 0), 5)] },
  // Young ones between the old
  young: { reach: 3.5, height: 12, parts: [
    ...buttresses(3, { high: 0.9, out: 1, thick: 0.34 }),
    ...trunk({ to: 8.5, thick: 0.62, parts: 4, twist: 0.35, lean: 0.5 }),
    ...crown(5, [[0.5, 10.2, 0, 2.1], ...ring(3, 1.7, 8.4, 1.8, 0.7)], [...BLUE_GREEN, ...PURPLE.slice(0, 2)], 5),
    ...moss([[1.5, 8, 0.6, 2.4], [-1.2, 8.2, -1, 1.8]], 5)] },
};

// Far away every third bunch is enough for so large a crown.
export const thinCrown = (leaves, keep = 3) => leaves.filter((_, i) => i % keep === 0).map((leaf) => ({ ...leaf, scale: leaf.scale.clone().multiplyScalar(1.45) }));

// What grows below them. seen: metres up to which one is drawn. They have no copy for far away.

// Broad fronds round the middle, as high as she is
function fern(colors) {
  const frond = (y, wide, high, turn, color) => ({
    shape: 'frond', position: vec(0, y, 0), turn: new THREE.Quaternion().setFromAxisAngle(UP, turn),
    scale: vec(wide, high, wide), color: new THREE.Color(color), layer: 0, burns: true, leaf: true,
  });
  return [frond(0.72, 3.3, 1.25, 0, colors[0]), frond(1.05, 2.5, 1.5, 0.45, colors[1]), frond(1.35, 1.5, 1.15, 0.9, colors[2])];
}

// Crooked dark canes with thorns
function thorns() {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2 + chance(i, 1, 630);
    const high = 0.7 + 0.7 * chance(i, 2, 630);
    const top = around(angle + 0.3, 0.6 + 0.4 * chance(i, 3, 630), high);
    const end = around(angle + 0.9, 1.25 + 0.5 * chance(i, 4, 630), high * 0.35);
    const look = { color: i % 2 ? '#4a2a4e' : '#35253c', layer: 0, matter: 'wood' };
    const spike = (from, way) => limb(from, from.clone().add(way), 0.07, { ...look, color: '#8a5a86' });
    return [
      limb(around(angle, 0.1, -0.1), top, 0.11, look), limb(top, end, 0.08, look),
      spike(top, vec(0, 0.27, 0)), spike(top.clone().lerp(end, 0.55), around(angle + 2.4, 0.2, 0.14)),
    ];
  }).flat();
}

// A few mushrooms with caps that shine, see the material 'shroom' in foliage.js
function mushrooms(colors) {
  return [[0, 0, 0.55, 0.36], [0.3, 0.13, 0.34, 0.25], [-0.18, 0.29, 0.24, 0.19], [-0.25, -0.14, 0.17, 0.15]].flatMap(([x, z, high, wide], i) => [
    { shape: 'log', position: vec(x, high / 2 - 0.03, z), scale: vec(wide * 0.3, high, wide * 0.3), color: '#b9b3d6', layer: 0, matter: 'plain' },
    { shape: 'cap', position: vec(x, high + wide * 0.16, z), scale: vec(wide, wide * 0.55, wide), color: colors[i % colors.length], layer: 1 },
  ]);
}

export const UNDERGROWTH = {
  giantfern: { reach: 1.6, height: 1.9, seen: 55, parts: fern(['#24604f', '#2f7a66', '#3b7f7a']) },
  duskfern: { reach: 1.6, height: 1.9, seen: 55, parts: fern(['#3b3f6e', '#4d4a86', '#5f56a0']) },
  thorns: { reach: 1.6, height: 1.4, seen: 45, parts: thorns() },
  bluecaps: { reach: 0.6, height: 0.9, seen: 60, parts: mushrooms(['#2f74e8', '#3f9ae0', '#3a56d8']) },
  purplecaps: { reach: 0.6, height: 0.9, seen: 60, parts: mushrooms(['#8a38dc', '#9c4ee0', '#6c3fd0']) },
};
