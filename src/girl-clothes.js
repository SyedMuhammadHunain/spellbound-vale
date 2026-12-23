// Her hat, robe, cape, sleeves and long hair, and how they swing.
// Each one is a tube of rings. The first rings sit on her body, the others hang from them in chains.
import * as THREE from 'three';
import { createPaint } from './paint.js';

const STEP = 1 / 60;
const MOST_STEPS = 4; // for one picture, on a slow computer
const GRAVITY = 9.8;
const DAMPING = 0.93; // speed that is left after each step
const CARRIED = 0.86; // how much the air around her goes along with her
const RISE = 0.12; // the share of a push from below that lifts her robe
const LINING = 0.6; // where in the robe the lining is, from belt to hem
const SLIP_MOST = 2.8; // metres per second that the air holds her clothes back, however fast she is
const SLIP_ROBE = 0.2; // and her robe, once it is gathered around her legs
const JUMP = 3; // metres in one picture; more is not flying but a jump to another place
const WIND = 1.6;
const STORM_WIND = 22;
const FLOOR_GAP = 0.02;
const NEIGHBOUR = 0.9;
const SIDEWAYS = 0.15;
const TOES = 1.5; // her boots go on in front of the last bone, in lengths of that bone
const SOFT = 0.4; // how much a piece of the robe hangs like the pieces beside it

export const ROBE_COLOR = '#4b2a86';
const GOLD = '#d9a441';
const HAIR_COLOR = '#4a2d1e';
const LEATHER = '#4a2f1d';

const { lerp, clamp } = THREE.MathUtils;

// Which way the air pushes at a place. wind is as world.js has it.
export function windAt(place, { time, storm }, push) {
  const gust = 0.6 + 0.4 * Math.sin(time * 1.7 + place.x * 0.3);
  push.set(Math.sin(time * 0.31), 0, Math.cos(time * 0.23)).multiplyScalar(WIND * gust);
  const dx = place.x - storm.x;
  const dz = place.z - storm.y;
  const distance = Math.hypot(dx, dz) + 0.001;
  const pull = storm.w * STORM_WIND * Math.exp(-(distance ** 2) / 300) * (1 + 0.4 * Math.sin(time * 9));
  push.x += (-dz / distance) * pull;
  push.z += (dx / distance) * pull;
  return push;
}

// One colour, with a golden edge at the end if wanted
function paint(color, edge = 0) {
  const SIZE = 64;
  const pixels = new Uint8Array(SIZE * 4);
  for (let i = 0; i < SIZE; i++) {
    const { r, g, b } = new THREE.Color(i / SIZE > 1 - edge ? GOLD : color).convertLinearToSRGB();
    pixels.set([r * 255, g * 255, b * 255, 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, 1, SIZE);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return createPaint({ map, side: THREE.DoubleSide });
}

// The shapes, for a girl with stretched arms who looks along z. t goes from the first ring to
// the last, angle once around it. A stiff end hardly swings.
const oval = (x, y, z, wide, deep, angle) => [x + Math.sin(angle) * wide, y, z + Math.cos(angle) * deep];

const HAT_BACK = 0.3; // the hat sits on the back of her head, so that her face is seen
const HAT = [ // height, radius, how far back
  [1.685, 0.285, 0], [1.71, 0.21, 0], [1.722, 0.14, 0], [1.8, 0.118, -0.01], [1.89, 0.092, -0.025], [1.98, 0.068, -0.05],
  [2.06, 0.047, -0.09], [2.115, 0.032, -0.145], [2.135, 0.018, -0.205], [2.12, 0.004, -0.26],
];

const sleeve = (side) => ({
  bone: `lowerarm_${side}`,
  rows: 7,
  columns: 20,
  chains: 10,
  stiff: 0.03,
  material: () => paint(ROBE_COLOR, 0.09),
  avoid: [['lowerarm', 'hand', 0.05]].map(([a, b, r]) => [`${a}_${side}`, `${b}_${side}`, r]),
  shape(t, angle) {
    const radius = lerp(0.066, 0.165, t ** 1.4);
    return [(side === 'l' ? 1 : -1) * lerp(0.35, 0.625, t), 1.42 + Math.sin(angle) * radius, -0.055 + Math.cos(angle) * radius];
  },
});

const PARTS = {
  robe: {
    bone: 'pelvis',
    rows: 11,
    columns: 40,
    chains: 20,
    stiff: 0.035,
    isAround: true, // the legs can never get to the other side of it
    material: () => paint(ROBE_COLOR, 0.045),
    avoid: ['l', 'r'].flatMap((side) => [
      [`thigh_${side}`, `calf_${side}`, 0.15], [`calf_${side}`, `foot_${side}`, 0.15], [`foot_${side}`, `ball_${side}`, 0.1, TOES],
    ]),
    shape(t, angle) {
      const fold = 1 + 0.09 * t * Math.cos(angle * 10);
      const open = t ** 0.6;
      return oval(0, lerp(1.09, 0.13, t), -0.02, lerp(0.158, 0.43, open) * fold, lerp(0.132, 0.41, open) * fold, angle);
    },
  },
  cape: {
    bone: 'spine_03',
    rows: 7,
    columns: 32,
    chains: 16,
    stiff: 0.06,
    material: () => paint(ROBE_COLOR, 0.1),
    avoid: [
      ['upperarm_l', 'upperarm_r', 0.12], ['spine_02', 'spine_03', 0.16],
      ['upperarm_l', 'lowerarm_l', 0.085], ['upperarm_r', 'lowerarm_r', 0.085],
    ],
    shape(t, angle) {
      const open = Math.sin((t * Math.PI) / 2);
      return oval(0, lerp(1.54, 1.2, t), lerp(-0.045, -0.02, t), lerp(0.085, 0.31, open), lerp(0.085, 0.19, open), angle);
    },
  },
  hat: {
    bone: 'Head',
    rows: HAT.length,
    columns: 28,
    chains: 1,
    pinned: 4,
    stiff: 0.05,
    material: () => paint(ROBE_COLOR),
    avoid: [],
    shape(t, angle) {
      const [height, radius, back] = HAT[Math.round(t * (HAT.length - 1))];
      const wave = radius > 0.2 ? 0.018 * Math.cos(angle * 2 + 0.6) : 0;
      const [x, y, z] = oval(0, height + wave, back - 0.02, radius, radius * 1.1, angle);
      return [x, y + 0.012 + z * HAT_BACK, z - (y - 1.7) * HAT_BACK];
    },
  },
  hair: {
    bone: 'Head',
    rows: 9,
    columns: 14,
    chains: 1,
    stiff: 0.03,
    material: () => paint(HAIR_COLOR),
    avoid: [['upperarm_l', 'upperarm_r', 0.17], ['spine_01', 'spine_03', 0.21]],
    shape(t, angle) {
      const width = 0.115 * (1 - clamp((t - 0.5) * 2, 0, 1) ** 2 * 0.93);
      const back = lerp(-0.1, -0.27, Math.sin(Math.min(t * 2, 1) * (Math.PI / 2)));
      return oval(0, lerp(1.68, 1.02, t), back, width, 0.045 * (1 - 0.8 * t ** 3), angle);
    },
  },
  sleeve_l: sleeve('l'),
  sleeve_r: sleeve('r'),
};

function createTube(name, part, bones, bind) {
  const { rows, columns, chains, pinned = 1, stiff, shape, avoid, isAround } = part;
  const bone = bones[part.bone];
  const corner = (row, column) => new THREE.Vector3(...shape(row / (rows - 1), (column / columns) * Math.PI * 2));
  const rest = []; // the corners, seen from the bone
  const hung = []; // the chains, seen from the bone
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) rest.push(corner(row, column).applyMatrix4(bind.get(bone)));
    for (let chain = 0; chain < chains; chain++) {
      const point = new THREE.Vector3();
      if (chains > 1) point.copy(rest[row * columns + (chain * columns) / chains]);
      else for (let column = 0; column < columns; column++) point.addScaledVector(rest[row * columns + column], 1 / columns);
      hung.push(point);
    }
  }
  const lengths = hung.map((point, i) => (i < chains ? 0 : point.distanceTo(hung[i - chains])));
  const make = () => hung.map(() => new THREE.Vector3());
  const [target, wanted, now, before, offset] = [make(), make(), make(), make(), make()];

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(rest.length * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  const normals = new Float32Array(rest.length * 3);
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(rest.flatMap((_, i) => [0.5, Math.floor(i / columns) / (rows - 1)]), 2));
  const index = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns; column++) {
      const [a, b] = [row * columns + column, row * columns + ((column + 1) % columns)];
      index.push(a, a + columns, b, b, a + columns, b + columns);
    }
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, part.material());
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // A piece of cloth across the inside of the robe, so that nobody can look up into it
  let lining = null;
  if (isAround) {
    const inside = new THREE.BufferGeometry();
    inside.setAttribute('position', new THREE.BufferAttribute(new Float32Array((columns + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    inside.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((columns + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    inside.setIndex(Array.from({ length: columns }, (_, i) => [columns, i, (i + 1) % columns]).flat());
    lining = new THREE.Mesh(inside, createPaint({ color: ROBE_COLOR, side: THREE.DoubleSide }));
    lining.name = 'lining';
    lining.frustumCulled = false;
  }
  function drawLining() {
    const { position, normal } = lining.geometry.attributes;
    const from = Math.round((rows - 1) * LINING) * columns;
    side.set(0, 0, 0);
    for (let i = 0; i < columns; i++) {
      position.copyAt(i, geometry.attributes.position, from + i);
      side.addScaledVector(move.fromBufferAttribute(position, i), 1 / columns);
    }
    position.setXYZ(columns, side.x, side.y, side.z);
    for (let i = 0; i <= columns; i++) normal.setXYZ(i, -axis.x, -axis.y, -axis.z);
    position.needsUpdate = normal.needsUpdate = true;
  }

  const place = new THREE.Vector3();
  const lastPlace = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  const lastFacing = new THREE.Quaternion();
  const move = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const axis = new THREE.Vector3(); // along her body: straight up while she stands
  const boneAxis = new THREE.Vector3(0, 1, 0).transformDirection(bind.get(bone));
  const fromAxis = (to, point) => to.subVectors(point, place).addScaledVector(axis, -to.dot(axis));
  const side = new THREE.Vector3();
  const toLine = ([from, to, radius, longer = 1]) => ({ from: bones[from], to: bones[to], radius, longer, line: new THREE.Line3() });
  const lines = avoid.map(toLine);
  const reaches = new Float32Array(chains);
  let isNew = true;

  // Moves a point outwards until the leg is behind it, also if the leg went through in one step.
  function keepOutside(point, { start, end }, radius) {
    side.subVectors(end, start);
    side.addScaledVector(outward, -side.dot(outward));
    move.subVectors(point, start);
    const nearest = clamp(move.dot(side) / (side.lengthSq() + 1e-9), 0, 1);
    for (const share of [0, nearest, 1]) {
      move.lerpVectors(start, end, share).sub(point);
      const ahead = move.dot(outward);
      const beside = move.lengthSq() - ahead * ahead;
      if (beside < radius * radius) point.addScaledVector(outward, Math.max(0, ahead + Math.sqrt(radius * radius - beside)));
    }
  }

  // Cloth has no spikes and no gaps: where one chain is pushed out, its neighbours come along.
  function smooth(row, gathered) {
    const reach = (chain) => {
      const i = row * chains + chain;
      return move.subVectors(now[i], place).dot(fromAxis(side, target[i]).normalize());
    };
    for (let sweep = 0; sweep < 2; sweep++) {
      for (let chain = 0; chain < chains; chain++) {
        const i = row * chains + chain;
        const next = row * chains + ((chain + 1) % chains);
        const last = row * chains + ((chain + chains - 1) % chains);
        move.subVectors(now[next], target[next]).add(side.subVectors(now[last], target[last])).multiplyScalar(0.5);
        move.add(target[i]).sub(now[i]).multiplyScalar(SOFT * (1 - 0.6 * gathered));
        now[i].add(move);
        before[i].add(move);
      }
    }
    for (let chain = 0; chain < chains; chain++) reaches[chain] = reach(chain);
    for (let sweep = 0; sweep < 3; sweep++) {
      for (let chain = 0; chain < chains; chain++) {
        const next = Math.max(reaches[(chain + 1) % chains], reaches[(chain + chains - 1) % chains]);
        reaches[chain] = Math.max(reaches[chain], next * NEIGHBOUR);
      }
    }
    for (let chain = 0; chain < chains; chain++) {
      const point = now[row * chains + chain];
      const missing = reaches[chain] - reach(chain); // this also sets side
      point.addScaledVector(side, missing);
      move.subVectors(point, target[row * chains + chain]);
      move.addScaledVector(side, -move.dot(side)).addScaledVector(axis, -move.dot(axis));
      point.addScaledVector(move, -SIDEWAYS); // and it does not twist around her
    }
  }

  // The cloth between two corners goes straight, so a knee could come through there although no
  // corner touches it. Its middle is kept outside too, and takes both corners along.
  const middle = new THREE.Vector3();
  const pushed = new THREE.Vector3();
  function coverBetween(first, second) {
    middle.addVectors(now[first], now[second]).multiplyScalar(0.5);
    fromAxis(outward, pushed.addVectors(target[first], target[second]).multiplyScalar(0.5)).normalize();
    pushed.copy(middle);
    for (const { line, radius } of lines) keepOutside(pushed, line, radius);
    pushed.sub(middle);
    if (pushed.lengthSq() < 1e-8) return;
    if (first >= pinned * chains) now[first].add(pushed);
    now[second].add(pushed);
  }
  function cover() {
    for (let i = pinned * chains; i < now.length; i++) offset[i].subVectors(now[i], before[i]);
    for (let i = pinned * chains; i < now.length; i++) {
      fromAxis(outward, target[i]).normalize();
      for (const { line, radius } of lines) keepOutside(now[i], line, radius);
      coverBetween(i - chains, i);
      const next = (i + 1) % chains === 0 ? i + 1 - chains : i + 1;
      coverBetween(i, next);
    }
    // A leg moves the cloth, but does not throw it.
    for (let i = pinned * chains; i < now.length; i++) before[i].subVectors(now[i], offset[i]);
  }

  function step(push, floor, gathered, isLast) {
    for (let i = pinned * chains; i < now.length; i++) {
      const point = now[i];
      const t = Math.floor(i / chains) / (rows - 1);
      move.subVectors(point, before[i]).multiplyScalar(DAMPING);
      before[i].copy(point);
      point.add(move).addScaledVector(push, STEP * STEP * t);
      point.y -= GRAVITY * STEP * STEP * t;
      point.lerp(wanted[i], lerp(0.35, stiff + gathered * 0.12, Math.sqrt(t)));
      const above = now[i - chains];
      move.subVectors(point, above).setLength(lengths[i]);
      point.addVectors(above, move);
      if (isAround) fromAxis(outward, target[i]).normalize();
      for (const { line, radius } of lines) {
        if (isAround) {
          keepOutside(point, line, radius);
          continue;
        }
        line.closestPointToPoint(point, true, move);
        const distance = move.distanceTo(point);
        if (distance < radius && distance > 1e-5) point.sub(move).multiplyScalar(radius / distance).add(move);
      }
      point.y = Math.max(point.y, floor.height + (point.x - floor.x) * floor.slopeX + (point.z - floor.z) * floor.slopeZ + FLOOR_GAP);
    }
    if (!isAround) return;
    for (let row = pinned; row < rows; row++) smooth(row, gathered);
    if (isLast) for (let sweep = 0; sweep < 2; sweep++) cover();
  }

  // Puts the corners around the chains. Written with plain numbers, because it is done for
  // hundreds of corners in every picture.
  function draw() {
    const m = bone.matrixWorld.elements;
    for (let row = 0, i = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++, i++) {
        const along = (column * chains) / columns;
        const chain = Math.floor(along);
        const share = along - chain;
        const a = offset[row * chains + chain];
        const b = offset[row * chains + ((chain + 1) % chains)];
        const { x, y, z } = rest[i];
        positions[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12] + a.x + (b.x - a.x) * share;
        positions[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13] + a.y + (b.y - a.y) * share;
        positions[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] + a.z + (b.z - a.z) * share;
      }
    }
    // Which way each corner faces: across the lines to its neighbours. Three.js makes it length 1.
    const p = positions;
    for (let row = 0, i = 0; row < rows; row++) {
      const up = (row > 0 ? -columns : 0) * 3;
      const down = (row < rows - 1 ? columns : 0) * 3;
      for (let column = 0; column < columns; column++, i += 3) {
        const next = (column === columns - 1 ? 1 - columns : 1) * 3;
        const last = (column === 0 ? columns - 1 : -1) * 3;
        const [ax, ay, az] = [p[i + down] - p[i + up], p[i + down + 1] - p[i + up + 1], p[i + down + 2] - p[i + up + 2]];
        const [bx, by, bz] = [p[i + next] - p[i + last], p[i + next + 1] - p[i + last + 1], p[i + next + 2] - p[i + last + 2]];
        normals[i] = ay * bz - az * by;
        normals[i + 1] = az * bx - ax * bz;
        normals[i + 2] = ax * by - ay * bx;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  }

  return {
    meshes: lining ? [mesh, lining] : [mesh],
    // gathered: how far the robe closes around her legs, from 0 on land to 1
    update(dt, steps, push, floor, gathered) {
      hung.forEach((point, i) => target[i].copy(point).applyMatrix4(bone.matrixWorld));
      place.setFromMatrixPosition(bone.matrixWorld);
      facing.setFromRotationMatrix(bone.matrixWorld);
      axis.copy(boneAxis).transformDirection(bone.matrixWorld);
      target.forEach((point, i) => {
        wanted[i].copy(point);
        if (isAround) wanted[i].addScaledVector(fromAxis(side, point), (-gathered * Math.floor(i / chains)) / (rows - 1));
      });
      if (isNew || place.distanceTo(lastPlace) > JUMP || facing.angleTo(lastFacing) > 1.5) {
        target.forEach((point, i) => { now[i].copy(point); before[i].copy(point); });
        isNew = false;
      } else {
        const carried = move.subVectors(place, lastPlace);
        const way = carried.length();
        const slip = way > 0 ? Math.min(1 - CARRIED, ((isAround ? lerp(SLIP_MOST, SLIP_ROBE, gathered) : SLIP_MOST) * dt) / way) : 0;
        const upwards = isAround ? Math.min(0, carried.dot(axis)) * slip * (1 - RISE) : 0; // she sinks: the robe stays down
        carried.multiplyScalar(1 - slip).addScaledVector(axis, upwards);
        for (const points of [now, before]) for (const point of points) point.add(carried);
      }
      lastPlace.copy(place);
      lastFacing.copy(facing);
      for (const { from, to, longer, line } of lines) {
        line.start.setFromMatrixPosition(from.matrixWorld);
        line.end.setFromMatrixPosition(to.matrixWorld);
        if (longer !== 1) line.end.sub(line.start).multiplyScalar(longer).add(line.start);
      }
      for (let i = 0; i < pinned * chains; i++) now[i].copy(target[i]);
      for (let i = 0; i < steps; i++) step(push, floor, gathered, i === steps - 1);
      if (steps > 0) offset.forEach((point, i) => point.subVectors(now[i], target[i]));
      draw();
      if (lining) drawLining();
    },
  };
}

// Things that do not swing: belt, hat band, and the strips of cloth around her wrists
function addFixedParts(bones) {
  const solid = (color) => createPaint({ color });
  const ring = (bone, radius, thickness, [x, y, z], [wide, deep, high], material, back = 0) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 7, 26).rotateX(Math.PI / 2), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(wide, high, deep);
    mesh.rotation.x = -Math.atan(back);
    mesh.castShadow = true;
    mesh.updateMatrixWorld();
    bones[bone].attach(mesh);
    return mesh;
  };
  const [leather, gold, cloth] = [solid(LEATHER), solid(GOLD), solid('#e6dcc6')];
  ring('pelvis', 0.15, 0.017, [0, 1.085, -0.012], [1.08, 0.92, 2], leather);
  ring('Head', 0.133, 0.011, [0, 1.741, -0.032], [1, 1.1, 2], gold, HAT_BACK);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.02), gold);
  buckle.position.set(0, 1.085, 0.143);
  buckle.updateMatrixWorld();
  bones.pelvis.attach(buckle);
  for (const side of ['l', 'r']) {
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(new THREE.TorusGeometry(0.031 + i * 0.002, 0.009, 6, 16).rotateY(Math.PI / 2), cloth);
      strip.position.set((side === 'l' ? 1 : -1) * (0.625 - i * 0.015), 1.42, -0.055);
      strip.rotation.z = i % 2 ? 0.15 : -0.12;
      strip.updateMatrixWorld();
      bones[`lowerarm_${side}`].attach(strip);
    }
  }
}

// Call this while she stands as the model came: at the middle of the world, with stretched arms.
export function createClothes(bones) {
  const bind = new Map(Object.values(bones).map((bone) => [bone, bone.matrixWorld.clone().invert()]));
  addFixedParts(bones);
  const group = new THREE.Group();
  const tubes = Object.entries(PARTS).map(([name, part]) => createTube(name, part, bones, bind));
  group.add(...tubes.flatMap((tube) => tube.meshes));
  const push = new THREE.Vector3();
  const place = new THREE.Vector3();
  let unspent = 0;

  return {
    group,
    update(dt, wind, floorAt, gathered = 0) {
      unspent = Math.min(unspent + dt, MOST_STEPS * STEP);
      const steps = Math.floor(unspent / STEP + 1e-6);
      unspent -= steps * STEP;
      // Close to her the ground is as good as flat, so three heights are enough.
      const { x, z } = place.setFromMatrixPosition(bones.pelvis.matrixWorld);
      const height = floorAt(x, z);
      const floor = { x, z, height, slopeX: (floorAt(x + 0.5, z) - height) * 2, slopeZ: (floorAt(x, z + 0.5) - height) * 2 };
      windAt(place, wind, push);
      for (const tube of tubes) tube.update(dt, steps, push, floor, gathered);
    },
  };
}
