// The parts of the black castle, piece by piece: walls, towers, the gate with its two horned heads, the bridge and
// the throne hall. Each takes a builder of building-parts.js and adds around the middle of its site.
// x is along a wall, +z is its outer side.
import * as THREE from 'three';

export const STONE = ['#49516f', '#414863', '#535c7d', '#3b4159'];
const DARK = ['#343a52', '#2e3349'];
const TRIM = ['#69729c', '#5f678e'];
const SLATE = ['#323866', '#2b3058', '#3a4278'];
const WOOD = ['#45304a', '#3b2942', '#503755'];
const IRON = '#23263a';
const THORN = ['#2b1d38', '#36234a', '#241a30'];
const CLOTH = ['#5e2a92', '#4d2180', '#6b33a0'];
export const SIGIL = '#b9a8e0';
const GLOW = [1.5, 0.45, 3.2]; // brighter than white, so that it glows, see glow.js

const UP = new THREE.Vector3(0, 1, 0);
const turned = new THREE.Quaternion();
const angles = new THREE.Euler();
const basis = new THREE.Matrix4();
const { PI, sin, cos } = Math;

// A piece of stone; extra as in createPiece of debris.js
const block = (b, at, size, color = STONE, extra = {}) => b.add('box', at, size, color, { matter: 'stone', ...extra });

// Something long from one place to another
function limb(b, from, to, wide, color, extra = {}, shape = 'box', deep = wide) {
  const way = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const long = way.length();
  angles.setFromQuaternion(turned.setFromUnitVectors(UP, way.divideScalar(long)));
  b.add(shape, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], [wide, long, deep], color, { turn: [angles.x, angles.y, angles.z], ...extra });
}

// A light: a shape that shines by itself. power: times the purple of the castle
function glow(b, shape, at, size, extra = {}, power = 1) {
  b.add(shape, at, size, '#ffffff', { matter: 'plain', ...extra });
  b.parts.at(-1).color.setRGB(GLOW[0] * power, GLOW[1] * power, GLOW[2] * power);
}

// One row of blocks from one end to the other, without the holes [from, to] in it
function course(b, [from, to], y, high, { z = 0, deep, size = 2, color = STONE, holes = [], ...extra }) {
  const stops = holes.filter(([a, c]) => c > from && a < to).sort((a, c) => a[0] - c[0]);
  let start = from;
  for (const [a, c] of [...stops, [to, to]]) {
    const long = Math.min(a, to) - start;
    if (long > 0.25) {
      const count = Math.max(1, Math.round(long / size));
      for (let i = 0; i < count; i++) block(b, [start + ((i + 0.5) * long) / count, y, z], [(long / count) * 0.99, high * 0.99, deep], color, extra);
    }
    start = Math.max(start, c);
  }
}

// A sharp point on top of a wall or a tower
function tooth(b, [x, y, z], wide, high, layer, turn = 0) {
  block(b, [x, y + high * 0.25, z], [wide, high * 0.5, wide * 0.8], DARK, { layer, turn: [0, turn, 0] });
  b.add('log', [x, y + high * 0.82, z], [wide * 0.62, high * 0.66, wide * 0.62], TRIM, { layer: layer + 1, matter: 'stone' });
  limb(b, [x, y + high * 1.14, z], [x, y + high * 1.75, z], wide * 0.16, IRON, { layer: layer + 2 });
}

// ---- The outer wall ----
export const WALL_ROWS = 6;
const WALL_ROW = 1.34;
export const WALL_DEEP = 1.6;

// long: metres. gap: { at, wide } of a place where it has fallen down. supports: at which x something stands against it outside.
export function outerWall(b, { long, gap = null, supports = [], high = WALL_ROWS }) {
  const half = long / 2;
  for (let r = 0; r < high; r++) {
    const holes = gap ? [[gap.at - gap.wide / 2 - r * 0.45, gap.at + gap.wide / 2 + r * 0.45]] : [];
    if (r === high - 1) holes.push(...[0, 1].map(() => { const a = (b.random() - 0.5) * long; return [a, a + 0.8 + b.random()]; }));
    const [deep, color] = r === 0 ? [WALL_DEEP + 0.5, DARK] : r === high - 2 ? [WALL_DEEP + 0.4, TRIM] : [WALL_DEEP, STONE];
    course(b, [-half, half], (r + 0.5) * WALL_ROW, WALL_ROW, { deep, color, holes, layer: r });
  }
  const isGap = (x) => gap && Math.abs(x - gap.at) < gap.wide / 2 + high * 0.45;
  for (let x = -half + 1; x < half - 0.5; x += 2.3) {
    if (!isGap(x) && b.random() > 0.15) tooth(b, [x, high * WALL_ROW, 0.15], 1.05, 1.3 + b.random() * 0.5, high);
  }
  for (const x of supports) buttress(b, x, WALL_DEEP / 2, high * WALL_ROW - 1.2, 1.5);
}

// A support that leans against a wall from outside, stepping out towards the ground, with a point on top
function buttress(b, x, face, high, out) {
  const rows = Math.round(high / 1.6);
  for (let r = 0; r < rows; r++) {
    const deep = out * (1 - (r / rows) * 0.65);
    block(b, [x, (r + 0.5) * (high / rows), face + deep / 2], [1.15, (high / rows) * 0.99, deep], r % 3 === 2 ? TRIM : DARK, { layer: r });
  }
  limb(b, [x, high, face + out * 0.2], [x, high + 2.1, face + out * 0.2], 0.55, IRON, { layer: rows }, 'log');
}

// Thorns that have grown up in a gap of the wall
export function thorns(b, { wide }) {
  const half = wide / 2 + 0.7;
  course(b, [-half, half], 0.75, 1.5, { deep: 1.5, size: 1, color: THORN, layer: 0, burns: true, matter: 'wood' });
  for (let i = 0, x = -half + 0.2; x < half; i++, x += 0.42) {
    const from = [x, 0.5, (b.random() - 0.5) * 0.7];
    const to = [x + (b.random() - 0.5) * 2.2, 2.7 + b.random() * 1.6, (b.random() - 0.5) * 1.2];
    limb(b, from, to, 0.3, THORN, { layer: 1, burns: true }, 'log');
    for (const share of [0.4, 0.75]) {
      const at = from.map((v, k) => v + (to[k] - v) * share);
      limb(b, at, [at[0] + (b.random() - 0.5) * 1.3, at[1] + 0.2 + b.random() * 0.6, at[2] + (b.random() - 0.5) * 1.3], 0.22, THORN, { layer: 2, burns: true }, 'thorn');
    }
    if (i % 4 === 1) glow(b, 'glow-ball', to, [0.14, 0.14, 0.14], { layer: 2 }, 0.8);
  }
}

// ---- Towers ----
const TOWER_ROW = 1.5;

// A ring of blocks. window(i) makes the block a narrow glowing window.
function round(b, radius, y, high, count, { deep = 0.9, color = STONE, layer, shift = 0, window = () => false, skip = () => false }) {
  const wide = ((2 * PI * radius) / count) * 1.03;
  for (let i = 0; i < count; i++) {
    const angle = ((i + shift) / count) * PI * 2;
    if (skip(angle)) continue;
    const at = (out) => [sin(angle) * (radius + out), y, cos(angle) * (radius + out)];
    if (!window(i)) block(b, at(0), [wide, high * 0.99, deep], color, { layer, turn: [0, angle, 0] });
    else {
      block(b, at(-0.3), [wide, high * 0.99, deep * 0.5], DARK, { layer, turn: [0, angle, 0] });
      glow(b, 'glow-pane', at(0.18), [wide * 0.3, high * 0.86, 0.3], { layer, turn: [0, angle, 0] });
      for (const way of [-1, 1]) {
        const off = way * wide * 0.32;
        block(b, [sin(angle) * (radius + 0.12) + cos(angle) * off, y, cos(angle) * (radius + 0.12) - sin(angle) * off], [wide * 0.34, high * 0.99, deep * 0.7], color, { layer, turn: [0, angle, 0] });
      }
    }
  }
}

// rows: how high its round wall is. point: the heights of the rows of its pointed roof. broken: rows that are left at least.
export function tower(b, { radius, rows, point = null, crystal = false, broken = 0 }) {
  const count = Math.round(radius * 3.4);
  const top = rows * TOWER_ROW;
  for (let r = 0; r < rows; r++) {
    const lit = r >= 3 && r % 3 === 0 && r < rows - 1;
    round(b, radius + (r === 0 ? 0.35 : 0), (r + 0.5) * TOWER_ROW, TOWER_ROW, count, {
      layer: r, shift: (r % 2) / 2, color: r === 0 ? DARK : r % 5 === 4 ? TRIM : STONE,
      window: (i) => lit && (i + r) % 4 === 0,
      skip: (angle) => broken > 0 && r >= broken + (rows - broken) * (0.5 + 0.5 * sin(angle * 2 + 1)) * (0.55 + 0.45 * sin(angle * 5)),
    });
  }
  for (let i = 0; i < 4; i++) { // supports at its foot
    const angle = (i / 4) * PI * 2 + 0.4;
    for (let r = 0; r < 4; r++) {
      const out = radius + 0.75 - r * 0.17;
      block(b, [sin(angle) * out, (r + 0.5) * 1.3, cos(angle) * out], [0.9, 1.29, 1.1 - r * 0.2], DARK, { layer: r, turn: [0, angle, 0] });
    }
  }
  if (!point) return;
  round(b, radius + 0.25, top + 0.35, 0.7, count, { deep: 1.1, color: DARK, layer: rows });
  round(b, radius + 0.65, top + 1.15, 0.9, count, { deep: 0.6, color: TRIM, layer: rows + 1, shift: 0.5 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * PI * 2 + 0.25;
    tooth(b, [sin(angle) * (radius + 0.7), top + 1.6, cos(angle) * (radius + 0.7)], 0.7, 1.7, rows + 2, angle);
  }
  round(b, radius - 0.3, top + 2.1, 1.3, count - 2, { deep: 0.5, layer: rows + 2, window: (i) => i % 3 === 0 });
  const slate = SLATE[Math.floor(b.random() * SLATE.length)];
  const roof = b.spire(radius + 0.7, top + 2.75, point, { count: 9, color: slate, layer: rows + 3, thick: 0.28 });
  for (let i = 0; i < 4; i++) { // horns at the foot of the roof
    const angle = (i / 4) * PI * 2 + PI / 4;
    const at = (out, up) => [sin(angle) * out, top + up, cos(angle) * out];
    limb(b, at(radius + 0.3, 2.9), at(radius + 1.6, 4.1), 0.5, IRON, { layer: rows + 4 }, 'log');
    limb(b, at(radius + 1.6, 4.1), at(radius + 1.75, 5.9), 0.3, IRON, { layer: rows + 5 }, 'log');
  }
  const layer = rows + 3 + point.length;
  b.add('log', [0, roof.top + 0.2, 0], [roof.radius * 2, 0.5, roof.radius * 2], DARK, { layer, matter: 'stone' });
  limb(b, [0, roof.top + 0.4, 0], [0, roof.top + 3, 0], 0.28, IRON, { layer: layer + 1 });
  if (crystal) {
    glow(b, 'glow-stone', [0, roof.top + 3.8, 0], [1.3, 2, 1.3], { layer: layer + 2 }, 1.2);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * PI * 2;
      limb(b, [sin(angle) * 0.4, roof.top + 2.4, cos(angle) * 0.4], [sin(angle) * 1.3, roof.top + 4.6, cos(angle) * 1.3], 0.22, IRON, { layer: layer + 2 }, 'thorn');
    }
  }
}

// A piece of a tower that lies on the ground. from, to: [x, z] of its middle line.
export function fallenShaft(b, { from, to, radius }) {
  const along = new THREE.Vector3(to[0] - from[0], 0, to[1] - from[1]);
  const long = along.length();
  along.divideScalar(long);
  const side = new THREE.Vector3().crossVectors(UP, along);
  const rings = Math.round(long / TOWER_ROW);
  const count = Math.round(radius * 3.4);
  const [normal, tangent] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + (k % 2) / 2) / count) * PI * 2; // 0 is on top
      const share = (1 - cos(angle)) / 2; // 1 at the bottom
      if (b.random() > 0.2 + share * 0.9 - 0.25 * (k % 3 === 2)) continue;
      normal.copy(side).multiplyScalar(sin(angle)).addScaledVector(UP, cos(angle));
      tangent.crossVectors(normal, along);
      angles.setFromRotationMatrix(basis.makeBasis(tangent, normal, along));
      const y = radius - 0.4 + normal.y * radius;
      const middle = (k + 0.5) * (long / rings);
      block(b, [from[0] + along.x * middle + normal.x * radius, Math.max(0.2, y), from[1] + along.z * middle + normal.z * radius],
        [((2 * PI * radius) / count) * 0.98, 0.8, (long / rings) * 0.97], k % 4 === 3 ? TRIM : STONE, { turn: [angles.x, angles.y, angles.z], layer: Math.max(0, Math.floor(y / 1.6)) });
    }
  }
}

// Stones that lie about. spread: metres
export function rubble(b, { at: [x, z], count, spread }) {
  for (let i = 0; i < count; i++) {
    const size = 0.5 + b.random() * 0.7;
    block(b, [x + (b.random() - 0.5) * spread, size * 0.25, z + (b.random() - 0.5) * spread], [size * 1.3, size * 0.55, size], b.random() < 0.5 ? DARK : STONE,
      { turn: [(b.random() - 0.5) * 0.3, b.random() * 3, (b.random() - 0.5) * 0.3], layer: 0 });
  }
}

// ---- The gate ----
export const GATE_HALF = 2.75; // half of the way through it
export const GATE_HIGH = 6;

// A great head of stone with horns, which looks to +z from the wall. Our own: a heavy brow, narrow eyes, long fangs.
function head(b, [x, y, z]) {
  const at = (dx, dy, dz) => [x + dx, y + dy, z + dz];
  const own = { layer: 7 };
  const face = ['#737b9e', '#676f92'];
  block(b, at(0, 0.1, 0.25), [2.5, 2, 0.9], STONE, own);
  for (const way of [-1, 1]) {
    block(b, at(way * 0.68, 0.66, 0.85), [1.5, 0.45, 0.75], face, { ...own, turn: [0.15, 0, way * 0.32] }); // the brow
    glow(b, 'glow-slit', at(way * 0.6, 0.27, 0.82), [0.72, 0.24, 0.14], { ...own, turn: [0, 0, way * 0.3] }, 1.5);
    block(b, at(way * 1.05, -0.25, 0.7), [0.7, 0.75, 0.7], face, { ...own, turn: [0, way * 0.35, -way * 0.35] }); // cheeks
    block(b, at(way * 1.45, 0.45, 0.25), [0.55, 0.3, 0.7], face, { ...own, turn: [0, 0, way * 0.6] }); // ears
    block(b, at(way * 0.82, -1.05, 0.75), [0.5, 1.1, 0.8], face, { ...own, turn: [0, 0, way * 0.2] }); // jaws
    // The horns grow out to the side, up, and turn in again
    const horn = [[0.85, 0.9, 0.5], [1.8, 1.35, 0.7], [2.45, 2.2, 0.85], [2.5, 3.25, 0.95], [2.05, 4.1, 1.05], [1.55, 4.55, 1.1]];
    for (let i = 0; i < horn.length - 1; i++) {
      limb(b, at(way * horn[i][0], horn[i][1], horn[i][2]), at(way * horn[i + 1][0], horn[i + 1][1], horn[i + 1][2]), 0.75 - i * 0.13, i < 3 ? TRIM : ['#8a86ad'], { layer: 7 + i, matter: 'stone' }, i === horn.length - 2 ? 'thorn' : 'log');
    }
    for (const [dx, long] of [[0.62, 0.95], [0.24, 0.5]]) limb(b, at(way * dx, -0.62, 1.05), at(way * dx * 0.9, -0.62 - long, 1.1), 0.24, ['#c8c4dc'], own, 'thorn'); // fangs from above
    limb(b, at(way * 0.45, -1.5, 1), at(way * 0.5, -0.95, 1.1), 0.22, ['#c8c4dc'], own, 'thorn');
    limb(b, at(way * 0.2, 0.95, 0.75), at(way * 0.55, 1.9, 0.85), 0.3, TRIM, { layer: 8 }, 'thorn');
  }
  b.add('tile', at(0, 0.02, 0.95), [0.55, 0.35, 1], face, { ...own, turn: [PI / 2 - 0.25, 0, 0], matter: 'stone' }); // the nose
  block(b, at(0, -0.6, 0.72), [1.5, 0.3, 0.7], face, own); // the lip
  block(b, at(0, -1.05, 0.45), [1.2, 0.75, 0.3], ['#17152a'], own); // the throat
  glow(b, 'glow-ball', at(0, -1.1, 0.6), [0.7, 0.4, 0.2], own, 0.5);
  block(b, at(0, -1.62, 0.75), [1.45, 0.34, 0.85], face, own); // the chin
}

// One of the two square towers beside the way. way: -1 left, 1 right
export function turret(b, { way }) {
  const [half, deep, rows, high] = [2.15, 2, 11, 1.12];
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * high;
    const color = r === 0 ? DARK : r === 5 || r === rows - 1 ? TRIM : STONE;
    const out = r === 0 || r === rows - 1 ? 0.25 : 0;
    for (const z of [-deep + 0.35, deep - 0.35]) course(b, [-half - out, half + out], y, high, { z: z + Math.sign(z) * out, deep: 0.7, size: 1.45, color, layer: r });
    for (const x of [-half + 0.35, half - 0.35]) {
      for (const z of [-0.65, 0.65]) block(b, [x + Math.sign(x) * out, y, z], [0.7, high * 0.99, 1.29], color, { layer: r });
    }
  }
  for (const x of [-1.8, 0, 1.8]) for (const z of [-1.65, 1.65]) if (x !== 0 || z < 0) tooth(b, [x, rows * high, z], 0.85, 1.3, rows);
  head(b, [-way * 0.15, 8.2, deep]);
  glow(b, 'glow-pane', [0, 4.4, deep + 0.08], [0.32, 1.7, 0.12], { layer: 4 });
  for (const x of [-0.45, 0.45]) block(b, [x, 4.4, deep + 0.1], [0.4, 2, 0.22], TRIM, { layer: 4 });
  buttress(b, way * 1.55, deep, 4.8, 1.1);
}

// Over the way between the turrets
export function arch(b) {
  for (let r = 0; r < 3; r++) course(b, [-GATE_HALF, GATE_HALF], GATE_HIGH + 0.55 + r * 1.1, 1.1, { deep: 2.6 - (r === 1 ? 0.4 : 0), size: 1.4, color: r === 1 ? STONE : TRIM, layer: r });
  for (const way of [-1, 1]) { // its corners lean in to a point
    block(b, [way * 2.1, GATE_HIGH - 0.3, 0.8], [1.9, 0.55, 0.9], TRIM, { turn: [0, 0, -way * 0.5], layer: 0 });
    block(b, [way * 0.75, GATE_HIGH + 0.3, 1.1], [1.9, 0.5, 0.7], TRIM, { turn: [0, 0, -way * 0.32], layer: 0 });
  }
  for (let x = -2.2; x <= 2.21; x += 0.55) limb(b, [x, GATE_HIGH, -0.7], [x, GATE_HIGH - 0.75 - (b.random() < 0.3 ? -0.3 : 0.1), -0.7], 0.14, IRON, { layer: 0 }, 'thorn'); // what is left of the grating
  glow(b, 'glow-stone', [0, 8.25, 1.5], [0.7, 1.2, 0.45], { layer: 1 });
  for (const way of [-1, 1]) limb(b, [way * 0.35, 7.6, 1.45], [way * 1.25, 9, 1.45], 0.35, IRON, { layer: 1 }, 'thorn');
  for (const x of [-1.9, 0, 1.9]) tooth(b, [x, GATE_HIGH + 3.3, 0.6], 0.9, x === 0 ? 2.4 : 1.4, 3);
}

// The two wings of the gate; each piece says in moves which it is of
export function wings(b) {
  for (const way of [-1, 1]) {
    const moves = way < 0 ? 'left' : 'right';
    const own = { moves, burns: true, matter: 'wood' };
    const wide = GATE_HALF - 0.01;
    for (let i = 0; i < 3; i++) for (let r = 0; r < 4; r++) {
      const high = r === 3 && i > 0 ? (i === 1 ? 1.7 : 1.95) : 1.5; // higher in the middle, under the arch
      b.add('box', [way * (wide - (i + 0.5) * (wide / 3)), r * 1.5 + high / 2, 0], [(wide / 3) * 0.99, high * 0.99, 0.4], WOOD, { ...own, layer: r });
    }
    for (const y of [0.7, 2.7, 4.7]) {
      b.add('box', [way * wide / 2, y, 0.26], [wide * 0.96, 0.26, 0.12], IRON, { ...own, layer: Math.floor(y / 1.5), burns: false, matter: 'plain' });
      for (const x of [0.5, 1.35, 2.2]) limb(b, [way * x, y, 0.28], [way * x, y, 0.66], 0.18, ['#8b86a8'], { ...own, layer: Math.floor(y / 1.5), burns: false, matter: 'plain' }, 'thorn');
    }
    b.add('box', [way * 0.45, 2.4, 0.32], [0.16, 0.5, 0.16], '#8b86a8', { ...own, layer: 1, burns: false, matter: 'plain' });
  }
}

// ---- The bridge over the ditch, broken on its right side ----
export function bridge(b, { from, to, deep }) {
  const rows = Math.round((to - from) / 1.2);
  const long = (to - from) / rows;
  const missing = (i, r) => (i >= 2 && (r === 2 || r === 3)) || (i === 3 && r === 4) || (i === 0 && r === 5);
  for (let r = 0; r < rows; r++) for (let i = 0; i < 4; i++) {
    const [x, z] = [(i - 1.5) * 1.4, from + (r + 0.5) * long];
    if (!missing(i, r)) block(b, [x, -0.12, z], [1.39, 0.46, long * 0.99], r % 2 ? STONE : TRIM, { layer: 4 });
    else if (i === 2 && r === 2) block(b, [x, -0.5, z - 0.3], [1.2, 0.4, long], STONE, { turn: [0.7, 0.15, 0.1], layer: 3 }); // hangs
  }
  const middle = (from + to) / 2;
  for (const z of [middle - 1, middle + 1]) {
    for (const x of [-1.7, 1.7]) for (let r = 0; r < 4; r++) block(b, [x, -deep + (r + 0.5) * ((deep - 0.35) / 4), z], [1.2 - r * 0.08, ((deep - 0.35) / 4) * 0.99, 0.9], r === 0 ? DARK : STONE, { layer: r });
    for (const way of [-1, 1]) block(b, [way * 0.75, -0.75, z], [1.3, 0.4, 0.75], STONE, { turn: [0, 0, -way * 0.3], layer: 3 });
  }
  for (let r = 0; r < rows; r++) for (const way of [-1, 1]) {
    const z = from + (r + 0.5) * long;
    if (missing(way < 0 ? 0 : 3, r)) continue;
    if (r % 2 === 0) {
      block(b, [way * 2.62, 0.55, z], [0.36, 0.9, 0.36], DARK, { layer: 5 });
      b.add('log', [way * 2.62, 1.22, z], [0.34, 0.46, 0.34], TRIM, { layer: 6, matter: 'stone' });
    } else if (way < 0 || r > 4) block(b, [way * 2.62, 0.7, z], [0.24, 0.22, long * 1.1], STONE, { layer: 5, turn: [r > 4 ? 0.2 : 0, 0, 0] });
  }
  for (let i = 0; i < 6; i++) { // what fell down
    const size = 0.6 + b.random() * 0.7;
    block(b, [1 + b.random() * 2.2, -deep + size * 0.3, middle - 1.4 + b.random() * 2.8], [size, size * 0.6, size], DARK, { turn: [b.random(), b.random() * 3, b.random() * 0.5], layer: 0 });
  }
}

// A great bowl of purple fire on a post; its flame is drawn by castle-flames.js
export const BOWL_HIGH = 2.05;
export function brazier(b, [x, z]) {
  block(b, [x, 0.3, z], [1.1, 0.6, 1.1], DARK, { layer: 0 });
  b.add('log', [x, 1.05, z], [0.6, 0.9, 0.6], STONE, { layer: 1, matter: 'stone' });
  b.add('log', [x, 1.68, z], [1.15, 0.36, 1.15], IRON, { layer: 2 });
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * PI * 2;
    limb(b, [x + sin(angle) * 0.45, 1.75, z + cos(angle) * 0.45], [x + sin(angle) * 0.78, 2.35, z + cos(angle) * 0.78], 0.14, IRON, { layer: 3 }, 'thorn');
  }
  glow(b, 'glow-ball', [x, 1.88, z], [0.8, 0.22, 0.8], { layer: 3 }, 0.8);
}

// ---- The yard ----
export function column(b, [x, z], rows) {
  block(b, [x, 0.3, z], [1.6, 0.6, 1.6], DARK, { layer: 0 });
  for (let r = 0; r < rows; r++) b.add('log', [x, 0.6 + (r + 0.5) * 0.95, z], [1.05, 0.94, 1.05], r % 3 === 2 ? TRIM : STONE, { layer: r + 1, matter: 'stone' });
  const top = 0.6 + rows * 0.95;
  if (rows >= 4) {
    block(b, [x, top + 0.2, z], [1.45, 0.4, 1.45], TRIM, { layer: rows + 1 });
    glow(b, 'glow-stone', [x, top + 0.7, z], [0.26, 0.55, 0.26], { layer: rows + 2 }, 0.7);
  } else limb(b, [x - 0.2, top, z], [x + 0.25, top + 0.7, z], 0.7, STONE, { layer: rows + 1, matter: 'stone' });
}

// A tree that died long ago, all claws
export function deadTree(b, [x, z]) {
  const dead = ['#2a2138', '#342945'];
  const own = { burns: true, matter: 'wood' };
  let at = [x, 0, z];
  for (let i = 0; i < 4; i++) {
    const next = [at[0] + (b.random() - 0.5) * 0.9, at[1] + 1.2, at[2] + (b.random() - 0.5) * 0.9];
    limb(b, at, next, 0.8 - i * 0.14, dead, { ...own, layer: i }, 'log');
    for (const way of [-1, 1]) {
      if (i === 0) continue;
      const elbow = [next[0] + way * (0.7 + b.random() * 0.8), next[1] + 0.4 + b.random() * 0.4, next[2] + (b.random() - 0.5) * 1.6];
      limb(b, next, elbow, 0.34 - i * 0.04, dead, { ...own, layer: i + 1 }, 'log');
      limb(b, elbow, [elbow[0] + way * 0.4, elbow[1] + 1.1, elbow[2] + (b.random() - 0.5)], 0.3, dead, { ...own, layer: i + 2 }, 'thorn');
    }
    at = next;
  }
}

export function well(b, [x, z]) {
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
    const angle = ((i + r / 2) / 9) * PI * 2;
    block(b, [x + sin(angle) * 1.3, 0.25 + r * 0.45, z + cos(angle) * 1.3], [0.92, 0.45, 0.45], r ? TRIM : STONE, { turn: [0, angle, 0], layer: r });
  }
  glow(b, 'glow-pane', [x, 0.12, z], [1.7, 0.05, 1.7], { layer: 0 }, 0.45);
  for (const way of [-1, 1]) limb(b, [x + way * 1.3, 0.9, z], [x + way * 1.1, 2.9, z], 0.26, IRON, { layer: 2 }, 'log');
  limb(b, [x - 1.25, 2.85, z], [x + 1.25, 2.85, z], 0.2, IRON, { layer: 3 }, 'log');
}

// ---- The throne hall ----
export const HALL_ROWS = 8;
export const HALL_ROW = 1.6;
export const HALL_DEEP = 1.2;
export const EAVES = HALL_ROWS * HALL_ROW; // metres; 12.8

// A tall window with a point at the top, which shines. at: its middle along the wall
const WINDOW = { wide: 1.6, from: 3, to: 7 }; // rows of the wall
function lancet(b, at) {
  const { wide, from, to } = WINDOW;
  const [bottom, top] = [from * HALL_ROW, to * HALL_ROW];
  for (let r = from; r < to; r++) glow(b, 'glow-pane', [at, (r + 0.5) * HALL_ROW, 0], [wide, HALL_ROW * 0.98, 0.14], { layer: r }, 0.42);
  for (const z of [-0.14, 0.14]) {
    for (let r = from; r < to; r++) b.add('box', [at, (r + 0.5) * HALL_ROW, z], [0.13, HALL_ROW, 0.1], IRON, { layer: r });
  }
  for (const way of [-1, 1]) {
    block(b, [at + way * 0.43, top - 0.3, 0], [1.3, 0.42, HALL_DEEP + 0.25], TRIM, { turn: [0, 0, -way * 0.75], layer: to - 1 });
  }
  block(b, [at, bottom - 0.14, 0], [wide + 0.5, 0.3, HALL_DEEP + 0.45], TRIM, { layer: from });
  return [at - wide / 2, at + wide / 2];
}

// windows: their middles along the wall
export function hallWall(b, { long, windows = [], size = 2.1 }) {
  const half = long / 2;
  const holes = windows.map((at) => lancet(b, at));
  for (let r = 0; r < HALL_ROWS; r++) {
    const isWindow = r >= WINDOW.from && r < WINDOW.to;
    const [deep, color] = r === 0 ? [HALL_DEEP + 0.35, DARK] : r === 2 || r === HALL_ROWS - 1 ? [HALL_DEEP + 0.25, TRIM] : [HALL_DEEP, STONE];
    course(b, [-half, half], (r + 0.5) * HALL_ROW, HALL_ROW, { deep, color, size, layer: r, holes: isWindow ? holes : [] });
  }
}

// Thorns that have found their way in through a window. inward: -1 is into the hall
export function windowThorns(b, at, inward = -1) {
  const own = { burns: true, matter: 'plain' };
  const hold = { layer: 3, ...own, lives: { part: 'still', hangs: true } };
  for (let k = 0; k < 3; k++) {
    let from = [at + (k - 1) * 0.5, 5.2 + k * 0.7, 0];
    for (let i = 0; i < 3; i++) {
      const to = [from[0] + (b.random() - 0.4) * 1.3 * (k - 1 || 1), from[1] + (i === 0 ? 0.3 : -0.5 - b.random()), inward * (0.75 + i * 0.3 + b.random() * 0.25)];
      limb(b, from, to, 0.26 - i * 0.06, THORN, { ...hold, layer: 3 + k }, i === 2 ? 'thorn' : 'log');
      limb(b, to, [to[0] + (b.random() - 0.5) * 0.8, to[1] + (b.random() - 0.3) * 0.8, to[2] + inward * 0.3], 0.14, THORN, { ...hold, layer: 3 + k }, 'thorn');
      from = to;
    }
  }
}

// A torn banner on the inner face of a wall. It hangs from y = top and moves in the draught.
export function banner(b, [x, top, z], n, { wide = 2, long = 4.6 } = {}) {
  const layer = Math.min(HALL_ROWS - 1, Math.floor(top / HALL_ROW));
  const lives = { part: 'cloth', n, hinge: [x, top, z], axis: [1, 0, 0], hangs: true };
  const own = { layer, burns: true, dry: true, matter: 'plain', lives };
  b.add('box', [x, top + 0.07, z], [wide * 1.15, 0.14, 0.16], IRON, { layer, matter: 'plain', lives: { part: 'still', hangs: true } });
  const strips = 4;
  const each = wide / strips;
  [0.92, 0.72, 1, 0.8].forEach((share, i) => {
    const at = x + (i - (strips - 1) / 2) * each;
    const high = long * share;
    b.add('box', [at, top - high / 2, z], [each * 1.01, high, 0.05], CLOTH[i % 3], own);
    b.add('box', [at, top - high - each * 0.2, z], [each * 0.62, each * 0.62, 0.045], CLOTH[i % 3], { ...own, turn: [0, 0, PI / 4] }); // its torn end
  });
  sign(b, [x, top - long * 0.38, z - 0.05], own);
}

// The sign of the lord of the castle: two great horns, a small crown of three points and a diamond between them.
// The left half is the mirror image of the right one.
const HORN = [[0.2, -0.4], [0.55, -0.34], [0.77, -0.05], [0.77, 0.4], [0.66, 1.02]];
function sign(b, [x, y, z], own) {
  const mark = (shape, dx, dy, wide, high, turn = 0) => b.add(shape, [x + dx, y + dy, z], [wide, high, 0.02], SIGIL, { ...own, turn: [0, 0, turn] });
  for (let i = 0; i < HORN.length - 1; i++) {
    const [[ax, ay], [cx, cy]] = [HORN[i], HORN[i + 1]];
    const isTip = i === HORN.length - 2;
    for (const way of [-1, 1]) {
      mark(isTip ? 'thorn' : 'box', (way * (ax + cx)) / 2, (ay + cy) / 2, 0.3 - i * 0.065, Math.hypot(cx - ax, cy - ay) + (isTip ? 0.08 : 0.05), Math.atan2(-way * (cx - ax), cy - ay));
    }
  }
  mark('box', 0, -0.02, 0.26, 0.26, PI / 4); // the diamond
  mark('box', 0, 0.31, 0.46, 0.09); // the crown
  mark('thorn', 0, 0.51, 0.15, 0.32);
  for (const way of [-1, 1]) mark('thorn', way * 0.17, 0.45, 0.12, 0.21);
}

export function chain(b, [x, top, z], links, n) {
  const lives = { part: 'sign', n, hinge: [x, top, z], axis: [1, 0, 0], hangs: true };
  for (let i = 0; i < links; i++) {
    b.add('box', [x, top - 0.15 - i * 0.28, z], i % 2 ? [0.07, 0.36, 0.2] : [0.2, 0.36, 0.07], '#6d7096', { layer: 6, matter: 'plain', lives });
  }
  b.add('log', [x, top - links * 0.28 - 0.3, z], [0.45, 0.4, 0.45], IRON, { layer: 6, matter: 'plain', lives });
}

// The bracket of a torch. out: the way from the wall, -1 or 1 along z. Returns the number of its piece that holds the fire.
export const TORCH_HIGH = 3.4;
export function torch(b, x, face, out) {
  const own = { layer: 2, matter: 'plain' };
  b.add('box', [x, TORCH_HIGH - 0.35, face + out * 0.12], [0.3, 0.9, 0.18], IRON, own);
  limb(b, [x, TORCH_HIGH - 0.6, face + out * 0.1], [x, TORCH_HIGH + 0.02, face + out * 0.55], 0.14, IRON, own);
  b.add('log', [x, TORCH_HIGH + 0.12, face + out * 0.55], [0.46, 0.26, 0.46], IRON, own);
  return b.parts.length - 1;
}

// Above the open door: the wall goes on, to a point over the way. half: half of the door's width
export function doorArch(b, { half }) {
  for (let r = 5; r < HALL_ROWS; r++) {
    course(b, [-half, half], (r + 0.5) * HALL_ROW, HALL_ROW, { deep: r === HALL_ROWS - 1 ? HALL_DEEP + 0.25 : HALL_DEEP, size: 2.1, color: r === HALL_ROWS - 1 ? TRIM : STONE, layer: r });
  }
  for (const way of [-1, 1]) {
    block(b, [way * (half - 0.8), 7.4, 0.15], [2.3, 0.6, HALL_DEEP + 0.5], TRIM, { turn: [0, 0, -way * 0.55], layer: 5 });
    block(b, [way * 0.85, 8.2, 0.3], [1.9, 0.55, HALL_DEEP + 0.4], TRIM, { turn: [0, 0, -way * 0.25], layer: 5 });
    limb(b, [way * 0.4, 9.2, HALL_DEEP / 2 + 0.3], [way * 1.9, 10.9, HALL_DEEP / 2 + 0.45], 0.45, IRON, { layer: 6 }, 'thorn');
  }
  glow(b, 'glow-stone', [0, 9.3, HALL_DEEP / 2 + 0.25], [0.6, 1.1, 0.35], { layer: 5 }, 0.9);
}

// A half of the hall's door, which hangs wide open against the front wall. way: which side
export function doorLeaf(b, way, half) {
  const open = way * 2.85;
  const at = (along, out) => [way * half - way * cos(open * way) * along, 0, HALL_DEEP / 2 + 0.25 + sin(open * way) * along + out];
  for (let i = 0; i < 3; i++) for (let r = 0; r < 4; r++) {
    if (i === 2 && r === 3) continue; // broken
    const [x, , z] = at((i + 0.5) * 1.02, 0);
    b.add('box', [x, r * 1.75 + 0.9, z], [1.01, 1.73, 0.32], WOOD, { turn: [0, way * (PI - 2.85), 0], layer: r, burns: true, matter: 'wood' });
  }
  for (const y of [1.2, 4.6]) {
    const [x, , z] = at(1.5, 0.22);
    b.add('box', [x, y, z], [2.9, 0.3, 0.14], IRON, { turn: [0, way * (PI - 2.85), 0], layer: Math.floor(y / 1.75), matter: 'plain' });
  }
}

export const PILLAR_R = 0.85;
export function pillar(b) {
  block(b, [0, 0.35, 0], [2.35, 0.7, 2.35], DARK, { layer: 0 });
  block(b, [0, 0.9, 0], [2, 0.42, 2], TRIM, { layer: 1 });
  const high = (EAVES - 1.1 - 1.6) / 6;
  for (let r = 0; r < 6; r++) {
    b.add('log', [0, 1.1 + (r + 0.5) * high, 0], [PILLAR_R * 2, high * 0.99, PILLAR_R * 2], r % 3 === 2 ? TRIM : STONE, { layer: r + 2, matter: 'stone' });
  }
  for (let i = 0; i < 4; i++) { // thin shafts around it
    const angle = (i / 4) * PI * 2 + PI / 4;
    for (let r = 0; r < 3; r++) b.add('log', [sin(angle) * 0.82, 1.1 + (r + 0.5) * high * 2, cos(angle) * 0.82], [0.4, high * 1.98, 0.4], DARK, { layer: 2 + r * 2, matter: 'stone' });
  }
  const top = 1.1 + 6 * high;
  block(b, [0, top + 0.3, 0], [2.1, 0.6, 2.1], TRIM, { layer: 8 });
  block(b, [0, top + 1.05, 0], [2.5, 0.9, 2.5], DARK, { layer: 9 });
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) glow(b, 'glow-stone', [x * 1.08, top + 0.3, z * 1.08], [0.24, 0.55, 0.24], { layer: 8 }, 0.9);
}

// The floor of one part of the hall: large flags, with a long dark carpet down the middle of the hall.
// x0: where this part is from the middle of the hall. isFree(x, z) says whether a flag lies here.
export function floor(b, { wide, long, x0, isFree }) {
  const [cols, rows] = [6, 5];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const [x, z] = [((i + 0.5) / cols - 0.5) * wide, ((j + 0.5) / rows - 0.5) * long];
    if (!isFree(x, z)) continue;
    const off = Math.abs(x + x0);
    const color = off < 1.9 ? '#43205e' : off < 3.7 ? '#6d4a92' : (i + j) % 2 ? ['#464e70', '#4c5578'] : ['#353b57', '#3a4160'];
    block(b, [x, 0.01, z], [wide / cols - 0.04, 0.09, long / rows - 0.04], off > 1.9 && off < 3.7 ? '#5d647f' : color, { layer: 0 });
  }
}

// Three steps and the great seat on them. It looks to +z. z is the middle of the site, the hall's wall is at back.
export function throne(b, { back }) {
  [[4, 6.4], [3.2, 5.1], [2.4, 3.9]].forEach(([half, deep], r) => {
    const count = Math.round(half * 1.25);
    for (let i = 0; i < count; i++) for (const k of [0, 1]) {
      block(b, [((i + 0.5) / count - 0.5) * half * 2, (r + 0.5) * 0.34, back + (k + 0.5) * (deep / 2)], [(half * 2) / count - 0.03, 0.34, deep / 2 - 0.03], r % 2 ? STONE : TRIM, { layer: r });
    }
  });
  const [top, z] = [1.02, back + 1.6];
  block(b, [0, top + 0.45, z], [2.1, 0.9, 1.5], DARK, { layer: 3 }); // the seat
  block(b, [0, top + 0.98, z + 0.1], [1.7, 0.18, 1.2], '#5b2a8a', { layer: 4 });
  for (const way of [-1, 1]) {
    block(b, [way * 1.25, top + 0.75, z + 0.05], [0.45, 1.5, 1.6], STONE, { layer: 3 });
    glow(b, 'glow-ball', [way * 1.25, top + 1.72, z + 0.7], [0.38, 0.38, 0.38], { layer: 5 }, 1.1);
    for (let i = 0; i < 3; i++) limb(b, [way * (0.9 + i * 0.35), top + 3.2 - i * 0.7, z - 0.8], [way * (2 + i * 0.6), top + 5.4 - i * 0.9, z - 0.8], 0.4, IRON, { layer: 6 }, 'thorn');
    limb(b, [way * 0.8, top + 4.6, z - 0.75], [way * 1.55, top + 5.5, z - 0.7], 0.55, TRIM, { layer: 7, matter: 'stone' }, 'log');
    limb(b, [way * 1.55, top + 5.5, z - 0.7], [way * 1.45, top + 6.8, z - 0.65], 0.45, TRIM, { layer: 8, matter: 'stone' }, 'thorn');
  }
  for (let r = 0; r < 4; r++) block(b, [0, top + 0.6 + r * 1.2, z - 0.8], [2.1 - r * 0.22, 1.19, 0.55], r % 2 ? TRIM : STONE, { layer: 3 + r });
  b.add('tile', [0, top + 5.55, z - 0.8], [1.25, 0.5, 1.2], IRON, { turn: [PI / 2, 0, 0], layer: 7 });
  glow(b, 'glow-stone', [0, top + 3.7, z - 0.45], [0.6, 1.1, 0.3], { layer: 6 }, 1.4);
  for (const way of [-1, 1]) brazier(b, [way * 3.55, back + 1.2]);
}

// ---- The roof of the hall: two steep sides of slate, their beams, and the walls under its two ends ----
export const ROOF = { half: 13, rise: 9, rows: 4 };
const SITS = 0.65; // metres that the slates lie low, so that they rest on the side walls

// One part of one side, of a few large slabs, so that it stays quick when it flies.
// side: -1 left, 1 right. The site stands under its middle, x0 from the ridge. tie: a beam across the hall
export function roof(b, { side, x0, long, tie }) {
  const { half, rise, rows } = ROOF;
  const slope = Math.atan2(rise, half);
  const each = Math.hypot(half, rise) / rows;
  const at = (out, lift = 0) => [side * out - x0, EAVES + rise * (1 - out / half) - SITS + lift];
  const tilt = [0, 0, -side * slope];
  for (let r = 0; r < rows; r++) {
    const split = r % 2 ? 0.4 : 0.6;
    for (const [i, share, middle] of [[0, split, split / 2], [1, 1 - split, (1 + split) / 2]]) {
      const [x, y] = at(half * (1 - (r + 0.5) / rows), 0.24);
      b.add('box', [x, y, (middle - 0.5) * long], [each * 0.99, 0.3, long * share * 0.98], SLATE[(r + i) % 3], { turn: tilt, layer: r, burns: true, matter: 'tiles' });
    }
  }
  for (const z of [-long / 4, long / 4]) {
    const [x, y] = at(half / 2, -0.12);
    b.add('box', [x, y, z], [Math.hypot(half, rise), 0.36, 0.34], WOOD, { turn: tilt, layer: 0, burns: true, matter: 'wood' });
  }
  if (tie) b.add('box', [side * 5.6 - x0, EAVES + 0.1, 0], [10.8, 0.42, 0.42], WOOD, { layer: 0, burns: true, matter: 'wood' });
  const [ridge] = at(0.25); // the ridge, with its spine
  block(b, [ridge, EAVES + rise - SITS + 0.45, 0], [0.55, 0.45, long], DARK, { layer: rows });
  limb(b, [ridge, EAVES + rise - SITS + 0.6, 0], [ridge, EAVES + rise - SITS + 2.4, 0], 0.4, IRON, { layer: rows }, 'thorn');
  const [x, y] = at(half, 0.1); // a little point where the roof begins
  limb(b, [x, y, 0], [x + side * 0.6, y + 1.5, 0], 0.45, IRON, { layer: 0 }, 'thorn');
}

// Half of the wall under one end of the roof. z: where it stands, from the middle of the site; out: its outer side.
// The outer end has a round window, the one behind the throne a plain pointed one.
export function gable(b, { side, x0, z, out }) {
  const { half, rise } = ROOF;
  const rows = 4;
  const high = (rise - 0.6) / rows;
  for (let r = 0; r < rows; r++) {
    const wide = half * (1 - ((r + 0.5) * high + SITS) / rise);
    const span = side < 0 ? [-wide - x0, -x0] : [-x0, wide - x0];
    course(b, span, EAVES + (r + 0.5) * high, high, { z, deep: 0.8, size: 4, layer: r, color: r % 2 ? TRIM : STONE });
  }
  // What shines goes right through the wall, so that it is seen from both sides
  const pane = (up, wide, tall, layer) => glow(b, 'glow-pane', [side * (wide / 2) - x0, EAVES + up, z], [wide, tall, 0.92], { layer }, 0.6);
  if (out > 0) roseWindow(b, { side, x0, z, out }, pane);
  else {
    [0.8, 0.8, 0.72, 0.5, 0.2].forEach((wide, r) => pane(1.6 + r * 0.7, wide, 0.69, 1 + Math.floor(r / 2)));
    const trim = (from, to) => limb(b, [side * from[0] - x0, EAVES + from[1], z], [side * to[0] - x0, EAVES + to[1], z], 0.3, TRIM, { layer: 2, matter: 'stone' }, 'box', 1.1);
    trim([0.95, 1.15], [0.95, 3.4]);
    trim([0.95, 3.4], [0.02, 5.25]);
    trim([0, 1.15], [0.95, 1.15]);
  }
  // A band of stone along the slope, over the steps of the rows
  const foot = half * (1 - SITS / rise);
  for (let k = 0; k < 2; k++) {
    const point = (share) => [side * foot * (1 - share) - x0, EAVES + (rise - SITS) * share + 0.15, z + out * 0.15];
    limb(b, point(k / 2), point((k + 1) / 2 + 0.01), 0.85, TRIM, { layer: k * 2, matter: 'stone' }, 'box', 1.25);
  }
  limb(b, [side * 0.3 - x0, EAVES + rise - 0.4, z + out * 0.2], [side * 0.3 - x0, EAVES + rise + 2.6, z + out * 0.2], 0.4, IRON, { layer: rows }, 'thorn');
}

// Half of the round window at the outer end
function roseWindow(b, { side, x0, z, out }, pane) {
  const rose = 2.9; // how high its middle is over the eaves
  for (let r = 0; r < 4; r++) {
    const up = rose - 1.45 + r * 0.75 + 0.3;
    pane(up, Math.sqrt(1.6 ** 2 - (up - rose) ** 2), 0.74, 1 + Math.floor(r / 2));
  }
  for (let i = 0; i < 4; i++) {
    const angle = side * (0.4 + i * 0.77);
    block(b, [sin(angle) * 1.7 - x0, EAVES + rose - cos(angle) * 1.7, z + out * 0.4], [1.35, 0.34, 0.5], TRIM, { turn: [0, 0, angle], layer: 2 });
    limb(b, [-x0, EAVES + rose, z + out * 0.5], [sin(angle) * 1.6 - x0, EAVES + rose - cos(angle) * 1.6, z + out * 0.5], 0.13, IRON, { layer: 2 });
  }
}
