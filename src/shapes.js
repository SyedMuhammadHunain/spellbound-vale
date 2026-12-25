// The shapes that pieces are made of. Each fits into a box of one metre;
// a piece's scale gives its real size.
import * as THREE from 'three';
import { creatureShapes, isGlowing } from './creature-forms.js';
import { BROWN, LOOKS } from './crop-looks.js';
import { cropShapes } from './crop-shapes.js';
import { chance } from './ground.js';
import { packRocks } from './rocks.js';
import { markSurface } from './surface.js';

// How wide the upper end is, compared with the lower one
export const LOG_TAPER = 0.84;
export const TRUNK_TAPER = 0.94;
const LEAF_SIZE = 0.72; // half of the picture; larger than the piece, because its edge is ragged
const FIR_BRANCHES = 9;
const FRONDS = 7;
const ROCKS = [
  { name: 'stone', count: 2, sides: 13, chunks: 4 },
  { name: 'boulder', count: 2, sides: 18, chunks: 12 },
];

// Cuts a solid with flat sides along a plane, and closes the cut with a new side.
// A solid is a list of { corners, isInner }.
function cutSolid(sides, plane, isInner) {
  const rim = [];
  const kept = [];
  for (const side of sides) {
    const corners = [];
    side.corners.forEach((corner, i) => {
      const next = side.corners[(i + 1) % side.corners.length];
      const [here, there] = [plane.distanceToPoint(corner), plane.distanceToPoint(next)];
      if (here <= 0) corners.push(corner);
      if ((here < 0 && there > 0) || (here > 0 && there < 0)) {
        const crossing = corner.clone().lerp(next, here / (here - there));
        corners.push(crossing);
        rim.push(crossing);
      }
    });
    if (corners.length > 2) kept.push({ ...side, corners });
  }
  if (rim.length < 3) return kept;
  const middle = rim.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(rim.length);
  const right = rim[0].clone().sub(middle).normalize();
  const up = plane.normal.clone().cross(right);
  const angleOf = (p) => Math.atan2(p.clone().sub(middle).dot(up), p.clone().sub(middle).dot(right));
  const corners = rim.sort((a, b) => angleOf(a) - angleOf(b)).filter((p, i) => i === 0 || p.distanceTo(rim[i - 1]) > 1e-4);
  if (corners.length > 2) kept.push({ corners, isInner });
  return kept;
}

function cube(size) {
  const point = (x, y, z) => new THREE.Vector3(x, y, z).multiplyScalar(size);
  return [
    [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]],
    [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
  ].map((corners) => ({ corners: corners.map((c) => point(...c)), isInner: false }));
}

// A rock that is already cracked: pieces that fit together exactly.
// Returns [{ shape, position, size }], for a rock of about one metre across.
function crackRock(name, sides, chunks, seed) {
  const random = (i, k) => chance(i, k, seed) * 2 - 1;
  let rock = cube(0.6);
  for (let i = 0; i < sides; i++) {
    const angle = i * 2.4;
    const height = 1 - (2 * i + 1) / sides;
    const flat = Math.sqrt(1 - height * height);
    const normal = new THREE.Vector3(Math.cos(angle) * flat + random(i, 1) * 0.25, height + random(i, 2) * 0.2, Math.sin(angle) * flat + random(i, 3) * 0.25);
    rock = cutSolid(rock, new THREE.Plane(normal.normalize(), -(0.43 + random(i, 4) * 0.055)), false);
  }
  const seeds = Array.from({ length: chunks }, (_, i) => {
    const angle = i * 2.4;
    const far = 0.3 * Math.sqrt((i % 4 + 0.4) / 4);
    return new THREE.Vector3(Math.cos(angle) * far, -0.3 + (0.6 * (i + 0.5)) / chunks + random(i, 5) * 0.05, Math.sin(angle) * far);
  });
  return seeds.map((own, i) => {
    let solid = rock;
    for (const other of seeds) {
      if (other === own) continue;
      const normal = other.clone().sub(own).normalize();
      solid = cutSolid(solid, new THREE.Plane().setFromNormalAndCoplanarPoint(normal, own.clone().lerp(other, 0.5)), true);
    }
    const box = new THREE.Box3().setFromPoints(solid.flatMap((side) => side.corners));
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const shape = `${name}-${i}`;
    for (const side of solid) side.corners = side.corners.map((c) => c.clone().sub(center).divide(size));
    solids[shape] = solid;
    return { shape, position: center, size };
  });
}

const solids = {}; // shape name → its sides
export const rocks = {}; // 'stone0', 'boulder1', ... → its pieces
for (const { name, count, sides, chunks } of ROCKS) {
  for (let i = 0; i < count; i++) rocks[name + i] = crackRock(name + i, sides, chunks, 20 + i * 7 + sides);
}

const modelled = {}; // the pieces of the stones from the pack
for (const { pieces } of Object.values(packRocks)) for (const piece of pieces) modelled[piece.shape] = piece;

function modelledGeometry({ geometry, outer }, isWhole) {
  if (!isWhole) return geometry.clone();
  const seen = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) seen.setAttribute(name, new THREE.BufferAttribute(geometry.attributes[name].array.slice(0, outer * 3), 3));
  return seen;
}

// isWhole leaves out the sides that touch the next piece.
function solidGeometry(sides, isWhole) {
  const points = [];
  for (const { corners, isInner } of sides) {
    if (isInner && isWhole) continue;
    for (let i = 1; i < corners.length - 1; i++) {
      for (const p of [corners[0], corners[i], corners[i + 1]]) points.push(p.x, p.y, p.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A picture of a bunch of leaves. All corners lie in the middle; the shader spreads them, see foliage.js.
function leavesGeometry() {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap(() => [0, 1, 0]), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [(x + 1) / 2, (y + 1) / 2]), 2));
  geometry.setAttribute('leaf', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x * LEAF_SIZE, y * LEAF_SIZE, 0]), 3));
  return geometry;
}

// A round fruit with a dent on top and a short dark stalk
function fruitGeometry() {
  const line = [[0, -0.46], [0.2, -0.5], [0.42, -0.28], [0.5, 0.05], [0.42, 0.34], [0.22, 0.48], [0.06, 0.4], [0.05, 0.66], [0, 0.66]];
  const geometry = new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 9);
  const { position } = geometry.attributes;
  const colors = Array.from({ length: position.count }, (_, i) => (Math.hypot(position.getX(i), position.getZ(i)) < 0.07 && position.getY(i) > 0 ? 0.25 : 1));
  return geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap((c) => [c, c, c]), 3));
}

// A vegetable that was pulled out of a field, in its own colours
function cropGeometry(kind) {
  const { points, parts, index } = cropShapes[`${kind}-loose`];
  const { leaf, second = leaf[0], fruit = leaf } = LOOKS[kind];
  const pairs = [leaf, fruit, [second, second], [second, second], [BROWN, BROWN]].map((pair) => pair.map((color) => new THREE.Color(color)));
  const color = new THREE.Color();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from(parts).flatMap((part, i) => color.lerpColors(...pairs[part], points[i * 3 + 1] + 0.5).toArray()), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // It tumbles, so leaves are seen from below too: every side once more, turned round.
  const flat = geometry.toNonIndexed();
  for (const [name, { array }] of Object.entries(flat.attributes)) {
    const both = new Float32Array(array.length * 2);
    both.set(array);
    for (let i = 0; i < array.length; i += 3) both.set(array.slice(i, i + 3).map((v) => (name === 'normal' ? -v : v)), 2 * array.length - 3 - i);
    flat.setAttribute(name, new THREE.BufferAttribute(both, 3));
  }
  return flat;
}

// Branches all around a trunk. rows: how far out, how far down, place in the picture.
function branchesGeometry(count, wide, rows) {
  const points = [];
  const normals = [];
  const uvs = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const point = (out, side, down) => [x * out - z * side, 0.5 - down, z * out + x * side];
    for (let r = 0; r < rows.length - 1; r++) {
      const [near, far] = [rows[r], rows[r + 1]];
      const quad = [[near, -1], [near, 1], [far, 1], [near, -1], [far, 1], [far, -1]];
      for (const [[out, down, v], side] of quad) {
        points.push(...point(out, side * wide, down + 0.12));
        normals.push(x * 0.75, 0.66, z * 0.75);
        uvs.push((side + 1) / 2, 1 - v);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

// One side of a pointed roof. It is narrower at the top (-z), so that a whole round of them has no gaps.
export const TILE_TAPER = 0.7;
solids.tile = cube(0.5).map(({ corners }) => ({ corners: corners.map((c) => (c.z < 0 ? c.setX(c.x * TILE_TAPER) : c)), isInner: false }));

// The cap of a mushroom: the upper half of a ball, closed below
function capGeometry() {
  const line = [[0, -0.3], [0.5, -0.5], [0.46, -0.1], [0.32, 0.27], [0, 0.5]];
  return new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 9);
}

const plain = {
  cap: capGeometry,
  box: () => new THREE.BoxGeometry(1, 1, 1),
  pane: () => new THREE.BoxGeometry(1, 1, 1), // a window
  room: () => { // what is seen behind an open door, painted in foliage.js
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    return geometry.setAttribute('deep', new THREE.BufferAttribute(new Float32Array(24).fill(1), 1));
  },
  log: (isWhole) => new THREE.CylinderGeometry(LOG_TAPER / 2, 0.5, 1, 8, 1, isWhole),
  trunk: (isWhole) => new THREE.CylinderGeometry(TRUNK_TAPER / 2, 0.5, 1, 8, 1, isWhole), // its parts fit on each other
  leaves: leavesGeometry,
  ...creatureShapes,
  fruit: fruitGeometry,
  ...Object.fromEntries(Object.keys(cropShapes).filter((name) => name.endsWith('-loose')).map((name) => [`crop-${name.slice(0, -6)}`, () => cropGeometry(name.slice(0, -6))])),
  fir: () => branchesGeometry(FIR_BRANCHES, 0.2, [[0.02, 0, 1], [0.3, 0.3, 0.55], [0.5, 1, 0]]),
  frond: () => branchesGeometry(FRONDS, 0.12, [[0.02, 0.3, 1], [0.24, 0, 0.6], [0.42, 0.25, 0.25], [0.5, 0.8, 0]]), // first up, then down
};

// A shape that somebody makes while the game runs, as the armour of the Raja, see raja-shape.js
export const addShape = (name, make) => { plain[name] = make; };

// Which material of foliage.js a shape needs
export const materialOf = (shape) => ({ leaves: 'leaves', fir: 'fir', frond: 'fir', cap: 'shroom', pane: 'pane', room: 'pane' }[shape] ?? (isGlowing(shape) ? 'glow' : 'solid'));

// White; a piece brings its own colour.
function withColor(geometry) {
  if (geometry.attributes.color) return geometry;
  const white = new Float32Array(geometry.attributes.position.count * 3).fill(1);
  return geometry.setAttribute('color', new THREE.BufferAttribute(white, 3));
}

export function createShapeGeometry(name, isWhole = false) {
  const own = () => (solids[name] ? solidGeometry(solids[name], isWhole) : plain[name](isWhole));
  const made = modelled[name] ? modelledGeometry(modelled[name], isWhole) : own();
  const geometry = withColor(made.index ? made.toNonIndexed() : made);
  return materialOf(name) === 'solid' ? markSurface(geometry) : geometry;
}

// The corners of a rock piece, for the physics engine. null for all other shapes.
export function cornersOf(name) {
  if (!modelled[name]) return solids[name]?.flatMap((side) => side.corners) ?? null;
  const { position } = modelled[name].geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
}
