// What buildings are made of: walls, beams, roofs, legs and chimneys, piece by piece.
// Everything is about one metre big, because spells find a piece by its middle.
import * as THREE from 'three';
import { createPiece } from './debris.js';
import { chance, groundHeight } from './ground.js';
import { TILE_TAPER } from './shapes.js';

export const COLORS = {
  plaster: ['#f7e8c8', '#f2dfb8', '#fbeed4'], stone: ['#b9b3a6', '#a9a498', '#c7c1b3', '#9f9a90'],
  boards: ['#a9744a', '#9c6a42', '#b47f54'], logs: ['#8f5d38', '#9b6840', '#84532f'], beam: '#6b4128',
  moss: ['#7f9a58', '#8fa565', '#74904f'], window: '#ffd27a', door: '#7a4a28',
  frame: ['#e9e1cd', '#e2d9c2', '#efe8d8'], // light stone around doors and windows
};
// What a part is made of, where nobody says it
const MATTER = new Map([[COLORS.plaster, 'plaster'], [COLORS.stone, 'stone'], [COLORS.moss, 'stone'], [COLORS.frame, 'stone']]);
const matterOf = (shape, color, { burns, dry, leaf }) => {
  const own = MATTER.get(color) ?? (burns && !dry && !leaf ? 'wood' : 'plain');
  return shape !== 'log' ? own : { wood: 'round', stone: 'rock' }[own] ?? own;
};
// The light in a room behind a door also says what is in it, see foliage.js: a home, a store, plants under glass or a chapel
const ROOM = '#ffe9cf';
export const [STORE, GLASSHOUSE, CHAPEL] = ['#ffdf9f', '#dff5a8', '#eef0ff'];
// Every house chooses one of each
const DOORS = [COLORS.door, COLORS.door, '#5d7a4a', '#3f6f86', '#96492f', '#8a6a2f'];
const VINES = [['#4f8f3a', '#5f9f3f', '#457f35'], ['#4f8f3a', '#5f9f3f', '#457f35'], ['#6fa544', '#7fb04c', '#5f9540'], ['#b8553a', '#c96a3f', '#8f9a45']];
const FLOWERS = [['#f08fb0', '#fbf3e2'], ['#f6d04a', '#e8604f'], ['#a98be0', '#f6d04a'], ['#e8604f', '#fbf3e2'], ['#7fa8ee', '#f08fb0']];
const CURTAINS = ['#f4ead8', '#e9a79c', '#a9cbd6', '#f0d48a', '#c3d6a0', '#d3b6dc'];
const IRON = '#4a4f57';
const ROW = 0.9; // height of one row of a wall
const BURNS_DOWN_TIME = 9; // seconds for one piece, so that a burning house can be watched

const UP = new THREE.Vector3(0, 1, 0);
const { lerp } = THREE.MathUtils;
const { sin } = Math;

// How a roof goes up. out is 0 at the ridge and 1 above the wall; the result is 0 at the wall and 1 at the ridge.
export const ROOF_LINES = {
  swept: (out) => (1 - out) ** 1.3, // flat at the edge and steep at the top, as in a fairy tale
  bent: (out) => (out > 0.6 ? (1 - out) * 1.65 : 0.66 + (0.6 - out) * 0.567), // the wide roof of a barn
  lean: (out) => 1 - out,
};

// Collects parts: { shape, position, rotation, scale, color, layer, ... }. The same seed always gives the same building.
// groundAt(x, z) is the height of the land there.
export function createBuilder(seed, groundAt = () => 0) {
  const parts = [];
  let count = 0;
  let trims = 0; // what lives has its own luck, so that the walls keep the colours they always had
  let windowCount = 0;
  const doorways = []; // of this building so far: { place, top }
  const random = () => chance(seed, count++, 77);
  const wallRandom = random;
  const pick = (list, dice = random) => (Array.isArray(list) ? list[Math.floor(dice() * list.length)] : list);

  function add(shape, [x, y, z], [wide, high, deep], color, { turn = [0, 0, 0], ...extra } = {}) {
    const matter = extra.matter ?? matterOf(shape, color, extra);
    const random = extra.lives ? () => chance(seed, trims++, 78) : wallRandom;
    const paint = matter === 'plaster' ? new THREE.Color(Array.isArray(color) ? color[0] : color) // one smooth wall
      : new THREE.Color(pick(color, random)).offsetHSL(0, 0, (random() - 0.5) * 0.03);
    parts.push({
      shape, position: new THREE.Vector3(x, y, z), scale: new THREE.Vector3(wide, high, deep),
      rotation: new THREE.Euler(...turn), color: paint, ...extra, matter,
    });
  }

  // What stands at x, y, z and looks to one side: along it to its right, up, and out of it
  const facing = ([x, y, z], angle) => (along, up, out) => [x + Math.cos(angle) * along + Math.sin(angle) * out, y + up, z - Math.sin(angle) * along + Math.cos(angle) * out];

  // A door that opens when she comes near, and the painted room behind it, see house-life.js. place is the middle of
  // the threshold, thick the wall around it. way: on which side it hangs. sill: how high a step before it is.
  function doorway(place, angle, { wide = 1, high = ROW * 2, thick = 0.34, sill = 0, color = COLORS.door, layer = 0, way = -1, leaves = 1, cross, leaf = 0.94, room = ROOM, handle = '#e0a92e' } = {}) {
    const n = doorways.push({ place, top: place[1] + high }) - 1;
    const at = facing(place, angle);
    const inside = Math.min(0.13, thick * 0.5);
    add('room', at(0, high / 2, -inside / 2), [wide, high, thick - inside], room, { turn: [0, angle, 0], layer, burns: true, isWindow: true, matter: 'plain', lives: { part: 'room', n } });
    const each = (wide * leaf) / leaves;
    for (const side of leaves === 1 ? [way] : [-1, 1]) {
      const middle = leaves === 1 ? 0 : (side * each) / 2;
      const lives = { part: 'door', n, way: side, hinge: at((side * wide * leaf) / 2, 0, thick / 2 + 0.02), axis: [0, 1, 0] };
      const own = { layer: layer + 1, burns: true, matter: 'wood', lives };
      for (const [from, to, up] of [[sill, high / 2, 0], [high / 2, high, 1]]) {
        add('box', at(middle, (from + to) / 2, thick / 2 - 0.035), [each * 0.995, (to - from) * 0.99, 0.09], color, { ...own, turn: [0, angle, 0], layer: layer + up });
      }
      if (cross) for (const tilt of [-1, 1]) for (const up of [-1, 1]) {
        add('box', at(middle + tilt * up * each * 0.24, high * (0.5 + up * 0.235), thick / 2 + 0.03), [0.13, Math.hypot(each, high) * 0.48, 0.05], cross, { ...own, turn: [0, angle, -tilt * Math.atan2(each, high), 'YXZ'] });
      } else add('box', at(middle - side * each * 0.36, high * 0.52, thick / 2 + 0.03), [0.07, 0.16, 0.07], handle, { ...own, turn: [0, angle, 0], burns: false, matter: 'plain' });
    }
  }

  const dice = () => chance(seed, trims++, 78);
  const choose = (list, n) => list[Math.floor(chance(seed, n, 79) * list.length)];
  // What this house has chosen for itself
  const style = { door: choose(DOORS, 1), curtain: choose(CURTAINS, 2), hasSign: chance(seed, 3, 79) < 0.35, hasBunting: chance(seed, 4, 79) < 0.35,
    vines: [0, 1, 1, 2][Math.floor(chance(seed, 6, 79) * 4)], vine: choose(VINES, 7), blooms: chance(seed, 8, 79) < 0.4, flowers: choose(FLOWERS, 9) };

  // A box with flowers. It hangs on the wall, or stands.
  function flowerBox(place, angle, { wide, layer, hangs = true }) {
    const at = facing(place, angle);
    const own = { turn: [0, angle, 0], layer, burns: true };
    add('box', at(0, 0, 0), [wide * 0.96, 0.2, 0.26], COLORS.beam, { ...own, lives: { part: 'still', hangs } });
    const count = Math.max(2, Math.round(wide / 0.26));
    for (let i = 0; i < count; i++) {
      add('leaves', at(((i + 0.5) / count - 0.5) * wide * 0.92, 0.19 + 0.05 * (i % 2), 0), [0.29, 0.28, 0.29], i % 2 ? style.flowers[(i >> 1) % 2] : '#5f9f3f',
        { ...own, dry: true, matter: 'plain', lives: { part: 'plant', hangs } });
    }
  }

  // A plant that climbs a wall and spreads out at the top. at(along, up, out) is a place on the wall, along from its corner.
  // isFree(along, up) says where there is no window and no door.
  function vine(at, { high, wide = 2.2, layer = 0, count = 13, isFree = () => true, greens = style.vine }) {
    const begin = dice() * 0.12;
    for (let i = 0; i < count; i++) {
      const share = i / (count - 1);
      const up = 0.2 + share * (high - 0.35);
      const along = 0.28 + begin + (i % 3 === 0 ? 0 : (0.25 + dice()) * wide * 0.7 * share * share + (i % 2) * 0.22);
      const place = isFree(along, up) ? along : 0.28 + begin;
      if (!isFree(place, up)) continue;
      const size = 0.42 + 0.16 * dice();
      const own = { layer: layer + Math.floor(up / ROW), burns: true, dry: true, matter: 'plain', lives: { part: 'plant', hangs: true } };
      add('leaves', at(place, up, 0.08), [size, size, size], greens, own);
      if (style.blooms && i % 3 === 1) add('leaves', at(place + 0.1, up + 0.08, 0.2), [0.22, 0.22, 0.22], style.flowers[0], own);
    }
  }

  // At some homes one or two corners of the walls are green. sides: [{ at, long, isFree }], see walls.
  function vines(sides, high, layer) {
    if (style.vines === 0) return;
    const first = Math.floor(dice() * sides.length);
    for (let i = 0; i < style.vines; i++) {
      const { at, long, isFree } = sides[(first + i * 2 + (i > 0 ? 1 : 0)) % sides.length];
      const isRight = dice() < 0.5; // at which end of the wall
      const place = (along) => (isRight ? long - along : along);
      vine((along, up, out) => at(place(along), up, out), { high, layer, isFree: (along, up) => isFree(place(along), up) });
    }
  }

  // What belongs to one window: place is its middle in the wall, wide its width, out how far its shutters stand out.
  // isFree(way) says whether there is room for a shutter on this side.
  function windowTrims(place, angle, { wide, out, high = ROW, shutters, isHome, hasBox = true, isFree = () => true, layer }) {
    const n = windowCount++;
    const at = facing(place, angle);
    const own = { turn: [0, angle, 0], layer, burns: true };
    if (isHome && dice() < 0.6) {
      const lives = { part: 'curtain', n, hinge: at(0, high * 0.42, out + 0.01), axis: [-Math.cos(angle), 0, Math.sin(angle)], hangs: true };
      for (const way of [-1, 1]) add('box', at(way * wide * 0.3, 0, out + 0.01), [wide * 0.3, high * 0.84, 0.03], style.curtain, { ...own, matter: 'plain', lives });
    }
    if (isHome && hasBox && dice() < 0.45) flowerBox(at(0, -high * 0.47 - 0.17, out + 0.12), angle, { wide, layer });
    if (shutters) for (const way of [-1, 1]) {
      if (!isFree(way)) continue;
      add('box', at(way * (wide * 0.48 + 0.2), 0, out), [0.4, high * 0.92, 0.07], shutters,
        { ...own, lives: { part: 'shutter', n, way, hinge: at(way * wide * 0.48, 0, out + 0.055), axis: [0, 1, 0], hangs: true } });
    }
  }

  // A board that hangs from a bar and swings
  function sign(place, angle, layer) {
    const at = facing(place, angle);
    const own = { turn: [0, angle, 0], layer, burns: true };
    add('box', at(0, 0, 0.36), [0.07, 0.07, 0.76], COLORS.beam, { ...own, lives: { part: 'still', hangs: true } });
    const lives = { part: 'sign', n: dice() * 6, hinge: at(0, 0, 0.4), axis: [Math.sin(angle), 0, Math.cos(angle)], hangs: true };
    add('box', at(0, -0.29, 0.42), [0.06, 0.4, 0.5], COLORS.boards, { ...own, lives });
    add('box', at(0, -0.29, 0.42), [0.09, 0.2, 0.26], style.door, { ...own, matter: 'plain', lives });
  }

  // Little flags on a line from one place to another
  function bunting(from, to, angle, { layer, colors = ['#e8604f', '#f6d04a', '#4f9fc4', '#fbf3e2'], size = 0.42 }) {
    const count = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / size);
    const [first, swap] = [Math.floor(dice() * colors.length), chance(seed, 5, 79) * 40];
    for (let i = 0; i < count; i++) {
      const share = (i + 0.5) / count;
      const y = lerp(from[1], to[1], share) - 0.18 * sin(share * Math.PI);
      const [x, z] = [lerp(from[0], to[0], share), lerp(from[2], to[2], share)];
      add('box', [x, y - 0.12, z], [size * 0.62, 0.24, 0.025], colors[(first + i) % colors.length],
        { turn: [0, angle, 0], layer, burns: true, dry: true, matter: 'plain', lives: { part: 'cloth', n: swap + i, hinge: [x, y, z], axis: [Math.cos(angle), 0, -Math.sin(angle)], hangs: true } });
    }
  }

  // A lantern on a bracket at the wall. place: where the bracket begins
  function lantern(place, angle, layer) {
    const at = facing(place, angle);
    const own = { turn: [0, angle, 0], layer, matter: 'plain' };
    add('box', at(0, 0, 0.2), [0.06, 0.06, 0.44], IRON, { ...own, lives: { part: 'still', hangs: true } });
    const lives = { part: 'lantern', n: dice() * 6, hinge: at(0, 0, 0.36), axis: [Math.sin(angle), 0, Math.cos(angle)], hangs: true };
    add('box', at(0, -0.27, 0.36), [0.19, 0.27, 0.19], '#ffd98a', { ...own, isWindow: true, lives });
    add('log', at(0, -0.09, 0.36), [0.29, 0.12, 0.29], IRON, { ...own, lives });
    add('log', at(0, -0.43, 0.36), [0.23, 0.05, 0.23], IRON, { ...own, lives });
  }

  // A row of pieces from one place to another. at(share, i) can give other options for one piece, or null for a gap.
  function row([x0, y0, z0], [x1, y1, z1], { size = 1, high, deep, color, at = () => ({}), ...extra }) {
    const long = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const pieces = Math.max(1, Math.round(long / size));
    const turn = [0, Math.atan2(-(z1 - z0), x1 - x0), Math.asin((y1 - y0) / long)];
    for (let i = 0; i < pieces; i++) {
      const share = (i + 0.5) / pieces;
      const own = at(share, i, pieces);
      if (!own) continue;
      const { color: ownColor = color, ...rest } = own;
      add('box', [lerp(x0, x1, share), lerp(y0, y1, share), lerp(z0, z1, share)], [(long / pieces) * 0.995, high, deep], ownColor, { turn, ...extra, ...rest });
    }
  }

  // A post made of short logs or beams, one on top of the other
  function post([x, z], from, to, { wide = 0.24, color = COLORS.beam, shape = 'box', layer = 0, size = 0.9, lean = [0, 0], ...extra }) {
    const pieces = Math.max(1, Math.round((to - from) / size));
    const high = (to - from) / pieces;
    for (let i = 0; i < pieces; i++) {
      const up = (i + 0.5) * high;
      const back = to - from - up;
      add(shape, [x + lean[0] * back, from + up, z + lean[1] * back], [wide, high * 0.995, wide], color, { layer: layer + i, burns: true, ...extra });
    }
  }

  // Four walls. door and windows are lists of { side, at }: side 0 is the front (+z), 1 right, 2 back, 3 left;
  // at counts pieces from the left end.
  function walls({ width, depth, from = 0, rows, color, thick = 0.34, layer = 0, burns = false, doors = [], windows = [], windowRow = 1, size = 1, frame = COLORS.beam, shutters, matter, isHome = Boolean(shutters), hasLantern = isHome, hasBox, hasVines = isHome && from === 0 }) {
    const free = [];
    const corners = [[-width / 2, depth / 2], [width / 2, depth / 2], [width / 2, -depth / 2], [-width / 2, -depth / 2]];
    corners.forEach(([x0, z0], side) => {
      const [x1, z1] = corners[(side + 1) % 4];
      const isIn = (list, i) => list.some((o) => o.side === side && Math.floor(o.at) === i);
      for (let r = 0; r < rows; r++) {
        const y = from + (r + 0.5) * ROW;
        row([x0, y, z0], [x1, y, z1], {
          size, high: ROW * 0.99, deep: thick, color, layer: layer + r, burns, matter,
          at: (share, i) => {
            if (r < 2 && isIn(doors, i)) {
              random(); // the colours of the wall stay as they were when a door was a part of it
              return null;
            }
            if (r === windowRow && isIn(windows, i)) return { color: COLORS.window, isWindow: true, matter: 'plain' };
            return {};
          },
        });
      }
      const long = Math.hypot(x1 - x0, z1 - z0);
      const step = long / Math.round(long / size);
      const [ax, az] = [(x1 - x0) / long, (z1 - z0) / long]; // along the wall
      const [ox, oz] = [-az, ax].map((v) => -v * (thick / 2 + 0.03)); // out of it
      const turn = [0, Math.atan2(-az, ax), 0];
      const on = (along, y, size, paint, extra) => add('box', [x0 + ax * along - ox, y, z0 + az * along - oz], size, paint, { turn, burns: true, ...extra });
      for (const { side: s, at } of windows) {
        if (s !== side) continue;
        const along = (Math.floor(at) + 0.5) * step;
        const y = from + (windowRow + 0.5) * ROW;
        on(along, y - ROW * 0.47, [step * 1.15, 0.12, 0.2], frame, { layer: layer + windowRow });
        on(along, y + ROW * 0.47, [step * 1.1, 0.12, 0.12], frame, { layer: layer + windowRow });
        on(along, y, [0.07, ROW * 0.85, 0.08], frame, { layer: layer + windowRow });
        if (shutters) for (const way of [-1, 1]) if (!isIn(doors, Math.floor(at) + way)) random(); // they were pieces of the wall once
        windowTrims([x0 + ax * along, y, z0 + az * along], turn[1], { wide: step, out: thick / 2 + 0.03, shutters, isHome, hasBox, layer: layer + windowRow, isFree: (way) => !isIn(doors, Math.floor(at) + way) });
      }
      const openings = [...windows, ...doors].filter((o) => o.side === side).map((o) => ({ middle: (Math.floor(o.at) + 0.5) * step, isDoor: doors.includes(o) }));
      free.push({ long, at: (along, up, out) => facing([x0, from, z0], turn[1])(along, up, out + thick / 2),
        isFree: (along, up) => openings.every(({ middle, isDoor }) => Math.abs(along - middle) > step * (isDoor ? 1.25 : 0.95) || (isDoor ? up > 2.7 : Math.abs(up - (windowRow + 0.5) * ROW) > 0.75)) });
      for (const { side: s, at, ...own } of doors) {
        if (s !== side) continue;
        const along = (Math.floor(at) + 0.5) * step;
        // The door hangs on one side, and the lantern on the other. No window may be there.
        const lampAt = own.lampAt ?? step * 0.86;
        const isTaken = (way) => isIn(windows, Math.floor(at) + way);
        const way = isTaken(1) || (!isTaken(-1) && dice() < 0.5) ? 1 : -1;
        doorway([x0 + ax * along, from, z0 + az * along], turn[1], { wide: step, thick, layer, way, ...(isHome ? { color: style.door } : { room: STORE }), ...own });
        // Both hang below the eaves, also at a low house
        const [lampUp, signUp] = [Math.min(2.28, rows * ROW - 0.2), own.signUp ?? Math.min(2.34, rows * ROW - 0.12)];
        if (isHome && style.hasSign && !isTaken(way)) sign([x0 + ax * (along + way * step * 0.8) - ox, from + signUp, z0 + az * (along + way * step * 0.8) - oz], turn[1], layer + 2);
        if (hasLantern) lantern([x0 + ax * (along - way * lampAt) - ox, from + lampUp, z0 + az * (along - way * lampAt) - oz], turn[1], layer + 1);
        for (const way of [-1, 1]) on(along + way * step * 0.55, from + ROW, [0.16, ROW * 2, 0.14], frame, { layer });
        on(along, from + ROW * 2 - 0.08, [step * 1.35, 0.16, 0.2], frame, { layer: layer + 1 });
      }
    });
    if (hasVines) vines(free, rows * ROW, layer);
  }

  // Little flags below the eaves in front, at some homes
  function eaves({ width, depth, y, out = 0.42, layer }) {
    if (style.hasBunting) bunting([-width / 2, y, depth / 2 + out], [width / 2, y, depth / 2 + out], 0, { layer });
  }

  // Four walls of round logs, which cross at the corners. doors and windows as in walls.
  function logWalls({ width, depth, from = 0, rows, color = COLORS.logs, layer = 0, doors = [], windows = [], frame = COLORS.beam, shutters }) {
    const thick = 0.46;
    const free = [];
    for (let side = 0; side < 4; side++) {
      const isLong = side % 2 === 0;
      const long = (isLong ? width : depth) + 0.7;
      const pieces = Math.round(long / 1.2);
      const step = long / pieces;
      const way = side === 0 || side === 3 ? 1 : -1; // from left to right, seen from outside
      const wall = side < 2 ? 1 : -1; // which side of the middle it stands on
      const at = (i, y, out = 0) => {
        const along = way * ((i + 0.5) * step - long / 2);
        return isLong ? [along, y, wall * (depth / 2 + out)] : [wall * (width / 2 + out), y, along];
      };
      const box = (wide, high, deep) => (isLong ? [wide, high, deep] : [deep, high, wide]);
      const has = (list, i) => list.some((o) => o.side === side && o.at === i);
      for (let r = 0; r < rows; r++) for (let i = 0; i < pieces; i++) {
        if ((r < 4 && has(doors, i)) || ((r === 2 || r === 3) && has(windows, i))) continue;
        const y = from + (r + 0.5 + (isLong ? 0 : 0.5)) * thick * 0.92;
        add('log', at(i, y), [thick, step * 0.99, thick], color, { turn: isLong ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], layer: layer + r, burns: true });
      }
      const wood = { burns: true, layer };
      for (const { at: i } of doors.filter((d) => d.side === side)) {
        const hangs = has(windows, i + 1) ? 1 : -1;
        lantern(facing(at(i, from + 1.95), side * (Math.PI / 2))(-hangs * step * 0.78, 0, 0.2), side * (Math.PI / 2), layer + 3);
        doorway(at(i, from), side * (Math.PI / 2), { way: hangs, color: style.door, wide: step * 0.98, high: 1.78, thick: 0.4, leaf: 1, layer });
        add('box', at(i, from + 1.85, 0.12), box(step * 1.2, 0.18, 0.3), frame, { ...wood, layer: layer + 3 });
      }
      for (const { at: i } of windows.filter((w) => w.side === side)) {
        const y = from + (isLong ? 1.27 : 1.48);
        add('box', at(i, y), box(step * 0.98, 0.84, 0.2), COLORS.window, { layer: layer + 2, burns: true, isWindow: true });
        for (const up of [-0.44, 0.44]) add('box', at(i, y + up, 0.14), box(step * 1.1, 0.12, 0.3), frame, { ...wood, layer: layer + 2 });
        add('box', at(i, y, 0.12), box(0.08, 0.8, 0.08), frame, { ...wood, layer: layer + 2 });
        windowTrims(at(i, y), side * (Math.PI / 2), { wide: step, high: 0.84, out: 0.27, shutters, isHome: true, layer: layer + 2 });
      }
      const openings = [...windows, ...doors].filter((o) => o.side === side).map((o) => ({ middle: (o.at + 0.5) * step, isDoor: doors.includes(o) }));
      free.push({ long, at: (along, up, out) => facing([0, from, 0], side * (Math.PI / 2))(along - long / 2, up, (isLong ? depth : width) / 2 + 0.2 + out),
        isFree: (along, up) => openings.every(({ middle, isDoor }) => Math.abs(along - middle) > step * (isDoor ? 1.2 : 0.95) || (isDoor ? up > 2.5 : Math.abs(up - 1.37) > 0.75)) });
    }
    vines(free, rows * thick * 0.92, layer);
  }

  // Dark beams on the outside: posts at the corners and every few metres, and one along the top.
  function timber({ width, depth, from = 0, rows, layer = 0, color = COLORS.beam, every = 2, wide = 0.22 }) {
    const first = parts.length;
    const out = 0.09;
    const [w, d] = [width / 2 + out, depth / 2 + out];
    for (const [x0, z0, x1, z1] of [[-w, d, w, d], [w, d, w, -d], [w, -d, -w, -d], [-w, -d, -w, d]]) {
      const long = Math.hypot(x1 - x0, z1 - z0);
      const posts = Math.max(1, Math.round(long / every));
      for (let i = 0; i < posts; i++) {
        post([lerp(x0, x1, i / posts), lerp(z0, z1, i / posts)], from, from + rows * ROW, { wide, color, layer, size: 1.35 });
      }
      const y = from + rows * ROW;
      row([x0, y, z0], [x1, y, z1], { size: 1.6, high: wide, deep: wide, color, layer: layer + rows - 1, burns: true });
    }
    // A post in front of a door begins above it.
    for (const post of parts.splice(first)) {
      const { position, scale } = post;
      const [bottom, top] = [position.y - scale.y / 2, position.y + scale.y / 2];
      const door = doorways.find(({ place, top: above }) => Math.hypot(place[0] - position.x, place[2] - position.z) < 0.6 && bottom < above && top > place[1]);
      if (door && top - door.top < 0.2) continue;
      if (door) [position.y, scale.y] = [(top + door.top) / 2, top - door.top];
      parts.push(post);
    }
  }

  // A roof with its ridge along x, and the walls under its two ends.
  // sides: which slopes it has. sag: how far the old ridge hangs down in the middle.
  function roof({ width, depth, from, rise, line = 'swept', over = 0.55, end = 0.4, rows = 4, color, thick = 0.2, layer, sag = 0.12, gable, gableBurns = true, burns = true, ridge = COLORS.beam, sides = [-1, 1], size = 1 }) {
    const heightAt = (out) => { // out in metres from the ridge
      const share = out / (depth / 2);
      return share <= 1 ? rise * ROOF_LINES[line](share) : (1 - share) * (depth / 2) * 0.42;
    };
    const half = depth / 2 + over;
    const columns = Math.round((width + 2 * end) / size);
    const step = (width + 2 * end) / columns;
    const hang = (x) => sag * Math.cos((x / (width / 2 + end)) * (Math.PI / 2));
    for (const side of sides) {
      for (let r = 0; r < rows; r++) {
        const [out0, out1] = [half * (1 - r / rows), half * (1 - (r + 1) / rows)];
        const [y0, y1] = [heightAt(out0), heightAt(out1)];
        const slope = Math.atan2(y1 - y0, out0 - out1);
        const paint = new THREE.Color(pick(color)).offsetHSL(0, 0, r % 2 ? 0.035 : 0); // so that the rows can be seen
        for (let i = 0; i < columns; i++) {
          const x = (i + 0.5) * step - width / 2 - end;
          const y = from + (y0 + y1) / 2 + thick * 0.6 - hang(x) + (random() - 0.5) * 0.05;
          add('box', [x, y, side * ((out0 + out1) / 2)], [step * 0.99, thick, Math.hypot(out0 - out1, y1 - y0) * 1.12], paint,
            { turn: [side * (slope - 0.05) + (random() - 0.5) * 0.05, side < 0 ? Math.PI : 0, (random() - 0.5) * 0.04], layer: layer + r, burns, matter: 'tiles' }); // its +z looks down the roof
        }
      }
    }
    if (ridge) {
      for (let i = 0; i < columns; i++) {
        const x = (i + 0.5) * step - width / 2 - end;
        add('box', [x, from + rise + thick * 1.1 - hang(x), 0], [step, 0.2, 0.34], ridge, { layer: layer + rows - 1, burns: true });
      }
    }
    if (!gable) return;
    const steps = Math.max(2, Math.round(rise / 0.7));
    for (let r = 0; r < steps; r++) {
      const y = ((r + 0.5) / steps) * rise;
      let out = 0;
      while (out < depth / 2 && heightAt(out + 0.05) > y) out += 0.05;
      const edges = sides.length === 2 ? [-out, out] : [Math.min(0, sides[0] * out), Math.max(0, sides[0] * out)];
      if (edges[1] - edges[0] < 0.2) continue;
      for (const x of [-width / 2, width / 2]) {
        row([x, from + y, edges[0]], [x, from + y, edges[1]], { size, high: (rise / steps) * 0.99, deep: 0.3, color: gable, layer: layer - 1, burns: gableBurns });
      }
    }
  }

  // Goes up through the roof. Smoke comes out of its top.
  function chimney([x, z], from, to, { wide = 0.66, color = COLORS.stone, layer }) {
    post([x, z], from, to, { wide, color, layer, size: 0.55, burns: false });
    add('box', [x, to + 0.07, z], [wide * 1.3, 0.18, wide * 1.3], color, { layer: layer + 1, isChimneyTop: true });
  }

  // A round of blocks. at(angle, i) can give other options for one block, or null for a gap.
  function ring(radius, y, count, { high, deep = 0.45, color, begin = 0, at = () => ({}), ...extra }) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + begin) / count) * Math.PI * 2;
      const own = at(angle, i);
      if (!own) continue;
      const { color: ownColor = color, wide = ((2 * Math.PI * radius) / count) * 1.02, ...rest } = own;
      add('box', [Math.sin(angle) * radius, y, Math.cos(angle) * radius], [wide, high, deep], ownColor, { turn: [0, angle, 0], ...extra, ...rest });
    }
  }

  // A pointed roof with straight sides. rises: how high each row is, from the eaves to the top.
  // Every row is narrower than the last by the same share. Returns how high and how wide its top is.
  function spire(radius, from, rises, { count = 12, thick = 0.2, color, layer }) {
    const wide = 2 * Math.tan(Math.PI / count);
    rises.forEach((rise, r) => {
      const inner = radius * TILE_TAPER;
      const slope = Math.atan2(rise, radius - inner);
      const paint = new THREE.Color(color).offsetHSL(0, 0, r % 2 ? 0.035 : 0);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const out = (radius + inner) / 2;
        add('tile', [Math.sin(angle) * out, from + rise / 2, Math.cos(angle) * out], [wide * radius * 1.04 + 0.04, thick, Math.hypot(rise, radius - inner) * 1.06], paint,
          { turn: [slope, angle, 0, 'YXZ'], layer: layer + r, burns: true, matter: 'tiles' });
      }
      [radius, from] = [inner, from + rise];
    });
    return { top: from, radius };
  }

  // Light stones around a door or a window with a round top, on the outside of a round wall.
  // half: half of its width. bottom, spring: where it starts, and where its sides turn into the arch.
  function archFrame(angle, out, { half, bottom, spring, stone = 0.26, deep = 0.34, hasSill = false, layerAt }) {
    const put = (along, y, size, tilt = 0) => add('box',
      [Math.sin(angle) * out + Math.cos(angle) * along, y, Math.cos(angle) * out - Math.sin(angle) * along], size, COLORS.frame,
      { turn: [0, angle, tilt, 'YXZ'], layer: layerAt(y) });
    const middle = half + stone / 2;
    const rows = Math.max(1, Math.round((spring - bottom) / 0.62));
    const high = (spring - bottom) / rows;
    for (const way of [-1, 1]) for (let r = 0; r < rows; r++) put(way * middle, bottom + (r + 0.5) * high, [stone, high, deep]);
    const stones = 5;
    for (let i = 0; i < stones; i++) {
      const at = ((i + 0.5) / stones - 0.5) * Math.PI;
      put(Math.sin(at) * middle, spring + Math.cos(at) * middle, [((Math.PI * (half + stone)) / stones) * 0.98, stone, i === 2 ? deep + 0.08 : deep], -at);
    }
    if (hasSill) put(0, bottom - 0.07, [half * 2 + stone * 2.6, 0.16, deep + 0.14]);
  }

  // A wall that has fallen down in part. heightAt(share) says how many rows are left there.
  function ruin(from, to, { rows, high = 0.8, deep = 0.7, size = 1.15, heightAt, ...extra }) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / size));
    const tops = Array.from({ length: count }, (_, i) => Math.max(1, heightAt((i + 0.5) / count) + random() * 1.4 - 0.7));
    for (let r = 0; r < rows; r++) {
      const y = (r + 0.5) * high;
      row([from[0], y, from[1]], [to[0], y, to[1]], { size, high: high * 0.99, deep, color: COLORS.stone, layer: r, ...extra,
        at: (share, i) => (r < tops[i] ? (r + 1 >= tops[i] && random() < 0.6 ? { color: COLORS.moss } : {}) : null) });
    }
  }

  // A leg down to the bottom of a lake: one part under water, one above.
  function leg([x, z], to, options = {}) {
    const bottom = groundAt(x, z) - 0.15;
    const water = Math.max(-0.6, bottom + 0.1);
    const own = { wide: 0.3, shape: 'log', color: COLORS.logs, size: 9, ...options };
    post([x, z], bottom, water, { ...own, layer: 0 });
    post([x, z], water, to, { ...own, layer: 1 });
  }

  return { groundAt, parts, add, doorway, flowerBox, vine, lantern, bunting, eaves, style, leg, row, ring, spire, archFrame, ruin, post, walls, logWalls, timber, roof, chimney, random, pick };
}

// Where a living part turns, from a place in its building to a place in the world
export const settle = (lives, rotation, center) => lives && { ...lives,
  hinge: new THREE.Vector3(...lives.hinge ?? [0, 0, 0]).applyQuaternion(rotation).add(center),
  axis: new THREE.Vector3(...lives.axis ?? [0, 1, 0]).applyQuaternion(rotation) };

// Makes the pieces of something that stands at site.x, y, z, turned by site.turn. site.build(builder, site) adds its parts.
export function putTogether(site) {
  const { x, y, z, turn, seed, build, isBuilding, burnsDown } = site;
  const center = new THREE.Vector3(x, y, z);
  const rotation = new THREE.Quaternion().setFromAxisAngle(UP, turn);
  const spot = new THREE.Vector3();
  const groundAt = (dx, dz) => {
    spot.set(dx, 0, dz).applyQuaternion(rotation).add(center);
    return groundHeight(spot.x, spot.z) - y;
  };
  const builder = createBuilder(seed + Math.round(x * 7 + z * 13), groundAt);
  build(builder, site);
  const pieces = builder.parts.map((part) => {
    const piece = createPiece({ ...(burnsDown && !part.dry && { burnTime: BURNS_DOWN_TIME }), ...part, lives: settle(part.lives, rotation, center), position: part.position.applyQuaternion(rotation).add(center) });
    piece.rotation.premultiply(rotation);
    piece.home.rotation.copy(piece.rotation);
    return piece;
  });
  return { kind: isBuilding ? 'house' : 'thing', center, pieces, site };
}
