// The body of Aurelle: the head, hands and movements of public/models/goddess.bin, long closed robes built round her
// skeleton, armour of light, the crown of rays, the mirror staff and the wings of mirror shards, and cloth that falls
// and swings. Under the robes there is no body at all, so nothing can ever come through them.
// Two drawings for all of her: one that bends with her bones, one of cloth. A piece that breaks off becomes a piece
// like those of a house, see debris.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece, loosen } from './debris.js';
import { createPaint } from './paint.js';
import { readRaja } from './raja-shape.js'; // goddess.bin has the same format as raja.bin
import { addShape } from './shapes.js';

export const SIZE = 1.62; // of the model in the file, so that she is 3 m to the top of her crown
export const BIG = 1.3; // and larger again as she is seen, so that her face is seen across the floor
const BLEND = 0.3; // seconds from one movement to the next
const PARTS = 24; // room for so many pieces that can come off
const TONES = { skin: '#ffd3b4', hair: '#efb64a', brow: '#9a6a3c', eye: '#27427e', lip: '#d3776c' };
const ROBE = '#f6f1ea';
const ROBE_SHADE = '#d9d0ee';
const SASH = '#8fa4e0';
const GOLD = '#f6c558';
const GOLD_DEEP = '#d99a35';
const GLASS = '#cfeaff';
const WING = '#6fb6f2';
const { PI, sin, cos, min, max } = Math;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

export const readGoddess = readRaja;
export async function loadGoddess(url = '/models/goddess.bin') {
  const answer = await fetch(url);
  return readGoddess(await answer.arrayBuffer());
}
export const jointsOf = (file) => Object.fromEntries(file.bones.map((name, i) => [name, new THREE.Vector3(...file.joints[i]).multiplyScalar(SIZE)]));

// ---- Parts of the drawing that bends ----
// Gives a geometry a colour, how strongly it shines by itself, and the bones that move it.
// bonesOf(x, y, z) → [[bone, weight], ...]; a number: that one bone.
function dress(geometry, color, shine, bonesOf) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  made.deleteAttribute('uv');
  const { position } = made.attributes;
  const count = position.count;
  const [colors, shines] = [new Float32Array(count * 3), new Float32Array(count)];
  const [skin, weight] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
  const tone = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    tone.set(typeof color === 'function' ? color(x, y, z) : color).toArray(colors, i * 3);
    shines[i] = typeof shine === 'function' ? shine(x, y, z) : shine;
    const list = typeof bonesOf === 'number' ? [[bonesOf, 1]] : bonesOf(x, y, z);
    list.forEach(([bone, w], k) => { skin[i * 4 + k] = bone; weight[i * 4 + k] = w; });
  }
  made.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  made.setAttribute('shine', new THREE.BufferAttribute(shines, 1));
  made.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
  made.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count), 1));
  return made;
}

// A tube through rings of an oval: each ring { at: [x, y, z], a, b } with a and b its half axes
function tube(rings, around, axis = 'y') {
  const points = [];
  const ring = ({ at: [x, y, z], a, b }) => Array.from({ length: around }, (_, i) => {
    const t = (i / around) * PI * 2;
    return axis === 'y' ? [x + sin(t) * a, y, z + cos(t) * b] : [x, y + cos(t) * a, z + sin(t) * b];
  });
  const made = rings.map(ring);
  for (let j = 0; j + 1 < made.length; j++) {
    for (let i = 0; i < around; i++) {
      const [p, q, r, s] = [made[j][i], made[j][(i + 1) % around], made[j + 1][i], made[j + 1][(i + 1) % around]];
      const flip = axis === 'x' && rings[j + 1].at[0] < rings[j].at[0];
      for (const corner of flip ? [p, r, q, q, r, s] : [p, q, r, q, s, r]) points.push(...corner);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A long, thin, pointed crystal from the origin along +y
function ray(long, wide, deep = wide * 0.45) {
  const geometry = new THREE.OctahedronGeometry(1, 0);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) > 0) position.setY(i, 1);
  geometry.scale(wide / 2, 1, deep / 2);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    position.setY(i, y > 0.5 ? long : y < -0.5 ? 0 : long * 0.18);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const placed = (geometry, x, y, z, rz = 0, rx = 0, ry = 0) => geometry.applyMatrix4(new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
const merge = (list) => mergeGeometries(list.map((g) => {
  const made = g.index ? g.toNonIndexed() : g;
  made.deleteAttribute('uv');
  return made;
}));

// The robe from the hips to the high collar: a smooth, loose shape, not the shape of a body. In metres of the model.
const BODICE = [[0.94, 0.172, 0.135], [1.04, 0.142, 0.112], [1.13, 0.146, 0.116], [1.24, 0.168, 0.138], [1.33, 0.176, 0.136], [1.41, 0.186, 0.112], [1.465, 0.135, 0.09], [1.5, 0.07, 0.068], [1.555, 0.058, 0.06]];

function bodice(bone, joints) {
  const rings = BODICE.map(([y, a, b]) => ({ at: [0, y * SIZE, joints.spine_02.z * 0.5 - 0.012], a: a * SIZE, b: b * SIZE }));
  const spine = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01'];
  const weights = (x, y) => {
    let i = 0;
    while (i + 2 < spine.length && y > joints[spine[i + 1]].y) i += 1;
    const share = clamp((y - joints[spine[i]].y) / (joints[spine[i + 1]].y - joints[spine[i]].y), 0, 1);
    return [[bone(spine[i]), 1 - share], [bone(spine[i + 1]), share]];
  };
  // A blue sash crosses it, with thin gold lines down the front and round the collar
  const color = (x, y, z) => {
    if (y > 1.535 * SIZE) return GOLD;
    if (y < 1.08 * SIZE && y > 1.0 * SIZE) return SASH;
    if (z > 0 && Math.abs(x) < 0.012 * SIZE) return GOLD;
    return ROBE;
  };
  return dress(tube(rings, 24), color, (x, y, z) => (color(x, y, z) === GOLD ? 0.45 : 0.05), weights);
}

// A sleeve from the shoulder to the wrist, wider at its end, with a cuff of gold
function sleeve(bone, joints, side) {
  const [shoulder, elbow, wrist] = ['upperarm', 'lowerarm', 'hand'].map((n) => joints[`${n}_${side}`]);
  const way = side === 'l' ? 1 : -1;
  const at = (from, to, t) => from.clone().lerp(to, t).toArray();
  const rings = [
    { at: [shoulder.x - way * 0.09, shoulder.y - 0.02, shoulder.z], a: 0.1, b: 0.1 },
    ...[0, 0.33, 0.66].map((t) => ({ at: at(shoulder, elbow, t), a: 0.105 - t * 0.022, b: 0.105 - t * 0.022 })),
    ...[0, 0.3, 0.6, 0.86].map((t) => ({ at: at(elbow, wrist, t), a: 0.085 + t * 0.03, b: 0.085 + t * 0.03 })),
    { at: at(elbow, wrist, 0.97), a: 0.118, b: 0.118 },
    { at: at(elbow, wrist, 1.02), a: 0.075, b: 0.075 },
  ];
  const far = (x) => Math.abs(x);
  const weights = (x) => {
    const share = smoothstep(far(x), far(elbow.x) - 0.09, far(elbow.x) + 0.09);
    const first = 1 - smoothstep(far(x), far(shoulder.x) - 0.08, far(shoulder.x) + 0.05);
    return [[bone(`spine_03`), first], [bone(`upperarm_${side}`), (1 - share) * (1 - first)], [bone(`lowerarm_${side}`), share * (1 - first)]];
  };
  const cuff = far(elbow.x) + (far(wrist.x) - far(elbow.x)) * 0.84;
  return dress(tube(rings, 12, 'x'), (x) => (far(x) > cuff ? GOLD : ROBE), (x) => (far(x) > cuff ? 0.5 : 0.05), weights);
}

// Her painted face, in front of that of the model: large clear eyes with light in them, dark lashes and soft lips
function face(head) {
  const oval = (x, y, z, wide, high, color, shine, turn = 0) => dress(
    placed(new THREE.CircleGeometry(1, 10).scale(wide * SIZE, high * SIZE, 1), x * SIZE, y * SIZE, z * SIZE, turn), color, shine, head);
  const list = [];
  for (const way of [-1, 1]) {
    const x = way * 0.033;
    list.push(
      oval(x, 1.655, 0.0835, 0.019, 0.01, '#ffffff', 0.55),
      oval(x, 1.6555, 0.0842, 0.0095, 0.0098, '#1f6fd8', 0.45),
      oval(x, 1.6555, 0.0848, 0.0044, 0.0048, '#0a1c46', 0),
      oval(x - 0.0032, 1.6592, 0.0855, 0.0027, 0.0027, '#ffffff', 1.6),
      oval(x, 1.6655, 0.086, 0.023, 0.0033, '#4a2a22', 0, way * 0.09),
      oval(x + way * 0.021, 1.6655, 0.084, 0.008, 0.0022, '#4a2a22', 0, way * 0.55),
      oval(x, 1.681, 0.089, 0.022, 0.0028, '#a8743c', 0.1, way * 0.1),
    );
  }
  list.push(
    oval(-0.008, 1.5935, 0.1045, 0.012, 0.0048, '#d8646a', 0.25, 0.18), oval(0.008, 1.5935, 0.1045, 0.012, 0.0048, '#d8646a', 0.25, -0.18),
    oval(0, 1.5862, 0.1035, 0.0155, 0.0052, '#e47a76', 0.3),
  );
  return merge(list);
}

// ---- What she wears of gold: each part comes off as one piece. ----
export function armour(joints) {
  const list = [];
  const add = (name, group, bone, geometry, color, shine) => list.push({ name, group, bone, geometry, color, shine });
  const y = (v) => v * SIZE;
  const chest = joints.spine_02.z * 0.5 - 0.012;

  // A curved shield over the robe, engraved with the rays of a rising sun, with a bright rim
  const curve = (x, v) => { // v from 0 at its upper edge to 1 at its point
    const half = 0.25 - 0.19 * v ** 2.2;
    const height = 1.355 * SIZE - v * 0.43 + (1 - v) ** 3 * 0.05 * ((x * x) - 0.45);
    const across = x * half;
    const [wide, deep] = [0.3, y(0.14)]; // the oval of the robe there
    return new THREE.Vector3(across, height, chest + 0.022 + deep * Math.sqrt(max(0.15, 1 - (across / wide) ** 2)) * (1 - 0.12 * v));
  };
  const [cols, rows] = [12, 10];
  const shield = new THREE.PlaneGeometry(2, 1, cols, rows);
  const corner = shield.attributes.position;
  for (let i = 0; i < corner.count; i++) {
    const at = curve(corner.getX(i), 0.5 - corner.getY(i));
    corner.setXYZ(i, at.x, at.y, at.z);
  }
  shield.computeVertexNormals();
  const sunY = 1.355 * SIZE - 0.3;
  const engraved = (px, py) => Math.cos(Math.atan2(px, py - sunY) * 13) > 0.35 && Math.hypot(px, py - sunY) > 0.075;
  add('breast', 'breast', 'spine_03', shield, (px, py) => (engraved(px, py) ? '#c9862a' : '#ffd86a'), (px, py) => (engraved(px, py) ? 0.12 : 0.42));
  const rim = [
    ...Array.from({ length: 13 }, (_, i) => curve(i / 6 - 1, 0)),
    ...Array.from({ length: 6 }, (_, i) => curve(1, (i + 1) / 6)),
    ...Array.from({ length: 6 }, (_, i) => curve(-1, 1 - i / 6)),
  ];
  const sun = curve(0, 0.6);
  add('breastRim', 'breast', 'spine_03', merge([
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 28, 0.014, 4, true),
    placed(new THREE.TorusGeometry(0.058, 0.01, 4, 14), sun.x, sunY, sun.z + 0.014),
  ]), '#fff0b8', 1.1);
  add('breastGem', 'breast', 'spine_03', placed(new THREE.SphereGeometry(0.044, 10, 6).scale(1, 1, 0.55), sun.x, sunY, sun.z + 0.012), '#8fd0ff', 1);

  // A collar that rises behind her neck in points
  const gorget = [placed(new THREE.TorusGeometry(y(0.085), 0.028, 5, 18).rotateX(PI / 2).scale(1, 1, 0.85), 0, y(1.487), chest)];
  for (let i = -2; i <= 2; i++) gorget.push(placed(ray(0.25 - Math.abs(i) * 0.04, 0.07), sin(i * 0.5) * y(0.085), y(1.49), chest - cos(i * 0.5) * y(0.07), -i * 0.28, -0.3));
  add('collar', 'collar', 'spine_03', merge(gorget), GOLD, 0.5);

  // Shoulder plates: three leaves of gold, one over the other, the last one sweeps up
  for (const [side, way] of [['l', 1], ['r', -1]]) {
    const s = joints[`upperarm_${side}`];
    const leaves = [0, 1, 2].map((i) => placed(new THREE.SphereGeometry(0.175 - i * 0.022, 10, 4, 0, PI * 2, 0, PI * 0.42).scale(1.05, 0.75, 0.95), s.x + way * (i * 0.075 - 0.015), s.y - 0.025 + (2 - i) * 0.028, s.z, -way * (0.2 + i * 0.22)));
    const points = [[0.42, 0.34], [0.95, 0.27], [1.45, 0.18]].map(([a, long]) => placed(ray(long, 0.085, 0.035), s.x + way * 0.09, s.y + 0.04, s.z - 0.02, -way * a));
    add(`shoulder${side}`, `shoulder${side.toUpperCase()}`, `upperarm_${side}`, merge([...leaves, ...points]), GOLD, 0.45);
    const [e, w] = [joints[`lowerarm_${side}`], joints[`hand_${side}`]];
    const bracer = new THREE.CylinderGeometry(0.127, 0.108, (w.x - e.x) * way * 0.4, 12, 1, true).rotateZ(-way * PI / 2);
    add(`bracer${side}`, 'bracers', `lowerarm_${side}`, bracer.translate(lerp(e.x, w.x, 0.66), lerp(e.y, w.y, 0.66), lerp(e.z, w.z, 0.66)), GOLD_DEEP, 0.35);
  }

  // The belt
  const belt = [new THREE.TorusGeometry(y(0.152), 0.035, 5, 24).rotateX(PI / 2).scale(1, 1, 0.8).translate(0, y(1.04), chest)];
  belt.push(placed(new THREE.SphereGeometry(0.075, 8, 6).scale(1, 1, 0.45), 0, y(1.04), chest + y(0.125)));
  add('belt', 'belt', 'spine_01', merge(belt), GOLD_DEEP, 0.4);

  // The crown: a band, and behind her head a ring of long rays
  const head = joints.Head;
  const halo = [new THREE.TorusGeometry(0.29, 0.018, 4, 28).translate(0, head.y + 0.2, head.z - 0.17)];
  for (let i = 0; i < 13; i++) {
    const a = ((i - 6) / 6) * PI * 0.82;
    const long = i % 2 ? 0.2 : i === 6 ? 0.46 : 0.36;
    halo.push(placed(ray(long, 0.055), sin(a) * 0.3, head.y + 0.2 + cos(a) * 0.3, head.z - 0.17, -a));
  }
  add('halo', 'crown', 'Head', merge(halo), '#ffd978', 0.85);
  const band = [new THREE.TorusGeometry(0.128, 0.017, 4, 20).rotateX(PI / 2 - 0.18).translate(0, head.y + 0.21, head.z + 0.015)];
  for (let i = -2; i <= 2; i++) band.push(placed(ray(i === 0 ? 0.17 : 0.11 - Math.abs(i) * 0.015, 0.038), sin(i * 0.42) * 0.128, head.y + 0.235, head.z + 0.015 + cos(i * 0.42) * 0.128, -i * 0.2));
  add('band', 'crown', 'Head', merge(band), GOLD, 0.8);
  return list;
}

// The mirror staff, along +y from where she holds it
function staffParts() {
  const shaft = merge([
    new THREE.CylinderGeometry(0.028, 0.022, 2.7, 6).translate(0, 0.25, 0),
    ...[-0.95, 0.35, 1.45].map((h) => new THREE.TorusGeometry(0.038, 0.014, 4, 8).rotateX(PI / 2).translate(0, h, 0)),
    placed(ray(0.3, 0.09), 0, -1.08, 0, PI),
  ]);
  const up = 1.96;
  const ring = [new THREE.TorusGeometry(0.3, 0.038, 5, 24).translate(0, up, 0)];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    if (i !== 5) ring.push(placed(ray(i % 2 ? 0.13 : 0.27, 0.06), sin(a) * 0.32, up + cos(a) * 0.32, 0, -a));
  }
  return { shaft, ring: merge(ring), glass: new THREE.SphereGeometry(0.27, 16, 8).scale(1, 1, 0.14).translate(0, up, 0), top: up };
}

// Half a wing: long shards that fan out from behind her shoulder. way: 1 her left. low: the lower half.
function wingShards(way, low) {
  const shards = [];
  for (let i = 0; i < 6; i++) {
    const a = low ? 1.55 + i * 0.2 : 0.3 + i * 0.22; // from straight up
    const long = low ? 1.9 - i * 0.22 : 1.8 + sin((i / 5) * PI * 0.8) * 1.0;
    const root = 0.3 + (i % 2) * 0.22;
    shards.push(placed(ray(long, 0.15 - (low ? 0.03 : 0), 0.04), way * sin(a) * root, cos(a) * root, -(i % 2) * 0.05, -way * a));
    if (i < 5) shards.push(placed(ray(long * 0.42, 0.09, 0.02), way * sin(a + 0.11) * (long * 0.8), cos(a + 0.11) * (long * 0.8), 0.02, -way * (a + 0.11)));
  }
  return merge(shards);
}

// ---- Paint ----
function createSkinPaint() {
  const uniforms = { shining: { value: 1 }, night: { value: 0 }, white: { value: 0 }, frost: { value: new Float32Array(PARTS) }, iced: { value: 0 } };
  const material = createPaint({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float shine;
        attribute float part;
        uniform float frost[${PARTS}];
        uniform float iced;
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShine = shine;
        vFrost = max(iced, frost[int(part + 0.5)]);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float shining;
        uniform float night;
        uniform float white;
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96), vFrost * 0.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5);
        totalEmissiveRadiance += diffuseColor.rgb * (vShine * shining * (0.7 + 0.55 * night) + 0.04 + 0.2 * night * shining);
        totalEmissiveRadiance += vec3(1.1, 0.6, 0.12) * edge * (0.8 + 0.3 * night) * shining * min(1.0, vShine * 3.0 + 0.15);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.15, 1.0, 0.72), white);`);
  };
  material.customProgramCacheKey = () => 'goddess';
  return { material, uniforms };
}

// ---- Cloth: sheets of points that hang, lag behind and are pushed out of her. One drawing for all of them. ----
// across × down points. anchor(u, out): where the upper edge is, in the world. flare(u, t, out): how far and which way
// the sheet stands out there, t from 0 at the top to 1 at the hem. long: metres. soft: how much the hem lags.
export function createCloth(sheets) {
  let count = 0;
  const index = [];
  for (const sheet of sheets) {
    sheet.first = count;
    const { across, down, isRound } = sheet;
    for (let j = 0; j < down - 1; j++) {
      for (let i = 0; i < across - (isRound ? 0 : 1); i++) {
        const [a, b] = [count + j * across + i, count + j * across + ((i + 1) % across)];
        index.push(a, a + across, b, b, a + across, b + across);
      }
    }
    count += across * down;
  }
  const places = new Float32Array(count * 3);
  const before = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const tone = new THREE.Color();
  for (const { first, across, down, color } of sheets) {
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) tone.set(color(i / (across - 1), j / (down - 1), i, j)).toArray(colors, (first + j * across + i) * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const material = createPaint({ vertexColors: true, side: THREE.DoubleSide, emissive: '#000000' });
  const uniforms = { night: { value: 0 }, white: { value: 0 }, iced: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float night;\nuniform float white;\nuniform float iced;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96), iced * 0.7);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (0.09 + 0.3 * night);
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.6); // a deep golden edge, against the pale sky
        diffuseColor.rgb *= 1.0 - 0.55 * rim;
        totalEmissiveRadiance += vec3(1.1, 0.56, 0.08) * rim;
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.15, 1.0, 0.72), white);`);
  };
  material.customProgramCacheKey = () => 'goddess-cloth';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;

  const [at, top, out] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let isHung = false;
  let time = 0;

  // capsules: [{ from, to, r }] that no cloth comes into. floor: height under her.
  function update(dt, { capsules = [], floor = -Infinity, wind = null, lift = 0 }) {
    time += dt;
    const t = min(dt, 1 / 30);
    for (const sheet of sheets) {
      const { first, across, down, long, soft = 0.5, anchor, flare, free = false } = sheet;
      const step = long / (down - 1);
      for (let i = 0; i < across; i++) {
        const u = i / (sheet.isRound ? across : across - 1);
        anchor(u, top);
        for (let j = 0; j < down; j++) {
          const n = (first + j * across + i) * 3;
          const share = j / (down - 1);
          flare(u, share, out);
          at.set(top.x + out.x, top.y - step * j + out.y, top.z + out.z);
          // Ripples that run round the hem, and the wind of her own magic
          const wave = sin(time * 1.9 - share * 4 + u * PI * 6) * (0.035 + lift * 0.09) * share;
          at.x += out.x * wave + (wind?.x ?? 0) * share * share;
          at.z += out.z * wave + (wind?.z ?? 0) * share * share;
          at.y += lift * share * share * 0.45 + (wind?.y ?? 0) * share * share;
          if (j === 0 || !isHung || dt === 0) {
            at.toArray(places, n);
            at.toArray(before, n);
            continue;
          }
          // It goes on as it went, and is drawn to where it would hang: the lower, the later.
          const pull = 1 - Math.exp(-t * lerp(55, 7 + 20 * (1 - soft), share));
          for (let k = 0; k < 3; k++) {
            const now = places[n + k];
            const speed = (now - before[n + k]) * (1 - min(1, t * 14));
            before[n + k] = now;
            places[n + k] = now + speed + (at.getComponent(k) - now) * pull;
          }
          // Never longer than it is: no point is far from the one above it
          const above = n - across * 3;
          const [dx, dy, dz] = [places[n] - places[above], places[n + 1] - places[above + 1], places[n + 2] - places[above + 2]];
          const far = Math.hypot(dx, dy, dz);
          const most = step * (free ? 1.25 : 1.12) + 0.03;
          if (far > most) {
            const back = most / far;
            places[n] = places[above] + dx * back;
            places[n + 1] = places[above + 1] + dy * back;
            places[n + 2] = places[above + 2] + dz * back;
          }
        }
      }
      for (let i = first + across; i < first + across * down; i++) {
        const n = i * 3;
        for (const capsule of capsules) pushOut(places, n, capsule);
        if (places[n + 1] < floor + 0.03) places[n + 1] = floor + 0.03;
      }
    }
    isHung = true;
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { mesh, uniforms, sheets, update, reset() { isHung = false; }, triangles: index.length / 3 };
}

const [along, away] = [new THREE.Vector3(), new THREE.Vector3()];
export function pushOut(places, n, { from, to, r }) {
  along.subVectors(to, from);
  away.set(places[n] - from.x, places[n + 1] - from.y, places[n + 2] - from.z);
  const share = clamp(away.dot(along) / (along.lengthSq() || 1), 0, 1);
  away.addScaledVector(along, -share);
  const far = away.length();
  if (far >= r || far < 1e-5) return;
  away.multiplyScalar(r / far - 1);
  places[n] += away.x;
  places[n + 1] += away.y;
  places[n + 2] += away.z;
}

// The same geometry as a shape of debris.js: in a box of one metre, round its middle
function shapeOf(name, geometry) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(new THREE.Vector3()).max(new THREE.Vector3(0.02, 0.02, 0.02));
  const middle = made.boundingBox.getCenter(new THREE.Vector3());
  made.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  for (const extra of ['color', 'shine', 'skinIndex', 'skinWeight', 'part', 'uv']) made.deleteAttribute(extra);
  made.computeVertexNormals();
  addShape(name, () => made.clone());
  return { size, middle };
}

// scene: a three.js scene. file: see readGoddess.
export function createGoddessShape(scene, file) {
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
  const boneNo = (name) => file.bones.indexOf(name);
  const inverses = file.bones.map((name) => new THREE.Matrix4().makeTranslation(-joints[name].x, -joints[name].y, -joints[name].z));

  // Her head, hands and hair from the file
  const tones = [TONES.skin, TONES.hair, TONES.brow, TONES.eye].map((c) => new THREE.Color(c));
  const n = file.region.length;
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(file.position, (v) => (v / 16000) * SIZE), 3));
  body.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(file.normal, (v) => v / 127), 3));
  body.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [tones[file.region[Math.floor(i / 3)]].r, tones[file.region[Math.floor(i / 3)]].g, tones[file.region[Math.floor(i / 3)]].b][i % 3]), 3));
  // The skin is shaded as a soft round shape, not by every small face of it
  const normals = body.getAttribute('normal');
  const heart = new THREE.Vector3(0, joints.Head.y + 0.1, joints.Head.z);
  const [at, normal] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < n; i++) {
    at.fromBufferAttribute(body.getAttribute('position'), i);
    if (file.region[i] !== 0 || at.y < joints.neck_01.y) continue;
    normal.fromBufferAttribute(normals, i).multiplyScalar(0.3).add(at.sub(heart).normalize()).add(at.set(0, 0.15, 0.25)).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  body.setAttribute('shine', new THREE.BufferAttribute(Float32Array.from(file.region, (r) => [0.24, 0.1, 0, 0.1][r]), 1));
  body.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(file.joint), 4));
  body.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(file.weight, (v) => v / 255), 4));
  body.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n), 1));
  body.setIndex(new THREE.BufferAttribute(file.index, 1));
  const geometries = [body.toNonIndexed(), bodice(boneNo, joints), face(boneNo('Head')), sleeve(boneNo, joints, 'l'), sleeve(boneNo, joints, 'r')];

  // All that can come off has its own bone. free: it does not hang on the skeleton but is put somewhere each picture.
  const extra = [];
  const extraInverses = [];
  const parts = [];
  function wear({ name, group, bone, geometry, color, shine, free = false }) {
    const tint = typeof color === 'function' ? GOLD : color; // of the piece that falls
    const own = new THREE.Bone();
    own.name = name;
    const index = bones.length + extra.length;
    extra.push(own);
    const dressed = dress(geometry, color, shine, index);
    dressed.attributes.part.array.fill(parts.length + 1);
    geometries.push(dressed);
    const { size, middle } = shapeOf(`goddess-${name}`, geometry);
    const piece = createPiece({ shape: `goddess-${name}`, position: middle, scale: size, color: tint, moves: true, lives: { part: 'creature' } });
    piece.scale.multiplyScalar(BIG);
    piece.radius = max(size.x, size.y, size.z) * 0.3 * BIG;
    piece.worn = true; // drawn with her, not by itself
    piece.name = name;
    const home = free ? null : bone;
    const offset = home ? middle.clone().sub(joints[home]) : middle.clone();
    if (home) by[home].add(own);
    extraInverses.push(home ? inverses[boneNo(home)] : new THREE.Matrix4());
    const part = { name, group, bone: home, holder: own, piece, offset, isWorn: true };
    parts.push(part);
    return part;
  }
  for (const one of armour(joints)) wear(one);
  const staffGeometry = staffParts();
  const staff = [
    wear({ name: 'staffShaft', group: 'staff', geometry: staffGeometry.shaft, color: GOLD_DEEP, shine: 0.3, free: true }),
    wear({ name: 'staffRing', group: 'staff', geometry: staffGeometry.ring, color: GOLD, shine: 0.8, free: true }),
    wear({ name: 'staffGlass', group: 'staff', geometry: staffGeometry.glass, color: GLASS, shine: 1.3, free: true }),
  ];
  const wings = [[1, 'wingL', false], [1, 'wingL', true], [-1, 'wingR', false], [-1, 'wingR', true]].map(([way, group, low]) => ({
    way, low, part: wear({ name: `${group}${low ? 'Low' : 'High'}`, group, geometry: wingShards(way, low), color: WING, shine: 0.28, free: true }),
  }));

  const paint = createSkinPaint();
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geometries), paint.material);
  mesh.add(by.pelvis);
  const root = new THREE.Group(); // at her feet; she looks along +z of it
  root.scale.setScalar(BIG);
  for (const own of extra) if (!own.parent) mesh.add(own);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([...bones, ...extra], [...inverses, ...extraInverses]), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  root.add(mesh);
  scene.add(root);

  // ---- Her cloth ----
  const [yawQ, v] = [new THREE.Quaternion(), new THREE.Vector3()];
  const UP = new THREE.Vector3(0, 1, 0);
  const turned = (x, y, z, out) => out.set(x, y, z).applyQuaternion(yawQ).multiplyScalar(BIG);
  // A point beside a bone, in her own directions
  const beside = (name, x, y, z, out) => turned(x, y, z, out).add(v.setFromMatrixPosition(by[name].matrixWorld));
  const robeColor = (u, t, i) => (t > 0.93 ? GOLD : t > 0.86 ? ROBE_SHADE : i % 3 === 0 ? ROBE_SHADE : ROBE);
  const pleats = (angle, t, many, deep) => 1 + sin(angle * many) * deep * min(1, t * 1.6);
  const waist = joints.spine_01.y + 0.07;
  const chest = joints.spine_02.z * 0.5 - 0.012;
  const skirt = {
    across: 32, down: 12, isRound: true, long: waist + 0.1, soft: 0.55, color: robeColor,
    anchor: (u, out) => beside('pelvis', sin(u * PI * 2) * 0.235, waist - joints.pelvis.y, chest - joints.pelvis.z + cos(u * PI * 2) * 0.19, out),
    flare: (u, t, out) => {
      const a = u * PI * 2;
      const wide = (0.05 + 0.12 * t + 0.4 * t ** 3) * pleats(a, t, 9, 0.2);
      return turned(sin(a) * wide, 0, cos(a) * wide * (cos(a) < 0 ? 1.25 : 0.95), out);
    },
  };
  // An outer robe, open in front, that ends in a train
  const over = {
    across: 24, down: 12, long: waist + 0.16, soft: 0.8, free: true,
    color: (u, t) => (t > 0.9 || u < 0.05 || u > 0.95 ? GOLD : t > 0.55 ? '#c9d3fa' : '#eef0ff'),
    anchor: (u, out) => { const a = lerp(0.5, PI * 2 - 0.5, u); return beside('spine_02', sin(a) * 0.3, 0.04, chest - joints.spine_02.z + cos(a) * 0.23, out); },
    flare: (u, t, out) => {
      const a = lerp(0.5, PI * 2 - 0.5, u);
      const back = max(0, -cos(a));
      const wide = (0.02 + 0.2 * t + 0.42 * t ** 3) * pleats(a, t, 7, 0.17) + back * t ** 3 * 0.65;
      return turned(sin(a) * wide, 0, cos(a) * wide, out);
    },
  };
  // A mantle from the shoulders
  const cape = {
    across: 17, down: 12, long: joints.spine_03.y - 0.05, soft: 1, free: true,
    color: (u, t, i) => (t > 0.93 || i === 0 || i === 16 ? GOLD : i === 8 ? '#ffe7a8' : i % 4 < 2 ? '#8496da' : '#aab8ee'),
    anchor: (u, out) => beside('spine_03', lerp(-0.3, 0.3, u), 0.19 - 0.07 * (2 * u - 1) ** 2, -0.21 + 0.09 * (2 * u - 1) ** 2, out),
    flare: (u, t, out) => turned((u - 0.5) * 0.7 * t ** 2, 0, -(0.04 + 0.2 * t + 0.48 * t ** 3) * pleats(u * PI * 2, t, 5, 0.2), out),
  };
  // Her long bright hair: locks of their own, each in a wave, narrowing to its tip. Two lie forward over her shoulders.
  // round: where on her head it grows, 0 behind, ±PI in front. long: metres
  const LOCKS = [[0, 1.75], [0.42, 1.62], [-0.42, 1.66], [0.82, 1.45], [-0.82, 1.5], [1.2, 1.2], [-1.2, 1.25], [1.75, 0.95], [-1.75, 0.95], [0.2, 1.4], [-0.2, 1.35]];
  const locks = LOCKS.map(([round, long], n) => {
    const front = Math.abs(round) > 1.5;
    const [out, back] = [sin(round), -cos(round)];
    return {
      across: 3, down: 12, long, soft: 0.85, free: true,
      color: (u, t) => (u === 0.5 ? (t < 0.75 ? '#ffe9ae' : '#fff6d6') : n % 2 ? '#e8a83c' : '#f8c258'),
      anchor: (u, to) => beside('Head', out * 0.14 + (u - 0.5) * 0.11 * -back, 0.24 - 0.03 * Math.abs(round) - (u === 0.5 ? 0 : 0.015), back * 0.13 - 0.01 + (u - 0.5) * 0.11 * out, to),
      flare: (u, t, to) => {
        const wave = sin(t * 8.5 + n * 1.9) * 0.065 * t;
        const narrow = (u - 0.5) * -0.11 * max(0, t - 0.55) * 2.1; // the sides come together
        const off = (u === 0.5 ? 0.028 : 0) * (1 - t * 0.6);
        const lies = sin(min(1, t * 2.4) * PI / 2);
        const [ox, oz] = front
          ? [out * (0.07 * lies + 0.03 * t), 0.24 * lies + 0.02] // forward over her shoulder
          : [out * (0.1 * lies + 0.14 * t * t), back * (0.27 * lies + 0.26 * t * t)];
        return turned(ox + wave + narrow * -back + out * off, 0, oz + narrow * out + back * off, to);
      },
    };
  });
  // A panel of blue with gold edges down the front
  const tabard = {
    across: 5, down: 11, long: waist - 0.14, soft: 0.35,
    color: (u, t, i) => (i === 0 || i === 4 || t > 0.9 ? GOLD : i === 2 && t > 0.15 ? '#ffe7a8' : SASH),
    anchor: (u, out) => beside('pelvis', lerp(-0.12, 0.12, u), waist - joints.pelvis.y - 0.04, chest - joints.pelvis.z + 0.215 - Math.abs(u - 0.5) * 0.03, out),
    flare: (u, t, out) => turned((u - 0.5) * 0.16 * t, 0, 0.52 * t ** 1.25 + 0.035, out),
  };
  // The wide ends of her sleeves
  const drapes = ['l', 'r'].map((side) => ({
    across: 7, down: 6, long: 0.75, soft: 1, free: true,
    color: (u, t) => (t > 0.85 ? GOLD : u > 0.9 ? ROBE_SHADE : ROBE),
    anchor: (u, out) => {
      out.setFromMatrixPosition(by[`lowerarm_${side}`].matrixWorld).lerp(v.setFromMatrixPosition(by[`hand_${side}`].matrixWorld), lerp(0.15, 0.95, u));
      out.y -= 0.075 * BIG;
      return out;
    },
    flare: (u, t, out) => turned((side === 'l' ? 1 : -1) * 0.05 * t, -0.5 * u * u * t + 0.5 * t * 0.15, -0.14 * t, out),
  }));
  const cloth = createCloth([skirt, over, cape, tabard, ...drapes, ...locks].map((sheet) => ({ ...sheet, long: sheet.long * BIG })));
  scene.add(cloth.mesh);

  // ---- The light round her head ----
  const spot = new Uint8Array(32 * 32 * 4).fill(255);
  for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) spot[(j * 32 + i) * 4 + 3] = 255 * max(0, 1 - Math.hypot(i - 15.5, j - 15.5) / 16) ** 2;
  const spotMap = new THREE.DataTexture(spot, 32, 32);
  spotMap.magFilter = spotMap.minFilter = THREE.LinearFilter;
  spotMap.needsUpdate = true;
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: spotMap, color: '#ffd68a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(aura);

  // ---- Movement ----
  const wide = file.bones.length * 4;
  const [q0, q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const createPose = () => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: new THREE.Vector3() });
  function readPose(name, time, loops, pose) {
    const { first, count, long } = file.clips[name];
    const at = (loops ? (((time / long) % 1) + 1) % 1 : clamp(time / long, 0, 1)) * count;
    const i = min(count - 1, Math.floor(at));
    const share = at - i;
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

  // Turns an arm so that it points this way in her own directions, however her back is bent
  const [parentTurn, aim] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const want = new THREE.Vector3();
  function pointArm(side, x, y, z, share, foreShare = share) {
    if (share <= 0.001) return;
    const way = side === 'l' ? 1 : -1;
    want.set(way, 0, 0);
    for (const [name, to, much] of [[`upperarm_${side}`, [x * way, y, z], share], [`lowerarm_${side}`, [x * way * 0.8, y + 0.1, z + 0.12], foreShare]]) {
      const bone = by[name];
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(parentTurn);
      const goal = new THREE.Vector3(...to).normalize().applyQuaternion(yawQ).applyQuaternion(parentTurn.invert());
      aim.setFromUnitVectors(want, goal);
      bone.quaternion.slerp(aim, much);
    }
  }

  const [place, spin, scale] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  const [turn, lean] = [new THREE.Quaternion(), new THREE.Euler()];
  function follow(part) {
    if (part.bone) {
      const bone = by[part.bone];
      part.piece.position.copy(part.offset).applyMatrix4(bone.matrixWorld);
      bone.matrixWorld.decompose(place, part.piece.rotation, scale);
    } else {
      part.piece.position.copy(part.offset).applyQuaternion(part.holder.quaternion).add(part.holder.position).applyMatrix4(mesh.matrixWorld);
      part.piece.rotation.copy(root.quaternion).multiply(part.holder.quaternion);
    }
  }
  // Puts a free part at a place of the world, turned in her own directions
  function put(part, at, rx, ry, rz, size = 1) {
    part.holder.position.copy(at);
    root.worldToLocal(part.holder.position);
    part.holder.quaternion.setFromEuler(lean.set(rx, ry, rz, 'YXZ'));
    if (part.isWorn) part.holder.scale.setScalar(max(1e-5, size));
  }

  const capsules = Array.from({ length: 6 }, () => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), r: 0.1 }));
  function shapeCapsules() {
    let i = 0;
    const set = (from, to, r) => {
      const c = capsules[i++];
      c.from.setFromMatrixPosition(by[from].matrixWorld);
      c.to.setFromMatrixPosition(by[to].matrixWorld);
      c.r = r * BIG;
    };
    for (const side of ['l', 'r']) {
      set(`thigh_${side}`, `calf_${side}`, 0.17);
      set(`calf_${side}`, `foot_${side}`, 0.13);
    }
    set('pelvis', 'spine_02', 0.23);
    set('spine_02', 'neck_01', 0.21);
  }

  // Her body itself, as spells find her: never drawn, and nothing takes it from her. Without it, with her gear torn
  // off or shattered, no spell would reach her any more.
  const core = [['Head'], ['spine_03'], ['pelvis'], ['calf_l', 'calf_r'], ['foot_l', 'foot_r']].map((joint) => {
    const piece = createPiece({ shape: 'goddess-breast', position: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = 0.6;
    piece.worn = true; // so that it is not drawn
    piece.name = 'body';
    return { piece, joint };
  });
  const whole = (piece) => { // shattered ice or the purple ball takes nothing from her: only her rules tear her gear off
    if (piece.state === 'solid') return;
    Object.assign(piece, { state: 'solid', thawed: null, frozen: 0, frost: 0, crackIn: null, changed: true });
    piece.color.copy(piece.home.color);
    piece.scale.copy(piece.home.scale);
  };

  const staffAt = new THREE.Vector3();
  const handAt = new THREE.Vector3();
  return {
    root, mesh, joints, parts, bones: by, cloth, aura, capsules,
    pieces: [...parts, ...core].map((p) => p.piece),
    paint: paint.uniforms,
    get clip() { return clipNow; },
    get triangles() { return mesh.geometry.attributes.position.count / 3 + cloth.triangles; },

    // at: her feet. facing: as of creatures, 0 looks along -z. floor: the ground under her.
    // up: her left hand to the sky; spread: both arms wide; point: the staff forward; all from 0 to 1.
    // wings: how far they are open. shining: of her armour. night: how dark it is round her. white: she turns to light.
    update(dt, { at, facing = 0, floor = at.y, clip = 'idle', time = 0, loops = true, up = 0, spread = 0, point = 0, raise = 0, wings: open = 0, shining = 1, night = 0, white = 0, iced = 0, wind = null, lift = 0, lean: bend = 0 }) {
      clock += dt;
      if (clip !== clipNow) {
        for (let b = 0; b < left.turns.length; b++) left.turns[b].copy(shown.turns[b]);
        left.hips.copy(shown.hips);
        blend = clipNow === null ? 1 : 0;
        clipNow = clip;
      }
      blend = min(1, blend + dt / BLEND);
      readPose(clip, time, loops, wanted);
      bones.forEach((bone, b) => {
        shown.turns[b].slerpQuaternions(left.turns[b], wanted.turns[b], blend);
        bone.quaternion.copy(shown.turns[b]);
      });
      shown.hips.lerpVectors(left.hips, wanted.hips, blend);
      by.pelvis.position.copy(joints.pelvis).add(shown.hips);
      root.position.copy(at);
      const yaw = facing + PI;
      root.rotation.set(bend, yaw, 0, 'YXZ');
      yawQ.setFromAxisAngle(UP, yaw);
      root.updateMatrixWorld(true);
      // Upright and calm: the right arm holds the staff a little away from her
      pointArm('r', 0.42, -0.85, 0.12, 0.85, 0);
      pointArm('r', 0.3, -0.1, 1, point);
      pointArm('r', 0.45, 0.9, 0.3, raise);
      pointArm('l', 0.28, 1, 0.22, up);
      pointArm('l', 1, 0.16, 0.2, spread);
      pointArm('r', 1, 0.16, 0.2, spread);
      root.updateMatrixWorld(true);

      // The staff stands upright in her right hand, and tips forward when she points it
      handAt.setFromMatrixPosition(by.hand_r.matrixWorld);
      turned(-0.04, 0, 0.05, staffAt).add(handAt);
      const tip = point * 0.9;
      const holdUp = max(0, floor + 1.15 * BIG - staffAt.y); // never through the floor
      staffAt.y += holdUp;
      for (const part of staff) if (part.isWorn) put(part, staffAt.add(v.set(0, 0, 0)), tip, 0, spread * -0.15);
      for (const part of staff) if (part.isWorn) { // round where she holds it, not round its own middle
        part.holder.position.set(0, 0, 0);
        part.holder.quaternion.setFromEuler(lean.set(tip, 0, spread * -0.15, 'YXZ'));
        place.copy(staffAt);
        root.worldToLocal(place);
        part.holder.position.copy(place);
      }

      // The wings fan out from between her shoulders and beat slowly
      place.setFromMatrixPosition(by.spine_03.matrixWorld);
      for (const { way, low, part } of wings) {
        if (!part.isWorn) continue;
        const beat = sin(clock * 1.7 - (low ? 0.7 : 0)) * 0.16;
        turned(way * 0.14, low ? -0.12 : 0.1, -0.36, v).add(place);
        part.holder.position.copy(root.worldToLocal(v));
        part.holder.quaternion.setFromEuler(lean.set(0, way * (0.3 + beat), -way * (1 - open) * (low ? -0.9 : 1.5) - way * beat * 0.3, 'YXZ'));
        part.holder.scale.setScalar(max(1e-5, smoothstep(open, 0, 1)));
      }
      mesh.updateMatrixWorld(true);

      parts.forEach((part, i) => {
        if (!part.isWorn) return;
        whole(part.piece);
        // Free parts turn round the hand, so their middle is reckoned from their own offset
        follow(part);
        paint.uniforms.frost.value[i + 1] = part.piece.frost;
      });

      for (const { piece, joint } of core) {
        whole(piece);
        piece.frozen = piece.frost = 0; // she is stiffened by her rules, not piece by piece
        piece.position.setFromMatrixPosition(by[joint[0]].matrixWorld);
        if (joint[1]) piece.position.lerp(place.setFromMatrixPosition(by[joint[1]].matrixWorld), 0.5);
      }

      paint.uniforms.shining.value = shining;
      paint.uniforms.night.value = cloth.uniforms.night.value = night;
      paint.uniforms.white.value = cloth.uniforms.white.value = white;
      paint.uniforms.iced.value = cloth.uniforms.iced.value = iced;
      shapeCapsules();
      cloth.mesh.visible = root.visible;
      cloth.update(dt, { capsules, floor, wind, lift });
      aura.visible = root.visible;
      aura.position.setFromMatrixPosition(by.Head.matrixWorld);
      aura.position.addScaledVector(turned(0, 0, -1, v), 0.45);
      aura.scale.setScalar((2.4 + 1.6 * night) * BIG);
      aura.material.opacity = (0.3 + 0.35 * night) * shining;
    },

    has(group) { return parts.some((p) => p.group === group && p.isWorn); },
    partsOf: (group) => parts.filter((p) => p.group === group),

    // The pieces of a group come off and fall. Returns them.
    breakOff(group, velocity, spread = 1.5) {
      const off = [];
      for (const part of parts) {
        if (part.group !== group || !part.isWorn) continue;
        follow(part);
        part.isWorn = part.piece.worn = false;
        part.holder.scale.setScalar(1e-5);
        part.piece.changed = true;
        place.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
        loosen(part.piece, place);
        off.push(part.piece);
      }
      return off;
    },

    jointAt: (name, out) => out.setFromMatrixPosition(by[name].matrixWorld),
    // The glass of her staff in the world, from which the sun lance goes
    staffTip(out) {
      const glass = staff[2];
      if (!glass.isWorn) return this.jointAt('hand_r', out);
      return out.set(0, staffGeometry.top, 0).applyQuaternion(glass.holder.quaternion).add(glass.holder.position).applyMatrix4(mesh.matrixWorld);
    },

    set isVisible(value) {
      root.visible = cloth.mesh.visible = aura.visible = value;
    },
    get isVisible() { return root.visible; },

    dispose() {
      scene.remove(root, cloth.mesh, aura);
      mesh.geometry.dispose();
      mesh.skeleton.dispose(); // the picture of her bones
      cloth.mesh.geometry.dispose();
      paint.material.dispose();
      cloth.mesh.material.dispose();
      spotMap.dispose();
    },
  };
}
