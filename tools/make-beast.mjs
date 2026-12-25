// Makes public/models/beast.bin from the free CC0 packs on this computer: the bones of the male and female base
// bodies, and the movements of the animation library. Their clothes, heads and fur are made in code (beast-shape.js),
// so no skin of the packs is put in. The file is laid out as raja.bin is: how long the head is, the head as JSON, numbers.
// node tools/make-beast.mjs <folder with ual and ubc> public/models/beast.bin
import fs from 'node:fs';
import path from 'node:path';
import * as THREE_ from 'three';

// Reads a glTF or GLB file as data only.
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
      const local = new THREE_.Matrix4().compose(
        new THREE_.Vector3(...(pose.get(i)?.translation ?? node.translation ?? [0, 0, 0])),
        new THREE_.Quaternion(...(pose.get(i)?.rotation ?? node.rotation ?? [0, 0, 0, 1])),
        new THREE_.Vector3(...(node.scale ?? [1, 1, 1])));
      const m = parent[i] === undefined ? local : of(parent[i]).m.clone().multiply(local);
      const p = new THREE_.Vector3(), q = new THREE_.Quaternion(), s = new THREE_.Vector3();
      m.decompose(p, q, s);
      return (out[i] = { m, p: p.toArray(), q });
    };
    j.nodes.forEach((_, i) => of(i));
    return out;
  }
  return { j, read, world, parent, THREE: THREE_ };
}

const [, , models, out] = process.argv;
const UBC = models + '/ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/';
const male = load(UBC + 'Superhero_Male_FullBody.gltf');
const female = load(UBC + 'Superhero_Female_FullBody.gltf');
const anim = load(models + '/ual/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb');
const { THREE } = male;
const BONES = [ // ours, its parent, and the name in the movements
  ['pelvis', -1, 'DEF-hips'], ['spine_01', 0, 'DEF-spine.001'], ['spine_02', 1, 'DEF-spine.002'], ['spine_03', 2, 'DEF-spine.003'], ['neck_01', 3, 'DEF-neck'], ['Head', 4, 'DEF-head'],
  ...['l', 'r'].flatMap((s, i) => { const S = s.toUpperCase(), a = 6 + i * 4; return [[`clavicle_${s}`, 3, `DEF-shoulder.${S}`], [`upperarm_${s}`, a, `DEF-upper_arm.${S}`], [`lowerarm_${s}`, a + 1, `DEF-forearm.${S}`], [`hand_${s}`, a + 2, `DEF-hand.${S}`]]; }),
  ...['l', 'r'].flatMap((s, i) => { const S = s.toUpperCase(), a = 14 + i * 4; return [[`thigh_${s}`, 0, `DEF-thigh.${S}`], [`calf_${s}`, a, `DEF-shin.${S}`], [`foot_${s}`, a + 1, `DEF-foot.${S}`], [`ball_${s}`, a + 2, `DEF-toe.${S}`]]; }),
];
const CLIPS = {
  idle: 'Idle_Loop', talk: 'Idle_Talking_Loop', walk: 'Walk_Loop', run: 'Jog_Fwd_Loop', guard: 'Sword_Idle', attack: 'Sword_Attack',
  jab: 'Punch_Jab', cross: 'Punch_Cross', roll: 'Roll', jumpStart: 'Jump_Start', jump: 'Jump_Loop', land: 'Jump_Land',
  raise: 'Spell_Simple_Enter', cast: 'Spell_Simple_Idle_Loop', shoot: 'Spell_Simple_Shoot', crouch: 'Crouch_Idle_Loop',
  kneel: 'Fixing_Kneeling', sit: 'Sitting_Idle_Loop', sitTalk: 'Sitting_Talking_Loop', rise: 'Sitting_Exit', hit: 'Hit_Chest', dance: 'Dance_Loop',
};
const RATE = 15;

const nodeOf = (g, name) => g.j.nodes.findIndex((n) => n.name === name);
const jointsOf = (body) => { const rest = body.world(); return BONES.map(([name]) => rest[nodeOf(body, name)].p.map((v) => +v.toFixed(4))); };
const joints = jointsOf(male);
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

const arrays = [['turns', Int16Array.from(turns)], ['hips', Int16Array.from(hips)]];
let size = 0;
const places = {};
for (const [name, a] of arrays) {
  size += size % 2;
  places[name] = [size, a.length];
  size += a.byteLength;
}
let head = JSON.stringify({ bones: BONES.map(([n]) => n), parents: BONES.map(([, p]) => p), joints, jointsFemale: jointsOf(female), clips, places });
while ((4 + head.length) % 4) head += ' ';
const file = Buffer.alloc(4 + head.length + size);
file.writeUInt32LE(head.length, 0);
file.write(head, 4);
for (const [name, a] of arrays) Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(file, 4 + head.length + places[name][0]);
fs.writeFileSync(out, file);
console.log('frames', frames, 'bytes', file.length);
