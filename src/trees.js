// Trees and stones, described piece by piece. Every tree of one kind is built alike;
// size, angle and colour make them different.
import * as THREE from 'three';
import { createPiece } from './debris.js';
import { chance, groundHeight } from './ground.js';
import { rocks } from './shapes.js';
import { matterNumber } from './surface.js';

const GOLDEN = 2.4; // this angle spreads leaves evenly
const UP = new THREE.Vector3(0, 1, 0);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// A trunk of logs, each on top of the last. bend moves its top to the side.
function trunk(count, thickness, color, { bend = 0, thinner = 0.5 } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const wide = thickness * (1 - (thinner * i) / count);
    const x = Math.sin(i) * 0.08 * thickness + bend * (i / count) ** 2;
    return { shape: 'log', position: vec(x, 0.35 + i * 0.7, 0), scale: vec(wide, 0.75, wide), color, layer: i, burns: true, matter: 'bark' };
  });
}

// A crown of leaves around the trunk. width(share) is its radius at a height from 0 to 1.
function crown(count, { from, to, width, size, colors, layer, shift = 0, flat = 0.85 }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * GOLDEN;
    const share = i / (count - 1);
    const spread = width(share) * (0.8 + 0.3 * chance(i, count, 1));
    const big = size * (0.8 + 0.45 * chance(i, count, 2));
    const position = vec(Math.cos(angle) * spread + shift, from + share * (to - from), Math.sin(angle) * spread);
    const color = new THREE.Color(colors[Math.floor(chance(i, count, 3) * colors.length)]).multiplyScalar(0.72 + share * 0.42);
    return { shape: 'leaves', position, scale: vec(big, big * flat, big), color, layer, burns: true, leaf: true };
  });
}

// Fir branches in rings, wide at the bottom and small at the top
function firCrown(count, { from, to, radius, colors, layer }) {
  return Array.from({ length: count }, (_, i) => {
    const share = i / (count - 1);
    const wide = 2 * radius * (1 - share * 0.8) * (0.9 + 0.2 * chance(i, count, 1));
    const color = new THREE.Color(colors[i % colors.length]).multiplyScalar(0.8 + share * 0.35);
    return { shape: 'fir', position: vec(0, from + share * (to - from), 0), scale: vec(wide, 1.5 - share * 0.35, wide), color, layer, burns: true, leaf: true };
  });
}

const round = (radius) => (share) => radius * Math.sin(Math.PI * (0.15 + share * 0.8));

const LOOKS = {
  oak: { reach: 3, height: 7, parts: [
    ...trunk(5, 0.8, '#7a4a28'),
    ...crown(26, { from: 3, to: 5.9, width: round(1.75), size: 1.5, colors: ['#4fae3d', '#62c04a', '#3f9a38', '#7ccf55'], layer: 5 })] },
  tall: { reach: 3, height: 11, parts: [
    ...trunk(10, 0.85, '#6b4630', { thinner: 0.45 }),
    ...crown(28, { from: 5.2, to: 10, width: round(2.1), size: 1.9, colors: ['#3d9140', '#4a9f45', '#33823c', '#5cae4c'], layer: 10 })] },
  pine: { reach: 2.6, height: 11, parts: [
    ...trunk(12, 0.65, '#5f4230', { thinner: 0.65 }),
    ...firCrown(10, { from: 2.6, to: 9.5, radius: 2.3, colors: ['#2f8a5c', '#3a9966', '#2a7f58'], layer: 12 })] },
  birch: { reach: 2.4, height: 9, parts: [
    ...trunk(9, 0.45, '#e9e4d8', { bend: 0.4, thinner: 0.4 }),
    ...crown(22, { from: 3.6, to: 8, width: round(1.45), size: 1.25, colors: ['#9ccc4a', '#b4d957', '#86bf43', '#c3de68'], layer: 9, shift: 0.25 })] },
  blossom: { reach: 3.4, height: 6, parts: [
    ...trunk(5, 0.7, '#6a4638', { bend: 0.6 }),
    ...crown(28, { from: 2.9, to: 5.1, width: round(2.4), size: 1.45, colors: ['#ffb3cf', '#ff9dc2', '#ffc9dc', '#f98bb5'], layer: 5, shift: 0.5, flat: 0.75 })] },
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
  const pieces = parts.map((part) => {
    const piece = createPiece({
      ...part,
      position: part.position.clone().multiply(stretch).multiplyScalar(size).applyQuaternion(turn).add(vec(x, y, z)),
      rotation: new THREE.Euler(0, angle, 0),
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
