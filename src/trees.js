// Trees and stones, described piece by piece. Every tree of one kind is built alike;
// size, angle and colour make them different.
import * as THREE from 'three';
import { createPiece } from './debris.js';
import { chance, groundHeight } from './ground.js';
import { LOG_TAPER, rocks, TRUNK_TAPER } from './shapes.js';
import { matterNumber } from './surface.js';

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

// A crown of leaves around the trunk. width(share) is its radius at a height from 0 to 1.
function crown(count, { from, to, width, size, colors, layer, shift = 0, flat = 0.85 }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * GOLDEN;
    const share = i / (count - 1);
    const spread = width(share) * (0.8 + 0.3 * chance(i, count, 1));
    const big = size * (0.8 + 0.45 * chance(i, count, 2));
    const position = vec(Math.cos(angle) * spread + shift, from + share * (to - from), Math.sin(angle) * spread);
    const color = new THREE.Color(colors[Math.floor(chance(i, count, 3) * colors.length)]).multiply(lightAt(share));
    return { shape: 'leaves', position, scale: vec(big, big * flat, big), color, layer, burns: true, leaf: true };
  });
}

// Fir branches in rings, wide at the bottom and small at the top
function firCrown(count, { from, to, radius, colors, layer }) {
  return Array.from({ length: count }, (_, i) => {
    const share = i / (count - 1);
    const wide = 2 * radius * (1 - share * 0.8) * (0.9 + 0.2 * chance(i, count, 1));
    const color = new THREE.Color(colors[i % colors.length]).multiply(lightAt(share));
    return { shape: 'fir', position: vec(0, from + share * (to - from), 0), scale: vec(wide, 1.5 - share * 0.35, wide), color, layer, burns: true, leaf: true };
  });
}

const round = (radius) => (share) => radius * Math.sin(Math.PI * (0.15 + share * 0.8));

const LOOKS = {
  oak: { reach: 3, height: 7, parts: [
    ...trunk(5, 0.8, '#7a4a28', { branches: [[2.2, 0.6, 1.25, 3.5], [2.5, 2.9, 1.15, 3.7], [2.3, 4.8, 1.2, 3.4]] }),
    ...crown(26, { from: 3, to: 5.9, width: round(1.75), size: 1.5, colors: ['#4fae3d', '#62c04a', '#3f9a38', '#7ccf55'], layer: 6 })] },
  tall: { reach: 3, height: 11, parts: [
    ...trunk(10, 0.85, '#6b4630', { branches: [[4.5, 0.4, 1.4, 5.9], [4.9, 2.6, 1.4, 6.3], [4.6, 4.5, 1.3, 5.8]] }),
    ...crown(28, { from: 5.2, to: 10, width: round(2.1), size: 1.9, colors: ['#3d9140', '#4a9f45', '#33823c', '#5cae4c'], layer: 11 })] },
  pine: { reach: 2.6, height: 11, parts: [
    ...trunk(12, 0.65, '#5f4230'),
    ...firCrown(10, { from: 2.6, to: 9.5, radius: 2.3, colors: ['#2f8a5c', '#3a9966', '#2a7f58'], layer: 13 })] },
  birch: { reach: 2.4, height: 9, parts: [
    ...trunk(9, 0.45, '#e9e4d8', { bend: 0.4, roots: 3, branches: [[3.1, 0.9, 0.85, 4.3], [3.5, 3.7, 0.85, 4.7]] }),
    ...crown(22, { from: 3.6, to: 8, width: round(1.45), size: 1.25, colors: ['#9ccc4a', '#b4d957', '#86bf43', '#c3de68'], layer: 10, shift: 0.25 })] },
  blossom: { reach: 3.4, height: 6, parts: [
    ...trunk(5, 0.7, '#6a4638', { bend: 0.6, branches: [[1.9, 0.2, 1.6, 3.2], [2.1, 2.3, 1.5, 3.3], [2, 4.2, 1.5, 3.2]] }),
    ...crown(28, { from: 2.9, to: 5.1, width: round(2.4), size: 1.45, colors: ['#ffb3cf', '#ff9dc2', '#ffc9dc', '#f98bb5'], layer: 6, shift: 0.5, flat: 0.75 })] },
};
const GREYS = ['#aeb4ba', '#a3a9b1', '#b9bdbf', '#9aa1ab'];
for (const [name, chunks] of Object.entries(rocks)) {
  const layers = name.startsWith('boulder') ? 3 : 2;
  const parts = chunks.map(({ shape, position, size }, i) => (
    { shape, position: position.clone().setY(position.y + 0.3), scale: size, color: GREYS[i % 4], layer: Math.floor((position.y + 0.45) * layers) }));
  LOOKS[name] = { reach: 0.5, height: 0.75, parts, isStone: true };
}
for (const { parts, isStone } of Object.values(LOOKS)) {
  for (const part of parts) if (!part.leaf) part.matter = matterNumber(isStone ? 'rock' : part.matter, part.position);
}
export const looks = LOOKS;

// site: { look, x, y, z, size, angle, tint }. stretch makes a stone wider or higher.
export function createPlant(site) {
  const { look, x, y, z, size, angle, tint, stretch = vec(1, 1, 1) } = site;
  const { parts, isStone } = LOOKS[look];
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, angle);
  const own = new THREE.Quaternion();
  const pieces = parts.map((part) => {
    own.copy(turn);
    if (part.turn) own.multiply(part.turn);
    const piece = createPiece({
      ...part,
      position: part.position.clone().multiply(stretch).multiplyScalar(size).applyQuaternion(turn).add(vec(x, y, z)),
      rotation: new THREE.Euler().setFromQuaternion(own),
      scale: part.scale.clone().multiply(stretch).multiplyScalar(size),
    });
    if (tint) {
      piece.home.color.multiply(tint);
      piece.color.copy(piece.home.color);
    }
    return piece;
  });
  return { kind: isStone ? 'stone' : 'tree', center: vec(x, y, z), pieces, site };
}

export const createTree = (x, z, look = 'oak') => createPlant({ look, x, y: groundHeight(x, z), z, size: 1, angle: 0 });
