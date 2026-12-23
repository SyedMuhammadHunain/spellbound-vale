// The stones from the Stylized Rock Pack, each cut into pieces that fit together exactly.
// public/models/LICENSE.txt says who made them. The world is built from them, so they are loaded first.
import * as THREE from 'three';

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
    near: shape(near),
    far: shape(far),
    pieces: pieces.map((piece, i) => ({ ...fitted(shape(piece)), shape: `${name}-${i}`, outer: piece.outer })), // outer: so many corners lie outside, the rest inside
  }];
  return Object.fromEntries(Object.entries(list).map(read));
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
