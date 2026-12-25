// Any ready animated model of the game: a file in the form of public/models/raja.bin, made by tools/make-actor.js,
// and on it a shape with soft changes of movement, colours per region, and pieces worn on bones that break off.
// The bones may be those of a person, a beast or a dragon; the first bone (parent -1) carries the whole body.
//
//   const file = await loadActor('/models/yeti.bin');
//   const shape = createActorShape(scene, file, {
//     id: 'yeti', size: 2,                       // times the size in the file
//     colors: ['#c8d6ee', '#3a4466'],            // one per colour region of the file
//     glow: [0, 0.6],                            // optional: how much each region shines by itself
//     pieces: [{ name: 'hornL', group: 'horns', bone: 'Head', geometry, color: '#eee' }],
//         // geometry: in metres (size applied), where it sits while the body stands as in the file
//   });
//   shape.update(dt, { at, facing, clip: 'walk' });   // at: the feet; facing 0 looks along -z
//   shape.breakOff('horns', velocity);                // returns the pieces that fall
//
// shape.pieces are pieces of debris.js (worn: drawn with the body until something takes them off).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece, loosen } from './debris.js';
import { loadFile, readList } from './load-file.js';
import { createPaint } from './paint.js';
import { addShape } from './shapes.js';

const UNIT = 16000; // of places in a file that does not say its own
const BLEND = 0.22; // seconds from one movement to the next
const PARTS = 40; // room for so many worn pieces
const PLAIN = '#b9a7a0'; // a region without a colour
const { clamp, lerp } = THREE.MathUtils;

export function readActor(buffer) {
  const { start, list } = readList(buffer);
  const array = (name, Type) => {
    const [at, count] = list.places[name];
    return new Type(buffer.slice(start + at, start + at + count * Type.BYTES_PER_ELEMENT));
  };
  return {
    bones: list.bones, parents: list.parents, joints: list.joints, unit: list.unit ?? UNIT,
    clips: Object.fromEntries(list.clips.map((clip) => [clip.name, clip])),
    position: array('position', Int16Array), normal: array('normal', Int8Array),
    joint: array('joints', Uint8Array), weight: array('weights', Uint8Array), region: array('region', Uint8Array),
    index: array('index', Uint16Array), turns: array('turns', Int16Array), hips: array('hips', Int16Array),
  };
}

export const loadActor = async (url) => readActor(await loadFile(url));

// The body as it stands, with a colour for each corner
function bodyGeometry(file, size, colors, glow) {
  const count = file.region.length;
  const [position, normal, color] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
  const shine = new Float32Array(count);
  const skinWeight = new Float32Array(count * 4);
  const tone = new THREE.Color();
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = (file.position[i * 3 + k] / file.unit) * size;
      normal[i * 3 + k] = file.normal[i * 3 + k] / 127;
    }
    let total = 0;
    for (let k = 0; k < 4; k++) total += file.weight[i * 4 + k];
    for (let k = 0; k < 4; k++) skinWeight[i * 4 + k] = file.weight[i * 4 + k] / total;
    const region = file.region[i];
    tone.set(colors[region] ?? PLAIN).toArray(color, i * 3);
    shine[i] = glow[region] ?? 0;
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name, array, items) => geometry.setAttribute(name, new THREE.BufferAttribute(array, items));
  set('position', position, 3);
  set('normal', normal, 3);
  set('color', color, 3);
  set('shine', shine, 1);
  set('part', new Float32Array(count), 1);
  set('skinIndex', Uint16Array.from(file.joint), 4);
  set('skinWeight', skinWeight, 4);
  geometry.setIndex(new THREE.BufferAttribute(file.index, 1));
  return geometry.toNonIndexed();
}

// A worn piece in the form of the body's geometry
function wornGeometry(piece) {
  const made = piece.geometry.index ? piece.geometry.toNonIndexed() : piece.geometry.clone();
  const count = made.attributes.position.count;
  if (!made.attributes.normal) made.computeVertexNormals();
  if (!made.attributes.color) {
    const tone = new THREE.Color(piece.color ?? PLAIN);
    made.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => tone.toArray()[i % 3]), 3));
  }
  made.setAttribute('shine', new THREE.BufferAttribute(new Float32Array(count).fill(piece.glow ?? 0), 1));
  for (const name of Object.keys(made.attributes)) if (!['position', 'normal', 'color', 'shine'].includes(name)) made.deleteAttribute(name);
  return made;
}

// It hangs wholly on its own bone, which follows one of the body.
function hung(geometry, bone, part) {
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
  made.deleteAttribute('shine');
  addShape(name, () => made.clone());
  return { size, middle };
}

// Toon paint as all of the world, with a thin rim of light and ice.
function actorPaint(rim) {
  const uniforms = { frost: { value: new Float32Array(PARTS) }, rim: { value: new THREE.Color(rim) }, flash: { value: new THREE.Color(0) } };
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float shine;
        attribute float part;
        uniform float frost[${PARTS}];
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShine = shine;
        vFrost = frost[int(part + 0.5)];`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 rim;
        uniform vec3 flash;
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96), vFrost * 0.85);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (vShine + 0.08) + rim * edge + flash;`);
  };
  material.customProgramCacheKey = () => 'actor';
  return { material, uniforms };
}

let made = 0; // for shape names that no two actors share

// scene: a three.js scene. file: see readActor.
export function createActorShape(scene, file, { id = `actor${made++}`, size = 1, colors = [], glow = [], pieces = [], rim = '#1a2038', blend: blendTime = BLEND } = {}) {
  if (pieces.length >= PARTS) throw new Error(`${id}: at most ${PARTS - 1} pieces`);
  const joints = Object.fromEntries(file.bones.map((name, i) => [name, new THREE.Vector3(...file.joints[i]).multiplyScalar(size)]));
  const bones = file.bones.map((name, i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(joints[name]);
    if (file.parents[i] >= 0) bone.position.sub(joints[file.bones[file.parents[i]]]);
    return bone;
  });
  const roots = bones.filter((_, i) => file.parents[i] < 0);
  bones.forEach((bone, i) => { if (file.parents[i] >= 0) bones[file.parents[i]].add(bone); });
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  const inverse = (name) => new THREE.Matrix4().makeTranslation(-joints[name].x, -joints[name].y, -joints[name].z);

  const body = bodyGeometry(file, size, colors, glow);
  body.computeBoundingBox();
  const height = body.boundingBox.max.y - body.boundingBox.min.y;
  const geometries = [body];
  const parts = pieces.map((part, i) => {
    const bone = new THREE.Bone();
    bone.name = part.name;
    if (!by[part.bone]) throw new Error(`${id}: no bone ${part.bone}`);
    by[part.bone].add(bone);
    const geometry = wornGeometry(part);
    geometries.push(hung(geometry, bones.length + i, i + 1));
    const shape = `${id}-${part.name}`;
    const { size: scale, middle } = shapeOf(shape, geometry);
    const piece = createPiece({ shape, position: middle, scale, color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = Math.max(scale.x, scale.y, scale.z) * 0.32;
    piece.worn = true; // drawn with the body, not by itself
    piece.name = part.name;
    return { name: part.name, group: part.group ?? part.name, bone: part.bone, own: bone, piece, offset: middle.clone().sub(joints[part.bone]), isWorn: true };
  });
  const allBones = [...bones, ...parts.map((p) => p.own)];
  const paint = actorPaint(rim);
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geometries), paint.material);
  mesh.add(...roots);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(allBones, [...file.bones.map(inverse), ...parts.map((part) => inverse(part.bone))]), new THREE.Matrix4());
  // Wide enough for every movement, so that what is behind the camera is not drawn
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), height * 1.3);
  mesh.castShadow = true;

  const root = new THREE.Group(); // at the feet; the body looks along +z of it
  root.add(mesh);
  scene.add(root);

  const wide = file.bones.length * 4;
  const [q0, q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const createPose = () => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: file.bones.map(() => new THREE.Vector3()) });
  const names = Object.keys(file.clips);
  const [wanted, left, shown] = [createPose(), createPose(), createPose()]; // left: of the movement that is being left
  const hips = new THREE.Vector3();
  const [hipsLeft, hipsShown] = [new THREE.Vector3(), new THREE.Vector3()];
  let clipNow = null;
  let blend = 1;
  let own = 0; // seconds in the movement, when the caller does not say

  function readPose(name, time, loops) {
    const { first, count, long } = file.clips[name];
    const at = (loops ? (((time / long) % 1) + 1) % 1 : clamp(time / long, 0, 1)) * count;
    const i = Math.min(count - 1, Math.floor(at));
    const share = at - i;
    const { turns } = file;
    for (let b = 0; b < file.bones.length; b++) {
      const [a, c] = [(first + i) * wide + b * 4, (first + i + 1) * wide + b * 4];
      q0.set(turns[a], turns[a + 1], turns[a + 2], turns[a + 3]).normalize();
      q1.set(turns[c], turns[c + 1], turns[c + 2], turns[c + 3]).normalize();
      wanted.turns[b].slerpQuaternions(q0, q1, share);
    }
    const [a, c] = [(first + i) * 3, (first + i + 1) * 3];
    const h = file.hips;
    hips.set(lerp(h[a], h[c], share), lerp(h[a + 1], h[c + 1], share), lerp(h[a + 2], h[c + 2], share)).multiplyScalar(size / file.unit);
  }

  const [place, scale] = [new THREE.Vector3(), new THREE.Vector3()];
  function follow(part) {
    by[part.bone].matrixWorld.decompose(place, part.piece.rotation, scale);
    part.piece.position.copy(part.offset).applyMatrix4(by[part.bone].matrixWorld);
  }
  function drop(part) {
    part.isWorn = part.piece.worn = false;
    part.own.scale.setScalar(1e-5);
    part.piece.changed = true;
  }

  return {
    root, mesh, joints, parts, height, bones: by, clips: file.clips,
    pieces: parts.map((p) => p.piece),
    get clip() { return clipNow; },

    // at: the feet. facing: as of creatures, 0 looks along -z. time: seconds into the movement (left out: it runs by itself)
    update(dt, { at, facing = 0, clip = 'idle', time, loops = true, lean = 0, roll = 0, pace = 1 }) {
      if (!file.clips[clip]) clip = names.includes('idle') ? 'idle' : names[0];
      if (clip !== clipNow) {
        for (let b = 0; b < left.turns.length; b++) left.turns[b].copy(shown.turns[b]);
        hipsLeft.copy(hipsShown);
        blend = clipNow === null ? 1 : 0;
        clipNow = clip;
        own = 0;
      }
      own += dt * pace;
      blend = Math.min(1, blend + dt / blendTime);
      readPose(clip, time ?? own, loops);
      bones.forEach((bone, b) => {
        shown.turns[b].slerpQuaternions(left.turns[b], wanted.turns[b], blend);
        bone.quaternion.copy(shown.turns[b]);
      });
      hipsShown.lerpVectors(hipsLeft, hips, blend);
      for (const bone of roots) bone.position.copy(joints[bone.name]).add(hipsShown);
      root.position.copy(at);
      root.rotation.set(lean, facing + Math.PI, roll, 'YXZ');
      root.updateMatrixWorld(true);
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (!part.isWorn) continue;
        if (part.piece.state !== 'solid') { drop(part); continue; } // something has taken it off
        follow(part);
        paint.uniforms.frost.value[i + 1] = part.piece.frost;
      }
    },

    has: (group) => parts.some((p) => p.group === group && p.isWorn),

    // The pieces of a group come off and fall. Returns them.
    breakOff(group, velocity, spread = 1.5) {
      const off = [];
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
    // share: 0 to 1 of ice over the body itself
    set frost(share) { paint.uniforms.frost.value[0] = share; },
    // A colour added to the whole body, for a hit or a warning. '#000' is none.
    flash(color) { paint.uniforms.flash.value.set(color); },

    set isVisible(value) { root.visible = value; },
    get isVisible() { return root.visible; },

    dispose() {
      scene.remove(root);
      mesh.geometry.dispose();
      mesh.skeleton.dispose();
      paint.material.dispose();
    },
  };
}
