// The two kinds on the path to the dragon's mountain (SPEC-dragons.md): ember lizards, which run and spit a slow
// spark, and rock kites, bat-like, which dive. Their groups sleep on the path. The content of the region:
//
//   const creatures = createDragonCreatures(kit);     // in build(kit)
//   return { update(dt) { creatures.update(dt); }, dispose() { creatures.dispose(); } };
import * as THREE from 'three';
import { join, lump, mirrored, shade, sheet, tube } from './form-tools.js';
import { addForm, createGroups, part, registerKind } from './groups.js';

export const MOST_AWAKE = 6;
export const DRAGON_GROUPS = [
  { x: 117, z: 212, r: 17, wakes: 11, kinds: ['ember-lizard', 'ember-lizard', 'ember-lizard'] },
  { x: 121, z: 248, r: 18, wakes: 12, kinds: ['rock-kite', 'rock-kite', 'rock-kite'] },
  { x: 126, z: 284, r: 18, wakes: 12, kinds: ['ember-lizard', 'ember-lizard', 'rock-kite', 'rock-kite', 'ember-lizard'] },
];

const O = [0, 0, 0];
const { sin, cos, PI, max, abs } = Math;
const { smoothstep, lerp } = THREE.MathUtils;
const sides = (make) => [1, -1].flatMap((s) => make(s, s > 0 ? 'R' : 'L'));
const sided = (name, s) => (s > 0 ? name : `${name}-left`);
const both = (name, geometry) => {
  const other = mirrored(geometry); // before addForm, which resizes the geometry it is given
  addForm(name, geometry);
  addForm(`${name}-left`, other);
};

// ---- Forms of the ember lizard. All look along -z. ----
function lizardForms() {
  addForm('lizard-body', shade(join(
    tube([[0, 0.02, -0.5], [0, 0.07, -0.25], [0, 0.06, 0.12], [0, 0.01, 0.48]], [0.15, 0.27, 0.24, 0.13], { sides: 9, flat: 0.72 }),
    tube([[0, 0.1, -0.42], [0, 0.2, -0.22], [0, 0.19, 0.1], [0, 0.11, 0.42]], [0.05, 0.11, 0.1, 0.04], { sides: 6, flat: 0.6 }),
  ), 0.75, 1.15));
  addForm('lizard-belly', shade(tube([[0, -0.06, -0.48], [0, -0.09, -0.2], [0, -0.09, 0.15], [0, -0.05, 0.44]], [0.1, 0.2, 0.18, 0.08], { sides: 7, flat: 0.55 }), 0.8, 1.1));
  addForm('lizard-head', shade(join(
    tube([[0, 0, 0.06], [0, 0.04, -0.14], [0, 0.0, -0.34], [0, -0.01, -0.5]], [0.14, 0.18, 0.1, 0.05], { sides: 8, flat: 0.62 }),
    ...[1, -1].map((s) => tube([[s * 0.11, 0.08, -0.14], [s * 0.15, 0.17, 0.02], [s * 0.17, 0.2, 0.22]], [0.055, 0.035, 0.004], { sides: 5 })),
    ...[1, -1].map((s) => lump([s * 0.115, 0.075, -0.17], 0.065, { squash: [0.8, 0.7, 1.2] })),
  ), 0.8, 1.15));
  addForm('lizard-jaw', shade(tube([[0, 0, 0], [0, -0.035, -0.22], [0, -0.02, -0.43]], [0.11, 0.085, 0.025], { sides: 7, flat: 0.45 }), 0.75, 1));
  addForm('lizard-frill', shade(join(...[-2, -1, 1, 2].map((i) => sheet([[0, 0, 0], [sin(i * 0.5 - 0.22) * 0.34, cos(i * 0.5 - 0.22) * 0.28, 0.12], [sin(i * 0.5) * 0.46, cos(i * 0.5) * 0.4, 0.2], [sin(i * 0.5 + 0.22) * 0.34, cos(i * 0.5 + 0.22) * 0.28, 0.12]]))), 0.65, 1.2));
  // a glowing plate of the ridge: a curved blade
  addForm('glow-ember-plate', sheet([[0, -0.03, -0.09], [0, 0.11, 0.01], [0, 0.17, 0.11], [0, 0.04, 0.1], [0, -0.03, 0.08]]), { isFlat: true });
  both('lizard-arm', shade(join(
    tube([[0, 0.02, 0], [0.17, -0.02, 0.02], [0.24, -0.22, -0.05]], [0.11, 0.075, 0.05], { sides: 6 }),
    lump([0.04, 0.0, 0], 0.13, { squash: [1, 0.8, 1.1] }),
  ), 0.7, 1.1));
  both('lizard-foot', shade(join(
    lump([0, 0, -0.04], 0.075, { squash: [1.1, 0.55, 1.2] }),
    ...[-0.5, 0, 0.5].map((a) => tube([[sin(a) * 0.05, 0, -0.08], [sin(a) * 0.13, -0.005, -0.17], [sin(a) * 0.15, -0.04, -0.21]], [0.028, 0.02, 0.003], { sides: 5 })),
  ), 0.8, 1.2));
  addForm('lizard-tail', shade(join(
    tube([[0, 0, -0.04], [0, -0.03, 0.22], [0, -0.05, 0.46]], [0.13, 0.09, 0.055], { sides: 7, flat: 0.8 }),
    sheet([[0, 0.07, 0.05], [0, 0.2, 0.2], [0, 0.03, 0.28]]),
  ), 0.75, 1.1));
  addForm('lizard-tail-end', shade(tube([[0, 0, -0.03], [0, 0.0, 0.2], [0, 0.07, 0.38], [0, 0.17, 0.48]], [0.058, 0.038, 0.022, 0.006], { sides: 6 }), 0.8, 1.1));
  addForm('glow-ember-flame', join(lump(O, 0.07, { squash: [0.8, 1.2, 0.8], isHard: true }), tube([[0, 0.04, 0], [0, 0.17, 0.05]], [0.045, 0.002], { sides: 5 })));
  addForm('glow-lizard-eye', lump(O, 1, { squash: [0.5, 0.75, 1] }));
}

const HIDE = ['#d4563a', '#b84236', '#ea7040']; // warm enough to be seen on its shadow side
const wood = { burns: false, matter: 'plain' };
const PLATE = '#ff8a24';
function lizardParts() {
  return [
    part('body', 'lizard-body', O, O, 1, HIDE[0], { ...wood, core: true }),
    part('body', 'lizard-belly', O, O, 1, '#f2b866', { ...wood, core: true }),
    part('body', 'glow-ember-flame', [0, -0.07, -0.47], [PI / 2, 0, 0], [1.3, 0.9, 1.1], '#ffb040', { glow: 'heart', core: true }), // the throat
    ...[-0.24, -0.06, 0.12, 0.3].map((z, i) => part('body', 'glow-ember-plate', [0, 0.26 - abs(i - 1.3) * 0.035, z], [-0.1, 0, i % 2 ? 0.1 : -0.1], 1.15 - abs(i - 1.3) * 0.18, PLATE, { glow: 'sign', limb: 'ridge' })),
    part('head', 'lizard-head', O, O, 1, HIDE[0], { ...wood, core: true }),
    part('jaw', 'lizard-jaw', O, O, 1, '#e59a55', { ...wood, limb: 'head', core: true }),
    part('frill', 'lizard-frill', O, O, 1, '#e8692f', { ...wood, limb: 'frill', leaf: true }),
    ...sides((s, side) => [
      part('head', 'glow-lizard-eye', [s * 0.158, 0.09, -0.19], [0, s * -0.5, 0], 0.05, '#ffe070', { glow: 'eye', core: true }),
      part(`arm${side}`, sided('lizard-arm', s), O, O, 1, HIDE[2], { ...wood, limb: `legF${side}` }),
      part(`hand${side}`, sided('lizard-foot', s), O, O, 1.1, HIDE[1], { ...wood, limb: `legF${side}` }),
      part(`leg${side}`, sided('lizard-arm', s), O, O, 1.12, HIDE[0], { ...wood, limb: `legH${side}` }),
      part(`foot${side}`, sided('lizard-foot', s), O, O, 1.2, HIDE[1], { ...wood, limb: `legH${side}` }),
    ]),
    part('tail', 'lizard-tail', O, O, 1, HIDE[0], { ...wood, limb: 'tail' }),
    part('tail', 'glow-ember-plate', [0, 0.1, 0.18], O, 0.8, PLATE, { glow: 'sign', limb: 'ridge' }),
    part('tailEnd', 'lizard-tail-end', O, O, 1, HIDE[1], { ...wood, limb: 'tail' }),
    part('tailEnd', 'glow-ember-flame', [0, 0.2, 0.5], [0.5, 0, 0], 1.1, '#ffa030', { glow: 'flame', limb: 'tail' }),
  ];
}
const LIZARD_BONES = {
  body: [null, 0, 0.42, 0], head: ['body', 0, 0.09, -0.52], jaw: ['head', 0, -0.055, -0.03], frill: ['head', 0, 0.01, 0.02], tail: ['body', 0, 0.02, 0.46], tailEnd: ['tail', 0, -0.05, 0.44],
  ...Object.fromEntries(sides((s, side) => [
    [`arm${side}`, ['body', s * 0.18, -0.04, -0.27]], [`hand${side}`, [`arm${side}`, s * 0.245, -0.3, -0.06]],
    [`leg${side}`, ['body', s * 0.18, -0.04, 0.3]], [`foot${side}`, [`leg${side}`, s * 0.27, -0.31, -0.05]],
  ])),
};

function poseLizard(c, { set, shift, lift, time, gait, speed }) {
  const { state, share } = c;
  const run = smoothstep(speed, 0.2, 2.5);
  const spits = state === 'announcing' ? share : state === 'attacking' ? 1 - share : 0;
  const hurt = state === 'stunned' || state === 'calm';
  const wave = sin(gait * 2 * PI);
  lift(state === 'calm' ? -0.2 : 0.02 * run * abs(wave) - 0.03 * spits, state === 'announcing' ? 0.16 * share : 0, hurt ? 0.12 * sin(time * 6) : 0);
  set('body', 0, 0.12 * wave * run, 0);
  set('head', state === 'announcing' ? 0.5 * share : state === 'attacking' ? lerp(-0.2, 0.3, share) : hurt ? -0.35 : 0.08 * sin(time * 1.7), -0.14 * wave * run + 0.2 * sin(time * 0.8) * (1 - run), 0);
  set('jaw', -(0.1 + 0.75 * (state === 'attacking' ? 1 - share : spits * spits)), 0, 0);
  set('frill', 0, 0, 0);
  shift('frill', 0, 0, -0.04 * spits);
  set('tail', 0.12 + 0.45 * spits, 0.35 * sin(gait * 2 * PI - 1) * run + 0.25 * sin(time * 1.3), 0);
  set('tailEnd', 0.15 + 0.5 * spits, 0.5 * sin(gait * 2 * PI - 2) * run + 0.35 * sin(time * 1.3 - 1), 0);
  for (const [s, side] of [[1, 'R'], [-1, 'L']]) {
    const step = sin(gait * 2 * PI + (s > 0 ? 0 : PI)) * run;
    set(`arm${side}`, 0.6 * step, 0, state === 'calm' ? s * 0.5 : 0);
    set(`hand${side}`, -0.6 * step + 0.3 * max(0, step), 0, state === 'calm' ? -s * 0.5 : 0);
    set(`leg${side}`, -0.6 * step, 0, state === 'calm' ? s * 0.5 : 0);
    set(`foot${side}`, 0.6 * step, 0, state === 'calm' ? -s * 0.5 : 0);
  }
}

// ---- Forms of the rock kite ----
function kiteForms() {
  addForm('kite-body', shade(join(
    lump([0, 0, -0.02], 0.24, { squash: [0.9, 0.9, 1.35], bumps: 0.12, seed: 4, isHard: true }),
    lump([0, 0.1, -0.12], 0.19, { squash: [1.15, 0.85, 1], bumps: 0.2, seed: 9, detail: 0, isHard: true }),
  ), 0.65, 1.2));
  addForm('kite-head', shade(join(
    lump(O, 0.17, { squash: [1, 0.92, 1], bumps: 0.08, seed: 2, isHard: true }),
    tube([[0, 0.0, -0.12], [0, -0.02, -0.25], [0, -0.11, -0.3]], [0.085, 0.045, 0.004], { sides: 5, isHard: true }),
    ...[1, -1].map((s) => tube([[s * 0.07, 0.1, -0.1], [s * 0.15, 0.07, -0.05]], [0.05, 0.02], { sides: 5, isHard: true })),
  ), 0.7, 1.15));
  both('kite-ear', shade(join(sheet([[0, 0, 0], [0.04, 0.2, 0.04], [0.17, 0.36, 0.1], [0.15, 0.12, 0.05], [0.09, 0, 0.02]]), tube([[0, 0, 0], [0.17, 0.36, 0.1]], [0.025, 0.004], { sides: 4 })), 0.75, 1.25));
  // the wing: an arm bone, fingers, and a skin between them with a scalloped edge
  both('kite-wing', shade(join(
    tube([[0, 0, 0], [0.3, 0.08, -0.13], [0.55, 0.05, -0.08]], [0.065, 0.045, 0.032], { sides: 5, isHard: true }),
    sheet([[0.28, 0.05, -0.08], [0.55, 0.05, -0.08], [0.55, 0.0, 0.42], [0.42, 0.01, 0.27], [0.28, 0.0, 0.4], [0.16, 0.01, 0.24], [0.0, -0.02, 0.3], [0, 0, 0], [0.3, 0.07, -0.11]]),
  ), 0.8, 1.15));
  both('kite-tip', shade(join(
    tube([[0, 0, 0], [0.34, 0.03, -0.02], [0.72, -0.02, 0.14]], [0.035, 0.02, 0.003], { sides: 5 }),
    tube([[0, 0, 0], [0.46, 0, 0.32]], [0.02, 0.003], { sides: 4 }),
    sheet([[0, 0, 0], [0.34, 0.03, -0.02], [0.72, -0.02, 0.14], [0.52, -0.01, 0.17], [0.46, 0, 0.32], [0.27, 0, 0.23], [0.13, -0.01, 0.46], [0, -0.01, 0.42]]),
    tube([[0.02, 0.03, -0.02], [0.0, 0.14, -0.1]], [0.025, 0.002], { sides: 4 }), // its thumb claw
  ), 0.8, 1.15));
  addForm('kite-tail', shade(join(
    tube([[0, 0, -0.03], [0, -0.02, 0.28], [0, 0.0, 0.52]], [0.09, 0.04, 0.012], { sides: 5, isHard: true }),
    sheet([[0, 0, 0.42], [0.14, 0.0, 0.58], [0, 0.0, 0.74], [-0.14, 0, 0.58]]),
  ), 0.7, 1.1));
  addForm('kite-talon', shade(join(tube([[0, 0, 0], [0, -0.13, 0.02]], [0.04, 0.028], { sides: 5 }), ...[-0.5, 0, 0.5].map((a) => tube([[0, -0.13, 0.02], [sin(a) * 0.07, -0.2, -0.05], [sin(a) * 0.08, -0.26, 0.0]], [0.024, 0.016, 0.002], { sides: 4 }))), 0.8, 1.2));
  addForm('glow-kite-crystal', tube([[0, -0.02, 0], [0, 0.07, 0.04], [0, 0.2, 0.14]], [0.04, 0.045, 0.002], { sides: 5, isHard: true }));
}

const STONE = ['#8f86ad', '#776d98', '#a298ba'];
const rock = { matter: 'plain' };
function kiteParts() {
  return [
    part('body', 'kite-body', O, O, 1, STONE[0], { ...rock, core: true }),
    part('body', 'glow-kite-crystal', [0, 0.16, -0.06], [0.3, 0, 0], 1.2, '#6fe8ff', { glow: 'heart', core: true }),
    part('body', 'glow-kite-crystal', [0.07, 0.14, 0.09], [0.6, 0, -0.45], 0.75, '#6fe8ff', { glow: 'sign', limb: 'crest' }),
    part('body', 'glow-kite-crystal', [-0.07, 0.14, 0.09], [0.6, 0, 0.45], 0.75, '#6fe8ff', { glow: 'sign', limb: 'crest' }),
    part('head', 'kite-head', O, O, 1, STONE[2], { ...rock, core: true }),
    ...sides((s, side) => [
      part('head', sided('kite-ear', s), [s * 0.07, 0.11, 0.02], O, 1, '#c97586', { ...rock, limb: 'ears', leaf: true }),
      part('head', 'glow-lizard-eye', [s * 0.1, 0.035, -0.135], [0, s * -0.65, s * 0.3], 0.042, '#ffd060', { glow: 'eye', core: true }),
      part(`wing${side}`, sided('kite-wing', s), O, O, 1, '#b5698a', { ...rock, limb: `wing${side}` }),
      part(`tip${side}`, sided('kite-tip', s), O, O, 1, '#a85c86', { ...rock, limb: `wing${side}` }),
      part('body', 'kite-talon', [s * 0.1, -0.17, 0.1], O, 1, STONE[1], { ...rock, limb: 'talons' }),
    ]),
    part('tail', 'kite-tail', O, O, 1, STONE[1], { ...rock, limb: 'tail' }),
  ];
}
const KITE_BONES = {
  body: [null, 0, 0.5, 0], head: ['body', 0, 0.13, -0.34], tail: ['body', 0, 0.0, 0.27],
  ...Object.fromEntries(sides((s, side) => [[`wing${side}`, ['body', s * 0.17, 0.06, -0.08]], [`tip${side}`, [`wing${side}`, s * 0.55, 0.05, -0.08]]])),
};

function poseKite(c, { set, lift, time, speed }) {
  const { state, share } = c;
  const beat = time * (state === 'stunned' ? 3 : 7 + speed * 0.4);
  let up = 0.45 * sin(beat);
  let tip = 0.5 * sin(beat - 0.9);
  let pitch = 0;
  let sweep = 0;
  if (state === 'announcing') { // it rises and holds its wings high
    up = lerp(up, 1.15, smoothstep(share, 0, 0.6));
    tip = lerp(tip, 0.35 + 0.06 * sin(time * 40), share);
    pitch = 0.45 * share;
  } else if (state === 'attacking') { // the dive: wings swept back, nose down, then up again
    const dive = smoothstep(share, 0, 0.2) * (1 - smoothstep(share, 0.65, 1));
    up = lerp(up, 0.35, dive);
    tip = lerp(tip, -0.25, dive);
    sweep = 0.95 * dive;
    pitch = lerp(-0.75, 0.55, smoothstep(share, 0.35, 0.85));
  }
  lift(0.09 * sin(beat + 1.6), pitch, state === 'stunned' ? 0.5 * sin(time * 8) : 0.08 * sin(time * 1.9));
  set('head', -pitch * 0.6 + (state === 'announcing' ? -0.3 : 0), 0.25 * sin(time * 1.1), 0);
  set('tail', -0.15 + 0.2 * sin(beat - 1) - pitch * 0.4, 0.15 * sin(time * 1.6), 0);
  for (const [s, side] of [[1, 'R'], [-1, 'L']]) {
    set(`wing${side}`, 0, -s * sweep * 0.8, s * up, 18);
    set(`tip${side}`, 0, -s * sweep, s * tip, 18);
  }
}

// ---- What they do ----
const way = new THREE.Vector3();

const LIZARD = {
  id: 'ember-lizard', life: 70, pace: 5.5, quick: 14, turn: 4, near: 7, wide: 0.7, from: 13, half: 0.45, round: 0.8,
  attacks: {
    // a slow spark, which can be leapt from, or lifted and sent back
    spark: {
      announces: 1, lasts: 0.5, rests: 1.6, waits: [1.2, 3], life: 13, range: [3, 13],
      begin(c) { c.hasSpat = false; },
      during(c, dt, her, { bolt, look }) {
        look(dt, her.feet.x - c.at.x, her.feet.z - c.at.z);
        if (c.hasSpat || c.share < 0.3) return;
        c.hasSpat = true;
        const at = new THREE.Vector3(c.at.x - sin(c.facing) * 0.95, c.at.y + 0.6, c.at.z - cos(c.facing) * 0.95);
        bolt(at, way.copy(her.feet).setY(her.feet.y + 0.8).sub(at).setLength(6));
      },
    },
    snap: { announces: 0.8, lasts: 0.45, rests: 1.2, waits: [0.8, 2], life: 14, range: [0, 3], ahead: 1, reach: 1.3 },
  },
  answers: {
    fireball: { does: 'it drinks the fire and only shakes itself', life: 6, stuns: 0.4, breaks: 1 },
    lightning: { does: 'the ridge on its back bursts into sparks', life: 30, stuns: 1.3, breaks: 4 },
    telekinesis: { does: 'it is picked up by the middle, all legs paddling', life: 4, lifts: true, breaks: 0 },
    storm: { does: 'its embers are blown out, and it is rolled about', life: 14, each: true, drags: 7, breaks: 2.5 },
    heal: { does: 'its glow grows soft, and it curls up in the warmth', life: 0, calms: 5, breaks: 0 },
    slash: { does: 'the tail is cut off, and it turns round after it', life: 40, stuns: 0.8, breaks: 6 },
    ice: { does: 'its fire goes out, and it stands stiff and grey', life: 30, freezes: 5, breaks: 0 },
    hole: { does: 'drawn in tail first, scales flying', life: 30, each: true, drags: 9, breaks: 7 },
    ball: { does: 'a purple blow through its ember heart', life: 80, stuns: 0.8, breaks: 7 },
    flame: { does: 'the black fire burns its red one away', life: 52, burns: 7, stuns: 0.6, breaks: 5 },
  },
  shape: { bones: LIZARD_BONES, parts: null, pose: poseLizard, middle: 0.45, gait: 0.55, heavy: 16, eyes: ['#ffe070', '#fff4c0'] },
  asleep: { state: 'calm' },
};

const KITE = {
  id: 'rock-kite', life: 56, pace: 5, quick: 10, turn: 3, near: 7, wide: 0.7, from: 12, half: 0.5, floats: 2.6, falls: 9,
  attacks: {
    dive: {
      announces: 1.1, lasts: 1.3, rests: 1.4, waits: [1.4, 3.4], life: 15, range: [2.5, 12],
      begin(c, her) {
        const long = way.copy(her.feet).sub(c.at).setY(0).length();
        c.dive = { x: way.x / (long || 1), z: way.z / (long || 1), long: long + 3, from: c.up, gone: 0, hasStruck: false };
      },
      during(c, dt, her, { move, strike, look, floorAt }) {
        const d = c.dive;
        const t = smoothstep(c.share, 0, 1);
        const at = d.long * t;
        move(d.x * (at - d.gone), d.z * (at - d.gone));
        d.gone = at;
        const low = sin(PI * Math.min(1, c.share * 1.08)); // down to her and up again
        c.up = lerp(d.from, max(0.4, her.feet.y - floorAt(c.at.x, c.at.z) + 0.4), low);
        c.velocity.set(d.x, 0, d.z).multiplyScalar(d.long / 1.3);
        look(dt, d.x, d.z);
        if (d.hasStruck || c.share < 0.3 || c.share > 0.75 || Math.hypot(her.feet.x - c.at.x, her.feet.z - c.at.z) > 1.3) return;
        d.hasStruck = true;
        strike({ at: c.at.clone().setY(c.at.y + c.up - 0.4), reach: 1.4, life: 15 });
      },
    },
  },
  answers: {
    fireball: { does: 'its wing skins catch, and it flutters', life: 28, burns: 3, stuns: 0.5, breaks: 3 },
    lightning: { does: 'the crystal on its back rings and cracks, and it drops', life: 34, stuns: 1.8, breaks: 3 },
    telekinesis: { does: 'it is snatched out of the air, wings beating', life: 6, lifts: true, breaks: 0 },
    storm: { does: 'the wind turns it over and over like a torn kite', life: 18, each: true, drags: 11, breaks: 3.5 },
    heal: { does: 'it settles, folds its wings and purrs', life: 0, calms: 4.5, breaks: 0 },
    slash: { does: 'a wing is cut through', life: 38, stuns: 1.2, breaks: 6 },
    ice: { does: 'its wings freeze, and it falls like a stone', life: 16, freezes: 4, breaks: 0 },
    hole: { does: 'sucked out of the sky', life: 34, each: true, drags: 13, breaks: 8 },
    ball: { does: 'shattered to pebbles', life: 70, stuns: 0.5, breaks: 9 },
    flame: { does: 'the black fire runs along its wings', life: 48, burns: 6, stuns: 0.8, breaks: 6 },
  },
  shape: { bones: KITE_BONES, parts: null, pose: poseKite, middle: 0.5, gait: 0, heavy: 12, eyes: ['#ffd060', '#ff6a3a'] },
  asleep: { state: 'calm', sunk: 0.18 },
};

let isKnown = false;
export function registerDragonCreatures() {
  if (isKnown) return;
  isKnown = true;
  lizardForms();
  kiteForms();
  LIZARD.shape.parts = lizardParts();
  KITE.shape.parts = kiteParts();
  registerKind(LIZARD);
  registerKind(KITE);
}

// kit: of the region loader. more: what createGroups of groups.js takes besides, e.g. { onWon(group), quiet }
export function createDragonCreatures(kit, more = {}) {
  registerDragonCreatures();
  const scene = { add: (object) => kit.add(object), remove: (object) => object.removeFromParent() };
  return createGroups({ scene, combat: kit.combat, player: kit.player, structures: kit.structures, sites: kit.world?.plantSites ?? [], isTalking: kit.isTalking, groups: DRAGON_GROUPS, ...more });
}
