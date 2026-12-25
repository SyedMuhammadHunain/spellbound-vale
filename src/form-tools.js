// Small tools for the forms of creatures (see addForm in groups.js): tubes, lumps and thin sheets, each with a soft
// shading in the colours of its corners, which the colour of the piece multiplies.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './noise.js';

const vec = ([x, y, z]) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

// Several into one. All keep only places, normals and colours.
export function join(...list) {
  return mergeGeometries(list.map((geometry) => {
    const made = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!made.attributes.normal) made.computeVertexNormals();
    made.deleteAttribute('uv');
    if (!made.attributes.color) made.setAttribute('color', new THREE.BufferAttribute(new Float32Array(made.attributes.position.count * 3).fill(1), 3));
    return made;
  }));
}

// Darker below than above. low and high: how much of the piece's colour, or a colour of their own.
export function shade(geometry, low = 0.7, high = 1.12) {
  const made = join(geometry);
  made.computeBoundingBox();
  const { min, max } = made.boundingBox;
  const { position, color } = made.attributes;
  const [a, b, tone] = [low, high].map((v) => new THREE.Color().setScalar(typeof v === 'number' ? v : 1)).concat(new THREE.Color());
  if (typeof low !== 'number') a.set(low);
  if (typeof high !== 'number') b.set(high);
  for (let i = 0; i < position.count; i++) {
    tone.lerpColors(a, b, (position.getY(i) - min.y) / (max.y - min.y || 1));
    color.setXYZ(i, color.getX(i) * tone.r, color.getY(i) * tone.g, color.getZ(i) * tone.b);
  }
  return made;
}

// Round along a line of points, with its own thickness at each. flat: how high against how wide.
export function tube(points, radii, { sides = 7, flat = 1, isHard = false } = {}) {
  const line = points.map(vec);
  const position = [];
  const index = [];
  line.forEach((at, i) => {
    const along = line[Math.min(i + 1, line.length - 1)].clone().sub(line[Math.max(i - 1, 0)]).normalize();
    const one = new THREE.Vector3().crossVectors(along, Math.abs(along.y) > 0.9 ? SIDE : UP).normalize();
    const two = new THREE.Vector3().crossVectors(one, along);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const p = at.clone().addScaledVector(one, Math.cos(a) * radii[i]).addScaledVector(two, Math.sin(a) * radii[i] * flat);
      position.push(p.x, p.y, p.z);
    }
  });
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * sides + k;
    const b = i * sides + ((k + 1) % sides);
    index.push(a, b, a + sides, b, b + sides, a + sides);
  }
  for (let k = 1; k < sides - 1; k++) { // the two ends closed
    index.push(0, k + 1, k);
    const last = (line.length - 1) * sides;
    index.push(last, last + k, last + k + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  if (isHard) {
    const made = geometry.toNonIndexed();
    made.computeVertexNormals();
    return made;
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A round lump. bumps: how uneven, as a share of its radius. isHard: faces show, as of a stone.
export function lump(at, radius, { squash = [1, 1, 1], bumps = 0, seed = 1, detail = 1, isHard = false } = {}) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const { position, normal } = geometry.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    if (!isHard) normal.setXYZ(i, p.x / squash[0], p.y / squash[1], p.z / squash[2]);
    p.multiplyScalar(radius * (1 + bumps * (noise(p.x * 2.3 + seed, p.y * 2.3 + p.z * 1.7, seed) - 0.5) * 2));
    position.setXYZ(i, p.x * squash[0] + at[0], p.y * squash[1] + at[1], p.z * squash[2] + at[2]);
  }
  if (isHard) geometry.computeVertexNormals();
  else geometry.normalizeNormals();
  return geometry;
}

// A thin sheet, seen from both sides: a wing, a fin, a strip of cloth. points: its outline in one plane, around which
// the first point sees all the others (it is made of triangles from that one).
export function sheet(points) {
  const position = [];
  for (let i = 1; i < points.length - 1; i++) {
    position.push(...points[0], ...points[i], ...points[i + 1]);
    position.push(...points[0], ...points[i + 1], ...points[i]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The same form for the other side
export function mirrored(geometry) {
  const made = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).scale(-1, 1, 1);
  for (const { array, itemSize } of Object.values(made.attributes)) { // turned round, so that its outer side stays outside
    for (let i = 0; i < array.length; i += itemSize * 3) for (let k = 0; k < itemSize; k++) [array[i + itemSize + k], array[i + itemSize * 2 + k]] = [array[i + itemSize * 2 + k], array[i + itemSize + k]];
  }
  return made;
}
