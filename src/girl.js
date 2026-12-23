// The player's own character: her body, how she walks, and her right arm.
import * as THREE from 'three';
import { createClothes, ROBE_COLOR } from './girl-clothes.js';
import { createLight } from './hand-model.js';

// The speed at which the feet of each clip do not slip
const GAITS = [['stand', 0], ['walk', 1.04], ['jog', 5.8], ['run', 11]];
const RUN_STRIDE = 6.4;
const MOST_TURN = 1.2; // how far the legs turn towards a sideways step
const ELBOW_SIDE = new THREE.Vector3(0.55, -1, 0.25); // the elbow points down and outwards
const LIGHT_SIZE = 0.13;
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

const UP = new THREE.Vector3(0, 1, 0);
const CALM = { time: 0, storm: new THREE.Vector4() };

// Puts simple materials on her, like everything else in the garden has.
function prepare(root) {
  root.traverse((part) => {
    if (!part.isMesh) return;
    const { map } = part.material;
    const color = part.name === 'clothes' ? ROBE_COLOR : part.material.color;
    part.material = new THREE.MeshLambertMaterial({ map, color, side: part.name === 'hair' ? THREE.DoubleSide : THREE.FrontSide });
    part.castShadow = true;
    part.receiveShadow = true;
    part.frustumCulled = false;
  });
}

export function createGirl({ scene: root, animations }) {
  prepare(root);
  root.rotation.order = 'YXZ';
  const bone = Object.fromEntries(root.getObjectByName('root').getObjectsByProperty('isBone', true).map((b) => [b.name, b]));
  root.getObjectByProperty('isSkinnedMesh', true).skeleton.pose();
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const clothes = createClothes(bone);
  const mixer = new THREE.AnimationMixer(root);
  const actions = GAITS.map(([name]) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).play());

  const palm = new THREE.Object3D();
  const fingertip = new THREE.Object3D();
  const light = createLight();
  light.scale.setScalar(LIGHT_SIZE);
  fingertip.add(light);

  const spine = [bone.spine_01, bone.spine_02, bone.spine_03];
  const fingerBones = FINGERS.map((finger) => [1, 2, 3].map((i) => bone[`${finger}_0${i}_r`]));
  const arm = [bone.upperarm_r, bone.lowerarm_r, bone.hand_r, ...fingerBones.flat()];
  // Bones that are moved by hand. Their pose from the clips is put back before the next step.
  const adjusted = new Map([...spine, bone.neck_01, bone.Head, ...arm].map((b) => [b, b.quaternion.clone()]));

  let speed = 0;
  let turn = 0;
  let stride = 0;
  let raised = 0;
  const parentTurn = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const view = new THREE.Quaternion();
  const [a, b, c, target, elbow, pole] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const [basisNow, basisWanted] = [new THREE.Matrix4(), new THREE.Matrix4()];

  // Turns a bone, given as a turn in the world.
  function turnInWorld(part, worldTurn) {
    part.parent.getWorldQuaternion(parentTurn);
    part.quaternion.premultiply(parentTurn).premultiply(worldTurn).premultiply(parentTurn.invert());
    part.updateWorldMatrix(false, false);
  }

  // Turns a bone so that the next one lies in the wanted direction.
  function pointAt(part, next, wanted) {
    next.updateWorldMatrix(true, false);
    a.setFromMatrixPosition(next.matrixWorld).sub(b.setFromMatrixPosition(part.matrixWorld)).normalize();
    turnInWorld(part, rotation.setFromUnitVectors(a, wanted));
  }

  function walk(dt, velocity, yaw, time) {
    const follow = 1 - Math.exp(-dt * 10);
    a.copy(velocity).applyAxisAngle(UP, -yaw);
    speed += (Math.hypot(a.x, a.z) - speed) * follow;
    let wantedTurn = 0;
    let isBackward = false;
    if (Math.hypot(a.x, a.z) > 0.3) {
      wantedTurn = Math.atan2(-a.x, -a.z);
      isBackward = Math.abs(wantedTurn) > Math.PI * 0.6;
      if (isBackward) wantedTurn -= Math.sign(wantedTurn) * Math.PI;
    }
    turn += (THREE.MathUtils.clamp(wantedTurn, -MOST_TURN, MOST_TURN) - turn) * follow;

    const next = Math.max(1, GAITS.findIndex(([, natural]) => natural >= speed));
    const i = next === 0 ? GAITS.length - 1 : next;
    const [low, high] = [GAITS[i - 1][1], GAITS[i][1]];
    const share = THREE.MathUtils.clamp((speed - low) / (high - low), 0, 1);
    let strideLength = 0;
    actions.forEach((action, k) => {
      const weight = k === i ? share : k === i - 1 ? 1 - share : 0;
      action.setEffectiveWeight(weight);
      if (k === 0) return;
      const natural = GAITS[k][0] === 'run' ? RUN_STRIDE : GAITS[k][1];
      strideLength += weight * natural * action.getClip().duration;
    });
    if (i === 1) strideLength = GAITS[1][1] * actions[1].getClip().duration;
    stride = (stride + ((isBackward ? -speed : speed) * dt) / strideLength + 1) % 1;
    actions.forEach((action, k) => {
      const { duration } = action.getClip();
      action.time = k === 0 ? time % duration : stride * duration;
    });
    for (const [part, pose] of adjusted) part.quaternion.copy(pose);
    mixer.update(0);
    for (const [part, pose] of adjusted) pose.copy(part.quaternion);
  }

  function turnBody(yaw, pitch) {
    // The legs go where she walks, the upper body looks ahead.
    root.rotation.y = yaw + Math.PI + turn;
    root.updateMatrixWorld(true);
    for (const part of spine) turnInWorld(part, rotation.setFromAxisAngle(UP, -turn / 3));
    c.set(1, 0, 0).applyAxisAngle(UP, yaw);
    turnInWorld(bone.spine_03, rotation.setFromAxisAngle(c, pitch * 0.25));
    turnInWorld(bone.neck_01, rotation.setFromAxisAngle(c, pitch * 0.25));
    turnInWorld(bone.Head, rotation.setFromAxisAngle(c, pitch * 0.25));
    bone.spine_03.updateMatrixWorld(true);
  }

  // hand: { wrist, joints, isRaised } as the hand on the screen has them, see hand-model.js
  function moveArm(dt, hand, yaw, pitch) {
    raised += ((hand.isRaised ? 1 : 0) - raised) * (1 - Math.exp(-dt * 12));
    if (raised < 0.01) return;
    const [upper, lower, wrist] = arm;
    view.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    const shoulder = c.setFromMatrixPosition(upper.matrixWorld);
    const upperLength = lower.position.length();
    const lowerLength = wrist.position.length();

    target.set((hand.wrist.x - 0.3) * 0.42, (hand.wrist.y + 0.4) * 0.45, -0.47 + (hand.wrist.z + 1.25) * 0.3).applyQuaternion(view);
    const distance = Math.min(target.length(), (upperLength + lowerLength) * 0.98);
    target.normalize();
    // Two sides of a triangle are known, so the angle at the shoulder is too.
    const along = (upperLength ** 2 - lowerLength ** 2 + distance ** 2) / (2 * distance);
    const aside = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
    pole.copy(ELBOW_SIDE).applyAxisAngle(UP, yaw);
    pole.addScaledVector(target, -pole.dot(target)).normalize();
    elbow.copy(target).multiplyScalar(along).addScaledVector(pole, aside);
    const toWrist = target.multiplyScalar(distance).sub(elbow).normalize();
    pointAt(upper, lower, elbow.normalize());
    pointAt(lower, wrist, toWrist);

    // The whole hand: along the middle finger, and across the knuckles.
    const { joints } = hand;
    const place = (part, to) => { part.updateWorldMatrix(true, false); return to.setFromMatrixPosition(part.matrixWorld); };
    const setBasis = (basis, along, across) => {
      along.normalize();
      const out = new THREE.Vector3().crossVectors(along, across).normalize();
      return basis.makeBasis(along, out, new THREE.Vector3().crossVectors(along, out));
    };
    place(bone.middle_01_r, a).sub(place(wrist, b));
    place(bone.index_01_r, b).sub(place(bone.pinky_01_r, elbow));
    setBasis(basisNow, a, b);
    a.subVectors(joints[9], joints[0]).applyQuaternion(view);
    b.subVectors(joints[5], joints[17]).applyQuaternion(view);
    setBasis(basisWanted, a, b);
    turnInWorld(wrist, rotation.setFromRotationMatrix(basisWanted.multiply(basisNow.transpose())));

    fingerBones.forEach((bones, finger) => {
      bones.forEach((part, i) => {
        const joint = finger * 4 + 1 + i;
        elbow.subVectors(joints[joint + 1], joints[joint]).normalize().applyQuaternion(view);
        part.updateWorldMatrix(true, false);
        pointAt(part, part.children[0], elbow);
      });
    });
    for (const part of arm) part.quaternion.slerpQuaternions(adjusted.get(part), rotation.copy(part.quaternion), raised);
    upper.updateMatrixWorld(true);
  }

  return {
    root,
    bone,
    clothes: clothes.group,
    palm,
    fingertip,
    setColor(color) { light.material.color.set(color); },

    // feet, velocity: in the world. yaw, pitch: where the player looks. floorAt(x, z): height of the ground.
    update(dt, { feet, yaw, pitch, velocity, hand, time, wind = CALM, floorAt = () => feet.y }) {
      root.position.copy(feet);
      walk(dt, velocity, yaw, time);
      turnBody(yaw, pitch);
      moveArm(dt, hand, yaw, pitch);
      root.updateMatrixWorld(true);
      clothes.update(dt, wind, floorAt);
      palm.position.setFromMatrixPosition(bone.hand_r.matrixWorld).lerp(a.setFromMatrixPosition(bone.middle_01_r.matrixWorld), 0.6);
      bone.index_04_leaf_r.getWorldPosition(fingertip.position);
    },
  };
}

