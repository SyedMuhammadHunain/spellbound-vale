// How her body shows a reaction. Which one comes and when is in reactions.js.
import * as THREE from 'three';
import { castAt, CASTS } from './casts.js';

const BEGINS = 15; // how quickly a movement comes
const ENDS = 18; // and how quickly it is gone when a key was pressed
const FOLLOWS = 18; // how quickly she goes from one pose of a spell to the next
const HOP = 0.13; // metres
const KNEELS = 0.42; // metres that she is lower on her knees
const NAMES = ['wand', 'shake', 'hat', 'jump', 'breathe', 'dust', 'stagger', 'shrink', 'fist', 'dance', 'point', 'wave', 'rub', 'catch', 'pull', 'yawn', 'sway', 'greet', 'cast', 'kneel'];
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);

// tools: how girl.js moves her bones. onBone: a place on her body, given for the model as it came
export function createActs({ bone, root, moveHand, turnInWorld, bend, onBone, placeOf }) {
  const PLACES = {
    hat: onBone('Head', 0.29, 1.62, 0.07),
    brimLeft: onBone('Head', 0.25, 1.64, 0.13),
    brimRight: onBone('Head', -0.25, 1.64, 0.13),
    wand: onBone('spine_03', -0.27, 1.33, 0.36),
    chest: onBone('spine_03', 0.03, 1.34, 0.26),
    mouth: onBone('Head', 0.05, 1.545, 0.24),
    warmLeft: onBone('spine_03', 0.045, 1.42, 0.34),
    warmRight: onBone('spine_03', -0.045, 1.42, 0.34),
    palm: onBone('spine_03', 0.2, 1.38, 0.42),
    hipLeft: onBone('pelvis', 0.3, 1.0, 0.16),
    hipRight: onBone('pelvis', -0.3, 1.0, 0.16),
    fist: onBone('spine_03', 0.16, 1.44, 0.34),
  };
  const open = ['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap((finger) => [1, 2, 3].map((i) => bone[`${finger}_0${i}_l`]))
    .map((part) => ({ part, straight: part.quaternion.clone(), isIndex: part.name.startsWith('index') }));
  const weights = Object.fromEntries(NAMES.map((name) => [name, 0]));
  const led = { ...weights }; // the weights follow these, so that a movement begins and ends softly
  const [spot, more, fingers, elbow, side, ahead, way] = Array.from({ length: 7 }, () => new THREE.Vector3());
  const turned = new THREE.Quaternion();
  const armLength = bone.lowerarm_l.position.length() + bone.hand_l.position.length();
  let isLeft = true; // which arm points
  let last = null;
  let along = 0; // these two stay while a movement fades
  const pose = castAt('fireball', 1); // what she shows of a spell, and how much of it
  const wandShift = new THREE.Vector3();
  let spell = 'fireball';
  let blow = 0;
  const aim = new THREE.Vector3(0, 0, 1);

  const turn = (part, axis, angle) => turnInWorld(part, turned.setFromAxisAngle(axis, angle));
  const lean = (forwards, aside = 0) => {
    for (const part of [bone.spine_01, bone.spine_02]) {
      if (forwards) turn(part, side, forwards / 2);
      if (aside) turn(part, ahead, aside / 2);
    }
    bone.spine_01.updateMatrixWorld(true);
  };
  const hand = (name, share, place, [fx, fy, fz], [ex, ey, ez]) => moveHand(name, share, place, fingers.set(fx, fy, fz), elbow.set(ex, ey, ez));
  // A place in front of her shoulder, in lengths of her arm
  const fromShoulder = (name, x, y, z) => bone[`upperarm_${name}`].getWorldPosition(spot).add(more.set(x, y, z).multiplyScalar(armLength).applyQuaternion(root.quaternion));
  // Where something is, seen from her: x to her left, z ahead
  const toHer = (from, to) => to.copy(from).normalize().applyQuaternion(turned.copy(root.quaternion).invert());

  // The pose goes softly after its lines, so that nothing jumps when another spell follows.
  function followCast(dt, now) {
    if (now.act in CASTS) spell = now.act;
    const wanted = castAt(spell, along);
    const step = weights.cast === 0 ? 1 : 1 - Math.exp(-dt * FOLLOWS);
    for (const key in pose) {
      if (Array.isArray(pose[key])) pose[key].forEach((value, i) => { pose[key][i] += (wanted[key][i] - value) * step; });
      else pose[key] += (wanted[key] - pose[key]) * step;
    }
  }

  return {
    weights,
    wandShift, // how far a spell moves her wand hand: to her left, up and ahead, in metres
    get blow() { return blow; }, // how much a spell lets her cape, hat and hair fly
    // now: from reactions.js. eyes: where the camera is, or null
    update(dt, now, time, eyes) {
      const isNew = now.name !== last;
      last = now.name;
      if (now.act) along = now.along;
      if (now.act && now.to) aim.copy(now.to);
      followCast(dt, now);
      const act = now.act in CASTS ? 'cast' : now.act;
      let sum = 0;
      for (const name of NAMES) {
        const wanted = act === name ? now.share : 0;
        const step = 1 - Math.exp(-dt * (now.act ? BEGINS : ENDS));
        led[name] += (wanted - led[name]) * step;
        weights[name] += (led[name] - weights[name]) * step;
        if (weights[name] < 0.004 && led[name] < weights[name]) weights[name] = 0;
        sum += weights[name];
      }
      wandShift.fromArray(pose.wand).multiplyScalar(weights.cast);
      blow = pose.blow * weights.cast;
      if (sum === 0) return;
      side.set(1, 0, 0).applyQuaternion(root.quaternion);
      ahead.set(0, 0, 1).applyQuaternion(root.quaternion);
      const w = weights;
      const later = (from, before, after) => lerp(before, after, smoothstep(along, from - 0.07, from + 0.07));
      let [headTurn, headUp, headTilt] = [0, 0, 0];

      // First the body, then the head, then her hands
      const hop = w.jump * Math.sin(Math.PI * clamp(along / 0.32, 0, 1)) * HOP + w.dance * Math.abs(Math.sin(time * 7)) * 0.05;
      if (hop > 0) {
        root.position.y += hop;
        root.updateMatrixWorld(true);
      }
      if (w.kneel) { // she sinks to her knees: her shins go back along the ground
        root.position.y -= KNEELS * w.kneel;
        root.updateMatrixWorld(true);
        for (const leg of ['l', 'r']) {
          turn(bone[`thigh_${leg}`], side, -0.12 * w.kneel);
          bone[`thigh_${leg}`].updateMatrixWorld(true);
          turn(bone[`calf_${leg}`], side, 1.75 * w.kneel);
          bone[`calf_${leg}`].updateMatrixWorld(true);
        }
        lean(later(0.34, 0.22, -0.12 + 0.05 * Math.sin(time * 13)) * w.kneel);
      }
      if (w.hat) lean(0.16 * w.hat * later(0.42, 1, -0.4));
      if (w.jump) lean(-0.12 * w.jump);
      if (w.breathe) lean((-0.05 - 0.09 * Math.sin(along * 14)) * w.breathe);
      if (w.dust) lean(0.12 * w.dust, 0.07 * Math.sin(time * 6) * w.dust);
      if (w.stagger) lean(-0.3 * w.stagger, 0.16 * Math.sin(time * 9) * w.stagger);
      if (w.shrink) lean(0.26 * w.shrink);
      if (w.fist) lean(0.08 * w.fist);
      if (w.dance) lean(0, 0.17 * Math.sin(time * 7) * w.dance);
      if (w.rub) lean(0.12 * w.rub);
      if (w.pull) lean(0.12 * w.pull);
      if (w.yawn) lean(-0.06 * w.yawn);
      if (w.sway) lean(0.05 * w.sway, 0.11 * Math.sin(time * 1.9) * w.sway);
      if (w.cast) {
        lean(pose.lean * w.cast, pose.aside * w.cast);
        for (const part of [bone.spine_01, bone.spine_02]) turn(part, UP, (pose.turn / 2) * w.cast);
        bone.spine_01.updateMatrixWorld(true);
      }
      if (w.wave) lean(0, 0.05 * Math.sin(time * 5) * w.wave);

      // Seen from behind, she turns her face to the camera a little when there is something to see in it.
      headTurn += -0.6 * w.wand - 0.55 * w.shake + later(0.42, 0.1, -0.75) * w.hat - 0.5 * w.breathe + Math.sin(time * 9) * 0.3 * w.dust - 0.5 * w.fist + 0.4 * Math.sin(time * 3.5) * w.dance - 0.4 * w.yawn;
      headUp += -0.22 * w.wand - 0.25 * w.shake + later(0.42, -0.35, 0.3) * w.hat + 0.15 * w.breathe - 0.15 * w.dust - 0.3 * w.shrink - 0.12 * w.rub - 0.3 * w.pull + 0.12 * w.yawn - 0.22 * w.sway + later(0.62, 0.45, -0.2) * w.catch;
      if (w.kneel) headUp += later(0.34, -0.35, 0.4 + 0.08 * Math.sin(time * 13)) * w.kneel; // then she laughs
      headTilt += 0.24 * w.shake + 0.16 * Math.sin(time * 1.9) * w.sway + 0.12 * w.wave + 0.12 * w.greet;
      if (w.cast) { // she looks where the spell goes, however her body turns
        headTurn -= 0.9 * pose.turn * w.cast;
        headUp += (pose.lean + pose.up) * w.cast;
        headTilt -= pose.aside * 0.8 * w.cast;
      }
      if (w.point || w.wave) toHer(aim, way);
      if (w.point || w.wave) {
        headTurn += clamp(Math.atan2(way.x, way.z), -1.1, 1.1) * (w.point + w.wave);
        headUp += clamp(Math.asin(clamp(way.y, -1, 1)), -0.4, 0.6) * (w.point + w.wave);
      }
      if (w.greet && eyes) {
        toHer(more.copy(eyes).sub(bone.Head.getWorldPosition(spot)), fingers);
        headTurn += clamp(Math.atan2(fingers.x, fingers.z), -1.25, 1.25) * w.greet;
        headUp += 0.15 * w.greet;
      }
      for (const [part, share] of [[bone.spine_03, 0.25], [bone.neck_01, 0.3], [bone.Head, 0.45]]) {
        turn(part, UP, headTurn * share);
        turn(part, side, -headUp * share);
        if (headTilt) turn(part, ahead, headTilt * share);
      }
      bone.spine_03.updateMatrixWorld(true);

      const at = (name) => placeOf(PLACES[name], spot);
      if (w.jump || w.stagger) {
        const share = w.jump + w.stagger;
        for (const upper of [bone.upperarm_l, bone.upperarm_r]) bend(upper, 0.3 * share, 0.75 * share);
        bone.spine_03.updateMatrixWorld(true);
      }
      if (w.dance) {
        const beat = Math.sin(time * 7) * 0.18;
        hand('l', w.dance, fromShoulder('l', 0.35, 0.55 + beat, 0.25), [0.2, 1, 0], [1, -0.4, 0]);
        hand('r', w.dance, fromShoulder('r', -0.35, 0.55 - beat, 0.25), [-0.2, 1, 0], [-1, -0.4, 0]);
      }
      if (w.kneel) {
        hand('l', w.kneel, at('chest'), [-0.4, 0.8, 0.2], [1, -0.6, 0]);
      }
      if (w.wand || w.shake) {
        const share = w.wand + w.shake;
        spot.copy(at('wand')).y += Math.sin(time * 27) * 0.022 * w.shake;
        hand('r', share, spot, [0.45, 0.8, 0.35], [-1, -0.8, -0.1]);
        turn(bone.hand_r, ahead, Math.sin(time * 27) * 0.4 * w.shake);
        bone.hand_r.updateMatrixWorld(true);
      }
      if (w.hat) hand('l', w.hat, at('hat'), [-0.35, 1, -0.1], [1, -0.5, 0.3]);
      if (w.breathe) hand('l', w.breathe, at('chest'), [-1, 0.25, 0], [1, -0.7, 0.2]);
      if (w.shrink) {
        hand('l', w.shrink, at('warmLeft'), [-0.5, 1, 0], [0.8, -1, 0.1]);
        hand('r', w.shrink, at('warmRight'), [0.5, 1, 0], [-0.8, -1, 0.1]);
      }
      if (w.dust) {
        const pat = Math.sin(time * 15) * 0.04;
        spot.copy(at('hipLeft')).y += pat;
        hand('l', w.dust, spot, [-0.2, -1, 0.3], [1, 0, -0.3]);
        spot.copy(at('hipRight')).y -= pat;
        hand('r', w.dust * 0.6, spot, [0.2, -0.6, 0.8], [-1, 0, -0.3]);
      }
      if (w.fist) hand('l', w.fist, at('fist'), [-0.3, 1, 0], [0.8, -1, 0]);
      if (w.rub) {
        const rub = Math.sin(time * 13) * 0.022;
        spot.copy(at('warmLeft')).y += rub;
        hand('l', w.rub, spot, [-0.25, 1, 0.1], [0.9, -1, 0.1]);
        spot.copy(at('warmRight')).y -= rub;
        hand('r', w.rub, spot, [0.25, 1, 0.1], [-0.9, -1, 0.1]);
      }
      if (w.catch) hand('l', w.catch, at('palm'), [-0.1, 0.15, 1], [0.8, -1, 0]);
      if (w.pull) {
        const tug = Math.sin(along * 20) * 0.012;
        spot.copy(at('brimLeft')).y += tug;
        hand('l', w.pull, spot, [-0.3, 0.9, -0.1], [1, -0.5, 0.3]);
        spot.copy(at('brimRight')).y += tug;
        hand('r', w.pull, spot, [0.3, 0.9, -0.1], [-1, -0.5, 0.3]);
      }
      if (w.yawn) hand('l', w.yawn, at('mouth'), [-0.7, 0.7, 0], [0.9, -0.8, 0.2]);
      if (w.wave || w.greet) {
        const share = Math.max(w.wave, w.greet);
        const wave = Math.sin(time * 12);
        hand('l', share, fromShoulder('l', 0.32 + 0.07 * wave, w.wave > w.greet ? 0.62 : 0.4, 0.28), [0.45 * wave, 1, 0], [1, -0.7, 0]);
      }
      if (w.cast) hand('l', w.cast, fromShoulder('l', ...pose.hand), pose.fingers, [0.9, -0.8, -0.2]);
      if (w.point) {
        if (isNew && now.act === 'point') isLeft = way.x > -0.15; // to her right she points with the wand
        const name = isLeft ? 'l' : 'r';
        way.z = Math.max(way.z, -0.2);
        way.normalize();
        const [x, y, z] = way.toArray();
        hand(name, w.point, fromShoulder(name, x * 0.96, y * 0.96, z * 0.96), [x, y, z], [isLeft ? 0.8 : -0.8, -1, 0]);
      }
      // An open hand to wave and to catch a flake; to point, only one finger is straight
      const flat = Math.max(w.wave, w.greet, w.catch, w.yawn, w.rub, w.dance, w.breathe, pose.open * w.cast);
      for (const { part, straight, isIndex } of open) part.quaternion.slerp(straight, isIndex ? Math.max(flat, w.point) : flat);
    },
  };
}
