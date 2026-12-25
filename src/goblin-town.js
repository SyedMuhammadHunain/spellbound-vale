// Clatterburg, the crooked town of scrap: walls of old doors, cart wheels and planks, lopsided towers under
// patched roofs, a market under stripes, great drums, catapults and everything the goblins have carried off.
// All of it is pieces, so that magic breaks it and heal brings it back.
import * as THREE from 'three';
import { createPiece } from './debris.js';
import { createBuilder } from './building-parts.js';
import { chance, groundHeight } from './ground.js';
import * as P from './goblin-places.js';

const WOOD = ['#b07a46', '#9a6436', '#c38d52', '#8a5630', '#a96f3c'];
const OLD = ['#8d7560', '#7c6650', '#9d866c'];
const DOORS = ['#c8503c', '#3f8f8a', '#e0a52c', '#6a7fc4', '#8a4e8c', '#6f9a48', '#d97a52'];
const CLOTH = ['#d2543c', '#e8b13a', '#7a4f9c', '#2f8f8f', '#c84f7a'];
const CREAM = '#f6e7c2';
const IRON = '#59606c';
const ROOFS = ['#b9513f', '#3f7f86', '#c98a32', '#7a5a92', '#6c8a46'];
const BRASS = '#e2b044';
const LAMP = '#ffd27a';

// A part of the town to build with: add(shape, place, size, colour, options) as in building-parts.js,
// places from the foot of the site, +z out of it.
export function helpers(b) {
  const { add, random, pick } = b;
  const h = {
    ...b,
    box: (at, size, color, more) => add('box', at, size, color, { burns: true, ...more }),
    log: (at, size, color, more) => add('log', at, size, color, { burns: true, ...more }),
    // A cart wheel that faces +z
    wheel([x, y, z], r, layer = 1, color = '#8a5630') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        h.box([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [r * 0.66, r * 0.2, 0.16], color, { turn: [0, 0, a + Math.PI / 2], layer });
      }
      for (let i = 0; i < 3; i++) h.box([x, y, z - 0.02], [r * 1.9, r * 0.11, 0.09], '#c38d52', { turn: [0, 0, (i / 3) * Math.PI + 0.2], layer });
      h.log([x, y, z + 0.06], [r * 0.36, 0.28, r * 0.36], IRON, { turn: [Math.PI / 2, 0, 0], layer });
    },
    // A patched banner that hangs from a short bar
    banner([x, y, z], wide, long, color, layer = 3) {
      h.box([x, y + 0.06, z + 0.04], [wide + 0.25, 0.09, 0.09], '#6b4128', { layer });
      h.box([x, y - long / 2, z + 0.06], [wide, long, 0.04], color, { dry: true, layer, matter: 'plain' });
      h.box([x - wide * 0.18, y - long * 0.35, z + 0.085], [wide * 0.34, wide * 0.34, 0.02], CREAM, { turn: [0, 0, 0.3], dry: true, layer, matter: 'plain' });
      for (const side of [-1, 1]) h.box([x + side * wide * 0.25, y - long - 0.14, z + 0.06], [wide * 0.3, wide * 0.3, 0.04], color, { turn: [0, 0, Math.PI / 4], dry: true, layer, matter: 'plain' });
    },
    lamp([x, y, z], layer = 2) {
      add('box', [x, y, z], [0.26, 0.34, 0.26], LAMP, { layer, isWindow: true, matter: 'plain' });
      h.box([x, y + 0.23, z], [0.34, 0.08, 0.34], IRON, { layer });
      h.box([x, y - 0.22, z], [0.3, 0.07, 0.3], IRON, { layer });
    },
    // A striped cloth roof that falls from the back to the front
    stripes({ x = 0, z = 0, width, depth, high, fall, colors = ['#d2543c', CREAM], layer = 4 }) {
      const count = Math.round(width / 0.75);
      const tilt = Math.atan2(fall, depth);
      for (let i = 0; i < count; i++) {
        const at = x + (i + 0.5) * (width / count) - width / 2;
        for (const half of [-1, 1]) h.box([at, high + (-half * fall) / 4, z + (half * depth) / 4], [width / count, 0.07, depth / 2 + 0.03], colors[i % 2], { turn: [tilt, 0, 0], layer, dry: true, matter: 'plain' });
        h.box([at, high - fall / 2 - 0.16, z + depth / 2 + 0.03], [(width / count) * 0.8, 0.26, 0.04], colors[i % 2], { layer, dry: true, matter: 'plain' });
      }
    },
    crate([x, y, z], size, turn = 0, layer = 1) {
      h.box([x, y + size / 2, z], [size, size, size], WOOD, { turn: [0, turn, 0], layer });
      h.box([x, y + size / 2, z], [size * 1.06, size * 0.14, size * 1.06], OLD, { turn: [0, turn, 0], layer });
    },
    barrel([x, y, z], wide = 0.8, high = 1, layer = 1) {
      h.log([x, y + high / 2, z], [wide, high, wide], WOOD, { layer, matter: 'wood' });
      for (const up of [0.22, 0.78]) h.log([x, y + high * up, z], [wide * 1.02, 0.08, wide * 1.02], IRON, { layer });
    },
    pot([x, y, z], size, color) {
      add('log', [x, y + size * 0.4, z], [size, size * 0.8, size], color, { layer: 2, matter: 'plain' });
      add('cap', [x, y + size * 0.92, z], [size * 0.9, size * 0.3, size * 0.9], color, { layer: 2, matter: 'plain' });
    },
    any: (list) => pick(list, random),
  };
  return h;
}

// ---- The wall: whatever a goblin could drag here ----
function wall(b, { long, number }) {
  const h = helpers(b);
  const dice = (k) => chance(number, k, 31);
  const planks = Math.round(long / 0.72);
  const wide = long / planks;
  const door = dice(1) < 0.7 ? 1 + Math.floor(dice(2) * (planks - 4)) : -9;
  const rows = 3;
  for (let i = 0; i < planks; i++) {
    const x = (i + 0.5) * wide - long / 2;
    const high = 3.1 + dice(10 + i) * 1.1;
    const isDoor = i === door || i === door + 1;
    for (let r = 0; r < rows; r++) {
      if (isDoor && r < 2) continue;
      h.box([x, ((r + 0.5) * high) / rows, dice(30 + i) * 0.06], [wide * 0.96, (high / rows) * 0.99, 0.28], (i + number) % 7 === 3 ? OLD : WOOD, { layer: r });
    }
    if (i % 2 === 0) h.box([x, high + 0.14, 0], [wide * 0.6, wide * 0.6, 0.2], WOOD, { turn: [0, 0, Math.PI / 4], layer: 3 }); // sharpened
  }
  if (door >= 0) {
    const x = (door + 1) * wide - long / 2;
    const color = DOORS[number % DOORS.length];
    for (let r = 0; r < 2; r++) h.box([x, 0.55 + r * 1.1, 0.05], [wide * 1.9, 1.09, 0.3], color, { layer: r, matter: 'wood' });
    h.box([x + wide * 0.55, 1.15, 0.24], [0.13, 0.13, 0.1], BRASS, { layer: 0 });
    h.box([x, 2.35, 0.08], [wide * 2.3, 0.2, 0.36], '#6b4128', { layer: 2 });
  }
  // Two braces, and on many parts a wheel or a banner
  for (const [y, tilt] of [[1.0, 0.05], [2.6, -0.07]]) h.box([0, y, -0.22], [long, 0.2, 0.16], '#6b4128', { turn: [0, 0, tilt], layer: 1 });
  const free = door < planks / 2 ? long * 0.27 : -long * 0.27;
  if (dice(3) < 0.55) h.wheel([free, 1.5 + dice(4), 0.32], 0.75 + dice(5) * 0.45);
  else if (dice(3) < 0.85) h.banner([free, 3.1, 0.2], 1, 1.7, CLOTH[number % CLOTH.length]);
  if (number % 4 === 1) h.lamp([-free * 0.4, 2.7, 0.36]);
}

// ---- A lopsided tower ----
function tower(b, { high, lean, number }) {
  const h = helpers(b);
  const rows = Math.round(high / 1.15);
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * (high / rows);
    const shift = lean * y + Math.sin(r * 2.3 + number) * 0.12;
    const half = 1.35 - r * 0.04;
    const color = r % 3 === 2 ? OLD : WOOD;
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      for (const along of [-0.5, 0.5]) {
        const isWindow = r === rows - 2 && along > 0;
        const at = [shift + Math.sin(a) * half + Math.cos(a) * along * half, y, Math.cos(a) * half - Math.sin(a) * along * half];
        if (isWindow) h.add('box', at, [half * 0.62, 0.7, 0.3], LAMP, { turn: [0, a, 0], layer: r, isWindow: true, matter: 'plain' });
        else h.box(at, [half * 1.01, (high / rows) * 0.98, 0.26], color, { turn: [0, a, (chance(number, r * 8 + side, 5) - 0.5) * 0.09], layer: r });
      }
    }
  }
  const top = lean * high;
  h.box([top, high + 0.12, 0], [3.5, 0.22, 3.5], '#6b4128', { layer: rows });
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) h.log([top + x * 1.4, high + 0.85, z * 1.4], [0.22, 1.5, 0.22], '#6b4128', { layer: rows + 1 });
  h.spire(2.6, high + 1.55, [1.1, 1.3, 1.5], { color: ROOFS[number % ROOFS.length], layer: rows + 2, count: 9 });
  h.log([top, high + 6.4, 0], [0.12, 2, 0.12], IRON, { layer: rows + 5 });
  for (let i = 0; i < 3; i++) h.box([top + 0.42 + i * 0.6, high + 7.05 - i * 0.05, 0], [0.62, 0.62 - i * 0.14, 0.05], CLOTH[(number + i) % CLOTH.length], { layer: rows + 6, dry: true, matter: 'plain', waves: 0.2 + i * 0.6, moves: true });
  h.banner([top * 0.6, high - 0.6, 1.45], 1.1, 2.2, CLOTH[(number + 2) % CLOTH.length], rows - 1);
}

// ---- The gate: two towers beside it, a beam, and the great wheel over all ----
function gate(b) {
  const h = helpers(b);
  const half = P.WALL * Math.sin(P.GATE) + 0.4;
  for (const side of [-1, 1]) {
    for (let r = 0; r < 6; r++) h.log([side * half, 0.5 + r, 0], [0.95, 1, 0.95], WOOD, { layer: r });
    h.banner([side * (half - 0.2), 4.8, 0.55], 0.9, 1.9, CLOTH[side + 1]);
    h.lamp([side * (half - 0.7), 2.6, 0.55]);
  }
  for (let i = 0; i < 8; i++) h.box([(i - 3.5) * ((half * 2 + 1) / 8), 6.2, 0], [(half * 2 + 1) / 8, 0.6, 0.7], WOOD, { turn: [0, 0, (i % 2 - 0.5) * 0.08], layer: 6 });
  h.wheel([0, 8.7, 0], 2.3, 7, '#b9513f');
  // The name of the town in no letters that anybody can read
  for (let i = 0; i < 7; i++) h.box([(i - 3) * 0.72, 5.55, 0.42], [0.5, 0.62, 0.08], DOORS[i], { turn: [0, 0, Math.sin(i * 2.4) * 0.2], layer: 6 });
}

// ---- The Goblin Market: a big crooked shop, stacked to the top ----
function market(b) {
  const h = helpers(b);
  const W = 13;
  for (let i = 0; i < 12; i++) for (let r = 0; r < 5; r++) h.box([(i - 5.5) * (W / 12), 0.5 + r, -2.6], [(W / 12) * 0.98, 0.99, 0.3], r % 2 ? WOOD : OLD, { layer: r });
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) for (let r = 0; r < 4; r++) h.log([x, 0.5 + r, 2.2], [0.34, 1, 0.34], '#6b4128', { layer: r });
  h.stripes({ width: W + 1, depth: 6, high: 5.2, fall: 1.5, z: 0 });
  h.stripes({ width: W * 0.6, depth: 3.4, high: 7, fall: 1, z: -1.4, colors: ['#3f8f8a', CREAM], layer: 6 });
  for (const x of [-3.6, 0, 3.6]) h.log([x, 6.1, -2.6], [0.2, 2.2, 0.2], '#6b4128', { layer: 5 });
  // The counter and its goods
  for (let i = 0; i < 10; i++) h.box([(i - 4.5) * 1.05, 0.5, 2], [1.04, 1, 0.7], i % 3 ? WOOD : DOORS[i % 7], { layer: 0 });
  for (let i = 0; i < 16; i++) h.pot([(i - 7.5) * 0.66, 1, 2 + Math.sin(i * 7) * 0.15], 0.28 + (i % 3) * 0.08, DOORS[i % 7]);
  // Shelves full to the top
  for (let s = 0; s < 3; s++) {
    const y = 1.4 + s * 1.1;
    h.box([0, y, -2.2], [W - 1, 0.1, 0.7], '#6b4128', { layer: s + 1 });
    for (let i = 0; i < 17; i++) {
      const x = (i - 8) * 0.7;
      const k = chance(i, s, 7);
      if (k < 0.3) h.pot([x, y, -2.15], 0.36 + k * 0.4, DOORS[(i + s) % 7]);
      else if (k < 0.55) h.crate([x, y + 0.05, -2.15], 0.4 + k * 0.2, k, s + 1);
      else if (k < 0.75) h.log([x, y + 0.34, -2.15], [0.3, 0.6, 0.3], CLOTH[i % 5], { layer: s + 1, matter: 'plain' });
      else if (k < 0.9) h.box([x, y + 0.4, -2.2], [0.5, 0.62, 0.12], CREAM, { turn: [0, 0, k - 0.8], layer: s + 1 });
    }
  }
  for (const [x, z, s] of [[-7.4, 1.4, 1.1], [-7.2, 0.1, 0.8], [7.3, 1.2, 1], [7.5, -0.2, 1.2]]) h.crate([x, 0, z], s, x);
  h.crate([7.4, 1.2, -0.1], 0.7, 0.4, 2);
  h.barrel([-6.4, 0, 2.6]);
  for (const x of [-6, -2, 2, 6]) h.lamp([x, 3.55, 2.6], 3);
  h.wheel([0, 4.5, -2.35], 0.8, 4, '#e0a52c');
}

function stall(b, { number }) {
  const h = helpers(b);
  for (const [x, z] of [[-1.2, -0.7], [1.2, -0.7], [1.2, 0.7], [-1.2, 0.7]]) for (let r = 0; r < 2; r++) h.log([x, 0.55 + r * 1.1, z], [0.16, 1.1, 0.16], '#6b4128', { layer: r });
  for (let i = 0; i < 4; i++) h.box([(i - 1.5) * 0.66, 0.95, 0.55], [0.65, 0.14, 0.6], WOOD, { layer: 0 });
  h.stripes({ width: 3, depth: 2.1, high: 2.55, fall: 0.5, colors: [CLOTH[number % 5], CREAM], layer: 3 });
  for (let i = 0; i < 5; i++) h.pot([(i - 2) * 0.48, 1.02, 0.55], 0.26, DOORS[(i + number) % 7]);
  h.crate([1.9, 0, 0], 0.7, 0.3);
  h.barrel([-1.9, 0, 0.2], 0.6, 0.8);
}

// ---- A crooked hut ----
function hut(b, { number }) {
  const h = helpers(b);
  const [w, d] = [3.4, 3];
  const lean = (chance(number, 1, 9) - 0.5) * 0.12;
  const color = number % 3 === 0 ? OLD : WOOD;
  for (let r = 0; r < 3; r++) {
    const y = 0.42 + r * 0.82;
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * (w / 4) + lean * y;
      if (!(i === 1 && r < 2)) {
        if (i === 3 && r === 1) h.add('box', [x, y, d / 2], [0.62, 0.62, 0.26], LAMP, { layer: r, isWindow: true, matter: 'plain' });
        else h.box([x, y, d / 2], [w / 4, 0.81, 0.22], color, { layer: r });
      }
      h.box([x, y, -d / 2], [w / 4, 0.81, 0.22], color, { layer: r });
    }
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) h.box([(side * w) / 2 + lean * y, y, (i - 1) * (d / 3)], [0.22, 0.81, d / 3], color, { layer: r });
  }
  h.box([-w / 8 + lean, 0.82, d / 2 + 0.04], [0.8, 1.62, 0.2], DOORS[number % 7], { layer: 0, matter: 'wood' });
  h.box([-w / 8 + lean + 0.22, 0.85, d / 2 + 0.18], [0.09, 0.09, 0.08], BRASS, { layer: 0 });
  // The roof: patches that do not match, steep and askew
  const roof = ROOFS[number % ROOFS.length];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) {
    const out = (r + 0.5) / 3;
    const patch = chance(number, i * 7 + r * 3 + side, 13) < 0.22 ? ROOFS[(number + i + r) % 5] : roof;
    h.box([(i - 1.5) * (w / 4 + 0.12) + lean * 3, 4.25 - out * 1.75, side * out * (d / 2 + 0.35)], [w / 4 + 0.13, 0.12, 0.72], patch, { turn: [side * 0.82, 0, 0], layer: 5 - r });
  }
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) h.box([side * (w / 2) + lean * 3, 2.75, (i - 1.5) * 0.45], [0.2, 0.62 + (i % 3 ? 0.55 : 0), 0.45], color, { layer: 3 });
  // A bent pipe, from which the smoke comes
  h.log([w * 0.28, 3.9, -0.4], [0.28, 1.2, 0.28], IRON, { layer: 6 });
  h.log([w * 0.28 + 0.24, 4.7, -0.4], [0.26, 0.8, 0.26], IRON, { turn: [0, 0, -0.75], layer: 7 });
  h.add('box', [w * 0.28 + 0.52, 5.02, -0.4], [0.36, 0.1, 0.36], IRON, { turn: [0, 0, -0.75], layer: 8, isChimneyTop: true });
  if (number % 2) h.barrel([w / 2 + 0.6, 0, d / 4]);
  else h.crate([-w / 2 - 0.6, 0, d / 4], 0.8, 0.5);
}

// ---- Drums, catapults, the ram ----
function greatDrum(b, { number }) {
  const h = helpers(b);
  for (let i = 0; i < 6; i++) h.box([Math.cos(i * 1.047) * 0.85, 0.3, Math.sin(i * 1.047) * 0.85], [0.3, 0.6, 0.3], '#6b4128', { layer: 0 });
  h.add('trunk', [0, 1.35, 0], [2.3, 1.5, 2.3], CLOTH[number % 5], { layer: 1, burns: true, matter: 'wood' });
  for (const y of [0.68, 2.02]) h.log([0, y, 0], [2.42, 0.18, 2.42], BRASS, { layer: y > 1 ? 2 : 1 });
  h.log([0, 2.14, 0], [2.2, 0.08, 2.2], CREAM, { layer: 3, matter: 'plain' });
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628;
    h.box([Math.sin(a) * 1.13, 1.35, Math.cos(a) * 1.13], [0.07, 1.3, 0.05], CREAM, { turn: [0, a, i % 2 ? 0.45 : -0.45], layer: 1, matter: 'plain' });
  }
}

function catapult(b) {
  const h = helpers(b);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) h.box([side * 0.8, 0.75, (i - 1) * 0.95], [0.24, 0.3, 0.96], WOOD, { layer: 0 });
    for (const z of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        h.box([side * 1.05, 0.55 + Math.sin(a) * 0.45, z + Math.cos(a) * 0.45], [0.18, 0.38, 0.16], '#6b4128', { turn: [-a, 0, 0], layer: 0 });
      }
      h.box([side * 1.05, 0.55, z], [0.14, 0.8, 0.1], '#c38d52', { layer: 0 });
    }
    for (let r = 0; r < 2; r++) h.box([side * 0.8, 1.3 + r * 0.8, 0], [0.22, 0.8, 0.26], '#6b4128', { layer: r + 1 });
  }
  h.log([0, 2.6, 0], [0.24, 1.9, 0.24], IRON, { turn: [0, 0, Math.PI / 2], layer: 3 });
  // The arm, drawn back, with a cabbage in its spoon
  for (let i = 0; i < 5; i++) h.box([0, 2.95 - i * 0.42, 0.55 - i * 0.56], [0.24, 0.22, 0.74], WOOD, { turn: [-0.64, 0, 0], layer: 4 });
  h.log([0, 0.98, -2.05], [1.1, 0.3, 1.1], IRON, { layer: 4 });
  h.add('cap', [0, 1.42, -2.05], [0.85, 0.66, 0.85], '#8fbf4d', { layer: 5 });
  h.add('cap', [0.1, 1.55, -2.0], [0.6, 0.55, 0.6], '#b6dc6a', { layer: 5, turn: [0.3, 0, -0.3] });
  h.box([0, 2.7, 1.1], [0.8, 0.8, 0.8], IRON, { layer: 5 }); // the weight: a stove door and more
  for (let i = 0; i < 3; i++) h.add('cap', [1.9, 0.25 + (i === 2 ? 0.42 : 0), -1.4 + i * 0.6 - (i === 2 ? 0.9 : 0)], [0.6, 0.5, 0.6], '#9ac955', { layer: i === 2 ? 2 : 1 });
}

function ram(b) {
  const h = helpers(b);
  for (let i = 0; i < 4; i++) h.box([0, 0.85, (i - 1.5) * 0.8], [1.6, 0.2, 0.8], WOOD, { layer: 1 });
  for (const side of [-1, 1]) for (const z of [-1.1, 1.1]) h.log([side * 0.95, 0.55, z], [1.1, 0.2, 1.1], '#6b4128', { turn: [0, 0, Math.PI / 2], layer: 0 });
  // An old stove goes first, door and pipe and all
  h.box([0, 1.55, 1.3], [1.2, 1.2, 1], '#3f4450', { layer: 2 });
  h.box([0, 1.45, 1.84], [0.6, 0.55, 0.1], '#2a2d35', { layer: 2 });
  h.box([0.18, 1.45, 1.92], [0.1, 0.22, 0.08], BRASS, { layer: 2 });
  h.log([-0.25, 2.55, 1.2], [0.3, 0.9, 0.3], IRON, { layer: 3 });
  h.log([0, 1.25, -0.5], [0.5, 2.6, 0.5], WOOD, { turn: [Math.PI / 2, 0, 0], layer: 2 });
}

// ---- What they have carried off ----
const THINGS = {
  bath(h) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      h.box([Math.cos(a) * 1.25, 0.75, Math.sin(a) * 0.7], [0.56, 0.75, 0.16], '#f4f1ea', { turn: [0, Math.PI / 2 - Math.atan2(Math.sin(a) / 0.7, Math.cos(a) / 1.25), 0], layer: 1, matter: 'stone' });
      h.box([Math.cos(a) * 1.3, 1.17, Math.sin(a) * 0.74], [0.58, 0.14, 0.24], BRASS, { turn: [0, Math.PI / 2 - Math.atan2(Math.sin(a) / 0.7, Math.cos(a) / 1.25), 0], layer: 2 });
    }
    h.box([0, 0.45, 0], [2.3, 0.18, 1.2], '#f4f1ea', { layer: 0, matter: 'stone' });
    h.box([0, 0.95, 0], [2.3, 0.06, 1.2], '#8fd4ec', { layer: 1, matter: 'plain' });
    for (const [x, z] of [[-0.9, -0.45], [0.9, -0.45], [0.9, 0.45], [-0.9, 0.45]]) h.box([x, 0.2, z], [0.22, 0.4, 0.22], BRASS, { layer: 0 });
  },
  bell(h) {
    for (const side of [-1, 1]) for (let r = 0; r < 3; r++) h.log([side * 1.1, 0.5 + r, 0], [0.26, 1, 0.26], '#6b4128', { layer: r });
    h.box([0, 3.1, 0], [2.8, 0.26, 0.3], '#6b4128', { layer: 3 });
    h.add('cap', [0, 2.25, 0], [1.2, 1.25, 1.2], BRASS, { layer: 2 });
    h.log([0, 1.65, 0], [1.3, 0.14, 1.3], BRASS, { layer: 2 });
    h.log([0, 1.45, 0], [0.18, 0.4, 0.18], IRON, { layer: 2 });
  },
  signpost(h) {
    for (let r = 0; r < 3; r++) h.log([0, 0.5 + r, 0], [0.22, 1, 0.22], '#6b4128', { layer: r, turn: [0, 0, 0.03] });
    for (const [y, a, color] of [[2.75, 0.3, CREAM], [2.3, -2.6, '#c38d52'], [1.85, 1.9, '#3f8f8a']]) {
      h.box([Math.cos(a) * 0.55, y, -Math.sin(a) * 0.55], [1.1, 0.32, 0.08], color, { turn: [0, a, 0.08], layer: 2 });
    }
  },
  boat(h) {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.55;
      const half = 1.15 * Math.sqrt(Math.max(0.1, 1 - ((i - 0.5) / 7) ** 2));
      h.box([x, 0.2, 0], [0.56, 0.14, half * 1.5], '#8a5630', { layer: 0 });
      for (const side of [-1, 1]) {
        h.box([x, 0.55, side * half * 0.9], [0.57, 0.6, 0.12], '#3f7f86', { turn: [side * 0.42, 0, 0], layer: 1 });
        h.box([x, 1, side * (half + 0.1)], [0.57, 0.34, 0.14], CREAM, { turn: [side * 0.2, 0, 0], layer: 2 });
      }
    }
    for (let r = 0; r < 3; r++) h.log([-1.4, 0.8 + r, 0], [0.18, 1, 0.18], '#6b4128', { layer: r + 1 });
    h.box([-0.8, 3, 0], [1.2, 0.9, 0.04], CREAM, { layer: 4, dry: true, matter: 'plain', waves: 0.5, moves: true });
  },
  barrel(h) {
    h.barrel([0, 0, 0], 1.5, 1.2);
    h.box([0, 1.19, 0], [1, 0.06, 1], '#4fb8e0', { layer: 2, matter: 'plain' });
  },
};
const thing = (b, { what }) => THINGS[what](helpers(b));

// Poles with little flags over the street
function bunting(b) {
  const h = helpers(b);
  for (const side of [-1, 1]) for (let r = 0; r < 4; r++) h.log([side * 6.5, 0.5 + r, 0], [0.2, 1, 0.2], '#6b4128', { layer: r });
  h.bunting([-6.5, 4, 0], [6.5, 4, 0], 0, { layer: 4, colors: CLOTH, size: 0.55 });
}

// One part of the town, as sleepers.js wants it: { x, y, z, reach, height, create() }
function site(build, x, z, turn, extra) {
  const at = { x: x + P.MIDDLE.x, z: z + P.MIDDLE.z };
  const own = {
    ...extra, x: at.x, z: at.z, y: groundHeight(at.x, at.z), turn, reach: extra.reach ?? 3, height: extra.height ?? 5,
    isBuilding: true,
    create: () => putTogether(build, own),
  };
  return own;
}

const UP = new THREE.Vector3(0, 1, 0);
export function putTogether(build, own) {
  const { x, y, z, turn, number = 0 } = own;
  const center = new THREE.Vector3(x, y, z);
  const rotation = new THREE.Quaternion().setFromAxisAngle(UP, turn);
  const builder = createBuilder(number * 17 + 3, () => 0);
  build(builder, own);
  const pieces = builder.parts.filter((part) => part.scale.x > 0.02).map((part) => {
    const piece = createPiece({ ...part, lives: null, position: part.position.applyQuaternion(rotation).add(center) });
    piece.rotation.premultiply(rotation);
    piece.home.rotation.copy(piece.rotation);
    return piece;
  });
  return { kind: 'house', center, pieces, site: own };
}

// +z of a site looks towards a place
const towards = (x, z, atX = 0, atZ = 0) => Math.atan2(atX - x, atZ - z);

export function townSites() {
  const sites = [];
  P.WALL_PARTS.forEach(([a, b], number) => {
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const long = Math.hypot(b.x - a.x, b.z - a.z) + 0.15;
    sites.push(site(wall, x, z, towards(x, z), { long, number, reach: long / 2 + 0.5, height: 4.5 }));
  });
  P.TOWERS.forEach(({ x, z, high, lean }, number) => sites.push(site(tower, x * 1.012, z * 1.012, towards(x, z), { high, lean, number, height: high + 8 })));
  sites.push(site(gate, P.WALL * Math.cos(P.GATE), 0, Math.PI / 2, { reach: 5.5, height: 11 }));
  sites.push(site(market, P.MARKET.x, P.MARKET.z, P.MARKET.turn, { reach: 8, height: 8 }));
  P.STALLS.forEach(({ x, z, turn }, number) => sites.push(site(stall, x, z, turn, { number })));
  P.HUTS.forEach(({ x, z, turn }, number) => sites.push(site(hut, x, z, turn, { number, height: 6 })));
  P.DRUMS.forEach(({ x, z }, number) => sites.push(site(greatDrum, x, z, 0, { number, height: 2.5 })));
  P.CATAPULTS.forEach(({ x, z, turn }, number) => sites.push(site(catapult, x, z, turn, { number })));
  sites.push(site(ram, P.RAM.x, P.RAM.z, P.RAM.turn, { height: 3 }));
  for (const [what, { x, z }] of Object.entries(P.THINGS)) sites.push(site(thing, x, z, towards(x, z, 6, 0), { what, height: 4 }));
  P.BUNTING.forEach((x, number) => sites.push(site(bunting, x, 0, Math.PI / 2, { number, reach: 7 })));
  return sites;
}
