// The stones from the Stylized Rock Pack, each cut into pieces that fit together exactly.
// public/models/LICENSE.txt says who made them. The world is built from them, so they are loaded first.
import * as THREE from 'three';
import { noise, smooth } from './noise.js';

const FILE = '/models/rocks.bin';

// The tests run without a browser and read the file from the disk.
async function load() {
  const { process } = globalThis;
  if (process?.versions?.node) return Uint8Array.from(process.getBuiltinModule('node:fs').readFileSync(`public${FILE}`)).buffer;
  return (await fetch(FILE)).arrayBuffer();
}

// The file: length of the list of contents, the list, and then all numbers one after the other.
export function readRocks(buffer) {
  const start = 4 + new DataView(buffer).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4)));
  function shape({ corners, position, normal }) {
    const [from, turned] = [new Int16Array(buffer, start + position, corners * 3), new Int8Array(buffer, start + normal, corners * 3)];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(from, (v) => v / 32767), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(turned, (v) => v / 127), 3));
    return geometry;
  }
  const read = ([name, { near, far, pieces }]) => [name, {
    near: withMoss(shape(near)),
    far: withMoss(shape(far)),
    pieces: pieces.map((piece, i) => ({ ...fitted(withMoss(shape(piece), piece.outer)), shape: `${name}-${i}`, outer: piece.outer })), // outer: so many corners lie outside, the rest inside
  }];
  return Object.fromEntries(Object.entries(list).map(read));
}

// How much moss grows at each corner: on top, in patches, and never on the sides that lie inside.
// Only stones that are painted as mossy show it, see surface.js.
function withMoss(geometry, outer = Infinity) {
  const { position, normal } = geometry.attributes;
  const moss = Float32Array.from({ length: position.count }, (_, i) => {
    if (i >= outer) return 0;
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    return Math.min(1, smooth((normal.getY(i) + 0.35) / 1.1) * (0.8 + 0.45 * noise(x * 3.1 + y, z * 3.1 - y, 77)));
  });
  return geometry.setAttribute('moss', new THREE.BufferAttribute(moss, 1));
}

// Puts a piece into a box of one metre, as all shapes are.
function fitted(geometry) {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const position = geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-position.x, -position.y, -position.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  return { geometry, position, size };
}

export const packRocks = readRocks(await load());
