// The body of the Demon Raja: the free body and movements of public/models/raja.bin, the armour of raja-armour.js
// on top, his cloak and tabard that swing, wings of black fire, and the fire of his sword.
// The armour is one drawing with the body; a piece that breaks off becomes a piece like those of a house, see debris.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece, loosen } from './debris.js';
import { chance } from './noise.js';
import { createPaint } from './paint.js';
import { armour, swordLine } from './raja-armour.js';
import { addShape } from './shapes.js';

export const SIZE = 1.66; // of the model in the file, so that he is 3 m to the crown of his head
const BLEND = 0.22; // seconds from one movement to the next
const PARTS = 40; // room for so many pieces of armour
const SKIN = ['#9d8794', '#191420', '#120e16', '#0c060a']; // skin, under-suit, hair, eyes
const SUIT_CRACKS = 0.55;
const RED_CLOTH = '#86182c';
const { clamp, lerp } = THREE.MathUtils;

// ---- The file: how long the head is, the head as JSON, then numbers. ----
export function readRaja(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long)));
  const from = 4 + long;
  const array = (name, Type) => {
    const [at, count] = head.places[name];
    return new Type(buffer.slice(from + at, from + at + count * Type.BYTES_PER_ELEMENT));
  };
  return {
    bones: head.bones, parents: head.parents, joints: head.joints,
    clips: Object.fromEntries(head.clips.map((clip) => [clip.name, clip])),
    position: array('position', Int16Array), normal: array('normal', Int8Array),
    joint: array('joints', Uint8Array), weight: array('weights', Uint8Array), region: array('region', Uint8Array),
    index: array('index', Uint16Array), turns: array('turns', Int16Array), hips: array('hips', Int16Array),
  };
}

// He is broader than the man in the file: his chest wider, his shoulders further out, his limbs stronger.
function widen([x, y, z], bone, out) {
  const s = bone.endsWith('_l') ? 1 : -1;
  if (/pelvis|spine/.test(bone)) return out.set(x * 1.22, y, z * 1.2 + 0.004);
  if (/neck/.test(bone)) return out.set(x * 1.2, y, z * 1.12);
  if (/clavicle/.test(bone)) return out.set(x * 1.2 + s * 0.03, y, z * 1.15);
  if (/upperarm|lowerarm|hand/.test(bone)) return out.set(x + s * 0.075, 1.455 + (y - 1.455) * 1.2, -0.065 + (z + 0.065) * 1.2);
  if (/thigh|calf|foot|ball/.test(bone)) return out.set(x + s * 0.028, y, z * 1.08);
  return out.set(x, y, z); // his head
}

// Places of the bones in metres, as he stands with his arms out
export function jointsOf(file) {
  return Object.fromEntries(file.bones.map((name, i) => [name, widen(file.joints[i], name, new THREE.Vector3()).multiplyScalar(SIZE)]));
}

// The body as it stands, with a colour for each corner
function bodyGeometry(file) {
  const count = file.region.length;
  const [position, normal, color, crack] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const [at, one, sum] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tones = SKIN.map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    at.set(file.position[i * 3], file.position[i * 3 + 1], file.position[i * 3 + 2]).divideScalar(16000);
    sum.set(0, 0, 0);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const weight = file.weight[i * 4 + k] / 255;
      skinIndex[i * 4 + k] = file.joint[i * 4 + k];
      skinWeight[i * 4 + k] = weight;
      if (weight === 0) continue;
      sum.addScaledVector(widen(at.toArray(), file.bones[file.joint[i * 4 + k]], one), weight);
      total += weight;
    }
    for (let k = 0; k < 4; k++) skinWeight[i * 4 + k] /= total;
    sum.multiplyScalar(SIZE / total).toArray(position, i * 3);
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = file.normal[i * 3 + k] / 127;
    const region = file.region[i];
    tones[region].toArray(color, i * 3);
    crack[i] = region === 1 ? SUIT_CRACKS : 0;
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
  set('position', position, 3);
  set('normal', normal, 3);
  set('color', color, 3);
  set('crack', crack, 1);
  set('shine', new Float32Array(count), 1);
  set('part', new Float32Array(count), 1);
  set('skinIndex', skinIndex, 4);
  set('skinWeight', skinWeight, 4);
  geometry.setIndex(new THREE.BufferAttribute(file.index, 1));
  return geometry.toNonIndexed();
}

// A piece of armour hangs wholly on its own bone, which follows one of the body.
function partGeometry(geometry, bone, part) {
  const made = geometry.clone();
  const count = made.attributes.position.count;
  const index = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    index[i * 4] = bone;
    weight[i * 4] = 1;
  }
  made.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  made.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count).fill(part), 1));
  return made;
}

// Toon paint as all of the world, with cracks of light, a faint purple rim, and ice.
function createArmourPaint() {
  const uniforms = {
    cracks: { value: 1 }, rajaClock: { value: 0 }, rim: { value: 1 }, fade: { value: 0 },
    frost: { value: new Float32Array(PARTS) },
  };
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float crack;
        attribute float shine;
        attribute float part;
        uniform float frost[${PARTS}];
        varying vec3 atRest;
        varying float vCrack;
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        atRest = position;
        vCrack = crack;
        vShine = shine;
        vFrost = frost[int(part + 0.5)];`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float cracks;
        uniform float rajaClock;
        uniform float rim;
        uniform float fade;
        varying vec3 atRest;
        varying float vCrack;
        varying float vShine;
        varying float vFrost;
        float rajaDice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float rajaNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(rajaDice(i), rajaDice(i + vec3(1, 0, 0)), f.x), mix(rajaDice(i + vec3(0, 1, 0)), rajaDice(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(rajaDice(i + vec3(0, 0, 1)), rajaDice(i + vec3(1, 0, 1)), f.x), mix(rajaDice(i + vec3(0, 1, 1)), rajaDice(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96), vFrost * 0.85);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float line = abs(rajaNoise(atRest * 5.0) - 0.5) + 0.18 * abs(rajaNoise(atRest * 19.0) - 0.5);
        float where = smoothstep(0.44, 0.66, rajaNoise(atRest * 2.1 + 7.0));
        float beat = 0.75 + 0.25 * sin(rajaClock * 2.2 - atRest.y * 4.0);
        float crackle = smoothstep(0.04, 0.012, line) * where * vCrack * cracks * beat;
        totalEmissiveRadiance += vec3(0.5, 0.11, 1.0) * crackle * 1.9 + diffuseColor.rgb * vShine;
        // A thin purple light along his edges, so that he stands out from the dark
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += vec3(0.16, 0.07, 0.34) * edge * rim + diffuseColor.rgb * 0.1;
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.3, 0.8, 2.2), fade);`);
  };
  material.customProgramCacheKey = () => 'raja';
  return { material, uniforms };
}

// Black fire with a purple heart, drawn on flat sheets. kind: how its edge runs, over u from the root to the tip and v from below to above.
function createFlame(kind) {
  const uniforms = { rajaClock: { value: 0 }, share: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float rajaClock;
      uniform float share;
      varying vec2 at;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float t = rajaClock;
        float lick = noise(vec2(at.x * 7.0 - t * 1.4, at.y * 5.0 - t * 2.6)) * 0.65 + noise(vec2(at.x * 17.0 - t * 2.0, at.y * 13.0 - t * 4.5)) * 0.35;
        float inside;
        ${kind === 'wing' ? `
        // long at the top, and below it feathers of flame that hang down
        float top = 0.52 + 0.46 * sin(min(1.0, at.x * 1.25) * 1.9) - 0.28 * at.x * at.x;
        float feather = abs(fract(at.x * 5.5) - 0.5) * 2.0;
        float bottom = 0.34 - 0.34 * sin(at.x * 3.14) + 0.3 * feather * smoothstep(0.1, 0.4, at.x) + 0.34 * at.x * at.x;
        inside = min(top - at.y, at.y - bottom) + (lick - 0.55) * 0.24;
        inside = min(inside, (1.0 - at.x + (lick - 0.6) * 0.3));` : `
        // a blade of fire: at.x runs along the sword
        inside = 0.5 - abs(at.y - 0.5) - 0.42 + (lick - 0.55) * 0.55 - 0.25 * smoothstep(0.8, 1.0, at.x) - 0.3 * smoothstep(0.12, 0.0, at.x);`}
        inside += (share - 1.0) * 0.6;
        if (inside <= 0.0) discard;
        vec3 color = ${kind === 'wing' ? `inside < 0.018 ? vec3(1.1, 0.3, 2.1) : inside < 0.075 ? vec3(0.22, 0.02, 0.45) : mix(vec3(0.015, 0.0, 0.035), vec3(0.14, 0.02, 0.26), smoothstep(0.55, 0.8, lick))` : `inside < 0.05 ? vec3(0.45, 0.08, 0.85) : vec3(1.5, 0.6, 2.6)`};
        gl_FragColor = vec4(color, ${kind === 'wing' ? 'smoothstep(0.0, 0.025, inside) * 0.95' : '0.5 * smoothstep(0.0, 0.06, inside)'});
      }`,
  });
  return { material, uniforms };
}

// ---- Cloth that swings: points that fall and hang on each other. ----
// across x down points. anchor(u) gives the upper edge in the space of a bone; wide and long: metres at the bottom.
// behind: -1 stays behind him, +1 in front.
// round: it goes all the way round him: [wide, deep] half axes that it never comes inside. plates: rows of black iron on it.
function createCloth({ across, down, anchor, wide, long, color, behind, torn = 0, seed = 1, round = null, plates = false }) {
  const count = across * down;
  const places = new Float32Array(count * 3);
  const before = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const tops = Array.from({ length: across }, (_, i) => anchor(i / (across - 1)));
  const upper = round ? tops.slice(1).reduce((sum, p, i) => sum + p.distanceTo(tops[i]), 0) : tops.at(-1).distanceTo(tops[0]);
  const spans = Array.from({ length: down }, (_, j) => lerp(upper, wide, (j / (down - 1)) ** 0.7) / (across - 1));
  const tone = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / across) / (down - 1);
    tone.set(color).multiplyScalar(row > 0.85 ? 0.45 : 1 - 0.35 * chance(i % across, 3, seed));
    if (plates && (i % across) % 4 < 3 && row < 0.85) tone.set(Math.floor(i / across) % 2 ? '#241f30' : '#383047');
    tone.toArray(colors, i * 3);
  }
  const index = [];
  for (let j = 0; j < down - 1; j++) for (let i = 0; i < across - 1; i++) {
    const a = j * across + i;
    const isTorn = j >= down - 1 - Math.floor(torn * chance(i, 1, seed) * 3) || (j > down / 2 && chance(i * 7, j, seed + 2) < torn * 0.08);
    if (!isTorn) index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const material = createPaint({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2a0410' });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const step = long / (down - 1);
  const [at, local] = [new THREE.Vector3(), new THREE.Vector3()];
  let isHung = false;
  let time = 0;

  const get = (i, v) => v.set(places[i * 3], places[i * 3 + 1], places[i * 3 + 2]);
  const put = (i, v) => v.toArray(places, i * 3);
  const other = new THREE.Vector3();
  function hold(i, target, length, share) { // keeps two points at their distance
    get(i, at);
    get(target, other);
    const way = at.sub(other);
    const far = way.length() || 1e-4;
    const off = ((far - length) / far) * share;
    places[i * 3] -= way.x * off;
    places[i * 3 + 1] -= way.y * off;
    places[i * 3 + 2] -= way.z * off;
    if (target >= across && share < 1) {
      places[target * 3] += way.x * off;
      places[target * 3 + 1] += way.y * off;
      places[target * 3 + 2] += way.z * off;
    }
  }

  return {
    mesh,
    // bone: the matrix of the bone it hangs on. body: { at, yaw, floor }: where he stands
    update(dt, bone, body, { wind = 0.5, lift = 0 } = {}) {
      time += dt;
      const [sin, cos] = [Math.sin(body.yaw), Math.cos(body.yaw)];
      for (let i = 0; i < across; i++) put(i, at.copy(tops[i]).applyMatrix4(bone));
      if (!isHung || get(across * (down - 1), at).distanceToSquared(get(0, other)) > (long * 2) ** 2) {
        for (let j = 1; j < down; j++) for (let i = 0; i < across; i++) {
          get(i, at);
          if (round) {
            at.x += (at.x - body.at.x) * 0.07 * j;
            at.z += (at.z - body.at.z) * 0.07 * j;
          } else {
            at.x += behind * sin * 0.03 * j;
            at.z += behind * cos * 0.03 * j;
          }
          at.y -= j * step;
          put(j * across + i, at);
        }
        before.set(places);
        isHung = true;
      }
      const t = Math.min(dt, 1 / 30);
      if (t <= 0) return;
      for (let i = across; i < count; i++) {
        const j = Math.floor(i / across);
        const sway = Math.sin(time * 2.3 + i * 0.9 + j * 0.5) * wind;
        for (let k = 0; k < 3; k++) {
          const n = i * 3 + k;
          const speed = (places[n] - before[n]) * 0.95;
          before[n] = places[n];
          places[n] += speed;
        }
        places[i * 3 + 1] -= (9 - lift * 10) * t * t;
        places[i * 3] += behind * (sin * (1 + sway) + cos * sway * 0.5) * t * t * (0.8 + lift * 8);
        places[i * 3 + 2] += behind * (cos * (1 + sway) - sin * sway * 0.5) * t * t * (0.8 + lift * 8);
      }
      for (let round = 0; round < 3; round++) {
        for (let j = 1; j < down; j++) {
          for (let i = 0; i < across; i++) hold(j * across + i, (j - 1) * across + i, step, 1);
          for (let i = 1; i < across; i++) hold(j * across + i, j * across + i - 1, spans[j], 0.4);
        }
      }
      // Never into him, and never into the floor
      for (let i = across; i < count; i++) {
        get(i, at);
        local.set(at.x - body.at.x, at.y, at.z - body.at.z);
        const side = local.x * cos - local.z * sin;
        const ahead = local.x * sin + local.z * cos;
        const high = at.y - body.floor;
        const least = behind < 0 ? (high > 1.9 ? 0.4 : 0.44) : high > 1.2 ? 0.27 : 0.3;
        if (round) {
          const inside = Math.hypot(side / round[0], ahead / round[1]);
          if (inside < 1 && inside > 0.01) {
            const out = 1 / inside - 1;
            at.x += (side * cos + ahead * sin) * out;
            at.z += (ahead * cos - side * sin) * out;
          }
        } else if (Math.abs(side) < 0.6 && ahead * behind < least) {
          const push = (least - ahead * behind) * behind;
          at.x += sin * push;
          at.z += cos * push;
        }
        if (at.y < body.floor + 0.04) at.y = body.floor + 0.04;
        put(i, at);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
    reset() { isHung = false; },
  };
}

// The same geometry as a shape of debris.js: in a box of one metre, round its middle
function shapeOf(name, geometry) {
  const made = geometry.clone();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(new THREE.Vector3()).max(new THREE.Vector3(0.02, 0.02, 0.02));
  const middle = made.boundingBox.getCenter(new THREE.Vector3());
  const { normal, color, shine } = made.attributes;
  const n = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) { // the piece is scaled back to its size, and these with it
    n.fromBufferAttribute(normal, i).multiply(size).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    const glow = 1 + shine.getX(i);
    color.setXYZ(i, color.getX(i) * glow, color.getY(i) * glow, color.getZ(i) * glow);
  }
  made.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  made.deleteAttribute('crack');
  made.deleteAttribute('shine');
  addShape(name, () => made.clone());
  return { size, middle };
}

// scene: a three.js scene. file: see readRaja.
export function createRajaShape(scene, file) {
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
  const inverse = (name) => new THREE.Matrix4().makeTranslation(-joints[name].x, -joints[name].y, -joints[name].z);
  const inverses = file.bones.map(inverse);

  const list = armour(joints);
  const geometries = [bodyGeometry(file)];
  const parts = list.map((part, i) => {
    const bone = new THREE.Bone();
    bone.name = part.name;
    by[part.bone].add(bone);
    geometries.push(partGeometry(part.geometry, bones.length + i, i + 1));
    const { size, middle } = shapeOf(`raja-${part.name}`, part.geometry);
    const piece = createPiece({ shape: `raja-${part.name}`, position: middle, scale: size, color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = Math.max(size.x, size.y, size.z) * 0.32;
    piece.worn = true; // drawn with him, not by itself
    piece.name = part.name;
    return { ...part, bone_: bone, piece, offset: middle.clone().sub(joints[part.bone]), middle, size, isWorn: true };
  });
  const allBones = [...bones, ...parts.map((p) => p.bone_)];
  const paint = createArmourPaint();
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geometries), paint.material);
  mesh.add(by.pelvis);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(allBones, [...inverses, ...list.map((part) => inverses[file.bones.indexOf(part.bone)])]), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = true;

  const root = new THREE.Group(); // at his feet; he looks along +z of it
  root.add(mesh);
  scene.add(root);

  // The fire along his sword
  const bladeFlame = createFlame('blade');
  const [tip0, tip1] = swordLine(joints);
  const flame = new THREE.Group();
  const sheet = new THREE.PlaneGeometry(tip1.z - tip0.z, 0.5).rotateY(-Math.PI / 2); // u runs along +z
  for (const turn of [0, Math.PI / 2]) {
    const one = new THREE.Mesh(sheet, bladeFlame.material);
    one.rotation.z = turn;
    flame.add(one);
  }
  flame.position.copy(tip0).add(tip1).multiplyScalar(0.5).sub(joints.hand_r);
  by.hand_r.add(flame);
  const flameAt = flame.position.z;

  // Wings of black fire
  const wingFlame = createFlame('wing');
  const wings = [-1, 1].map((s) => {
    const sheet = new THREE.PlaneGeometry(3.4, 2.9).translate(1.7, 0, 0);
    if (s < 0) sheet.scale(-1, 1, 1); // u still runs from the root outwards
    const wing = new THREE.Mesh(sheet, wingFlame.material);
    wing.frustumCulled = false;
    root.add(wing); // they stay upright, however he bends
    wing.visible = false;
    return wing;
  });

  const cy = joints.spine_03.y;
  const local = (x, y, z, bone) => new THREE.Vector3(x, y, z).sub(joints[bone]);
  const cloak = createCloth({ across: 13, down: 11, wide: 2.5, long: 2.4, color: RED_CLOTH, behind: -1, torn: 1,
    anchor: (u) => local(lerp(-0.74, 0.74, u), cy + 0.3 - 0.06 * (2 * u - 1) ** 2, -0.34 + 0.14 * (2 * u - 1) ** 2, 'spine_03') });
  const tabard = createCloth({ across: 4, down: 7, wide: 0.5, long: 1.05, color: RED_CLOTH, behind: 1, torn: 0.6, seed: 7,
    anchor: (u) => local(lerp(-0.17, 0.17, u), joints.pelvis.y + 0.02, 0.24, 'pelvis') });
  const skirt = createCloth({ across: 29, down: 8, wide: 4.3, long: 1.3, color: RED_CLOTH, behind: 0, torn: 0.35, seed: 11, round: [0.52, 0.4], plates: true,
    anchor: (u) => local(Math.sin(u * Math.PI * 2) * 0.37, joints.pelvis.y + 0.06, Math.cos(u * Math.PI * 2) * 0.28, 'pelvis') });
  scene.add(cloak.mesh, tabard.mesh, skirt.mesh);

  // ---- Movement ----
  const wide = file.bones.length * 4;
  const [q0, q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const createPose = () => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: new THREE.Vector3() });
  function readPose(name, time, loops, pose) {
    const { first, count, long } = file.clips[name];
    const at = (loops ? (((time / long) % 1) + 1) % 1 : clamp(time / long, 0, 1)) * count;
    const i = Math.min(count - 1, Math.floor(at));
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
  const wanted = createPose();
  const left = createPose(); // the movement that is being left
  const shown = createPose();
  let clipNow = null;
  let blend = 1;
  let clock = 0;
  let form = 1;
  let wingShare = 0;

  const boneWorld = new THREE.Matrix4();
  const [place, spin, scale] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];

  function follow(part) {
    const bone = by[part.bone];
    part.piece.position.copy(part.offset).applyMatrix4(bone.matrixWorld);
    bone.matrixWorld.decompose(place, part.piece.rotation, scale);
  }

  return {
    root, mesh, joints, parts, bones: by, cloak, skirt, tabard, wings, flame,
    pieces: parts.map((p) => p.piece),
    paint: paint.uniforms,
    get form() { return form; },
    // How much of his sword is left, for the fire along it
    set swordShare(share) { flame.scale.z = share; flame.position.z = flameAt - (1 - share) * (tip1.z - tip0.z) / 2; },
    get clip() { return clipNow; },

    // at: his feet. facing: as of creatures, 0 looks along -z. clip, time (in it, seconds), loops
    update(dt, { at, facing = 0, floor = at.y, clip = 'idle', time = 0, loops = true, lean = 0, wind = 0.6, lift = 0 }) {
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
      root.position.copy(at);
      const yaw = facing + Math.PI;
      root.rotation.set(lean, yaw, 0, 'YXZ');
      root.updateMatrixWorld(true);
      for (const part of parts) {
        if (!part.isWorn) continue;
        if (part.piece.state !== 'solid') { // something has taken it off him
          part.isWorn = part.piece.worn = false;
          part.bone_.scale.setScalar(1e-5);
          part.piece.changed = true;
          continue;
        }
        follow(part);
        paint.uniforms.frost.value[parts.indexOf(part) + 1] = part.piece.frost;
      }
      paint.uniforms.rajaClock.value = bladeFlame.uniforms.rajaClock.value = wingFlame.uniforms.rajaClock.value = clock;
      wingShare += ((form === 2 ? 1 : 0) - wingShare) * (1 - Math.exp(-dt * 2.5));
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1;
        wing.visible = root.visible && wingShare > 0.02;
        wing.rotation.set(0.12, s * (0.42 + 0.22 * Math.sin(clock * 2.6)), s * 0.1, 'YZX');
        wing.scale.setScalar(0.3 + 0.7 * wingShare);
        root.worldToLocal(wing.position.setFromMatrixPosition(by.spine_03.matrixWorld)).add(place.set(s * 0.22, 0.12, -0.5));
      });
      wingFlame.uniforms.share.value = wingShare;
      const sword = parts.find((p) => p.name === 'blade');
      flame.visible = sword.isWorn;
      const body = { at, yaw, floor };
      boneWorld.copy(by.spine_03.matrixWorld);
      cloak.mesh.visible = tabard.mesh.visible = skirt.mesh.visible = root.visible;
      skirt.update(dt, by.pelvis.matrixWorld, body, { wind: 0, lift: lift * 0.25 });
      cloak.update(dt, boneWorld, body, { wind, lift });
      tabard.update(dt, by.pelvis.matrixWorld, body, { wind: wind * 0.4, lift: lift * 0.4 });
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
        part.bone_.scale.setScalar(1e-5);
        part.piece.changed = true;
        place.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
        loosen(part.piece, place);
        off.push(part.piece);
      }
      return off;
    },

    // 2: wings of fire stand behind him, and the cracks burn brighter.
    setForm(next) {
      form = next;
      paint.uniforms.cracks.value = next === 2 ? 2 : 1;
      paint.uniforms.rim.value = next === 2 ? 1.6 : 1;
    },

    // The two ends of his blade in the world
    swordAt(from, to) {
      const [a, b] = swordLine(joints);
      from.copy(a).sub(joints.hand_r).applyMatrix4(by.hand_r.matrixWorld);
      to.copy(b).sub(joints.hand_r).applyMatrix4(by.hand_r.matrixWorld);
    },
    jointAt: (name, out) => out.setFromMatrixPosition(by[name].matrixWorld),

    set isVisible(value) {
      root.visible = value;
      if (!value) cloak.mesh.visible = tabard.mesh.visible = skirt.mesh.visible = false;
    },
    get isVisible() { return root.visible; },

    dispose() {
      scene.remove(root, cloak.mesh, tabard.mesh, skirt.mesh);
      mesh.geometry.dispose();
    },
  };
}

export async function loadRaja(url = '/models/raja.bin') {
  const answer = await fetch(url);
  return readRaja(await answer.arrayBuffer());
}
