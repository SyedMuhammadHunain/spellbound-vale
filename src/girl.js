// The player's own character: her body, how she walks and flies, and her right arm.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { createFace } from './face.js';
import { createClothes, createDamp, ROBE_COLOR } from './girl-clothes.js';
import { createBroomModel, HANDLE } from './broom.js';
import { createLight } from './hand-model.js';

// The speed at which the feet of each clip do not slip
const GAITS = [['stand', 0], ['stroll', 1], ['jog', 5.8], ['run', 11]];
const RUSH = [11.5, 14]; // metres per second: from a run to a fast run
const RUN_STRIDE = 6.4;
const MOST_TURN = 1.2; // how far the legs turn towards a sideways step
const ELBOW_SIDE = new THREE.Vector3(0.55, -1, 0.25); // the elbow points down and outwards
const LIGHT_SIZE = 0.13;

// In the air. Angles in radians, speeds in metres per second.
const HIPS = 0.95; // she leans around this height
const LEAN_FROM = 3;
const LEAN_FULL = 17;
const LEAN_MOST = 1.3;
const LEAN_BACK = 0.4;
const LEAN_SIDE = 0.45;
const GATHERED = [0.1, 0.72]; // how far her robe closes around her legs: hovering, and fast
const SEAT = 0.11; // the broom is this far below her hips
const GRIP = 0.46; // where her left hand holds it, in front of her
const SIT_BEND = 0.32; // how far she bends over it, and more when fast
const FACE_GLOW = 0.22; // her face is never quite dark
const CHIN_UP = 0.2; // the clips let her head hang a little
const HEAD_MOST = 1.2; // how far she lifts her head to look ahead

// Her limbs while she falls: the bone each one moves, where it starts and ends, how thick and heavy
// it is, and which one it hangs on. Knees and elbows are hinges; +1 bends forwards.
const LIMBS = [
  { bone: 'pelvis', to: 'spine_02', radius: 0.12, mass: 0.22 },
  { bone: 'spine_02', to: 'neck_01', radius: 0.13, mass: 0.24, parent: 0 },
  { bone: 'neck_01', to: 'Head', longer: 2.4, radius: 0.1, mass: 0.08, parent: 1 },
  ...['l', 'r'].flatMap((side, i) => [
    { bone: `upperarm_${side}`, to: `lowerarm_${side}`, radius: 0.05, mass: 0.04, parent: 1 },
    { bone: `lowerarm_${side}`, to: `hand_${side}`, longer: 1.3, radius: 0.045, mass: 0.03, parent: 3 + i * 2, hinge: 1 },
  ]),
  ...['l', 'r'].flatMap((side, i) => [
    { bone: `thigh_${side}`, to: `calf_${side}`, radius: 0.075, mass: 0.1, parent: 0 },
    { bone: `calf_${side}`, to: `foot_${side}`, longer: 1.1, radius: 0.06, mass: 0.07, parent: 7 + i * 2, hinge: -1 },
  ]),
];
const MOST_BEND = 2.3;
const LEGS_BEHIND = 5000; // her legs are drawn about 4 cm further away, so the robe always covers them
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

const UP = new THREE.Vector3(0, 1, 0);
const STILL = new THREE.Vector3();
const { smoothstep } = THREE.MathUtils;
const CALM = { time: 0, storm: new THREE.Vector4() };

// Nobody ever sees her thighs in the robe, so they are not drawn, and cannot come through it.
function leaveOutThighs({ geometry, skeleton }) {
  const { index, attributes: { skinIndex, skinWeight } } = geometry;
  const isThigh = (corner) => {
    let share = 0;
    for (let k = 0; k < 4; k++) if (/thigh|calf/.test(skeleton.bones[skinIndex.getComponent(corner, k)].name)) share += skinWeight.getComponent(corner, k);
    return share > 0.5;
  };
  const kept = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k));
    if (!corners.some(isThigh)) kept.push(...corners);
  }
  geometry.setIndex(kept);
}

// Puts simple materials on her, like everything else in the garden has.
function prepare(root) {
  root.traverse((part) => {
    if (!part.isMesh) return;
    const { map, transparent, alphaTest } = part.material;
    const color = part.name === 'clothes' ? ROBE_COLOR : part.material.color;
    part.material = createPaint({ map, color, transparent, alphaTest, side: part.name === 'hair' ? THREE.DoubleSide : THREE.FrontSide });
    if (part.name === 'clothes') leaveOutThighs(part);
    if (part.name === 'boots') part.material.setValues({ polygonOffset: true, polygonOffsetUnits: LEGS_BEHIND });
    part.castShadow = part.name !== 'lines'; // brows and lashes
    const isFace = part.name === 'face' || part.name === 'lines';
    part.receiveShadow = !isFace; // the hat would keep her eyes in the dark
    if (isFace) part.material.setValues({ emissive: '#ffffff', emissiveMap: map, emissiveIntensity: FACE_GLOW });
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
  const damp = createDamp();
  const clothes = createClothes(bone, damp);
  for (const name of ['clothes', 'boots', 'hair']) damp.show(root.getObjectByName(name).material);
  const face = createFace(['face', 'lines'].map((name) => root.getObjectByName(name)));
  const mixer = new THREE.AnimationMixer(root);
  const actions = GAITS.map(([name]) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).play());

  const broom = createBroomModel();
  broom.position.y = HIPS - SEAT;
  broom.visible = false;
  root.add(broom);

  const palm = new THREE.Object3D();
  const fingertip = new THREE.Object3D();
  const light = createLight();
  light.scale.setScalar(LIGHT_SIZE);
  fingertip.add(light);

  const spine = [bone.spine_01, bone.spine_02, bone.spine_03];
  const fingerBones = FINGERS.map((finger) => [1, 2, 3].map((i) => bone[`${finger}_0${i}_r`]));
  const leftFingers = FINGERS.slice(1).map((finger) => [1, 2, 3].map((i) => bone[`${finger}_0${i}_l`]));
  const arm = [bone.upperarm_r, bone.lowerarm_r, bone.hand_r, ...fingerBones.flat()];
  // The pose from the clips. It is put back before the next step, because bones are also moved by hand.
  const straightArm = Object.fromEntries(['l', 'r'].map((side) => [side, bone[`lowerarm_${side}`].quaternion.clone()]));
  const copyPose = () => Object.values(bone).map((part) => ({ part, position: part.position.clone(), quaternion: part.quaternion.clone() }));
  const clean = copyPose();
  const crouch = mixer.clipAction(THREE.AnimationClip.findByName(animations, 'crouch')).play();
  let lying = null; // the pose she lay in, and where her hips were in the world
  let limbTurns = []; // how the bones of her limbs were turned when the fall began
  let hipOffset = new THREE.Vector3();

  let speed = 0;
  let flySpeed = 0;
  let turn = 0;
  let stride = 0;
  let raised = 0;
  let air = 0; // 0 is on the ground, 1 in the air
  let lean = 0; // forwards
  let tilt = 0; // to her right
  let ride = 0; // 1 is sitting on the broom
  const parentTurn = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const view = new THREE.Quaternion();
  const [a, b, c, target, elbow, pole, axis] = Array.from({ length: 7 }, () => new THREE.Vector3());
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

  function setWorldTurn(part, wanted) {
    part.parent.getWorldQuaternion(parentTurn);
    part.quaternion.copy(parentTurn.invert()).multiply(wanted);
    part.updateWorldMatrix(false, false);
  }

  // Her limbs as they are now, for physics.js
  function limbs() {
    root.updateMatrixWorld(true);
    const where = (name) => bone[name].getWorldPosition(new THREE.Vector3());
    const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(root.quaternion);
    const made = LIMBS.map(({ bone: name, to, longer = 1, radius, mass, parent, hinge }) => {
      const from = where(name);
      const end = where(to).sub(from).multiplyScalar(longer).add(from);
      const limb = { from, to: end, radius, mass, parent, joint: from };
      if (hinge) limb.hinge = { axis: right.clone().multiplyScalar(hinge) };
      return limb;
    });
    for (const limb of made) {
      if (!limb.hinge) continue;
      const above = made[limb.parent];
      const upper = above.to.clone().sub(above.from).normalize();
      const lower = limb.to.clone().sub(limb.from).normalize();
      const bend = upper.angleTo(lower);
      if (bend > 0.15) limb.hinge.axis.crossVectors(upper, lower).normalize();
      limb.hinge.least = -bend;
      limb.hinge.most = Math.max(0.05, MOST_BEND - bend);
    }
    limbTurns = LIMBS.map(({ bone: name }) => bone[name].getWorldQuaternion(new THREE.Quaternion()));
    hipOffset = made[0].from.clone().sub(made[0].from.clone().lerp(made[0].to, 0.5));
    return made;
  }

  function moveHips(place, turnTo) {
    const hips = bone.pelvis;
    hips.parent.updateWorldMatrix(true, false);
    hips.position.copy(hips.parent.worldToLocal(place));
    setWorldTurn(hips, turnTo);
  }

  // Lays her bones where the limp body is.
  function followBody({ limbs: now }) {
    now.forEach(({ position, rotation }, i) => {
      view.multiplyQuaternions(rotation, limbTurns[i]);
      if (i === 0) moveHips(c.copy(hipOffset).applyQuaternion(rotation).add(position), view);
      else setWorldTurn(bone[LIMBS[i].bone], view);
    });
    lying = { pose: copyPose(), place: bone.pelvis.getWorldPosition(new THREE.Vector3()), turn: bone.pelvis.getWorldQuaternion(new THREE.Quaternion()) };
  }

  // From how she lay into the pose of the clips. share goes from 0 to 1.
  function leaveGround(share) {
    if (!lying) return;
    for (const { part, quaternion } of lying.pose) {
      if (part !== bone.pelvis && part !== bone.root) part.quaternion.slerpQuaternions(quaternion, rotation.copy(part.quaternion), share);
    }
    bone.pelvis.getWorldPosition(target).lerpVectors(lying.place, elbow.copy(target), share);
    bone.pelvis.getWorldQuaternion(view).slerpQuaternions(lying.turn, rotation.copy(view), share);
    moveHips(target, view);
  }

  // crouching: 0 stands, 1 sits on her heels
  function walk(dt, velocity, yaw, time, crouching) {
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
      action.setEffectiveWeight(weight * (1 - crouching));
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
    crouch.setEffectiveWeight(crouching);
    crouch.time = time % crouch.getClip().duration;
    for (const { part, position, quaternion } of clean) {
      part.position.copy(position);
      part.quaternion.copy(quaternion);
    }
    mixer.update(0);
    for (const { part, position, quaternion } of clean) {
      position.copy(part.position);
      quaternion.copy(part.quaternion);
    }
  }

  // Turns a bone forwards (or back) and outwards, as seen from her own body.
  function bend(part, forwards, outwards = 0) {
    const side = part.name.endsWith('_l') ? 1 : -1;
    c.set(-forwards, 0, outwards * side);
    const angle = c.length();
    if (angle < 1e-4) return;
    c.divideScalar(angle).applyQuaternion(root.quaternion);
    turnInWorld(part, rotation.setFromAxisAngle(c, angle));
  }

  // In the fast run she leans forward, and her arms stream out behind her.
  function rush() {
    const share = smoothstep(speed, ...RUSH);
    if (share === 0) return;
    c.set(1, 0, 0).applyQuaternion(root.quaternion);
    for (const part of spine) turnInWorld(part, rotation.setFromAxisAngle(c, 0.18 * share));
    for (const part of [bone.neck_01, bone.Head]) turnInWorld(part, rotation.setFromAxisAngle(c, -0.36 * share)); // she looks ahead
    for (const side of ['l', 'r']) {
      bend(bone[`upperarm_${side}`], -0.75 * share, 0.3 * share);
      const elbowBend = bone[`lowerarm_${side}`];
      elbowBend.quaternion.slerp(straightArm[side], 0.75 * share);
    }
  }

  // How far she leans, from how she flies
  function leanInto(dt, velocity, yaw, isInAir, isRiding, turnLean) {
    ride += ((isRiding ? 1 : 0) - ride) * (1 - Math.exp(-dt * 7));
    if (!isRiding && ride < 0.01) ride = 0;
    air += ((isInAir ? 1 : 0) - air) * (1 - Math.exp(-dt * 7));
    if (!isInAir && air < 0.01) air = 0;
    a.copy(velocity).applyAxisAngle(UP, -yaw);
    const ahead = -a.z;
    let wanted = -LEAN_BACK * smoothstep(-ahead, 1, 10);
    if (ahead > 0) {
      const along = Math.atan2(ahead, a.y); // from straight up to her way
      wanted = Math.min(LEAN_MOST, along * 0.85) * smoothstep(a.length(), LEAN_FROM, LEAN_FULL) * smoothstep(ahead, 0, 8);
    }
    let wantedTilt = THREE.MathUtils.clamp(a.x / 10, -1, 1) * LEAN_SIDE;
    if (isRiding) { // the broom points where it flies
      wanted = -0.75 * Math.atan2(a.y, Math.hypot(a.x, a.z) + 4);
      wantedTilt = turnLean;
    }
    const follow = 1 - Math.exp(-dt * 5);
    lean += ((isInAir ? wanted : 0) - lean) * follow;
    tilt += ((isInAir ? wantedTilt : 0) - tilt) * follow;
  }

  // Loose legs, pointed toes, arms a little away from her body. On the broom she sits.
  function hang(time) {
    const fast = Math.max(0, lean) / LEAN_MOST;
    const sway = Math.sin(time * 1.9) * 0.05 * (1 - fast);
    const free = air * (1 - ride);
    const mix = (hanging, sitting) => hanging * free + sitting * ride;
    bend(bone.thigh_l, mix(0.42 - 0.32 * fast + sway, 1.05), mix(0.02 - 0.05 * fast, 0.16));
    bend(bone.calf_l, mix(-0.8 + 0.6 * fast, -1.25 + sway));
    bend(bone.thigh_r, mix(0.1 - 0.05 * fast - sway, 0.95), mix(0.02 - 0.05 * fast, 0.16));
    bend(bone.calf_r, mix(-0.3 + 0.2 * fast + sway, -1.45 - sway));
    for (const foot of [bone.foot_l, bone.foot_r]) bend(foot, mix(0.45 * fast - 0.75, -0.45));
    for (const upper of [bone.upperarm_l, bone.upperarm_r]) bend(upper, mix(-0.35 * fast, 0.35), mix(0.3 + 0.1 * fast + sway, 0.18));
  }

  // Her left hand on the handle
  function holdOn() {
    if (ride === 0) return;
    const [upper, lower, wrist] = [bone.upperarm_l, bone.lowerarm_l, bone.hand_l];
    const holding = [upper, lower, wrist, ...leftFingers.flat()];
    const hanging = holding.map((part) => part.quaternion.clone());
    upper.updateWorldMatrix(true, true);
    broom.updateWorldMatrix(true, false);
    c.setFromMatrixPosition(upper.matrixWorld);
    target.set(0.02, 0.075, GRIP - 0.05).applyMatrix4(broom.matrixWorld).sub(c);
    pole.set(0.8, -0.6, -0.3).applyQuaternion(root.quaternion);
    reach(upper, lower, wrist);
    // The back of her hand is up, her fingers go down around the handle.
    pointAt(wrist, bone.middle_01_l, elbow.set(-0.25, -0.6, 0.75).normalize().applyQuaternion(root.quaternion));
    for (const bones of leftFingers) {
      for (const part of bones) {
        part.updateWorldMatrix(true, true);
        axis.set(-1, 0, 0).applyQuaternion(root.quaternion);
        turnInWorld(part, rotation.setFromAxisAngle(axis, -0.75));
      }
    }
    holding.forEach((part, i) => part.quaternion.slerpQuaternions(hanging[i], rotation.copy(part.quaternion), ride));
    upper.updateMatrixWorld(true);
  }

  function turnBody(yaw, pitch) {
    // The legs go where she walks, the upper body looks ahead.
    root.rotation.set(lean, yaw + Math.PI + turn, tilt);
    root.position.y += HIPS;
    root.position.sub(b.set(0, HIPS, 0).applyQuaternion(root.quaternion)); // around her hips
    root.updateMatrixWorld(true);
    for (const part of spine) turnInWorld(part, rotation.setFromAxisAngle(UP, -turn / 3));
    c.set(1, 0, 0).applyAxisAngle(UP, yaw);
    const bent = ride * (SIT_BEND + 0.3 * smoothstep(flySpeed, 10, 40));
    if (bent > 0) for (const part of spine) turnInWorld(part, rotation.setFromAxisAngle(c, -bent / 3));
    const headUp = air === 0 ? 0 : THREE.MathUtils.clamp(lean + bent + pitch * 0.25, -HEAD_MOST, HEAD_MOST);
    turnInWorld(bone.spine_03, rotation.setFromAxisAngle(c, pitch * 0.25 * (1 - air) + headUp * 0.15));
    turnInWorld(bone.neck_01, rotation.setFromAxisAngle(c, pitch * 0.25 + headUp * 0.35));
    turnInWorld(bone.Head, rotation.setFromAxisAngle(c, pitch * 0.25 + headUp * 0.4 + CHIN_UP));
    bone.spine_03.updateMatrixWorld(true);
  }

  // Bends an arm so that the wrist comes to target, seen from the shoulder. pole: where the elbow points.
  function reach(upper, lower, wrist) {
    const upperLength = lower.position.length();
    const lowerLength = wrist.position.length();
    const distance = Math.min(target.length(), (upperLength + lowerLength) * 0.98);
    target.normalize();
    // Two sides of a triangle are known, so the angle at the shoulder is too.
    const along = (upperLength ** 2 - lowerLength ** 2 + distance ** 2) / (2 * distance);
    const aside = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
    pole.addScaledVector(target, -pole.dot(target)).normalize();
    elbow.copy(target).multiplyScalar(along).addScaledVector(pole, aside);
    const toWrist = target.multiplyScalar(distance).sub(elbow).normalize();
    pointAt(upper, lower, elbow.normalize());
    pointAt(lower, wrist, toWrist);
  }

  // hand: { wrist, joints, isRaised } as the hand on the screen has them, see hand-model.js
  function moveArm(dt, hand, yaw, pitch) {
    raised += ((hand.isRaised ? 1 : 0) - raised) * (1 - Math.exp(-dt * 12));
    if (raised < 0.01) return;
    const hanging = arm.map((part) => part.quaternion.clone());
    const [upper, lower, wrist] = arm;
    view.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    target.set((hand.wrist.x - 0.3) * 0.42, (hand.wrist.y + 0.4) * 0.45, -0.47 + (hand.wrist.z + 1.25) * 0.3).applyQuaternion(view);
    pole.copy(ELBOW_SIDE).applyAxisAngle(UP, yaw);
    reach(upper, lower, wrist);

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
    arm.forEach((part, i) => part.quaternion.slerpQuaternions(hanging[i], rotation.copy(part.quaternion), raised));
    upper.updateMatrixWorld(true);
  }

  return {
    root,
    bone,
    clothes: clothes.group,
    damp, // how wet and how snowy she is
    broom,
    // The two ends of the straight part of the broom, in the world
    handle: () => ({ from: broom.localToWorld(new THREE.Vector3(0, 0, HANDLE.back)), to: broom.localToWorld(new THREE.Vector3(0, 0, 0.6)) }),
    limbs,
    palm,
    fingertip,
    setColor(color) { light.material.color.set(color); },

    // mode: how she moves, see flight.js
    // fall: null while she is up, else { body, rise }, see player.js
    // feet, velocity: in the world. yaw, pitch: where the player looks. floorAt(x, z): height of the ground.
    update(dt, { feet, yaw, pitch, velocity, hand, time, wind = CALM, floorAt = () => feet.y, fall = null, mode = 'walk', turnLean = 0, isCasting = false }) {
      face.update(dt, { isThrown: Boolean(fall?.body), isCasting });
      const isInAir = mode !== 'walk' && !fall;
      const isRiding = isInAir && mode === 'broom';
      flySpeed = velocity.length();
      leanInto(dt, velocity, yaw, isInAir, isRiding, turnLean);
      if (fall?.body) followBody(fall.body);
      else {
        const rise = fall?.rise ?? 1;
        root.position.copy(feet);
        walk(dt, isInAir ? STILL : velocity, yaw, time, 1 - smoothstep(rise, 0.45, 1));
        turnBody(yaw, pitch);
        if (!isInAir) rush();
        if (air > 0) {
          hang(time);
          holdOn();
        }
        if (rise < 1) leaveGround(smoothstep(rise, 0, 0.6));
        else {
          lying = null;
          moveArm(dt, hand, yaw, pitch);
        }
      }
      root.updateMatrixWorld(true);
      clothes.update(dt, wind, floorAt, air * THREE.MathUtils.lerp(...GATHERED, smoothstep(flySpeed, 2, 18) * (1 - ride)));
      palm.position.setFromMatrixPosition(bone.hand_r.matrixWorld).lerp(a.setFromMatrixPosition(bone.middle_01_r.matrixWorld), 0.6);
      bone.index_04_leaf_r.getWorldPosition(fingertip.position);
    },
  };
}

