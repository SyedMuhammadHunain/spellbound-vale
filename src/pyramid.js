// The pyramid of King Ossaren: its pieces (bearing walls that only stand, pillars, jars, cracked walls that break, the
// two stone doors), the colossi whose heads turn and whose eyes open, and its decoration (pyramid-decor.js).
//
// createPyramid({ scene, structures, forget, floor }) puts it into the world; structures is the list of everything awake.
//   pyramid.update(dt, { look, wake })   look: where the colossi turn to when woken; wake: 0 to 1
//   pyramid.open('light' | 'statues')    a stone door sinks; isOpen(id)
//   pyramid.isInside(point)              true in a room: she cannot fly there
//   pyramid.mend() / dispose()
import * as THREE from 'three';
import { createPiece, rebuild } from './debris.js';
import { chance } from './noise.js';
import { EYES, HUES, NECK, STATUE } from './pyramid-art.js';
import { createDecor } from './pyramid-decor.js';
import { DOOR_HIGH, PYRAMID, roomAt, roomOf, walls, WALL, WAYS } from './pyramid-plan.js';
import { shell } from './pyramid-shell.js';

const UP = new THREE.Vector3(0, 1, 0);
const DOOR_TIME = 2.2; // seconds in which a stone door sinks
const EYE_SHUT = '#5a3a2c';
const EYE_GOLD = new THREE.Color(5, 3.2, 0.7);
const TURNS = 1.7; // radians a head turns to each side at most
const { clamp, lerp, smoothstep } = THREE.MathUtils;

// ---- Painted light. Places from the middle of the pyramid. ----
const WARM = '#ffb25c';
const SKY = '#ffdf9a';
export const BOWLS = [[-1.9, -26], [1.9, -26], [-15.4, -18.4], [-15.4, -8.6], [1.4, -8.6], [12.8, -6.6], [12.8, -19.4], [12.6, 7.6], [9.4, -1.4], [9.4, 17.4], [-9.4, -1.4], [-9.4, 17.4], [-9.4, 5], [-9.4, 12]];
export const SHAFTS = [
  { from: [-8, 7.9, -15], to: [-7, 0, -13.5], narrow: 0.55, wide: 1.25, high: 8 },
  { from: [16, 8.9, -14.5], to: [16.5, 0, -13], narrow: 0.6, wide: 1.35, high: 9 },
  { from: [-7, 10.9, 8], to: [-8, 0, 8], narrow: 0.8, wide: 2.2, high: 11 },
  { from: [3.5, 10.9, 8], to: [1, 0, 8], narrow: 0.7, wide: 1.9, high: 11 },
];
const LIGHTS = [
  ...BOWLS.map(([x, z]) => ({ x, y: 1.6, z, color: new THREE.Color(WARM), reach: 6.5, power: 0.95 })),
  ...SHAFTS.flatMap(({ from, to }) => [0.15, 0.55, 0.95].map((t) => ({ x: lerp(to[0], from[0], t), y: lerp(to[1], from[1], t) + 0.4, z: lerp(to[2], from[2], t), color: new THREE.Color(SKY), reach: 8, power: 0.42 }))),
];
const AMBIENT = new THREE.Color(0.24, 0.19, 0.34); // the shadows are cool and a little purple

export function lit(x, y, z, out) {
  out.copy(AMBIENT).multiplyScalar(lerp(1.2, 0.5, clamp(y / 10, 0, 1)) * (0.55 + 0.45 * smoothstep(y, -0.2, 1.6))); // dark in the corners below
  for (const l of LIGHTS) {
    const far = Math.hypot(x - l.x, (y - l.y) * 0.8, z - l.z) / l.reach;
    if (far >= 1) continue;
    const much = l.power * (1 - far) ** 2;
    out.r += l.color.r * much;
    out.g += l.color.g * much;
    out.b += l.color.b * much;
  }
  const most = Math.max(out.r, out.g, out.b);
  if (most > 1.3) out.multiplyScalar(1.3 / most); // never so bright that it glows like magic
  return out;
}

// ---- The walls, row by row from the floor: [metres high, what] ----
const ROWS = [[0.8, 'plinth'], [1.6, 'stone'], [0.3, 'teal'], [1.5, 'stone'], [0.9, 'writing'], [0.3, 'terracotta'], [2.1, 'stone'], [0.3, 'gold'], [2.2, 'stone'], [1.1, 'writing']];

export function wallRows(from, high) {
  const rows = [];
  let y = 0;
  for (const [tall, what] of ROWS) {
    const [a, b] = [Math.max(y, from), Math.min(y + tall, high)];
    if (b - a > 0.05) rows.push({ y: a, tall: b - a, what });
    y += tall;
  }
  return rows;
}

// Makes all pieces, standing at floor. Returns { groups: [{ name, pieces }], doors, statues }.
export function pyramidPieces(floor = 0) {
  const groups = new Map();
  const origin = new THREE.Vector3(PYRAMID.x, floor, PYRAMID.z);
  const tint = new THREE.Color();
  const light = new THREE.Color();
  let count = 0;

  // at: from the middle of the pyramid. colour: of the stone. glows: what light falls on it is painted into it.
  function add(group, shape, at, size, color, { turn = 0, tilt = null, fixed = true, matter = 'stone', paintLight = true, lightAt = at, ...extra } = {}) {
    tint.set(color);
    if (paintLight) tint.multiply(lit(lightAt[0], lightAt[1], lightAt[2], light));
    const piece = createPiece({
      shape, position: new THREE.Vector3(...at).add(origin), scale: new THREE.Vector3(...size), color: tint,
      rotation: new THREE.Euler(...(tilt ?? [0, turn, 0])), matter, ...extra,
    });
    piece.isFixed = fixed;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(piece);
    count += 1;
    return piece;
  }
  const hue = (i) => new THREE.Color(HUES.stone[Math.floor(chance(i, 1, 61) * HUES.stone.length)]).multiplyScalar(0.86 + 0.28 * chance(i, 2, 61));

  // Bearing walls
  for (const wall of walls()) {
    const long = wall.b - wall.a;
    const turn = wall.along === 'x' ? 0 : Math.PI / 2;
    const put = (u, y) => (wall.along === 'x' ? [u, y, wall.at] : [wall.at, y, u]);
    wallRows(wall.from, wall.high).forEach(({ y, tall, what }, row) => {
      const each = what === 'stone' || what === 'plinth' ? 3.8 : what === 'writing' ? 3.6 : 11;
      const n = Math.max(1, Math.round(long / each));
      for (let i = 0; i < n; i++) {
        const at = put(wall.a + ((i + 0.5) * long) / n, y + tall / 2);
        const color = what === 'stone' ? hue(count) : what === 'writing' ? '#d6a873' : HUES[what];
        const shape = what === 'writing' ? `glow-writing${count % 3}` : 'glow-block';
        add(wall.rooms[0], shape, at, [long / n - 0.015, tall - 0.012, wall.along === 'x' ? WALL : WALL - 0.03], color, { turn, layer: row });
      }
    });
  }

  // Ceilings, with holes where light comes in
  for (const room of ['entrance', 'light', 'garden', 'sand', 'statues', 'weight', 'king'].map(roomOf)) {
    const [nx, nz] = [Math.max(1, Math.round((room.x1 - room.x0) / 4.6)), Math.max(1, Math.round((room.z1 - room.z0) / 4.6))];
    const [w, d] = [(room.x1 - room.x0) / nx, (room.z1 - room.z0) / nz];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const [x, z] = [room.x0 + (i + 0.5) * w, room.z0 + (k + 0.5) * d];
      const isHole = SHAFTS.some((s) => s.high === room.high && Math.abs(s.from[0] - x) < w / 2 && Math.abs(s.from[2] - z) < d / 2);
      const color = (i + k) % 2 ? HUES.ceiling : '#5c3b36';
      if (!isHole) {
        add(room.id, 'glow-block', [x, room.high + 0.35, z], [w - 0.05, 0.7, d - 0.05], color, { lightAt: [x, room.high - 1, z] });
        continue;
      }
      for (const s of [-1, 1]) { // a frame of gold round the hole
        add(room.id, 'glow-block', [x + s * (w * 0.4), room.high + 0.35, z], [w * 0.2, 0.7, d - 0.05], color);
        add(room.id, 'glow-block', [x, room.high + 0.35, z + s * (d * 0.4)], [w * 0.6, 0.7, d * 0.2], color);
        add(room.id, 'glow-block', [x + s * w * 0.29, room.high + 0.02, z], [0.16, 0.16, d * 0.6], HUES.gold, { paintLight: false });
        add(room.id, 'glow-block', [x, room.high + 0.02, z + s * d * 0.29], [w * 0.6, 0.16, 0.16], HUES.gold, { paintLight: false });
      }
    }
  }

  // ---- What breaks ----
  // Pillars of the King's Hall
  [[-3.5, 2.5], [-3.5, 13.5], [4.5, 2.5], [4.5, 13.5]].forEach(([x, z], p) => {
    const own = { fixed: false };
    add(`pillar${p}`, 'glow-block', [x, 0.3, z], [1.9, 0.6, 1.9], HUES.plinth, { ...own, layer: 0 });
    for (let i = 0; i < 7; i++) {
      const color = i === 1 ? HUES.teal : i === 5 ? HUES.terracotta : hue(p * 9 + i);
      add(`pillar${p}`, 'glow-drum', [x, 0.6 + 0.7 + i * 1.34, z], [1.3 - i * 0.025, 1.32, 1.3 - i * 0.025], color, { ...own, layer: i + 1 });
    }
    add(`pillar${p}`, 'glow-drum', [x, 10.2, z], [1.6, 0.4, 1.6], HUES.gold, { ...own, layer: 8 });
    add(`pillar${p}`, 'glow-block', [x, 10.7, z], [2.1, 0.6, 2.1], '#d6a873', { ...own, layer: 9 });
  });
  // Jars in the corners
  [[-1.8, -21.4], [-15.7, -12], [-14.5, -18.8], [9.6, -15.8], [20.7, -19.6], [20.6, -6.4], [15.7, -3.6], [-22, -16], [-22, -12], [9.7, 12.5], [-9.7, 15.5], [-9.7, 0.5]].forEach(([x, z], i) => {
    for (let k = 0; k < 2; k++) {
      const [dx, dz] = [(chance(i, k, 62) - 0.5) * 1.3, (chance(i, k, 63) - 0.5) * 0.9];
      const high = 0.7 + chance(i, k, 64) * 0.7;
      add(`jars${i}`, 'glow-jar', [x + dx + k * 0.25 - 0.25, high / 2, z + dz], [high * 0.62, high, high * 0.62], '#ffffff', { fixed: false, matter: 'plain' });
    }
  });
  // The wall with the golden crack, before the dry garden
  const crack = WAYS.find((way) => way.door === 'crack');
  for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) {
    const wide = (crack.b - crack.a) / 3;
    add('crack', 'glow-crack', [crack.at, row * 1.25 + 0.625, crack.a + (i + 0.5) * wide], [wide - 0.02, 1.24, WALL - 0.1], hue(row * 3 + i), { turn: Math.PI / 2, fixed: false, layer: row });
  }
  // A cracked wall that stands in the way of a beam of the second puzzle
  for (let row = 0; row < 3; row++) add('beamwall', 'glow-crack', [14.4, row * 0.8 + 0.4, -6.5], [1.8, 0.79, 0.5], hue(row + 40), { turn: Math.PI / 2, fixed: false, layer: row });
  // The dry garden: dead little trees in a bed of earth, waiting
  add('garden', 'glow-block', [-21, 0.15, -14], [2, 0.3, 4], '#7a5138');
  for (let i = 0; i < 5; i++) {
    const [x, z] = [-21 + (chance(i, 1, 65) - 0.5) * 1.4, -15.6 + i * 0.8];
    add('garden', 'glow-drum', [x, 0.8, z], [0.14, 1.1, 0.14], '#9a7a5a', { fixed: false, tilt: [(chance(i, 2, 65) - 0.5) * 0.5, 0, (chance(i, 3, 65) - 0.5) * 0.5] });
    for (const s of [-1, 1]) add('garden', 'glow-drum', [x + s * 0.2, 1.15 + s * 0.12, z], [0.07, 0.55, 0.07], '#9a7a5a', { fixed: false, tilt: [0, 0, -s * 0.9] });
  }

  // ---- The two stone doors ----
  const doors = {};
  for (const way of WAYS.filter((w) => w.door && w.door !== 'crack')) {
    const turn = way.along === 'x' ? 0 : Math.PI / 2;
    const middle = (way.a + way.b) / 2;
    const put = (u, y, out = 0) => (way.along === 'x' ? [middle + u, y, way.at + out] : [way.at + out, y, middle + u]);
    const own = { turn, moves: true };
    const pieces = [];
    for (let row = 0; row < 4; row++) pieces.push(add(`door-${way.door}`, 'glow-block', put(0, row * 1.25 + 0.625), [way.b - way.a - 0.04, 1.23, 0.6], row === 1 ? '#8a5b48' : '#a5744f', own));
    for (const out of [-0.36, 0.36]) { // the seed in its ring, on both sides
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const tilt = way.along === 'x' ? [0, 0, a] : [-a, Math.PI / 2, 0, 'YXZ'];
        pieces.push(add(`door-${way.door}`, 'glow-block', put(Math.cos(a) * 1.15, 2.6 + Math.sin(a) * 1.15, out), [0.22, 1.25, 0.14], HUES.gold, { moves: true, tilt }));
      }
      pieces.push(add(`door-${way.door}`, 'glow-ball', put(0, 2.6, out), [0.6, 0.95, 0.6], '#46c8b4', { moves: true, paintLight: false }));
    }
    doors[way.door] = { pieces, share: 0, isOpen: false };
  }

  // ---- The colossi ----
  const statues = [
    ...[-18.2, -13, -7.8].map((z) => ({ x: 20.1, z, turn: -Math.PI / 2, size: 0.95, group: 'statues' })),
    ...[13.6, 17.4].map((x) => ({ x, z: -19.2, turn: 0, size: 0.95, group: 'statues' })),
    ...[-7, 1].flatMap((x) => [{ x, z: -1.1, turn: 0, size: 1.15, group: 'king' }, { x, z: 17.1, turn: Math.PI, size: 1.15, group: 'king' }]),
  ].map(({ x, z, turn, size, group }, n) => {
    const foot = new THREE.Vector3(x, 0, z);
    const round = new THREE.Quaternion().setFromAxisAngle(UP, turn);
    const put = (p) => p.clone().multiplyScalar(size).applyQuaternion(round).add(foot);
    const name = `colossus${n}`;
    const parts = Object.entries(STATUE).map(([part, { position, size: big }]) => {
      const at = put(position);
      const piece = add(name, `glow-colossus-${part}`, at.toArray(), big.toArray().map((v) => v * size), '#ffffff', {
        turn, fixed: false, moves: part === 'head', layer: ['seat', 'legs', 'torso', 'arms', 'head'].indexOf(part),
        lightAt: [at.x, at.y + 0.5, at.z],
      });
      return [part, piece];
    });
    const eyes = EYES.map((p) => add(name, 'glow-ball', put(p).toArray(), [0.2 * size, 0.035 * size, 0.08 * size], EYE_SHUT, { turn, fixed: false, moves: true, paintLight: false, layer: 5 }));
    const { head } = Object.fromEntries(parts);
    const neck = put(NECK).add(origin);
    return { foot: foot.add(origin), turn, size, group, head, eyes, neck, yaw: 0, pitch: 0 };
  });

  return { groups: [...groups].map(([name, pieces]) => ({ name, pieces })), doors, statues, outside: outside(floor) };
}

function outside(floor) {
  const pieces = [];
  shell((shape, [x, y, z], [wide, high, deep], color, turn = 0, tilt = null) => {
    const piece = createPiece({ shape, position: new THREE.Vector3(x + PYRAMID.x, y + floor, z + PYRAMID.z), scale: new THREE.Vector3(wide, high, deep), color, rotation: new THREE.Euler(...(tilt ?? [0, turn, 0])), matter: 'stone' });
    piece.isFixed = true;
    pieces.push(piece);
  });
  return pieces;
}

// Turns heads towards a place, and opens their eyes. wake: 0 asleep, 1 wide awake.
export function turnHeads(statues, look, wake, dt) {
  const share = 1 - Math.exp(-dt * 2.2);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  for (const statue of statues) {
    const { head, eyes, neck, turn, size } = statue;
    if (head.state !== 'solid') continue;
    let [yaw, pitch] = [0, 0];
    if (look && wake > 0) {
      const [dx, dy, dz] = [look.x - neck.x, look.y - neck.y - 0.7 * size, look.z - neck.z];
      const angle = Math.atan2(dx, dz) - turn;
      yaw = clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -TURNS, TURNS) * wake;
      pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.4, 0.5) * wake;
    }
    statue.yaw += (yaw - statue.yaw) * share;
    statue.pitch += (pitch - statue.pitch) * share;
    q.setFromEuler(e.set(statue.pitch, turn + statue.yaw, 0));
    const put = (piece, from) => {
      piece.position.copy(from).sub(NECK).multiplyScalar(size).applyQuaternion(q).add(neck);
      piece.rotation.copy(q);
      piece.changed = true;
    };
    put(head, STATUE.head.position);
    const open = smoothstep(wake, 0.05, 0.4);
    eyes.forEach((eye, i) => {
      if (eye.state !== 'solid') return;
      put(eye, EYES[i]);
      eye.scale.y = lerp(0.035, 0.12, open) * size;
      eye.color.set(EYE_SHUT).lerp(EYE_GOLD, open);
    });
  }
}

export function createPyramid({ scene, structures, forget = () => {}, floor }) {
  const made = pyramidPieces(floor);
  const own = [...made.groups, { name: 'outside', pieces: made.outside }].map(({ name, pieces }) => {
    const center = pieces.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(pieces.length);
    return { name, kind: 'thing', center, pieces, site: {} };
  });
  structures.push(...own);
  const decor = createDecor({
    lit, shafts: SHAFTS, bowls: BOWLS,
    trickles: [{ at: [-11, 7.8, -7.7], turn: 0 }, { at: [21.3, 8.8, -10.4], turn: Math.PI / 2 }, { at: [6, 5.9, -16.3], turn: 0 }, { at: [-10.3, 10.8, 3.5], turn: Math.PI / 2 }, { at: [16.3, 5.9, 0], turn: Math.PI / 2 }, { at: [10.3, 10.8, 15], turn: Math.PI / 2 }],
  });
  decor.group.position.set(PYRAMID.x, floor, PYRAMID.z);
  scene.add(decor.group);

  return {
    floor, structures: own, statues: made.statues, doors: made.doors, decor,
    pieces: () => own.reduce((sum, s) => sum + s.pieces.length, 0),
    isInside: (p) => p.y < floor + 11.5 && Boolean(roomAt(p.x, p.z)),
    open(id) { made.doors[id].isOpen = true; },
    shut(id) { made.doors[id].isOpen = false; },
    isOpen: (id) => made.doors[id].isOpen,
    update(dt, { look = null, wake = 0, shine = 1 } = {}) {
      decor.update(dt, shine);
      turnHeads(made.statues, look, wake, dt);
      for (const door of Object.values(made.doors)) {
        const share = clamp(door.share + (door.isOpen ? dt : -dt) / DOOR_TIME, 0, 1);
        if (share === door.share) continue;
        const sinks = (smoothstep(share, 0, 1) - smoothstep(door.share, 0, 1)) * (DOOR_HIGH + 0.3);
        door.share = share;
        for (const piece of door.pieces) {
          piece.position.y -= sinks;
          piece.changed = true;
        }
      }
    },
    mend() { for (const structure of own) rebuild(structure); },
    dispose() {
      for (const structure of own) {
        const at = structures.indexOf(structure);
        if (at >= 0) structures.splice(at, 1);
        forget(structure);
      }
      scene.remove(decor.group);
      decor.dispose();
    },
  };
}
