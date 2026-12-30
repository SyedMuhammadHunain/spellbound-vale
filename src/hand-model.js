// The player's own hand on the screen: it copies the webcam hand, or makes moves by itself.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { createSkin, handTurn, makePose, placeBones } from './hand-skin.js';
import { createTipGlow } from './tip-glow.js';
import { createWand, GRIP_TURN, LONGER, MOVE_TIME, MOVES } from './wand.js';
import { SPELLS } from './gestures.js';
import { GOLD, ROBE_COLOR } from './girl-clothes.js';

const HAND_SIZE = 1.85;
const WAND_SIZE = 2.1; // the wand is as long as ever, so spells start where they always did
const HAND_DISTANCE = -1.25;
const REST_WRIST = new THREE.Vector3(0.49, -0.6, HAND_DISTANCE);
const RAISED_TIME = 0.8; // seconds the girl keeps her arm up after a spell
const GLOW_SCALE = 1.9;
const WAND_TIME = 0.2; // seconds the wand takes to dissolve, and to come back
const BARE_FOR = 0.35; // seconds the hand stays bare after a pinch
const ELBOW = new THREE.Vector3(0.18, -0.75, 0.55); // seen from the wrist
const HELD_ELBOW = new THREE.Vector3(0.62, -0.5, 0.5); // with the wand: more from the right
const HELD_SHIFT = new THREE.Vector3(0.134, 0.221, 0.109); // the wrist then, so that the tip is where it always was

const ARM_FLAT = 0.74; // how thick the arm is, compared with how wide

const UP = new THREE.Vector3(0, 1, 0);

// How her own eyes see the wand held: the thumb lies along it on top, and each finger closes a little more than
// the one before. The girl of the other view has a grip of her own, see wand.js.
function makeGrip() {
  const joints = makePose([0, 0.8, 0.92, 0.98, 1]);
  [[-0.025, 0.024, -0.016], [-0.044, 0.049, -0.034], [-0.065, 0.071, -0.041], [-0.089, 0.081, -0.041]].forEach((place, i) => joints[i + 1].set(...place));
  joints[19].set(0.039, 0.067, -0.039); // the little finger goes well into the palm
  joints[20].set(0.034, 0.06, -0.022);
  return joints;
}
const GRIP = makeGrip();
const middleOf = (from) => GRIP.slice(from, from + 4).reduce((sum, j) => sum.add(j), new THREE.Vector3()).divideScalar(4);
// Turned around the wand: the hand is on its right, and she sees the thumb on it and the fingers come round from the left
const wandAxis = middleOf(5).sub(middleOf(17)).normalize();
const turnedBy = (angle) => GRIP_TURN.clone().multiply(new THREE.Quaternion().setFromAxisAngle(wandAxis, angle));
const TURN = turnedBy(2.7);
const HER_TURN = turnedBy(0.55);
const between = new THREE.Vector3();

function makePinch() {
  const joints = makePose([0.35, 0.5, 0.25, 0.2, 0.2]);
  joints[4].copy(joints[8]).add(new THREE.Vector3(-0.004, -0.013, 0.003)); // the tips touch
  joints[3].lerpVectors(joints[2], joints[4], 0.52).add(new THREE.Vector3(-0.012, 0.002, 0));
  return joints;
}

// Curl of thumb, index, middle, ring and little finger
export const POSES = {
  rest: makePose([0.2, 0.22, 0.3, 0.36, 0.42]),
  fireball: makePose([0, 0, 0, 0, 0]),
  lightning: makePose([1, 0, 0, 0.95, 0.95]),
  telekinesis: makePose([1, 1, 1, 1, 1]),
  storm: makePose([1, 0, 0.95, 0.95, 0.95]),
  heal: makePose([0, 1, 1, 1, 1]),
  pinch: makePinch(),
};

function stretch(mesh, from, to) {
  between.subVectors(to, from);
  mesh.position.copy(from).addScaledVector(between, 0.5);
  mesh.scale.y = Math.max(between.length(), 0.001);
  mesh.quaternion.setFromUnitVectors(UP, between.normalize());
}

// Strips of cloth around the wrist, and the sleeve they go into
function createSleeve() {
  const cloth = createPaint({ color: '#e6dcc6' });
  // Gathered with a golden border at the wrist, and full like a small balloon behind it
  const outline = [[0.105, 0.5], [0.118, 0.485], [0.118, 0.41], [0.108, 0.4], [0.16, 0.33], [0.195, 0.2], [0.205, 0.05], [0.2, -0.2], [0.19, -0.5]];
  const puff = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 24);
  const [gold, purple] = [new THREE.Color(GOLD), new THREE.Color(ROBE_COLOR)];
  puff.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: puff.attributes.position.count }, (_, i) => (puff.attributes.position.getY(i) > 0.405 ? gold : purple).toArray()).flat(), 3));
  const sleeve = new THREE.Mesh(puff, createPaint({ vertexColors: true, side: THREE.DoubleSide }));
  // Flat bands, each a little askew over the one before. An arm is less thick than wide.
  const wraps = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const wide = 0.076 + i * 0.0025;
    const band = [[wide - 0.012, -0.021], [wide, -0.018], [wide + 0.003, 0], [wide, 0.018], [wide - 0.012, 0.021]];
    const strip = new THREE.Mesh(new THREE.LatheGeometry(band.map(([x, y]) => new THREE.Vector2(x, y)), 26), cloth);
    strip.position.y = -0.012 - i * 0.027;
    strip.rotation.set([0.14, -0.1, 0.12, -0.08][i], 0, [-0.1, 0.13, -0.05, 0.1][i]);
    wraps.add(strip);
  }
  wraps.scale.z = ARM_FLAT;
  return { sleeve, wraps };
}

// A soft round shine with a white-hot middle
export function createLight() {
  const SIZE = 64;
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const distance = Math.hypot((i % SIZE) - 31.5, Math.floor(i / SIZE) - 31.5) / 32;
    const strength = Math.max(0, 1 - distance) ** 2.2;
    pixels.set([255, 255, 255, strength * 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, SIZE, SIZE);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const glow = (color) => new THREE.Sprite(new THREE.SpriteMaterial({
    map, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  }));
  const light = glow('#fff');
  const core = glow('#fff');
  core.scale.setScalar(0.4);
  light.add(core);
  light.renderOrder = core.renderOrder = 5;
  return light;
}

// The hand as seen through her eyes. It hangs in front of the camera.
export function createHand(camera) {
  const joints = GRIP.map((j) => j.clone().applyQuaternion(TURN).multiplyScalar(HAND_SIZE));
  // The same hand without the turn and the place of this view: the girl's own hand follows it, see girl.js
  const herJoints = GRIP.map((j) => j.clone().applyQuaternion(HER_TURN).multiplyScalar(HAND_SIZE));
  const small = joints.map((j) => j.clone()); // the same in metres, as the skin wants them
  const skin = createSkin();
  skin.scale.setScalar(HAND_SIZE);
  const { sleeve, wraps } = createSleeve();
  const fingertip = new THREE.Object3D();
  const glow = createTipGlow(createLight(), GLOW_SCALE);
  const wand = createWand();
  wand.object.scale.setScalar(WAND_SIZE);
  const group = new THREE.Group();
  group.add(skin, wand.object, fingertip);
  group.position.copy(REST_WRIST);
  camera.add(group, sleeve, wraps, glow.group);

  const target = new THREE.Vector3();
  const pinch = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const cloth = new THREE.Vector3();
  const arm = new THREE.Vector3(); // to the elbow
  let kick = 0;
  let raisedFor = 0;
  let isRaised = false;
  let move = POSES.rest;
  let isHolding = false;
  let magic = { spell: 'fireball', color: SPELLS.fireball.color };
  const tipNow = new THREE.Vector3();
  let isBare = false; // the wand is away, or on its way
  let sincePinch = Infinity;
  let isPinching = false;
  let casting = null; // how the wand moves with the spell, see wand.js
  let castAge = 0;
  let castTime = MOVE_TIME;
  const base = REST_WRIST.clone(); // where the wrist is, without the move of a spell
  const shift = new THREE.Vector3();
  const wrist = REST_WRIST.clone();
  const sway = new THREE.Euler();
  const wanted = new THREE.Quaternion();
  const hers = new THREE.Quaternion();
  const held = new THREE.Quaternion(); // how the hand with the wand is turned

  return {
    wand,
    isSlash: false, // the slash is chosen: it wants a bare hand
    fingertip,
    glow,
    light: glow.light,
    shownJoints: joints,
    joints: herJoints,
    wrist, // hers too: without HELD_SHIFT
    get isBare() { return isBare; },
    get wandShare() { return wand.share; }, // how much of the wand is there
    // Is the hand doing something? Otherwise it just hangs at her side in the other view.
    get isRaised() { return isRaised; },
    set isVisible(value) { for (const part of [group, sleeve, wraps, glow.group]) part.visible = value; },
    // { spell, color, left, charge, night }: what the glow shows, see tip-glow.js
    setMagic(now) { magic = now; },
    get magic() { return isPinching ? { ...magic, spell: 'slash', color: SPELLS.slash.color, left: 0, isPinching } : magic; },

    // spell is what was cast; 'release' opens the hand again after holding something
    castMotion(spell) {
      kick = 1;
      castTime = LONGER[spell] ?? MOVE_TIME;
      raisedFor = Math.max(RAISED_TIME, castTime + 0.1);
      isHolding = spell === 'telekinesis';
      move = POSES[spell] ?? POSES.fireball;
      casting = MOVES[spell] ?? null;
      castAge = 0;
    },

    update(dt, seen, isWalking, time) {
      kick = Math.max(0, kick - dt * 3);
      isPinching = seen.gesture === 'Pinch';
      sincePinch = seen.gesture === 'Pinch' ? 0 : sincePinch + dt;
      isBare = this.isSlash || sincePinch < BARE_FOR;
      wand.share = THREE.MathUtils.clamp(wand.share + (isBare ? -dt : dt) / WAND_TIME, 0, 1);
      const follow = 1 - Math.exp(-dt * 18);
      raisedFor -= dt;
      isRaised = Boolean(seen.wrist) || seen.gesture === 'Pinch' || raisedFor > 0 || isHolding;

      // The webcam faces the player, so x and y are turned around.
      if (seen.wrist) target.set((0.5 - seen.wrist.x) * 2.1, (0.5 - seen.wrist.y) * 1.5 - 0.1, HAND_DISTANCE);
      else target.copy(REST_WRIST);
      if (seen.gesture === 'Pinch') {
        // The fingertips of the drawn hand go where the slash line is.
        const halfHeight = Math.tan((camera.fov * Math.PI) / 360) * -HAND_DISTANCE;
        target.set(seen.fingertips.x * halfHeight * camera.aspect, seen.fingertips.y * halfHeight, HAND_DISTANCE);
        target.sub(pinch.addVectors(joints[4], joints[8]).multiplyScalar(0.5)).setZ(HAND_DISTANCE);
      }
      if (isWalking) target.y += Math.sin(time * 9) * 0.015;
      if (isBare) target.z -= kick * 0.25;
      base.lerp(target, follow);

      const ownPose = seen.gesture === 'Pinch' ? POSES.pinch : kick > 0 || isHolding ? move : POSES.rest;
      // With the wand only the place and the turn of the player's hand count, not the fingers.
      wanted.identity();
      if (seen.joints && !isBare) {
        const root = seen.joints[0];
        seen.joints.forEach((j, i) => small[i].set(root.x - j.x, root.y - j.y, j.z - root.z));
        handTurn(small, wanted);
      }
      held.slerp(wanted, follow);
      castAge += dt;
      if (castAge > castTime || isBare) casting = null;
      shift.set(0, 0, 0);
      sway.set(0, 0, 0);
      casting?.(castAge / castTime, shift, sway);
      wrist.copy(base).add(shift);
      group.position.copy(wrist).addScaledVector(HELD_SHIFT, wand.share);
      arm.lerpVectors(ELBOW, HELD_ELBOW, wand.share);
      wanted.setFromEuler(sway).multiply(held);
      hers.copy(wanted).multiply(HER_TURN);
      wanted.multiply(TURN);

      joints.forEach((joint, i) => {
        if (!isBare) target.copy(GRIP[i]).applyQuaternion(wanted);
        else if (seen.joints) {
          const root = seen.joints[0];
          const j = seen.joints[i];
          target.set(root.x - j.x, root.y - j.y, j.z - root.z);
        } else target.copy(ownPose[i]);
        joint.lerp(target.multiplyScalar(HAND_SIZE), follow);
        if (!isBare) target.copy(GRIP[i]).applyQuaternion(hers).multiplyScalar(HAND_SIZE);
        herJoints[i].lerp(target, follow);
        small[i].copy(joint).divideScalar(HAND_SIZE);
      });
      placeBones(skin, small, elbow.copy(arm).divideScalar(HAND_SIZE));
      if (!isBare) wand.layIn(joints.slice(5, 9), joints.slice(17, 21));

      target.copy(joints[8]);
      if (isPinching) target.add(joints[4]).multiplyScalar(0.5);
      if (isBare) fingertip.position.lerp(target, isPinching || wand.share > 0 ? follow : 1);
      else wand.findTip(fingertip.position);
      wand.setColor(magic.color);
      wand.wake(dt, magic);
      const { charge = 0 } = this.magic;
      glow.update(dt, { ...this.magic, at: tipNow.copy(fingertip.position).add(group.position), charge: Math.max(charge, kick) });

      elbow.copy(group.position).add(arm);
      wraps.position.copy(group.position);
      wraps.quaternion.setFromRotationMatrix(skin.skeleton.bones[1].matrix); // the bone of the arm
      stretch(sleeve, elbow, cloth.copy(arm).setLength(0.085).add(group.position));
    },
  };
}
