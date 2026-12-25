// The three kinds of the temple above the north lake (SPEC-goddess.md): stone guardians, statues with a staff that
// wake; mirror moths, a swarm that counts as one; cloud rams, which charge. They stand on the floor in the air.
// The content of the region:
//
//   const creatures = createSkyCreatures(kit, { floorAt });   // floorAt of sky-temple.js
//   return { update(dt) { creatures.update(dt); }, dispose() { creatures.dispose(); } };
import * as THREE from 'three';
import { join, lump, mirrored, shade, sheet, tube } from './form-tools.js';
import { addForm, createGroups, part, registerKind } from './groups.js';

export const MOST_AWAKE = 6;
export const TEMPLE_FLOOR = 107;
const flatTemple = () => TEMPLE_FLOOR;
export const SKY_GROUPS = [ // all on the terrace: no arena reaches further than 18 m from its middle
  { x: -86, z: -335, r: 9, wakes: 7, kinds: ['stone-guardian', 'stone-guardian'] },
  { x: -104, z: -335, r: 9, wakes: 7, kinds: ['mirror-moths', 'mirror-moths', 'mirror-moths'] },
  { x: -95, z: -343, r: 10, wakes: 7, kinds: ['cloud-ram', 'cloud-ram', 'mirror-moths'] },
];

const O = [0, 0, 0];
const { sin, cos, PI, max, abs } = Math;
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const sides = (make) => [1, -1].flatMap((s) => make(s, s > 0 ? 'R' : 'L'));
const sided = (name, s) => (s > 0 ? name : `${name}-left`);
const both = (name, geometry) => {
  const other = mirrored(geometry); // before addForm, which resizes the geometry it is given
  addForm(name, geometry);
  addForm(`${name}-left`, other);
};
const circle = (radius, n, at = (a) => [sin(a) * radius, cos(a) * radius, 0]) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * PI * 2));
const BELOW = '#b9aede'; // the shadows of the temple are lavender

// ---- The stone guardian ----
function guardianForms() {
  // a long robe that falls in folds to the feet
  addForm('guard-robe', shade(join(
    tube([[0, 0.12, 0], [0, -0.2, 0], [0, -0.62, 0.02], [0, -0.98, 0.03]], [0.27, 0.34, 0.42, 0.52], { sides: 14, flat: 0.8, isHard: true }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * PI * 2 + 0.4; return tube([[sin(a) * 0.25, 0, cos(a) * 0.2], [sin(a) * 0.52, -1.0, cos(a) * 0.42]], [0.03, 0.075], { sides: 4, isHard: true }); }),
  ), BELOW, 1.1));
  addForm('guard-tabard', shade(sheet([[0, 0.02, -0.34], [0.17, 0.05, -0.3], [0.2, -0.72, -0.46], [0, -0.9, -0.5], [-0.2, -0.72, -0.46], [-0.17, 0.05, -0.3]]), 0.75, 1.2));
  addForm('guard-belt', tube(circle(1, 16, (a) => [sin(a) * 0.3, 0.06, cos(a) * 0.25]), Array(17).fill(0.055), { sides: 6 }));
  addForm('guard-torso', shade(join(
    tube([[0, -0.36, 0], [0, -0.05, -0.01], [0, 0.26, 0], [0, 0.38, 0.01]], [0.25, 0.37, 0.42, 0.16], { sides: 10, flat: 0.62, isHard: true }),
    lump([0, 0.1, -0.13], 0.24, { squash: [1.25, 0.95, 0.65], isHard: true, detail: 1 }),
  ), BELOW, 1.12));
  addForm('guard-collar', shade(join(
    tube(circle(1, 14, (a) => [sin(a) * 0.26, 0.33 - cos(a) * 0.04, cos(a) * 0.19]), Array(15).fill(0.055), { sides: 6 }),
    sheet([[0, 0.32, -0.25], [0.15, 0.24, -0.25], [0, 0.0, -0.3], [-0.15, 0.24, -0.25]]),
  ), 0.8, 1.2));
  addForm('guard-head', shade(join(
    lump([0, 0.1, 0], 0.2, { squash: [0.92, 1.12, 0.92], detail: 2 }),
    tube([[0, 0.14, -0.19], [0, 0.04, -0.215]], [0.022, 0.035], { sides: 4, isHard: true }),
    tube([[0, -0.14, 0], [0, -0.02, 0]], [0.09, 0.09], { sides: 8 }),
  ), BELOW, 1.12));
  addForm('guard-helm', shade(join(
    lump([0, 0.2, 0.03], 0.215, { squash: [1.02, 0.85, 1.05], detail: 1, isHard: true }),
    ...sides((s) => [sheet([[s * 0.17, 0.25, -0.1], [s * 0.21, 0.0, -0.11], [s * 0.19, -0.03, 0.05], [s * 0.2, 0.24, 0.12]])]),
    sheet([[0, 0.24, -0.19], [0.09, 0.33, -0.17], [0, 0.46, -0.16], [-0.09, 0.33, -0.17]]),
  ), 0.75, 1.2));
  addForm('guard-crest', shade(join(...Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.34; return sheet([[0, 0.3, 0.06], [sin(a - 0.13) * 0.34, 0.2 + cos(a - 0.13) * 0.34, 0.09], [sin(a) * 0.5, 0.2 + cos(a) * 0.48, 0.12], [sin(a + 0.13) * 0.34, 0.2 + cos(a + 0.13) * 0.34, 0.09]]); })), 0.7, 1.25));
  both('guard-pauldron', shade(join(
    lump([0.05, 0.03, 0], 0.19, { squash: [1.1, 0.75, 1], isHard: true, detail: 1 }),
    tube([[0.12, 0.1, 0], [0.26, 0.2, 0], [0.3, 0.33, 0]], [0.07, 0.035, 0.003], { sides: 5, isHard: true }),
  ), 0.75, 1.2));
  both('guard-arm', shade(tube([[0, 0.02, 0], [0.07, -0.22, 0], [0.1, -0.44, 0]], [0.13, 0.11, 0.085], { sides: 7, isHard: true }), BELOW, 1.1));
  both('guard-fore', shade(join(
    tube([[0, 0.0, 0], [0.02, -0.18, -0.03], [0.03, -0.38, -0.08]], [0.085, 0.12, 0.09], { sides: 8, isHard: true }),
    lump([0.03, -0.44, -0.1], 0.09, { isHard: true }),
  ), BELOW, 1.15));
  addForm('guard-staff', shade(join(
    tube([[0, -0.85, 0], [0, 1.25, 0]], [0.035, 0.035], { sides: 7 }),
    lump([0, -0.87, 0], 0.07, { squash: [1, 1.6, 1], isHard: true }),
    lump([0, 1.2, 0], 0.08, { isHard: true }),
  ), 0.8, 1.15));
  addForm('guard-sunring', shade(join(
    tube(circle(0.21, 18, (a) => [sin(a) * 0.21, 1.47 + cos(a) * 0.21, 0]), Array(19).fill(0.032), { sides: 6 }),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * PI * 2; return tube([[sin(a) * 0.23, 1.47 + cos(a) * 0.23, 0], [sin(a) * 0.36, 1.47 + cos(a) * 0.36, 0]], [0.028, 0.002], { sides: 4 }); }),
  ), 0.85, 1.2));
  addForm('guard-foot', shade(join(lump([0, 0, -0.06], 0.11, { squash: [1, 0.55, 1.6], isHard: true }), tube([[0, 0, 0.02], [0, 0.2, 0.02]], [0.08, 0.1], { sides: 7, isHard: true })), BELOW, 1));
  addForm('glow-temple-orb', lump(O, 1, { detail: 1 }));
  addForm('glow-temple-eye', lump(O, 1, { squash: [1, 0.5, 0.5] }));
}

const MARBLE = ['#eadcbd', '#d9cdb4', '#f3e9d0'];
const GOLD = ['#f0c45c', '#dca63e'];
const stone = { burns: false, matter: 'plain' };
function guardianParts() {
  return [
    part('hips', 'guard-robe', O, O, 1, MARBLE[0], { ...stone, limb: 'robe', core: true, body: false }),
    part('hips', 'guard-tabard', O, O, 1, '#6d63b8', { ...stone, limb: 'tabard', leaf: true }),
    part('hips', 'guard-belt', O, O, 1, GOLD[0], { ...stone, limb: 'belt' }),
    part('chest', 'guard-torso', O, O, 1, MARBLE[1], { ...stone, core: true }),
    part('chest', 'guard-collar', O, O, 1, GOLD[0], { ...stone, limb: 'gold' }),
    part('chest', 'glow-temple-orb', [0, 0.11, -0.3], O, [0.07, 0.07, 0.035], '#ffd56a', { glow: 'heart', core: true }),
    part('head', 'guard-head', O, O, 1, MARBLE[2], { ...stone, core: true }),
    part('head', 'guard-helm', O, O, 1, GOLD[1], { ...stone, limb: 'helm' }),
    part('head', 'guard-crest', O, O, 1, GOLD[0], { ...stone, limb: 'helm' }),
    ...sides((s, side) => [
      part('head', 'glow-temple-eye', [s * 0.075, 0.13, -0.19], O, [0.04, 0.045, 0.03], '#8fe8ff', { glow: 'eye', core: true }),
      part(`arm${side}`, sided('guard-pauldron', s), O, O, 1, GOLD[0], { ...stone, limb: `arm${side}` }),
      part(`arm${side}`, sided('guard-arm', s), O, O, 1, MARBLE[0], { ...stone, limb: `arm${side}` }),
      part(`fore${side}`, sided('guard-fore', s), O, O, 1, MARBLE[2], { ...stone, limb: `arm${side}` }),
      part(`leg${side}`, 'guard-foot', O, O, 1, MARBLE[1], { ...stone, limb: `leg${side}` }),
    ]),
    part('staff', 'guard-staff', O, O, 1, '#b98a46', { ...stone, limb: 'staff' }),
    part('staff', 'guard-sunring', O, O, 1, GOLD[0], { ...stone, limb: 'staff' }),
    part('staff', 'glow-temple-orb', [0, 1.47, 0], O, 0.09, '#ffe7a0', { glow: 'sign', limb: 'staff' }),
  ];
}
const GUARD_BONES = {
  hips: [null, 0, 1.05, 0], chest: ['hips', 0, 0.45, 0], head: ['chest', 0, 0.48, 0],
  ...Object.fromEntries(sides((s, side) => [[`arm${side}`, ['chest', s * 0.44, 0.22, 0]], [`fore${side}`, [`arm${side}`, s * 0.1, -0.44, 0]], [`leg${side}`, ['hips', s * 0.2, -0.98, -0.2]]])),
  staff: ['foreR', 0.05, -0.44, -0.13],
};

function poseGuardian(c, { set, lift, time, gait, speed }) {
  const { state, share, move } = c;
  const walks = smoothstep(speed, 0.1, 1.5);
  const wave = sin(gait * 2 * PI);
  let armR = [0.15, 0, 0.12]; // the right arm holds the staff
  let foreR = [1.0, 0, 0];
  let armL = [0.3 * wave * walks, 0, -0.12];
  let chest = [0, 0, 0];
  let head = [0, 0.15 * sin(time * 0.6), 0];
  let staff = [-1.15, 0, -0.06];
  let down = 0;
  let foot = 0;
  if (move === 'sweep' && state === 'announcing') { // the staff goes back
    const t = smoothstep(share, 0, 0.7);
    armR = [lerp(0.15, -0.3, t), lerp(0, -1.3, t), lerp(0.12, 1.15, t)];
    chest = [0.1 * t, -0.8 * t, 0];
    staff = [lerp(-1.15, -1.9, t), 0, lerp(-0.06, -0.8, t)];
  } else if (move === 'sweep' && state === 'attacking') {
    const t = smoothstep(share, 0, 0.45);
    armR = [lerp(-0.3, 1.0, t), lerp(-1.3, 1.0, t), lerp(1.15, 0.8, t)];
    chest = [-0.15 * t, lerp(-0.8, 0.9, t), 0];
    staff = [-1.9, 0, -0.8];
  } else if (move === 'stamp' && state === 'announcing') { // a foot goes up
    const t = smoothstep(share, 0, 0.75);
    foot = t;
    armR = [1.0 * t, 0, 0.12 + 1.0 * t];
    armL = [1.0 * t, 0, -0.12 - 1.0 * t];
    chest = [0.2 * t, 0, -0.1 * t];
  } else if (move === 'stamp' && state === 'attacking') {
    down = 0.18 * (1 - smoothstep(share, 0.3, 1));
    chest = [-0.35 * (1 - smoothstep(share, 0.4, 1)), 0, 0];
  } else if (state === 'calm') { // it prays
    armR = [0.7, -0.5, 0];
    foreR = [1.5, -0.4, 0];
    armL = [0.7, 0.5, 0];
    head = [-0.35, 0, 0];
    down = 0.1;
  } else if (state === 'stunned') {
    chest = [-0.25, 0.3 * sin(time * 5), 0.15 * sin(time * 7)];
    head = [-0.5, 0, 0.3 * sin(time * 6)];
  }
  lift(0.05 * abs(wave) * walks - down, 0, 0.04 * wave * walks - 0.06 * foot, 8);
  set('chest', ...chest, 12);
  set('head', ...head);
  set('armR', ...armR, 14);
  set('foreR', ...foreR, 14);
  set('armL', ...armL);
  set('foreL', state === 'calm' ? 1.5 : 0.3, state === 'calm' ? 0.4 : 0, 0);
  set('staff', ...staff, 14);
  set('legR', 0.7 * foot + 0.45 * wave * walks, 0, 0, 14);
  set('legL', -0.45 * wave * walks, 0, 0);
}

// ---- Mirror moths ----
const MOTHS = 14;
// Where each flies of itself, and where it is in the star that the swarm draws
const moths = Array.from({ length: MOTHS }, (_, i) => {
  const a = i * 2.4;
  const far = 0.25 + 0.6 * ((i * 7) % MOTHS) / MOTHS;
  const corner = (i / MOTHS) * PI * 2;
  const out = i % 2 ? 0.4 : 1.05; // every second one in a point of the star
  return { a, far, home: [cos(a) * far, sin(i * 1.7) * 0.45, sin(a) * far], star: [sin(corner) * out, cos(corner) * out, 0] };
});

function mothForms() {
  // a rounded fore wing and hind wing, each with an eye spot, so that it reads as a moth and not as a shard
  both('moth-wing', shade(join(
    sheet([[0.01, 0, -0.02], [0.05, 0.008, -0.09], [0.11, 0.015, -0.125], [0.165, 0.022, -0.12], [0.185, 0.022, -0.085], [0.16, 0.018, -0.035], [0.11, 0.012, -0.012]]),
    sheet([[0.01, 0, 0.0], [0.07, 0.006, 0.0], [0.12, 0.01, 0.03], [0.125, 0.01, 0.075], [0.09, 0.008, 0.105], [0.055, 0.004, 0.09], [0.06, 0.002, 0.14], [0.035, 0, 0.09]]),
  ), 0.8, 1.2).scale(1.3, 1.3, 1.3));
  both('moth-spot', join(...[[0.115, 0.02, -0.078, 0.022], [0.078, 0.012, 0.05, 0.016]].map(([x, y, z, r]) => lump([x, y, z], r, { squash: [1, 0.25, 1], detail: 0, isHard: true }))).scale(1.3, 1.3, 1.3));
  addForm('moth-feelers', join(...sides((v) => [tube([[v * 0.01, 0.005, -0.09], [v * 0.035, 0.035, -0.15], [v * 0.06, 0.045, -0.165]], [0.004, 0.003, 0.006], { sides: 4 })])));
  addForm('glow-moth-body', tube([[0, 0, -0.1], [0, 0, -0.03], [0, 0, 0.11]], [0.012, 0.03, 0.004], { sides: 5, isHard: true }));
  addForm('glow-moth-heart', lump(O, 0.12, { isHard: true, detail: 0 }));
}
const GLASS = ['#8fd2ff', '#c3a4ff', '#8ff0dc', '#ffb4e0', '#d4ecff'];
function mothParts() {
  return [
    part('swarm', 'glow-moth-heart', O, O, 1, '#bfe4ff', { glow: 'heart', core: true }),
    ...moths.flatMap((m, i) => [
      part(`moth${i}`, 'glow-moth-body', O, O, 1, i % 3 ? '#8fd4ff' : '#c9a8ff', { glow: 'sign', limb: `moth${i}`, core: i < 3 }),
      ...sides((s, side) => [part(`wing${side}${i}`, sided('moth-wing', s), O, O, 1, GLASS[(i + (s > 0 ? 0 : 1)) % 5], { matter: 'plain', limb: `moth${i}`, core: i < 3 }), part(`wing${side}${i}`, sided('moth-spot', s), O, O, 1, '#5b4a9e', { matter: 'plain', limb: `moth${i}` })]),
      part(`moth${i}`, 'moth-feelers', O, O, 1, '#4a3f80', { matter: 'plain', limb: `moth${i}` }),
    ]),
  ];
}
const MOTH_BONES = {
  swarm: [null, 0, 0, 0],
  ...Object.fromEntries(moths.flatMap((m, i) => [[`moth${i}`, ['swarm', ...m.home]], [`wingR${i}`, [`moth${i}`, 0, 0, 0]], [`wingL${i}`, [`moth${i}`, 0, 0, 0]]])),
};

function poseMoths(c, { set, shift, lift, time }) {
  const { state, share } = c;
  const star = state === 'announcing' ? smoothstep(share, 0, 0.7) : state === 'attacking' ? 1 - smoothstep(share, 0.75, 1) : 0;
  const still = state === 'calm';
  const wide = state === 'stunned' ? 1.5 : still ? 0.8 : 1;
  lift(still ? -1.1 : 0.12 * sin(time * 2), 0, 0, 4);
  set('swarm', 0, 0, star * time * 0.6, 20);
  moths.forEach((m, i) => {
    const turn = m.a + time * (still ? 0.2 : 1.1 + (i % 3) * 0.35);
    const free = [cos(turn) * m.far * wide - m.home[0], sin(time * 2.3 + i * 1.7) * 0.3 * wide * (still ? 0.2 : 1), sin(turn) * m.far * wide - m.home[2]];
    const to = free.map((v, k) => lerp(v, m.star[k] - m.home[k], star));
    shift(`moth${i}`, ...to, 9);
    set(`moth${i}`, star * PI / 2, lerp(-turn, 0, star), 0, 9);
    const beat = still ? 0.15 : 0.9 * sin(time * 17 + i * 2.1) * (1 - 0.85 * star);
    set(`wingR${i}`, 0, 0, beat, 40);
    set(`wingL${i}`, 0, 0, -beat, 40);
  });
}

// ---- The cloud ram ----
function ramForms() {
  const puffs = (list) => shade(join(...list.map(([x, y, z, r]) => lump([x, y, z], r, { detail: 2, bumps: 0.08, seed: x * 7 + z * 3 + 5 }))), BELOW, 1.12);
  addForm('ram-body', puffs([[0, 0, 0.02, 0.42], [0, 0.05, 0.4, 0.34], [0, -0.06, -0.3, 0.36]]));
  addForm('ram-mane', puffs([[0, 0.2, -0.05, 0.25], [0.24, 0.05, -0.04, 0.2], [-0.24, 0.05, -0.04, 0.2], [0.17, -0.18, -0.06, 0.18], [-0.17, -0.18, -0.06, 0.18], [0, -0.23, -0.08, 0.19]]));
  both('ram-puff', puffs([[0.26, 0.12, -0.14, 0.2], [0.3, -0.02, 0.18, 0.22], [0.2, 0.24, 0.3, 0.17]]));
  addForm('ram-head', shade(join(
    lump([0, 0.02, -0.06], 0.17, { squash: [0.95, 1.05, 1.05], detail: 2 }),
    tube([[0, 0.0, -0.14], [0, -0.08, -0.28], [0, -0.13, -0.34]], [0.11, 0.08, 0.05], { sides: 8, flat: 0.85 }),
  ), 0.8, 1.2));
  addForm('ram-tuft', puffs([[0, 0.19, -0.03, 0.11], [0.08, 0.16, 0.02, 0.08], [-0.08, 0.16, 0.02, 0.08]]));
  // a horn that curls down, back and forward again, with ridges
  const curl = Array.from({ length: 18 }, (_, i) => { const t = i / 17; const a = -0.3 + t * PI * 2.15; const r = 0.27 * (1 - t * 0.5); return [0.11 + 0.17 * t, 0.02 + cos(a) * r - 0.03, -0.01 + sin(a) * r]; });
  both('ram-horn', shade(tube(curl, curl.map((p, i) => 0.085 * (1 - i / 18) * (i % 2 ? 0.82 : 1) + 0.006), { sides: 7, isHard: true }), 0.75, 1.2));
  addForm('ram-leg', shade(join(
    lump([0, -0.08, 0], 0.15, { detail: 1, squash: [0.9, 1.2, 1] }),
    tube([[0, -0.1, 0], [0.0, -0.36, 0.02], [0, -0.52, 0]], [0.095, 0.05, 0.07], { sides: 7 }),
  ), BELOW, 1.1));
  addForm('ram-hoof', tube([[0, 0.04, 0], [0, -0.07, -0.015]], [0.065, 0.095], { sides: 7, isHard: true }));
  addForm('ram-tail', puffs([[0, 0.03, 0.08, 0.17], [0, 0.12, 0.22, 0.11], [0, 0.22, 0.3, 0.07]]));
}
const CLOUD = ['#f4f1ff', '#e2dbfa', '#fff6ee'];
const wool = { matter: 'plain', burns: false };
function ramParts() {
  return [
    part('body', 'ram-body', O, O, 1, CLOUD[0], { ...wool, core: true }),
    ...sides((s) => [part('body', sided('ram-puff', s), O, O, 1, CLOUD[1], { ...wool, limb: 'fleece' })]),
    part('body', 'glow-temple-orb', [0, 0.38, 0.12], O, 0.09, '#9fd0ff', { glow: 'heart', core: true }),
    part('neck', 'ram-mane', O, O, 1, CLOUD[2], { ...wool, limb: 'mane' }),
    part('head', 'ram-head', O, O, 1, '#6b6a9c', { ...wool, core: true }),
    part('head', 'ram-tuft', O, O, 1, CLOUD[0], { ...wool, limb: 'mane' }),
    ...sides((s, side) => [
      part('head', sided('ram-horn', s), O, O, 1, GOLD[0], { ...wool, limb: `horn${side}` }),
      part('head', 'glow-temple-eye', [s * 0.1, 0.045, -0.2], [0, -s * 0.45, s * 0.25], [0.045, 0.06, 0.03], '#aef2ff', { glow: 'eye', core: true }),
      part(`fore${side}`, 'ram-leg', O, O, 1, CLOUD[1], { ...wool, limb: `legF${side}` }),
      part(`fore${side}`, 'ram-hoof', [0, -0.55, 0], O, 1, '#8d7fc0', { ...wool, limb: `legF${side}` }),
      part(`hind${side}`, 'ram-leg', O, O, 1.05, CLOUD[1], { ...wool, limb: `legH${side}` }),
      part(`hind${side}`, 'ram-hoof', [0, -0.56, 0], O, 1, '#8d7fc0', { ...wool, limb: `legH${side}` }),
    ]),
    part('tail', 'ram-tail', O, O, 1, CLOUD[2], { ...wool, limb: 'tail' }),
  ];
}
const RAM_BONES = {
  body: [null, 0, 0.88, 0], neck: ['body', 0, 0.12, -0.5], head: ['neck', 0, 0.18, -0.2], tail: ['body', 0, 0.12, 0.62],
  ...Object.fromEntries(sides((s, side) => [[`fore${side}`, ['body', s * 0.22, -0.24, -0.34]], [`hind${side}`, ['body', s * 0.22, -0.23, 0.4]]])),
};

function poseRam(c, { set, shift, lift, time, gait, speed }) {
  const { state, share } = c;
  const run = smoothstep(speed, 0.3, 4);
  const low = state === 'announcing' ? smoothstep(share, 0, 0.5) : state === 'attacking' ? 1 - smoothstep(share, 0.75, 1) : 0;
  const lies = state === 'calm' ? 1 : 0;
  lift(0.07 * run * abs(sin(gait * 2 * PI)) + 0.025 * sin(time * 2) - 0.42 * lies, state === 'attacking' ? -0.1 * low : 0.04 * low, state === 'stunned' ? 0.2 * sin(time * 8) : 0);
  set('neck', -0.55 * low - 0.3 * lies, 0, 0, 14);
  set('head', -0.55 * low + (state === 'stunned' ? -0.3 : 0.06 * sin(time * 1.5)), state === 'stunned' ? 0.4 * sin(time * 9) : 0.12 * sin(time * 0.9), 0, 14);
  shift('neck', 0, -0.08 * low, -0.04 * low);
  set('tail', 0.25 * sin(time * 3) + 0.4 * low, 0.3 * sin(time * 2.2), 0);
  const paws = state === 'announcing' ? max(0, sin(share * PI * 5)) : 0;
  for (const [name, phase] of [['foreR', 0], ['foreL', 0.15], ['hindR', 0.55], ['hindL', 0.7]]) {
    const front = name.startsWith('fore');
    const step = 0.75 * sin((gait + phase) * 2 * PI) * run;
    set(name, step + (name === 'foreR' ? 0.9 * paws : 0) + (front ? 1.35 : -1.35) * lies, 0, 0, 16);
  }
}

// ---- What they do ----
const way = new THREE.Vector3();
const aim = new THREE.Vector3();

const GUARDIAN = {
  id: 'stone-guardian', life: 150, pace: 2.3, quick: 5, turn: 1.8, near: 2.7, wide: 0.8, from: 6.5, half: 1.35, limb: 22, cutLimbs: true, shatters: 40, round: 0.25,
  attacks: {
    sweep: { announces: 1.1, lasts: 0.8, rests: 1.7, waits: [0.8, 2.2], life: 22, range: [0, 4], needs: 'armR',
      strikesAt: 0.3, ahead: 1.6, reach: 2.3 },
    stamp: {
      announces: 1.3, lasts: 0.8, rests: 1.6, waits: [1, 2.6], life: 16, range: [0, 6.5],
      begin(c) { c.hasStamped = false; },
      during(c, dt, her, { ring }) {
        if (c.hasStamped || c.share < 0.2) return;
        c.hasStamped = true;
        ring(c.at, { far: 11 });
      },
    },
  },
  answers: {
    fireball: { does: 'its gold glows red, and the robe of stone does not burn', life: 14, stuns: 0.3, breaks: 1 },
    lightning: { does: 'light runs through the cracks of the marble', life: 30, stuns: 1.2, breaks: 3 },
    telekinesis: { does: 'lifted from its feet, the whole heavy statue', life: 8, lifts: true, breaks: 0 },
    storm: { does: 'the wind tugs at its gold and takes chips', life: 7, each: true, drags: 1.5, breaks: 2 },
    heal: { does: 'it remembers that it is a statue, and stands in prayer', life: 0, calms: 6, breaks: 0 },
    slash: { does: 'an arm drops off', life: 36, stuns: 0.6, breaks: 5 },
    ice: { does: 'frost in every joint', life: 16, freezes: 4, breaks: 0 },
    hole: { does: 'its stones are pulled out one by one', life: 24, each: true, drags: 2.5, breaks: 5 },
    ball: { does: 'a round window through the marble', life: 88, stuns: 1, breaks: 3 },
    flame: { does: 'the black fire splits the stone', life: 56, burns: 6, stuns: 0.8, breaks: 5 },
  },
  shape: { bones: GUARD_BONES, parts: null, pose: poseGuardian, middle: 1.35, gait: 0.5, heavy: 9, eyes: ['#8fe8ff', '#ffb04a'] },
  asleep: { state: 'calm' },
};

const MOTHSWARM = {
  id: 'mirror-moths', life: 60, pace: 4.2, quick: 9, turn: 3.5, near: 6, wide: 0.9, from: 12, half: 0.05, floats: 1.5, falls: 4,
  attacks: {
    darts: {
      announces: 1, lasts: 0.9, rests: 1.5, waits: [1.5, 3.5], life: 9, range: [0, 12],
      begin(c) { c.darts = 0; },
      during(c, dt, her, { bolt, look }) {
        look(dt, her.feet.x - c.at.x, her.feet.z - c.at.z);
        if (c.darts >= 3 || c.share < 0.12 + c.darts * 0.28) return;
        const side = (c.darts - 1) * 0.6;
        const at = new THREE.Vector3(c.at.x + cos(c.facing) * side, c.at.y + c.up + 0.2, c.at.z - sin(c.facing) * side);
        bolt(at, way.copy(her.feet).setY(her.feet.y + 0.8).sub(at).setLength(7.5), 9, '#bfe8ff');
        c.darts += 1;
      },
    },
  },
  answers: {
    fireball: { does: 'soot clouds their glass, and a few drop', life: 14, burns: 2, breaks: 4 },
    lightning: { does: 'light leaps from mirror to mirror', life: 30, stuns: 0.9, breaks: 8 },
    telekinesis: { does: 'the whole swarm is cupped and flung', life: 6, lifts: true, breaks: 0 },
    storm: { does: 'scattered like spilt glass', life: 22, each: true, drags: 10, breaks: 8 },
    heal: { does: 'they settle like petals and rest', life: 0, calms: 5, breaks: 0 },
    slash: { does: 'a bright cut through the cloud of them', life: 22, stuns: 0.4, breaks: 9 },
    ice: { does: 'they freeze in the air and chime', life: 32, freezes: 4.5, breaks: 0 },
    hole: { does: 'swallowed by the handful', life: 28, each: true, drags: 12, breaks: 9 },
    ball: { does: 'a hole burnt through the swarm', life: 44, stuns: 0.5, breaks: 14 },
    flame: { does: 'the black fire jumps from wing to wing', life: 50, burns: 5, stuns: 0.7, breaks: 10 },
  },
  shape: { bones: MOTH_BONES, parts: null, pose: poseMoths, middle: 0.05, gait: 0, heavy: 8, eyes: ['#bfe4ff', '#ff9ad5'] },
  asleep: { state: 'calm' },
};

const RAM = {
  id: 'cloud-ram', life: 90, pace: 4, quick: 12, turn: 2.6, near: 7, wide: 0.9, from: 13, half: 0.9, floats: 0,
  attacks: {
    charge: {
      announces: 0.9, lasts: 1.2, rests: 1.8, waits: [1, 3], life: 20, range: [0, 13],
      begin(c, her) {
        aim.copy(her.feet).sub(c.at).setY(0).normalize();
        c.charge = { x: aim.x, z: aim.z, hasStruck: false };
      },
      during(c, dt, her, { move, strike, look }) {
        const run = c.charge;
        look(dt, run.x, run.z);
        const pace = 11 * clamp((0.85 - c.share) * 4, 0, 1);
        move(run.x * pace * dt, run.z * pace * dt);
        c.velocity.set(run.x * pace, 0, run.z * pace);
        if (run.hasStruck || Math.hypot(her.feet.x - c.at.x - run.x * 0.6, her.feet.z - c.at.z - run.z * 0.6) > 1.2) return;
        run.hasStruck = true;
        strike({ at: c.at.clone(), reach: 1.9, life: 20 });
      },
    },
  },
  answers: {
    fireball: { does: 'it steams and grows thin', life: 42, burns: 2, stuns: 0.6, breaks: 3 },
    lightning: { does: 'it only drinks it in, and crackles', life: 8, stuns: 0.3, breaks: 0.5 },
    telekinesis: { does: 'light as a cloud, it is tossed up', life: 5, lifts: true, breaks: 0 },
    storm: { does: 'puffs are torn from its fleece', life: 22, each: true, drags: 9, breaks: 2 },
    heal: { does: 'it lies down and drizzles softly', life: 0, calms: 6, breaks: 0 },
    slash: { does: 'a great swathe of fleece flies off', life: 28, stuns: 0.6, breaks: 4 },
    ice: { does: 'it stands as a block of snow', life: 26, freezes: 5, breaks: 0 },
    hole: { does: 'wound off like wool', life: 32, each: true, drags: 8, breaks: 4 },
    ball: { does: 'burst into mist', life: 74, stuns: 0.9, breaks: 7 },
    flame: { does: 'the black fire turns it to dark smoke', life: 56, burns: 6, stuns: 0.6, breaks: 5 },
  },
  shape: { bones: RAM_BONES, parts: null, pose: poseRam, middle: 0.85, gait: 0.45, heavy: 11, eyes: ['#aef2ff', '#ff8a6a'] },
  asleep: { state: 'calm' },
};

let isKnown = false;
export function registerSkyCreatures() {
  if (isKnown) return;
  isKnown = true;
  guardianForms();
  mothForms();
  ramForms();
  GUARDIAN.shape.parts = guardianParts();
  MOTHSWARM.shape.parts = mothParts();
  RAM.shape.parts = ramParts();
  for (const kind of [GUARDIAN, MOTHSWARM, RAM]) registerKind(kind);
}

// kit: of the region loader. more: what createGroups of groups.js takes besides: { floorAt, onWon(group), quiet }
export function createSkyCreatures(kit, more = {}) {
  registerSkyCreatures();
  const scene = { add: (object) => kit.add(object), remove: (object) => object.removeFromParent() };
  return createGroups({ scene, combat: kit.combat, player: kit.player, structures: kit.structures, isTalking: kit.isTalking, groups: SKY_GROUPS, floorAt: flatTemple, ...more });
}
