// Her wand: how it looks, how it lies in a hand, and how it moves with each spell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint } from './paint.js';
import { makePose } from './hand-skin.js';

const BEHIND = 0.075; // metres of it behind the middle of the fist
const AHEAD = 0.265; // and before it, up to the crystal
const TOP = AHEAD + 0.014; // the ends of its claws
const BEND = 0.007; // metres it is off a straight line
const WOOD = '#6b4630';
const DARK_WOOD = '#42291d';
const GOLD = '#f2bd4e';
export const WAND_LENGTH = BEHIND + AHEAD + 0.02;
export const MOVE_TIME = 0.5; // seconds a spell moves the hand,
export const LONGER = { ball: 1, flame: 1.1 }; // but for these

// The fingers around it, as in hand-model.js
export const GRIP = makePose([0.75, 0.85, 0.95, 1, 1]);
// How a hand with the wand is turned, compared with an open hand held up: her thumb goes forward, so that
// the wand points ahead.
export const GRIP_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, -0.9, -0.6));

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color('#fff');
const { smoothstep } = THREE.MathUtils;

function painted(geometry, color) {
  const { r, g, b } = new THREE.Color(color);
  const colors = Float32Array.from({ length: geometry.attributes.position.count * 3 }, (_, i) => [r, g, b][i % 3]);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// A tube along the wand. ring(y, angle) gives how far its skin is from the middle.
function tube(heights, around, ring, colorAt) {
  const [places, colors, index] = [[], [], []];
  heights.forEach((y, row) => {
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const far = ring(y, angle);
      places.push(Math.cos(angle) * far + bendAt(y), y, Math.sin(angle) * far + leanAt(y));
      colors.push(...colorAt(y, angle).toArray());
      const next = row * around + ((i + 1) % around);
      if (row > 0) index.push(row * around + i - around, row * around + i, next, row * around + i - around, next, next - around);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// It is not quite straight, as an old branch is.
const along01 = (y) => THREE.MathUtils.clamp((y + BEHIND) / (BEHIND + AHEAD), 0, 1);
const bendAt = (y) => BEND * Math.sin(along01(y) * Math.PI * 1.5);
const leanAt = (y) => BEND * 0.35 * Math.sin(along01(y) * Math.PI * 2.4);

// The grip is carved: a knob, and rings cut into it. Before it the branch gets thinner, with a knot.
const GRIP_END = 0.052;
const THICK = [
  [-BEHIND, 0.0015], [-BEHIND + 0.004, 0.0105], [-BEHIND + 0.012, 0.0115], [-BEHIND + 0.02, 0.0072], [-0.044, 0.0098], [-0.034, 0.0098], [-0.03, 0.0078],
  [-0.026, 0.0098], [-0.012, 0.0095], [-0.008, 0.0076], [-0.004, 0.0095], [0.012, 0.0095], [0.016, 0.0076], [0.02, 0.0095], [0.04, 0.0098], [GRIP_END, 0.0118], [0.062, 0.0085],
  [0.08, 0.0076], [0.1, 0.0072], [0.12, 0.0084], [0.135, 0.0088], [0.15, 0.0068], [0.17, 0.0062], [0.19, 0.0058], [0.21, 0.0055], [0.23, 0.0058], [0.245, 0.0072], [0.256, 0.0065],
];
const woodTurn = (y) => y * 42; // radians: how the grain winds around it
const [wood1, wood2, wood3, gold1, gold2] = [WOOD, DARK_WOOD, '#94683f', GOLD, '#fff0b0'].map((color) => new THREE.Color(color));
function woodGeometry() {
  const thick = new Map(THICK);
  return tube(THICK.map(([y]) => y), 8, (y, angle) => {
    const isBranch = y > GRIP_END;
    return thick.get(y) * (1 + (isBranch ? 0.24 : 0.05) * Math.cos(2 * (angle - woodTurn(y))));
  }, (y, angle) => {
    const ridge = Math.cos(2 * (angle - woodTurn(y)));
    if (y < GRIP_END) return thick.get(y) < 0.008 ? wood2 : wood1;
    return ridge > 0.3 ? wood3 : ridge < -0.5 ? wood2 : wood1;
  });
}

// A strip that follows a line and gets thin at its ends
function strand(line, pieces, wide, color, sides = 3) {
  const geometry = new THREE.TubeGeometry(line, pieces, 1, sides);
  const { position } = geometry.attributes;
  const [middle, corner] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (sides + 1)) / pieces;
    line.getPointAt(t, middle);
    corner.fromBufferAttribute(position, i).sub(middle).multiplyScalar(wide(t)).add(middle);
    position.setXYZ(i, ...corner.toArray());
  }
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  return painted(geometry, color);
}

// A golden vine winds up from the grip to the claws, with small leaves.
const VINE = { from: 0.05, to: 0.248, turns: 3.2, leaves: 6 };
class Vine extends THREE.Curve {
  getPoint(t, to = new THREE.Vector3()) {
    const y = THREE.MathUtils.lerp(VINE.from, VINE.to, t);
    const angle = t * VINE.turns * Math.PI * 2;
    const far = THREE.MathUtils.lerp(0.0112, 0.0078, t);
    return to.set(Math.cos(angle) * far + bendAt(y), y, Math.sin(angle) * far + leanAt(y));
  }
}
function vineGeometry() {
  const line = new Vine();
  const leaves = Array.from({ length: VINE.leaves }, (_, i) => {
    const t = (i + 0.6) / VINE.leaves;
    const root = line.getPoint(t);
    const out = new THREE.Vector3(root.x - bendAt(root.y), 0, root.z - leanAt(root.y)).normalize();
    const side = new THREE.Vector3(-out.z, 0, out.x);
    const at = (away, up, aside) => root.clone().addScaledVector(out, away).addScaledVector(UP, up).addScaledVector(side, aside).toArray();
    const [foot, end, left, right] = [at(0, 0, 0), at(0.0028, 0.017, 0), at(0.002, 0.0075, 0.0042), at(0.002, 0.0075, -0.0042)];
    const leaf = new THREE.BufferGeometry();
    leaf.setAttribute('position', new THREE.Float32BufferAttribute([foot, left, end, foot, end, right].flat(), 3));
    leaf.setIndex([0, 1, 2, 3, 4, 5, 2, 1, 0, 5, 4, 3]); // both sides
    leaf.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill(out.toArray()).flat(), 3));
    return painted(leaf, gold2);
  });
  return mergeGeometries([strand(line, 40, () => 0.0023, gold1), ...leaves]);
}

// Four small claws of wood that grow out of the end and close around the crystal
const CLAWS = 4;
function clawGeometry() {
  return mergeGeometries(Array.from({ length: CLAWS }, (_, i) => {
    const angle = ((i + 0.5) / CLAWS) * Math.PI * 2;
    const line = new THREE.CatmullRomCurve3([[0.003, 0.246], [0.011, 0.257], [0.0142, 0.268], [0.0098, 0.28]].map(([far, y]) => (
      new THREE.Vector3(Math.cos(angle) * far + bendAt(y), y, Math.sin(angle) * far + leanAt(y)))));
    return strand(line, 6, (t) => 0.0032 * (1 - t) + 0.0007, wood3);
  }));
}

// A crystal with six sides. Each side has its own brightness, so that it sparkles without light.
const CRYSTAL = { middle: AHEAD + 0.006, half: 0.022, wide: 0.0105 };
function crystalGeometry() {
  const { half, wide } = CRYSTAL;
  const shape = [[0, -half], [wide, -half * 0.45], [wide * 0.92, half * 0.35], [0, half]].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(shape, 6).toNonIndexed();
  const { count } = geometry.attributes.position;
  const shades = Float32Array.from({ length: count * 3 }, (_, i) => [1, 0.62, 0.86, 0.7, 1, 0.78, 0.92][Math.floor(i / 9) % 7]);
  return geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
}

const ASLEEP = 0.32; // how bright the crystal is while the spell is not ready
const FLASH_TIME = 0.55; // seconds it flashes when it wakes, or when another spell is chosen

export function createWand() {
  const object = new THREE.Group();
  const paint = createPaint({ vertexColors: true });
  const upTo = { value: TOP }; // it is drawn from the knob to here
  const shine = { color: { value: new THREE.Color('#fff') }, awake: { value: 1 }, flash: { value: 0 } };
  const inPaint = paint.onBeforeCompile;
  paint.onBeforeCompile = (shader, renderer) => {
    inPaint.call(paint, shader, renderer);
    Object.assign(shader.uniforms, { upTo, crystalColor: shine.color, awake: shine.awake, flash: shine.flash });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float along;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nalong = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float along;\nuniform float upTo, awake, flash;\nuniform vec3 crystalColor;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (along > upTo) discard;')
      // The crystal lights the claws, and when it wakes a light runs down the wand.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float runs = (along - mix(-0.02, 0.27, flash)) / 0.022;
        totalEmissiveRadiance += crystalColor * (0.45 * awake * smoothstep(0.215, 0.275, along) + 0.9 * step(0.001, flash) * exp(-runs * runs));`);
  };
  paint.customProgramCacheKey = () => 'wand';
  const [wood, vine, claws] = [['wood', woodGeometry()], ['vine', vineGeometry()], ['claws', clawGeometry()]].map(([name, geometry]) => {
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.name = name;
    return mesh;
  });
  wood.castShadow = true;
  const crystal = new THREE.Mesh(crystalGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  crystal.name = 'crystal';
  crystal.position.set(bendAt(AHEAD), CRYSTAL.middle, leanAt(AHEAD));
  const tip = new THREE.Object3D();
  tip.position.copy(crystal.position).setY(AHEAD + 0.02);
  object.add(wood, vine, claws, crystal, tip);

  const chosen = new THREE.Color('#fff');
  let awake = 1;
  let flash = 0; // from 1 to 0
  function lightUp() {
    crystal.material.color.copy(chosen).lerp(WHITE, 0.12 + 0.5 * flash).multiplyScalar(awake * (1 + 0.45 * flash));
    crystal.scale.setScalar(1 + 0.16 * flash);
    shine.color.value.copy(chosen);
    shine.awake.value = awake;
    shine.flash.value = flash;
  }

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
      upTo.value = THREE.MathUtils.lerp(-BEHIND, TOP, share);
    },
    // Where it dissolves just now, in the world
    findEdge: (to) => object.localToWorld(to.set(0, upTo.value, 0)),
    setColor(color) {
      const before = chosen.getHex();
      if (chosen.set(color).getHex() !== before) flash = 1;
      lightUp();
    },
    // The crystal sleeps while the spell is not ready, and flashes when it is again.
    // left: 1 just after a cast, 0 when the spell is ready
    wake(dt, { left = 0 } = {}) {
      const isReady = left < 0.02;
      const wanted = isReady ? 1 : ASLEEP + 0.25 * (1 - left);
      if (isReady && awake < 0.75) flash = 1;
      awake = isReady && awake < 0.75 ? 1 : awake + (wanted - awake) * (1 - Math.exp(-dt * 14));
      flash = Math.max(0, flash - dt / FLASH_TIME);
      lightUp();
    },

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
  // Drawn back in a circle, then far out, where it trembles while the dragon pours from it
  flame: (t, place, turn) => {
    const back = bell(Math.min(1, t / 0.3));
    const out = smoothstep(t, 0.22, 0.36) * (1 - smoothstep(t, 0.75, 1));
    const shiver = Math.sin(t * 60) * out * 0.008;
    place.set(0.16 * back - 0.08 * out + shiver, 0.16 * back + 0.06 * out, 0.12 * back - 0.34 * out);
    turn.set(0.6 * back - 0.4 * out, -0.4 * back, 0.3 * back + shiver * 6);
  },
};
