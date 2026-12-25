// Turns a glTF or GLB model that is on this computer into a file of src/actor.js. Nothing is downloaded.
//
//   node tools/make-actor.js model.glb public/models/name.bin        every skinned mesh, all its bones and movements
//   node tools/make-actor.js recipe.js public/models/name.bin        put together by a recipe
//
// A recipe is a small module; every field but parts may be left out:
//   export default {
//     base: '/folder/of/the/packs',                 // files are read from here
//     parts: [{ file: 'body.gltf', mesh: /Body/,    // which meshes (left out: all with a skin)
//       region: 0,                                  // colour region, or (corner) => region
//       shrink: (corner) => 0.01,                   // metres inwards, to hide under worn things
//       skip: (corner) => false }],                 // a triangle with all corners skipped is left out
//     movements: 'movements.glb',                   // left out: the file of the first part
//     bones: [['pelvis', null, 'DEF-hips'], ['spine_01', 'pelvis']],  // ours, its parent, its name in the movements
//     clips: { idle: 'Idle_Loop' },                 // ours and theirs; left out: all
//     rate: 20,                                     // moments a second
//   };
// corner: { x, y, z, share(/names of bones/) → how much of its weight is on them }
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { load } from './gltf.js';

export const LIMITS = { bones: 40, triangles: 12000, bytes: 300_000 };

const nodeOf = (g, name) => g.j.nodes.findIndex((n) => n.name === name);

// The bones of the model's own skins, each with the nearest joint above it
function ownBones(g) {
  if (!g.j.skins?.length) throw new Error('the model has no skin');
  const joints = new Set(g.j.skins.flatMap((skin) => skin.joints));
  const above = (i) => {
    for (let p = g.parent[i]; p !== undefined; p = g.parent[p]) if (joints.has(p)) return g.j.nodes[p].name;
    return null;
  };
  return [...joints].map((i) => [g.j.nodes[i].name, above(i)]);
}

// Parents before their children, and the number of the parent in place of its name
function sorted(bones) {
  const out = [];
  const put = (name) => bones.filter(([, parent]) => parent === name).forEach(([own, , source = own]) => {
    out.push({ name: own, parent: out.findIndex((b) => b.name === name), source });
    put(own);
  });
  put(null);
  if (out.length !== bones.length) throw new Error('some bones hang on no root');
  return out;
}

function addPart(g, part, bones, corners, index) {
  const world = g.world();
  // Which of our bones takes the weight of a joint of the model: itself, or the nearest above it that we keep
  const boneOf = (node) => {
    for (let i = node; i !== undefined; i = g.parent[i]) {
      const at = bones.findIndex((b) => b.name === g.j.nodes[i].name);
      if (at >= 0) return at;
    }
    return 0;
  };
  const skinned = g.j.nodes.filter((n) => n.mesh !== undefined && n.skin !== undefined
    && (!part.mesh || part.mesh.test(g.j.meshes[n.mesh].name ?? '')));
  if (!skinned.length) throw new Error(`${part.file}: no skinned mesh fits`);
  for (const node of skinned) {
    const skin = g.j.skins[node.skin];
    const binds = skin.inverseBindMatrices === undefined ? null : g.read(skin.inverseBindMatrices);
    const places = skin.joints.map((joint, i) => {
      const bind = binds ? new THREE.Matrix4().fromArray(binds, i * 16) : new THREE.Matrix4();
      return world[joint].m.clone().multiply(bind);
    });
    const kept = skin.joints.map(boneOf);
    for (const primitive of g.j.meshes[node.mesh].primitives) {
      const at = primitive.attributes;
      const [p, n, js, w] = [g.read(at.POSITION), at.NORMAL === undefined ? null : g.read(at.NORMAL), g.read(at.JOINTS_0), g.read(at.WEIGHTS_0)];
      const count = p.length / 3;
      const ix = primitive.indices === undefined ? Array.from({ length: count }, (_, i) => i) : g.read(primitive.indices);
      const [v, m, sum, nsum, rest] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix3()];
      const list = Array.from({ length: count }, (_, i) => {
        const sums = new Map();
        sum.set(0, 0, 0);
        nsum.set(0, 0, 0);
        let total = 0;
        for (let k = 0; k < 4; k++) {
          const weight = w[i * 4 + k];
          if (!(weight > 0)) continue;
          const joint = js[i * 4 + k];
          total += weight;
          sum.addScaledVector(v.fromArray(p, i * 3).applyMatrix4(places[joint]), weight);
          if (n) nsum.addScaledVector(m.fromArray(n, i * 3).applyMatrix3(rest.setFromMatrix4(places[joint])).normalize(), weight);
          sums.set(kept[joint], (sums.get(kept[joint]) ?? 0) + weight);
        }
        const weights = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const all = weights.reduce((a, [, x]) => a + x, 0);
        return { place: sum.divideScalar(total).toArray(), normal: nsum.normalize().toArray(), weights: weights.map(([b, x]) => [b, x / all]) };
      });
      const seen = new Map();
      const cornerOf = (i) => {
        const [x, y, z] = list[i].place;
        return { x, y, z, share: (re) => list[i].weights.reduce((s, [b, x]) => s + (re.test(bones[b].name) ? x : 0), 0) };
      };
      const corner = (i) => {
        if (seen.has(i)) return seen.get(i);
        const one = cornerOf(i);
        const { normal, weights } = list[i];
        const s = part.shrink?.(one) ?? 0;
        corners.position.push(one.x - normal[0] * s, one.y - normal[1] * s, one.z - normal[2] * s);
        corners.normal.push(...normal);
        for (let k = 0; k < 4; k++) {
          corners.joints.push(weights[k]?.[0] ?? 0);
          corners.weights.push(Math.round((weights[k]?.[1] ?? 0) * 255));
        }
        corners.region.push(typeof part.region === 'function' ? part.region(one) : part.region ?? 0);
        seen.set(i, corners.region.length - 1);
        return seen.get(i);
      };
      for (let t = 0; t < ix.length; t += 3) {
        const tri = [ix[t], ix[t + 1], ix[t + 2]];
        if (part.skip && tri.every((i) => part.skip(cornerOf(i)))) continue;
        index.push(...tri.map(corner));
      }
    }
  }
}

// The moment `time` of an animation as a pose of nodes
function poseAt(g, tracks, time) {
  const map = new Map();
  for (const { node, path: what, times, values, how } of tracks) {
    let k = times.findIndex((t) => t > time);
    if (k === -1) k = times.length;
    const [i, j] = [Math.max(0, k - 1), Math.min(times.length - 1, k)];
    const share = j === i || how === 'STEP' ? 0 : (time - times[i]) / (times[j] - times[i]);
    const n = what === 'rotation' ? 4 : 3;
    const [step, skip] = how === 'CUBICSPLINE' ? [n * 3, n] : [n, 0]; // of a spline only the middle value
    const [x, y] = [i, j].map((at) => values.slice(at * step + skip, at * step + skip + n));
    const v = n === 4 ? new THREE.Quaternion(...x).slerp(new THREE.Quaternion(...y), share).toArray() : Array.from(x, (u, c) => u + (y[c] - u) * share);
    if (!map.has(node)) map.set(node, {});
    map.get(node)[what] = v;
  }
  return g.world(map);
}

function movements(g, recipe, bones, joints, unit) {
  const still = g.world();
  const nodes = bones.map((b) => nodeOf(g, b.source));
  const root = nodes[0];
  if (root < 0) throw new Error(`the movements have no bone ${bones[0].source}`);
  const leg = Math.abs(still[root].p.y) > 0.01 ? joints[0].y / still[root].p.y : 1;
  const animations = g.j.animations ?? [];
  const wanted = recipe.clips ?? Object.fromEntries(animations.map((a) => [a.name, a.name]));
  const rate = recipe.rate ?? 20;
  const [turns, hips, clips] = [[], [], []];
  let frames = 0;
  // A model without movements stands still.
  const list = Object.keys(wanted).length ? Object.entries(wanted) : [['idle', null]];
  for (const [name, source] of list) {
    const a = source === null ? { channels: [], samplers: [] } : animations.find((one) => one.name === source);
    if (!a) throw new Error(`no movement ${source}`);
    const tracks = a.channels.filter((c) => c.target.path === 'rotation' || c.target.path === 'translation').map((c) => {
      const s = a.samplers[c.sampler];
      return { node: c.target.node, path: c.target.path, times: g.read(s.input), values: g.read(s.output), how: s.interpolation };
    });
    const long = Math.max(1 / rate, ...tracks.map((t) => t.times.at(-1)));
    const count = Math.max(1, Math.round(long * rate));
    clips.push({ name, first: frames, count, long });
    for (let f = 0; f <= count; f++) { // one more, to blend into
      const world = poseAt(g, tracks, (f / count) * long);
      const deltas = [];
      bones.forEach(({ parent }, b) => {
        const i = nodes[b];
        const delta = i >= 0 ? world[i].q.clone().multiply(still[i].q.clone().invert())
          : parent < 0 ? new THREE.Quaternion() : deltas[parent].clone();
        deltas.push(delta);
        const local = parent < 0 ? delta.clone() : deltas[parent].clone().invert().multiply(delta);
        turns.push(...local.normalize().toArray().map((v) => Math.round(v * 32767)));
      });
      hips.push(...world[root].p.clone().sub(still[root].p).multiplyScalar(leg * unit).toArray().map((v) => clamp16(v)));
    }
    frames += count + 1;
  }
  return { turns, hips, clips };
}

const clamp16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v)));

export async function makeActor(recipe) {
  const read = new Map();
  const at = (file) => {
    const full = path.resolve(recipe.base ?? '.', file);
    if (!read.has(full)) read.set(full, load(full));
    return read.get(full);
  };
  const first = at(recipe.parts[0].file);
  const bones = sorted(recipe.bones ?? ownBones(first));
  if (bones.length > LIMITS.bones) throw new Error(`${bones.length} bones, at most ${LIMITS.bones}: give a list of bones in a recipe`);
  const corners = { position: [], normal: [], joints: [], weights: [], region: [] };
  const index = [];
  for (const part of recipe.parts) addPart(at(part.file), part, bones, corners, index);
  if (index.length / 3 > LIMITS.triangles) throw new Error(`${index.length / 3} triangles, at most ${LIMITS.triangles}`);
  const rest = first.world();
  const joints = bones.map((b) => {
    const node = nodeOf(first, b.name);
    if (node < 0) throw new Error(`the model has no bone ${b.name}`);
    return rest[node].p;
  });
  // 16000 to a metre reaches 2 m; a bigger body is written coarser.
  const far = corners.position.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  const unit = Math.min(16000, Math.floor(32000 / Math.max(far, 1e-3)));
  const { turns, hips, clips } = movements(at(recipe.movements ?? recipe.parts[0].file), recipe, bones, joints, unit);

  const arrays = [
    ['position', Int16Array.from(corners.position, (v) => Math.round(v * unit))],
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
  let head = JSON.stringify({
    bones: bones.map((b) => b.name), parents: bones.map((b) => b.parent), unit,
    joints: joints.map((p) => p.toArray().map((v) => +v.toFixed(4))), clips, places,
  });
  while ((4 + Buffer.byteLength(head)) % 4) head += ' ';
  const long = Buffer.byteLength(head);
  const file = Buffer.alloc(4 + long + size);
  file.writeUInt32LE(long, 0);
  file.write(head, 4);
  for (const [name, a] of arrays) Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(file, 4 + long + places[name][0]);
  if (file.length > LIMITS.bytes) throw new Error(`${file.length} bytes, at most ${LIMITS.bytes}: fewer movements or a lower rate`);
  return { file, corners: corners.region.length, triangles: index.length / 3, bones: bones.length, clips: clips.length };
}

async function main([from, to]) {
  if (!from || !to) throw new Error('use: node tools/make-actor.js <model.glb | recipe.js> <out.bin>');
  const recipe = /\.m?js$/.test(from) ? (await import(pathToFileURL(path.resolve(from)))).default : { parts: [{ file: from }] };
  const { file, ...counts } = await makeActor(recipe);
  fs.writeFileSync(to, file);
  console.log({ ...counts, bytes: file.length });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main(process.argv.slice(2));
