// The shapes of grass, flowers, ferns, bushes and small things on the ground. y goes from 0 at the root to 1 at the top.
import * as THREE from 'three';

// A few bent blades. y goes from 0 at the root to 1 at the tip.
export function tuftGeometry({ blades, width }) {
  const points = [];
  const index = [];
  for (let i = 0; i < blades; i++) {
    const angle = i * 2.4 + 0.3;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const far = 0.05 + 0.13 * ((i * 0.618) % 1);
    const high = 0.72 + 0.28 * ((i * 0.38) % 1);
    const lean = 0.3 + 0.25 * ((i * 0.73) % 1);
    const first = points.length / 3;
    for (const [up, wide] of [[0, 1], [0.55, 0.85], [1, 0]]) {
      const out = far + lean * up * up;
      for (const side of wide ? [-1, 1] : [0]) {
        points.push(dx * out - dz * side * width * wide, up * high, dz * out + dx * side * width * wide);
      }
    }
    index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2, first + 2, first + 3, first + 4);
  }
  return toGeometry(points, points.map(() => 0).slice(0, (points.length / 3) * 2), index);
}

// uvs: place in the picture. leaf: how far a corner is spread towards the viewer's sides.
function toGeometry(points, uvs, index, leaf) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (leaf) geometry.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 2));
  geometry.setIndex(index);
  return geometry;
}

// Three stems with a blossom each, and pointed leaves near the ground.
// u is -2 on a stem and -3 on a leaf; the blossoms have their place in the picture.
export function flowerGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  const petals = 7;
  for (const [angle, out, high, size] of [[0.4, 0.12, 0.98, 0.2], [2.6, 0.26, 0.8, 0.17], [4.5, 0.3, 0.88, 0.16]]) {
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const first = points.length / 3;
    points.push(-0.012, 0, 0, 0.012, 0, 0, x, high, z, x, high - 0.03, z);
    uvs.push(-2, 0, -2, 0, -2, 0, 0, 0);
    index.push(first, first + 1, first + 2);
    for (let i = 0; i < petals; i++) {
      const turn = (i / petals) * Math.PI * 2;
      const [u, v] = [Math.cos(turn), Math.sin(turn)];
      points.push(x + u * size, high + 0.04 + v * size * 0.55, z + 0.06 - v * size * 0.83);
      uvs.push(u, v);
      index.push(first + 3, first + 4 + i, first + 4 + ((i + 1) % petals));
    }
  }
  for (let i = 0; i < 4; i++) {
    const [dx, dz] = [Math.cos(i * 1.7), Math.sin(i * 1.7)];
    const first = points.length / 3;
    for (const [out, up, side] of [[0, 0, 0], [0.2, 0.34, -0.065], [0.2, 0.34, 0.065], [0.42, 0.42 + i * 0.05, 0]]) {
      points.push(dx * out - dz * side, up, dz * out + dx * side);
      uvs.push(-3, 0);
    }
    index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  return toGeometry(points, uvs, index);
}

// Stems with three round leaves each. v is 0 in the middle of the leaves and 1 at their edge.
export function cloverGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i < 4; i++) {
    const [x, z, high] = [Math.cos(i * 1.9) * 0.45, Math.sin(i * 1.9) * 0.45, 0.7 + 0.1 * i];
    const stem = points.length / 3;
    points.push(x * 0.4 - 0.03, 0, z * 0.4, x * 0.4 + 0.03, 0, z * 0.4, x, high, z);
    uvs.push(0, 0, 0, 0, 0, 0);
    index.push(stem, stem + 1, stem + 2);
    for (let n = 0; n < 3; n++) {
      const first = points.length / 3;
      for (const [turn, out] of [[0, 0], [-0.75, 0.3], [-0.35, 0.46], [0.35, 0.46], [0.75, 0.3]]) {
        const angle = i + n * 2.09 + turn;
        points.push(x + Math.cos(angle) * out, high + out * 0.25, z + Math.sin(angle) * out);
        uvs.push(0, out / 0.46);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3, first, first + 3, first + 4);
    }
  }
  return toGeometry(points, uvs, index);
}

// Puts simple bodies together: [geometry, u] pairs. u tells the paint which part it is.
function joinBodies(bodies) {
  const [points, normals, uvs, index] = [[], [], [], []];
  for (const [body, u] of bodies) {
    const { position, normal } = body.attributes;
    const first = points.length / 3;
    for (const n of body.index?.array ?? position.array.keys().take(position.count)) index.push(first + n);
    points.push(...position.array);
    normals.push(...normal.array);
    for (let i = 0; i < position.count; i++) uvs.push(u, 0);
  }
  const geometry = toGeometry(points, uvs, index);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

// Three mushrooms: u is 0 on a stem and 1 on a cap
export function mushroomGeometry() {
  const profile = [[0.4, 0.62], [0.28, 0.88], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  return joinBodies([[0, 0, 1], [0.5, 0.2, 0.62], [-0.2, 0.46, 0.5]].flatMap(([x, z, size]) => [
    [new THREE.CylinderGeometry(0.09, 0.13, 0.7, 4, 1, true).translate(0, 0.35, 0), 0],
    [new THREE.LatheGeometry(profile, 6), 1],
    [new THREE.CircleGeometry(0.4, 6).rotateX(Math.PI / 2).translate(0, 0.62, 0), 0],
  ].map(([body, u]) => [body.scale(size, size, size).translate(x, 0, z), u])));
}

// Two flat stones with hard edges
export function pebbleGeometry() {
  return joinBodies([[0, 0, 1, 0.4], [1.5, 0.7, 0.6, 1.9]].map(([x, z, size, turn]) => [
    new THREE.IcosahedronGeometry(1, 0).rotateY(turn).rotateZ(0.3).scale(size * 1.1, size * 0.65, size * 0.85).translate(x, size * 0.25, z), 0,
  ]));
}

// Fronds that rise from one point and bend down again
export function fernGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.05 + (i % 2) * 0.25;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const first = points.length / 3;
    for (const [out, up] of [[0, 0], [0.35, 0.75], [0.75, 1], [1.1, 0.7]]) {
      for (const side of [-1, 1]) {
        points.push(dx * out - dz * side * 0.27, up, dz * out + dx * side * 0.27);
        uvs.push((side + 1) / 2, out / 1.1);
      }
    }
    for (const n of [0, 2, 4]) index.push(first + n, first + n + 1, first + n + 2, first + n + 1, first + n + 3, first + n + 2);
  }
  return toGeometry(points, uvs, index);
}

// A heap of bunches of leaves that turn towards the viewer, with small blossoms or berries on it (u = -2).
// rings: [bunches, distance, height, size]. dots: petals are the corners of a blossom, or 6 for a round berry.
const HEAP = [[5, 0.52, 0.24, 0.46], [5, 0.4, 0.56, 0.44], [3, 0.16, 0.82, 0.4]];
export function bushGeometry({ rings = HEAP, dots = 9, dotSize = 0.085, isRound = false, placeOf = (i) => {
  const y = 0.3 + 0.08 * i;
  return [i * 2.4, 0.95 * Math.sqrt(1 - y * y * 0.7), y];
} } = {}) {
  const points = [];
  const uvs = [];
  const index = [];
  const leaf = [];
  rings.forEach(([count, out, y, size], ring) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + ring * 0.6;
      const first = points.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        points.push(Math.cos(angle) * out, y, Math.sin(angle) * out);
        uvs.push((u + 1) / 2, (v + 1) / 2);
        leaf.push(u * size, v * size);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  });
  const corners = isRound ? 6 : 5;
  const half = isRound ? Math.PI / 6 : 0.5;
  for (let i = 0; i < dots; i++) {
    const [angle, out, y] = placeOf(i);
    for (let petal = 0; petal < corners; petal++) {
      const first = points.length / 3;
      const middle = (petal / corners) * Math.PI * 2;
      for (const [turn, size] of [[0, 0], [-half, dotSize], [half, dotSize]]) {
        points.push(Math.cos(angle) * out, y, Math.sin(angle) * out);
        uvs.push(-2, size && 1);
        leaf.push(Math.cos(middle + turn) * size, Math.sin(middle + turn) * size);
      }
      index.push(first, first + 1, first + 2);
    }
  }
  return toGeometry(points, uvs, index, leaf);
}

// Berries hang in threes
export const berryBushGeometry = () => bushGeometry({
  rings: [[5, 0.46, 0.26, 0.44], [5, 0.38, 0.6, 0.42], [3, 0.14, 0.9, 0.36]], dots: 18, dotSize: 0.055, isRound: true,
  placeOf: (i) => {
    const [bunch, one] = [Math.floor(i / 3), i % 3];
    const y = 0.28 + 0.13 * bunch;
    return [bunch * 2.4 + one * 0.11, 0.92 * Math.sqrt(1 - y * y * 0.6), y - (one === 1 ? 0.1 : 0)];
  },
});

// Hugs the ground and is three times as wide as it is high
export const lowBushGeometry = () => bushGeometry({
  rings: [[8, 1.25, 0.24, 0.42], [7, 0.8, 0.5, 0.42], [3, 0.3, 0.66, 0.4]], dots: 14, dotSize: 0.07,
  placeOf: (i) => [i * 2.4, 0.35 + 0.09 * i, 1.02 - 0.045 * i],
});

// Broad leaves that arch out of the middle. u goes across a leaf, v along it; every second leaf is lighter (v + 2).
export function broadBushGeometry() {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i < 17; i++) {
    const inner = i > 9; // these stand up more
    const angle = i * 2.4;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const [far, high] = inner ? [0.5, 1] : [0.95, 0.66 + 0.05 * (i % 3)];
    const first = points.length / 3;
    for (const [along, wide] of [[0, 0.02], [0.35, 0.09], [0.62, 0.17], [0.85, 0.11], [1, 0]]) {
      const up = high * Math.sin(Math.min(1, along * 1.25) * Math.PI * 0.5) - (along > 0.8 ? (along - 0.8) * 0.9 : 0);
      for (const side of [-1, 0, 1]) {
        points.push(dx * far * along - dz * side * wide, up + Math.abs(side) * wide * 0.3, dz * far * along + dx * side * wide);
        uvs.push((side + 1) / 2, along + (i % 2) * 2);
      }
    }
    for (let row = 0; row < 4; row++) {
      for (const side of [0, 1]) {
        const n = first + row * 3 + side;
        index.push(n, n + 1, n + 3, n + 1, n + 4, n + 3);
      }
    }
  }
  return toGeometry(points, uvs, index);
}

// Tall blades, and between them three stems with brown heads (these have u = 1)
export function reedGeometry() {
  const blades = tuftGeometry({ blades: 6, width: 0.035 });
  const points = [...blades.attributes.position.array].map((v, i) => (i % 3 === 1 ? v : v * 1.3));
  const uvs = [...blades.attributes.uv.array];
  const index = [...blades.index.array];
  for (const [x, z, high] of [[0.1, 0.05, 1.05], [-0.18, 0.12, 0.95], [0.05, -0.2, 0.88]]) {
    for (const [from, to, wide, u] of [[0, high, 0.01, 0], [high - 0.2, high - 0.04, 0.035, 1]]) {
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const first = points.length / 3;
        for (const [side, y] of [[-1, from], [1, from], [-1, to], [1, to]]) {
          points.push(x + dx * side * wide, y, z + dz * side * wide);
          uvs.push(u, 0);
        }
        index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }
  }
  return toGeometry(points, uvs, index);
}

// Puts a plant together from simple flat parts. u tells the paint which part a corner belongs to: 0 is green, 1 a petal, 2 the middle.
// v goes from the inside of a petal to its tip.
function builder() {
  const [points, uvs, index] = [[], [], []];
  const add = (corners, triangles) => {
    const first = points.length / 3;
    for (const [x, y, z, u, v = 0] of corners) { points.push(x, y, z); uvs.push(u, v); }
    index.push(...triangles.map((n) => first + n));
  };
  return {
    stem(x, z, high, foot = 0.35) {
      const [fx, fz] = [x * foot, z * foot];
      add([[fx - 0.014, 0, fz, 0], [fx + 0.014, 0, fz, 0], [x, high, z, 0], [fx, 0, fz - 0.014, 0], [fx, 0, fz + 0.014, 0]], [0, 1, 2, 3, 4, 2]);
    },
    blade(angle, far, high, wide, from = 0) {
      const at = (out, up, side) => [Math.cos(angle) * out - Math.sin(angle) * side, up, Math.sin(angle) * out + Math.cos(angle) * side, 0];
      add([at(0.01, from, 0), at(far * 0.5, from + high * 0.75, -wide), at(far * 0.5, from + high * 0.75, wide), at(far, from + high, 0)], [0, 1, 2, 1, 3, 2]);
    },
    // A cup or bell: rings of [radius, y, v], around a place
    cup(x, y, z, rings, sides, u = 1) {
      const corners = rings.flatMap(([radius, up, v]) => Array.from({ length: sides }, (_, i) => {
        const turn = (i / sides) * Math.PI * 2;
        return [x + Math.cos(turn) * radius, y + up, z + Math.sin(turn) * radius, u, v];
      }));
      const triangles = [];
      for (let r = 0; r + 1 < rings.length; r++) {
        for (let i = 0; i < sides; i++) {
          const [a, b] = [r * sides + i, r * sides + ((i + 1) % sides)];
          triangles.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
      add(corners, triangles);
    },
    // Petals around a yellow middle, a little tilted to one side
    star(x, y, z, count, radius, middle) {
      const at = (out, turn, up, u, v) => [x + Math.cos(turn) * out, y + up + Math.sin(turn) * out * 0.45, z - Math.sin(turn) * out * 0.9, u, v];
      for (let i = 0; i < count; i++) {
        const turn = (i / count) * Math.PI * 2;
        const wide = (Math.PI / count) * 0.8;
        add([at(middle * 0.6, turn, 0, 1, 0), at(radius * 0.75, turn - wide, 0.01, 1, 0.7), at(radius * 0.75, turn + wide, 0.01, 1, 0.7), at(radius, turn, -0.01, 1, 1)], [0, 1, 2, 1, 3, 2]);
      }
      add([at(0, 0, 0.03, 2, 0), ...Array.from({ length: 6 }, (_, i) => at(middle, i * 1.047, 0.015, 2, 1))], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 1]);
    },
    done: () => toGeometry(points, uvs, index),
  };
}

export function daisyGeometry() {
  const plant = builder();
  for (const [x, z, high, size] of [[0.08, 0.05, 0.96, 0.17], [-0.24, 0.12, 0.76, 0.15], [0.1, -0.28, 0.84, 0.15], [0.32, 0.22, 0.62, 0.13]]) {
    plant.stem(x, z, high);
    plant.star(x, high, z, 8, size, size * 0.36);
  }
  for (let i = 0; i < 4; i++) plant.blade(i * 1.6 + 0.4, 0.3, 0.2, 0.05);
  return plant.done();
}

export function tulipGeometry() {
  const plant = builder();
  for (const [x, z, high, size] of [[0.05, 0.04, 0.72, 1], [-0.24, 0.16, 0.56, 0.88], [0.2, -0.24, 0.62, 0.92]]) {
    plant.stem(x, z, high);
    plant.cup(x, high, z, [[0.03, 0, 0], [0.1 * size, 0.1, 0.5], [0.075 * size, 0.26, 1]], 6);
  }
  for (let i = 0; i < 5; i++) plant.blade(i * 1.3 + 0.2, 0.26, 0.44 + (i % 2) * 0.12, 0.055);
  return plant.done();
}

// Stems that lean over, with bells hanging from them
export function bellflowerGeometry() {
  const plant = builder();
  for (const [x, z, high] of [[0.16, 0.06, 1], [-0.2, 0.14, 0.84], [0.02, -0.24, 0.72]]) {
    plant.stem(x, z, high);
    for (let i = 0; i < 3; i++) {
      const up = high - 0.02 - i * 0.17;
      const [bx, bz] = [x * (up / high) + Math.cos(i * 2.4 + x * 9) * 0.09, z * (up / high) + Math.sin(i * 2.4 + x * 9) * 0.09];
      plant.cup(bx, up - 0.15, bz, [[0.085, 0, 1], [0.05, 0.07, 0.5], [0.005, 0.15, 0]], 5);
    }
  }
  for (let i = 0; i < 4; i++) plant.blade(i * 1.7 + 0.9, 0.25, 0.3, 0.045);
  return plant.done();
}

export function lavenderGeometry() {
  const plant = builder();
  for (let i = 0; i < 7; i++) {
    const [angle, far, high] = [i * 2.4, 0.06 + 0.055 * i, 1 - 0.045 * i];
    const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
    plant.stem(x, z, high - 0.1);
    plant.cup(x, high - 0.42, z, [[0.012, 0, 0], [0.045, 0.1, 0.35], [0.026, 0.2, 0.55], [0.04, 0.27, 0.75], [0, 0.42, 1]], 3);
  }
  for (let i = 0; i < 5; i++) plant.blade(i * 1.3, 0.2, 0.34, 0.025);
  return plant.done();
}

// Long grass with an ear on some of its stems (u = 1)
export function earsGeometry() {
  const plant = builder();
  for (let i = 0; i < 5; i++) plant.blade(i * 1.27 + 0.5, 0.32 + 0.04 * (i % 3), 0.5 + 0.09 * (i % 3), 0.03);
  for (const [x, z, high] of [[0.12, 0.05, 0.98], [-0.18, 0.1, 0.88], [0.02, -0.2, 0.8]]) {
    plant.stem(x, z, high - 0.1);
    plant.cup(x, high - 0.24, z, [[0.005, 0, 0], [0.034, 0.09, 0.5], [0, 0.28, 1]], 3);
  }
  return plant.done();
}
