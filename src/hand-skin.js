// The skin of the hand: one smooth surface around 21 joints, which bends with them.
// It is made once, around an open hand, and then moved by bones.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint } from './paint.js';

const CELL = 0.0036; // metres; smaller is smoother and slower to make
const BLEND = 0.012; // how softly fingers grow out of the palm
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
// Round and small, as the rest of her
const THICK = [
  [0.0191, 0.0145, 0.0128, 0.0099],
  [0.013, 0.0114, 0.01, 0.0079],
  [0.0132, 0.0117, 0.0102, 0.0081],
  [0.0128, 0.0111, 0.0097, 0.0078],
  [0.0118, 0.0097, 0.0086, 0.007],
];
const PALM_WIDTH = 0.62; // at the wrist, compared with the knuckles
const ARM_LENGTH = 0.07;

// Joint positions of a made-up hand. Each curl goes from 0, straight, to 1, closed.
export function makePose([thumb, ...curls]) {
  const joints = [new THREE.Vector3(0, 0, 0)];
  const open = [[-0.026, 0.022, -0.008], [-0.05, 0.048, -0.016], [-0.068, 0.075, -0.02], [-0.08, 0.1, -0.022]];
  const closed = [[-0.026, 0.022, -0.012], [-0.043, 0.046, -0.032], [-0.03, 0.066, -0.05], [-0.006, 0.072, -0.056]];
  open.forEach((place, i) => joints.push(new THREE.Vector3(...place).lerp(new THREE.Vector3(...closed[i]), thumb)));
  const fingers = [[-0.031, 0.09, 0.95], [-0.0085, 0.095, 1.05], [0.0145, 0.09, 1], [0.0355, 0.08, 0.8]];
  fingers.forEach(([x, y, length], i) => {
    const joint = new THREE.Vector3(x, y, 0);
    joints.push(joint.clone());
    let angle = 0.1;
    for (const bone of [0.042, 0.026, 0.021]) {
      angle += curls[i] * 1.35;
      joint.add(new THREE.Vector3(x * 0.12, Math.cos(angle) * bone * length, -Math.sin(angle) * bone * length));
      joints.push(joint.clone());
    }
  });
  return joints;
}
const REST = makePose([0, 0, 0, 0, 0]);

// How far a point is from the line between a and b, and how far along it
function toLine(point, a, b) {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const z = b.z - a.z;
  const along = Math.max(0, Math.min(1, ((point.x - a.x) * x + (point.y - a.y) * y + (point.z - a.z) * z) / (x * x + y * y + z * z)));
  return { along, distance: Math.hypot(point.x - a.x - x * along, point.y - a.y - y * along, point.z - a.z - z * along) };
}
function toRod(point, a, b, thickA, thickB) {
  const { along, distance } = toLine(point, a, b);
  return distance - thickA - (thickB - thickA) * along;
}
function melt(a, b, softness) {
  const h = Math.max(softness - Math.abs(a - b), 0) / softness;
  return Math.min(a, b) - (h * h * softness) / 4;
}

const PALM_RODS = [5, 9, 13, 17].map((i) => {
  const wrist = new THREE.Vector3(REST[i].x * PALM_WIDTH, 0, 0);
  return { wrist, knuckle: REST[i], arm: wrist.clone().setY(-ARM_LENGTH) };
});

const KNUCKLES = [5, 9, 13, 17].map((i) => REST[i]); // they stand out on the back of the hand

function toPalm(point) {
  let nearest = 1;
  for (const { wrist, knuckle, arm } of PALM_RODS) {
    nearest = melt(nearest, toRod(point, wrist, knuckle, 0.0145, 0.0118), BLEND);
    nearest = melt(nearest, toRod(point, arm, wrist, 0.0155, 0.0145), BLEND);
  }
  if (point.z > 0 && point.y > 0.06) for (const { x, y } of KNUCKLES) nearest = melt(nearest, Math.hypot(point.x - x, point.y - y, point.z - 0.0032) - 0.0094, 0.01);
  return melt(nearest, toRod(point, REST[0], REST[1], 0.016, THICK[0][0]), BLEND);
}

// Below zero is inside the hand.
function toHand(point) {
  const palm = toPalm(point);
  let nearest = palm;
  FINGERS.forEach((finger, f) => {
    let toFinger = 1;
    for (let i = 0; i < 3; i++) {
      toFinger = Math.min(toFinger, toRod(point, REST[finger[i]], REST[finger[i + 1]], THICK[f][i], THICK[f][i + 1]));
    }
    nearest = Math.min(nearest, melt(palm, toFinger, BLEND)); // fingers do not grow together
  });
  return nearest;
}

// Surface nets: one corner of the surface in each cell that it passes through.
function wrapSurface(distanceTo, box) {
  const size = box.getSize(new THREE.Vector3()).divideScalar(CELL).ceil();
  const [nx, ny, nz] = [size.x + 1, size.y + 1, size.z + 1];
  const at = (x, y, z) => x + nx * (y + ny * z);
  const point = new THREE.Vector3();
  const values = new Float32Array(nx * ny * nz);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    values[at(x, y, z)] = distanceTo(point.set(x, y, z).multiplyScalar(CELL).add(box.min));
  }

  const positions = [];
  const index = [];
  const corners = new Map();
  const steps = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const sum = new THREE.Vector3();
    let crossings = 0;
    steps.forEach(([sx, sy, sz], axis) => {
      const [u, v] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const [cx, cy, cz] = [0, 1, 2].map((k) => [x, y, z][k] + u[k] * i + v[k] * j);
        const a = values[at(cx, cy, cz)];
        const b = values[at(cx + sx, cy + sy, cz + sz)];
        if (a < 0 === b < 0) continue;
        const t = a / (a - b);
        sum.add(point.set(cx + sx * t, cy + sy * t, cz + sz * t));
        crossings++;
      }
    });
    if (crossings === 0) continue;
    corners.set(at(x, y, z), positions.length / 3);
    sum.multiplyScalar(CELL / crossings).add(box.min);
    positions.push(sum.x, sum.y, sum.z);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const here = values[at(x, y, z)] < 0;
    steps.forEach((step, axis) => {
      if (here === values[at(x + step[0], y + step[1], z + step[2])] < 0) return;
      const [u, v] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
      const [a, b, c, d] = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => corners.get(
        at(x - u[0] * i - v[0] * j, y - u[1] * i - v[1] * j, z - u[2] * i - v[2] * j),
      ));
      index.push(...(here ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    });
  }
  return { positions, index };
}

// Bone 0 is the palm, 1 the arm, then three for each finger.
const BONES = FINGERS.flatMap((finger) => [0, 1, 2].map((i) => [finger[i], finger[i + 1]]));

// The four bones that pull hardest on a point of the skin
function pullsOn(point) {
  const palm = Math.min(...PALM_RODS.map((r) => toLine(point, r.wrist, r.knuckle).distance), toLine(point, REST[0], REST[1]).distance);
  const arm = Math.min(...PALM_RODS.map((r) => toLine(point, r.arm, r.wrist).distance));
  const distances = BONES.map(([a, b]) => toLine(point, REST[a], REST[b]).distance);
  const mine = Math.floor(distances.indexOf(Math.min(...distances)) / 3);
  const pulls = [palm, arm, ...distances].map((distance, i) => {
    const isOtherFinger = i > 1 && Math.floor((i - 2) / 3) !== mine;
    return { bone: i, pull: isOtherFinger ? 0 : (distance + 0.002) ** -6 };
  }).sort((a, b) => b.pull - a.pull).slice(0, 4);
  const total = pulls.reduce((sum, p) => sum + p.pull, 0);
  return pulls.map((p) => ({ bone: p.bone, pull: p.pull / total }));
}

// Painted as in an anime: rosy at the knuckles and tips, and darker where a finger lies beside another, so that
// they can be told apart in a fist too. The number is what the colour of the skin is multiplied with.
const [ROSY, FOLD] = [new THREE.Color(1.04, 0.86, 0.82), new THREE.Color(0.7, 0.52, 0.5)];
const { smoothstep } = THREE.MathUtils;
function paintSkin(point, normal, paint) {
  let rosy = 0;
  const isBack = smoothstep(normal.z, 0, 0.6);
  FINGERS.forEach((finger, f) => finger.forEach((joint, i) => {
    const far = point.distanceTo(REST[joint]);
    if (far > 0.017 || (f === 0 && i === 0)) return;
    rosy = Math.max(rosy, (1 - smoothstep(far, 0.006, 0.017)) * (i === 3 ? 0.8 : 0.75 * isBack));
  }));
  const isFinger = smoothstep(point.y, 0.082, 0.096) * (point.x > -0.045 ? 1 : 0);
  const between = isFinger * smoothstep(Math.abs(normal.x), 0.4, 0.85);
  return paint.setRGB(1, 1, 1).lerp(ROSY, rosy).lerp(FOLD, between);
}

// A nail for each finger: a small flat shell on the back of its tip, which moves with the last bone
function addNails({ positions, index, colors, bones, pulls }) {
  const shell = mergeVertices(new THREE.SphereGeometry(1, 12, 8).deleteAttribute('uv').deleteAttribute('normal'));
  const { position } = shell.attributes;
  const at = new THREE.Vector3();
  const [along, out, wide] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  FINGERS.forEach((finger, f) => {
    const [from, tip, thick] = [REST[finger[2]], REST[finger[3]], THICK[f][3]];
    along.subVectors(tip, from).normalize();
    out.set(f === 0 ? -0.35 : 0, 0, 1).projectOnPlane(along).normalize();
    wide.crossVectors(along, out);
    const first = positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i);
      const bow = 1 - 0.3 * at.x * at.x; // it follows the round finger
      const [x, y, z] = [at.x * thick * 0.72, at.y * thick * 0.95 + thick * 0.12, thick * (0.86 * bow + 0.13 * at.z)];
      positions.push(...at.copy(tip).addScaledVector(wide, x).addScaledVector(along, y).addScaledVector(out, z).toArray());
      colors.push(1.16, 1.12, 1.16);
      bones.push(2 + f * 3 + 2, 0, 0, 0);
      pulls.push(1, 0, 0, 0);
    }
    for (const i of shell.index.array) index.push(first + i);
  });
}

// The same for every hand, and slow to make, so it is made once.
let shape = null;
function createShape() {
  const box = new THREE.Box3().setFromPoints(REST).expandByScalar(0.024);
  box.min.y -= ARM_LENGTH;
  const { positions, index } = wrapSurface(toHand, box);
  const bones = [];
  const pulls = [];
  for (let i = 0; i < positions.length; i += 3) {
    const four = pullsOn(new THREE.Vector3().fromArray(positions, i));
    bones.push(...four.map((p) => p.bone));
    pulls.push(...four.map((p) => p.pull));
  }
  const bare = new THREE.BufferGeometry();
  bare.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bare.setIndex(index);
  bare.computeVertexNormals();
  const colors = [];
  const [point, normal, paint] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
  for (let i = 0; i < positions.length / 3; i++) {
    colors.push(...paintSkin(point.fromArray(positions, i * 3), normal.fromBufferAttribute(bare.attributes.normal, i), paint).toArray());
  }
  addNails({ positions, index, colors, bones, pulls });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pulls, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function createSkin(color = '#d99a6c') {
  shape ??= createShape();
  const geometry = shape.clone();
  const mesh = new THREE.SkinnedMesh(geometry, createPaint({ color, vertexColors: true }));
  mesh.frustumCulled = false;
  const skeleton = Array.from({ length: BONES.length + 2 }, () => new THREE.Bone());
  for (const bone of skeleton) bone.matrixAutoUpdate = false;
  mesh.add(...skeleton);
  mesh.bind(new THREE.Skeleton(skeleton, skeleton.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  return mesh;
}

const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
function palmTurn(joints, turn) {
  Y.subVectors(joints[9], joints[0]).normalize();
  X.subVectors(joints[17], joints[5]);
  X.addScaledVector(Y, -X.dot(Y)).normalize();
  Z.crossVectors(X, Y);
  return turn.setFromRotationMatrix(matrix.makeBasis(X, Y, Z));
}

const matrix = new THREE.Matrix4();
const part = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const bend = new THREE.Quaternion();
const was = new THREE.Vector3();
const is = new THREE.Vector3();
const palmRest = palmTurn(REST, new THREE.Quaternion()).invert();
const palmNow = new THREE.Quaternion();

// How a hand is turned, compared with an open hand held up
export const handTurn = (joints, to) => palmTurn(joints, to).multiply(palmRest);

// Moves the rest line a–b onto the line from–to. turn holds the turn of the bone before it.
function setBone(bone, a, b, from, to) {
  was.subVectors(b, a);
  is.subVectors(to, from);
  const longer = is.length() / was.length();
  was.normalize();
  bend.setFromUnitVectors(is.copy(was).applyQuaternion(turn), Z.subVectors(to, from).normalize());
  turn.premultiply(bend);
  const { x, y, z } = was;
  const k = longer - 1;
  matrix.set(1 + k * x * x, k * x * y, k * x * z, 0, k * x * y, 1 + k * y * y, k * y * z, 0, k * x * z, k * y * z, 1 + k * z * z, 0, 0, 0, 0, 1);
  bone.matrix.makeTranslation(from).multiply(part.makeRotationFromQuaternion(turn)).multiply(matrix)
    .multiply(part.makeTranslation(-a.x, -a.y, -a.z));
}

const armRest = new THREE.Vector3(0, -1, 0);
const armNow = new THREE.Vector3();

// Bends the skin so that it fits these joints. elbow is where the arm comes from.
export function placeBones(mesh, joints, elbow) {
  const { bones } = mesh.skeleton;
  handTurn(joints, palmNow);
  turn.copy(palmNow);
  setBone(bones[0], REST[0], REST[9], joints[0], joints[9]);
  turn.copy(palmNow);
  armNow.subVectors(elbow, joints[0]).normalize().add(joints[0]);
  setBone(bones[1], REST[0], armRest, joints[0], armNow);
  BONES.forEach(([a, b], i) => {
    if (i % 3 === 0) turn.copy(palmNow);
    setBone(bones[i + 2], REST[a], REST[b], joints[a], joints[b]);
  });
}
