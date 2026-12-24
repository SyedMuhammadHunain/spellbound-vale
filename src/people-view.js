// Draws the people. Each is one mesh on simple bones, with a painted face; the movements come from people.bin.
// All bones look the same way while a person stands with arms out, so a turn of a bone is a turn in the space of the body.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { createFacePicture, FACES } from './people-faces.js';
import { LOOKS } from './people-looks.js';
import { personGeometry, WHITE } from './people-shapes.js';

const LEGS = ['l', 'r'].flatMap((side) => ['thigh', 'calf', 'foot', 'ball'].map((name) => `${name}_${side}`));
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const BLEND = 0.28; // seconds from one movement to the next
const HEADS = 1.13; // larger heads, as in drawn stories
const EASY = { idle: 0.55, talk: 0.55, torch: 0.5, interact: 0.3 }; // so much nearer together the legs stand
// How the long tools are carried: which way their upper end points
const CARRIED = { staff: [0, 1, 0.06], spear: [0, 1, 0.05], rake: [0.1, 0.78, -0.62], broom: [0.1, 0.78, -0.62], rod: [0, 0.85, 0.5] };
const UPRIGHT = ['idle', 'walk', 'talk', 'torch', 'sit', 'sitTalk']; // the movements with room for that
const FACE_GLOW = 0.16; // faces are never quite dark

// The file: how long the head is, the head as JSON, then numbers.
export function readPeople(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long)));
  const from = 4 + long;
  const bodies = {};
  for (const [name, b] of Object.entries(head.bodies)) {
    const n = b.corners;
    bodies[name] = {
      bones: b.bones,
      position: new Int16Array(buffer, from + b.position, n * 3), normal: new Int8Array(buffer, from + b.normal, n * 3),
      joints: new Uint8Array(buffer, from + b.joints, n * 4), weights: new Uint8Array(buffer, from + b.weights, n * 4),
      region: new Uint8Array(buffer, from + b.region, n), shade: new Uint8Array(buffer, from + b.shade, n),
      index: new Uint16Array(buffer, from + b.index, b.indices),
    };
  }
  for (const name of Object.keys(bodies)) if (bodies[`${name}Far`]) bodies[name].far = bodies[`${name}Far`];
  return {
    bones: head.bones, parents: head.parents, bodies,
    clips: Object.fromEntries(head.clips.map((clip) => [clip.name, clip])),
    turns: new Int16Array(buffer, from + head.turns, head.frames * head.bones.length * 4),
    hips: new Int16Array(buffer, from + head.hips, head.frames * 3),
  };
}

const [q0, q1, q2, inverse] = Array.from({ length: 4 }, () => new THREE.Quaternion());
const [v0, v1, axis] = Array.from({ length: 3 }, () => new THREE.Vector3());

// The turns of all bones, and where the hips are, at a time of a clip. Written into pose.
export function readPose(file, name, time, pose, loops = true) {
  const { first, count, long } = file.clips[name];
  const at = loops ? (((time / long) % 1) + 1) % 1 * count : clamp(time / long, 0, 1) * count;
  const [i, share] = [Math.min(count - 1, Math.floor(at)), at - Math.min(count - 1, Math.floor(at))];
  const { turns, hips } = file;
  const wide = file.bones.length * 4;
  for (let b = 0; b < file.bones.length; b++) {
    const [a, c] = [(first + i) * wide + b * 4, (first + i + 1) * wide + b * 4];
    q0.set(turns[a], turns[a + 1], turns[a + 2], turns[a + 3]).normalize();
    q1.set(turns[c], turns[c + 1], turns[c + 2], turns[c + 3]).normalize();
    pose.turns[b].slerpQuaternions(q0, q1, share);
  }
  if (EASY[name]) for (const bone of LEGS) {
    const turn = pose.turns[file.bones.indexOf(bone)];
    turn.slerp(q0.identity(), EASY[name]);
  }
  const [a, c] = [(first + i) * 3, (first + i + 1) * 3];
  pose.hips.set(lerp(hips[a], hips[c], share), lerp(hips[a + 1], hips[c + 1], share), lerp(hips[a + 2], hips[c + 2], share)).divideScalar(16000).multiplyScalar(1 - (EASY[name] ?? 0));
  return pose;
}
const createPose = (file) => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: new THREE.Vector3() });

export function createPerson(file, look, picture = null) {
  const body = file.bodies[look.body];
  const bones = file.bones.map((name, i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    const parent = file.parents[i];
    bone.position.fromArray(body.bones[i]);
    if (parent >= 0) bone.position.sub(v0.fromArray(body.bones[parent]));
    return bone;
  });
  bones[file.bones.indexOf('Head')].scale.setScalar(HEADS);
  bones.forEach((bone, i) => { if (file.parents[i] >= 0) bones[file.parents[i]].add(bone); });
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  const inverses = body.bones.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z));
  const skeleton = new THREE.Skeleton(bones, inverses);
  const material = createPaint({ vertexColors: true, map: picture, side: THREE.DoubleSide });
  if (picture) material.setValues({ emissive: '#ffffff', emissiveIntensity: FACE_GLOW, emissiveMap: picture });
  // Only the face and what is beside it glows, and only in its own colours.
  material.onBeforeCompile = (shader) => {
    // No shadow falls on a face, or a hat would keep the eyes in the dark.
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFace;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvFace = step(0.02, distance(uv, vec2(${WHITE.join(', ')})));`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFace;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('&& receiveShadow', '&& receiveShadow && vFace < 0.5'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.add(bones[0]);
  const size = (look.tall ?? 1) * 0.98;
  const broad = look.broad ?? 1;
  root.scale.set(size * (1 + (broad - 1) * 0.7), size, size * (1 + (broad - 1) * 0.7));
  const mesh = {};
  for (const [name, isNear] of [['near', true], ['far', false]]) {
    mesh[name] = new THREE.SkinnedMesh(personGeometry(file.bones, body, look, isNear), material);
    mesh[name].bind(skeleton, new THREE.Matrix4());
    mesh[name].castShadow = isNear;
    mesh[name].receiveShadow = isNear;
    mesh[name].boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.6);
    mesh[name].visible = false;
    root.add(mesh[name]);
  }

  const [pose, other] = [createPose(file), createPose(file)];
  const now = { clip: null, time: Math.random() * 3, before: null, beforeTime: 0, share: 1, loops: true };
  let blinkIn = 1 + Math.random() * 3;
  let gaze = 0;
  let nod = 0;
  let lifted = 0;
  let waved = 0;
  let mouth = 0;
  const layers = { point: 0, wave: 0, hold: 0, cheer: 0, think: 0, sweep: 0, fish: 0, panic: 0, carry: 0 };

  // Turns a bone in the space of the body, whatever its parents do. share: how much of the way
  function pointAt(name, next, wanted, share) {
    if (share < 0.001) return;
    const bone = by[name];
    q2.identity();
    for (let p = bone.parent; p !== root && p; p = p.parent) q2.premultiply(p.quaternion);
    inverse.copy(q2).invert();
    v0.copy(by[next].position).normalize(); // where the next bone lies while the arms are out
    v1.copy(wanted).normalize().applyQuaternion(inverse);
    q0.setFromUnitVectors(v0, v1);
    bone.quaternion.slerp(q0, share);
  }
  // Turns the right hand so that its tool points this way, in the space of the body.
  const [ahead, across, high, grip] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
  function aimTool(wanted, share) {
    if (share < 0.001) return;
    ahead.copy(wanted).normalize();
    q2.identity();
    for (let p = by.hand_r.parent; p !== root && p; p = p.parent) q2.premultiply(p.quaternion);
    across.set(1, 0, 0).applyQuaternion(q2); // along the lower arm, back to the elbow
    across.addScaledVector(ahead, -across.dot(ahead)).normalize();
    high.crossVectors(ahead, across);
    q0.setFromRotationMatrix(grip.makeBasis(across, high, ahead)).premultiply(q2.invert());
    by.hand_r.quaternion.slerp(q0, share);
  }
  const turnBy = (name, x, y, z) => { by[name].quaternion.multiply(q0.setFromEuler(turnBy.euler.set(x, y, z))); };
  turnBy.euler = new THREE.Euler();

  return {
    root, bones: by, look,
    get clip() { return now.clip; },

    // detail: 'near', 'far' or null
    show(detail) {
      mesh.near.visible = detail === 'near';
      mesh.far.visible = detail === 'far';
    },
    set shadows(isOn) { mesh.near.castShadow = isOn; },
    face(expression) { if (picture) picture.offset.x = FACES.indexOf(expression) / FACES.length; },

    // act: { clip, pace, loops, gesture, point: a direction in the world, see: a place in the world, mood, isTalking }
    animate(dt, { clip = 'idle', pace = 1, loops = true, gesture = null, point = null, see = null, mood = 'calm', isTalking = false, isStill = false }) {
      if (clip !== now.clip) {
        Object.assign(now, { before: now.clip, beforeTime: now.time, share: now.clip ? 0 : 1, clip, loops, time: loops ? now.time : 0 });
      }
      now.time += dt * pace;
      now.share = Math.min(1, now.share + dt / BLEND);
      readPose(file, clip, now.time, pose, loops);
      if (now.share < 1) {
        readPose(file, now.before, now.beforeTime, other);
        const share = smoothstep(now.share, 0, 1);
        pose.turns.forEach((turn, i) => turn.slerpQuaternions(other.turns[i], q1.copy(turn), share));
        pose.hips.lerpVectors(other.hips, v0.copy(pose.hips), share);
      }
      const hipsHigh = body.bones[0][1];
      bones.forEach((bone, i) => bone.quaternion.copy(pose.turns[i]));
      bones[0].position.fromArray(body.bones[0]).addScaledVector(pose.hips, hipsHigh);

      const ease = 1 - Math.exp(-dt * 7);
      for (const name of Object.keys(layers)) {
        const isOn = name === 'carry' ? CARRIED[look.tool] && UPRIGHT.includes(clip) && !['sweep', 'fish', 'cheer'].includes(gesture) : gesture === name;
        layers[name] += ((isOn ? 1 : 0) - layers[name]) * ease;
      }
      waved += dt;
      if (look.stoop) { turnBy('spine_02', look.stoop, 0, 0); turnBy('neck_01', -look.stoop * 0.7, 0, 0); }

      // Into the space of the body: x to its left, z ahead
      const intoBody = (vector) => vector.applyAxisAngle(axis.set(0, 1, 0), -root.rotation.y);
      let [wantTurn, wantNod] = [0, 0];
      if (see) {
        intoBody(v1.copy(see).sub(root.position));
        const angle = Math.atan2(v1.x, v1.z);
        if (Math.abs(angle) < 2.1) {
          wantTurn = clamp(angle, -1.15, 1.15);
          wantNod = clamp(-Math.atan2(v1.y - 1.55 * size, Math.hypot(v1.x, v1.z)), -0.6, 0.5);
        }
      }
      gaze += (wantTurn - gaze) * ease;
      nod += (wantNod - nod) * ease;
      turnBy('spine_03', nod * 0.15, gaze * 0.2, 0);
      turnBy('neck_01', nod * 0.35, gaze * 0.35, 0);
      turnBy('Head', nod * 0.5 + (isTalking ? Math.sin(waved * 5.1) * 0.035 : 0), gaze * 0.45, Math.sin(waved * 0.7) * 0.03 + (isTalking ? Math.sin(waved * 2.3) * 0.05 : 0));

      if (point) lifted = 1;
      if (layers.point > 0.001 && (point || lifted)) {
        if (point) (this.pointing ??= new THREE.Vector3()).copy(point);
        intoBody(v1.copy(this.pointing)).normalize();
        const wanted = axis.copy(v1).clone();
        const side = look.tool ? 'l' : 'r'; // with the free hand
        wanted.y += Math.sin(waved * 1.3) * 0.02;
        pointAt(`upperarm_${side}`, `lowerarm_${side}`, wanted, layers.point);
        pointAt(`lowerarm_${side}`, `hand_${side}`, wanted, layers.point);
        by[`hand_${side}`].quaternion.slerp(q1.identity(), layers.point);
      }
      const side = look.tool ? 'l' : 'r';
      const out = side === 'l' ? 1 : -1;
      if (layers.wave > 0.001) {
        pointAt(`upperarm_${side}`, `lowerarm_${side}`, new THREE.Vector3(out * 0.8, 0.45, 0.25), layers.wave);
        pointAt(`lowerarm_${side}`, `hand_${side}`, new THREE.Vector3(out * (0.15 + 0.42 * Math.sin(waved * 8)), 1, 0.2), layers.wave);
      }
      if (layers.cheer > 0.001) for (const [s, o] of [['l', 1], ['r', -1]]) {
        const bounce = 0.12 * Math.sin(waved * 9);
        pointAt(`upperarm_${s}`, `lowerarm_${s}`, new THREE.Vector3(o * 0.6, 0.8 + bounce, 0.15), layers.cheer);
        pointAt(`lowerarm_${s}`, `hand_${s}`, new THREE.Vector3(o * 0.25, 1, 0.1), layers.cheer);
      }
      if (layers.hold > 0.001) for (const [s, o] of [['l', 1], ['r', -1]]) { // both hands at the head
        if (s === 'r' && look.tool) continue;
        pointAt(`upperarm_${s}`, `lowerarm_${s}`, new THREE.Vector3(o * 0.75, 0.42, 0.5), layers.hold);
        pointAt(`lowerarm_${s}`, `hand_${s}`, new THREE.Vector3(-o * 0.55, 0.8, -0.35), layers.hold);
      }
      if (layers.think > 0.001) { // a hand at the chin
        pointAt(`upperarm_${side}`, `lowerarm_${side}`, new THREE.Vector3(out * 0.25, -0.75, 0.6), layers.think);
        pointAt(`lowerarm_${side}`, `hand_${side}`, new THREE.Vector3(-out * 0.42, 0.85, 0.32), layers.think);
      }

      if (layers.carry > 0.001) {
        pointAt('upperarm_r', 'lowerarm_r', new THREE.Vector3(-0.32, -0.9, 0.12), layers.carry);
        pointAt('lowerarm_r', 'hand_r', new THREE.Vector3(-0.12, -0.05, 1), layers.carry);
        aimTool(new THREE.Vector3(...CARRIED[look.tool]), layers.carry);
      }
      if (layers.sweep > 0.001) {
        const swing = Math.sin(waved * 2.6);
        turnBy('spine_01', 0.16 * layers.sweep, swing * 0.16 * layers.sweep, 0);
        pointAt('upperarm_r', 'lowerarm_r', new THREE.Vector3(-0.3, -0.85, 0.35 + swing * 0.12), layers.sweep);
        pointAt('lowerarm_r', 'hand_r', new THREE.Vector3(0.35 + swing * 0.2, -0.25, 1), layers.sweep);
        pointAt('upperarm_l', 'lowerarm_l', new THREE.Vector3(0.2, -0.75, 0.55), layers.sweep);
        pointAt('lowerarm_l', 'hand_l', new THREE.Vector3(-0.6 + swing * 0.2, 0.25, 0.7), layers.sweep);
        aimTool(new THREE.Vector3(0.1 - swing * 0.34, 0.86, -0.5), layers.sweep);
      }
      if (layers.fish > 0.001) {
        const tug = Math.max(0, Math.sin(waved * 0.9) - 0.8) * 1.6; // now and then something bites
        pointAt('upperarm_r', 'lowerarm_r', new THREE.Vector3(-0.2, -0.85, 0.45), layers.fish);
        pointAt('lowerarm_r', 'hand_r', new THREE.Vector3(0.25, 0.1, 1), layers.fish);
        pointAt('upperarm_l', 'lowerarm_l', new THREE.Vector3(0.12, -0.85, 0.5), layers.fish);
        pointAt('lowerarm_l', 'hand_l', new THREE.Vector3(-0.35, 0.1, 1), layers.fish);
        aimTool(new THREE.Vector3(0, 0.45 + tug + 0.03 * Math.sin(waved * 1.7), 1), layers.fish);
      }
      if (layers.panic > 0.001) for (const [s, o] of [['l', 1], ['r', -1]]) { // arms up while running
        if (s === 'r' && look.tool) continue;
        const flap = Math.sin(waved * 13 + o);
        pointAt(`upperarm_${s}`, `lowerarm_${s}`, new THREE.Vector3(o * 0.7, 0.75 + flap * 0.15, 0.2), layers.panic);
        pointAt(`lowerarm_${s}`, `hand_${s}`, new THREE.Vector3(o * (0.2 + flap * 0.3), 1, 0.1), layers.panic);
      }

      blinkIn -= dt;
      if (blinkIn < -0.13) blinkIn = 1.5 + Math.random() * 4;
      mouth += dt;
      let expression = mood;
      if (isTalking && mood !== 'afraid' && Math.sin(mouth * 13) + Math.sin(mouth * 7.7) > 0) expression = 'talk';
      if (blinkIn < 0 && ['calm', 'talk', 'sad'].includes(expression)) expression = 'blink';
      this.face(isStill ? 'calm' : expression);
    },
  };
}

export const createLookedPerson = (file, id) => createPerson(file, LOOKS[id], createFacePicture(LOOKS[id]));
