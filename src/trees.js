// Builds trees and stones from their pieces. The kinds of trees are in tree-kinds.js.
import * as THREE from 'three';
import { DARK_KINDS, UNDERGROWTH } from './dark-trees.js';
import { createPiece } from './debris.js';
import { groundHeight } from './ground.js';
import { packRocks } from './rocks.js';
import { rocks } from './shapes.js';
import { matterNumber } from './surface.js';
import { KINDS } from './tree-kinds.js';

const UP = new THREE.Vector3(0, 1, 0);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

const LOOKS = { ...KINDS, ...DARK_KINDS, ...UNDERGROWTH };
const GREYS = ['#aeb4ba', '#a3a9b1', '#b9bdbf', '#9aa1ab'];
for (const [name, chunks] of Object.entries(rocks)) {
  const layers = name.startsWith('boulder') ? 3 : 2;
  const parts = chunks.map(({ shape, position, size }, i) => (
    { shape, position: position.clone().setY(position.y + 0.3), scale: size, color: GREYS[i % 4], layer: Math.floor((position.y + 0.45) * layers) }));
  LOOKS[name] = { reach: 0.5, height: 0.75, parts, isStone: true };
}
// Those from the pack stand on the ground, and a size of 1 makes them 1 m long or high.
const WITH_MOSS = ['round0', 'round1', 'flat0', 'slab1', 'pebble0', 'great0'];
const SINK = 0.05;
const PACK_GREY = '#a9afb6'; // one for all pieces, so that nobody sees where it will break
for (const [name, { near, far, pieces }] of Object.entries(packRocks)) {
  near.computeBoundingBox();
  const { max } = near.boundingBox;
  const layers = Math.max(1, Math.round(pieces.length / 2.5));
  const parts = pieces.map(({ shape, position, size }) => (
    { shape, position: position.clone().setY(position.y - SINK), scale: size, color: PACK_GREY, layer: Math.floor((position.y / max.y) * layers) }));
  LOOKS[name] = { reach: Math.max(max.x, max.z), height: max.y - SINK, parts, isStone: true, whole: { near, far }, sink: SINK };
  if (WITH_MOSS.includes(name)) LOOKS[`mossy-${name}`] = { ...LOOKS[name], parts: parts.map((part) => ({ ...part })), isMossy: true };
}
for (const { parts, isStone, isMossy } of Object.values(LOOKS)) {
  for (const part of parts) if (!part.leaf) part.matter = matterNumber(isStone ? (isMossy ? 'mossy' : 'rock') : part.matter, part.position);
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
    piece.isFixed = Boolean(site.isFixed); // nothing can break or move it
    if (part.turns) piece.turns = true; // a bough that turns after her, see debris.js
    if (tint) {
      piece.home.color.multiply(tint);
      piece.color.copy(piece.home.color);
    }
    return piece;
  });
  return { kind: isStone ? 'stone' : 'tree', center: vec(x, y, z), pieces, site };
}

export const createTree = (x, z, look = 'oak') => createPlant({ look, x, y: groundHeight(x, z), z, size: 1, angle: 0 });
