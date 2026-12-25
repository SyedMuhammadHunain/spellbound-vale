// Vorrak's body: one skinned drawing of blue-black skin, plates, horns and torn wings, with real bones.
// Light glows in the seams under his plates; where a plate is gone, soft light shows. Wings, plates, horns, wing
// skin and the tail tip come off as real pieces. His movements are in dragon-poses.js, his magic in dragon-magic.js.
import * as THREE from 'three';
import { createPiece, loosen } from './debris.js';
import { dragonBody, DETAIL, legJoints, NECK_BONES, spineAtOf, spinePoint, spineRig, spineSamples, surfaceOf, TAIL_BONES, frameOf, SLOTS } from './dragon-body.js';
import { createVorrakMagic } from './dragon-magic.js';
import { createVorrakMoves } from './dragon-poses.js';
import { chance } from './noise.js';
import { createPaint } from './paint.js';
import { addShape } from './shapes.js';

export const LONG = 16; // metres from nose to tail
export const SPAN = 22; // and from wing tip to wing tip
const BUILD = 'storm';

// What the slots of dragon-body.js are on him
const COLORS = {
  skin: '#27376a', belly: '#39306a', membrane: '#43389a', horn: '#c2b8da', crest: '#3560c8', eye: '#ffb02e', pupil: '#0a0612', light: '#fff4cf',
  plate: '#1c2c60', rim: '#86a8ff',
};
const KIND = { skin: 0, membrane: 1, eye: 2, spike: 3, horn: 4, plate: 5, throat: 6, other: 7 };

// The twelve groups of plates: from, to (control points of the spine), angle round the body (PI/2: the back) and how wide
const UP = Math.PI / 2;
const PLATE_PLACES = [
  [8.6, 9.6, UP, 1.5], [7.2, 8.6, UP, 1.6], [5.9, 7.1, UP + 1.05, 0.9], [5.9, 7.1, UP - 1.05, 0.9], [5.2, 6.6, UP, 1.3], [4.1, 5.3, UP, 1.5],
  [3.4, 4.6, UP + 1.1, 1], [3.4, 4.6, UP - 1.1, 1], [5.6, 7.6, -UP, 1.3], [2.8, 4.1, UP, 1.5], [1.8, 2.9, UP, 1.7], [7.4, 9.2, -UP, 1.3],
];

const { clamp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---- Plates: overlapping shields, rows of them, with their points towards the tail ----
function plateTriangles(frame, group) {
  const [from, to, angle, wide] = PLATE_PLACES[group];
  const samples = spineSamples(frame, 201);
  const ringAt = (at) => samples[Math.round(clamp(at / (frame.spine.length - 1), 0, 1) * 200)];
  const triangles = [];
  const rows = 3;
  const step = (to - from) / rows;
  for (let row = 0; row < rows; row++) {
    const across = 2 + (row % 2);
    for (let i = 0; i < across; i++) {
      const a = angle + wide * ((i + 0.5) / across - 0.5);
      const half = (wide / across) * 0.56;
      const at = from + row * step;
      const lift = (p, ring, much) => p.add(p.clone().sub(ring.place).normalize().multiplyScalar(much));
      const point = (place, turn, much) => lift(surfaceOf(ringAt(place), turn), ringAt(place), much);
      const front = point(at + step * 1.25, a, 0.015); // towards the head, flat on the skin
      const left = point(at + step * 0.55, a - half, 0.05);
      const right = point(at + step * 0.55, a + half, 0.05);
      const ridge = point(at + step * 0.55, a, 0.17);
      const tip = point(at - step * 0.15, a, 0.22); // the point stands up behind
      const inner = (p, q) => p.clone().lerp(q, 0.16);
      const [l, r, t] = [inner(left, ridge), inner(right, ridge), inner(tip, ridge)];
      const dark = 0.9 + chance(group, row * 7 + i, 5) * 0.35;
      const face = (p, q, s, shade, color = 'plate') => triangles.push({ corners: [p, q, s], shade, color });
      face(front, l, ridge, dark);
      face(front, ridge, r, dark * 0.8);
      face(l, t, ridge, dark * 1.12);
      face(ridge, t, r, dark * 0.92);
      face(front, left, l, 1, 'rim');
      face(front, r, right, 0.85, 'rim');
      face(l, left, tip, 1.15, 'rim');
      face(l, tip, t, 1.15, 'rim');
      face(r, tip, right, 0.9, 'rim');
      face(r, t, tip, 0.9, 'rim');
    }
  }
  return { triangles, at: (from + to) / 2 };
}

// ---- Which part a triangle belongs to, if it can come off ----
const sideName = (p) => (p.x > 0 ? 'R' : 'L');
function partOfPoint(frame, p) {
  if (p.part === 'head' && p.slot === 3 && p.y > frame.head.y + 0.22 * frame.build.head && p.z < frame.head.z + 0.5) return `horn${sideName(p)}`;
  if (p.part === 'tail' && p.t > 0.78 && (p.slot === 2 || p.slot === 4)) return 'tailTip';
  if (p.part === 'wing' && p.slot === 2 && p.span > 0.66) return `skin${p.side > 0 ? 'R' : 'L'}`;
  return null;
}
const BONE_OF = { hornL: 'head', hornR: 'head', tailTip: `tail${TAIL_BONES - 1}`, skinL: 'fore', skinR: 'fore' };

// ---- The bones ----
function skeletonOf(frame) {
  const open = { R: frame.wing(1, 'open'), L: frame.wing(-1, 'open') };
  const folded = { R: frame.wing(1, 'folded'), L: frame.wing(-1, 'folded') };
  const list = [{ name: 'body', parent: null, at: V(0, frame.chest.y, 0) }];
  const add = (name, parent, at) => list.push({ name, parent, at: at.clone() });
  for (let i = 0; i < NECK_BONES; i++) add(`neck${i}`, i ? `neck${i - 1}` : 'body', spinePoint(frame, spineAtOf('neck', i / NECK_BONES)));
  add('head', `neck${NECK_BONES - 1}`, frame.head);
  add('jaw', 'head', frame.jaw);
  for (let i = 0; i < TAIL_BONES; i++) add(`tail${i}`, i ? `tail${i - 1}` : 'body', spinePoint(frame, spineAtOf('tail', i / TAIL_BONES)));
  for (const s of ['R', 'L']) {
    add(`arm${s}`, 'body', open[s].shoulder);
    add(`fore${s}`, `arm${s}`, open[s].elbow);
    for (let k = 0; k < 4; k++) add(`finger${k}${s}`, `fore${s}`, open[s].wrist);
  }
  const [fly, stand] = [legJoints(frame, 'open'), legJoints(frame, 'folded')];
  fly.forEach((joints, i) => {
    add(`hip${i}`, 'body', joints[0]);
    add(`knee${i}`, `hip${i}`, joints[1]);
    add(`foot${i}`, `knee${i}`, joints[2]);
  });
  return { list, wings: { open, folded }, legs: { fly, stand } };
}

// ---- One drawing of it all ----
function assemble(frame, made, bones, plates) {
  const index = new Map(bones.map((b, i) => [b.name, i]));
  const colors = Object.fromEntries(Object.entries(COLORS).map(([name, c]) => [name, new THREE.Color(c)]));
  const out = { position: [], color: [], skinIndex: [], skinWeight: [], glow: [] };
  const chunks = {}; // part name → [start, count] in points

  const push = (p, color, shade, kind, weights, under = 0) => {
    out.position.push(p.x, p.y, p.z);
    out.color.push(color.r * shade, color.g * shade, color.b * shade);
    const four = [0, 1, 2, 3].map((i) => weights[i] ?? [bones[0].name, 0]);
    out.skinIndex.push(...four.map(([name]) => index.get(name)));
    out.skinWeight.push(...four.map(([, w]) => w));
    out.glow.push(kind, under);
  };

  const kindOf = (p) => (p.slot === 2 ? KIND.membrane : p.slot === 5 ? KIND.eye : p.slot === 3 ? KIND.horn : p.slot === 4 ? KIND.spike
    : (p.slot === 1 && (p.part === 'neck' || p.part === 'jaw')) ? KIND.throat : p.slot >= 6 ? KIND.other : KIND.skin);
  // Where a plate lies over the skin: its number + 1
  const under = (p) => {
    if (p.slot > 1 || !['body', 'neck', 'tail'].includes(p.part)) return 0;
    const at = p.part === 'body' ? null : spineAtOf(p.part, p.t);
    const along = at ?? 4 + ((p.z - frame.tail.z) / (frame.neck.z - frame.tail.z)) * 3;
    const angle = Math.atan2(p.y - frame.chest.y, p.x);
    const found = PLATE_PLACES.findIndex(([from, to, a, wide]) => along >= from && along <= to && Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) < wide * 0.6);
    return found + 1;
  };

  // the body; the triangles of each part that can come off stand together
  const groups = new Map([[null, []]]);
  for (let i = 0; i < made.index.length; i += 3) {
    const corners = [made.index[i], made.index[i + 1], made.index[i + 2]];
    const names = corners.map((n) => partOfPoint(frame, made.points[n]));
    const name = names[0] && names.every((n) => n === names[0]) ? names[0] : null;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(...corners);
  }
  for (const [name, corners] of groups) {
    const start = out.position.length / 3;
    const seen = new Map();
    const order = [];
    for (const n of corners) {
      if (!seen.has(n)) {
        const p = made.points[n];
        const weights = name ? [[name, 1]] : p.bones;
        push(p, colors[SLOTS[p.slot]], p.shade, kindOf(p), weights, under(p));
        seen.set(n, out.position.length / 3 - 1);
      }
      order.push(seen.get(n));
    }
    (chunks[name ?? 'whole'] = { start, end: out.position.length / 3, index: order });
  }

  plates.forEach(({ triangles }, group) => {
    const name = `plate${group}`;
    const start = out.position.length / 3;
    const order = [];
    for (const { corners, shade, color } of triangles) for (const p of corners) {
      order.push(out.position.length / 3);
      push(p, colors[color], shade, KIND.plate, [[name, 1]]);
    }
    chunks[name] = { start, end: out.position.length / 3, index: order };
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(out.color, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.skinWeight, 4));
  geometry.setAttribute('glow', new THREE.Float32BufferAttribute(out.glow, 2));
  geometry.setIndex(Object.values(chunks).flatMap((c) => c.index));
  geometry.computeVertexNormals();
  return { geometry, chunks };
}

// ---- Paint: dark, with seams of light ----
function createSkin() {
  const uniforms = {
    clock: { value: 0 }, seams: { value: 1 }, throat: { value: 0 }, spikes: { value: 0 }, horns: { value: 0 }, eyes: { value: 1 },
    frost: { value: 0 }, black: { value: 0 }, fade: { value: 0 }, hurt: { value: 0 }, bare: { value: new Array(PLATE_PLACES.length).fill(0) },
  };
  const material = createPaint({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 glow;
        varying vec2 vGlow;
        varying vec3 atRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = glow;
        atRest = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float clock, seams, throat, spikes, horns, eyes, frost, black, fade, hurt;
        uniform float bare[${PLATE_PLACES.length}];
        varying vec2 vGlow;
        varying vec3 atRest;
        float vDice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(vDice(i), vDice(i + vec3(1, 0, 0)), f.x), mix(vDice(i + vec3(0, 1, 0)), vDice(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(vDice(i + vec3(0, 0, 1)), vDice(i + vec3(1, 0, 1)), f.x), mix(vDice(i + vec3(0, 1, 1)), vDice(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int kind = int(vGlow.x + 0.5);
        // the gaps between his scales: the nearest and second nearest of scattered points
        float seam = 0.0;
        if (kind == 0 || kind == 6) {
          vec3 q = atRest * vec3(2.2, 2.2, 1.7);
          vec3 cell = floor(q);
          float first = 9.0, second = 9.0;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
            vec3 c = cell + vec3(x, y, z);
            float d = length(q - c - vec3(vDice(c), vDice(c + 17.0), vDice(c + 41.0)));
            if (d < first) { second = first; first = d; } else second = min(second, d);
          }
          seam = 1.0 - smoothstep(0.015, 0.07, second - first);
          diffuseColor.rgb *= 0.82 + 0.4 * smoothstep(0.1, 0.55, second - first);
        }
        if (kind == 1) { // veins that run out along the wing, and a violet edge
          float far = clamp((abs(atRest.x) - 1.0) / 7.0, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.75, vec3(0.2, 0.06, 0.34), far * 0.55);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.78, 0.95), frost * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.0, 0.022), black);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float beat = 0.75 + 0.25 * sin(clock * 2.1 - atRest.z * 1.3);
        vec3 storm = vec3(0.12, 0.62, 1.35);
        float open = vGlow.y > 0.5 ? bare[int(vGlow.y - 0.5)] : 0.0;
        if (kind == 0 || kind == 6) {
          totalEmissiveRadiance += storm * seam * beat * seams * (smoothstep(0.5, 0.82, vNoise(atRest * 0.9)) * 0.8 + (kind == 6 ? 0.75 : 0.07));
          totalEmissiveRadiance += vec3(0.55, 0.85, 1.0) * open * (0.55 + 0.45 * seam) * (0.8 + 0.2 * sin(clock * 5.0));
        }
        if (kind == 6) totalEmissiveRadiance += vec3(2.4, 0.75, 0.1) * throat * (0.6 + 0.4 * vNoise(atRest * 3.0 + clock * 4.0));
        if (kind == 1) {
          float vein = abs(vNoise(atRest * vec3(1.6, 3.0, 1.1) + 3.0) - 0.5);
          totalEmissiveRadiance += diffuseColor.rgb * 0.34 + vec3(0.1, 0.3, 0.9) * smoothstep(0.035, 0.008, vein) * 0.5 * beat * seams;
        }
        if (kind == 2) totalEmissiveRadiance += diffuseColor.rgb * 2.6 * eyes;
        if (kind == 3) totalEmissiveRadiance += storm * (0.2 + spikes * 2.0) * smoothstep(0.0, 0.4, diffuseColor.b);
        if (kind == 4) totalEmissiveRadiance += vec3(0.5, 0.75, 1.6) * horns * (0.4 + step(0.62, vNoise(atRest * 6.0 + floor(clock * 20.0))) * 1.6);
        // a thin cold light along his edges, so that he stands out from sky and rock
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * 0.22 + vec3(0.18, 0.34, 0.95) * edge + vec3(0.7, 0.8, 1.0) * edge * hurt;
        if (fade > 0.0) {
          float gone = vNoise(atRest * 2.4) - fade * 1.15;
          if (gone < 0.0) discard;
          totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.2, 1.7, 2.6), max(smoothstep(0.12, 0.0, gone), fade * 0.6));
        }`);
  };
  material.customProgramCacheKey = () => 'vorrak';
  return { material, uniforms };
}

// A shape for debris.js of a part of the drawing: in a box of one metre round its middle, see raja-shape.js
function looseShape(name, geometry, chunk, scale) {
  const made = new THREE.BufferGeometry();
  const take = (attribute) => new THREE.Float32BufferAttribute(chunk.index.flatMap((i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)]), 3);
  made.setAttribute('position', take(geometry.attributes.position));
  made.setAttribute('color', take(geometry.attributes.color));
  made.computeVertexNormals();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(V()).max(V(0.05, 0.05, 0.05));
  const middle = made.boundingBox.getCenter(V());
  made.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  made.setAttribute('uv', new THREE.Float32BufferAttribute(made.attributes.position.count * 2, 2));
  made.setIndex([...Array(made.attributes.position.count).keys()]);
  addShape(name, () => made.clone());
  return { size: size.multiplyScalar(scale), middle };
}

function hitPiece(radius) {
  const piece = createPiece({ shape: 'glow-ball', position: V(), scale: V(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
  piece.radius = radius;
  piece.worn = true; // drawn with him
  return piece;
}

// Where her spells find him: [body, bone, radius in metres]
const AIMS = [
  ['body', 'body', 3], ['body', 'neck1', 1.6], ['body', 'tail1', 1.5], ['body', 'tail4', 1],
  ['head', 'head', 1.8], ['head', 'neck4', 1.2],
  ['wingL', 'foreL', 2.4], ['wingL', 'finger1L', 2.6], ['wingR', 'foreR', 2.4], ['wingR', 'finger1R', 2.6],
];

export function createVorrak(scene) {
  const frame = frameOf(BUILD);
  // long enough, and the wings just as wide as they should be
  const made = dragonBody(BUILD, DETAIL.great, 'open');
  made.geometry.computeBoundingBox();
  const box = made.geometry.boundingBox;
  const scale = LONG / (box.max.z - box.min.z);
  const narrow = SPAN / scale / (box.max.x - box.min.x);
  for (const p of made.points) if (p.part === 'wing') p.x = p.side * (0.55 + (Math.abs(p.x) - 0.55) * narrow);

  const skeleton = skeletonOf(frame);
  for (const b of skeleton.list) if (/^(arm|fore|finger)/.test(b.name)) b.at.x = Math.sign(b.at.x) * (0.55 + (Math.abs(b.at.x) - 0.55) * narrow);
  const plates = PLATE_PLACES.map((_, i) => plateTriangles(frame, i));
  // each plate group and each part that comes off has a bone of its own, so that it can be hidden
  plates.forEach(({ at }, i) => {
    const rig = spineRig(at);
    const name = rig.bones.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    skeleton.list.push({ name: `plate${i}`, parent: name, at: skeleton.list.find((b) => b.name === name).at.clone() });
  });
  for (const [name, of] of Object.entries(BONE_OF)) {
    const parent = of === 'fore' ? `fore${name.at(-1)}` : of;
    skeleton.list.push({ name, parent, at: skeleton.list.find((b) => b.name === parent).at.clone() });
  }

  const { geometry, chunks } = assemble(frame, made, skeleton.list, plates);
  const bones = Object.fromEntries(skeleton.list.map((b) => [b.name, Object.assign(new THREE.Bone(), { name: b.name })]));
  const restAt = Object.fromEntries(skeleton.list.map((b) => [b.name, b.at]));
  for (const { name, parent, at } of skeleton.list) {
    bones[name].position.copy(at);
    if (parent) {
      bones[name].position.sub(restAt[parent]);
      bones[parent].add(bones[name]);
    }
  }
  const skin = createSkin();
  const mesh = new THREE.SkinnedMesh(geometry, skin.material);
  mesh.add(bones.body);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(skeleton.list.map((b) => bones[b.name]), skeleton.list.map(({ at }) => new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z))), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const root = new THREE.Group(); // at his feet; he looks along +z of it
  root.rotation.order = 'YXZ';
  root.scale.setScalar(scale);
  root.add(mesh);
  scene.add(root);

  // ---- What can come off: group → what hides it, and the piece that falls ----
  const parts = [];
  const addPart = (group, chunk, bone, hide) => {
    const { size, middle } = looseShape(`vorrak-${group}`, geometry, chunk, scale);
    const piece = createPiece({ shape: `vorrak-${group}`, position: middle, scale: size, color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = Math.max(size.x, size.y, size.z) * 0.3;
    piece.worn = true;
    piece.name = group;
    parts.push({ group, piece, bone, hide, offset: middle.clone().sub(restAt[bone]), isWorn: true });
  };
  for (const [name, chunk] of Object.entries(chunks)) if (name !== 'whole') addPart(name, chunk, name, name);
  for (const s of ['L', 'R']) { // the outer wing breaks at the elbow
    const side = s === 'R' ? 1 : -1;
    const index = [];
    for (let i = 0; i < made.index.length; i += 3) {
      const corners = [made.index[i], made.index[i + 1], made.index[i + 2]];
      if (corners.every((n) => made.points[n].part === 'wing' && made.points[n].side === side && made.points[n].span > 0.3)) index.push(...corners);
    }
    const whole = new THREE.BufferGeometry();
    whole.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(made.points.flatMap((p) => [p.x, p.y, p.z])), 3));
    const color = new THREE.Color();
    whole.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(made.points.flatMap((p) => color.set(COLORS[SLOTS[p.slot]]).multiplyScalar(p.shade).toArray())), 3));
    addPart(`wing${s}`, { index }, `fore${s}`, `fore${s}`);
    // (its shape is made from the body's own points, not from the drawing)
    const { size } = looseShape(`vorrak-wing${s}`, whole, { index }, scale);
    parts.at(-1).piece.scale.copy(size);
  }

  // ---- Where spells aim ----
  const bodies = ['body', 'head', 'wingL', 'wingR'].map((name) => {
    const aims = AIMS.filter(([body]) => body === name).map(([, bone, radius]) => ({ bone: bones[bone], piece: hitPiece(radius) }));
    return {
      name,
      aims,
      pieces: [...aims.map((a) => a.piece), ...(name === 'body' ? parts.map((p) => p.piece) : [])],
      reach: 14,
      middle: (out) => out.setFromMatrixPosition(aims[0].bone.matrixWorld),
    };
  });

  const moves = createVorrakMoves({ root, bones, skeleton, scale, chest: frame.chest.y });
  const magic = createVorrakMagic(scene);
  const [place, turned] = [V(), new THREE.Quaternion()];

  function follow(part) {
    const bone = bones[part.bone];
    bone.matrixWorld.decompose(place, turned, V());
    part.piece.rotation.copy(turned);
    part.piece.position.copy(part.offset).multiplyScalar(scale).applyQuaternion(turned).add(place);
  }

  function settle() {
    root.updateMatrixWorld(true);
    for (const body of bodies) for (const { bone, piece } of body.aims) piece.position.setFromMatrixPosition(bone.matrixWorld);
    for (const part of parts) if (part.isWorn) follow(part);
  }

  return {
    root,
    mesh,
    bones,
    parts,
    bodies,
    pieces: bodies.flatMap((b) => b.pieces),
    uniforms: skin.uniforms,
    scale,
    // dt: the world's; b: the rules, see dragons-boss.js
    update(dt, b) {
      moves.update(dt, b, skin.uniforms);
      for (const part of parts) {
        if (part.isWorn && part.piece.state !== 'solid') { // something has taken it off him
          part.isWorn = part.piece.worn = false;
          bones[part.hide].scale.setScalar(1e-5);
        }
      }
      parts.forEach((part) => {
        const plate = /^plate(\d+)$/.exec(part.group);
        if (plate) skin.uniforms.bare.value[plate[1]] = part.isWorn ? 0 : 1;
      });
      settle();
      magic.update(dt, b, this);
    },
    // The pieces of a group come off and fall. Returns them.
    breakOff(group, velocity, spread = 1.5) {
      const off = [];
      for (const part of parts) {
        if (part.group !== group || !part.isWorn) continue;
        follow(part);
        part.isWorn = part.piece.worn = false;
        bones[part.hide].scale.setScalar(1e-5);
        const way = V((Math.random() - 0.5) * spread, Math.random() * spread, (Math.random() - 0.5) * spread).add(velocity);
        loosen(part.piece, way);
        off.push(part.piece);
      }
      return off;
    },
    has(group) { return parts.some((p) => p.group === group && p.isWorn); },
    jointAt(name, out) {
      root.updateMatrixWorld(true);
      return out.setFromMatrixPosition((bones[name] ?? bones.body).matrixWorld);
    },
    set isVisible(on) { root.visible = on; },
    get isVisible() { return root.visible; },
    triangles: geometry.index.count / 3,
    dispose() {
      scene.remove(root);
      magic.dispose();
      geometry.dispose();
      skin.material.dispose();
    },
  };
}
