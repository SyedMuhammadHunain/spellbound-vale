// The body of the Demon Rani, 90 times as large as a human: the free body and movements of public/models/rani.bin,
// painted and lit by rani-paint.js, dressed by rani-armour.js, with the hair and cloak of rani-cloth.js, living
// eyes that look at the witch, and the diamond before her forehead. Her hands are moved by code to where the
// fight wants them; the rest breathes as the movements say.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPiece, loosen } from './debris.js';
import { chance } from './noise.js';
import { readRaja } from './raja-shape.js';
import { armour, GEM, stone, STUFF } from './rani-armour.js';
import { cloth, createClothPaint, createHairPaint, createPuffs, locks, scalp, waistClouds } from './rani-cloth.js';
import { createEyePaint, createLight, createPaint, MOODS, PARTS } from './rani-paint.js';
import { addShape } from './shapes.js';

export const SCALE = 90; // times a human
export const SHOULDERS = 20; // metres above the floor of her island
export const ORIGIN_DOWN = SHOULDERS - 1.418 * SCALE; // where her feet would be
const BLEND = 0.4; // seconds
const EYE = { x: 0.0348, y: 1.6565, z: 0.0562, r: 0.0188 };
const LID = { open: -0.5, proud: -0.34, shut: 0.55 }; // radians
const SHARDS = 11; // of the broken crown
// Where her hands rest, on the rim of the island: metres from her middle, in the world
export const REST_HAND = { x: 27, up: 1.2, ahead: 30 };
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function readRani(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long)));
  const [at, count] = head.places.far;
  const from = 4 + long + at;
  return { ...readRaja(buffer), far: new Uint16Array(buffer.slice(from, from + count * 2)) };
}
export async function loadRani(url = '/models/rani.bin') {
  const answer = await fetch(url);
  return readRani(await answer.arrayBuffer());
}

// ---- The body as it stands ----
const REGIONS = [STUFF.skin, STUFF.suit, STUFF.lash, STUFF.skin, STUFF.skin, STUFF.skin];
export function bodyGeometry(file) {
  const count = file.region.length;
  const [position, normal, matter, weight] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count), new Float32Array(count * 4)];
  const skinIndex = new Uint16Array(count * 4);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = file.position[i * 3 + k] / 16000;
      normal[i * 3 + k] = file.normal[i * 3 + k] / 127;
    }
    let total = 0;
    for (let k = 0; k < 4; k++) total += file.weight[i * 4 + k];
    for (let k = 0; k < 4; k++) {
      skinIndex[i * 4 + k] = file.joint[i * 4 + k];
      weight[i * 4 + k] = file.weight[i * 4 + k] / total;
    }
    matter[i] = REGIONS[file.region[i]];
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
  set('position', position, 3);
  set('normal', normal, 3);
  set('matter', matter, 1);
  set('crack', new Float32Array(count), 1);
  set('part', new Float32Array(count), 1);
  set('skinIndex', skinIndex, 4);
  set('skinWeight', weight, 4);
  geometry.setIndex(new THREE.BufferAttribute(Uint16Array.from(file.index), 1));
  return geometry;
}

// Hangs a geometry on bones: weigh(y) gives [bone, share, other bone]
function bound(geometry, weigh) {
  const { position } = geometry.attributes;
  const index = new Uint16Array(position.count * 4);
  const weight = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const [a, share, b = 0] = weigh(position.getY(i));
    index.set([a, b], i * 4);
    weight.set([share, 1 - share], i * 4);
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  return geometry;
}
function indexed(geometry) {
  geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
  return geometry;
}

// The same geometry as a shape of debris.js: in a box of one metre, round its middle
const TONES = ['#8c1020', '#241018', '#240610', '#1b151f', '#c8912f', '#ff1a22', '#3a1a1c', '#4c0814', '#0c0208', '#3a0620'];
function shapeOf(name, geometry) {
  const made = geometry.clone();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(V()).max(V(0.008, 0.008, 0.008));
  const middle = made.boundingBox.getCenter(V());
  const { normal, matter } = made.attributes;
  const color = new Float32Array(matter.count * 3);
  const [n, tone] = [V(), new THREE.Color()];
  for (let i = 0; i < matter.count; i++) { // the piece is scaled back to its size, and the normals with it
    n.fromBufferAttribute(normal, i).multiply(size).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    tone.set(TONES[matter.getX(i)]).toArray(color, i * 3);
  }
  made.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  made.setAttribute('color', new THREE.BufferAttribute(color, 3));
  made.deleteAttribute('matter');
  made.deleteAttribute('crack');
  addShape(name, () => made.clone());
  return { size, middle };
}

// The soft light round the diamond
function createHalo(light) {
  const material = new THREE.ShaderMaterial({
    uniforms: { raniClock: light.raniClock, share: { value: 0.6 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 at;
      void main() {
        at = position.xy;
        vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        seen.xy += position.xy * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform float raniClock;
      uniform float share;
      varying vec2 at;
      void main() {
        float r = length(at);
        float rays = pow(abs(cos(atan(at.y, at.x) * 2.0)), 40.0) * smoothstep(1.0, 0.0, r);
        float glow = pow(max(0.0, 1.0 - r), 3.0) + rays * 0.5;
        gl_FragColor = vec4(vec3(1.0, 0.1, 0.08) * glow * share * (0.9 + 0.1 * sin(raniClock * 1.7)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return mesh;
}

// scene: a three.js scene. file: see readRani.
export function createRaniShape(scene, file) {
  const joints = Object.fromEntries(file.bones.map((name, i) => [name, V(...file.joints[i])]));
  const bones = file.bones.map((name, i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(joints[name]);
    if (file.parents[i] >= 0) bone.position.sub(joints[file.bones[file.parents[i]]]);
    return bone;
  });
  bones.forEach((bone, i) => { if (file.parents[i] >= 0) bones[file.parents[i]].add(bone); });
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  const number = (name) => file.bones.indexOf(name);
  const inverse = (name) => new THREE.Matrix4().makeTranslation(-joints[name].x, -joints[name].y, -joints[name].z);
  const light = createLight();

  const root = new THREE.Group(); // where her feet would be; she looks along +z of it
  root.scale.setScalar(SCALE);
  scene.add(root);

  // ---- Body and armour, one drawing ----
  const list = armour(joints);
  const geometries = [bodyGeometry(file)];
  const parts = list.map((part, i) => {
    const bone = new THREE.Bone();
    bone.name = part.name;
    by[part.bone].add(bone);
    const made = indexed(part.geometry.clone());
    bound(made, () => [bones.length + i, 1]);
    made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(made.attributes.position.count).fill(i + 1), 1));
    geometries.push(made);
    const { size, middle } = shapeOf(`rani-${part.name}`, part.geometry);
    const piece = createPiece({ shape: `rani-${part.name}`, position: middle.clone().multiplyScalar(SCALE), scale: size.clone().multiplyScalar(SCALE), color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = Math.min(3, Math.max(size.x, size.y, size.z) * SCALE * 0.32);
    piece.worn = true; // drawn with her, not by itself
    piece.name = part.name;
    return { name: part.name, group: part.group, bone: part.bone, bone_: bone, piece, offset: middle.clone().sub(joints[part.bone]), isWorn: true };
  });
  const skeleton = new THREE.Skeleton([...bones, ...parts.map((p) => p.bone_)], [...file.bones.map(inverse), ...list.map((part) => inverse(part.bone))]);
  root.add(by.pelvis);
  root.updateMatrixWorld(true);
  const skinned = (geometry, material) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const body = skinned(mergeGeometries(geometries), createPaint(light));

  // ---- Hair, cloak and clouds ----
  const [head, chest] = [number('Head'), number('spine_03')];
  const hairWeigh = (y) => [head, smoothstep(y, 1.42, 1.66), chest];
  const hairPaint = createHairPaint(light);
  const hairCap = scalp();
  hairCap.deleteAttribute('normal');
  hairCap.computeVertexNormals();
  const hair = skinned(mergeGeometries([bound(mergeVertices(hairCap), hairWeigh), bound(locks(), hairWeigh)]), hairPaint);
  const clothPaint = createClothPaint(light);
  const [cloak, robe] = cloth();
  const cloth_ = new THREE.Mesh(mergeGeometries([cloak, robe]), clothPaint);
  cloth_.frustumCulled = false;
  root.add(cloth_);
  const clouds = createPuffs(waistClouds(), light);
  clouds.renderOrder = 2;
  root.add(clouds);

  // ---- Eyes and lids, which hang on the head ----
  const eyePaint = createEyePaint(light);
  const lidPaint = createPaint(light);
  const lidGeometry = (() => {
    const made = new THREE.SphereGeometry(EYE.r * 1.055, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).toNonIndexed();
    const count = made.attributes.position.count;
    // the skin of the lid, with the dark lashes along its edge; painted by place, so the matter is given here
    const matter = Float32Array.from({ length: count }, (_, i) => (made.attributes.position.getY(i) < EYE.r * 0.2 ? STUFF.lash : STUFF.lid));
    made.setAttribute('matter', new THREE.BufferAttribute(matter, 1));
    made.setAttribute('crack', new THREE.BufferAttribute(new Float32Array(count), 1));
    made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count), 1));
    return made;
  })();
  // Long lashes along the lid, longest at the outer corner
  const lashGeometry = (s) => {
    const places = [];
    const at = (turn, out, up) => [Math.sin(turn) * EYE.r * out, up, Math.cos(turn) * EYE.r * out];
    for (let i = 0; i < 22; i++) {
      const turn = s * lerp(-0.95, 1.12, i / 21);
      const outer = smoothstep(i / 21, 0.35, 1);
      const long = 0.0035 + 0.0065 * outer;
      const tip = at(turn + s * (0.05 + 0.3 * outer), 1.08 + long / EYE.r * 0.75, long * (0.35 + 0.35 * outer));
      places.push(...at(turn - 0.075, 1.065, -0.0002), ...at(turn + 0.075, 1.065, -0.0002), ...tip);
      places.push(...at(turn - 0.075, 1.065, -0.0002), ...at(turn + 0.075, 1.065, -0.0002), ...at(turn, 1.06, 0.0019 + 0.0006 * outer));
    }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
    made.computeVertexNormals();
    const count = places.length / 3;
    made.setAttribute('matter', new THREE.BufferAttribute(new Float32Array(count).fill(STUFF.lash), 1));
    made.setAttribute('crack', new THREE.BufferAttribute(new Float32Array(count), 1));
    made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count), 1));
    return made;
  };
  const lashPaint = createPaint(light);
  lashPaint.side = THREE.DoubleSide;
  const eyes = [-1, 1].map((s) => {
    const holder = new THREE.Group();
    holder.position.set(s * EYE.x, EYE.y, EYE.z).sub(joints.Head);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(EYE.r, 28, 18), eyePaint);
    const lid = new THREE.Mesh(lidGeometry, lidPaint);
    ball.frustumCulled = lid.frustumCulled = false;
    const lashes = new THREE.Mesh(lashGeometry(s), lashPaint);
    lashes.frustumCulled = false;
    lid.add(lashes);
    holder.add(ball, lid);
    by.Head.add(holder);
    return { holder, ball, lid, s };
  });

  // ---- The diamond before her forehead, and the broken crown that turns round it ----
  const gemMount = new THREE.Group();
  gemMount.position.copy(GEM).sub(joints.Head);
  by.Head.add(gemMount);
  const gemGeometry = stone(0.015, 0.027, 0.012);
  gemGeometry.setAttribute('part', new THREE.BufferAttribute(new Float32Array(gemGeometry.attributes.position.count), 1));
  const gem = new THREE.Mesh(gemGeometry, lidPaint);
  const halo = createHalo(light);
  halo.scale.setScalar(0.065);
  halo.renderOrder = 3;
  const ring = mergeGeometries(Array.from({ length: SHARDS }, (_, i) => {
    const angle = (i / SHARDS) * Math.PI * 2;
    const out = 0.033 + 0.006 * chance(i, 2, 421);
    const size = 0.45 + 0.45 * chance(i, 3, 421);
    const made = stone(0.0045 * size, 0.013 * size, 0.003 * size).rotateZ(angle - Math.PI / 2).translate(Math.cos(angle) * out, Math.sin(angle) * out, -0.006);
    made.attributes.matter.array.fill(STUFF.gold);
    made.setAttribute('part', new THREE.BufferAttribute(new Float32Array(made.attributes.position.count), 1));
    return made;
  }));
  const shards = new THREE.Mesh(ring, lidPaint);
  gemMount.add(gem, halo, shards);

  // ---- Movement ----
  const wide = file.bones.length * 4;
  const [q0, q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const createPose = () => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: V() });
  function readPose(name, time, loops, pose) {
    const { first, count, long } = file.clips[name];
    const at = (loops ? (((time / long) % 1) + 1) % 1 : clamp(time / long, 0, 1)) * count;
    const i = Math.min(count - 1, Math.floor(at));
    const { turns, hips } = file;
    for (let b = 0; b < file.bones.length; b++) {
      const [a, c] = [(first + i) * wide + b * 4, (first + i + 1) * wide + b * 4];
      q0.set(turns[a], turns[a + 1], turns[a + 2], turns[a + 3]).normalize();
      q1.set(turns[c], turns[c + 1], turns[c + 2], turns[c + 3]).normalize();
      pose.turns[b].slerpQuaternions(q0, q1, at - i);
    }
    const [a, c] = [(first + i) * 3, (first + i + 1) * 3];
    pose.hips.set(lerp(hips[a], hips[c], at - i), lerp(hips[a + 1], hips[c + 1], at - i), lerp(hips[a + 2], hips[c + 2], at - i)).divideScalar(16000);
  }
  const [wanted, left, shown] = [createPose(), createPose(), createPose()];
  let clipNow = null;
  let blend = 1;

  // Turns a bone so that what stood along restWay, with restUp over it, now points along way with up over it.
  // Both in the space of the root.
  const [mRest, mWant, parentTurn, turn] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion()];
  const basis = (m, ahead, up) => {
    const x = ahead.clone().normalize();
    const y = up.clone().addScaledVector(x, -up.dot(x)).normalize();
    return m.makeBasis(x, y, V().crossVectors(x, y));
  };
  function parentInRoot(bone, out) {
    out.identity();
    for (let one = bone.parent; one && one !== root; one = one.parent) out.premultiply(one.quaternion);
    return out;
  }
  function aim(bone, restWay, restUp, way, up, share = 1) {
    basis(mRest, restWay, restUp).invert();
    basis(mWant, way, up).multiply(mRest);
    turn.setFromRotationMatrix(mWant);
    turn.premultiply(parentInRoot(bone, parentTurn).invert());
    bone.quaternion.slerp(turn, share);
  }
  const rootPlace = (bone, out) => root.worldToLocal(out.setFromMatrixPosition(bone.matrixWorld));

  const STRETCH = 1.8; // of her arm
const SPREAD = { index: 1.8, middle: 0.35, ring: -0.9, pinky: -2.2 };

  // The arm from the shoulder, so that the wrist comes to target (in the space of the root)
  const [shoulder, elbow, way, pole, ahead, back] = [V(), V(), V(), V(), V(), V()];
  function reach(s, L, target, fingers, palmUp, curl) {
    const [upper, lower, hand] = [by[`upperarm_${L}`], by[`lowerarm_${L}`], by[`hand_${L}`]];
    by[`clavicle_${L}`].updateWorldMatrix(true, true);
    rootPlace(upper, shoulder);
    let a = joints[`lowerarm_${L}`].distanceTo(joints[`upperarm_${L}`]);
    let b = joints[`hand_${L}`].distanceTo(joints[`lowerarm_${L}`]);
    way.subVectors(target, shoulder);
    // What she cannot reach, her arm grows to: the hand lands where the floor says that it will strike.
    const long = clamp(way.length() / (a + b - 0.004), 1, STRETCH);
    lower.position.subVectors(joints[`lowerarm_${L}`], joints[`upperarm_${L}`]).multiplyScalar(long);
    hand.position.subVectors(joints[`hand_${L}`], joints[`lowerarm_${L}`]).multiplyScalar(long);
    a *= long;
    b *= long;
    const far = clamp(way.length(), Math.abs(a - b) + 0.01, a + b - 0.004);
    way.normalize();
    pole.set(s * 0.9, -0.55, -0.35);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far);
    const out = Math.sqrt(Math.max(0, a * a - along * along));
    elbow.copy(shoulder).addScaledVector(way, along).addScaledVector(pole, out);
    const bend = V().copy(pole).negate(); // the inside of the elbow
    aim(upper, V(s, 0, 0), V(0, 0, 1), V().subVectors(elbow, shoulder), bend);
    ahead.copy(shoulder).addScaledVector(way, far).sub(elbow);
    aim(lower, V(s, 0, 0), V(0, 0, 1), ahead, bend);
    aim(hand, V(s, 0, 0), V(0, 1, 0), fingers, palmUp);
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      for (const [joint, share] of [['01', 0.55], ['02', 1]]) by[`${finger}_${joint}_${L}`].rotation.set(0, 0, -s * curl * share * (finger === 'pinky' ? 1.25 : 1));
      by[`${finger}_01_${L}`].rotation.y = -s * SPREAD[finger] * clamp(0.36 - curl, 0, 0.32); // an open hand spreads
    }
    by[`thumb_01_${L}`].rotation.set(curl * 0.3, s * curl * 0.2, -s * curl * 0.35);
    by[`thumb_02_${L}`].rotation.set(0, 0, -s * curl * 0.5);
  }

  // Each hand moves softly from where it is to where it is wanted.
  const hands = [[1, 'l'], [-1, 'r']].map(([s, L]) => ({ s, L, at: V(), fingers: V(0, 0, 1), up: V(0, 1, 0), curl: 0.3, isPlaced: false }));
  const want = V();
  const lean = V();
  let [yaw, pitch, clock, lids, blinkIn, blink] = [0, 0, 0, LID.proud, 3, 0];
  const [target, headAt, local] = [V(), V(), V()];

  // What the fight asks of a hand: null, or { at (world), curl, fingers, up, fast }
  function moveHands(dt, pose) {
    for (const hand of hands) {
      const asked = pose.shield && hand.s > 0 ? null : pose[`hand_${hand.L}`];
      if (pose.shield && hand.s > 0) { // before her eyes
        want.set(0.075, 1.6, 0.21);
        hand.fingers.lerp(V(-1, 0.25, 0), 0.1);
        hand.up.lerp(V(0, 0.2, 1), 0.1);
      } else if (asked) {
        root.worldToLocal(want.copy(asked.at));
        hand.fingers.lerp(asked.fingers ?? V(-hand.s * 0.15, -0.1, 1), 1 - Math.exp(-dt * 6)).normalize();
        hand.up.lerp(asked.up ?? V(0, 1, 0), 1 - Math.exp(-dt * 6)).normalize();
      } else {
        root.worldToLocal(want.set(pose.at.x + hand.s * REST_HAND.x, pose.at.y + REST_HAND.up, pose.at.z + REST_HAND.ahead));
        want.y += 0.004 * Math.sin(clock * 0.6 + hand.s);
        hand.fingers.lerp(V(-hand.s * 0.28, -0.12, 0.95), 1 - Math.exp(-dt * 3)).normalize();
        hand.up.lerp(V(0, 1, 0.1), 1 - Math.exp(-dt * 3)).normalize();
      }
      if (!hand.isPlaced) hand.at.copy(want);
      hand.isPlaced = true;
      hand.at.lerp(want, 1 - Math.exp(-dt * (asked?.fast ?? 3)));
      hand.grow = THREE.MathUtils.lerp(hand.grow ?? 1, asked?.grow ?? 1, 1 - Math.exp(-dt * 3)); // larger when it falls on her
      by[`hand_${hand.L}`].scale.setScalar(hand.grow);
      hand.curl += ((asked?.curl ?? (pose.shield ? 0.15 : 0.38)) - hand.curl) * (1 - Math.exp(-dt * 4));
      reach(hand.s, hand.L, hand.at, hand.fingers, hand.up, hand.curl);
    }
  }

  function moveHead(dt, pose) {
    rootPlace(by.Head, headAt);
    headAt.y += 0.1;
    root.worldToLocal(target.copy(pose.look ?? want.set(pose.at.x, pose.at.y, pose.at.z + 100)));
    local.subVectors(target, headAt);
    const k = 1 - Math.exp(-dt * 1.6);
    yaw += (clamp(Math.atan2(local.x, local.z), -0.5, 0.5) * 0.75 - yaw) * k;
    // Her chin stays up: she looks down her nose, the eyes do the rest.
    pitch += (clamp(-Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.3, 0.55) * 0.5 - 0.05 + (pose.bow ?? 0) - pitch) * k;
    turn.setFromEuler(new THREE.Euler(pitch * 0.45, yaw * 0.45, 0, 'YXZ'));
    by.neck_01.quaternion.premultiply(turn);
    turn.setFromEuler(new THREE.Euler(pitch * 0.55, yaw * 0.55, -yaw * 0.12, 'YXZ'));
    by.Head.quaternion.premultiply(turn);
  }

  function moveEyes(dt, pose) {
    blinkIn -= dt;
    if (blinkIn < 0) {
      blinkIn = 2.5 + 4 * chance(Math.floor(clock * 7), 1, 480);
      blink = 0.22;
    }
    blink -= dt;
    const shut = clamp(Math.max(pose.shut ?? 0, blink > 0 ? Math.sin((blink / 0.22) * Math.PI) : 0), 0, 1);
    lids += (lerp(LID.proud, LID.open, pose.wide ?? 0) - lids) * (1 - Math.exp(-dt * 3));
    eyePaint.uniforms.narrow.value = pose.wide ? 0.6 : 0;
    by.Head.updateWorldMatrix(true, true);
    for (const eye of eyes) {
      eye.holder.worldToLocal(local.copy(pose.look ?? local.set(pose.at.x, pose.at.y, pose.at.z + 100)));
      eye.ball.rotation.set(clamp(-Math.atan2(local.y, local.z), -0.28, 0.38), clamp(Math.atan2(local.x, Math.abs(local.z)), -0.38, 0.38), 0, 'YXZ');
      eye.lid.rotation.set(lerp(lids, LID.shut, shut), 0, -eye.s * 0.16); // the outer ends rise
    }
  }

  const boneQ = new THREE.Quaternion();
  const boneMatrix = new THREE.Matrix4();
  const [place, scale] = [V(), V()];
  function follow(part) {
    const bone = by[part.bone];
    part.piece.position.copy(part.offset).applyMatrix4(bone.matrixWorld);
    bone.matrixWorld.decompose(place, part.piece.rotation, scale);
  }
  const takeOff = (part) => {
    part.isWorn = part.piece.worn = false;
    part.bone_.scale.setScalar(1e-5);
    part.piece.changed = true;
  };

  // What a spell does to the looks of her, and for how long (seconds)
  const marks = { zap: 0, burn: 0, blackFire: 0, gust: 0, shield: 0, cut: 0, flinch: 0, tug: 0 };
  let tugged = null;
  const tint = new THREE.Color();

  return {
    root, body, hair, cloth: cloth_, clouds, gem, halo, eyes, joints, parts, bones: by, light,
    pieces: parts.map((p) => p.piece),
    get clip() { return clipNow; },

    // pose: at (on the floor, under her middle), facing (of the root, 0 looks along +z), look (world: what her eyes
    // follow), hand_l, hand_r (see moveHands), shut (of her eyes, 0 to 1), wide (0 to 1), bow (head), clip, time, loops
    update(dt, pose) {
      clock += dt;
      for (const name of Object.keys(marks)) marks[name] = Math.max(0, marks[name] - dt);
      let { clip = 'idle', time = clock, loops = true } = pose;
      if (marks.flinch > 0 && clip === 'idle') [clip, time, loops] = ['hitHead', 0.7 - marks.flinch, false];
      if (clip !== clipNow) {
        for (let b = 0; b < left.turns.length; b++) left.turns[b].copy(shown.turns[b]);
        left.hips.copy(shown.hips);
        blend = clipNow === null ? 1 : 0;
        clipNow = clip;
      }
      blend = Math.min(1, blend + dt / BLEND);
      readPose(clip, time * (clip === 'idle' ? 0.45 : 1), loops, wanted); // so large a one moves slowly
      bones.forEach((bone, b) => {
        shown.turns[b].slerpQuaternions(left.turns[b], wanted.turns[b], blend);
        bone.quaternion.copy(shown.turns[b]);
      });
      shown.hips.lerpVectors(left.hips, wanted.hips, blend);
      by.pelvis.position.copy(joints.pelvis).add(shown.hips);

      // She stands upright whatever the movement says, and leans in when she reaches far.
      by.pelvis.quaternion.slerp(boneQ.identity(), 0.7);
      lean.lerp(pose.lean ?? want.set(0, 0, 0), 1 - Math.exp(-dt * 2));
      root.position.set(pose.at.x, pose.at.y + ORIGIN_DOWN + Math.sin(clock * 0.45) * 0.8, pose.at.z).add(lean);
      root.rotation.set(0, pose.facing ?? 0, 0);
      root.updateMatrixWorld(true);
      moveHead(dt, pose);
      moveHands(dt, { ...pose, shield: pose.shield || marks.shield > 0 });
      root.updateMatrixWorld(true);
      moveEyes(dt, pose);
      light.headTurn.value.setFromMatrix4(boneMatrix.extractRotation(by.Head.matrixWorld));

      light.raniClock.value = clock;
      light.zap.value = Math.min(1, marks.zap * 2);
      light.burn.value = Math.min(1, marks.burn);
      light.blackFire.value = Math.min(1, marks.blackFire * 0.6);
      light.gust.value += ((marks.gust > 0 ? 1 : 0) - light.gust.value) * (1 - Math.exp(-dt * 3));
      light.cutShare.value = Math.min(1, marks.cut * 2);
      for (const [i, part] of parts.entries()) {
        if (!part.isWorn) continue;
        if (part.piece.state !== 'solid') { takeOff(part); continue; } // something has taken it off her
        follow(part);
        light.frost.value[i + 1] = part.piece.frost;
        const shake = part === tugged && marks.tug > 0 ? Math.sin(clock * 45) * 0.006 : 0;
        part.bone_.position.set(shake, shake * 0.6, 0);
      }

      gem.rotation.y = Math.sin(clock * 0.4) * 0.35;
      shards.rotation.z = clock * 0.21; // the broken pieces turn round the stone
    },

    // 0: the light of a clear day; 1: the dark red of the fight
    setMood(share) {
      for (const name of ['keyColor', 'skyColor', 'rimColor']) light[name].value.fromArray(MOODS.calm[name]).lerp(tint.fromArray(MOODS.fight[name]), share);
    },

    // A spell has struck her at a place (world): what is seen of it
    react(spell, point) {
      const near = () => {
        let best = null;
        for (const part of parts) if (part.isWorn && (!best || part.piece.position.distanceToSquared(point) < best.piece.position.distanceToSquared(point))) best = part;
        return best;
      };
      if (spell === 'fireball') marks.burn = 3;
      if (spell === 'lightning') marks.zap = 0.8;
      if (spell === 'flame') marks.blackFire = 3;
      if (spell === 'storm') marks.gust = 4;
      if (spell === 'heal') marks.shield = 2.5;
      if (spell === 'slash') {
        root.worldToLocal(local.copy(point));
        const slant = (chance(Math.floor(clock * 30), 2, 481) - 0.5) * 1.6;
        light.cut.value.set(Math.sin(slant), Math.cos(slant), 0, local.x * Math.sin(slant) + local.y * Math.cos(slant));
        marks.cut = 0.6;
      }
      if (['telekinesis', 'hole', 'ball'].includes(spell)) {
        tugged = near();
        marks.tug = 0.9;
      }
      if (['slash', 'ball', 'flame', 'telekinesis'].includes(spell)) marks.flinch = 0.7;
    },

    has(group) { return parts.some((p) => p.group === group && p.isWorn); },
    partsOf: (group) => parts.filter((p) => p.group === group),

    // The pieces of a group come off and fall. Returns them.
    breakOff(group, velocity, spread = 6) {
      const off = [];
      for (const part of parts) {
        if (part.group !== group || !part.isWorn) continue;
        follow(part);
        takeOff(part);
        place.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
        loosen(part.piece, place);
        off.push(part.piece);
      }
      return off;
    },

    // At the beginning of a form she is whole again as she was then: these groups stay off.
    wear(broken) {
      for (const part of parts) {
        const off = broken.has(part.group);
        part.isWorn = part.piece.worn = !off;
        part.bone_.scale.setScalar(off ? 1e-5 : 1);
        if (!off) Object.assign(part.piece, { state: 'solid', changed: true });
      }
    },

    jointAt(name, out) {
      if (name === 'gem') return out.setFromMatrixPosition(gemMount.matrixWorld);
      if (name === 'heart') return root.localToWorld(out.set(0, 1.372, 0.16));
      return out.setFromMatrixPosition(by[name].matrixWorld);
    },
    set isVisible(value) { root.visible = value; },
    get isVisible() { return root.visible; },

    dispose() {
      scene.remove(root);
      root.traverse((one) => { one.geometry?.dispose(); one.material?.dispose?.(); });
    },
  };
}
