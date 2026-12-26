// The player's own character: her body, how she walks and flies, and her right arm.
import * as THREE from 'three';
import { forgetMatrices, keepMatrices } from './matrix-cache.js';
import { createPaint } from './paint.js';
import { addMovements, addSmile, createFace } from './face.js';
import { paintFace } from './girl-face.js';
import { createTipGlow } from './tip-glow.js';
import { createWand, GRIP as HOLD } from './wand.js';
import { CASTS } from './casts.js';
import { createActs } from './girl-acts.js';
import { createExtras } from './girl-extras.js';
import { createMoves } from './girl-moves.js';
import { createReactions } from './reactions.js';
import { BRIM, createClothes, createDamp, ROBE_COLOR, stormAt, windAt } from './girl-clothes.js';
import { createBroomModel, HANDLE } from './broom.js';
import { createLight } from './hand-model.js';
import { ARMS, BLUSH, fitCloth, HIPS as HIP_SHARE, LEGS, placeOn, reshape, SIZE } from './proportions.js';

// The speed at which the feet of each clip do not slip
const GAITS = [['stand', 0], ['stroll', 1], ['jog', 5.8], ['run', 11]];
const SHIFT = 0.022; // metres her hips go to each side
const WAND_ASIDE = new THREE.Vector3(0.2, 0.1, 0.04); // so that she does not hide the wand from the camera behind her
const HAND_OUT = 0.08; // metres her hand can go outwards to pass her hat,
const WAND_OUT = 1.9; // and radians the wand can lean
const BRIM_FREE = 0.07; // metres between the wand and the brim of her hat
const WAND_UP = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -0.7, 0));
const WAND_SIZE = new THREE.Vector3(1.3, 1.5, 1.3); // larger than it would be, because the camera is far from her
const ARM_OUT = [0.36, 0.5]; // radians her right arm is held away from the robe, for the wand: on the ground, on the broom
const PAST_ROBE = [0.45, 0.3]; // radians the wand points to her right while her arm hangs: on the ground, and in the air
const LAND_AT = 0.2; // seconds into the clip: her knees are bent most
const LAND_BEND = 0.6;
const FRIEND = 6; // metres: a bird nearer than this is a friend
const WADDLE = 0.07; // radians
const TURN_LEAN = 0.022; // radians for each radian and metre per second
const BRAKE_LEAN = 0.005;
const GAZE_MOST = 1.15; // radians to each side
const RUSH = [11.5, 14]; // metres per second: from a run to a fast run
const RUN_STRIDE = 6.4;
const MOST_TURN = 1.3; // how far the legs turn towards a sideways step
const ELBOW_SIDE = new THREE.Vector3(0.55, -1, 0.25); // the elbow points down and outwards
const GLOW_SCALE = 1.6; // bigger than it would be, because the camera is far from her

// In the air. Angles in radians, speeds in metres per second.
const HIPS = 0.95 * HIP_SHARE; // she leans around this height
const LEAN_FROM = 3;
const LEAN_FULL = 17;
const LEAN_MOST = 1.3;
const LEAN_BACK = 0.4;
const LEAN_SIDE = 0.45;
const GATHERED = [0.1, 0.72]; // how far her robe closes around her legs: hovering, and fast
const SEAT = 0.11; // the broom is this far below her hips
const GRIP = 0.46; // where her left hand holds it, in front of her
const SIT_BEND = 0.32; // how far she bends over it, and more when fast
const FACE_GLOW = 0.22; // her face, neck and hands are never quite dark
const CHIN_UP = 0.2; // the clips let her head hang a little
const HEAD_MOST = 1.2; // how far she lifts her head to look ahead

// Her limbs while she falls: the bone each one moves, where it starts and ends, how thick and heavy
// it is, and which one it hangs on. Knees and elbows are hinges; +1 bends forwards.
// swing: how far, in radians, it can turn away from how it was when the fall began.
const LIMBS = [
  { bone: 'pelvis', to: 'spine_02', radius: 0.12, mass: 0.22 },
  { bone: 'spine_02', to: 'neck_01', radius: 0.13, mass: 0.24, parent: 0 },
  { bone: 'neck_01', to: 'Head', longer: 2.4, radius: 0.1, mass: 0.08, parent: 1 },
  ...['l', 'r'].flatMap((side, i) => [
    { bone: `upperarm_${side}`, to: `lowerarm_${side}`, radius: 0.05, mass: 0.04, parent: 1 },
    { bone: `lowerarm_${side}`, to: `hand_${side}`, longer: 1.3, radius: 0.045, mass: 0.03, parent: 3 + i * 2, hinge: 1 },
  ]),
  ...['l', 'r'].flatMap((side, i) => [
    { bone: `thigh_${side}`, to: `calf_${side}`, radius: 0.075, mass: 0.1, parent: 0, swing: 0.9 },
    { bone: `calf_${side}`, to: `foot_${side}`, longer: 1.1, radius: 0.06, mass: 0.07, parent: 7 + i * 2, hinge: -1 },
  ]),
];
const MOST_BEND = 2.3;
const LEGS_BEHIND = 5000; // her legs are drawn about 4 cm further away, so the robe always covers them
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

const UP = new THREE.Vector3(0, 1, 0);
const STILL = new THREE.Vector3();
const { smoothstep } = THREE.MathUtils;
const CALM = { time: 0, storm: new THREE.Vector4(0, 0, 0, 0) };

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

// The model has white spots in front of her eyes. Ours are painted, see girl-face.js.
function leaveOutLights({ geometry }) {
  const { index, attributes: { uv } } = geometry;
  geometry.setIndex([...index.array].filter((_, i) => {
    const corner = index.getX(i - (i % 3));
    return uv.getY(corner) > 0.71 || uv.getX(corner) > 0.76;
  }));
}

// Puts simple materials on her, like everything else in the garden has.
function prepare(root) {
  root.traverse((part) => {
    if (!part.isMesh) return;
    const { map, transparent, alphaTest } = part.material;
    const color = part.name === 'clothes' ? ROBE_COLOR : part.material.color;
    part.material = createPaint({ map, color, transparent, alphaTest, side: part.name === 'hair' ? THREE.DoubleSide : THREE.FrontSide });
    if (part.name === 'clothes') leaveOutThighs(part);
    if (part.name === 'lines') leaveOutLights(part);
    if (part.name === 'hair') part.visible = false; // she has other hair, see girl-hair.js
    if (part.name === 'boots') part.material.setValues({ polygonOffset: true, polygonOffsetUnits: LEGS_BEHIND });
    part.castShadow = part.name !== 'lines'; // brows and lashes
    const isFace = part.name === 'face' || part.name === 'lines';
    part.receiveShadow = !isFace; // the hat would keep her eyes in the dark
    if (isFace || part.name === 'skin') part.material.setValues({ emissive: '#ffffff', emissiveMap: map, emissiveIntensity: FACE_GLOW });
    part.frustumCulled = false;
  });
}

// What the last girl made from this model has hung on it. The game makes one; tests make many from one model.
function takeOff(root) {
  forgetMatrices(root);
  for (const part of root.userData.hung ?? []) part.removeFromParent();
}

export function createGirl({ scene: root, animations }) {
  takeOff(root);
  const bare = new Set();
  root.traverse((part) => bare.add(part));
  prepare(root);
  root.rotation.order = 'YXZ';
  const bone = Object.fromEntries(root.getObjectByName('root').getObjectsByProperty('isBone', true).map((b) => [b.name, b]));
  root.getObjectByProperty('isSkinnedMesh', true).skeleton.pose();
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const faceParts = ['face', 'lines'].map((name) => root.getObjectByName(name));
  for (const part of faceParts) {
    addSmile(part);
    addMovements(part);
  }
  animations = reshape(root, bone, animations);
  const damp = createDamp();
  const clothes = createClothes(bone, damp);
  for (const name of ['clothes', 'boots']) damp.show(root.getObjectByName(name).material);
  const face = createFace(faceParts, paintFace(faceParts[0].material, BLUSH));
  const moves = createMoves();
  // Places for her hands, given while she stands as the model came, kept on a bone
  const onBone = (name, x, y, z) => ({ part: bone[name], place: bone[name].worldToLocal(new THREE.Vector3(...placeOn(name, [x, y, z]))) });
  const HANDS = {
    hat: onBone('Head', 0.29, 1.62, 0.07),
    hairTop: onBone('Head', 0.17, 1.55, 0.07),
    hairEnd: onBone('spine_03', 0.17, 1.34, 0.25),
    wand: onBone('spine_03', -0.13, 1.24, 0.36),
  };
  const mixer = new THREE.AnimationMixer(root);
  const actions = GAITS.map(([name]) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).play());

  const broom = createBroomModel();
  broom.position.y = HIPS - SEAT * SIZE;
  broom.scale.setScalar(SIZE);
  broom.visible = false;
  root.add(broom);

  const wand = createWand();
  wand.object.scale.copy(WAND_SIZE).multiplyScalar(SIZE);
  const gripTurn = new THREE.Matrix4();
  const inHand = new THREE.Matrix4(); // the wand as seen from her hand
  const fingertip = new THREE.Object3D();
  const glow = createTipGlow(createLight(), GLOW_SCALE);
  const air0 = new THREE.Vector3();
  const tipNow = new THREE.Vector3();

  const spine = [bone.spine_01, bone.spine_02, bone.spine_03];
  const fingerBones = FINGERS.map((finger) => [1, 2, 3].map((i) => bone[`${finger}_0${i}_r`]));
  const leftFingers = FINGERS.slice(1).map((finger) => [1, 2, 3].map((i) => bone[`${finger}_0${i}_l`]));
  const arm = [bone.upperarm_r, bone.lowerarm_r, bone.hand_r, ...fingerBones.flat()];
  // The pose from the clips. It is put back before the next step, because bones are also moved by hand.
  const straightArm = Object.fromEntries(['l', 'r'].map((side) => [side, bone[`lowerarm_${side}`].quaternion.clone()]));
  const copyPose = () => Object.values(bone).map((part) => ({ part, position: part.position.clone(), quaternion: part.quaternion.clone() }));
  const clean = copyPose();
  const still = (name) => mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).play();
  const [crouch, landing, flinch] = ['crouch', 'land', 'flinch'].map(still);
  let armHung = null; // how her right arm would hang without the wand
  let wasInAir = false;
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
  let lastYaw = 0;
  let lastAhead = 0;
  let gazeTurn = 0;
  let gazeUp = 0;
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
    if (armHung) bone.upperarm_r.quaternion.copy(armHung); // she falls the same with and without the wand
    root.updateMatrixWorld(true);
    const where = (name) => bone[name].getWorldPosition(new THREE.Vector3());
    const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(root.quaternion);
    const made = LIMBS.map(({ bone: name, to, longer = 1, radius, mass, parent, hinge, swing }) => {
      const from = where(name);
      const end = where(to).sub(from).multiplyScalar(longer).add(from);
      const limb = { from, to: end, radius, mass, parent, joint: from, swing };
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
    const drawn = [];
    now.forEach(({ position, rotation: turned }, i) => {
      const { parent, swing, hinge } = LIMBS[i];
      const rotation = drawn[i] = turned.clone();
      // A hard hit pushes a leg past its end for a moment. It is not drawn there, and the shin goes with it.
      if (swing) {
        const angle = drawn[parent].angleTo(rotation);
        if (angle > swing) rotation.slerpQuaternions(drawn[parent], turned, swing / angle);
      } else if (hinge) rotation.premultiply(view.copy(now[parent].rotation).invert()).premultiply(drawn[parent]);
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

    // Shorter legs take quicker steps. When she is fast the steps get longer too, or she would only flicker.
    const legs = THREE.MathUtils.lerp(LEGS, 1, 0.45 * smoothstep(speed, 6.5, 13));
    const pace = speed / legs;
    const next = GAITS.findIndex(([, natural]) => natural >= pace);
    const i = next === -1 ? GAITS.length - 1 : Math.max(1, next); // faster than all clips she still runs
    const [low, high] = [GAITS[i - 1][1], GAITS[i][1]];
    const share = THREE.MathUtils.clamp((pace - low) / (high - low), 0, 1);
    // One moment of a clip is enough: how she bends her knees when she lands, and how she starts from a blast
    const { land, startle } = moves.pose;
    landing.setEffectiveWeight(LAND_BEND * land * (1 - crouching));
    landing.time = LAND_AT;
    flinch.setEffectiveWeight(0.6 * startle * (1 - land) * (1 - crouching));
    flinch.time = 0.05;
    const bent = LAND_BEND * land + 0.6 * startle * (1 - land);
    let strideLength = 0;
    actions.forEach((action, k) => {
      const weight = k === i ? share : k === i - 1 ? 1 - share : 0;
      action.setEffectiveWeight(weight * (1 - crouching) * (1 - bent));
      if (k === 0) return;
      const natural = GAITS[k][0] === 'run' ? RUN_STRIDE : GAITS[k][1];
      strideLength += weight * natural * action.getClip().duration;
    });
    if (i === 1) strideLength = GAITS[1][1] * actions[1].getClip().duration;
    stride = (stride + ((isBackward ? -pace : pace) * dt) / strideLength + 1) % 1;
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
    if (!isInAir && dt > 0) {
      // On the ground she leans into a turn, forward when she sets off, and back when she stops.
      const round = Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)) / dt;
      wantedTilt = -THREE.MathUtils.clamp(round * TURN_LEAN * ahead, -0.24, 0.24);
      wanted = THREE.MathUtils.clamp(((ahead - lastAhead) / dt) * BRAKE_LEAN, -0.2, 0.1);
    }
    lastYaw = yaw;
    lastAhead = ahead;
    const follow = 1 - Math.exp(-dt * (isInAir ? 5 : 9));
    lean += (wanted - lean) * follow;
    tilt += (wantedTilt - tilt) * follow;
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
    target.set(0.02, 0.075, (GRIP * ARMS) / SIZE - 0.05).applyMatrix4(broom.matrixWorld).sub(c);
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

  // Short legs make her sway a little from side to side as she walks.
  function waddle() {
    const share = smoothstep(speed, 0.4, 2) * (1 - smoothstep(speed, 7, 11));
    if (share === 0) return;
    c.set(0, 0, 1).applyQuaternion(root.quaternion);
    const roll = Math.sin(stride * Math.PI * 2) * WADDLE * share;
    turnInWorld(bone.spine_01, rotation.setFromAxisAngle(c, roll));
    turnInWorld(bone.neck_01, rotation.setFromAxisAngle(c, -roll * 1.6));
    bone.spine_01.updateMatrixWorld(true);
  }

  function turnBody(yaw, pitch) {
    // The legs go where she walks, the upper body looks ahead.
    root.rotation.set(lean, yaw + Math.PI + turn, tilt);
    const middle = HIPS * air; // she turns around her hips in the air, and around her feet on the ground
    root.position.y += middle;
    root.position.sub(b.set(0, middle, 0).applyQuaternion(root.quaternion));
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

  // Brings a hand to a place in the world. fingers: where they point; share: how far, from 0 to 1.
  function moveHand(side, share, place, fingers, elbowTo) {
    if (share < 0.01) return;
    const parts = ['upperarm', 'lowerarm', 'hand'].map((name) => bone[`${name}_${side}`]);
    const before = parts.map((part) => part.quaternion.clone());
    parts[0].updateWorldMatrix(true, true);
    target.copy(place).sub(c.setFromMatrixPosition(parts[0].matrixWorld));
    pole.copy(elbowTo).applyQuaternion(root.quaternion);
    reach(...parts);
    pointAt(parts[2], bone[`middle_01_${side}`], elbow.copy(fingers).applyQuaternion(root.quaternion).normalize());
    parts.forEach((part, i) => part.quaternion.slerpQuaternions(before[i], rotation.copy(part.quaternion), share));
    parts[0].updateMatrixWorld(true);
  }
  const placeOf = ({ part, place }, to) => part.localToWorld(to.copy(place));

  // What she does by herself, see girl-moves.js. sees: the thing she looks at, or null
  const [spot, spot2, fingers, elbowTo] = Array.from({ length: 4 }, () => new THREE.Vector3());
  function act(dt, sees, time) {
    const { hat, hair, cold, wand, lift, up, turn: aside, gaze, brace, shift, along } = moves.pose;
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion);
    // Her weight goes from one leg to the other; her feet stay.
    if (Math.abs(shift) > 0.01) {
      const hips = bone.pelvis;
      hips.getWorldQuaternion(view);
      moveHips(hips.getWorldPosition(spot).addScaledVector(side, shift * SHIFT), rotation.copy(view));
      hips.updateMatrixWorld(true);
      fingers.set(0, 0, 1).applyQuaternion(root.quaternion);
      for (const name of ['thigh_l', 'thigh_r']) turnInWorld(bone[name], rotation.setFromAxisAngle(fingers, -shift * SHIFT / HIPS));
      turnInWorld(bone.spine_01, rotation.setFromAxisAngle(fingers, shift * SHIFT));
    }
    if (brace > 0.01) for (const part of spine) turnInWorld(part, rotation.setFromAxisAngle(side, 0.06 * brace));

    if (sees) {
      spot.copy(sees).sub(bone.Head.getWorldPosition(spot2)).applyQuaternion(rotation.copy(root.quaternion).invert());
      const follow = 1 - Math.exp(-dt * 5);
      gazeTurn += (THREE.MathUtils.clamp(Math.atan2(spot.x, spot.z), -GAZE_MOST, GAZE_MOST) - gazeTurn) * follow;
      gazeUp += (THREE.MathUtils.clamp(Math.atan2(spot.y, Math.hypot(spot.x, spot.z)), -0.5, 0.7) - gazeUp) * follow;
    }
    const headTurn = aside + gazeTurn * gaze - 0.3 * wand;
    const headUp = up + gazeUp * gaze - 0.3 * wand + 0.12 * cold * Math.sin(time * 23) * 0.15;
    if (Math.abs(headTurn) + Math.abs(headUp) > 0.002) {
      for (const [part, share] of [[bone.spine_03, 0.15], [bone.neck_01, 0.35], [bone.Head, 0.5]]) {
        turnInWorld(part, rotation.setFromAxisAngle(UP, headTurn * share));
        turnInWorld(part, rotation.setFromAxisAngle(side, -headUp * share));
      }
    }
    if (lift > 0.01) {
      for (const name of ['l', 'r']) {
        bend(bone[`upperarm_${name}`], 0.25 * lift, (0.75 + 0.07 * Math.sin(time * 2.1)) * lift);
        bend(bone[`lowerarm_${name}`], 0.5 * lift, 0.25 * lift);
      }
    }
    bone.spine_03.updateMatrixWorld(true);
    if (hat > 0.01) moveHand('l', hat, placeOf(HANDS.hat, spot), fingers.set(-0.35, 1, -0.1), elbowTo.set(1, -0.5, 0.3));
    if (hair > 0.01) {
      placeOf(HANDS.hairTop, spot).lerp(placeOf(HANDS.hairEnd, spot2), smoothstep((along * 2.4) % 1.2, 0.1, 1));
      moveHand('l', hair, spot, fingers.set(-0.6, 0.6, -0.35), elbowTo.set(1, -0.9, 0.2));
    }
    if (cold > 0.01) {
      const rub = Math.sin(time * 7) * 0.05;
      for (const [name, other, way] of [['l', 'r', 1], ['r', 'l', -1]]) {
        spot.setFromMatrixPosition(bone[`upperarm_${other}`].matrixWorld).lerp(spot2.setFromMatrixPosition(bone[`lowerarm_${other}`].matrixWorld), 1.05); // below the cape
        spot.add(spot2.set(way * 0.06, rub * way, 0.12 + (way > 0 ? 0.05 : 0)).multiplyScalar(ARMS).applyQuaternion(root.quaternion));
        moveHand(name, cold, spot, fingers.set(-way, 0.15, -0.25), elbowTo.set(way * 0.6, -1, 0.4));
      }
    }
    if (wand > 0.01) {
      moveHand('r', wand, placeOf(HANDS.wand, spot), fingers.set(0.45, 0.8, 0.35), elbowTo.set(-1, -0.8, -0.1));
      fingers.set(0, 1, 0).applyQuaternion(root.quaternion);
      turnInWorld(bone.hand_r, rotation.setFromAxisAngle(fingers, Math.sin(along * Math.PI * 4) * 0.7 * wand));
    }
  }

  const reactions = createReactions();
  const acts = createActs({ bone, root, moveHand, turnInWorld, bend, onBone, placeOf });
  const extras = createExtras();
  const [headAt, palmAt, toRight, friend, blown] = Array.from({ length: 5 }, () => new THREE.Vector3());

  // How a hand is turned: along the middle finger, and across the knuckles
  function setBasis(basis, along, across) {
    along.normalize();
    const out = new THREE.Vector3().crossVectors(along, across).normalize();
    return basis.makeBasis(along, out, new THREE.Vector3().crossVectors(along, out));
  }
  const place = (part, to) => { part.updateWorldMatrix(true, false); return to.setFromMatrixPosition(part.matrixWorld); };
  function findHand(basis) {
    place(bone.middle_01_r, a).sub(place(bone.hand_r, b));
    place(bone.index_01_r, b).sub(place(bone.pinky_01_r, elbow));
    return setBasis(basis, a, b);
  }

  // Closes her fingers around the wand, however her hand is held.
  const gripBasis = setBasis(new THREE.Matrix4(), new THREE.Vector3().subVectors(HOLD[9], HOLD[0]), new THREE.Vector3().subVectors(HOLD[5], HOLD[17])).transpose();
  const [index, little] = ['index', 'pinky'].map((finger) => ['01', '02', '03', '04_leaf'].map((i) => bone[`${finger}_${i}_r`]));
  const [indexAt, littleAt] = [index, little].map((parts) => parts.map(() => new THREE.Vector3()));
  // While her arm hangs, she turns the hand so that the wand points past her robe, not into it.
  let apart = 1; // it fades when the wand is gone, so that her arm does not jump
  function keepOffRobe() {
    const { cold, wand: isPlaying } = moves.pose;
    const hangs = (1 - raised) * (1 - cold) * (1 - isPlaying) * apart;
    armHung = bone.upperarm_r.quaternion.clone();
    bend(bone.upperarm_r, 0, (ARM_OUT[0] * (1 - air) + ARM_OUT[1] * ride) * hangs);
    bone.upperarm_r.updateMatrixWorld(true);
    place(bone.index_01_r, a).sub(place(bone.pinky_01_r, b)).normalize().applyQuaternion(rotation.copy(root.quaternion).invert());
    const flat = Math.hypot(a.x, a.z);
    const inwards = Math.atan2(a.x, a.z) + THREE.MathUtils.lerp(...PAST_ROBE, air); // 0 is ahead, more is to her left
    const share = hangs * smoothstep(flat, 0.1, 0.4);
    if (inwards <= 0 || share < 0.01) return;
    c.set(0, 1, 0).applyQuaternion(root.quaternion);
    turnInWorld(bone.hand_r, rotation.setFromAxisAngle(c, -Math.min(inwards, 1.4) * share));
    bone.hand_r.updateMatrixWorld(true);
  }
  function holdWand(dt, isBare, isLimp) {
    armHung = null;
    apart = THREE.MathUtils.clamp(apart + (isBare ? -dt : dt) * 3, 0, 1);
    if (!isLimp && apart > 0) keepOffRobe();
    if (isBare) { // while it dissolves it stays in her hand
      bone.hand_r.updateWorldMatrix(true, false);
      if (wand.share > 0) wand.object.matrix.multiplyMatrices(bone.hand_r.matrixWorld, inHand).decompose(wand.object.position, wand.object.quaternion, wand.object.scale);
      return;
    }
    findHand(gripTurn).multiply(gripBasis);
    fingerBones.forEach((bones, finger) => {
      bones.forEach((part, i) => {
        const joint = finger * 4 + 1 + i;
        part.updateWorldMatrix(true, false);
        pointAt(part, part.children[0], elbow.subVectors(HOLD[joint + 1], HOLD[joint]).normalize().transformDirection(gripTurn));
      });
    });
    index.forEach((part, i) => place(part, indexAt[i]));
    little.forEach((part, i) => place(part, littleAt[i]));
    wand.layIn(indexAt, littleAt);
    wand.object.updateMatrix();
    inHand.copy(bone.hand_r.matrixWorld).invert().multiply(wand.object.matrix);
  }

  // Her raised hand goes outwards and leans the wand outwards, just as far as the brim of her hat needs it.
  const brim = BRIM.map((corner) => ({ part: bone.Head, place: bone.Head.worldToLocal(new THREE.Vector3(...fitCloth('hat', corner))) }));
  const [middle, edge, front, above, outwards, start, crossing] = Array.from({ length: 7 }, () => new THREE.Vector3());
  const leaning = new THREE.Quaternion();
  const armLength = bone.lowerarm_r.position.length() + bone.hand_r.position.length();
  let aside = 0; // from 0 to 1
  const toTip = new THREE.Vector3(); // from her hand to the tip, seen from the hand; it is the same as long as she holds the wand
  // How her hand and the wand are at a share: to is from her shoulder to her hand, along is from there to the tip
  function leanOut(share, to, along) {
    to.addScaledVector(outwards, share * HAND_OUT);
    const low = start.copy(shoulderAt).add(to).sub(middle).dot(above);
    to.addScaledVector(above, -Math.max(0, low + BRIM_FREE) * Math.min(1, share * 5)); // it stays below the brim
    to.clampLength(0, armLength * 0.98);
    along.applyQuaternion(leaning.setFromAxisAngle(crossing.crossVectors(above, outwards).normalize(), share * WAND_OUT));
  }
  function isPast(to, along, wide) {
    start.copy(shoulderAt).add(to).sub(middle);
    const [low, high] = [start.dot(above), start.dot(above) + along.dot(above)];
    if (high < -BRIM_FREE) return true;
    const t = high > low ? THREE.MathUtils.clamp(-low / (high - low), 0, 1) : 0;
    crossing.copy(start).addScaledVector(along, t);
    return crossing.addScaledVector(above, -crossing.dot(above)).length() > wide;
  }
  const shoulderAt = new THREE.Vector3();
  const [tryTo, tryAlong] = [new THREE.Vector3(), new THREE.Vector3()];
  function passHat(dt, to, along) {
    bone.Head.updateWorldMatrix(true, false);
    placeOf(brim[0], middle);
    placeOf(brim[1], edge).sub(middle);
    placeOf(brim[2], front).sub(middle);
    const wide = front.length() + BRIM_FREE;
    above.crossVectors(edge, front).normalize();
    if (above.y < 0) above.negate();
    outwards.copy(edge).normalize();
    let wanted = 0;
    for (; wanted < 1; wanted += 0.05) {
      leanOut(wanted, tryTo.copy(to), tryAlong.copy(along));
      if (isPast(tryTo, tryAlong, wide)) break;
    }
    aside += (wanted - aside) * (1 - Math.exp(-dt * 14));
    leanOut(aside, to, along);
  }

  // hand: { wrist, joints, isRaised } as the hand on the screen has them, see hand-model.js
  function moveArm(dt, hand, yaw, pitch) {
    raised += ((hand.isRaised ? 1 : 0) - raised) * (1 - Math.exp(-dt * 12));
    if (raised < 0.01) {
      aside = 0;
      return;
    }
    const hanging = arm.map((part) => part.quaternion.clone());
    const [upper, lower, wrist] = arm;
    view.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    target.set((hand.wrist.x - 0.3) * 0.42, (hand.wrist.y + 0.4) * 0.45, -0.47 + (hand.wrist.z + 1.25) * 0.3);
    if (!hand.isBare) target.add(WAND_ASIDE);
    target.multiplyScalar(ARMS);
    target.applyQuaternion(view);
    target.add(b.set(-acts.wandShift.x, acts.wandShift.y, -acts.wandShift.z).applyAxisAngle(UP, yaw));
    pole.copy(ELBOW_SIDE).applyAxisAngle(UP, yaw);
    const { joints } = hand;
    if (!hand.isBare) view.multiply(WAND_UP);
    if (hand.isBare) aside = 0;
    else {
      upper.getWorldPosition(shoulderAt);
      a.subVectors(joints[9], joints[0]).applyQuaternion(view);
      b.subVectors(joints[5], joints[17]).applyQuaternion(view);
      passHat(dt, target, elbow.copy(toTip).applyMatrix4(setBasis(basisWanted, a, b)));
      view.premultiply(leaning);
    }
    reach(upper, lower, wrist);

    // The whole hand: along the middle finger, and across the knuckles.
    findHand(basisNow);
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

  root.userData.hung = [];
  root.traverse((part) => { if (!bare.has(part) && bare.has(part.parent)) root.userData.hung.push(part); });
  keepMatrices(root);
  keepMatrices(clothes.group);

  return {
    root,
    bone,
    clothes: clothes.group,
    moves, // what she does by herself, see girl-moves.js
    reactions, // and how she answers, see reactions.js
    headAt, // where her head is now
    get stride() { return stride; }, // where she is in her two steps, from 0 to 1, see steps.js
    extras: extras.group,
    damp, // how wet and how snowy she is
    broom,
    // The two ends of the straight part of the broom, in the world
    handle: () => ({ from: broom.localToWorld(new THREE.Vector3(0, 0, HANDLE.back)), to: broom.localToWorld(new THREE.Vector3(0, 0, 0.6)) }),
    limbs,
    wand,
    fingertip,
    glow: glow.group,

    // mode: how she moves, see flight.js
    // fall: null while she is up, else { body, rise }, see player.js
    // around: { rain, snow, depth: of the water, isBehindFall, sees: a place she looks at, or null,
    //   star, rainbow: which way they are, or null, look: a look of her face from outside }
    // isHolding: a thing hangs at her wand, or the ball grows
    // eyes: where the camera is. feet, velocity: in the world. yaw, pitch: where the player looks. floorAt(x, z): height of the ground.
    update(dt, { feet, yaw, pitch, velocity, hand, time, wind = CALM, floorAt = () => feet.y, fall = null, mode = 'walk', turnLean = 0, isCasting = false, isHolding = false, around = {}, eyes = null }) {
      const isInAir = mode !== 'walk' && !fall;
      const { sees = null } = around;
      const storm = stormAt(feet, wind);
      const isStill = Math.hypot(velocity.x, velocity.z) < 0.3;
      const isBusy = hand.isRaised || isCasting;
      const isUp = !isInAir && !fall;
      const isNear = sees && friend.copy(sees).sub(feet).setY(sees.y - feet.y - HIPS * 2).length() < FRIEND;
      // In a storm, in the air and in deep water her hands have other work.
      reactions.update(dt, { ...around, isStill, isBusy: isBusy || !isUp || storm > 0.12 || around.depth > 0.35, friend: isNear ? friend : null, isHolding, isDown: Boolean(fall) });
      moves.update(dt, { ...around, sees: Boolean(sees), storm, isStill, isBusy: isBusy || reactions.now.act !== null, isUp, isPosing: reactions.now.act in CASTS });
      const { squint, smile } = moves.pose;
      face.update(dt, { isThrown: Boolean(fall?.body), isCasting, squint, smile, look: around.look ?? reactions.now.look });
      if (wasInAir && !isInAir && !fall) moves.land(1);
      wasInAir = isInAir;
      const isRiding = isInAir && mode === 'broom';
      flySpeed = velocity.length();
      leanInto(dt, velocity, yaw, isInAir, isRiding, turnLean);
      if (fall?.body) followBody(fall.body);
      else {
        const rise = fall?.rise ?? 1;
        root.position.copy(feet);
        walk(dt, isInAir ? STILL : velocity, yaw, time, 1 - smoothstep(rise, 0.45, 1));
        turnBody(yaw, pitch);
        waddle();
        rush(); // these two fade by themselves when she leaves the ground
        act(dt, sees, time);
        acts.update(dt, reactions.now, time, eyes);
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
      wand.share = hand.wandShare ?? 1;
      holdWand(dt, hand.isBare, Boolean(fall?.body));
      clothes.update(dt, wind, floorAt, air * THREE.MathUtils.lerp(...GATHERED, smoothstep(flySpeed, 2, 18) * (1 - ride)), blown.set(0, 0.8, -0.8).multiplyScalar(acts.blow).applyQuaternion(root.quaternion));
      wand.setColor(hand.magic?.color ?? '#ffffff');
      wand.wake(dt, hand.magic);
      if (hand.isBare) bone.index_04_leaf_r.getWorldPosition(fingertip.position);
      else {
        wand.findTip(fingertip.position);
        toTip.copy(fingertip.position).sub(place(bone.hand_r, a)).applyMatrix4(findHand(basisNow).transpose());
      }
      bone.Head.getWorldPosition(headAt).y += 0.12;
      extras.update(dt, reactions.now, headAt, bone.middle_01_l.getWorldPosition(palmAt), toRight.set(Math.cos(yaw), 0, -Math.sin(yaw)));
      // The glow hangs in the air beside her, so that it goes along when she runs.
      glow.group.position.copy(feet);
      if (hand.magic) {
        windAt(feet, wind, air0);
        air0.multiplyScalar(0.12);
        glow.update(dt, { ...hand.magic, at: tipNow.copy(fingertip.position).sub(feet), wind: air0, eyes: elbow.copy(eyes ?? feet).sub(feet) });
      }
    },
  };
}

