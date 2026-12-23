// The player's own character: her body, how she walks and flies, and her right arm.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { createClothes, ROBE_COLOR } from './girl-clothes.js';
import { createLight } from './hand-model.js';

// The speed at which the feet of each clip do not slip
const GAITS = [['stand', 0], ['walk', 1.04], ['jog', 5.8], ['run', 11]];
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
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

const UP = new THREE.Vector3(0, 1, 0);
const STILL = new THREE.Vector3();
const { smoothstep } = THREE.MathUtils;
const CALM = { time: 0, storm: new THREE.Vector4() };

// Puts simple materials on her, like everything else in the garden has.
function prepare(root) {
  root.traverse((part) => {
    if (!part.isMesh) return;
    const { map } = part.material;
    const color = part.name === 'clothes' ? ROBE_COLOR : part.material.color;
    part.material = createPaint({ map, color, side: part.name === 'hair' ? THREE.DoubleSide : THREE.FrontSide });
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
  // The pose from the clips. It is put back before the next step, because bones are also moved by hand.
  const copyPose = () => Object.values(bone).map((part) => ({ part, position: part.position.clone(), quaternion: part.quaternion.clone() }));
  const clean = copyPose();
  const crouch = mixer.clipAction(THREE.AnimationClip.findByName(animations, 'crouch')).play();
  let lying = null; // the pose she lay in, and where her hips were in the world
  let limbTurns = []; // how the bones of her limbs were turned when the fall began
  let hipOffset = new THREE.Vector3();

  let speed = 0;
  let turn = 0;
  let stride = 0;
  let raised = 0;
  let air = 0; // 0 is on the ground, 1 in the air
  let lean = 0; // forwards
  let tilt = 0; // to her right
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

  // How far she leans, from how she flies
  function leanInto(dt, velocity, yaw, isInAir) {
    air += ((isInAir ? 1 : 0) - air) * (1 - Math.exp(-dt * 7));
    if (!isInAir && air < 0.01) air = 0;
    a.copy(velocity).applyAxisAngle(UP, -yaw);
    const ahead = -a.z;
    let wanted = -LEAN_BACK * smoothstep(-ahead, 1, 10);
    if (ahead > 0) {
      const along = Math.atan2(ahead, a.y); // from straight up to her way
      wanted = Math.min(LEAN_MOST, along * 0.85) * smoothstep(a.length(), LEAN_FROM, LEAN_FULL) * smoothstep(ahead, 0, 8);
    }
    const follow = 1 - Math.exp(-dt * 5);
    lean += ((isInAir ? wanted : 0) - lean) * follow;
    tilt += ((isInAir ? THREE.MathUtils.clamp(a.x / 10, -1, 1) * LEAN_SIDE : 0) - tilt) * follow;
  }

  // Loose legs, pointed toes, arms a little away from her body
  function hang(time) {
    const fast = Math.max(0, lean) / LEAN_MOST;
    const sway = Math.sin(time * 1.9) * 0.05 * (1 - fast);
    bend(bone.thigh_l, air * (0.42 - 0.32 * fast + sway), air * (0.02 - 0.05 * fast));
    bend(bone.calf_l, air * (-0.8 + 0.6 * fast));
    bend(bone.thigh_r, air * (0.1 - 0.05 * fast - sway), air * (0.02 - 0.05 * fast));
    bend(bone.calf_r, air * (-0.3 + 0.2 * fast + sway));
    for (const foot of [bone.foot_l, bone.foot_r]) bend(foot, air * (0.45 * fast - 0.75));
    for (const upper of [bone.upperarm_l, bone.upperarm_r]) bend(upper, -0.35 * air * fast, air * (0.3 + 0.1 * fast + sway));
  }

  function turnBody(yaw, pitch) {
    // The legs go where she walks, the upper body looks ahead.
    root.rotation.set(lean, yaw + Math.PI + turn, tilt);
    root.position.y += HIPS;
    root.position.sub(b.set(0, HIPS, 0).applyQuaternion(root.quaternion)); // around her hips
    root.updateMatrixWorld(true);
    for (const part of spine) turnInWorld(part, rotation.setFromAxisAngle(UP, -turn / 3));
    c.set(1, 0, 0).applyAxisAngle(UP, yaw);
    const headUp = lean === 0 ? 0 : THREE.MathUtils.clamp(lean + pitch * 0.25, -HEAD_MOST, HEAD_MOST);
    turnInWorld(bone.spine_03, rotation.setFromAxisAngle(c, pitch * 0.25 * (1 - air) + headUp * 0.15));
    turnInWorld(bone.neck_01, rotation.setFromAxisAngle(c, pitch * 0.25 + headUp * 0.35));
    turnInWorld(bone.Head, rotation.setFromAxisAngle(c, pitch * 0.25 + headUp * 0.4));
    bone.spine_03.updateMatrixWorld(true);
  }

  // hand: { wrist, joints, isRaised } as the hand on the screen has them, see hand-model.js
  function moveArm(dt, hand, yaw, pitch) {
    raised += ((hand.isRaised ? 1 : 0) - raised) * (1 - Math.exp(-dt * 12));
    if (raised < 0.01) return;
    const hanging = arm.map((part) => part.quaternion.clone());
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
    arm.forEach((part, i) => part.quaternion.slerpQuaternions(hanging[i], rotation.copy(part.quaternion), raised));
    upper.updateMatrixWorld(true);
  }

  return {
    root,
    bone,
    clothes: clothes.group,
    limbs,
    palm,
    fingertip,
    setColor(color) { light.material.color.set(color); },

    // mode: how she moves, see flight.js
    // fall: null while she is up, else { body, rise }, see player.js
    // feet, velocity: in the world. yaw, pitch: where the player looks. floorAt(x, z): height of the ground.
    update(dt, { feet, yaw, pitch, velocity, hand, time, wind = CALM, floorAt = () => feet.y, fall = null, mode = 'walk' }) {
      const isInAir = mode !== 'walk' && !fall;
      leanInto(dt, velocity, yaw, isInAir);
      if (fall?.body) followBody(fall.body);
      else {
        const rise = fall?.rise ?? 1;
        root.position.copy(feet);
        walk(dt, isInAir ? STILL : velocity, yaw, time, 1 - smoothstep(rise, 0.45, 1));
        turnBody(yaw, pitch);
        if (air > 0) hang(time);
        if (rise < 1) leaveGround(smoothstep(rise, 0, 0.6));
        else {
          lying = null;
          moveArm(dt, hand, yaw, pitch);
        }
      }
      root.updateMatrixWorld(true);
      clothes.update(dt, wind, floorAt, air * THREE.MathUtils.lerp(...GATHERED, smoothstep(velocity.length(), 2, 18)));
      palm.position.setFromMatrixPosition(bone.hand_r.matrixWorld).lerp(a.setFromMatrixPosition(bone.middle_01_r.matrixWorld), 0.6);
      bone.index_04_leaf_r.getWorldPosition(fingertip.position);
    },
  };
}

