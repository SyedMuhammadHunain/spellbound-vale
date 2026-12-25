// Bakes public/models/goddess.bin: of the female body of Universal Base Characters only what her robes leave to be seen
// (head, neck and hands), her long hair, brows and eyes, and movements of Universal Animation Library. Both are CC0, by
// Quaternius. The format is that of raja.bin. Run: node scripts/bake-goddess.mjs <folder with ubc/ and ual/> public/models/goddess.bin
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const [models, out] = process.argv.slice(2);
const UBC = `${models}/ubc/Universal Base Characters[Standard]/`;
const HAIR = `${UBC}Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/`;
function load(p) {
  const b = fs.readFileSync(p);
  let j, bin;
  if (p.endsWith('glb')) {
    const n = b.readUInt32LE(12);
    j = JSON.parse(b.subarray(20, 20 + n));
    bin = b.subarray(20 + n + 8);
  } else {
    j = JSON.parse(b);
    bin = fs.readFileSync(path.join(path.dirname(p), path.basename(j.buffers[0].uri)));
  }
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const read = (i) => {
    const a = j.accessors[i];
    const view = j.bufferViews[a.bufferView];
    const n = SIZE[a.type];
    const [get, bytes, max] = { 5126: ['readFloatLE', 4, 1], 5123: ['readUInt16LE', 2, 65535], 5121: ['readUInt8', 1, 255], 5125: ['readUInt32LE', 4, 1], 5122: ['readInt16LE', 2, 32767] }[a.componentType];
    const from = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const stride = view.byteStride ?? bytes * n;
    const out = new Float64Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin[get](from + k * stride + c * bytes) / (a.normalized ? max : 1);
    return out;
  };
  const parent = [];
  j.nodes.forEach((node, i) => (node.children ?? []).forEach((c) => { parent[c] = i; }));
  // World place and turn of each node; pose: node → { translation, rotation } over the rest
  function world(pose = new Map()) {
    const out = [];
    const of = (i) => {
      if (out[i]) return out[i];
      const node = j.nodes[i];
      const local = new THREE.Matrix4().compose(
        new THREE.Vector3(...(pose.get(i)?.translation ?? node.translation ?? [0, 0, 0])),
        new THREE.Quaternion(...(pose.get(i)?.rotation ?? node.rotation ?? [0, 0, 0, 1])),
        new THREE.Vector3(...(node.scale ?? [1, 1, 1])));
      const m = parent[i] === undefined ? local : of(parent[i]).m.clone().multiply(local);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      m.decompose(p, q, s);
      return (out[i] = { m, p: p.toArray(), q });
    };
    j.nodes.forEach((_, i) => of(i));
    return out;
  }
  return { j, read, world, parent };
}

const body = load(`${UBC}Base Characters/Godot - UE/Superhero_Female_FullBody.gltf`);
const hair = load(`${HAIR}Hair_Long.gltf`);
const brows = load(`${HAIR}Eyebrows_Female.gltf`);
const anim = load(`${models}/ual/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb`);
const BONES = [ // ours, its parent, and the name in the movements
  ['pelvis', -1, 'DEF-hips'], ['spine_01', 0, 'DEF-spine.001'], ['spine_02', 1, 'DEF-spine.002'], ['spine_03', 2, 'DEF-spine.003'], ['neck_01', 3, 'DEF-neck'], ['Head', 4, 'DEF-head'],
  ...['l', 'r'].flatMap((s, i) => { const S = s.toUpperCase(), a = 6 + i * 4; return [[`clavicle_${s}`, 3, `DEF-shoulder.${S}`], [`upperarm_${s}`, a, `DEF-upper_arm.${S}`], [`lowerarm_${s}`, a + 1, `DEF-forearm.${S}`], [`hand_${s}`, a + 2, `DEF-hand.${S}`]]; }),
  ...['l', 'r'].flatMap((s, i) => { const S = s.toUpperCase(), a = 14 + i * 4; return [[`thigh_${s}`, 0, `DEF-thigh.${S}`], [`calf_${s}`, a, `DEF-shin.${S}`], [`foot_${s}`, a + 1, `DEF-foot.${S}`], [`ball_${s}`, a + 2, `DEF-toe.${S}`]]; }),
];
const CLIPS = { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', sit: 'Sitting_Idle_Loop', hitChest: 'Hit_Chest', hitHead: 'Hit_Head', raise: 'Spell_Simple_Enter', cast: 'Spell_Simple_Idle_Loop', shoot: 'Spell_Simple_Shoot', talk: 'Idle_Talking_Loop' };
const RATE = 20;
const [SKIN, HAIR_TONE, BROW, EYE] = [0, 1, 2, 3];

const nodeOf = (g, name) => g.j.nodes.findIndex((n) => n.name === name);
const rest = body.world();
const joints = BONES.map(([name]) => rest[nodeOf(body, name)].p);

// Which of our bones takes the weight of a joint of the model: itself, or the nearest above it that we keep
function boneOf(g, node) {
  for (let i = node; i !== undefined; i = g.parent[i]) {
    const at = BONES.findIndex(([name]) => name === g.j.nodes[i].name);
    if (at >= 0) return at;
  }
  return 0;
}

const corners = { position: [], normal: [], joints: [], weights: [], region: [] };
const index = [];
// keep(share, y): whether a corner is used. cell: corners nearer than this become one, so that there are fewer triangles.
function add(g, mesh, region, { keep = () => true, cell = 0 } = {}) {
  const q = g.j.meshes[mesh].primitives[0];
  const at = q.attributes;
  const [p, n, js, w, ix] = [g.read(at.POSITION), g.read(at.NORMAL), g.read(at.JOINTS_0), g.read(at.WEIGHTS_0), g.read(q.indices)];
  const skin = g.j.skins[0].joints.map((node) => boneOf(g, node));
  const list = Array.from({ length: p.length / 3 }, (_, i) => {
    const sums = new Map();
    for (let k = 0; k < 4; k++) if (w[i * 4 + k] > 0) sums.set(skin[js[i * 4 + k]], (sums.get(skin[js[i * 4 + k]]) ?? 0) + w[i * 4 + k]);
    return [...sums].sort((a, b) => b[1] - a[1]).slice(0, 4);
  });
  const used = (i) => keep((re) => list[i].reduce((s, [b, v]) => s + (re.test(BONES[b][0]) ? v : 0), 0), p[i * 3 + 1]);
  const kept = new Map();
  const corner = (i) => {
    const key = cell ? [0, 1, 2].map((c) => Math.round(p[i * 3 + c] / cell)).join() : i;
    if (kept.has(key)) return kept.get(key);
    corners.position.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    corners.normal.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    const total = list[i].reduce((a, [, v]) => a + v, 0);
    for (let k = 0; k < 4; k++) {
      corners.joints.push(list[i][k]?.[0] ?? 0);
      corners.weights.push(Math.round(((list[i][k]?.[1] ?? 0) / total) * 255));
    }
    corners.region.push(region);
    kept.set(key, corners.region.length - 1);
    return kept.get(key);
  };
  for (let t = 0; t < ix.length; t += 3) {
    const tri = [ix[t], ix[t + 1], ix[t + 2]];
    if (!tri.every(used)) continue;
    const made = tri.map(corner);
    if (new Set(made).size === 3) index.push(...made);
  }
  console.log(g.j.meshes[mesh].name, index.length / 3, 'triangles so far');
}
const named = (g, re) => g.j.meshes.findIndex((m) => re.test(m.name));
const skinned = named(body, /Superhero|Retopology/);
add(body, skinned, SKIN, { keep: (share, y) => share(/Head|neck/) > 0.5 && y > 1.47, cell: 0.0065 });
add(body, skinned, SKIN, { keep: (share) => share(/hand_/) > 0.6, cell: 0.0145 });
add(body, named(body, /Eyebrows/), BROW, { cell: 0.006 });
add(body, named(body, /Eyes/), EYE, { cell: 0.006 });
add(hair, 0, HAIR_TONE, { cell: 0.025 });

// Movements: how each bone turns against the one above it, both measured from standing with arms out
const still = anim.world();
const pose = (clip) => {
  const a = anim.j.animations.find((one) => one.name === clip);
  const tracks = a.channels.map((c) => ({ node: c.target.node, path: c.target.path, times: anim.read(a.samplers[c.sampler].input), values: anim.read(a.samplers[c.sampler].output) }));
  const long = Math.max(...tracks.map((t) => t.times.at(-1)));
  const at = (time) => {
    const map = new Map();
    for (const { node, path, times, values } of tracks) {
      if (path !== 'translation' && path !== 'rotation') continue;
      let k = times.findIndex((t) => t > time);
      if (k === -1) k = times.length;
      const [i, j] = [Math.max(0, k - 1), Math.min(times.length - 1, k)];
      const share = j === i ? 0 : (time - times[i]) / (times[j] - times[i]);
      const n = path === 'rotation' ? 4 : 3;
      const [x, y] = [values.slice(i * n, i * n + n), values.slice(j * n, j * n + n)];
      let v;
      if (n === 4) v = new THREE.Quaternion(...x).slerp(new THREE.Quaternion(...y), share).toArray();
      else v = Array.from(x, (u, c) => u + (y[c] - u) * share);
      if (!map.has(node)) map.set(node, {});
      map.get(node)[path] = v;
    }
    return anim.world(map);
  };
  return { long, at };
};
const turns = [];
const hips = [];
const clips = [];
let frames = 0;
const leg = joints[0][1] / still[nodeOf(anim, 'DEF-hips')].p[1];
for (const [name, source] of Object.entries(CLIPS)) {
  const { long, at } = pose(source);
  const count = Math.max(1, Math.round(long * RATE));
  clips.push({ name, first: frames, count, long });
  for (let f = 0; f <= count; f++) { // one more, to blend into
    const world = at((f / count) * long);
    const deltas = BONES.map(([, , src]) => {
      const i = nodeOf(anim, src);
      return world[i].q.clone().multiply(still[i].q.clone().invert());
    });
    BONES.forEach(([, parent], b) => {
      const local = parent < 0 ? deltas[b] : deltas[parent].clone().invert().multiply(deltas[b]);
      turns.push(...local.normalize().toArray().map((v) => Math.round(v * 32767)));
    });
    const h = nodeOf(anim, 'DEF-hips');
    hips.push(...[0, 1, 2].map((c) => Math.round((world[h].p[c] - still[h].p[c]) * leg * 16000)));
  }
  frames += count + 1;
}

const arrays = [
  ['position', Int16Array.from(corners.position, (v) => Math.round(v * 16000))],
  ['normal', Int8Array.from(corners.normal, (v) => Math.round(v * 127))],
  ['joints', Uint8Array.from(corners.joints)],
  ['weights', Uint8Array.from(corners.weights)],
  ['region', Uint8Array.from(corners.region)],
  ['index', Uint16Array.from(index)],
  ['turns', Int16Array.from(turns)],
  ['hips', Int16Array.from(hips)],
];
let size = 0;
const places = {};
for (const [name, a] of arrays) {
  size += size % 2;
  places[name] = [size, a.length];
  size += a.byteLength;
}
let head = JSON.stringify({ bones: BONES.map(([n]) => n), parents: BONES.map(([, p]) => p), joints: joints.map((p) => p.map((v) => +v.toFixed(4))), clips, places });
while ((4 + head.length) % 4) head += ' ';
const file = Buffer.alloc(4 + head.length + size);
file.writeUInt32LE(head.length, 0);
file.write(head, 4);
for (const [name, a] of arrays) Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(file, 4 + head.length + places[name][0]);
fs.writeFileSync(out, file);
console.log('corners', corners.region.length, 'triangles', index.length / 3, 'frames', frames, 'bytes', file.length);
