// Reads a glTF or GLB file as data only.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = { 5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255], 5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1] };

export function load(file) {
  const bytes = fs.readFileSync(file);
  let j, binary;
  if (bytes.readUInt32LE(0) === 0x46546c67) { // 'glTF': the binary form
    const long = bytes.readUInt32LE(12);
    j = JSON.parse(bytes.subarray(20, 20 + long));
    binary = bytes.subarray(28 + long);
  } else j = JSON.parse(bytes);
  const buffers = (j.buffers ?? []).map(({ uri }) => {
    if (uri === undefined) return binary;
    if (uri.startsWith('data:')) return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
    return fs.readFileSync(path.join(path.dirname(file), path.basename(decodeURIComponent(uri))));
  });

  function read(i) {
    const a = j.accessors[i];
    if (a.sparse) throw new Error(`${file}: sparse accessors are not read`);
    const view = j.bufferViews[a.bufferView];
    const n = SIZE[a.type];
    const [get, long, max] = TYPES[a.componentType];
    const from = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const stride = view.byteStride ?? long * n;
    const out = new Float64Array(a.count * n);
    for (let k = 0; k < a.count; k++) {
      for (let c = 0; c < n; c++) out[k * n + c] = buffers[view.buffer ?? 0][get](from + k * stride + c * long) / (a.normalized ? max : 1);
    }
    return out;
  }

  const parent = [];
  j.nodes.forEach((node, i) => (node.children ?? []).forEach((c) => { parent[c] = i; }));
  const rest = (node) => {
    const [p, q, s] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
    if (node.matrix) new THREE.Matrix4().fromArray(node.matrix).decompose(p, q, s);
    else {
      if (node.translation) p.fromArray(node.translation);
      if (node.rotation) q.fromArray(node.rotation);
      if (node.scale) s.fromArray(node.scale);
    }
    return { translation: p, rotation: q, scale: s };
  };
  // Matrix, place and turn of each node in the world; pose: node → { translation, rotation } over the rest
  function world(pose = new Map()) {
    const out = [];
    const of = (i) => {
      if (out[i]) return out[i];
      const own = rest(j.nodes[i]);
      const over = pose.get(i);
      if (over?.translation) own.translation.fromArray(over.translation);
      if (over?.rotation) own.rotation.fromArray(over.rotation);
      const local = new THREE.Matrix4().compose(own.translation, own.rotation, own.scale);
      const m = parent[i] === undefined ? local : of(parent[i]).m.clone().multiply(local);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      m.decompose(p, q, s);
      return (out[i] = { m, p, q });
    };
    j.nodes.forEach((_, i) => of(i));
    return out;
  }
  return { j, read, world, parent };
}
