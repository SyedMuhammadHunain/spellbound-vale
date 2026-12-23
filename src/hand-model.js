// The player's own hand on the screen: it copies the webcam hand, or makes moves by itself.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { createSkin, makePose, placeBones } from './hand-skin.js';
import { SPELLS } from './gestures.js';
import { ROBE_COLOR } from './girl-clothes.js';

const HAND_SIZE = 2.1;
const HAND_DISTANCE = -1.25;
const REST_WRIST = new THREE.Vector3(0.5, -0.62, HAND_DISTANCE);
const RAISED_TIME = 0.8; // seconds the girl keeps her arm up after a spell
const LIGHT_SIZE = 0.13;
const PINCH_LIGHT_SIZE = 0.34;
const ELBOW = new THREE.Vector3(0.18, -0.75, 0.55); // seen from the wrist

const UP = new THREE.Vector3(0, 1, 0);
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
  const purple = createPaint({ color: ROBE_COLOR });
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.19, 1, 18), purple);
  const wraps = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const strip = new THREE.Mesh(new THREE.TorusGeometry(0.074 + i * 0.004, 0.02, 7, 22), cloth);
    strip.scale.set(1, 0.72, 1);
    strip.position.y = -0.03 - i * 0.026;
    strip.rotation.set(Math.PI / 2 + (i % 2 ? 0.16 : -0.12), (i % 3) * 0.1 - 0.1, 0);
    wraps.add(strip);
  }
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
  const joints = POSES.rest.map((j) => j.clone().multiplyScalar(HAND_SIZE));
  const small = joints.map((j) => j.clone()); // the same in metres, as the skin wants them
  const skin = createSkin();
  skin.scale.setScalar(HAND_SIZE);
  const { sleeve, wraps } = createSleeve();
  const palm = new THREE.Object3D();
  const fingertip = new THREE.Object3D();
  const light = createLight();
  fingertip.add(light);
  const group = new THREE.Group();
  group.add(skin, palm, fingertip);
  group.position.copy(REST_WRIST);
  camera.add(group, sleeve, wraps);

  const target = new THREE.Vector3();
  const pinch = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const cloth = new THREE.Vector3();
  const smallElbow = ELBOW.clone().divideScalar(HAND_SIZE);
  let kick = 0;
  let raisedFor = 0;
  let isRaised = false;
  let move = POSES.rest;
  let isHolding = false;
  let color = SPELLS.fireball.color;

  return {
    palm,
    fingertip,
    light,
    joints,
    wrist: group.position,
    // Is the hand doing something? Otherwise it just hangs at her side in the other view.
    get isRaised() { return isRaised; },
    set isVisible(value) { for (const part of [group, sleeve, wraps]) part.visible = value; },
    setColor(spellColor) { color = spellColor; },

    // spell is what was cast; 'release' opens the hand again after holding something
    castMotion(spell) {
      kick = 1;
      raisedFor = RAISED_TIME;
      isHolding = spell === 'telekinesis';
      move = POSES[spell] ?? POSES.fireball;
    },

    update(dt, seen, isWalking, time) {
      kick = Math.max(0, kick - dt * 3);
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
      target.z -= kick * 0.25;
      group.position.lerp(target, follow);

      const ownPose = seen.gesture === 'Pinch' ? POSES.pinch : kick > 0 || isHolding ? move : POSES.rest;
      joints.forEach((joint, i) => {
        if (seen.joints) {
          const root = seen.joints[0];
          const j = seen.joints[i];
          target.set(root.x - j.x, root.y - j.y, j.z - root.z);
        } else target.copy(ownPose[i]);
        joint.lerp(target.multiplyScalar(HAND_SIZE), follow);
        small[i].copy(joint).divideScalar(HAND_SIZE);
      });
      placeBones(skin, small, smallElbow);
      palm.position.copy(joints[0]).add(joints[5]).add(joints[17]).divideScalar(3);

      const isPinching = seen.gesture === 'Pinch';
      target.copy(joints[8]);
      if (isPinching) target.add(joints[4]).multiplyScalar(0.5);
      fingertip.position.lerp(target, isPinching ? follow : 1);
      light.material.color.set(isPinching ? SPELLS.slash.color : color);
      const size = (isPinching ? PINCH_LIGHT_SIZE : LIGHT_SIZE + kick * 0.2) * (1 + 0.06 * Math.sin(time * 11));
      light.scale.setScalar(THREE.MathUtils.lerp(light.scale.x, size, follow));

      elbow.copy(group.position).add(ELBOW);
      wraps.position.copy(group.position);
      wraps.quaternion.setFromUnitVectors(UP, cloth.copy(ELBOW).negate().normalize());
      stretch(sleeve, elbow, cloth.copy(ELBOW).setLength(0.17).add(group.position));
    },
  };
}
