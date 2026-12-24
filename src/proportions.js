// How she is built. The model is a tall girl; here she becomes a small witch, with all numbers in one place.
// She is a grown-up of a small kind: about four heads tall, with a round body in a long robe.
import * as THREE from 'three';
import { lightEvenly, smoothNormals, soften, warpFace } from './girl-face.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;

// Shares of the tall girl. body: [aside, up, ahead], for the bones that match.
const BODY = [
  [/^(thigh|calf)/, [1, 0.6, 1]],
  [/^(foot|ball)/, [1.12, 1.12, 1.05]],
  [/^(pelvis|spine)/, [0.96, 0.8, 1]],
  [/^neck/, [0.8, 1.05, 0.8]],
  [/^Head/, [1.48, 1.42, 1.44]],
  [/^clavicle/, [0.86, 0.8, 0.9]],
  [/^(upperarm|lowerarm)/, [0.8, 1, 1]], // she stands with stretched arms
  [/^(hand|thumb|index|middle|ring|pinky)/, [1.08, 1.12, 1.12]],
];
export const SIZE = 0.9; // and then all of her
const shareOf = (name) => BODY.find(([bones]) => bones.test(name))?.[1] ?? [1, 1, 1];

// Some heights and widths of the tall girl, while she stands with stretched arms
const HEAD_AT = [0, 1.55, -0.011];
const HEIGHTS = { sole: 0, hips: 0.932, chest: 1.291, neck: 1.485, head: 1.55 };
const WIDTHS = [0, 0.029, 0.152, 0.392, 0.641, 0.8];

// The same heights and widths for the small one
const [, LEG] = shareOf('thigh_l');
const [, TRUNK] = shareOf('spine_01');
const [, NECK] = shareOf('neck_01');
const hips = HEIGHTS.hips * LEG + 0.009;
const chest = hips + (HEIGHTS.chest - HEIGHTS.hips) * TRUNK;
const neck = chest + (HEIGHTS.neck - HEIGHTS.chest) * TRUNK;
const head = neck + (HEIGHTS.head - HEIGHTS.neck) * NECK;
const shoulder = 0.029 * 0.96 + (0.152 - 0.029) * 0.86;
const SMALL_WIDTHS = [0, 0.028, shoulder, shoulder + 0.24 * 0.8, shoulder + 0.489 * 0.8, shoulder + 0.489 * 0.8 + 0.16 * 1.08];
const SMALL_HEIGHTS = [0, hips, chest, neck, head];

// Reads a value between known ones, and goes on straight after the last.
function between(from, to, value) {
  let i = from.findIndex((known) => known > value);
  if (i === -1) i = from.length - 1;
  i = Math.max(1, i);
  return lerp(to[i - 1], to[i], (value - from[i - 1]) / (from[i] - from[i - 1]));
}
const upTo = (y) => between(Object.values(HEIGHTS), SMALL_HEIGHTS, y);
const outTo = (x) => Math.sign(x) * between(WIDTHS, SMALL_WIDTHS, Math.abs(x));
const onHead = ([x, y, z]) => {
  const [wide, high, deep] = shareOf('Head');
  return [x * wide, head + (y - HEAD_AT[1]) * high, HEAD_AT[2] + (z - HEAD_AT[2]) * deep];
};
const sized = (place) => place.map((value) => value * SIZE);

// Where a place of the tall girl is on the small one. bone: what it hangs on
export function placeOn(bone, [x, y, z]) {
  if (bone === 'Head') return sized(onHead([x, y, z]));
  if (/arm|hand/.test(bone)) return sized([outTo(x), chest + (y - HEIGHTS.chest) * TRUNK, z]);
  if (bone === 'spine_03' && y > HEIGHTS.neck) return sized([x * 0.96, neck + (y - HEIGHTS.neck) * 0.4 - 0.012, z]); // her collar, below her round chin
  return sized([x * 0.96, upTo(y), z]);
}

// How each piece of her clothes is changed. Each takes a corner of the tall girl's.
const CLOTHES = {
  // Round like a bell: wide soon below the belt, and closing a little at the hem
  robe: ([x, y, z]) => {
    const down = clamp((1.09 - y) / 0.96, 0, 1);
    const wide = lerp(1.04, 0.86, down) + 0.3 * Math.sin(Math.PI * down ** 0.75);
    return [x * wide, lerp(upTo(1.09), 0.17, down), (z + 0.02) * wide - 0.02];
  },
  // Short, and round over her shoulders
  cape: ([x, y, z]) => {
    const down = clamp((1.54 - y) / 0.34, 0, 1);
    return [x * lerp(1.02, 0.94, down), lerp(neck + 0.004, upTo(1.225), down), (z + 0.03) * lerp(1, 1.16, down) - 0.03];
  },
  // Too large for her: a wide brim that sinks towards her eyes
  hat: ([x, y, z]) => {
    const [ax, ay, az] = onHead([x, y, z]);
    const up = clamp((y - 1.72) / 0.4, 0, 1);
    const wide = lerp(1.16, 1.28, up);
    return [ax * wide, ay - 0.028 + 0.02 * up, (az + 0.03) * wide - 0.03];
  },
  // Wide sleeves that reach over her wrists
  sleeve: ([x, y, z]) => {
    const down = clamp((Math.abs(x) - 0.35) / 0.275, 0, 1);
    const wide = lerp(1, 1.12, down);
    return [Math.sign(x) * lerp(outTo(0.35), outTo(0.645), down), chest + (1.42 - HEIGHTS.chest) * TRUNK + (y - 1.42) * wide, (z + 0.055) * wide - 0.055];
  },
};

// The same for a corner of her clothes
export const fitCloth = (name, corner) => sized(CLOTHES[name.replace(/_[lr]$/, '')](corner));
// Where a place is that is seen from the head of the model
export const fitHead = ([x, y, z]) => {
  const [wide, high, deep] = shareOf('Head');
  return [x * wide * SIZE, y * high * SIZE, z * deep * SIZE];
};
// How much larger things around her are
export const girth = (bone) => SIZE * (bone === 'Head' ? 1.7 : /arm/.test(bone) ? 1.06 : 1.04);

export const HIPS = (hips / HEIGHTS.hips) * SIZE; // shares of the model: how high her hips are,
export const LEGS = LEG * SIZE; // how long her legs
export const ARMS = 0.8 * SIZE; // and her arms
export const EYE_HEIGHT = 1.4; // metres above the ground, for the view through her eyes

// Her red cheeks, see girl-face.js
export const BLUSH = {
  cheek: fitHead(warpFace(new THREE.Vector3(0.062, 0.062, 0.06)).toArray()).slice(0, 2),
  lips: fitHead(warpFace(new THREE.Vector3(0, 0.034, 0.09)).toArray())[1],
  size: 0.03, least: 0.62,
};
const FACE_MIDDLE = fitHead([0, 0.08, -0.09]);

// Builds the model anew. Call it while she stands with stretched arms, at the middle of the world.
export function reshape(root, bones, animations) {
  if (root.userData.clips) return root.userData.clips; // one model is not shaped twice
  const vector = () => new THREE.Vector3();
  const share = (bone) => vector().fromArray(shareOf(bone.name));
  const before = new Map(Object.values(bones).map((bone) => [bone, bone.getWorldPosition(vector())]));
  const after = new Map([[bones.root, vector()]]);
  bones.root.traverse((bone) => {
    if (!bone.isBone || bone === bones.root) return;
    after.set(bone, before.get(bone).clone().sub(before.get(bone.parent)).multiply(share(bone.parent)).add(after.get(bone.parent)));
  });
  // Her soles are on the ground
  const [from, to] = ['ball_l', 'pelvis'].map((name) => bones[name]);
  const lift = before.get(from).y * share(from).y - after.get(from).y;
  for (const [bone, place] of after) if (bone !== bones.root) place.y += lift;
  const hipShare = after.get(to).y / before.get(to).y;

  // The skin goes along with its bones.
  const [at, moved, sum] = [vector(), vector(), vector()];
  const hung = [];
  root.traverse((mesh) => {
    if (mesh.isSkinnedMesh) {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
      const parts = mesh.skeleton.bones.map((bone) => ({ old: before.get(bone) ?? vector(), now: after.get(bone) ?? vector(), size: share(bone) }));
      for (let i = 0; i < position.count; i++) {
        at.fromBufferAttribute(position, i);
        sum.set(0, 0, 0);
        for (let k = 0; k < 4; k++) {
          const weight = skinWeight.getComponent(i, k);
          if (weight === 0) continue;
          const { old, now, size } = parts[skinIndex.getComponent(i, k)];
          sum.addScaledVector(moved.subVectors(at, old).multiply(size).add(now), weight);
        }
        position.setXYZ(i, ...sum.multiplyScalar(SIZE).toArray());
      }
      const { normal } = mesh.geometry.attributes;
      smoothNormals(position, mesh.geometry.index.array).forEach((way, i) => normal.setXYZ(i, way.x, way.y, way.z));
      mesh.geometry.computeBoundingSphere();
    } else if (mesh.isMesh) hung.push(mesh);
  });
  const toHead = (place) => place.multiply(share(bones.Head)).multiplyScalar(SIZE);
  for (const { name, geometry, position: place } of hung) {
    place.multiply(share(bones.Head)).multiplyScalar(SIZE);
    const { position, uv } = geometry.attributes;
    const moves = geometry.morphAttributes.position ?? [];
    const isBrow = (i) => name === 'lines' && uv.getX(i) > 0.76;
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i);
      const rest = toHead(warpFace(moved.copy(at))).clone();
      position.setXYZ(i, rest.x, rest.y, rest.z);
      for (const move of moves) {
        if (isBrow(i)) { // a brow goes as far as it is told, also close to her large eyes
          move.setXYZ(i, ...toHead(moved.fromBufferAttribute(move, i)).toArray());
          continue;
        }
        warpFace(moved.fromBufferAttribute(move, i).add(at));
        move.setXYZ(i, ...toHead(moved).sub(rest).toArray());
      }
    }
    for (const attribute of [position, ...moves]) attribute.needsUpdate = true;
    if (name !== 'face') continue;
    soften(geometry);
    lightEvenly(geometry, FACE_MIDDLE);
  }

  const turn = new THREE.Quaternion();
  for (const [bone, place] of after) {
    if (bone === bones.root) continue;
    bone.parent.getWorldQuaternion(turn).invert();
    bone.position.copy(place).sub(after.get(bone.parent)).multiplyScalar(SIZE).applyQuaternion(turn);
  }
  root.updateMatrixWorld(true);
  root.traverse((mesh) => { if (mesh.isSkinnedMesh) mesh.skeleton.calculateInverses(); });

  // Only her hips are moved by the clips. They bob less on short legs.
  root.userData.clips = animations.map((clip) => {
    const copy = clip.clone();
    for (const track of copy.tracks) if (track.name.endsWith('.position')) track.values = track.values.map((value) => value * hipShare * SIZE);
    return copy;
  });
  return root.userData.clips;
}
