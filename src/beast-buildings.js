// What the beast people have built, piece by piece: the gate of three posts, the tents and drum ring of the wolves,
// the red maples and screens of the fox grove, and the sandstone palace with the Sun Drum. All shapes and signs are
// made up here. Each site stands as a house does: it sleeps, wakes, breaks and mends.
import * as THREE from 'three';
import { putTogether } from './building-parts.js';
import { groundHeight } from './ground.js';
import { ARENAS, COLD_FIRE, FLOORS, GATE, PALACE, SUN_DRUM } from './beast-places.js';

const { PI, sin, cos } = Math;
const WOOD = ['#8a5a36', '#7b4f30', '#96633c'];
const DARK_WOOD = ['#5d3b2a', '#533424'];
const FELT = ['#e8ddc4', '#ded2b8', '#efe5cf'];
const SLATE = ['#506592', '#46598a'];
const SAND = ['#e3bd86', '#d9b079', '#ecc993', '#d2a66f'];
const SAND_DARK = ['#b98a5a', '#ad7f52'];
const RED = ['#a5202f', '#b32b35'];
const GOLD = '#efb850';
const PLUM = ['#6e2c5e', '#7d3a6b'];
const CREAM = '#f4e8cc';
const MAPLE = ['#c73a2c', '#d9542c', '#b02a38', '#e06a2a'];
const STONE = ['#b9b3a6', '#a9a498', '#c7c1b3'];

const wood = { burns: true, matter: 'wood' };
const cloth = { burns: true, dry: true, matter: 'plain' };
const rock = { matter: 'stone' };

// A round thing that lies or stands: a log of the builder, wide across and deep along its axis
const roll = (b, at, wide, deep, color, turn, more) => b.add('log', at, [wide, deep, wide], color, { turn, ...more });
// A drum: its body, the skin on top and two bands. tilt: it may lie on its side.
function drum(b, [x, y, z], wide, high, layer) {
  roll(b, [x, y + high / 2, z], wide, high, RED, [0, 0, 0], { ...wood, layer });
  roll(b, [x, y + high + 0.05, z], wide * 1.04, 0.1, CREAM, [0, 0, 0], { ...cloth, layer: layer + 1 });
  for (const up of [0.12, 0.88]) roll(b, [x, y + high * up, z], wide * 1.07, 0.09, GOLD, [0, 0, 0], { ...wood, layer });
}
// The sign of a sun: a disc with rays, looking to -z
function sun(b, [x, y, z], r, layer, color = GOLD) {
  roll(b, [x, y, z], r * 1.1, 0.12, color, [PI / 2, 0, 0], { ...rock, layer });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    b.add('box', [x + sin(a) * r * 0.86, y + cos(a) * r * 0.86, z], [r * 0.2, r * 0.46, 0.1], color, { turn: [0, 0, -a], ...rock, layer });
  }
}

// ---- The gate: three tall posts, a beam, ribbons, and on each post the mark of one people ----
function gate(b) {
  const high = 6.3;
  const posts = [-4.2, 0, 4.2];
  posts.forEach((x, i) => {
    const up = i === 1 ? high + 1.2 : high;
    const g = b.groundAt(x, 0);
    b.post([x, 0], g - 0.3, g + up, { wide: 0.62, shape: 'log', color: WOOD, size: 1.1, matter: 'wood' });
    for (const [y, color] of [[1.5, SLATE], [2.6, CREAM], [3.7, RED]]) roll(b, [x, g + y, 0], 0.74, 0.3, color, [0, 0, 0], { ...wood, layer: Math.round(y) });
    const top = g + up + 0.35;
    const layer = 8;
    b.add('box', [x, top, 0], [0.9, 0.7, 0.7], DARK_WOOD, { ...wood, layer });
    if (i === 0) { // wolf: two sharp ears and a long nose
      for (const s of [-1, 1]) b.add('box', [x + s * 0.28, top + 0.62, 0], [0.22, 0.62, 0.2], SLATE, { turn: [0, 0, -s * 0.3], ...wood, layer: layer + 1 });
      b.add('box', [x, top - 0.08, -0.55], [0.36, 0.3, 0.5], SLATE, { ...wood, layer });
    } else if (i === 2) { // fox: two great ears that lean out
      for (const s of [-1, 1]) b.add('box', [x + s * 0.42, top + 0.72, 0], [0.34, 0.95, 0.18], PLUM, { turn: [0, 0, -s * 0.5], ...wood, layer: layer + 1 });
      b.add('box', [x, top - 0.14, -0.5], [0.2, 0.2, 0.42], CREAM, { ...wood, layer });
    } else sun(b, [x, top + 0.55, -0.38], 0.85, layer + 1); // lion: the sun
  });
  for (const [x, wide] of [[-2.1, 4.2], [2.1, 4.2]]) {
    const y = b.groundAt(x, 0) + 5.1;
    for (let i = 0; i < 3; i++) b.add('box', [x + (i - 1) * wide / 3, y, 0], [wide / 3 * 0.99, 0.34, 0.34], DARK_WOOD, { ...wood, layer: 7 });
    b.bunting([x - wide / 2 + 0.2, y - 0.2, 0], [x + wide / 2 - 0.2, y - 0.2, 0], 0, { layer: 6, colors: ['#506592', '#f4e8cc', '#6e2c5e', '#a5202f'], size: 0.38 });
  }
}

// ---- The wolves: round felt tents, a cold fire, a ring of posts and drums ----
function tent(b) {
  const radius = 2.5;
  const count = 10;
  const wide = ((2 * PI * radius) / count) * 1.05;
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < count; i++) {
      if (i === 0) continue; // the way in, towards +z
      const a = (i / count) * PI * 2;
      const y = b.groundAt(sin(a) * radius, cos(a) * radius) + 0.5 + r * 0.98;
      b.add('box', [sin(a) * radius, y, cos(a) * radius], [wide, 0.99, 0.2], FELT, { turn: [0, a, 0], ...cloth, layer: r });
    }
  }
  const eaves = b.groundAt(0, 0) + 2.0;
  b.ring(radius + 0.08, eaves, count, { high: 0.24, deep: 0.16, color: SLATE, ...cloth, layer: 2 });
  b.spire(radius + 0.35, eaves + 0.1, [0.62, 0.55, 0.42], { count: 9, color: '#d9cdb0', layer: 3 });
  roll(b, [0, eaves + 1.78, 0], 0.7, 0.24, DARK_WOOD, [0, 0, 0], { ...wood, layer: 6 });
  // the flap held open, and a mat before it
  for (const s of [-1, 1]) b.add('box', [s * 0.72, b.groundAt(0, radius) + 0.95, radius + 0.16], [0.28, 1.9, 0.1], SLATE, { turn: [0, 0, s * 0.12], ...cloth, layer: 1 });
  b.add('box', [0, b.groundAt(0, radius + 0.7) + 0.03, radius + 0.7], [1.3, 0.06, 0.9], RED, { ...cloth, layer: 0 });
}

function coldFire(b) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    b.add('box', [sin(a) * 1.05, b.groundAt(sin(a), cos(a)) + 0.16, cos(a) * 1.05], [0.5, 0.34, 0.4], STONE, { turn: [0, a, 0.1], ...rock });
  }
  for (let i = 0; i < 4; i++) roll(b, [0, b.groundAt(0, 0) + 0.2, 0], 0.22, 1.35, '#3a2a22', [0, (i / 4) * PI, PI / 2], { ...wood, layer: 1 });
  // two logs to sit on
  for (const s of [-1, 1]) roll(b, [s * 2.3, b.groundAt(s * 2.3, 0) + 0.24, 0], 0.48, 2.3, WOOD, [PI / 2, 0, 0], wood);
}

// The posts and drums round the first arena. It is open towards the gate.
function drumRing(b) {
  const radius = ARENAS.camp.radius + 1.6;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    if (cos(a) < -0.86) continue;
    const [x, z] = [sin(a) * radius, cos(a) * radius];
    const g = b.groundAt(x, z);
    if (i % 4 === 2) {
      drum(b, [x, g, z], 1.15, 1.0, 0);
      continue;
    }
    b.post([x, z], g - 0.2, g + 2.1, { wide: 0.34, shape: 'log', color: WOOD, size: 1.15, matter: 'wood' });
    roll(b, [x, g + 1.75, z], 0.42, 0.22, i % 2 ? SLATE : CREAM, [0, 0, 0], { ...wood, layer: 2 });
  }
}

// ---- The foxes: red maples, hanging lanterns, screens and a round floor of stone ----
function maple(b) {
  const g = b.groundAt(0, 0);
  const lean = 0.06 * (b.random() - 0.5);
  b.post([0, 0], g - 0.3, g + 3.2, { wide: 0.46, shape: 'log', color: DARK_WOOD, size: 1.2, lean: [lean, lean], matter: 'wood' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + b.random();
    roll(b, [sin(a) * 0.55, g + 3.2 + i * 0.12, cos(a) * 0.55], 0.16, 1.5, DARK_WOOD, [cos(a) * 0.9, 0, -sin(a) * 0.9], { ...wood, layer: 3 });
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const far = i < 2 ? 0.35 : i < 6 ? 1.3 : 1.8;
    const y = g + (i < 2 ? 4.7 : i < 6 ? 4.0 + 0.4 * (i % 2) : 3.35 + 0.25 * (i % 3));
    const size = 2 - (i >= 6 ? 0.35 : 0);
    b.add('leaves', [sin(a) * far, y, cos(a) * far], [size, size * 0.85, size], MAPLE, { burns: true, leaf: true, dry: true, matter: 'plain', layer: 4 });
  }
}

function lanternPost(b) {
  const g = b.groundAt(0, 0);
  b.post([0, 0], g - 0.2, g + 2.8, { wide: 0.18, color: DARK_WOOD, size: 1.0, matter: 'wood' });
  b.lantern([0, g + 2.85, 0], 0, 3);
  b.add('box', [0, g + 2.95, 0.05], [0.4, 0.12, 0.4], PLUM, { ...wood, layer: 3 });
}

function screen(b) {
  const g = b.groundAt(0, 0);
  for (let i = -1; i <= 1; i++) {
    const [x, z, turn] = [i * 1.14, Math.abs(i) * 0.3, -i * 0.5];
    b.add('box', [x, g + 1.15, z], [1.04, 1.8, 0.06], CREAM, { turn: [0, turn, 0], ...cloth, layer: 1 });
    for (const y of [0.18, 2.12]) b.add('box', [x, g + y, z], [1.14, 0.14, 0.14], DARK_WOOD, { turn: [0, turn, 0], ...wood, layer: y < 1 ? 0 : 2 });
    for (const s of [-1, 1]) b.add('box', [x + s * 0.55 * cos(turn), g + 1.1, z - s * 0.55 * sin(turn)], [0.09, 2.2, 0.11], DARK_WOOD, { turn: [0, turn, 0], ...wood, layer: 1 });
    // painted on it: a round moon and a bough
    roll(b, [x + 0.12, g + 1.6, z - 0.05], 0.42, 0.04, i ? PLUM : '#e06a2a', [PI / 2, 0, 0], { ...cloth, layer: 1 });
    b.add('box', [x - 0.05, g + 0.9, z - 0.045], [0.8, 0.07, 0.03], '#7d3a6b', { turn: [0, turn, 0.35 * (i || 1)], ...cloth, layer: 1 });
  }
}

// Flat stones in rings; nothing can break them, so that the floor of a trial stays
function stoneFloor(b, radius, colors, step = 3, long = 3.8) {
  const floor = (x, z, wide, deep, turn, color) => b.add('box', [x, b.groundAt(x, z) - 0.02, z], [wide, 0.1, deep], color, { turn: [0, turn, 0], ...rock });
  floor(0, 0, 3, 3, PI / 4, GOLD);
  for (let r = step - 0.2, ring = 0; r < radius; r += step, ring++) {
    const count = Math.round((2 * PI * r) / long);
    for (let i = 0; i < count; i++) {
      const a = ((i + (ring % 2) * 0.5) / count) * PI * 2;
      floor(sin(a) * r, cos(a) * r, ((2 * PI * r) / count) * 0.94, step - 0.15, a, colors[(ring + (i % 5 === 0 ? 1 : 0)) % colors.length]);
    }
  }
}

// ---- The palace of sandstone, with round columns, open to the sky ----
const PORCH = 1.1; // metres the palace stands above the court
function column(b, x, z, from, high) {
  b.add('box', [x, from + 0.2, z], [1.4, 0.4, 1.4], SAND_DARK, { ...rock, layer: 2 });
  const drums = 3;
  const each = (high - 1.0) / drums;
  for (let i = 0; i < drums; i++) roll(b, [x, from + 0.4 + (i + 0.5) * each, z], 0.96 - i * 0.04, each * 0.995, SAND[i % 2 ? 2 : 0], [0, 0, 0], { ...rock, layer: 3 + i * 2 });
  roll(b, [x, from + high - 0.45, z], 1.15, 0.3, RED, [0, 0, 0], { ...rock, layer: 8 });
  b.add('box', [x, from + high - 0.15, z], [1.5, 0.3, 1.5], GOLD, { ...rock, layer: 9 });
}

function palace(b) {
  const half = PALACE.wide / 2;
  const high = 7;
  const g = b.groundAt(0, 0);
  const porch = g + PORCH;
  // four broad steps up, and the platform behind them
  for (let i = 0; i < 4; i++) {
    const wide = PALACE.wide + 2.4 - i * 0.5;
    b.row([-wide / 2, g + (i + 0.5) * (PORCH / 4), -3.9 + i * 0.45], [wide / 2, g + (i + 0.5) * (PORCH / 4), -3.9 + i * 0.45], { size: 4.6, high: PORCH / 4, deep: 0.5, color: i % 2 ? SAND[0] : SAND_DARK[0], layer: 0, ...rock });
  }
  b.row([-half - 0.4, g + PORCH - 0.12, -1.0], [half + 0.4, g + PORCH - 0.12, -1.0], { size: 4, high: 0.24, deep: 2.8, color: SAND[1], layer: 1, ...rock });
  for (const x of [-half + 0.5, -6.2, -2.5, 2.5, 6.2, half - 0.5]) column(b, x, -1.8, porch, high);
  // the back wall, with tall doors in the middle and slits of windows
  b.walls({ width: PALACE.wide - 0.4, depth: 3.4, from: g, rows: 6, color: SAND, thick: 0.5, size: 3.4, matter: 'stone', doors: [{ side: 0, at: 3 }, { side: 0, at: 4 }], windows: [{ side: 0, at: 1 }, { side: 0, at: 6 }], windowRow: 4, frame: SAND_DARK[0] });
  // the doors themselves: two leaves of red wood with bronze suns
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) b.add('box', [s * 0.82, porch + 0.7 + r * 1.4, 1.7], [1.55, 1.39, 0.18], RED, { ...wood, layer: 2 + r });
    sun(b, [s * 0.82, porch + 2.3, 1.56], 0.55, 3);
  }
  const top = porch + high;
  b.row([-half, top + 0.3, -1.8], [half, top + 0.3, -1.8], { size: 2.0, high: 0.6, deep: 1.4, color: SAND, layer: 10, ...rock });
  b.row([-half - 0.2, top + 0.74, -1.8], [half + 0.2, top + 0.74, -1.8], { size: 1.6, high: 0.28, deep: 1.7, color: RED, layer: 11, ...rock });
  // the roof behind, in three steps, crowned with the sun
  [[0.2, PALACE.wide - 1, 0.6], [1.35, 11, 1.7], [2.85, 6, 1.3]].forEach(([up, wide, tall], i) => {
    b.row([-wide / 2, top + up, 0.3], [wide / 2, top + up, 0.3], { size: 2.4, high: tall, deep: 3.2 - i * 0.7, color: i === 1 ? SAND : SAND_DARK, layer: 10 + i, ...rock });
    b.row([-wide / 2 - 0.2, top + up + tall / 2 + 0.09, 0.3], [wide / 2 + 0.2, top + up + tall / 2 + 0.09, 0.3], { size: 2.4, high: 0.18, deep: 3.4 - i * 0.7, color: GOLD, layer: 11 + i, ...rock });
  });
  sun(b, [0, top + 5.1, -0.4], 1.7, 14);
  // long banners between the columns
  for (const x of [-7.8, -4.35, 4.35, 7.8]) {
    for (let r = 0; r < 4; r++) b.add('box', [x, top - 0.9 - r * 1.1, -1.55], [1.3, 1.1, 0.05], r === 1 ? GOLD : RED, { ...cloth, layer: 9 - r });
  }
}

// A column of its own in the court: it keeps the king's roar from who stands behind it
function courtColumn(b) {
  column(b, 0, 0, b.groundAt(0, 0), 4.6);
}

// The Sun Drum: a great drum that hangs on its side in a frame, its skin to the court
function sunDrum(b) {
  const g = b.groundAt(0, 0);
  for (const s of [-1, 1]) {
    b.post([s * 1.9, 0], g - 0.2, g + 4.2, { wide: 0.36, shape: 'log', color: DARK_WOOD, size: 1.1, matter: 'wood' });
    b.add('box', [s * 1.9, g + 0.18, 0], [0.7, 0.36, 1.6], SAND_DARK, rock);
    b.add('box', [s * 2.0, g + 4.4, 0], [0.55, 0.4, 0.5], GOLD, { ...wood, layer: 6 });
  }
  b.row([-1.9, g + 4.05, 0], [1.9, g + 4.05, 0], { size: 1.3, high: 0.34, deep: 0.34, color: DARK_WOOD, layer: 5, ...wood });
  const y = g + 2.2;
  roll(b, [0, y, 0], 2.9, 1.1, RED, [PI / 2, 0, 0], { ...wood, layer: 2 });
  roll(b, [0, y, -0.58], 2.65, 0.08, CREAM, [PI / 2, 0, 0], { ...cloth, layer: 3 });
  roll(b, [0, y, 0.58], 2.65, 0.08, CREAM, [PI / 2, 0, 0], { ...cloth, layer: 3 });
  b.ring(1.4, y, 1, { high: 0.01, color: GOLD, at: () => null });
  for (let i = 0; i < 18; i++) { // its bronze rim, with studs
    const a = (i / 18) * PI * 2;
    b.add('box', [sin(a) * 1.43, y + cos(a) * 1.43, -0.52], [0.52, 0.17, 0.2], GOLD, { turn: [0, 0, -a], ...rock, layer: 3 });
  }
  sun(b, [0, y, -0.66], 0.72, 4, '#c9402e');
  b.add('box', [0, g + 3.8, 0], [0.12, 0.3, 0.12], '#3a2a22', { ...wood, layer: 4 });
}

// A wide bronze bowl with a fire's glow, at both sides of the steps
function brazier(b) {
  const g = b.groundAt(0, 0);
  roll(b, [0, g + 0.5, 0], 0.42, 1.0, SAND_DARK, [0, 0, 0], rock);
  roll(b, [0, g + 1.14, 0], 1.0, 0.28, '#b8793a', [0, 0, 0], { ...rock, layer: 1 });
  for (let i = 0; i < 3; i++) b.add('box', [0, g + 1.4 + i * 0.06, 0], [0.4 - i * 0.08, 0.34, 0.4 - i * 0.08], '#ffb85a', { turn: [0.4 * i, i, 0.3 * i], isWindow: true, matter: 'plain', layer: 2 });
}

const inlay = (b) => stoneFloor(b, FLOORS.court.r, [SAND[2], SAND[0], RED[0]], 4.4, 6.2);
// The grove's floor: round stones in rings, pale and lilac
function groveFloor(b) {
  const stone = (x, z, wide, color) => roll(b, [x, b.groundAt(x, z) + 0.01, z], wide, 0.1, color, [0, 0, 0], rock);
  stone(0, 0, 3.2, '#9c8aa8');
  for (let r = 3.4, ring = 0; r < 11; r += 3.4, ring++) {
    const count = Math.round((2 * PI * r) / 4);
    for (let i = 0; i < count; i++) {
      const a = ((i + (ring % 2) * 0.5) / count) * PI * 2;
      stone(sin(a) * r, cos(a) * r, 3 - ((i * 3) % 4) * 0.15, i % 5 === 0 ? '#9c8aa8' : STONE[(ring + i) % 3]);
    }
  }
}

// One site: build(builder) adds its pieces round x, the ground there, z
function site(name, x, z, build, { turn = 0, reach, height, isBuilding = true }) {
  const own = { kind: name, x, y: groundHeight(x, z), z, turn, reach, height, isBuilding, build, village: 'beast' };
  own.create = () => putTogether(own);
  return own;
}
// Where something stands round the middle of a floor, looking to it
const about = (floor, a, far) => [floor.x + sin(a) * far, floor.z + cos(a) * far, a + PI];

export function beastSites() {
  const list = [
    site('gate', GATE.x, GATE.z, gate, { reach: 6, height: 10 }),
    // the tents, their mouths to the arena
    ...[[371, 194, 2.9], [360, 189, 3.9], [383, 180, 4.6]].map(([x, z, turn]) => site('tent', x, z, tent, { turn, reach: 4, height: 5 })),
    site('cold-fire', COLD_FIRE.x, COLD_FIRE.z, coldFire, { turn: 0.4, reach: 3, height: 1, isBuilding: false }),
    site('drum-ring', ARENAS.camp.x, ARENAS.camp.z, drumRing, { reach: ARENAS.camp.radius + 3, height: 3 }),
    site('grove-floor', ARENAS.grove.x, ARENAS.grove.z, groveFloor, { reach: 12.5, height: 0.5, isBuilding: false }),
    ...[0.5, 1.25, 2.1, 3.9, 4.7, 5.6].map((a) => {
      const [x, z] = about(FLOORS.grove, a, 14.8);
      return site('maple', x, z, maple, { reach: 3, height: 6 });
    }),
    ...[0.9, 1.7, 2.55, 3.55, 4.3, 5.15].map((a) => {
      const [x, z] = about(FLOORS.grove, a, 12.8);
      return site('lantern', x, z, lanternPost, { turn: a, reach: 1, height: 3.2 });
    }),
    ...[0.2, 1.7, 4.3].map((a) => {
      const [x, z, turn] = about(FLOORS.grove, a, 13.2);
      return site('screen', x, z, screen, { turn: turn - PI, reach: 2, height: 2.4 });
    }),
    site('court-floor', FLOORS.court.x, FLOORS.court.z, inlay, { reach: FLOORS.court.r + 1, height: 0.5, isBuilding: false }),
    site('palace', PALACE.x, PALACE.z, palace, { reach: 12, height: 11 }),
    ...ARENAS.court.stones.map(({ x, z }) => site('court-column', x, z, courtColumn, { reach: 1.5, height: 5 })),
    site('sun-drum', SUN_DRUM.x, SUN_DRUM.z, sunDrum, { turn: 0.5, reach: 3, height: 5 }),
    ...[[-4.4, 0], [4.4, 0]].map(([dx]) => site('brazier', PALACE.x + dx, PALACE.z - 4.6, brazier, { reach: 1, height: 2 })),
  ];
  return list.map((own, seed) => Object.assign(own, { seed: seed + 301 }));
}
