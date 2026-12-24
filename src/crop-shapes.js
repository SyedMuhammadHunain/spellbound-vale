// The shapes of the plants in the fields. Five kinds and the pumpkins and melons come from a file; the
// others are made here, and so are the simple ones for far away. All are in metres, with the root at 0.
// part: 0 leaf, 1 fruit or ear, 2 dark stripes of a melon, 3 second green, 4 brown
import * as THREE from 'three';
import { loadFile, readList } from './load-file.js';
import { AGES } from './fields.js';

const GOLDEN = 2.4; // radians from one leaf to the next

function builder() {
  const [points, normals, parts, index] = [[], [], [], []];
  const up = new THREE.Vector3();
  const corner = (place, normal, part) => {
    points.push(...place);
    up.set(...normal).normalize();
    normals.push(up.x, up.y, up.z);
    parts.push(part);
    return points.length / 3 - 1;
  };
  return {
    corner,
    index,
    // A leaf along a row of places: [out, up, half of its width]. fold: how far its sides are turned up.
    leaf(angle, row, { part = 0, from = [0, 0, 0], fold = 0.25 } = {}) {
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      let last = null;
      for (const [out, high, wide] of row) {
        const at = (side) => corner([from[0] + dx * out - dz * side * wide, from[1] + high + Math.abs(side) * wide * fold, from[2] + dz * out + dx * side * wide],
          [dx * 0.4 - dz * side * 0.4, 1, dz * 0.4 + dx * side * 0.4], part);
        const now = wide > 0 ? [at(-1), at(0), at(1)] : [at(0)];
        if (last) {
          const get = (list, i) => list[Math.min(i, list.length - 1)];
          for (const i of [0, 1]) {
            if (last.length > 1) index.push(last[i], last[i + 1], get(now, i));
            if (now.length > 1) index.push(get(last, i + 1), now[i + 1], now[i]);
          }
        }
        last = now;
      }
    },
    // A round body: rings of [radius, height], turned around the middle
    round(rings, sides, part, [x, y, z] = [0, 0, 0], squeeze = 1) {
      const from = points.length / 3;
      rings.forEach(([r, h], n) => {
        const [before, after] = [rings[Math.max(0, n - 1)], rings[Math.min(rings.length - 1, n + 1)]];
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * Math.PI * 2;
          corner([x + Math.cos(a) * r, y + h, z + Math.sin(a) * r * squeeze], [Math.cos(a) * (after[1] - before[1]), before[0] - after[0], Math.sin(a) * (after[1] - before[1])], part);
        }
      });
      for (let n = 1; n < rings.length; n++) for (let i = 0; i < sides; i++) {
        const [a, b] = [from + (n - 1) * sides + i, from + (n - 1) * sides + ((i + 1) % sides)];
        index.push(a, a + sides, b, b, a + sides, b + sides);
      }
    },
    // A ready shape as a part of this one
    put({ points: own, normals: ownNormals, parts: ownParts, index: ownIndex }, [x, y, z], size) {
      const from = points.length / 3;
      for (let i = 0; i < own.length; i += 3) points.push(x + own[i] * size, y + own[i + 1] * size, z + own[i + 2] * size);
      normals.push(...ownNormals);
      parts.push(...ownParts);
      index.push(...ownIndex.map((n) => n + from));
    },
    done: () => ({ points: Float32Array.from(points), normals: Float32Array.from(normals), parts: Uint8Array.from(parts), index }),
  };
}

export const cropShapes = readCrops(await loadFile('/models/crops.bin'));

// grown: 0.4 for a young one, 1 for a ripe one. isNear: with all leaves
const OWN = {
  cabbage(b, grown, isNear) {
    const wide = 0.46 * grown;
    const leaves = isNear ? 9 : 5;
    for (let i = 0; i < leaves; i++) {
      const lies = 1 - i / leaves; // the outer ones lie flat
      b.leaf(i * GOLDEN, [[0.03, 0.02, 0.05 * grown], [wide * 0.5, 0.1 * grown + (1 - lies) * 0.16 * grown, wide * 0.42], [wide * (0.75 + 0.25 * lies), (0.14 + (1 - lies) * 0.22) * grown, wide * 0.36], [wide * (0.8 + 0.35 * lies), (0.13 + (1 - lies) * 0.3) * grown, 0]], { part: i % 2 ? 3 : 0, fold: 0.35 });
    }
    const r = 0.21 * grown ** 1.6;
    b.round(isNear ? [[r * 0.6, 0.02], [r, r * 0.75], [r * 0.75, r * 1.45], [0.001, r * 1.7]] : [[r, 0.02], [r, r], [0.001, r * 1.7]], isNear ? 8 : 5, 1);
  },
  // Some stalks together, each with a leaf, and an ear when it is ripe
  wheat(b, grown, isNear) {
    for (let i = 0, count = isNear ? 9 : 6; i < count; i++) {
      const angle = i * GOLDEN;
      const [out, high] = [0.02 + 0.13 * ((i * 0.618) % 1), (0.86 + 0.2 * ((i * 0.38) % 1)) * (0.25 + 0.75 * grown)];
      const from = [Math.cos(angle) * out, 0, Math.sin(angle) * out];
      const lean = 0.06 + out * 0.9;
      const wide = isNear ? 0.011 : 0.017;
      if (grown < 1) b.leaf(angle, [[0, 0, wide * 1.5], [lean * 0.4, high * 0.6, wide * 1.7], [lean * 1.4, high, 0]], { from, fold: 0.5 });
      else {
        b.leaf(angle, [[0, 0, wide], [lean * 0.7, high * 0.76, wide * 0.8]], { from, fold: 0 });
        b.leaf(angle, [[lean * 0.66, high * 0.72, 0.008], [lean * 0.95, high * 0.85, isNear ? 0.032 : 0.04], [lean * 1.5, high, 0]], { from, fold: 0.7, part: 1 });
      }
      if (isNear && i % 2 && grown > 0.5) b.leaf(angle + 1.5, [[0, high * 0.35, 0.012], [0.1, high * 0.55, 0.014], [0.2, high * 0.5, 0]], { from, fold: 0.4 });
    }
  },
  onion(b, grown, isNear) {
    const r = 0.075 * grown;
    b.round([[r * 0.7, -0.02], [r, r * 0.6], [r * 0.7, r * 1.3], [0.001, r * 1.9]], isNear ? 7 : 4, 1);
    for (let i = 0, count = isNear ? 7 : 4; i < count; i++) {
      const lean = 0.08 + 0.05 * (i % 4);
      const high = (0.42 + 0.05 * (i % 3)) * grown;
      b.leaf(i * GOLDEN, [[0.01, r * 1.2, 0.014], [lean * 0.4, high * 0.6, 0.017], [lean + 0.03, high, 0]], { fold: 0.6 });
    }
  },
  aubergine(b, grown, isNear) {
    const high = 0.85 * grown;
    b.round([[0.03, 0], [0.018, high * 0.8]], 4, 3);
    for (let i = 0, count = isNear ? 11 : 6; i < count; i++) {
      const y = high * (0.25 + (0.72 * i) / count);
      const long = (0.42 - (0.2 * i) / count) * (0.5 + grown * 0.5);
      b.leaf(i * GOLDEN, [[0.02, 0, 0.01], [long * 0.45, 0.1, long * 0.36], [long * 0.8, 0.06, long * 0.28], [long * 1.15, -0.04, 0]], { from: [0, y, 0], part: i % 3 ? 0 : 3 });
    }
    if (grown < 0.7) return;
    for (let i = 0; i < 4; i++) {
      const [a, y] = [i * 1.7 + 0.6, high * (0.42 + 0.1 * (i % 3))];
      const at = [Math.cos(a) * 0.22, y - 0.2 * grown, Math.sin(a) * 0.22];
      b.round([[0.001, 0], [0.055 * grown, 0.05], [0.045 * grown, 0.13], [0.02, 0.2]], isNear ? 6 : 4, 1, at);
      if (isNear) b.round([[0.034, 0.185], [0.012, 0.24]], 5, 3, at);
    }
  },
  sunflower(b, grown, isNear) {
    const high = 1.95 * grown;
    b.round([[0.032, 0], [0.024, high]], isNear ? 5 : 3, 3);
    for (let i = 0, count = isNear ? 8 : 4; i < count; i++) {
      const y = high * (0.15 + (0.68 * i) / count);
      const long = (0.42 - (0.12 * i) / count) * (0.4 + 0.6 * grown);
      b.leaf(i * GOLDEN, [[0.02, 0, 0.012], [long * 0.5, 0.12, long * 0.36], [long * 0.85, 0.05, long * 0.24], [long * 1.15, -0.08, 0]], { from: [0, y, 0] });
    }
    if (grown < 0.7) { // still a bud
      b.round([[0.03, 0], [0.06 * grown * 1.6, 0.06], [0.001, 0.15]], 5, 3, [0, high, 0]);
      return;
    }
    // The flower looks to the front (+z) and a little up.
    const lean = 0.35;
    const tilt = ([x, y, z]) => [x, high + 0.02 + y * Math.cos(lean) + z * Math.sin(lean), 0.05 + z * Math.cos(lean) - y * Math.sin(lean)];
    const disc = (radius, z, part, sides) => {
      const from = b.corner(tilt([0, 0, z + 0.03]), [0, lean, 1], part);
      for (let i = 0; i < sides; i++) b.corner(tilt([Math.cos((i / sides) * 6.2832) * radius, Math.sin((i / sides) * 6.2832) * radius, z]), [0, lean, 1], part);
      for (let i = 0; i < sides; i++) b.index.push(from, from + 1 + i, from + 1 + ((i + 1) % sides));
    };
    const petals = isNear ? 15 : 7;
    for (let i = 0; i < petals; i++) {
      const [a, w] = [(i / petals) * 6.2832, Math.PI / petals];
      const tip = 0.29 + 0.03 * (i % 2);
      const p = [[a - w * 0.9, 0.12, 0], [a + w * 0.9, 0.12, 0], [a + w * 0.8, 0.21, 0.02], [a, tip, 0], [a - w * 0.8, 0.21, 0.02]]
        .map(([angle, r, z]) => b.corner(tilt([Math.cos(angle) * r, Math.sin(angle) * r, z]), [0, lean, 1], 1));
      b.index.push(p[0], p[1], p[2], p[0], p[2], p[4], p[4], p[2], p[3]);
    }
    disc(0.135, 0.015, 4, isNear ? 10 : 6);
  },
};

// Broad leaves on stems that lie in a ring, and between them the fruit
function vine(fruit, fruitSize) {
  return (b, grown, isNear) => {
    for (let i = 0, count = Math.round((isNear ? 11 : 7) * (0.4 + 0.6 * grown)); i < count; i++) {
      const angle = i * GOLDEN;
      const [out, high] = [(0.2 + 0.36 * ((i * 0.618) % 1)) * grown, (0.2 + 0.16 * ((i * 0.38) % 1)) * (0.5 + 0.5 * grown)];
      const wide = 0.21 * (0.45 + 0.55 * grown);
      const from = [Math.cos(angle) * out, 0, Math.sin(angle) * out];
      if (isNear) b.leaf(angle, [[-out * 0.6, 0, 0.012], [0, high * 0.96, 0.01]], { from, part: 3, fold: 0 });
      b.leaf(angle + 0.4 * Math.sin(i * 5), [[-wide * 0.55, high * 0.92, wide * 0.55], [wide * 0.1, high * 1.02, wide * 1.05], [wide * 0.75, high * 0.95, wide * 0.72], [wide * 1.35, high * 0.72, 0]], { from, part: i % 3 ? 0 : 3, fold: 0.22 });
    }
    if (grown < 1) return;
    for (const [x, z, size] of [[0.12, 0.06, 1], [-0.34, 0.3, 0.72]]) {
      const own = fruitSize * size;
      if (isNear) b.put(cropShapes[`${fruit}-crop`][0], [x, fruit === 'watermelon' ? 0.18 * own : 0, z], own);
      else b.round([[0.12 * own, 0.02], [0.29 * own, 0.2 * own], [0.2 * own, 0.42 * own], [0.001, 0.46 * own]], 7, 1, [x, 0, z]);
    }
  };
}
OWN.pumpkin = vine('pumpkin', 0.85);
OWN.watermelon = vine('watermelon', 1.1);

// Far away a plant is only some triangles: a pointed tuft for the high ones, a low heap for the others.
const HIGH = { wheat: 0.06, corn: 0.3, sunflower: 0.26, tomato: 0.3 };
function farShape(b, { kind, high, wide, hasFruit }) {
  if (HIGH[kind]) {
    for (let i = 0; i < 3; i++) b.leaf(i * 2.1, [[0, 0, wide * 0.4], [0.04, high * 0.6, wide * 0.6], [0.1 * wide, high, 0]], { fold: 0, part: kind === 'wheat' && hasFruit ? 1 : 0 });
  } else b.round([[wide * 0.9, 0], [wide * 0.8, high * 0.6], [0.001, high]], 5, 0);
  if (!hasFruit || kind === 'wheat' || kind === 'carrot' || kind === 'beet' || kind === 'lettuce') return;
  const at = { sunflower: [0, high - 0.12, 0.06], corn: [0.08, high * 0.55, 0.1] }[kind] ?? [wide * 0.5, high * 0.35, wide * 0.4];
  const r = { sunflower: 0.24, corn: 0.07, tomato: 0.12, aubergine: 0.1, cabbage: 0.2, pumpkin: 0.27, watermelon: 0.22, onion: 0.06 }[kind];
  b.round([[0.001, -r], [r, 0], [0.001, r]], 4, 1, at, kind === 'sunflower' ? 0.4 : 1);
}

function make(build) {
  const b = builder();
  build(b);
  return b.done();
}

function toShape({ points, normals, parts, index }) {
  let [high, wide] = [0, 0];
  for (let i = 0; i < points.length; i += 3) {
    high = Math.max(high, points[i + 1]);
    wide = Math.max(wide, Math.hypot(points[i], points[i + 2]));
  }
  return { points, normals, parts, index, high, wide };
}

export function readCrops(buffer) {
  const { start, list } = readList(buffer);
  return Object.fromEntries(Object.entries(list).map(([name, { size, looks }]) => [name, looks.map(({ corners, count, position, normal, part, index }) => toShape({
    points: Float32Array.from(new Int16Array(buffer, start + position, corners * 3), (v) => (v / 32767) * size),
    normals: Float32Array.from(new Int8Array(buffer, start + normal, corners * 3), (v) => v / 127),
    parts: new Uint8Array(buffer, start + part, corners),
    index: Array.from(new Uint16Array(buffer, start + index, count)),
  }))]));
}
// 'corn-2' → its shapes [near, further, far]. Of 'corn-crop' there is only the vegetable.
const GROWN = [0.42, 0.72, 1];
for (const [kind, build] of Object.entries(OWN)) {
  for (let age = 0; age < AGES; age++) cropShapes[`${kind}-${age}`] = [true, false].map((isNear) => toShape(make((b) => build(b, GROWN[age], isNear))));
}
// 'corn-loose' → one vegetable that is pulled out, moved into a box of one metre. size: its real one
const LOOSE = { cabbage: 'cabbage-2', onion: 'onion-2' }; // the whole plant comes out
cropShapes['aubergine-crop'] = [toShape(make((b) => {
  b.round([[0.001, 0], [0.055, 0.05], [0.045, 0.13], [0.02, 0.2]], 8, 1);
  b.round([[0.034, 0.185], [0.012, 0.24]], 5, 3);
}))];
for (const kind of ['corn', 'tomato', 'aubergine', 'pumpkin', 'watermelon', 'cabbage', 'lettuce', 'beet', 'carrot', 'onion']) {
  const { points, parts, index } = cropShapes[LOOSE[kind] ?? `${kind}-crop`][0];
  const box = new THREE.Box3().setFromArray(points);
  const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
  const own = points.map((v, i) => (v - middle.getComponent(i % 3)) / size.getComponent(i % 3));
  cropShapes[`${kind}-loose`] = { points: own, parts, index, size };
}

for (const [name, looks] of Object.entries(cropShapes)) {
  const [kind, age] = name.split('-');
  if (age === 'crop' || age === 'loose') continue;
  looks.push(toShape(make((b) => farShape(b, { kind, high: looks[0].high * 0.95, wide: HIGH[kind] ?? looks[0].wide * 0.8, hasFruit: looks[0].parts.includes(1) }))));
}
