// The three kinds of the desert (SPEC-mummy-king.md): sand eels, of which only a fin is seen in the dune before they
// leap; swarms of golden scarabs that count as one; wrapped guards, empty bandages with a long staff. The content:
//
//   const creatures = createDesertCreatures(kit);     // in build(kit)
//   return { update(dt) { creatures.update(dt); }, dispose() { creatures.dispose(); } };
import * as THREE from 'three';
import { join, lump, mirrored, shade, sheet, tube } from './form-tools.js';
import { addForm, createGroups, part, registerKind } from './groups.js';

export const MOST_AWAKE = 6;
export const DESERT_GROUPS = [
  { x: -398, z: 232, r: 16, wakes: 11, kinds: ['sand-eel', 'sand-eel', 'sand-eel'] },
  { x: -316, z: 262, r: 14, wakes: 10, kinds: ['scarab-swarm', 'scarab-swarm', 'scarab-swarm'] },
  { x: -348.5, z: 252, r: 5, wakes: 5, stones: [], kinds: ['wrapped-guard', 'wrapped-guard'] }, // the Hall of Statues
  { x: -408, z: 262, r: 15, wakes: 11, kinds: ['sand-eel', 'scarab-swarm', 'sand-eel'] },
];

const O = [0, 0, 0];
const { sin, cos, PI, max, abs, random } = Math;
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const sides = (make) => [1, -1].flatMap((s) => make(s, s > 0 ? 'R' : 'L'));
const sided = (name, s) => (s > 0 ? name : `${name}-left`);
const both = (name, geometry) => {
  const other = mirrored(geometry); // before addForm, which resizes the geometry it is given
  addForm(name, geometry);
  addForm(`${name}-left`, other);
};
const loop = (radius, y, tilt, n = 14, squash = 0.75) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (i / n) * PI * 2;
  return [sin(a) * radius, y + cos(a) * tilt, cos(a) * radius * squash];
});

// ---- The sand eel. Its body is a chain of bones from the head back. ----
const SEGMENTS = 6;
const LONG = 0.42; // metres each
const thick = (i) => 0.29 * (1 - (i / SEGMENTS) * 0.78);

function eelForms() {
  for (let i = 0; i < SEGMENTS; i++) {
    addForm(`eel-segment${i}`, shade(tube([[0, 0, -0.05], [0, 0, LONG * 0.35], [0, 0, LONG + 0.04]], [thick(i), thick(i) * 1.06, thick(i + 1)], { sides: 10, flat: 0.85 }), 1.3, 0.72));
    addForm(`eel-band${i}`, tube(loop(1, 0, 0).map(([x, , z]) => [x * thick(i), z * thick(i) * 1.15, LONG * 0.28]), Array(15).fill(0.028), { sides: 5 }));
  }
  // the fins: sails with spines, which show above the sand
  const fin = (high, long) => shade(join(
    sheet([[0, 0, long * 0.5], [0, 0, -long * 0.5], [0, high * 0.7, -long * 0.2], [0, high, long * 0.25], [0, high * 0.42, long * 0.3], [0, high * 0.5, long * 0.75]]),
    tube([[0, 0, -long * 0.45], [0, high * 0.7, -long * 0.2], [0, high * 1.08, long * 0.3]], [0.035, 0.022, 0.003], { sides: 4 }),
    tube([[0, 0, -long * 0.05], [0, high * 0.72, long * 0.45]], [0.022, 0.003], { sides: 4 }),
  ), 0.7, 1.25);
  addForm('eel-fin-big', fin(0.78, 0.55));
  addForm('eel-fin-small', fin(0.34, 0.36));
  addForm('eel-head', shade(join(
    tube([[0, 0.02, 0.06], [0, 0.05, -0.2], [0, 0.04, -0.4], [0, 0.02, -0.56]], [0.29, 0.27, 0.17, 0.05], { sides: 10, flat: 0.68 }),
    ...sides((s) => [lump([s * 0.16, 0.14, -0.22], 0.085, { squash: [0.8, 0.75, 1.3] })]),
  ), 1.15, 0.85));
  addForm('eel-jaw', shade(join(
    tube([[0, -0.02, 0], [0, -0.05, -0.22], [0, 0.0, -0.46]], [0.2, 0.15, 0.03], { sides: 9, flat: 0.45 }),
    ...sides((s) => [0, 1, 2].map((i) => tube([[s * (0.13 - i * 0.03), 0.02, -0.14 - i * 0.11], [s * (0.12 - i * 0.03), 0.11, -0.15 - i * 0.11]], [0.022, 0.002], { sides: 4 }))),
  ), 0.85, 1.2));
  both('eel-whisker', tube([[0, 0, 0], [0.2, -0.02, -0.04], [0.38, -0.12, 0.08], [0.46, -0.2, 0.3]], [0.022, 0.016, 0.01, 0.002], { sides: 4 }));
  both('eel-side-fin', shade(sheet([[0, 0, 0], [0.36, -0.06, 0.04], [0.4, -0.1, 0.26], [0.2, -0.05, 0.22], [0.14, -0.04, 0.36], [0, 0, 0.2]]), 0.8, 1.15));
  addForm('eel-tail-fin', shade(sheet([[0, 0, -0.04], [0, 0.3, 0.34], [0, 0.04, 0.22], [0, -0.22, 0.3]]), 0.75, 1.2));
  addForm('glow-desert-eye', lump(O, 1, { squash: [0.6, 0.8, 1] }));
}

const SAND = ['#d99a4e', '#c9803f', '#e8b566'];
const skin = { matter: 'plain', burns: false };
function eelParts() {
  return [
    part('head', 'eel-head', O, O, 1, SAND[0], { ...skin, core: true }),
    part('jaw', 'eel-jaw', O, O, 1, '#f0cf8c', { ...skin, limb: 'head', core: true }),
    ...sides((s, side) => [
      part('head', 'glow-desert-eye', [s * 0.2, 0.15, -0.28], [0, s * -0.4, 0], 0.055, '#5affd8', { glow: 'eye', core: true }),
      part('head', sided('eel-whisker', s), [s * 0.08, 0.0, -0.5], O, 1, '#8a4a2a', { ...skin, limb: 'whiskers' }),
      part('seg1', sided('eel-side-fin', s), [s * 0.2, -0.08, 0.1], O, 1, '#b8502f', { ...skin, limb: 'fins', leaf: true }),
    ]),
    ...Array.from({ length: SEGMENTS }, (_, i) => [
      part(`seg${i}`, `eel-segment${i}`, O, O, 1, SAND[i % 2], { ...skin, core: i < 3, limb: i < 3 ? 'body' : 'tail' }),
      part(`seg${i}`, `eel-band${i}`, O, O, 1, '#8f4a30', { ...skin, limb: 'bands' }),
    ]).flat(),
    part('seg1', 'eel-fin-big', [0, thick(1) * 0.8, 0.2], O, 1, '#c2502e', { ...skin, limb: 'fin' }),
    part('seg3', 'eel-fin-small', [0, thick(3) * 0.8, 0.2], O, 1, '#b8482c', { ...skin, limb: 'fin' }),
    part(`seg${SEGMENTS - 1}`, 'eel-tail-fin', [0, 0, LONG], O, 1, '#c2502e', { ...skin, limb: 'tail' }),
  ];
}
const EEL_BONES = {
  head: [null, 0, 0.34, -0.9], jaw: ['head', 0, -0.1, -0.03],
  ...Object.fromEntries(Array.from({ length: SEGMENTS }, (_, i) => [`seg${i}`, [i ? `seg${i - 1}` : 'head', 0, i ? 0 : -0.01, i ? LONG : 0.02]])),
};

function poseEel(c, { set, lift, time, gait, speed }) {
  const { state, share } = c;
  const up = ['stunned', 'resting', 'calm', 'frozen', 'lifted', 'thrown', 'swept'].includes(state);
  const rises = state === 'announcing' ? smoothstep(share, 0.6, 1) : 0;
  let high = up ? 0 : -0.76 + 0.4 * rises; // under the sand, only its fins to be seen
  let pitch = 0;
  if (state === 'attacking') { // the leap
    high = -0.5 + 2.2 * sin(PI * clamp(share * 1.15, 0, 1)) - 0.6 * smoothstep(share, 0.85, 1);
    pitch = lerp(0.75, -0.75, smoothstep(share, 0.05, 0.9));
  }
  lift(high + 0.03 * sin(time * 3), pitch, up && state !== 'calm' ? 0.25 * sin(time * 5) * (state === 'stunned' ? 1 : 0.3) : 0, state === 'attacking' ? 25 : 7);
  const shake = state === 'announcing' ? 0.12 * sin(time * 38) * share : 0;
  const swim = state === 'attacking' ? 0.1 : state === 'calm' ? 0.05 : 0.2 + 0.1 * smoothstep(speed, 0.3, 3);
  set('head', 0, 0.12 * sin(gait * 2 * PI + 1) + shake, 0);
  set('jaw', state === 'attacking' ? -0.8 * sin(PI * share) : state === 'calm' ? -0.05 : -0.15, 0, 0);
  for (let i = 0; i < SEGMENTS; i++) {
    const wave = swim * sin(gait * 2 * PI + time * 2 - i * 1.1);
    const curl = state === 'calm' ? 0.55 : 0; // it rolls up
    set(`seg${i}`, state === 'attacking' ? pitch * -0.16 : 0, wave + curl + shake * (i % 2 ? -1 : 1), 0, 16);
  }
}

// ---- The scarab swarm ----
const BEETLES = 17;
const beetles = Array.from({ length: BEETLES }, (_, i) => {
  const a = i * 2.4;
  const far = 0.18 + 0.85 * Math.sqrt((i + 0.5) / BEETLES);
  const rise = 1 - 2 * ((i + 0.5) / BEETLES); // where it is on the ball
  const round = Math.sqrt(1 - rise * rise);
  return { a, far, home: [cos(a) * far, 0, sin(a) * far], ball: [cos(a) * round * 0.42, 0.45 + rise * 0.42, sin(a) * round * 0.42] };
});

function scarabForms() {
  addForm('scarab-shell', shade(join(
    ...sides((s) => [lump([s * 0.048, 0.03, 0.035], 0.1, { squash: [0.6, 0.62, 1.15], detail: 1 })]), // two wing cases
    lump([0, 0.035, -0.09], 0.072, { squash: [1.15, 0.7, 0.8], detail: 1 }),
    lump([0, 0.015, -0.155], 0.042, { isHard: true }),
    ...sides((s) => [tube([[s * 0.02, 0.02, -0.18], [s * 0.05, 0.035, -0.23], [s * 0.02, 0.05, -0.25]], [0.012, 0.008, 0.002], { sides: 4 })]),
  ), 0.55, 1.3));
  addForm('scarab-legs', join(...sides((s) => [-0.07, 0.01, 0.09].map((z) => tube([[s * 0.05, 0.0, z], [s * 0.14, 0.035, z * 1.3], [s * 0.18, -0.055, z * 1.6]], [0.014, 0.012, 0.004], { sides: 4 })))));
  addForm('glow-scarab-sun', lump(O, 0.11, { detail: 1 }));
}
const SCARAB = ['#f2b732', '#d9932a', '#ffd45c', '#2fa88a'];
function scarabParts() {
  return [
    part('swarm', 'glow-scarab-sun', [0, 0.22, 0], O, 1, '#ffcc40', { glow: 'heart', core: true }),
    ...beetles.flatMap((b, i) => [
      part(`scarab${i}`, 'scarab-shell', O, O, 1.15, SCARAB[i % 7 === 3 ? 3 : i % 3], { matter: 'plain', limb: `scarab${i}`, core: i < 4 }),
      part(`scarab${i}`, 'scarab-legs', O, O, 1.15, '#4a2c22', { matter: 'plain', limb: `scarab${i}`, core: i < 4 }),
    ]),
  ];
}
const SCARAB_BONES = { swarm: [null, 0, 0.07, 0], ...Object.fromEntries(beetles.map((b, i) => [`scarab${i}`, ['swarm', ...b.home]])) };

function poseScarabs(c, { set, shift, time, speed }) {
  const { state, share } = c;
  const ball = state === 'announcing' ? smoothstep(share, 0, 0.8) : state === 'attacking' ? 1 - smoothstep(share, 0.7, 1) : 0;
  const wide = state === 'stunned' ? 1.45 : state === 'calm' ? 0.75 : 1;
  const busy = state === 'calm' ? 0.1 : 1;
  beetles.forEach((b, i) => {
    const turn = b.a + time * 0.45 * (i % 2 ? 1 : -1) * busy;
    const crawl = [cos(turn) * b.far * wide - b.home[0] + 0.05 * sin(time * 7 + i), state === 'stunned' ? max(0, sin(time * 9 + i)) * 0.15 : 0, sin(turn) * b.far * wide - b.home[2] + 0.05 * cos(time * 6 + i * 2)];
    const spin = time * (state === 'attacking' ? 13 : 3);
    const round = [b.ball[0] * cos(spin) - b.ball[2] * sin(spin), b.ball[1], b.ball[0] * sin(spin) + b.ball[2] * cos(spin)];
    shift(`scarab${i}`, ...crawl.map((v, k) => lerp(v, round[k] - b.home[k], ball)), ball > 0 ? 14 : 8);
    const heading = state === 'attacking' ? 0 : -turn + (i % 2 ? PI : 0);
    set(`scarab${i}`, ball * sin(i * 3 + time * 8) * 1.2, heading + 0.3 * sin(time * 5 + i) * busy, state === 'stunned' && i % 3 === 0 ? PI : ball * cos(i * 2 + time * 6), 10);
  });
}

// ---- The wrapped guard: empty windings of linen ----
function guardForms() {
  const windings = (rings, high = 0.042) => shade(join(...rings.map(([r, y, tilt, squash]) => tube(loop(r, y, tilt, 14, squash), Array(15).fill(high), { sides: 5, flat: 1.6 }))), 0.72, 1.12);
  addForm('wrap-chest', windings([[0.2, -0.17, 0.05], [0.25, -0.06, -0.06], [0.29, 0.06, 0.05], [0.3, 0.17, -0.04], [0.22, 0.28, 0.02]], 0.05));
  addForm('wrap-hips', windings([[0.2, 0.1, -0.05], [0.23, -0.01, 0.05], [0.2, -0.12, -0.03]], 0.052));
  addForm('wrap-thigh', windings([[0.11, -0.07, 0.03, 1], [0.1, -0.19, -0.035, 1], [0.088, -0.31, 0.03, 1]]));
  addForm('wrap-shin', windings([[0.086, -0.05, -0.03, 1], [0.075, -0.17, 0.03, 1], [0.065, -0.29, -0.02, 1], [0.085, -0.4, 0.01, 1.3]]));
  addForm('wrap-arm', windings([[0.085, -0.05, 0.02, 1], [0.076, -0.16, -0.03, 1], [0.067, -0.27, 0.02, 1]], 0.038));
  addForm('wrap-fore', windings([[0.064, -0.04, -0.02, 1], [0.075, -0.15, 0.025, 1], [0.085, -0.26, -0.015, 1], [0.04, -0.37, 0.01, 1.2]], 0.036));
  // a hood of linen, open to the front
  addForm('wrap-hood', shade(join(
    ...Array.from({ length: 7 }, (_, i) => tube(Array.from({ length: 11 }, (_, k) => { const a = 0.75 + (k / 10) * (PI * 2 - 1.5); const r = [0.1, 0.17, 0.19, 0.18, 0.15, 0.1, 0.04][i]; return [sin(a) * r, i * 0.058 - 0.07, -cos(a) * r]; }), Array(11).fill(0.036), { sides: 5, flat: 1.4 })),
    lump([0, 0.3, 0.03], 0.085, { squash: [1.3, 0.7, 1.3] }),
  ), 0.75, 1.15));
  addForm('wrap-hollow', lump([0, 0.07, 0.01], 0.13, { squash: [1, 1.25, 0.9] }));
  addForm('wrap-band', shade(tube(loop(0.2, 0.13, 0.015, 16, 0.95), Array(17).fill(0.026), { sides: 5 }), 0.8, 1.2));
  addForm('wrap-collar', shade(join(sheet([[0, 0.2, -0.27], [0.3, 0.24, -0.15], [0.19, 0.06, -0.3], [0, -0.04, -0.33], [-0.19, 0.06, -0.3], [-0.3, 0.24, -0.15]]), tube(loop(0.25, 0.27, -0.03), Array(15).fill(0.035), { sides: 5 })), 0.75, 1.2));
  const strip = (long, wide, sway) => shade(sheet([[0, 0, 0], [wide, 0, 0], [wide * 0.8 + sway, -long * 0.55, 0.06], [wide * 0.9 + sway * 1.6, -long, 0.16], [wide * 0.4 + sway * 1.5, -long * 0.82, 0.14], [sway, -long * 0.9, 0.13], [-sway * 0.3, -long * 0.45, 0.05]]), 0.7, 1.1);
  addForm('wrap-strip', strip(0.75, 0.13, 0.06));
  addForm('wrap-tail', strip(0.45, 0.08, -0.05));
  addForm('wrap-staff', shade(join(tube([[0, -0.95, 0], [0, 1.05, 0]], [0.028, 0.028], { sides: 6 }), ...[-0.55, 0.45, 0.95].map((y) => tube(loop(0.045, y, 0, 10, 1), Array(11).fill(0.018), { sides: 4 }))), 0.8, 1.15));
  // its head: a sickle round a little sun
  addForm('wrap-sickle', shade(tube(Array.from({ length: 13 }, (_, i) => { const a = 0.55 + (i / 12) * (PI * 2 - 1.1); return [sin(a) * 0.19, 1.26 + cos(a) * 0.19, 0]; }), Array.from({ length: 13 }, (_, i) => 0.004 + 0.042 * sin((i / 12) * PI)), { sides: 6, flat: 0.5 }), 0.8, 1.25));
}
const LINEN = ['#e4d2a8', '#d5c092', '#efe0bb'];
const cloth = { matter: 'plain', burns: true };
function guardParts() {
  return [
    part('hips', 'wrap-hips', O, O, 1, LINEN[1], { ...cloth, limb: 'hips', core: true }),
    part('hips', 'wrap-strip', [-0.07, -0.02, -0.2], O, 1, '#2f7d8c', { ...cloth, limb: 'sash', leaf: true }),
    part('hips', 'wrap-strip', [0.1, -0.05, 0.19], [0, PI, 0], 0.9, LINEN[1], { ...cloth, limb: 'sash', leaf: true }),
    part('chest', 'wrap-chest', O, O, 1, LINEN[0], { ...cloth, core: true }),
    part('chest', 'wrap-collar', O, O, 1, '#e3a93a', { ...cloth, limb: 'gold' }),
    part('chest', 'glow-scarab-sun', [0, 0.04, -0.05], O, 0.85, '#ffb347', { glow: 'heart', core: true }),
    part('head', 'wrap-hood', O, O, 1, LINEN[2], { ...cloth, core: true }),
    part('head', 'wrap-hollow', O, O, 1, '#2a1c2e', { ...cloth, limb: 'head', core: true }),
    part('head', 'wrap-band', O, O, 1, '#e3a93a', { ...cloth, limb: 'gold' }),
    part('head', 'wrap-tail', [0.1, 0.12, 0.17], O, 1, '#2f7d8c', { ...cloth, limb: 'head', leaf: true }),
    ...sides((s, side) => [
      part('head', 'glow-desert-eye', [s * 0.052, 0.09, -0.135], O, [0.03, 0.026, 0.02], '#ffd860', { glow: 'eye', core: true }),
      part(`arm${side}`, 'wrap-arm', O, O, 1, LINEN[0], { ...cloth, limb: `arm${side}` }),
      part(`fore${side}`, 'wrap-fore', O, O, 1, LINEN[1], { ...cloth, limb: `arm${side}` }),
      part(`fore${side}`, 'wrap-tail', [s * 0.06, -0.2, 0.02], [0, s * 0.8, 0], 1, LINEN[2], { ...cloth, limb: `arm${side}`, leaf: true }),
      part(`leg${side}`, 'wrap-thigh', O, O, 1, LINEN[0], { ...cloth, limb: `leg${side}` }),
      part(`shin${side}`, 'wrap-shin', O, O, 1, LINEN[2], { ...cloth, limb: `leg${side}` }),
    ]),
    part('staff', 'wrap-staff', O, O, 1, '#8a5a34', { ...cloth, limb: 'staff', burns: false }),
    part('staff', 'wrap-sickle', O, O, 1, '#f0bc48', { ...cloth, limb: 'staff', burns: false }),
    part('staff', 'glow-scarab-sun', [0, 1.26, 0], O, 0.7, '#ffdc70', { glow: 'sign', limb: 'staff' }),
  ];
}
const WRAP_BONES = {
  hips: [null, 0, 0.93, 0], chest: ['hips', 0, 0.33, 0], head: ['chest', 0, 0.38, 0],
  ...Object.fromEntries(sides((s, side) => [[`arm${side}`, ['chest', s * 0.36, 0.2, 0]], [`fore${side}`, [`arm${side}`, s * 0.04, -0.33, 0]], [`leg${side}`, ['hips', s * 0.13, -0.08, 0]], [`shin${side}`, [`leg${side}`, 0, -0.39, 0]]])),
  staff: ['foreR', 0.02, -0.38, -0.05],
};

function poseGuard(c, { set, shift, lift, time, gait, speed }) {
  const { state, share, move } = c;
  const walks = smoothstep(speed, 0.1, 1.5);
  const wave = sin(gait * 2 * PI);
  let armR = [0.2, 0, 0.2];
  let foreR = [0.9, 0, 0];
  let armL = [0.35 * wave * walks, 0, -0.2];
  let foreL = [0.3, 0, 0];
  let chest = [0.03 * sin(time * 2), 0, 0];
  let staff = [-1.0, 0, -0.1];
  let lunge = 0;
  let float = 0.08 + 0.04 * sin(time * 2.2); // empty, it barely touches the ground
  if (move === 'thrust' && state === 'announcing') { // the staff is drawn back, level
    const t = smoothstep(share, 0, 0.7);
    armR = [-0.9 * t, 0, 0.4];
    foreR = [lerp(0.9, 1.7, t), 0, 0];
    armL = [1.2 * t, 0.4 * t, -0.3];
    chest = [0.1 * t, -0.6 * t, 0];
    staff = [lerp(-1, -PI / 2 - 0.8 * t, t), 0.25 * t, -0.1];
  } else if (move === 'thrust' && state === 'attacking') {
    const t = smoothstep(share, 0.1, 0.4) * (1 - smoothstep(share, 0.75, 1));
    armR = [lerp(-0.9, 1.45, t), 0, 0.15];
    foreR = [lerp(1.7, 0.1, t), 0, 0];
    chest = [-0.25 * t, lerp(-0.6, 0.45, t), 0];
    armL = [-0.8 * t, 0, -0.4];
    staff = [-PI / 2 - lerp(0.8, 0.05, t), 0, 0];
    lunge = t;
  } else if (move === 'whirl' && state === 'announcing') { // both arms wide, the windings spread
    const t = smoothstep(share, 0, 0.75);
    armR = [0.2, 0, lerp(0.2, 1.6, t)];
    foreR = [0.2, 0, 0];
    armL = [0, 0, lerp(-0.2, -1.6, t)];
    chest = [0, -0.9 * t, 0];
    staff = [-0.1, 0, -1.55 * t];
    float += 0.2 * t;
  } else if (move === 'whirl' && state === 'attacking') {
    armR = [0.1, 0, 1.55];
    armL = [0, 0, -1.55];
    foreR = [0.1, 0, 0];
    staff = [0, 0, -1.55];
    float += 0.2;
  } else if (state === 'calm') {
    float = -0.35;
    chest = [-0.5, 0, 0];
  } else if (state === 'stunned') {
    chest = [-0.2, 0.4 * sin(time * 6), 0.2 * sin(time * 8)];
    armL = [0.5 * sin(time * 9), 0, -0.6];
  }
  const spin = move === 'whirl' && state === 'attacking' ? smoothstep(share, 0, 0.75) * PI * 2 : 0;
  lift(float, -0.12 * lunge, 0, 10);
  set('hips', 0, spin, 0, 60);
  set('chest', ...chest, 14);
  set('head', state === 'calm' ? -0.5 : state === 'stunned' ? -0.4 : 0.05 * sin(time * 1.3), 0.2 * sin(time * 0.7), state === 'stunned' ? 0.35 * sin(time * 5) : 0);
  shift('head', 0, 0.025 * sin(time * 2.6), 0);
  set('armR', ...armR, 16);
  set('foreR', ...foreR, 16);
  set('armL', ...armL, 14);
  set('foreL', ...foreL);
  set('staff', ...staff, 18);
  for (const [s, side] of [[1, 'R'], [-1, 'L']]) {
    const step = 0.55 * wave * s * walks;
    set(`leg${side}`, step + lunge * (s > 0 ? -0.5 : 0.7), 0, s * 0.05);
    set(`shin${side}`, -max(0, -step) - lunge * (s > 0 ? 0 : 0.7) - 0.15, 0, 0);
  }
}

// ---- What they do ----
const way = new THREE.Vector3();

const EEL = {
  id: 'sand-eel', life: 80, pace: 4.6, quick: 10, turn: 3, near: 5.5, wide: 0.8, from: 11, half: 0.35, round: 0.9, cutInTwo: false,
  attacks: {
    leap: {
      announces: 1, lasts: 1.1, rests: 2, waits: [1, 3], life: 19, range: [0, 11],
      begin(c, her) {
        way.copy(her.feet).addScaledVector(her.velocity, 0.3).sub(c.at).setY(0);
        const long = way.length() || 1;
        c.leap = { x: way.x / long, z: way.z / long, long: long + 0.9, gone: 0, hasStruck: false };
      },
      during(c, dt, her, { move, strike, look }) {
        const l = c.leap;
        const at = l.long * smoothstep(c.share, 0, 0.9);
        move(l.x * (at - l.gone), l.z * (at - l.gone));
        l.gone = at;
        c.velocity.set(l.x, 0, l.z).multiplyScalar(l.long);
        look(dt, l.x, l.z);
        if (l.hasStruck || c.share < 0.45 || c.share > 0.85 || Math.hypot(her.feet.x - c.at.x, her.feet.z - c.at.z) > 1.4) return;
        l.hasStruck = true;
        strike({ at: c.at.clone().setY(c.at.y + 0.4), reach: 1.6, life: 19 });
      },
    },
  },
  answers: {
    fireball: { does: 'the sand on its scales turns to glass and cracks', life: 26, stuns: 0.7, breaks: 3 },
    lightning: { does: 'it is shocked out of the sand and thrashes', life: 34, stuns: 2, breaks: 3 },
    telekinesis: { does: 'hauled out of the dune like a great fish', life: 6, lifts: true, breaks: 0 },
    storm: { does: 'the wind blows its dune away and rolls it over', life: 15, each: true, drags: 7, breaks: 2 },
    heal: { does: 'it rolls up in the warm sand and sleeps', life: 0, calms: 5.5, breaks: 0 },
    slash: { does: 'its great fin is cut away', life: 38, stuns: 0.9, breaks: 5 },
    ice: { does: 'frozen in the middle of the sand, it cannot dive', life: 14, freezes: 5.5, breaks: 0 },
    hole: { does: 'drawn out of the sand head first', life: 30, each: true, drags: 8, breaks: 6 },
    ball: { does: 'a hole through the long body', life: 82, stuns: 0.8, breaks: 6 },
    flame: { does: 'the black fire follows it under the sand', life: 54, burns: 7, stuns: 0.5, breaks: 5 },
  },
  shape: { bones: EEL_BONES, parts: null, pose: poseEel, middle: 0.34, gait: 0.4, heavy: 14, eyes: ['#5affd8', '#ff6a3a'] },
  asleep: { state: 'calm', keep: (p) => p.limb === 'fin' },
};

const SWARM = {
  id: 'scarab-swarm', life: 55, pace: 3.4, quick: 9, turn: 4, near: 4, wide: 1, from: 9, half: 0.3, falls: 6,
  attacks: {
    rush: {
      announces: 1.2, lasts: 0.9, rests: 1.6, waits: [1, 2.6], life: 13, range: [0, 9],
      begin(c, her) {
        way.copy(her.feet).sub(c.at).setY(0);
        const long = way.length() || 1;
        c.rush = { x: way.x / long, z: way.z / long, hasStruck: false };
      },
      during(c, dt, her, { move, strike, look }) {
        const r = c.rush;
        const pace = 10 * clamp((0.85 - c.share) * 5, 0, 1);
        move(r.x * pace * dt, r.z * pace * dt);
        c.velocity.set(r.x * pace, 0, r.z * pace);
        look(dt, r.x, r.z);
        if (r.hasStruck || Math.hypot(her.feet.x - c.at.x, her.feet.z - c.at.z) > 1) return;
        r.hasStruck = true;
        strike({ at: c.at.clone(), reach: 1.3, life: 13 });
      },
    },
  },
  answers: {
    fireball: { does: 'the gold shells crackle and pop', life: 30, burns: 2.5, breaks: 6 },
    lightning: { does: 'sparks jump from shell to shell', life: 26, stuns: 1.1, breaks: 6 },
    telekinesis: { does: 'scooped up in one heap and dropped', life: 9, lifts: true, breaks: 0 },
    storm: { does: 'the wind blows the swarm apart', life: 34, each: true, drags: 12, breaks: 9 },
    heal: { does: 'they fold their legs and shine quietly', life: 0, calms: 4.5, breaks: 0 },
    slash: { does: 'a furrow is swept through them', life: 20, stuns: 0.4, breaks: 7 },
    ice: { does: 'a lump of frosted gold', life: 18, freezes: 5, breaks: 0 },
    hole: { does: 'poured into the dark like beads', life: 36, each: true, drags: 11, breaks: 8 },
    ball: { does: 'the middle of the swarm is gone', life: 48, stuns: 0.6, breaks: 12 },
    flame: { does: 'the black fire runs from beetle to beetle', life: 55, burns: 6, stuns: 0.3, breaks: 10 },
  },
  shape: { bones: SCARAB_BONES, parts: null, pose: poseScarabs, middle: 0.07, gait: 0, heavy: 12, eyes: ['#ffcc40', '#ff5a2a'] },
  asleep: { state: 'calm' },
};

const WRAPPED = {
  id: 'wrapped-guard', life: 110, pace: 2.6, quick: 6, turn: 2, near: 2.8, wide: 0.7, from: 6, half: 1.1, limb: 20, cutLimbs: true, shatters: 30, round: 0.3,
  attacks: {
    thrust: { announces: 1, lasts: 0.8, rests: 1.5, waits: [0.8, 2], life: 18, range: [1.8, 4.5], needs: 'armR', strikesAt: 0.3, ahead: 2.3, reach: 1.2 },
    whirl: { announces: 1.2, lasts: 0.9, rests: 1.9, waits: [1, 2.4], life: 20, range: [0, 3.2], strikesAt: 0.4, ahead: 0, reach: 2.9 },
  },
  answers: {
    fireball: { does: 'the old linen blazes up', life: 44, burns: 4, stuns: 0.6, breaks: 3 },
    lightning: { does: 'light shows that nothing is inside, and it staggers', life: 24, stuns: 1.6, breaks: 2 },
    telekinesis: { does: 'picked up like an empty coat', life: 5, lifts: true, breaks: 0 },
    storm: { does: 'its windings come loose and flap', life: 13, each: true, drags: 6, breaks: 3 },
    heal: { does: 'it bows its hood and kneels in peace', life: 0, calms: 6, breaks: 0 },
    slash: { does: 'the wrapping is cut, and a part falls off', life: 46, stuns: 0.8, breaks: 6 },
    ice: { does: 'the linen grows stiff as a board', life: 12, freezes: 5, breaks: 0 },
    hole: { does: 'unwound, turn after turn', life: 28, each: true, drags: 5, breaks: 6 },
    ball: { does: 'a clean hole where a heart would be', life: 86, stuns: 1, breaks: 4 },
    flame: { does: 'black fire fills the empty windings', life: 62, burns: 8, stuns: 1, breaks: 5 },
  },
  shape: { bones: WRAP_BONES, parts: null, pose: poseGuard, middle: 1.15, gait: 0.55, heavy: 10, eyes: ['#ffd860', '#ff6a3a'] },
  asleep: { state: 'calm' },
};

let isKnown = false;
export function registerDesertCreatures() {
  if (isKnown) return;
  isKnown = true;
  eelForms();
  scarabForms();
  guardForms();
  EEL.shape.parts = eelParts();
  SWARM.shape.parts = scarabParts();
  WRAPPED.shape.parts = guardParts();
  for (const kind of [EEL, SWARM, WRAPPED]) registerKind(kind);
}

// kit: of the region loader. more: what createGroups of groups.js takes besides, e.g. { onWon(group), quiet }
export function createDesertCreatures(kit, more = {}) {
  registerDesertCreatures();
  const scene = { add: (object) => kit.add(object), remove: (object) => object.removeFromParent() };
  return createGroups({ scene, combat: kit.combat, player: kit.player, structures: kit.structures, sites: kit.world?.plantSites ?? [], isTalking: kit.isTalking, groups: DESERT_GROUPS, ...more });
}
