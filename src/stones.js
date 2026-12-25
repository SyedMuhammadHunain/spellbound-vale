// Where the stones stand: small old ones everywhere, and six kinds from the pack, each in its own place.
import * as THREE from 'three';
import { chance, courses, groundHeight, pondAt, PONDS, regionAt, riverAt, shoreDistance, WALK_RADIUS } from './ground.js';
import { BIG, bigAt, FALL } from './mountains.js';
import { pathDistance } from './paths.js';
import { looks } from './trees.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const ROUND = Math.PI * 2;

// On a slope things stand as deep as the ground on their lower side.
export const seatAt = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => groundHeight(x + dx, z + dz)));

export function oldStone(x, z, i, j) {
  const size = 0.55 + 4.4 * chance(i, j, 18) ** 5 + 0.9 * chance(i, j, 21);
  const look = (size > 1.3 ? 'boulder' : 'stone') + (chance(i, j, 19) > 0.5 ? 1 : 0);
  const stretch = vec(1 + chance(i, j, 22) * 0.35, 0.8 + chance(i, j, 23) * 0.45, 1);
  const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color('#e8dcc4'), chance(i, j, 24)).multiplyScalar(0.88 + chance(i, j, 25) * 0.2);
  return { look, x, y: seatAt(x, z, size * 0.4), z, size, angle: chance(i, j, 17) * ROUND, tint, stretch };
}

// Flat stones across the river and the stream, just above the water. They are stones like all others.
const CROSSINGS = [{ course: 0, at: { x: FALL.x(70), z: FALL.z(70) }, apart: 1.15 }, { course: 1, at: { x: 160, z: 122 }, apart: 1.25 }, { course: 1, at: { x: 185, z: 186 }, apart: 1.3 }];
export function steppingStones() {
  return CROSSINGS.flatMap(({ course, at, apart }, c) => {
    const far = (p) => Math.hypot(p.x - at.x, p.z - at.z);
    const place = courses[course].reduce((best, p) => (far(p) < far(best) ? p : best));
    const count = 2 * Math.ceil(place.half / apart - 0.4) + 1;
    return Array.from({ length: count }, (_, i) => {
      const off = (i - (count - 1) / 2) * apart;
      const slip = (chance(i, c, 30) - 0.5) * 0.5;
      const [x, z] = [place.x - place.dz * off + place.dx * slip, place.z + place.dx * off + place.dz * slip];
      const size = apart * (0.86 + chance(i, c, 31) * 0.1);
      const y = seatAt(x, z, size * 0.45) - 0.05;
      const stretch = vec(1.05, (place.level + 0.16 - y) / (0.72 * size), 1);
      return { look: i % 2 ? 'stone1' : 'stone0', x, y, z, size, angle: chance(i, c, 32) * ROUND, tint: new THREE.Color(0.95, 0.95, 0.92), stretch, isStep: true };
    });
  });
}

// The great rocks on both sides of the water where it leaps. The waterfall hangs on them, so they hold for ever.
const LEDGE = [
  { away: 91.5, side: -9.6, y: 48.9, size: 13, turn: 0.12 },
  { away: 90.5, side: 10, y: 48.6, size: 14, turn: 3.3 },
  { away: 91, side: 0, y: 49.4, size: 7.2, turn: 1.6 }, // under it
];
export const ledgeStones = () => LEDGE.map(({ away, side, y, size, turn }) => (
  { look: 'great0', x: FALL.x(away, side), y, z: FALL.z(away, side), size, angle: Math.atan2(FALL.x(1) - FALL.x(0), FALL.z(1) - FALL.z(0)) + turn, tint: new THREE.Color(0.92, 0.94, 1), stretch: vec(1, 1, 1), isFixed: true }));

// How to look for places. at(luck, i): one place to try, or null. fits: whether a stone of this kind belongs there.
// size: from, to. high: how much it is stretched upwards. isLow: may stand close to water.
const anywhere = (luck) => { const [a, r] = [luck(0) * ROUND, Math.sqrt(luck(1)) * WALK_RADIUS]; return [Math.cos(a) * r, Math.sin(a) * r]; };
const inside = ({ x, z, r }) => (luck) => { const [a, far] = [luck(0) * ROUND, Math.sqrt(luck(1)) * r]; return [x + Math.cos(a) * far, z + Math.sin(a) * far]; };
const besideFall = (from, to) => (luck) => {
  const [a, r] = [luck(0) * ROUND, from + (to - from) * luck(1)];
  return [FALL.x(FALL.pool) + Math.cos(a) * r, FALL.z(FALL.pool) + Math.sin(a) * r];
};
const inGroups = (groups, at) => (luck, i, lucky) => { // about four stand close together
  const [x, z] = at((n) => lucky(i % groups, 50 + n));
  return [x + (luck(0) - 0.5) * 11, z + (luck(1) - 0.5) * 11];
};
const alongRiver = (luck) => {
  const river = courses[1];
  const place = river[Math.floor(luck(0) * (river.length - 1))];
  const off = (luck(1) - 0.5) * 2 * (place.half + 1.6);
  return [place.x - place.dz * off, place.z + place.dx * off];
};
const onShore = (luck) => {
  const lakes = PONDS.filter((p) => !p.isOfRegion).slice(3);
  const pond = lakes[Math.floor(luck(0) * lakes.length)];
  const [a, off] = [luck(1) * ROUND, 0.7 + luck(2) * 3.2];
  let r = pond.r * 0.5; // from the middle outwards, until it is dry
  while (shoreDistance(pond, pond.x + Math.cos(a) * r, pond.z + Math.sin(a) * r) > -off) r += 0.4;
  return [pond.x + Math.cos(a) * r, pond.z + Math.sin(a) * r];
};
const onMountain = (x, z) => bigAt(x, z).height > 8;
const FIELDS = [{ x: 335, z: -75, r: 85 }, { x: -30, z: 395, r: 68 }];
const ROUNDS = ['round0', 'round1', 'round2'];
const SLABS = ['flat0', 'slab0', 'flat0', 'slab1', 'flat0', 'slab2'];
const MOSSY = ['mossy-round0', 'mossy-round1', 'mossy-flat0', 'mossy-slab1', 'mossy-pebble0'];

const PLACES = [
  { kind: 'great', count: 9, looks: ['great0'], size: [8, 10], high: 1.7, flat: 0.75, at: inside(BIG), fits: onMountain },
  { kind: 'great', count: 12, looks: ['great0'], size: [8, 10], high: 1.5, flat: 0.45, at: anywhere, fits: (x, z) => !onMountain(x, z) && regionAt(x, z).forest < 0.3 && Math.hypot(x, z) > 110 },
  ...FIELDS.map((field, i) => ({ kind: 'column', count: 34 - i * 8, looks: ['column0', 'column1', 'column2', 'column3'], size: [4, 9], flat: 0.6, at: inGroups(8 - i * 2, inside(field)) })),
  { kind: 'column', count: 9, looks: ['column0', 'column1', 'column2', 'column3'], size: [5, 9], flat: 1.2, at: besideFall(14, 24), isLow: true, fits: isBesideFall },
  { kind: 'slab', count: 60, looks: SLABS, size: [2, 5], flat: 0.6, at: anywhere, fits: (x, z) => regionAt(x, z).hills > 0.4, tries: 80 },
  { kind: 'slab', count: 26, looks: SLABS, size: [2, 4], flat: 0.8, at: inside(BIG), fits: (x, z) => onMountain(x, z) && pathDistance(x, z) < 11, tries: 150 },
  { kind: 'round', count: 90, looks: ROUNDS, size: [0.4, 2], at: alongRiver, isLow: true },
  { kind: 'round', count: 110, looks: ROUNDS, size: [0.3, 1.9], at: onShore, isLow: true },
  { kind: 'pebble', count: 170, looks: ['pebble0', 'pebble1', 'pebble2', 'pebble3'], size: [0.16, 0.42], at: onShore, isLow: true },
  { kind: 'pebble', count: 260, looks: ['pebble0', 'pebble1', 'pebble2', 'pebble3'], size: [0.14, 0.36], at: anywhere, fits: (x, z) => pathDistance(x, z) < 4, tries: 160 },
  { kind: 'mossy', count: 150, looks: MOSSY, size: [0.4, 3.4], flat: 0.8, at: anywhere, fits: (x, z) => regionAt(x, z).forest > 0.6 },
  { kind: 'mossy', count: 5, looks: ['mossy-great0'], size: [6, 8], high: 1.4, flat: 0.6, at: anywhere, fits: (x, z) => regionAt(x, z).forest > 0.4, tries: 400 },
  { kind: 'mossy', count: 26, looks: MOSSY, size: [0.5, 3], flat: 1.2, at: besideFall(12, 27), isLow: true, fits: isBesideFall },
];

// Not where the river leaves the pool, and not before the water as one comes from the garden.
function isBesideFall(x, z) {
  const [dx, dz] = [x - FALL.x(FALL.pool), z - FALL.z(FALL.pool)];
  const [outX, outZ] = [FALL.x(1) - FALL.x(0), FALL.z(1) - FALL.z(0)];
  return Math.abs(dz * outX - dx * outZ) > 9;
}

const slopeAt = (x, z) => Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2;

// The stones from the pack. isClear and isOpen: see forest.js. others: what stands there already.
export function packStones(isClear, isOpen, others) {
  const squares = new Map(); // so that only what is close has to be looked at
  const squareOf = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  const add = (site) => { const key = squareOf(site.x, site.z); squares.set(key, [...(squares.get(key) ?? []), site]); };
  const roomOf = ({ look, size }) => (looks[look].isStone ? looks[look].reach * size : 0.6);
  function isFree(x, z, room) {
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (squares.get(squareOf(x + i * 16, z + j * 16))?.some((s) => Math.hypot(s.x - x, s.z - z) < room + roomOf(s) + 0.1)) return false;
      }
    }
    return true;
  }
  others.forEach(add);

  return PLACES.flatMap(({ kind, count, looks: names, size: [from, to], high = 1, flat = 9, at, fits = () => true, isLow, tries = 40 }, p) => {
    const found = [];
    for (let i = 0; found.length < count && i < count * tries; i++) {
      const lucky = (one, n) => chance(one, n, 240 + p);
      const luck = (n) => lucky(i, n);
      const [x, z] = at(luck, i, lucky);
      if (!fits(x, z) || pondAt(x, z)) continue;
      const look = names[Math.floor(luck(5) * names.length)];
      const size = look.includes('pebble') ? Math.min(from + 0.3 * luck(6), 0.6) : from + (to - from) * luck(6) ** (isLow ? 2.2 : 1.3);
      const room = looks[look].reach * size;
      if (!(isLow ? isClear(x, z, Math.max(room, 0.2) - 0.5) : isOpen(x, z, kind === 'pebble' ? -0.45 : room))) continue;
      if (isLow && !riverAt(x, z) && PONDS.some((pond) => shoreDistance(pond, x, z) > -0.3 - room * 0.4)) continue;
      if (slopeAt(x, z) > flat || !isFree(x, z, room)) continue;
      const light = 0.9 + luck(7) * 0.16;
      const river = riverAt(x, z);
      const isInWater = Boolean(river) && river.off < river.half + 1;
      const y = seatAt(x, z, room * 0.8);
      if (isInWater && y + looks[look].height * size < river.height + 0.1) continue; // it would be under water
      const site = { kind, look, x, y, z, size, angle: luck(8) * ROUND, stretch: vec(1, 1 + (high - 1) * (0.6 + 0.4 * luck(9)), 1),
        tint: new THREE.Color(light, light, light * (1.02 - 0.1 * luck(10))).multiplyScalar(isInWater ? 0.84 : 1), isInWater }; // wet stones are darker
      add(site);
      found.push(site);
    }
    return found;
  });
}
