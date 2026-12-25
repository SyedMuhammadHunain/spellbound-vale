// How Orrud holds himself: a few targets (hips, lean, feet, hands) become the places of his 16 parts.
// Pure, nothing is drawn. All places are in his own frame: the ground is y = 0 and he looks to -z.
import * as THREE from 'three';

export const PARTS = ['hips', 'chest', 'back', 'head', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
export const BONE = { thigh: 11.2, shin: 11.2, upperArm: 11, forearm: 10.5, hand: 2.8 };
const SHOULDER = new THREE.Vector3(9, 3, 0); // on the chest
const HIP = new THREE.Vector3(4.6, -1, 0); // on the hips
const CHEST_AT = 10; // metres up his back from the hips
const NECK = new THREE.Vector3(0, 6, -2.5); // on the chest
const HEAD = new THREE.Vector3(0, 2.4, -1.4); // of the head, from the neck
const HUMP = new THREE.Vector3(0, 0.5, 4.6); // of the back, on the chest
export const ANKLE = 3; // metres over the ground, with the foot flat

const v = (x, y, z) => new THREE.Vector3(x, y, z);

// The nine plates that crack and break off. normal: where it faces. wide, high: metres
export const PLATES = {
  chest: { part: 'chest', at: [0, 1.6, -5.8], normal: [0, 0.05, -1], wide: 9, high: 7.5 },
  back: { part: 'back', at: [0, 0.2, 3.4], normal: [0, 0.1, 1], wide: 8, high: 7 },
  shoulderL: { part: 'upperArmL', at: [-2.6, 4.2, 0], normal: [-1, 0.5, 0], wide: 5.4, high: 5 },
  shoulderR: { part: 'upperArmR', at: [2.6, 4.2, 0], normal: [1, 0.5, 0], wide: 5.4, high: 5 },
  forearmL: { part: 'forearmL', at: [-2.9, -1.4, -0.4], normal: [-1, 0, -0.3], wide: 4.4, high: 6.5 },
  forearmR: { part: 'forearmR', at: [2.9, -1.4, -0.4], normal: [1, 0, -0.3], wide: 4.4, high: 6.5 },
  kneeL: { part: 'shinL', at: [0, 4.6, -2.8], normal: [0, 0.2, -1], wide: 5, high: 4.6 },
  kneeR: { part: 'shinR', at: [0, 4.6, -2.8], normal: [0, 0.2, -1], wide: 5, high: 4.6 },
  brow: { part: 'head', at: [0, 3.3, -2.6], normal: [0, 0.55, -1], wide: 7, high: 2.2 },
};
export const PLATE_NAMES = Object.keys(PLATES);
export const SPLINTER = { part: 'chest', at: v(0, 1.6, -4.6) };


// hips: place. pitch: forward lean in radians. twist, roll: of the chest. head: [pitch, yaw], headOff: moved by so much.
// footL, footR: ankles. handL, handR: wrists. kneeL, kneeR, elbowL, elbowR: where the joint points to.
const POSE = {
  hips: [0, 25.5, 0], pitch: 0.16, twist: 0, roll: 0, head: [0.2, 0], headOff: [0, 0, 0],
  footL: [-6, ANKLE, 0.5], footR: [6, ANKLE, -0.5], handL: [-13.5, 17, -2], handR: [13.5, 17, -2],
  kneeL: [-0.25, 0, -1], kneeR: [0.25, 0, -1], elbowL: [-0.7, 0, 1], elbowR: [0.7, 0, 1],
};

export const POSES = {
  stand: POSE,
  // He lies curled: the hill. His face looks out of it, half sunk in the ground.
  sleep: {
    ...POSE, hips: [0, 7.2, 7], pitch: 1.43, head: [-0.05, 0], headOff: [0, -3.6, -0.6],
    footL: [-8, 2.4, 12], footR: [8, 2.4, 12], handL: [-12.5, 2.2, -11], handR: [12.5, 2.2, -11],
    kneeL: [-0.3, -0.15, -1], kneeR: [0.3, -0.15, -1], elbowL: [-1, 0.25, 0.5], elbowR: [1, 0.25, 0.5],
  },
  // He pushes himself up with both hands.
  push: {
    ...POSE, hips: [0, 13, 7], pitch: 1.18, head: [0.1, 0], headOff: [0, -0.5, 0],
    footL: [-7, ANKLE, 11], footR: [7, ANKLE, 5], handL: [-12, 2.4, -15], handR: [12, 2.4, -15],
    kneeL: [-0.2, -0.5, -1], kneeR: [0.2, -0.3, -1], elbowL: [-1, 0.2, 0.4], elbowR: [1, 0.2, 0.4],
  },
  crouch: {
    ...POSE, hips: [0, 18, 3], pitch: 0.75, head: [0.35, 0],
    footL: [-6.5, ANKLE, 5], footR: [6.5, ANKLE, -4], handL: [-13, 6, -9], handR: [13, 6, -9],
  },
};

// A knee plate is broken: he is down on that knee, and the hand of that side rests on the ground. side: -1 left, 1 right
export function kneelPose(side) {
  const [down, up] = side < 0 ? ['L', 'R'] : ['R', 'L'];
  return {
    ...POSE, hips: [0, 9.6, 4], pitch: 1.25, roll: side * 0.04, head: [0.05, side * -0.3], headOff: [0, -0.8, 0],
    [`foot${down}`]: [side * 6, 2.4, 14], [`foot${up}`]: [-side * 7, ANKLE, -3],
    [`knee${down}`]: [side * 0.25, -0.4, -1], [`knee${up}`]: [-side * 0.35, 0.3, -1],
    [`hand${down}`]: [side * 20.4, 1.6, -21.2], [`hand${up}`]: [-side * 8, 7, -10],
    [`elbow${down}`]: [side, 0.1, 0.2], [`elbow${up}`]: [-side, 0, 0.4],
  };
}

export function mixPose(a, b, t, out = {}) {
  for (const key in POSE) {
    const [from, to] = [a[key], b[key]];
    if (typeof from === 'number') out[key] = from + (to - from) * t;
    else {
      const list = out[key] ?? (out[key] = []);
      for (let i = 0; i < from.length; i++) list[i] = from[i] + (to[i] - from[i]) * t;
    }
  }
  return out;
}
export const copyPose = (a, out = {}) => mixPose(a, a, 0, out);

// Rising out of the hill, from 0 to 1
const RISE = [[0, 'sleep'], [0.12, 'sleep'], [0.38, 'push'], [0.68, 'crouch'], [1, 'stand']];
export function risePose(share, out = {}) {
  let i = 0;
  while (i < RISE.length - 2 && share > RISE[i + 1][0]) i++;
  const [[from, a], [to, b]] = [RISE[i], RISE[i + 1]];
  const t = THREE.MathUtils.clamp((share - from) / (to - from), 0, 1);
  return mixPose(POSES[a], POSES[b], t * t * (3 - 2 * t), out);
}

const up = v(0, 1, 0);
const [a, b, c, d] = [v(), v(), v(), v()];
const turn = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const matrix = new THREE.Matrix4();
const ONE = v(1, 1, 1);

// Where the joint between two bones is, when the end is to be at `end`. Moves `end` if it is out of reach.
function bend(root, end, pole, first, second, joint) {
  const way = a.subVectors(end, root);
  const far = way.length() || 1e-6;
  way.divideScalar(far);
  const long = THREE.MathUtils.clamp(far, Math.abs(first - second) + 0.5, first + second - 0.02);
  end.copy(root).addScaledVector(way, long);
  const along = (long * long + first * first - second * second) / (2 * long);
  const out = b.copy(pole).addScaledVector(way, -pole.dot(way)).normalize();
  return joint.copy(root).addScaledVector(way, along).addScaledVector(out, Math.sqrt(Math.max(0, first * first - along * along)));
}

// A limb part: its middle, with y from the lower joint to the upper one, and x across the plane in which it bends.
function between(part, high, low, pole, sign) {
  const y = c.subVectors(high, low).normalize();
  const x = d.copy(pole).cross(y).multiplyScalar(sign).normalize();
  const z = b.copy(x).cross(y);
  matrix.makeBasis(x, y, z);
  part.quaternion.setFromRotationMatrix(matrix);
  part.position.addVectors(high, low).multiplyScalar(0.5);
}

// Returns { parts: { name: { position, quaternion, matrix } }, joints: { name: Vector3 } }, made new when `into` is left out.
export function solve(pose, into = null) {
  const out = into ?? {
    parts: Object.fromEntries(PARTS.map((name) => [name, { position: v(), quaternion: new THREE.Quaternion(), matrix: new THREE.Matrix4() }])),
    joints: Object.fromEntries(['neck', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'].map((n) => [n, v()])),
  };
  const { parts, joints } = out;
  const { hips, chest, back, head } = parts;
  hips.position.fromArray(pose.hips);
  hips.quaternion.setFromEuler(euler.set(-pose.pitch * 0.55, pose.twist * 0.3, pose.roll * 0.5));
  chest.quaternion.setFromEuler(euler.set(-pose.pitch, pose.twist, pose.roll));
  chest.position.copy(up).applyQuaternion(chest.quaternion).multiplyScalar(CHEST_AT).add(hips.position);
  back.quaternion.copy(chest.quaternion);
  back.position.copy(HUMP).applyQuaternion(chest.quaternion).add(chest.position);
  joints.neck.copy(NECK).applyQuaternion(chest.quaternion).add(chest.position);
  head.quaternion.setFromEuler(euler.set(-pose.head[0], pose.head[1], 0));
  head.position.copy(HEAD).applyQuaternion(head.quaternion).add(joints.neck).add(a.fromArray(pose.headOff));

  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R';
    const shoulder = joints[`shoulder${s}`].copy(SHOULDER).setX(SHOULDER.x * side).applyQuaternion(chest.quaternion).add(chest.position);
    const wrist = joints[`wrist${s}`].fromArray(pose[`hand${s}`]);
    const elbowPole = v().fromArray(pose[`elbow${s}`]).normalize();
    const elbow = bend(shoulder, wrist, elbowPole, BONE.upperArm, BONE.forearm, joints[`elbow${s}`]);
    between(parts[`upperArm${s}`], shoulder, elbow, elbowPole, 1);
    between(parts[`forearm${s}`], elbow, wrist, elbowPole, 1);
    const hand = parts[`hand${s}`];
    hand.quaternion.copy(parts[`forearm${s}`].quaternion);
    hand.position.set(0, -BONE.hand, 0).applyQuaternion(hand.quaternion).add(wrist);

    const hip = joints[`hip${s}`].copy(HIP).setX(HIP.x * side).applyQuaternion(hips.quaternion).add(hips.position);
    const ankle = joints[`ankle${s}`].fromArray(pose[`foot${s}`]);
    const kneePole = v().fromArray(pose[`knee${s}`]).normalize();
    const knee = bend(hip, ankle, kneePole, BONE.thigh, BONE.shin, joints[`knee${s}`]);
    between(parts[`thigh${s}`], hip, knee, kneePole, -1);
    between(parts[`shin${s}`], knee, ankle, kneePole, -1);
    const foot = parts[`foot${s}`];
    // It lies flat on the ground, and hangs a little when it is lifted.
    foot.quaternion.setFromAxisAngle(a.set(1, 0, 0), -THREE.MathUtils.clamp((ankle.y - ANKLE) * 0.03, -0.1, 0.35));
    foot.position.set(0, -1.5, -1.6).applyQuaternion(foot.quaternion).add(ankle);
  }
  for (const name of PARTS) {
    const part = parts[name];
    part.matrix.compose(part.position, part.quaternion, ONE);
  }
  return out;
}
