// The bodies of the creatures: which pieces hang on which bone, how they are painted, and how they move.
// The pieces are pieces like those of a house, so every spell and the physics can break them, see debris.js.
import * as THREE from 'three';
import { forms } from './creature-forms.js';
import { createPiece, ignite, isGone, join, loosen } from './debris.js';
import { KNIGHT_BONES, knightParts, poseKnight } from './knight-shape.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const { abs, sin, cos, PI, max, random } = Math;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

// One part: the bone it hangs on, its shape, where, how it is turned, how large, and its colour.
// limb: what is lost together. core: only comes off when all does. body: something solid that she cannot walk through.
export const part = (bone, shape, at, turn, size, color, more = {}) => ({ bone, shape, at, turn, size: Array.isArray(size) ? size : [size, size, size], color, limb: bone, ...more });
const O = [0, 0, 0];
const sided = (shape, s) => (s > 0 ? shape : `${shape}-left`);
const both = (list) => [1, -1].flatMap((s) => list(s, s > 0 ? 'R' : 'L')); // its right is +x

// ---- The thorn wolf ----
const BARK = ['#7a5160', '#694759', '#885e68', '#745057'];
const PALE = '#ecc79c';
const EYES = { wolf: ['#ffb02e', '#ff4a1c'], ghost: ['#ffd98a', '#ffb347'], giant: ['#7dffc4', '#d6ff5a'], knight: ['#b98cff', '#ff5ad0'] }; // calm, and before it attacks
const wood = { burns: true, matter: 'plain' };
const FUR = { ...wood, dry: true, limb: 'mane' };
const LEAF = { burns: true, leaf: true, dry: true };

function wolfParts() {
  const spikes = [ // along its back: bone, z, how long, how it leans
    ['crest', 0.08, 0.42, 0.95], ['crest', -0.1, 0.6, 0.8], ['crest', -0.27, 0.5, 0.62], ['crestNeck', -0.12, 0.42, 0.75], ['crestNeck', -0.3, 0.3, 0.6],
    ['crestBack', -0.42, 0.36, 1.05], ['crestBack', -0.18, 0.44, 1.0], ['crestBack', 0.06, 0.34, 1.1],
  ];
  return [
    part('hips', 'wolf-back', O, O, 1, BARK[0], { ...wood, limb: 'back', core: true }),
    part('chest', 'wolf-withers', O, O, 1, BARK[1], { ...wood, core: true }),
    part('chest', 'wolf-belly', O, O, 1, BARK[2], { ...wood, limb: 'back' }),
    part('chest', 'glow-stone', [0, -0.12, 0.0], [PI / 2, 0, 0], [0.25, 0.3, 0.4], '#ff8a2a', { glow: 'heart', core: true }),
    ...both((s) => [0, 1, 2].map((i) => part('chest', 'wolf-rib', [0, -0.02 * i, 0.2 - i * 0.2], s > 0 ? [0, 0, 0] : [0, PI, 0], [1 - i * 0.06, 1 - i * 0.1, 1], BARK[(i + 2) % 4], { ...wood, limb: 'back' }))),
    part('neck', 'wolf-neck', O, O, 1, BARK[1], { ...wood, limb: 'head', core: true }),
    part('head', 'wolf-skull', O, O, 1, '#8a5f62', { ...wood, core: true }),
    part('jaw', 'wolf-jaw', O, O, 1, '#7a5259', { ...wood, limb: 'head', core: true }),
    ...both((s) => [
      part('head', 'glow-slit', [s * 0.128, 0.075, -0.155], [0.1, s * -1.02, s * 0.32], [0.155, 0.115, 0.06], EYES.wolf[0], { glow: 'eye', core: true }),
      part('ears', 'wolf-ear', [s * 0.1, 0.13, 0.05], [-0.35, 0, s * -0.55], [1.3, 1.3, 1.3], BARK[2], wood),
      part('head', 'thorn', [s * 0.13, 0.1, -0.02], [1.15, s * 0.5, s * -0.5], 0.26, PALE, { ...wood, limb: 'crest' }),
      part('neck', 'wolf-tuft', [s * 0.1, 0.33, -0.2], [0.3, s * 0.45, s * -0.9], 0.85, '#c4454a', FUR),
      part('neck', 'wolf-tuft', [s * 0.15, 0.16, -0.16], [0.1, s * 0.5, s * -1.5], 0.95, '#b03a4e', FUR),
      part('neck', 'wolf-tuft', [s * 0.13, -0.02, -0.12], [-0.1, s * 0.45, s * -2.1], 0.95, '#8e2f50', FUR),
    ]),
    part('neck', 'wolf-tuft', [0, 0.36, -0.22], [0.3, 0, 0], 0.9, '#d9574a', FUR),
    part('neck', 'wolf-tuft', [0, 0.2, -0.02], [0.1, 0, 0], 1.05, '#c4454a', FUR),
    part('neck', 'wolf-tuft', [0, -0.08, -0.16], [-0.55, 0, PI], 1.0, '#8e2f50', FUR),
    ...spikes.map(([bone, z, long, lean], i) => part(bone, 'thorn', [(i % 2 ? 0.03 : -0.03), 0, z], [lean, 0, (i % 2 ? -0.16 : 0.16)], [long * 1.15, long, long], PALE, { ...wood, limb: 'crest' })),
    ...both((s, side) => [
      part(`fore${side}`, sided('wolf-shoulder', s), O, O, 1, BARK[0], { ...wood, limb: `legF${side}` }),
      part(`foreleg${side}`, 'wolf-foreleg', O, O, 1, BARK[1], { ...wood, limb: `legF${side}` }),
      part(`forepaw${side}`, 'wolf-paw', O, O, 1.1, BARK[2], { ...wood, limb: `legF${side}` }),
      part(`fore${side}`, 'thorn', [s * 0.13, 0.05, 0.03], [1.2, s * 0.6, s * -0.7], 0.24, PALE, { ...wood, limb: `legF${side}` }),
      part(`hind${side}`, sided('wolf-thigh', s), O, O, 1, BARK[3], { ...wood, limb: `legH${side}` }),
      part(`shin${side}`, 'wolf-shin', O, O, 1, BARK[1], { ...wood, limb: `legH${side}` }),
      part(`hindpaw${side}`, 'wolf-foreleg', [0, -0.02, 0], [-0.1, 0, 0], [0.8, 0.5, 0.8], BARK[1], { ...wood, limb: `legH${side}` }),
      part(`hindpaw${side}`, 'wolf-paw', [0, -0.14, -0.02], O, 1, BARK[2], { ...wood, limb: `legH${side}` }),
    ]),
    part('tail', 'wolf-tail', O, O, 1, BARK[0], wood),
    part('tail', 'thorn-pair', [0, 0.05, 0.3], O, 1, PALE, wood),
    part('tailEnd', 'wolf-tail', O, [0, 0, 1], [0.7, 0.7, 0.9], BARK[2], { ...wood, limb: 'tail' }),
    part('tailEnd', 'wolf-brush', [0, 0.02, 0.05], O, 1.05, '#b03a4e', { ...FUR, limb: 'tail' }),
    part('tailEnd', 'wolf-brush', [0, 0.04, 0.32], [0, 0, 1.1], [0.8, 0.8, 1.05], '#d9574a', { ...FUR, limb: 'tail' }),
  ];
}
const WOLF_BONES = {
  hips: [null, 0, 1.0, 0.46], chest: ['hips', 0, 0.05, -0.92], neck: ['chest', 0, 0.12, -0.34], head: ['neck', 0, 0.27, -0.36], jaw: ['head', 0, -0.07, -0.05], ears: ['head', 0, 0, 0],
  crest: ['chest', 0, 0.27, 0], crestNeck: ['neck', 0, 0.22, 0], crestBack: ['hips', 0, 0.2, 0], tail: ['hips', 0, 0.06, 0.33], tailEnd: ['tail', 0, 0.05, 0.58],
  ...Object.fromEntries(both((s, side) => [
    [`fore${side}`, ['chest', s * 0.2, -0.02, -0.06]], [`foreleg${side}`, [`fore${side}`, 0, -0.43, 0.06]], [`forepaw${side}`, [`foreleg${side}`, 0, -0.41, -0.03]],
    [`hind${side}`, ['hips', s * 0.17, 0.0, 0.1]], [`shin${side}`, [`hind${side}`, 0, -0.41, -0.13]], [`hindpaw${side}`, [`shin${side}`, 0, -0.36, 0.25]],
  ])),
};

// Every movement is written as angles about x, y and z for each bone; the body follows them softly.
// About x: a leg or an arm swings forwards, a head or a back looks up.
function poseWolf(c, { set, time, gait, speed, lift }) {
  const run = clamp(speed / 6.5, 0, 1);
  const { state, share } = c;
  const s = share;
  let low = 0; // how deep it crouches, from 0 to 1
  let pitch = 0;
  let jaw = 0.06 + 0.04 * sin(time * 2.3);
  let head = [-0.12 + 0.05 * sin(time * 1.3), 0.14 * sin(time * 0.7), 0];
  let bristles = 0;
  let sits = 0;
  let stretch = 0; // the leap: 1 is long and flat
  let roll = 0;
  if (state === 'announcing') {
    low = smoothstep(s, 0, 0.45) + 0.12 * smoothstep(s, 0.75, 1);
    pitch = -0.06 + 0.14 * low;
    jaw = 0.1 + 0.4 * s;
    head = [0.12 + 0.02 * sin(time * 40) * s, 0, 0];
    bristles = s;
  } else if (state === 'attacking') {
    stretch = smoothstep(s, 0, 0.16) * (1 - smoothstep(s, 0.8, 1));
    pitch = lerp(0.62, -0.6, smoothstep(s, 0.05, 0.92));
    jaw = 0.85 * smoothstep(s, 0.25, 0.7) * (1 - smoothstep(s, 0.82, 0.95));
    head = [0.35 * smoothstep(s, 0.3, 0.7), 0, 0];
    low = 0.7 * smoothstep(s, 0.88, 1);
    bristles = 0.7;
  } else if (state === 'resting') {
    low = 0.95 * (1 - smoothstep(s, 0.12, 0.42));
    pitch = -0.2 * (1 - smoothstep(s, 0, 0.3));
    const shakes = smoothstep(s, 0.42, 0.5) * (1 - smoothstep(s, 0.75, 0.85)); // it shakes itself
    head = [-0.2 * shakes, 0.35 * sin(time * 24) * shakes, 0.5 * sin(time * 24 + 1) * shakes];
    roll = 0.13 * sin(time * 24 + 2) * shakes;
  } else if (state === 'stunned') {
    low = 0.45 - 0.25 * s;
    roll = 0.22 * sin(time * 7) * (1 - s);
    pitch = -0.12;
    head = [-0.55, 0.3 * sin(time * 6), 0.25 * sin(time * 5)];
    jaw = 0.3;
  } else if (state === 'calm') {
    sits = smoothstep(s, 0, 0.16) * (1 - smoothstep(s, 0.9, 1));
    head = [0.1, 0.12 * sin(time * 1.2), 0.32 * sits * sin(time * 0.8)];
    jaw = 0.22 + 0.08 * sin(time * 9);
  } else if (state === 'swept') {
    roll = 0.3 * sin(time * 11);
    head = [0.4, 0.3 * sin(time * 9), 0];
    jaw = 0.5;
  }
  const strength = run * (1 - low) * (1 - stretch) * (1 - sits);
  const bound = smoothstep(speed, 3.5, 7); // from a trot to a gallop
  const flex = strength * bound * sin(gait * 2 * PI);
  lift((0.07 * strength * abs(sin(gait * 2 * PI)) - 0.36 * low - 0.32 * sits) * 1, pitch + 0.07 * flex + 0.42 * sits, roll);
  set('hips', 0, 0, 0);
  set('chest', -0.1 * low + 0.16 * flex + 0.12 * stretch - 0.12 * sits, 0, 0);
  set('neck', -0.05 - 0.32 * low + 0.12 * stretch - 0.1 * flex + 0.02 * sin(time * 1.9) + 0.18 * sits - pitch * 0.5, head[1] * 0.5, 0);
  set('head', head[0] + 0.12 * low - pitch * 0.35, head[1], head[2]);
  set('jaw', -jaw, 0, 0);
  set('ears', -0.5 * bristles + (state === 'calm' ? -0.25 : 0) + 0.06 * sin(time * 3.1), 0, 0);
  for (const bone of ['crest', 'crestNeck', 'crestBack']) set(bone, -0.42 * bristles + 0.03 * sin(time * 1.9) + 0.02 * bristles * sin(time * 50), 0, 0);
  set('tail', (0.32 * bristles - 0.35) + 0.25 * stretch + 0.15 * flex, (0.18 + 0.3 * sits) * sin(time * (sits ? 9 : 2.1)), 0);
  set('tailEnd', 0.28 + 0.2 * sin(time * 1.7), (0.25 + 0.3 * sits) * sin(time * (sits ? 9 : 2.1) - 0.9), 0);
  const phases = { FR: 0, FL: lerp(0.5, 0.14, bound), HR: lerp(0.5, 0.52, bound), HL: lerp(0, 0.66, bound) };
  for (const side of ['R', 'L']) {
    const flail = state === 'swept' ? 0.8 * sin(time * 13 + (side === 'R' ? 0 : 2)) : 0;
    const a = (gait + phases[`F${side}`]) * 2 * PI;
    const b = (gait + phases[`H${side}`]) * 2 * PI;
    const reach = 0.72 * strength;
    const fore = reach * sin(a) - 0.72 * low + 1.25 * stretch + flail - 0.4 * sits - pitch * 0.5 * (1 - stretch);
    const foreleg = -max(0, cos(a)) * 1.15 * strength + 1.3 * low - 0.15 * stretch + 0.1 * sits;
    set(`fore${side}`, fore, 0, (side === 'R' ? 1 : -1) * 0.1 * low);
    set(`foreleg${side}`, foreleg, 0, 0);
    set(`forepaw${side}`, (-fore - foreleg - pitch) * (1 - stretch) * 0.8 - 0.7 * stretch - 0.6 * max(0, cos(a)) * strength, 0, 0);
    const hind = reach * sin(b) + 0.55 * low - 1.2 * stretch - flail + 1.0 * sits;
    const shin = -max(0, cos(b)) * 0.8 * strength - 0.85 * low + 0.35 * stretch - 1.25 * sits;
    set(`hind${side}`, hind, 0, (side === 'R' ? 1 : -1) * 0.22 * sits);
    set(`shin${side}`, shin, 0, 0);
    set(`hindpaw${side}`, (-hind - shin - pitch) * (1 - stretch) * 0.85 - 0.5 * stretch, 0, 0);
  }
}

// ---- The lantern ghost ----
const CLOAK = '#66639c';
const CLOAKS = ['#66639c', '#5e5b92', '#6e6ba6', '#57578c'];
const STRIPS = 8; // all the way round
const thread = { burns: true, matter: 'plain' };
const GHOST_BONES = {
  body: [null, 0, 1.42, 0], veil: ['body', 0, -0.1, 0.02], wisp: ['veil', 0, -0.62, 0.05], hood: ['body', 0, 0.64, -0.02], tip: ['hood', 0, 0.0, 0], lantern: ['body', 0, 0.34, -0.3],
  ...Object.fromEntries(both((s, side) => [[`arm${side}`, ['body', s * 0.33, 0.42, -0.06]], [`cuff${side}`, [`arm${side}`, s * 0.1, -0.4, -0.05]]])),
  ...Object.fromEntries(Array.from({ length: STRIPS }, (_, i) => {
    const angle = (i - (STRIPS - 1) / 2) * 0.785;
    return [[`strip${i}`, ['body', sin(angle) * 0.42, -0.12, cos(angle) * 0.38]], [`rag${i}`, [`strip${i}`, 0, -0.5, 0.05]]];
  }).flat()),
};
function ghostParts() {
  return [
    part('body', 'ghost-mantle-back', O, O, 1, CLOAK, { ...thread, limb: 'mantle', core: true }),
    ...both((s, side) => [
      part('body', sided('ghost-mantle-side', s), O, O, 1, CLOAKS[1], { ...thread, limb: 'mantle', core: true }),
      part('body', sided('ghost-mantle-front', s), O, O, 1, CLOAKS[2], { ...thread, limb: 'mantle' }),
      part(`arm${side}`, sided('ghost-sleeve', s), O, O, 1, CLOAK, { ...thread, limb: `sleeve${side}` }),
      part(`cuff${side}`, sided('ghost-cuff', s), O, O, 1, CLOAKS[2], { ...thread, limb: `sleeve${side}` }),
      part('hood', 'glow-slit', [s * 0.078, 0.12, -0.205], [0, s * -0.25, s * -0.25], [0.085, 0.2, 0.05], EYES.ghost[0], { glow: 'eye', limb: 'hood', core: true }),
    ]),
    part('body', 'ghost-collar', O, O, 1, CLOAKS[3], { ...thread, limb: 'mantle' }),
    part('hood', 'ghost-hood', O, O, 1, CLOAKS[2], { ...thread, core: true }),
    part('hood', 'ghost-dark', [0, 0.01, 0.02], O, 0.98, '#0d1030', { ...thread, limb: 'hood', core: true }),
    // Nobody walks in it: the cloak ends in a wisp of mist.
    part('veil', 'ghost-veil', O, O, 1, CLOAKS[3], { ...thread, limb: 'hem' }),
    part('wisp', 'ghost-wisp', O, O, 1, CLOAKS[0], { ...thread, limb: 'hem' }),
    part('tip', 'ghost-tip', O, O, 1, CLOAK, { ...thread, limb: 'hood' }),
    part('lantern', 'ghost-cage', O, O, 1.15, '#c08a3a', { matter: 'plain', core: true }),
    part('lantern', 'glow-flame', O, O, 1.2, '#ffc861', { glow: 'flame', core: true }),
    ...Array.from({ length: STRIPS }, (_, i) => {
      const turn = [0, (i - (STRIPS - 1) / 2) * 0.785, 0];
      return [part(`strip${i}`, 'ghost-strip', O, turn, 1, CLOAKS[i % 4], { ...thread, limb: 'hem' }), part(`rag${i}`, 'ghost-rag', O, turn, 1, CLOAKS[(i + 1) % 4], { ...thread, limb: 'hem' })];
    }).flat(),
    ...[0, 1, 2].map((i) => part('body', 'glow-ball', O, O, 0.1, '#ffd27a', { glow: 'mote', limb: 'motes', mote: i })), // the lights that it throws
  ];
}
function poseGhost(c, { set, time, speed, ahead, aside, lift }) {
  const { state, share: s } = c;
  const drift = clamp(ahead / 5, -1, 1);
  const tilt = clamp(aside / 5, -1, 1);
  let arms = 0.25 + 0.1 * sin(time * 1.1); // how far they are spread
  let raise = 0;
  let hood = [-0.08, 0.1 * sin(time * 0.6), 0];
  let bend = -0.16 * drift;
  let opens = 0;
  let sag = 0;
  let shake = 0;
  if (state === 'announcing') {
    arms = lerp(0.3, 1.25, smoothstep(s, 0, 0.6));
    raise = 0.9 * smoothstep(s, 0.1, 0.9);
    hood = [0.3 * s, 0, 0];
    bend = 0.24 * s;
    opens = s;
  } else if (state === 'attacking') {
    const beat = clamp(1 - ((s * 1.7) % 0.24) / 0.24, 0, 1) * (s < 0.45 ? 1 : 0);
    arms = 0.5 - 0.3 * beat;
    raise = 1.5 * (1 - smoothstep(s, 0.45, 0.8));
    hood = [-0.25 * beat, 0, 0];
    bend = -0.3 * (1 - smoothstep(s, 0.4, 0.8));
    opens = 0.6 * (1 - s);
  } else if (state === 'resting') {
    sag = sin(s * PI);
    hood = [-0.4 * sag, 0, 0.1 * sag];
  } else if (state === 'stunned') {
    sag = 0.8 * (1 - s);
    shake = 1 - s;
    hood = [0.35, 0.5 * sin(time * 17) * shake, 0.3];
    arms = 1.1 * (1 - s);
  } else if (state === 'calm') {
    hood = [-0.35, 0, 0.3 * sin(time * 0.9)];
    arms = 0.05;
  } else if (state === 'swept') {
    shake = 1;
    arms = 1.3;
    raise = 0.5 * sin(time * 8);
  }
  lift(0.12 * sin(time * 1.55) - 0.32 * sag, bend, -0.2 * tilt + 0.12 * shake * sin(time * 21));
  set('body', 0, 0.1 * sin(time * 0.9), 0);
  set('hood', hood[0] - bend * 0.6, hood[1], hood[2]);
  set('tip', 0.12 * sin(time * 1.7) + 0.35 * drift, 0.15 * sin(time * 1.2) - 0.3 * tilt, 0);
  set('lantern', 0.12 * sin(time * 2.2) - 0.35 * drift - 0.5 * opens, 0, 0.16 * sin(time * 1.8) + 0.3 * tilt + 0.5 * shake * sin(time * 15));
  for (const [side, w] of [['R', 1], ['L', -1]]) {
    set(`arm${side}`, raise + 0.35 * drift, 0, w * (arms + 0.05 * sin(time * 1.4 + w)));
    set(`cuff${side}`, 0.35 + raise * 0.35 + 0.2 * drift, 0, w * (0.1 + 0.12 * sin(time * 1.9 + w)));
  }
  set('veil', -0.35 * drift - 0.06 + 0.06 * sin(time * 1.9), 0, 0.35 * tilt, 5);
  set('wisp', -0.55 * drift - 0.12 + 0.16 * sin(time * 1.9 - 1), 0, 0.5 * tilt + 0.12 * sin(time * 1.4), 3);
  for (let i = 0; i < STRIPS; i++) { // the hem flows behind it like weeds in a stream
    const angle = (i - (STRIPS - 1) / 2) * 0.785;
    const wave = sin(time * 2.4 - i * 0.9);
    const out = 0.05 + 0.17 * opens + 0.09 * wave + 0.4 * shake * abs(sin(time * 13 + i));
    // Outwards from its middle, and back against the way it flies
    set(`strip${i}`, -cos(angle) * out - 0.42 * drift, 0, sin(angle) * out + 0.36 * tilt, 6);
    set(`rag${i}`, -cos(angle) * (out * 0.8 + 0.16 * sin(time * 2.4 - i * 0.9 - 1.2)) - 0.5 * drift, 0, sin(angle) * out * 0.8 + 0.45 * tilt, 3.5);
  }
}

// ---- The moss giant ----
const STONE = ['#bdb9a8', '#aaa898', '#c8c3b0', '#b0ab98'];
const GREENS = ['#5f9a3c', '#74ad45', '#4c8536'];
const rock = { matter: 'mossy' };
const GIANT_BONES = {
  pelvis: [null, 0, 1.32, 0.05], chest: ['pelvis', 0, 0.62, 0], head: ['chest', 0, 0.84, -0.8], jaw: ['head', 0, -0.12, -0.12], sprout: ['chest', 0.62, 1.42, 0.3],
  ...Object.fromEntries(both((s, side) => [
    [`arm${side}`, ['chest', s * 1.16, 0.82, -0.12]], [`fore${side}`, [`arm${side}`, s * 0.16, -0.94, 0.02]], [`fist${side}`, [`fore${side}`, 0, -0.96, -0.1]],
    [`leg${side}`, ['pelvis', s * 0.48, -0.1, 0]], [`shin${side}`, [`leg${side}`, s * 0.05, -0.56, -0.04]],
  ])),
};
function giantParts() {
  // Whole stones; where: the middle of the stone
  const stone = (bone, name, [x, y, z], turn, [w, h, d], i, more = {}) => {
    const { size } = forms[`whole-${name}`];
    return { ...part(bone, `whole-${name}`, [x, y, z], turn, [w / size.x, h / size.y, d / size.z], STONE[i % 4], { ...rock, isMiddle: true, ...more }) };
  };
  const tuft = (bone, at, size, i, more = {}) => part(bone, 'leaves', at, [0, 0, i], [size, size, size], GREENS[i % 3], { ...LEAF, limb: 'moss', ...more });
  const solid = { body: true };
  return [
    stone('pelvis', 'round0', [0, 0, 0], [0, 0.4, 0], [1.35, 0.85, 1.05], 1, { ...solid, core: true, limb: 'chest' }),
    stone('pelvis', 'round1', [0, 0.42, -0.08], [0.1, 1.9, 0], [1.25, 0.62, 1.1], 3, { limb: 'chest', core: true }),
    stone('chest', 'round2', [0, 0.5, 0.05], [0.12, 0.2, 0], [2.0, 1.25, 1.35], 0, { ...solid, core: true }),
    stone('chest', 'great0', [0.05, 1.05, 0.28], [0.35, 1.45, 0.06], [1.15, 0.85, 2.05], 2, { ...solid, core: true }),
    ...both((s, side) => [
      stone('chest', 'round1', [s * 0.5, 0.42, -0.5], [0.5, s * 0.6, s * 0.12], [0.92, 0.78, 0.62], s > 0 ? 1 : 3),
      // Shoulders as wide as a barn door
      stone(`arm${side}`, 'round0', [s * 0.12, 0.08, 0.02], [0.2, s * 1.1, s * -0.3], s > 0 ? [1.22, 1.1, 1.22] : [0.98, 0.9, 1.0], s > 0 ? 2 : 0, { ...solid }),
      stone(`arm${side}`, 'slab0', [s * 0.14, -0.5, 0.02], [0, s * 0.4, s * 0.1], [0.42, 0.82, 0.52], 3),
      stone(`fore${side}`, 'round2', [s * 0.0, -0.32, -0.02], [0.1, s * 2, 0], [0.74, 0.92, 0.78], s > 0 ? 0 : 2, { limb: `arm${side}`, ...solid }),
      stone(`fist${side}`, 'round1', [0, -0.14, -0.06], [0.3, s * 0.9, 0], s > 0 ? [1.14, 0.9, 1.1] : [0.98, 0.78, 0.96], 1, { limb: `arm${side}`, ...solid }),
      ...[-1, 0, 1].map((f) => stone(`fist${side}`, `pebble${f + 1}`, [f * 0.29, -0.36, -0.36 + 0.06 * abs(f)], [0.6, f, 0], [0.32, 0.36, 0.42], f + 2, { limb: `arm${side}` })),
      stone(`leg${side}`, 'round0', [s * 0.04, -0.24, 0], [0, s, 0], [0.66, 0.74, 0.7], 2),
      stone(`shin${side}`, 'round2', [0, -0.24, 0.02], [0, s * 0.5, 0], [0.62, 0.62, 0.66], 0, { limb: `leg${side}` }),
      stone(`shin${side}`, 'flat0', [s * 0.03, -0.53, -0.14], [0, s * 0.2, 0], [0.8, 0.3, 0.98], 1, { limb: `leg${side}`, ...solid }),
      part('head', 'glow-ball', [s * 0.2, 0.06, -0.4], [0, 0, s * 0.25], [0.2, 0.1, 0.1], EYES.giant[0], { glow: 'eye', core: true }),
      part(`arm${side}`, 'glow-spiral', s > 0 ? [0.34, 0.08, -0.6] : [-0.26, 0.04, -0.5], [0.05, s * -0.45, s * 0.8], s > 0 ? [1.3, 1.3, 1] : [0.8, 0.8, 1], '#7dffc4', { glow: 'sign' }),
      tuft(`arm${side}`, [s * 0.15, 0.62, 0.05], 0.72, s > 0 ? 0 : 1),
      tuft(`arm${side}`, [s * 0.5, 0.42, 0.12], 0.56, s > 0 ? 1 : 2),
      tuft(`fore${side}`, [s * 0.24, 0.12, 0.1], 0.42, 0),
      part(`fore${side}`, 'giant-vine', [s * 0.33, 0.1, -0.12], [0, s, 0], [1, 1, 1], '#5b8d3a', { ...LEAF, leaf: false, matter: 'plain', limb: 'moss' }),
      part('chest', 'giant-vine', [s * 0.42, 0.16, -0.74], [0, s * 2, 0], [1.2, 0.9, 1.2], '#6a9c3f', { ...LEAF, leaf: false, matter: 'plain', limb: 'moss' }),
    ]),
    stone('head', 'round1', [0, 0.05, 0], [0.12, 0.1, 0], [0.92, 0.66, 0.82], 2, { core: true }),
    stone('head', 'flat0', [0, 0.25, -0.27], [0.34, 1.5, 0], [0.66, 0.2, 1.06], 1, { limb: 'head' }), // its brow
    stone('jaw', 'flat0', [0, -0.12, -0.1], [0.1, 1.6, 0], [0.56, 0.24, 0.74], 3, { limb: 'head' }),
    tuft('head', [0, 0.42, 0.02], 0.72, 1), tuft('head', [0.3, 0.32, 0.1], 0.5, 0), tuft('head', [-0.3, 0.32, 0.1], 0.5, 2),
    // A beard of moss, horns of old roots, and moss around its hips
    tuft('jaw', [0, -0.3, -0.36], 0.56, 1), tuft('jaw', [0.24, -0.22, -0.28], 0.46, 0), tuft('jaw', [-0.24, -0.22, -0.28], 0.46, 2), tuft('jaw', [0.03, -0.58, -0.32], 0.42, 0), tuft('jaw', [-0.02, -0.8, -0.28], 0.28, 1),
    ...both((s) => [
      part('head', 'giant-sprout', [s * 0.3, 0.26, -0.05], [-0.25, 0, s * -0.95], 0.8, '#7a5a42', { ...wood, limb: 'horns' }),
      part('head', 'giant-sprout', [s * 0.62, 0.46, -0.1], [0.3, 0, s * 0.15], 0.5, '#8a6a4c', { ...wood, limb: 'horns' }),
      tuft('pelvis', [s * 0.34, -0.02, -0.46], 0.6, s > 0 ? 0 : 1), tuft('pelvis', [s * 0.62, 0.02, 0.05], 0.62, 2),
      tuft('chest', [s * 0.62, 0.86, -0.52], 0.62, s > 0 ? 1 : 0),
      tuft(`fist${s > 0 ? 'R' : 'L'}`, [s * 0.1, 0.2, 0.12], 0.52, 1),
      tuft(`shin${s > 0 ? 'R' : 'L'}`, [s * 0.08, 0.0, -0.3], 0.4, 0),
    ]),
    tuft('pelvis', [0, 0.02, -0.55], 0.52, 2), tuft('pelvis', [0, 0, 0.5], 0.66, 1),
    tuft('chest', [-0.55, 1.5, 0.3], 0.95, 0), tuft('chest', [0.05, 1.62, 0.55], 0.9, 1), tuft('chest', [0.55, 1.45, 0.7], 0.75, 2), tuft('chest', [-0.2, 1.2, 0.95], 0.7, 2),
    part('chest', 'frond', [-0.62, 1.62, 0.1], O, [0.9, 0.5, 0.9], '#7cb84a', { ...LEAF, limb: 'moss' }),
    // A young tree that has grown on its shoulder
    part('sprout', 'giant-sprout', O, O, 1.05, '#7a5238', { ...wood }),
    part('sprout', 'leaves', [0.05, 0.98, 0], O, [0.78, 0.78, 0.78], '#f0a4bd', { ...LEAF, limb: 'sprout' }), part('sprout', 'leaves', [-0.24, 0.76, 0.1], O, [0.56, 0.56, 0.56], '#f6bfd0', { ...LEAF, limb: 'sprout' }), part('sprout', 'leaves', [0.3, 0.72, -0.08], O, [0.52, 0.52, 0.52], '#e88aac', { ...LEAF, limb: 'sprout' }),
    ...[[-0.32, 1.34, -0.24, 1.1], [-0.12, 1.4, -0.3, 0.75], [-0.5, 1.26, -0.2, 0.7]].map(([x, y, z, size]) => part('chest', 'giant-mushroom', [x, y, z], [-0.25, x * 9, 0.1], size, '#e2604a', { matter: 'plain', limb: 'moss' })),
  ];
}
function poseGiant(c, { set, time, gait, speed, lift }) {
  const { state, share: s, lost } = c;
  const walks = clamp(speed / 1.6, 0, 1);
  const step = sin(gait * 2 * PI);
  let armX = [0.12 + 0.34 * step * walks, 0.12 - 0.34 * step * walks];
  let foreX = [0.28, 0.28];
  let out = 0.14;
  let chest = -0.2 + 0.03 * sin(time * 1.1); // it stoops
  let head = [0.04 * sin(time * 0.9), 0.16 * sin(time * 0.45), 0];
  let down = 0;
  let jaw = 0;
  let pace; // how quickly the body follows
  if (state === 'announcing') {
    const up = smoothstep(s, 0.04, 0.72);
    const shiver = 0.025 * sin(time * 34) * smoothstep(s, 0.6, 1);
    armX = [2.75 * up + shiver, 2.75 * up - shiver];
    foreX = [0.55 * up + 0.2, 0.55 * up + 0.2];
    chest = 0.3 * up;
    out = 0.14 - 0.1 * up;
    head = [0.12 * up, 0, 0];
    jaw = 0.4 * up;
    pace = 9;
  } else if (state === 'attacking') {
    const back = smoothstep(s, 0.42, 0.95);
    armX = [lerp(0.95, 0.12, back), lerp(0.95, 0.12, back)];
    foreX = [lerp(0.1, 0.28, back), lerp(0.1, 0.28, back)];
    chest = lerp(-0.85, -0.2, back);
    down = 0.42 * (1 - back);
    head = [0.5 * (1 - back), 0, 0];
    jaw = 0.35 * (1 - back);
    pace = s < 0.2 ? 26 : 6;
  } else if (state === 'resting') {
    chest = -0.32 + 0.09 * sin(time * 4.5); // it breathes heavily
    down = 0.12;
  } else if (state === 'stunned' || state === 'swept') {
    const w = state === 'swept' ? 1 : 1 - s;
    chest = 0.22 * w;
    armX = [-0.35 * w, 0.5 * w];
    out = 0.14 + 0.5 * w;
    head = [0.2 * w, 0.3 * sin(time * 9) * w, 0.12];
    down = 0.1 * w;
  } else if (state === 'calm') {
    const sleeps = smoothstep(s, 0, 0.2) * (1 - smoothstep(s, 0.88, 1));
    chest = -0.42 * sleeps + 0.03 * sin(time * 1.3);
    down = 0.5 * sleeps;
    armX = [0.55 * sleeps, 0.55 * sleeps];
    head = [-0.4 * sleeps, 0, 0.14 * sleeps];
    pace = 3;
  }
  const kneels = lost.has('legL') || lost.has('legR') ? 1 : 0;
  down = max(down, kneels * 0.55);
  const lean = kneels ? (lost.has('legL') ? 0.16 : -0.16) : 0; // to the side where nothing holds it
  lift(-down + 0.07 * walks * abs(cos(gait * 2 * PI)), 0, 0.075 * step * walks + lean, pace);
  set('pelvis', 0, 0.1 * step * walks, 0, pace);
  set('chest', chest, -0.16 * step * walks, -0.05 * step * walks, pace);
  set('head', head[0] - chest * 0.45, head[1], head[2], pace);
  set('jaw', -jaw, 0, 0, pace);
  set('sprout', 0.05 * sin(time * 1.4) + 0.12 * chest, 0, 0.06 * sin(time * 1.1), 3); // it comes a little later
  for (const [i, side, w] of [[0, 'R', 1], [1, 'L', -1]]) {
    set(`arm${side}`, armX[i], 0, w * out, pace);
    set(`fore${side}`, foreX[i], 0, -w * out * 0.4, pace);
    set(`fist${side}`, 0.12, 0, 0, pace);
    const swing = -step * w * walks;
    const bent = down * 1.25;
    set(`leg${side}`, 0.42 * swing + bent, 0, w * 0.08, pace);
    set(`shin${side}`, -max(0, cos(gait * 2 * PI) * w) * 0.5 * walks - bent * 1.35, 0, 0, pace);
  }
}

const vecOf = ([x, y, z]) => vec(x, y, z);
const GAIT = { wolf: 0.42, ghost: 0, giant: 0.34, knight: 0.5 }; // steps of all legs for each metre
const HEAVY = { wolf: 15, ghost: 8, giant: 7, knight: 10 }; // how quickly the body follows the pose; a heavy one is slower
export const PLANS = {
  wolf: { bones: WOLF_BONES, parts: wolfParts(), pose: poseWolf, middle: 0.95 },
  ghost: { bones: GHOST_BONES, parts: ghostParts(), pose: poseGhost, middle: 1.5 },
  giant: { bones: GIANT_BONES, parts: giantParts(), pose: poseGiant, middle: 2.1 },
  knight: { bones: KNIGHT_BONES, parts: knightParts(part, EYES.knight[0]), pose: poseKnight, middle: 1.35 },
};

// The bodies of the kinds that a region brings, see groups.js. plan: { bones, parts, pose, middle, gait, heavy, eyes },
// or { make: (creature) → a body of its own }. asleep: how it is seen while it sleeps.
const ASLEEP = { wolf: { state: 'announcing', sunk: 0.45, keep: (p) => !p.glow }, ghost: { keep: (p) => p.bone === 'lantern' }, giant: {}, knight: {} };
export function addPlan(kind, plan, asleep = {}) {
  PLANS[kind] = { middle: 1, ...plan };
  ASLEEP[kind] = asleep;
  GAIT[kind] = plan.gait ?? 0.4;
  HEAVY[kind] = plan.heavy ?? 10;
  EYES[kind] = plan.eyes ?? EYES.giant;
}
export const asleepOf = (kind) => ASLEEP[kind];
export const hasParts = (kind) => Boolean(PLANS[kind]?.parts);

const matrix = new THREE.Matrix4();
const place = vec(0, 0, 0);
const spin = new THREE.Quaternion();
const angle = new THREE.Euler();
const one = vec(1, 1, 1);

// The body of one creature, see creatures.js. structure is what spells and the physics know of it.
export function createBody(creature) {
  const plan = PLANS[creature.kind];
  if (plan.make) return plan.make(creature);
  const root = { y: 0, pitch: 0, roll: 0, world: new THREE.Matrix4(), spin: new THREE.Quaternion() };
  const bones = Object.fromEntries(Object.entries(plan.bones).map(([name, [parent, x, y, z]]) => [name, { parent, at: vec(x, y, z), home: vec(x, y, z), now: [0, 0, 0], world: new THREE.Matrix4(), spin: new THREE.Quaternion() }]));
  const last = creature.at.clone();
  const speeds = vec(0, 0, 0); // how fast it is seen to move, softly
  let time = random() * 20;
  let gait = random();
  let isPosed = false;

  const pieces = plan.parts.map((spec) => {
    const { bone, shape, at, turn, size, color, limb, glow, core = false, mote, isMiddle, body = false, ...more } = spec;
    const form = forms[shape];
    const own = vecOf(size);
    const scale = form ? form.size.clone().multiply(own) : own.clone();
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
    const middle = form && !isMiddle ? form.position.clone().multiply(own).applyQuaternion(rotation) : vec(0, 0, 0);
    const piece = createPiece({ ...more, shape, position: vecOf(at).add(middle), rotation: angle.setFromQuaternion(rotation), scale, color,
      moves: true, lives: body ? null : { part: 'creature' } }); // without a body in the physics while it is whole
    Object.assign(piece, { bone, limb, glow, core, mote, local: piece.position.clone(), localTurn: rotation, full: piece.scale.clone(), base: piece.color.clone(), blend: null, isCounted: false });
    return piece;
  });
  const limbs = Object.groupBy(pieces, (p) => p.limb);
  const structure = { kind: 'creature', center: creature.at.clone(), pieces, site: {} };

  const tools = {
    time: 0, gait: 0, speed: 0, ahead: 0, aside: 0,
    set(name, x, y, z, pace = HEAVY[creature.kind]) {
      const { now } = bones[name];
      const share = isPosed ? 1 - Math.exp(-tools.dt * pace) : 1;
      now[0] += (x - now[0]) * share;
      now[1] += (y - now[1]) * share;
      now[2] += (z - now[2]) * share;
    },
    // A bone leaves its place by so much, for what gathers, stretches or swirls
    shift(name, x, y, z, pace = HEAVY[creature.kind]) {
      const { at, home } = bones[name];
      const share = isPosed ? 1 - Math.exp(-tools.dt * pace) : 1;
      at.x += (home.x + x - at.x) * share;
      at.y += (home.y + y - at.y) * share;
      at.z += (home.z + z - at.z) * share;
    },
    lift(y, pitch, roll, pace = HEAVY[creature.kind]) {
      const share = isPosed ? 1 - Math.exp(-tools.dt * pace) : 1;
      root.y += (y - root.y) * share;
      root.pitch += (pitch - root.pitch) * share;
      root.roll += (roll - root.roll) * share;
    },
  };

  function pose(dt) {
    const { at, up, facing } = creature;
    place.subVectors(at, last);
    last.copy(at);
    if (dt > 0) speeds.lerp(place.divideScalar(dt).setY(0).clampLength(0, 16), 1 - Math.exp(-dt * 10));
    const [sinF, cosF] = [sin(facing), cos(facing)];
    const speed = speeds.length();
    gait += speed * dt * GAIT[creature.kind];
    const slow = creature.kind === 'wolf' ? 1 / (1 + speed * 0.09) : 1; // longer steps when it is fast
    gait -= speed * dt * GAIT[creature.kind] * (1 - slow);
    Object.assign(tools, { dt, time, gait, speed, ahead: -speeds.x * sinF - speeds.z * cosF, aside: speeds.x * cosF - speeds.z * sinF });
    plan.pose(creature, tools);
    isPosed = true;
    root.spin.setFromEuler(angle.set(root.pitch, facing, root.roll, 'YXZ'));
    angle.order = 'XYZ';
    // It turns about its middle, not about its feet.
    const middle = plan.middle;
    place.set(0, middle, 0).applyQuaternion(root.spin);
    root.world.compose(vec(at.x - place.x, at.y + up + root.y + middle - place.y, at.z - place.z), root.spin, one);
    for (const bone of Object.values(bones)) {
      spin.setFromEuler(angle.set(...bone.now));
      const parent = bone.parent ? bones[bone.parent] : root;
      bone.world.multiplyMatrices(parent.world, matrix.compose(bone.at, spin, one));
      bone.spin.multiplyQuaternions(parent.spin, spin);
    }
  }

  // How bright and how large the lights in it are: eyes, heart, lantern
  const glowing = new THREE.Color();
  function shine(piece) {
    const { announce, state, life, full, kind } = creature;
    const calm = state === 'calm' ? 0.35 : 1;
    const hurt = 0.45 + 0.55 * (life / full);
    let power = 1.7 * calm;
    let size = 1;
    glowing.set(EYES[kind][0]);
    if (piece.glow === 'eye') {
      power = (1.6 + 2.6 * announce) * calm;
      size = (1 + 0.75 * announce) * (state === 'calm' || state === 'stunned' ? 0.45 : 1);
      glowing.lerp(place2.set(EYES[kind][1]), announce);
    } else {
      const beat = 0.5 + 0.5 * sin(time * (3 + 9 * announce));
      glowing.copy(piece.base);
      if (piece.glow === 'heart') { power = (1.1 + 0.35 * beat + 1.6 * announce) * hurt; size = 0.92 + 0.1 * beat + 0.2 * announce; }
      else if (piece.glow === 'flame') { power = (1.7 + 0.25 * beat + 2 * announce) * hurt * (creature.isBrittle ? 0.4 : 1); size = (1 + 0.85 * announce + 0.06 * sin(time * 17)) * (0.6 + 0.4 * hurt); }
      else if (piece.glow === 'sign') power = 0.75 + 0.2 * beat + 2.2 * announce;
      else if (piece.glow === 'mote') { power = 1.9; size = creature.state === 'attacking' && creature.age > piece.mote * 0.24 ? 0.01 : 1 + 1.2 * announce; }
    }
    piece.color.copy(glowing).multiplyScalar(power);
    piece.scale.copy(piece.full).multiplyScalar(size);
  }
  const place2 = new THREE.Color();

  function followBone(piece, dt) {
    const bone = bones[piece.bone];
    if (piece.mote !== undefined) { // they circle round its lantern, and further out before they are thrown
      const a = time * (1.4 + creature.announce * 5) + piece.mote * 2.094;
      const r = 0.72 - 0.25 * creature.announce;
      piece.position.set(sin(a) * r, 0.12 + 0.16 * sin(a * 1.7 + piece.mote), cos(a) * r).applyMatrix4(bone.world);
    } else piece.position.copy(piece.local).applyMatrix4(bone.world);
    piece.rotation.multiplyQuaternions(bone.spin, piece.localTurn);
    const { blend } = piece;
    if (blend) {
      blend.age += dt;
      const t = smoothstep(blend.age, blend.delay, blend.delay + blend.time);
      const share = blend.isAway ? 1 - t : t;
      piece.position.lerpVectors(blend.position, piece.position, share);
      piece.position.y += sin(share * PI) * blend.arc;
      piece.rotation.slerpQuaternions(blend.rotation, spin.copy(piece.rotation), share);
      if (!piece.glow) piece.scale.copy(piece.full).multiplyScalar(lerp(blend.scale, 1, share) + 0.001);
      if (!blend.isAway && blend.age > blend.delay + blend.time) piece.blend = null;
    }
    piece.changed = true;
  }

  const isWhole = (piece) => piece.state === 'solid' && piece.crackIn === null;
  const middleOf = () => creature.at.clone().setY(creature.at.y + creature.up + plan.middle * 0.9);
  const flying = (piece, from, force) => piece.position.clone().sub(from).normalize().multiplyScalar(force * (0.5 + random() * 0.7)).add(vec(0, force * 0.35 * random(), 0));

  // One piece comes off. A light goes out, everything else falls.
  function takeOff(piece, velocity, onLight) {
    piece.isCounted = true;
    piece.blend = null;
    if (piece.glow) {
      onLight?.(piece);
      piece.state = 'gone';
      piece.scale.setScalar(0.001);
      piece.changed = true;
    } else loosen(piece, velocity);
  }

  const body = {
    creature,
    structure,
    pieces,
    onLight: null, // (piece) for a light that goes out
    middleOf,
    bones,

    update(dt) {
      if (creature.isStill) return;
      time += dt;
      pose(dt);
      structure.center.copy(creature.at);
      for (const piece of pieces) {
        if (!isWhole(piece)) continue;
        if (piece.glow && !piece.thawed) shine(piece);
        followBone(piece, dt);
      }
    },

    // Its pieces come out of the ground, or back from where they lie.
    gather({ fromGround = false, time: seconds = 0.8 } = {}) {
      for (const piece of pieces) {
        if (isGone(piece) || (!fromGround && piece.isCounted) || piece.charred && piece.leaf) continue;
        const spread = 1.1 * (creature.kind === 'giant' ? 1.5 : 0.8);
        const from = fromGround ? creature.at.clone().add(vec((random() - 0.5) * 2 * spread, -0.5, (random() - 0.5) * 2 * spread)) : piece.position.clone();
        const high = clamp((piece.local.y + (plan.bones[piece.bone][2] ?? 0)) / 2, 0, 1);
        piece.blend = { position: from, rotation: fromGround ? new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, 0)) : piece.rotation.clone(),
          scale: fromGround ? 0 : 1, age: 0, delay: random() * 0.2 + (fromGround ? 0.3 * high : 0), time: seconds * (0.7 + random() * 0.3), arc: fromGround ? 0.5 : 0.25, isAway: false };
        Object.assign(piece, { state: 'solid', part: null, delay: 0 });
        piece.velocity.set(0, 0, 0);
      }
      isPosed = false;
      last.copy(creature.at);
    },
    // Back into the ground
    sink(seconds) {
      for (const piece of pieces) {
        if (piece.state !== 'solid') continue;
        const to = creature.at.clone().add(vec((random() - 0.5) * 1.6, -0.6, (random() - 0.5) * 1.6));
        piece.blend = { position: to, rotation: piece.rotation.clone(), scale: 0, age: 0, delay: random() * 0.3, time: seconds * 0.7, arc: 0.3, isAway: true };
      }
    },

    // The pieces nearest to a point come off, but none that hold the others together.
    breakNear(point, count, force) {
      const near = pieces.filter((p) => p.state === 'solid' && !p.core && p.mote === undefined).sort((a, b) => a.position.distanceToSquared(point) - b.position.distanceToSquared(point));
      for (const piece of near.slice(0, Math.round(count))) takeOff(piece, flying(piece, middleOf(), force), body.onLight);
    },
    burn(point, reach) {
      for (const piece of pieces) if (piece.burns && piece.position.distanceTo(point) < reach) ignite(piece);
    },
    // The fire on it dies down.
    putOut() { for (const piece of pieces) if (piece.burning > 0.3) piece.burning = 0.3; },

    // The parts of a limb fall off together, as an arm does that was cut.
    dropLimb(limb, velocity) {
      const whole = limbs[limb]?.filter((p) => p.state === 'solid') ?? [];
      for (const piece of whole) if (piece.glow || piece.leaf) takeOff(piece, velocity, body.onLight);
      const rest = whole.filter((p) => p.state === 'solid');
      for (const piece of rest) piece.isCounted = true;
      if (rest.length > 0) join(rest, { velocity });
    },

    // Limbs that have lost half of their pieces, and how many pieces are newly gone that nobody has counted.
    countLosses() {
      let gone = 0;
      for (const piece of pieces) {
        if (piece.isCounted || piece.state === 'solid' || piece.state === 'held' || piece.state === 'joined') continue;
        piece.isCounted = true;
        gone += 1;
      }
      const lost = Object.keys(limbs).filter((limb) => !creature.lost.has(limb) && limbs[limb].filter((p) => p.isCounted).length > limbs[limb].length * 0.5);
      return { gone: gone / pieces.length, lost };
    },

    // Its end. direction: a giant topples over, as a tower does; else all flies apart.
    fallApart({ from = middleOf(), force = 4, direction = null, plane = null, push = null } = {}) {
      const whole = pieces.filter((p) => (p.state === 'solid' || p.state === 'joined') && p.crackIn === null);
      for (const piece of whole) if (piece.glow) takeOff(piece, STILL, body.onLight);
      const rest = whole.filter((p) => !isGone(p));
      if (direction) {
        for (const piece of rest) if (piece.leaf || piece.limb === 'moss') takeOff(piece, flying(piece, from, 2));
        const heavy = rest.filter((p) => p.state !== 'loose');
        for (const piece of heavy) piece.isCounted = true;
        if (heavy.length > 0) join(heavy, { direction });
        return;
      }
      if (plane) { // cut in two: what is above slides off in one piece
        const above = rest.filter((p) => plane.height(p.position) > 0 && !p.leaf);
        for (const piece of above) piece.isCounted = true;
        if (above.length > 0 && above.length < rest.length) join(above, { velocity: push.clone().multiplyScalar(1.4).setY(1.8) });
        for (const piece of rest) if (piece.state === 'solid') takeOff(piece, flying(piece, from, 1.4));
        return;
      }
      for (const piece of rest) takeOff(piece, flying(piece, from, force));
    },

    // What lies about is not needed for ever: it crumbles. Returns whether nothing is left.
    crumble() {
      let left = 0;
      for (const piece of pieces) {
        if (isGone(piece) || piece.scale.x <= 0.001) continue;
        if (piece.state !== 'joined') piece.isBursting = true;
        left += 1;
      }
      return left === 0;
    },
  };
  return body;
}
const STILL = vec(0, 0, 0);
