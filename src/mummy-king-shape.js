// The body of King Ossaren: the free body and movements of public/models/raja.bin, made slender and 4 m tall with his
// crown, wound in linen painted in the shader, with golden mask, crown, collar, shoulder plates and staff made in code.
// Loose linen trails from him and golden scarabs circle him. Under the linen there is only sand and light.
// What he wears is one drawing with the body; a piece that breaks off becomes a piece like those of a house, see debris.js.
//
// createKingShape(scene, file)  file: see loadRaja in raja-shape.js. The shape:
//   pieces, update(dt, pose), breakOff(group, velocity), jointAt(name, out), has(group), dispose()
//   pose: { at, facing, floor, clip, time, loops, lean, eyes: 0..1, swarm: { at, wide, high } | null, sandy: 0..1, fade }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece, loosen } from './debris.js';
import { chance } from './noise.js';
import { createPaint } from './paint.js';
import { addShape } from './shapes.js';

export const SIZE = 1.93; // of the model in the file, so that he is 4 m to the tips of his crown
export const GROWN = 2; // and then twice that: 8 m
const HEM = '#2b2f6e'; // of his royal mantle
export const BREAKS = ['mask', 'crown', 'staff', 'plateL', 'plateR', 'linen'];
export const SCARABS = 80;
const BLEND = 0.3; // seconds from one movement to the next
const PARTS = 16;
const RIBBON = 12; // joints of one strip of linen
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const { PI, sin, cos } = Math;

const GOLD = '#f0b63c';
const GOLD_DEEP = '#b87a22';
const TEAL = '#1f8a86';
const BLUE = '#27477e';
const RED = '#a8432e';
const LINEN = '#e6d3a8';
const IVORY = '#f3e6c2';

// Slender and straight: narrow at the waist, broad at the shoulders, long in the legs
function shaped([x, y, z], bone, out) {
  const s = bone.endsWith('_l') ? 1 : -1;
  const legs = 1.06; // longer
  if (/pelvis/.test(bone)) return out.set(x * 0.94, y * legs, z * 0.95);
  if (/spine_0[12]/.test(bone)) return out.set(x * 0.9, y + 0.05, z * 0.92);
  if (/spine_03|neck/.test(bone)) return out.set(x * 1.06, y + 0.05, z);
  if (/clavicle/.test(bone)) return out.set(x * 1.06, y + 0.05, z);
  if (/upperarm|lowerarm|hand/.test(bone)) return out.set(x + s * 0.02, 1.51 + (y - 1.46) * 0.92, z * 0.95);
  if (/thigh|calf|foot|ball/.test(bone)) return out.set(x * 0.9, y * legs, z * 0.95);
  return out.set(x * 0.96, y + 0.06, z * 0.96); // his head
}

export function jointsOf(file) {
  return Object.fromEntries(file.bones.map((name, i) => [name, shaped(file.joints[i], name, vec()).multiplyScalar(SIZE)]));
}

function bodyGeometry(file) {
  const count = file.region.length;
  const [position, normal, color] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
  const wrap = new Float32Array(count).fill(1);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const [at, one, sum] = [vec(), vec(), vec()];
  const linen = new THREE.Color(LINEN);
  for (let i = 0; i < count; i++) {
    at.set(file.position[i * 3], file.position[i * 3 + 1], file.position[i * 3 + 2]).divideScalar(16000);
    sum.set(0, 0, 0);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const weight = file.weight[i * 4 + k] / 255;
      skinIndex[i * 4 + k] = file.joint[i * 4 + k];
      skinWeight[i * 4 + k] = weight;
      if (weight === 0) continue;
      sum.addScaledVector(shaped(at.toArray(), file.bones[file.joint[i * 4 + k]], one), weight);
      total += weight;
    }
    for (let k = 0; k < 4; k++) skinWeight[i * 4 + k] /= total;
    sum.multiplyScalar(SIZE / total).toArray(position, i * 3);
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = file.normal[i * 3 + k] / 127;
    linen.toArray(color, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
  set('position', position, 3);
  set('normal', normal, 3);
  set('color', color, 3);
  set('wrap', wrap, 1);
  set('shine', new Float32Array(count), 1);
  set('metal', new Float32Array(count), 1);
  set('eye', new Float32Array(count), 1);
  set('part', new Float32Array(count), 1);
  set('skinIndex', skinIndex, 4);
  set('skinWeight', skinWeight, 4);
  geometry.setIndex(new THREE.BufferAttribute(file.index, 1));
  return geometry.toNonIndexed();
}

// ---- What he wears, in metres as he stands with his arms out ----
function tinted(geometry, hex, { metal = 0, shine = 0, eye = 0 } = {}) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry;
  made.deleteAttribute('uv');
  const count = made.attributes.position.count;
  const tone = new THREE.Color(hex);
  made.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [tone.r, tone.g, tone.b]).flat(), 3));
  for (const [name, value] of Object.entries({ wrap: 0, metal, shine, eye })) made.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count).fill(value), 1));
  return made;
}
const gold = (g, hex = GOLD) => tinted(g, hex, { metal: 1, shine: 0.1 });
const cloth = (g, hex) => tinted(g, hex);
const at = (g, x, y, z) => g.translate(x, y, z);

// A flat blade from a base to a point, a little thick
function blade(long, wide, deep = 0.035) {
  const shape = new THREE.Shape([[-wide / 2, 0], [wide / 2, 0], [wide * 0.62, long * 0.62], [0, long], [-wide * 0.62, long * 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -deep / 2);
}
// A ring of six sides with a seed in it: his sign
function emblem(r, thick = 0.035) {
  return mergeGeometries([
    gold(new THREE.TorusGeometry(r, thick, 6, 6).rotateZ(PI / 6)),
    tinted(new THREE.SphereGeometry(r * 0.46, 10, 8).scale(0.66, 1.15, 0.5), '#8ff5e0', { shine: 1.6 }),
  ]);
}

export function regalia(joints) {
  const head = joints.Head;
  const face = head.y + 0.17; // the middle of his face
  const chest = joints.spine_03;
  const hips = joints.pelvis;
  const list = [];
  const wear = (name, group, bone, geometries) => list.push({ name, group, bone, geometry: mergeGeometries(geometries) });

  // The mask: a calm long face of gold, closed all round his head
  const skull = new THREE.SphereGeometry(0.235, 28, 20).scale(0.86, 1.18, 0.92);
  const points = skull.attributes.position;
  for (let i = 0; i < points.count; i++) { // the chin draws to a soft point
    const down = clamp(-points.getY(i) / 0.277, 0, 1);
    points.setX(i, points.getX(i) * (1 - 0.34 * down * down));
    if (points.getZ(i) > 0) points.setZ(i, points.getZ(i) * (1 - 0.1 * down));
  }
  skull.computeVertexNormals();
  const eyes = [-1, 1].flatMap((s) => [
    tinted(new THREE.SphereGeometry(0.052, 10, 6).scale(1.15, 0.34, 0.4).rotateZ(s * 0.16).translate(s * 0.083, face + 0.025, head.z + 0.218), '#fff0b0', { eye: 1 }),
    at(gold(new THREE.TorusGeometry(0.066, 0.009, 5, 14).scale(1.15, 0.55, 1).rotateZ(s * 0.16), GOLD_DEEP), s * 0.083, face + 0.025, head.z + 0.212),
    at(cloth(new THREE.BoxGeometry(0.11, 0.022, 0.02).rotateZ(s * 0.2), BLUE), s * 0.092, face + 0.082, head.z + 0.21),
    at(cloth(new THREE.BoxGeometry(0.018, 0.13, 0.02), TEAL), s * 0.092, face - 0.072, head.z + 0.202), // two quiet streaks below the eyes
  ]);
  wear('mask', 'mask', 'Head', [
    at(gold(skull), 0, face, head.z),
    at(gold(new THREE.CylinderGeometry(0.014, 0.032, 0.14, 6), GOLD), 0, face - 0.012, head.z + 0.222), // nose
    ...[-1, 1].map((s) => tinted(new THREE.BoxGeometry(0.012, 0.13, 0.012).rotateZ(-s * 0.12).translate(s * 0.094, face - 0.06, head.z + 0.212), '#ffd873', { shine: 0.9 })),
    at(gold(new THREE.SphereGeometry(0.05, 10, 6).scale(1, 0.24, 0.4), GOLD_DEEP), 0, face - 0.125, head.z + 0.198), // mouth
    ...eyes,
    // Drops of gold and green stone on fine chains beside his face, like water that waits to fall
    ...[-1, 1].flatMap((s) => [0, 1, 2].flatMap((n) => {
      const [x, long] = [s * (0.2 + n * 0.045), 0.3 + n * 0.11];
      return [
        at(gold(new THREE.CylinderGeometry(0.007, 0.007, long, 5), GOLD_DEEP), x, face + 0.1 - long / 2, head.z + 0.06 - n * 0.04),
        at((n === 1 ? (g) => tinted(g, '#49d8c0', { shine: 0.8 }) : gold)(new THREE.SphereGeometry(0.033, 8, 6).scale(1, 1.9, 1)), x, face + 0.05 - long, head.z + 0.06 - n * 0.04),
      ];
    })),
  ]);
  // The crown: a band, a fan of seven blades like a bursting seed, and his sign above
  const top = face + 0.2;
  wear('crown', 'crown', 'Head', [
    at(gold(new THREE.CylinderGeometry(0.225, 0.215, 0.11, 20, 1, true)), 0, top, head.z - 0.01),
    at(cloth(new THREE.CylinderGeometry(0.228, 0.224, 0.035, 20, 1, true), TEAL), 0, top, head.z - 0.01),
    ...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => {
      const long = 0.54 - Math.abs(i) * 0.07;
      const make = (w, l, hex, z) => at((hex === GOLD ? gold : (g) => cloth(g, hex))(blade(l, w, 0.028)).rotateZ(-i * 0.3), sin(i * 0.3) * 0.17, top + cos(i * 0.3) * 0.1 - 0.06, head.z + z);
      return [make(0.105, long, GOLD, -0.03), make(0.04, long * 0.72, i % 2 ? BLUE : TEAL, -0.008)];
    }),
    at(emblem(0.085, 0.02), 0, top + 0.02, head.z + 0.225),
  ]);
  // A broad collar in rings, and his sign on his breast
  const collarY = chest.y + 0.16;
  const rings = [[0.17, GOLD], [0.235, TEAL], [0.3, GOLD], [0.365, BLUE], [0.43, GOLD]];
  wear('collar', 'collar', 'spine_03', [
    ...rings.map(([r, hex], i) => at((hex === GOLD ? gold : (g) => cloth(g, hex))(new THREE.TorusGeometry(r, 0.036, 6, 36).rotateX(PI / 2).scale(1, 1, 0.66)), 0, collarY + 0.11 - i * 0.052, 0.035)),
    ...Array.from({ length: 13 }, (_, i) => { const a = lerp(-1.25, 1.25, i / 12); return at(gold(new THREE.SphereGeometry(0.028, 8, 6).scale(0.8, 1.7, 0.6)), sin(a) * 0.44, collarY - 0.2, 0.035 + cos(a) * 0.29); }),
    at(emblem(0.13), 0, chest.y - 0.14, chest.z + 0.23),
  ]);
  // Shoulder plates that sweep up and out, three leaves each
  for (const s of [-1, 1]) {
    const shoulder = joints[s > 0 ? 'upperarm_l' : 'upperarm_r'];
    wear(s > 0 ? 'plateL' : 'plateR', s > 0 ? 'plateL' : 'plateR', s > 0 ? 'clavicle_l' : 'clavicle_r', [0, 1, 2].flatMap((i) => [
      at(gold(blade(0.5 - i * 0.09, 0.26 - i * 0.03, 0.05)).rotateX(-PI / 2 + 0.05).rotateY(s * PI / 2).rotateZ(s * (0.36 + i * 0.12)), shoulder.x - s * 0.11, shoulder.y + 0.07 + i * 0.055, shoulder.z - 0.02),
      at(cloth(blade(0.36 - i * 0.07, 0.09, 0.06), i % 2 ? BLUE : TEAL).rotateX(-PI / 2 + 0.05).rotateY(s * PI / 2).rotateZ(s * (0.36 + i * 0.12)), shoulder.x - s * 0.08, shoulder.y + 0.1 + i * 0.055, shoulder.z - 0.02),
    ]));
  }
  // A girdle and a long apron in bands before and behind
  const belt = hips.y + 0.11;
  wear('girdle', 'girdle', 'pelvis', [
    at(gold(new THREE.CylinderGeometry(0.27, 0.285, 0.13, 24, 1, true).scale(1, 1, 0.7)), 0, belt, hips.z + 0.01),
    at(cloth(new THREE.CylinderGeometry(0.288, 0.29, 0.04, 24, 1, true).scale(1, 1, 0.7), RED), 0, belt, hips.z + 0.01),
    at(emblem(0.075, 0.022), 0, belt, hips.z + 0.22),
    ...[1, -1].flatMap((way) => Array.from({ length: 9 }, (_, i) => {
      const hex = [BLUE, GOLD, TEAL, GOLD, BLUE, GOLD, TEAL, RED, GOLD][i];
      return at((hex === GOLD ? gold : (g) => cloth(g, hex))(new THREE.BoxGeometry(0.19 + i * 0.011, i === 1 || i === 3 || i === 5 ? 0.04 : 0.135, 0.03)),
        0, belt - 0.14 - i * 0.108, hips.z + way * (0.215 + i * 0.008));
    })),
  ]);
  // Bands on arms and ankles
  wear('bands', 'bands', 'lowerarm_l', [1].map(() => at(gold(new THREE.CylinderGeometry(0.075, 0.062, 0.24, 14, 1, true).rotateZ(PI / 2)), joints.hand_l.x - 0.16, joints.hand_l.y, joints.hand_l.z)));
  wear('bands2', 'bands', 'lowerarm_r', [1].map(() => at(gold(new THREE.CylinderGeometry(0.062, 0.075, 0.24, 14, 1, true).rotateZ(PI / 2)), joints.hand_r.x + 0.16, joints.hand_r.y, joints.hand_r.z)));
  for (const s of ['l', 'r']) wear(`anklet_${s}`, 'bands', `calf_${s}`, [at(gold(new THREE.CylinderGeometry(0.085, 0.1, 0.2, 14, 1, true)), joints[`foot_${s}`].x, joints[`foot_${s}`].y + 0.16, joints[`foot_${s}`].z)]);
  // His staff, taller than a man, held upright: it is built standing round his right hand
  const hand = joints.hand_r;
  const [down, up] = [1.75, 1.65];
  wear('staff', 'staff', 'hand_r', [
    at(gold(new THREE.CylinderGeometry(0.034, 0.028, down + up, 8), GOLD_DEEP), hand.x, hand.y + (up - down) / 2, hand.z),
    ...[-1.2, -0.45, 0.3, 0.9].map((y) => at(cloth(new THREE.CylinderGeometry(0.048, 0.048, 0.13, 8), y > 0 ? TEAL : BLUE), hand.x, hand.y + y, hand.z)),
    at(gold(new THREE.ConeGeometry(0.06, 0.2, 8).rotateX(PI)), hand.x, hand.y - down - 0.08, hand.z),
    at(emblem(0.2, 0.042), hand.x, hand.y + up + 0.2, hand.z),
    ...[-1, 1].map((s) => at(gold(blade(0.36, 0.09)).rotateZ(-s * 0.62), hand.x + s * 0.1, hand.y + up + 0.02, hand.z)),
    at(gold(blade(0.3, 0.1)), hand.x, hand.y + up + 0.4, hand.z),
  ]);
  return list;
}

// Toon paint; the linen is wound round him in the shader, with light in the gaps.
function createKingPaint() {
  const uniforms = {
    kingClock: { value: 0 }, eyes: { value: 0 }, sandy: { value: 0 }, fade: { value: 0 },
    frost: { value: new Float32Array(PARTS) }, shoulder: { value: 0 },
  };
  const material = createPaint({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float wrap;
        attribute float metal;
        attribute float shine;
        attribute float eye;
        attribute float part;
        uniform float frost[${PARTS}];
        varying vec3 atRest;
        varying vec4 vKind;
        varying float vFrost;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        atRest = position;
        vKind = vec4(wrap, metal, shine, eye);
        vFrost = frost[int(part + 0.5)];`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float kingClock;
        uniform float eyes;
        uniform float sandy;
        uniform float fade;
        uniform float shoulder;
        varying vec3 atRest;
        varying vec4 vKind;
        varying float vFrost;
        float kingDice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float kingNoise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(kingDice(i), kingDice(i + vec3(1, 0, 0)), f.x), mix(kingDice(i + vec3(0, 1, 0)), kingDice(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(kingDice(i + vec3(0, 0, 1)), kingDice(i + vec3(1, 0, 1)), f.x), mix(kingDice(i + vec3(0, 1, 1)), kingDice(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gap = 0.0;
        if (vKind.x > 0.5) {
          // Strips wound aslant: round the arms along x, round all else along y
          bool isArm = abs(atRest.x) > 0.42 && atRest.y > shoulder - 0.45;
          float along = isArm ? atRest.x : atRest.y;
          float cross_ = isArm ? atRest.z : atRest.x;
          float turn = kingNoise(atRest * 2.3);
          float coord = along * 11.0 + cross_ * (isArm ? 5.0 : 4.0) * (turn > 0.5 ? 1.0 : -1.0) + kingNoise(atRest * 7.0) * 0.5;
          float strip = fract(coord);
          float id = floor(coord);
          float tone = 0.8 + 0.32 * fract(sin(id * 91.7) * 437.5);
          diffuseColor.rgb *= tone * (1.0 - 0.45 * smoothstep(0.24, 0.02, strip)) * (1.0 - 0.1 * step(0.93, fract(coord * 6.0)));
          diffuseColor.rgb *= 0.85 + 0.3 * kingNoise(atRest * 26.0);
          gap = smoothstep(0.1, 0.03, strip) * smoothstep(0.56, 0.72, kingNoise(atRest * 3.1 + vec3(0.0, -kingClock * 0.35, 0.0)));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.38, 0.17) * (0.7 + 0.6 * kingNoise(atRest * 30.0 - vec3(0.0, kingClock * 3.0, 0.0))), sandy);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96), vFrost * 0.85);`)
      .replace('#include <emissivemap_fragment>', `
        vec3 toward = normalize(vViewPosition);
        float edge = pow(1.0 - abs(dot(toward, normal)), 3.0);
        float glint = pow(max(dot(normal, normalize(vec3(-0.45, 0.65, 0.62))), 0.0), 14.0);
        float sheen = 0.5 + 0.5 * sin(normal.y * 9.0 + normal.x * 5.0);
        totalEmissiveRadiance += diffuseColor.rgb * (0.12 + vKind.z)
          + vKind.y * (diffuseColor.rgb * (0.16 * sheen) + vec3(1.0, 0.85, 0.5) * glint * 0.8)
          + vec3(2.6, 1.55, 0.35) * gap * (1.0 - vFrost)
          + vec3(0.45, 0.28, 0.1) * edge;
        totalEmissiveRadiance += vec3(5.0, 3.1, 0.6) * vKind.w * eyes;
        diffuseColor.rgb *= 1.0 - vKind.w * eyes;
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(2.4, 1.7, 0.6), fade);`);
  };
  material.customProgramCacheKey = () => 'ossaren';
  return { material, uniforms };
}

// The same geometry as a shape of debris.js: in a box of one metre, round its middle
function shapeOf(name, geometry) {
  const made = geometry.clone();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(vec()).max(vec(0.02, 0.02, 0.02));
  const middle = made.boundingBox.getCenter(vec());
  const { normal } = made.attributes;
  const n = vec();
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i).multiply(size).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  made.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  for (const extra of ['wrap', 'metal', 'shine', 'eye']) made.deleteAttribute(extra);
  addShape(name, () => made.clone());
  return { size, middle };
}

// ---- Loose strips of linen. Each hangs on a bone and is torn at its end. ----
// [bone, x, y, z (from the bone's joint), long, wide]
const STRIPS = [
  ['lowerarm_l', 0.05, -0.07, 0, 1.25, 0.11], ['lowerarm_r', -0.05, -0.07, 0, 1.05, 0.11], ['upperarm_l', 0.1, -0.06, -0.08, 0.9, 0.09],
  ['upperarm_r', -0.22, -0.06, -0.06, 1.4, 0.09], ['spine_03', 0.22, 0.18, -0.24, 2.55, 0.2], ['spine_03', -0.2, 0.2, -0.24, 2.75, 0.22],
  ['spine_03', 0.02, 0.12, -0.27, 2.3, 0.17], ['pelvis', 0.27, 0, -0.08, 1.5, 0.15], ['pelvis', -0.27, 0.02, -0.05, 1.7, 0.14],
  ['pelvis', -0.12, -0.02, -0.19, 1.85, 0.18], ['Head', 0.14, 0.02, -0.18, 1.1, 0.1], ['Head', -0.16, 0.06, -0.16, 1.45, 0.09],
  // The mantle: three broad strips of night blue from his shoulders to the floor
  ['spine_03', 0.2, 0.24, -0.23, 2.9, 0.34, HEM], ['spine_03', -0.2, 0.24, -0.23, 2.9, 0.34, HEM], ['spine_03', 0, 0.22, -0.26, 3.1, 0.36, HEM],
];

function createRibbons(joints) {
  const count = STRIPS.length * RIBBON * 2;
  const places = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const index = [];
  const tone = new THREE.Color();
  STRIPS.forEach((strip, s) => {
    for (let j = 0; j < RIBBON; j++) for (let side = 0; side < 2; side++) {
      const n = (s * RIBBON + j) * 2 + side;
      if (strip[6]) tone.set(j > RIBBON - 3 || j % 4 === 3 ? GOLD_DEEP : strip[6]).multiplyScalar(0.85 + 0.3 * chance(j, s, 82));
      else tone.set(LINEN).multiplyScalar(0.72 + 0.34 * chance(j, s, 81) - (j > RIBBON - 3 ? 0.18 : 0));
      tone.toArray(colors, n * 3);
    }
    for (let j = 0; j < RIBBON - 1; j++) {
      const a = (s * RIBBON + j) * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, createPaint({ vertexColors: true, side: THREE.DoubleSide, emissive: '#3a2a10' }));
  mesh.frustumCulled = false;
  const now = STRIPS.map(() => Array.from({ length: RIBBON }, vec));
  const before = STRIPS.map(() => Array.from({ length: RIBBON }, vec));
  const tops = STRIPS.map(([, x, y, z]) => vec(x, y, z));
  const [way, sideways, move] = [vec(), vec(), vec()];
  let isHung = false;
  let time = 0;

  return {
    mesh,
    set isCut(value) { geometry.setDrawRange(0, value ? 0 : index.length); },
    hang() { isHung = false; },
    update(dt, bones, yaw, floor, wind = 0.7) {
      time += dt;
      const t = Math.min(dt, 1 / 30);
      const [sin_, cos_] = [sin(yaw), cos(yaw)];
      STRIPS.forEach(([bone, , , , short, thin], s) => {
        const [long, wide] = [short * GROWN, thin * GROWN];
        const [p, q] = [now[s], before[s]];
        const step = long / (RIBBON - 1);
        const m = bones[bone].matrixWorld;
        way.setFromMatrixPosition(m);
        p[0].set(way.x + (tops[s].x * cos_ + tops[s].z * sin_) * GROWN, way.y + tops[s].y * GROWN, way.z + (tops[s].z * cos_ - tops[s].x * sin_) * GROWN);
        if (!isHung) for (let j = 1; j < RIBBON; j++) {
          p[j].set(p[0].x - sin_ * j * 0.04, p[0].y - j * step, p[0].z - cos_ * j * 0.04);
          q[j].copy(p[j]);
        }
        for (let j = 1; j < RIBBON; j++) {
          move.subVectors(p[j], q[j]).multiplyScalar(0.93);
          q[j].copy(p[j]);
          // It drifts behind him as in a slow wind that is not there
          const sway = sin(time * 1.6 + s * 2.1 - j * 0.55);
          move.x += (-sin_ * (1.6 + sway) * wind + cos_ * sway * 1.2 * wind) * t * t;
          move.z += (-cos_ * (1.6 + sway) * wind - sin_ * sway * 1.2 * wind) * t * t;
          move.y += (-3.2 + sin(time * 2.3 + s + j * 0.7) * 1.6 * wind) * t * t;
          p[j].add(move);
          way.subVectors(p[j], p[j - 1]).setLength(step);
          p[j].copy(p[j - 1]).add(way);
          if (p[j].y < floor + 0.04) p[j].y = floor + 0.04;
        }
        for (let j = 0; j < RIBBON; j++) {
          way.subVectors(p[Math.min(RIBBON - 1, j + 1)], p[Math.max(0, j - 1)]).normalize();
          sideways.set(cos_, 0, -sin_).addScaledVector(way, -way.dot(sideways.set(cos_, 0, -sin_))).normalize();
          const twist = sin(j * 0.5 + s + time) * 0.6;
          sideways.applyAxisAngle(way, twist).multiplyScalar((wide / 2) * (1 - 0.45 * (j / (RIBBON - 1)) ** 2) * (j === RIBBON - 1 ? 0.2 : 1));
          const n = (s * RIBBON + j) * 6;
          places[n] = p[j].x - sideways.x; places[n + 1] = p[j].y - sideways.y; places[n + 2] = p[j].z - sideways.z;
          places[n + 3] = p[j].x + sideways.x; places[n + 4] = p[j].y + sideways.y; places[n + 5] = p[j].z + sideways.z;
        }
      });
      isHung = true;
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
  };
}

function beetle() {
  const part = (g, hex, shine) => tinted(g, hex, { shine });
  const made = mergeGeometries([
    part(new THREE.SphereGeometry(0.075, 10, 6).scale(0.8, 0.5, 1.1), '#f4b530', 0.5),
    part(new THREE.SphereGeometry(0.038, 8, 5).scale(1, 0.7, 0.8).translate(0, 0, 0.095), '#8a5a14', 0.2),
    part(new THREE.BoxGeometry(0.008, 0.01, 0.15).translate(0, 0.038, -0.005), '#1f7a76', 0.3),
    ...[-1, 1].map((s) => part(new THREE.SphereGeometry(0.05, 8, 4).scale(1.2, 0.08, 0.55).rotateY(s * 0.5).translate(s * 0.085, 0.02, -0.035), '#fff0b8', 1.4)),
  ]);
  for (const extra of ['wrap', 'metal', 'shine', 'eye']) made.deleteAttribute(extra);
  return made;
}

export function createKingShape(scene, file) {
  const joints = jointsOf(file);
  const bones = file.bones.map((name, i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(joints[name]);
    if (file.parents[i] >= 0) bone.position.sub(joints[file.bones[file.parents[i]]]);
    return bone;
  });
  bones.forEach((bone, i) => { if (file.parents[i] >= 0) bones[file.parents[i]].add(bone); });
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  const inverseOf = (name) => new THREE.Matrix4().makeTranslation(-joints[name].x, -joints[name].y, -joints[name].z);

  const list = regalia(joints);
  const body = bodyGeometry(file);
  const geometries = [body];
  const parts = list.map((part, i) => {
    const bone = new THREE.Bone();
    bone.name = part.name;
    by[part.bone].add(bone);
    const made = part.geometry.clone();
    const count = made.attributes.position.count;
    const skinIndex = new Uint16Array(count * 4);
    const skinWeight = new Float32Array(count * 4);
    for (let k = 0; k < count; k++) {
      skinIndex[k * 4] = bones.length + i;
      skinWeight[k * 4] = 1;
    }
    made.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    made.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count).fill(i + 1), 1));
    geometries.push(made);
    const { size, middle } = shapeOf(`ossaren-${part.name}`, part.geometry);
    const piece = createPiece({ shape: `ossaren-${part.name}`, position: middle, scale: size, color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.scale.multiplyScalar(GROWN);
    piece.radius = Math.min(0.9, Math.max(size.x, size.y, size.z) * 0.3);
    piece.worn = true; // drawn with him
    piece.name = part.name;
    return { ...part, dummy: bone, piece, offset: middle.clone().sub(joints[part.bone]), isWorn: true };
  });
  const paint = createKingPaint();
  paint.uniforms.shoulder.value = joints.upperarm_l.y;
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geometries), paint.material);
  mesh.add(by.pelvis);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([...bones, ...parts.map((p) => p.dummy)], [...file.bones.map(inverseOf), ...list.map((p) => inverseOf(p.bone))]), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const root = new THREE.Group(); // at his feet; he looks along +z of it
  root.add(mesh);
  root.scale.setScalar(GROWN);
  const ribbons = createRibbons(joints);
  const scarabs = new THREE.InstancedMesh(beetle(), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.35, 1.2, 1) }), SCARABS);
  scarabs.frustumCulled = false;
  scene.add(root, ribbons.mesh, scarabs);

  // ---- Movement ----
  const wide = file.bones.length * 4;
  const [q0, q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const createPose = () => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: vec() });
  function readPose(name, time, loops, pose) {
    const { first, count, long } = file.clips[name];
    const at_ = (loops ? (((time / long) % 1) + 1) % 1 : clamp(time / long, 0, 1)) * count;
    const i = Math.min(count - 1, Math.floor(at_));
    const share = at_ - i;
    const { turns, hips } = file;
    for (let b = 0; b < file.bones.length; b++) {
      const [a, c] = [(first + i) * wide + b * 4, (first + i + 1) * wide + b * 4];
      q0.set(turns[a], turns[a + 1], turns[a + 2], turns[a + 3]).normalize();
      q1.set(turns[c], turns[c + 1], turns[c + 2], turns[c + 3]).normalize();
      pose.turns[b].slerpQuaternions(q0, q1, share);
    }
    const [a, c] = [(first + i) * 3, (first + i + 1) * 3];
    pose.hips.set(lerp(hips[a], hips[c], share), lerp(hips[a + 1], hips[c + 1], share), lerp(hips[a + 2], hips[c + 2], share)).multiplyScalar(SIZE / 16000);
  }
  const [wanted, left, shown] = [createPose(), createPose(), createPose()];
  let clipNow = null;
  let blend = 1;
  let clock = 0;

  const [place, spin, scale, target] = [vec(), new THREE.Quaternion(), vec(), vec()];
  const [upright, handTurn] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const swarmAt = vec();
  let swarmWide = 1.7;
  let swarmHigh = 2;
  let isPlaced = false;

  function follow(part) {
    part.piece.position.copy(part.offset).applyMatrix4(part.dummy.matrixWorld);
    part.dummy.matrixWorld.decompose(place, part.piece.rotation, scale);
  }
  function drop(part) {
    part.isWorn = part.piece.worn = false;
    part.dummy.scale.setScalar(1e-5);
    part.piece.changed = true;
  }

  function moveScarabs(dt, pose, yaw) {
    const own = pose.swarm;
    target.copy(own?.at ?? pose.at);
    if (!own) target.y += pose.lies ?? 0;
    const ease = 1 - Math.exp(-dt * (own ? 5 : 3));
    if (!isPlaced) swarmAt.copy(target);
    isPlaced = true;
    swarmAt.lerp(target, ease);
    swarmWide += ((own?.wide ?? 1.75) - swarmWide) * ease;
    swarmHigh += ((own?.high ?? 1.9) - swarmHigh) * ease;
    const number = Math.round(SCARABS * (pose.scarabs ?? 1));
    scarabs.count = number;
    for (let i = 0; i < number; i++) {
      const turn = chance(i, 1, 83) * PI * 2 + clock * (0.55 + chance(i, 2, 83) * 0.8) * (i % 3 === 0 ? -1 : 1);
      const band = (chance(i, 3, 83) - 0.5) * 2;
      const r = swarmWide * (pose.swarm ? 1 : GROWN) * (0.62 + 0.5 * chance(i, 4, 83));
      const bob = sin(clock * 2.4 + i) * 0.14;
      place.set(swarmAt.x + cos(turn) * r, swarmAt.y + swarmHigh * (pose.swarm ? 1 : GROWN) * (0.62 + band * 0.5 * Math.min(1, swarmWide)) + bob + sin(turn * 2 + i) * 0.2, swarmAt.z + sin(turn) * r);
      euler.set(sin(clock * 9 + i) * 0.15, (i % 3 === 0 ? 0 : PI) - turn, sin(clock * 13 + i * 3) * 0.25);
      matrix.compose(place, spin.setFromEuler(euler), scale.setScalar((0.62 + chance(i, 5, 83) * 0.55) * 1.5));
      scarabs.setMatrixAt(i, matrix);
    }
    scarabs.instanceMatrix.needsUpdate = true;
  }

  return {
    root, mesh, joints, parts, bones: by, scarabs, ribbons,
    pieces: parts.map((p) => p.piece),
    paint: paint.uniforms,

    update(dt, pose) {
      const { at: feet, facing = 0, floor = feet.y, clip = 'idle', time = 0, loops = true, lean = 0, eyes = 1, sandy = 0, fade = 0 } = pose;
      clock += dt;
      if (clip !== clipNow) {
        for (let b = 0; b < left.turns.length; b++) left.turns[b].copy(shown.turns[b]);
        left.hips.copy(shown.hips);
        blend = clipNow === null ? 1 : 0;
        clipNow = clip;
      }
      blend = Math.min(1, blend + dt / BLEND);
      readPose(clip, time, loops, wanted);
      bones.forEach((bone, b) => {
        shown.turns[b].slerpQuaternions(left.turns[b], wanted.turns[b], blend);
        bone.quaternion.copy(shown.turns[b]);
      });
      shown.hips.lerpVectors(left.hips, wanted.hips, blend);
      by.pelvis.position.copy(joints.pelvis).add(shown.hips);
      by.Head.rotateX(pose.bow ?? 0.26); // he looks down at her, and grieves
      root.position.copy(feet);
      const yaw = facing + PI;
      root.rotation.set(lean, yaw, 0, 'YXZ');
      root.updateMatrixWorld(true);
      // The staff stands upright in his hand, leaning only a little, whatever the hand does.
      const staff = parts.find((p) => p.name === 'staff');
      if (staff.isWorn) {
        by.hand_r.getWorldQuaternion(handTurn);
        upright.setFromEuler(euler.set((pose.staff ?? 0) + 0.06, yaw, -0.07, 'YXZ'));
        staff.dummy.quaternion.copy(handTurn).invert().multiply(upright);
        staff.dummy.updateMatrixWorld(true);
      }
      parts.forEach((part, i) => {
        if (!part.isWorn) return;
        if (part.piece.state !== 'solid') return drop(part); // something has taken it off him
        follow(part);
        paint.uniforms.frost.value[i + 1] = part.piece.frost;
      });
      paint.uniforms.frost.value[0] = pose.frozen ?? 0;
      paint.uniforms.kingClock.value = clock;
      paint.uniforms.eyes.value = parts[0].isWorn ? eyes : 0;
      paint.uniforms.sandy.value = sandy;
      paint.uniforms.fade.value = fade;
      ribbons.mesh.visible = root.visible;
      ribbons.update(dt, by, yaw, floor, pose.wind ?? 0.7);
      moveScarabs(dt, pose, yaw);
    },

    has: (group) => (group === 'linen' ? ribbons.mesh.geometry.drawRange.count > 0 : parts.some((p) => p.group === group && p.isWorn)),

    // The pieces of a group come off and fall. Returns them. 'linen': the loose strips.
    breakOff(group, velocity, spread = 1.5) {
      const off = [];
      if (group === 'linen') ribbons.isCut = true;
      for (const part of parts) {
        if (part.group !== group || !part.isWorn) continue;
        follow(part);
        drop(part);
        place.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
        loosen(part.piece, place);
        off.push(part.piece);
      }
      return off;
    },

    jointAt: (name, out) => out.setFromMatrixPosition(by[name].matrixWorld),
    // The top of his staff
    staffTip(out) {
      const staff = parts.find((p) => p.name === 'staff');
      return out.set(0, 1.85, 0).applyMatrix4(staff.dummy.matrixWorld);
    },
    set isVisible(value) { root.visible = scarabs.visible = ribbons.mesh.visible = value; },
    get isVisible() { return root.visible; },

    dispose() {
      scene.remove(root, ribbons.mesh, scarabs);
      for (const thing of [mesh, ribbons.mesh, scarabs]) {
        thing.geometry.dispose();
        thing.material.dispose();
      }
    },
  };
}
