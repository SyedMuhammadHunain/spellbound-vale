// Her wand: how it looks, how it lies in a hand, and how it moves with each spell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint } from './paint.js';
import { makePose } from './hand-skin.js';

const BEHIND = 0.075; // metres of it behind the middle of the fist
const AHEAD = 0.265; // and before it, up to the crystal
const BEND = 0.007; // metres it is off a straight line
const WOOD = '#4a2f22';
const DARK_WOOD = '#33201a';
const GOLD = '#e8b34a';
export const WAND_LENGTH = BEHIND + AHEAD + 0.012;
export const MOVE_TIME = 0.5; // seconds a spell moves the hand,
export const LONGER = { ball: 1 }; // but for these

// The fingers around it, as in hand-model.js
export const GRIP = makePose([0.75, 0.85, 0.95, 1, 1]);
// How a hand with the wand is turned, compared with an open hand held up: her thumb goes forward, so that
// the wand points ahead.
export const GRIP_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, -0.9, -0.6));

const UP = new THREE.Vector3(0, 1, 0);
const { smoothstep } = THREE.MathUtils;

function painted(geometry, color) {
  const { r, g, b } = new THREE.Color(color);
  const colors = Float32Array.from({ length: geometry.attributes.position.count * 3 }, (_, i) => [r, g, b][i % 3]);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Turned wood: thicker where she holds it, with a knob at the end. y is along the wand.
function woodGeometry() {
  const shape = [
    [0, -BEHIND], [0.0085, -BEHIND + 0.002], [0.0105, -BEHIND + 0.009], [0.007, -BEHIND + 0.018], [0.0078, -0.03], [0.0082, 0.02],
    [0.0075, 0.045], [0.0092, 0.052], [0.0068, 0.062], [0.0062, 0.12], [0.0052, 0.19], [0.0043, 0.25], [0.0058, AHEAD - 0.006], [0, AHEAD],
  ].map(([wide, y]) => new THREE.Vector2(wide, y));
  const wood = painted(new THREE.LatheGeometry(shape, 9), WOOD);
  const { position, color } = wood.attributes;
  const dark = new THREE.Color(DARK_WOOD);
  for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.05) color.setXYZ(i, dark.r, dark.g, dark.b);
  const ring = painted(new THREE.TorusGeometry(0.0078, 0.0026, 6, 14).rotateX(Math.PI / 2).translate(0, 0.057, 0), GOLD);
  const claw = painted(new THREE.TorusGeometry(0.0054, 0.0018, 6, 12).rotateX(Math.PI / 2).translate(0, AHEAD - 0.004, 0), GOLD);
  const all = mergeGeometries([wood, ring, claw]);
  const places = all.attributes.position;
  for (let i = 0; i < places.count; i++) places.setX(i, places.getX(i) + bendAt(places.getY(i)));
  all.computeVertexNormals();
  return all;
}
const bendAt = (y) => BEND * Math.sin(((y + BEHIND) / (BEHIND + AHEAD)) * Math.PI * 1.5);

export function createWand() {
  const object = new THREE.Group();
  const paint = createPaint({ vertexColors: true });
  const upTo = { value: AHEAD }; // it is drawn from the knob to here
  const inPaint = paint.onBeforeCompile;
  paint.onBeforeCompile = (shader, renderer) => {
    inPaint.call(paint, shader, renderer);
    shader.uniforms.upTo = upTo;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float along;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nalong = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float along;\nuniform float upTo;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (along > upTo) discard;');
  };
  paint.customProgramCacheKey = () => 'wand';
  const wood = new THREE.Mesh(woodGeometry(), paint);
  wood.castShadow = true;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.0085).scale(1, 1.7, 1), new THREE.MeshBasicMaterial());
  crystal.position.set(bendAt(AHEAD), AHEAD + 0.006, 0);
  const tip = new THREE.Object3D();
  tip.position.copy(crystal.position).setY(AHEAD + 0.012);
  object.add(wood, crystal, tip);

  const [front, back, along] = Array.from({ length: 3 }, () => new THREE.Vector3());
  const middleOf = (joints, to) => joints.reduce((sum, joint) => sum.add(joint), to.set(0, 0, 0)).divideScalar(joints.length);
  let share = 1;
  return {
    object,
    tip,
    // How much of it is there: 0 is gone, 1 is whole. It dissolves from the tip.
    get share() { return share; },
    set share(value) {
      share = value;
      object.visible = share > 0;
      crystal.visible = share === 1;
      wood.castShadow = share === 1;
      upTo.value = THREE.MathUtils.lerp(-BEHIND, AHEAD, share);
    },
    // Where it dissolves just now, in the world
    findEdge: (to) => object.localToWorld(to.set(0, upTo.value, 0)),
    setColor(color) { crystal.material.color.set(color).lerp(WHITE, 0.35); },

    // Lays it where the fingers close. index, little: the four joints of these fingers
    layIn(index, little) {
      middleOf(index, front);
      middleOf(little, back);
      object.position.addVectors(front, back).multiplyScalar(0.5);
      object.quaternion.setFromUnitVectors(UP, along.subVectors(front, back).normalize());
    },
    // Where its tip is, seen from what it hangs on
    findTip: (to) => to.copy(tip.position).multiply(object.scale).applyQuaternion(object.quaternion).add(object.position),
  };
}
const WHITE = new THREE.Color('#fff');

// How a spell moves the hand. t: from 0 to 1. place: aside, up and forwards (z is negative), turn: around these axes
const bell = (t) => Math.sin(Math.PI * t);
export const MOVES = {
  // A thrust
  fireball: (t, place, turn) => {
    const push = smoothstep(t, 0, 0.25) * (1 - smoothstep(t, 0.4, 1));
    place.set(-0.05 * push, 0.08 * push, -0.38 * push);
    turn.set(-0.45 * push, 0, 0);
  },
  // Up, and a strike down from above
  lightning: (t, place, turn) => {
    const lift = bell(Math.min(1, t / 0.35));
    const strike = smoothstep(t, 0.25, 0.45) * (1 - smoothstep(t, 0.55, 1));
    place.set(0, 0.2 * lift - 0.14 * strike, -0.15 * strike);
    turn.set(0.7 * lift - 0.95 * strike, 0, 0);
  },
  // A lift
  telekinesis: (t, place, turn) => {
    const lift = smoothstep(t, 0.1, 0.6) * (1 - smoothstep(t, 0.75, 1));
    const dip = bell(Math.min(1, t / 0.3));
    place.set(0, 0.24 * lift - 0.08 * dip, -0.05 * lift);
    turn.set(0.5 * lift - 0.35 * dip, 0, 0);
  },
  // A circle
  storm: (t, place, turn) => {
    const angle = t * Math.PI * 2;
    place.set(-0.15 * Math.sin(angle), 0.13 * (1 - Math.cos(angle)), -0.08 * bell(t));
    turn.set(0.35 * Math.sin(angle), 0, 0.45 * Math.sin(angle));
  },
  // A soft wave from side to side
  heal: (t, place, turn) => {
    const wave = Math.sin(t * Math.PI * 2) * bell(t);
    place.set(0.17 * wave, 0.07 * bell(t), -0.06 * bell(t));
    turn.set(0, 0, -0.5 * wave);
  },
  // A short flick from the side
  ice: (t, place, turn) => {
    const back = bell(Math.min(1, t / 0.4));
    const flick = smoothstep(t, 0.2, 0.42) * (1 - smoothstep(t, 0.5, 1));
    place.set(0.15 * back - 0.2 * flick, 0.05 * back, -0.12 * flick);
    turn.set(0, -0.5 * back + 0.6 * flick, 0.3 * back);
  },
  // Drawn back towards her, and held there
  hole: (t, place, turn) => {
    const pull = smoothstep(t, 0, 0.3) * (1 - smoothstep(t, 0.7, 1));
    place.set(0.03 * pull, 0.12 * pull, 0.2 * pull);
    turn.set(0.35 * pull, 0, -0.35 * pull);
  },
  // Slowly up, while the ball grows. When it flies off, a thrust follows.
  ball: (t, place, turn) => {
    const lift = smoothstep(t, 0, 0.7) * (1 - smoothstep(t, 0.82, 1));
    place.set(-0.12 * lift, 0.26 * lift, 0.04 * lift);
    turn.set(0.3 * lift, 0, 0.12 * Math.sin(t * 25) * lift * 0.3);
  },
};
