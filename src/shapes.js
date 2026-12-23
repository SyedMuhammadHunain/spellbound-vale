// The shapes that pieces are made of. Each fits into a box of one metre;
// a piece's scale gives its real size.
import * as THREE from 'three';
import { chance } from './ground.js';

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

const plain = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  ball: () => new THREE.IcosahedronGeometry(0.5, 1),
  log: () => new THREE.CylinderGeometry(0.42, 0.5, 1, 8),
};

export const shapeNames = () => [...Object.keys(plain), ...Object.keys(solids)];
export function createShapeGeometry(name, isWhole = false) {
  if (solids[name]) return solidGeometry(solids[name], isWhole);
  const geometry = plain[name]();
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

// The corners of a rock piece, for the physics engine. null for all other shapes.
export const cornersOf = (name) => solids[name]?.flatMap((side) => side.corners) ?? null;
