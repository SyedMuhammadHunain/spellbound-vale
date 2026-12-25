// The shadow knight: empty black armour with purple fire in it, a great sword, a shield and a worn cloak.
// Its shapes (made with the tools of creature-forms.js), its pieces and how it moves. It looks along -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, sin, cos, abs, max } = Math;
const { lerp, smoothstep, clamp } = THREE.MathUtils;

const IRON = ['#3d3856', '#332f49', '#474163', '#2d2942'];
const TRIM = [3.8, 3.5, 4.6]; // times the colour of the iron: pale violet edges
const CLOTH = ['#5a2a66', '#48215a'];
const BLADE = '#8b88a8';
export const FIRE = '#a65cff';

// ---- The shapes ----
export function knightForms({ add, addLeft, tube, cloth }) {
  const shade = (t, up) => lerp(0.75, 1.25, smoothstep(up, -0.9, 0.8));
  // A piece of armour as a faceted tube, with a pale rim at both ends
  const plate = (name, places, { sides = 8, rim = [0.09, 0.91], more = [] } = {}) => add(name, mergeGeometries([
    tube(places, { sides, steps: 4, rough: 0.02, paint: (t, up) => (t < rim[0] || t > rim[1] ? TRIM : shade(t, up)) }), ...more,
  ]), { isFlat: true });
  // A curved plate round the body. rows: [y, wide, deep] from the top; angle PI is in front, 0 behind.
  const shell = (name, rows, from, to, { paint, isSeen, across = 10, down = 8 } = {}) => add(name, cloth((u, v) => {
    const angle = lerp(from, to, u);
    const n = Math.min(rows.length - 2, Math.floor(v * (rows.length - 1)));
    const share = v * (rows.length - 1) - n;
    const [y, wide, deep] = rows[n].map((value, i) => lerp(value, rows[n + 1][i], share));
    return [sin(angle) * wide, y, cos(angle) * deep];
  }, across, down, { inside: 0.3, paint: paint ?? ((u, v) => (v < 0.1 || v > 0.9 || u < 0.07 || u > 0.93 ? TRIM : 1.25 - 0.5 * v)), isSeen }), { isFlat: true });

  // The breastplate has a long opening in it, through which the fire is seen.
  const chestRows = [[0.5, 0.2, 0.13], [0.38, 0.37, 0.24], [0.2, 0.32, 0.23], [0.0, 0.22, 0.18], [-0.08, 0.2, 0.17]];
  shell('knight-breast', chestRows, PI - 1.65, PI + 1.65, { across: 16, down: 14, isSeen: (u, v) => abs(u - 0.5) * 2 > 0.3 * max(0, 1 - abs(v - 0.45) / 0.3) });
  shell('knight-back', chestRows, -1.5, 1.5, {});
  shell('knight-collar', [[0.66, 0.15, 0.14], [0.56, 0.17, 0.16], [0.46, 0.29, 0.22]], 0, 2 * PI, { across: 14, down: 4 });
  shell('knight-belt', [[0.07, 0.23, 0.19], [-0.06, 0.25, 0.21]], 0, 2 * PI, { across: 12, down: 3 });
  shell('knight-fauld', [[0, 0.25, 0.21], [-0.18, 0.31, 0.26], [-0.36, 0.33, 0.29]], PI - 1.8, PI - 0.55, { across: 6, down: 5 });
  addLeft('knight-fauld');
  shell('knight-rear', [[0, 0.25, 0.21], [-0.2, 0.31, 0.27], [-0.34, 0.32, 0.29]], -1.3, 1.3, { across: 8, down: 5 });
  add('knight-tabard', cloth((u, v) => [(u - 0.5) * (0.26 + 0.08 * v), -0.75 * v * (1 - 0.14 * abs(sin(u * PI * 3))), -0.05 * v - 0.025 * sin(u * PI * 3) * v], 6, 8, {
    inside: 0.7, paint: (u, v) => (abs(u - 0.5) > 0.4 ? [2.4, 2, 2.6] : 1.2 - 0.45 * v) }));

  // The helm: closed, with a long pointed face, and a crest like a crescent that sweeps back
  plate('knight-helm', [[0, 0.0, 0, 0.14, 0.15], [0, 0.11, 0, 0.175, 0.18], [0, 0.24, 0.01, 0.15, 0.165], [0, 0.34, 0.03, 0.02, 0.03]], { rim: [0.07, 2] });
  plate('knight-face', [[0, 0.13, -0.15, 0.13, 0.03], [0, 0.02, -0.19, 0.09, 0.06], [0, -0.09, -0.19, 0.012, 0.015]], { sides: 6, rim: [0.12, 2] });
  plate('knight-crest', [[0, 0.24, -0.15, 0.028, 0.03], [0, 0.42, -0.06, 0.028, 0.08], [0, 0.5, 0.15, 0.022, 0.085], [0, 0.45, 0.36, 0.012, 0.05], [0, 0.33, 0.48, 0.002, 0.004]], { sides: 6, rim: [-1, 0.72] });
  plate('knight-horn', [[0.13, 0.15, -0.02, 0.045], [0.25, 0.25, 0.03, 0.033], [0.3, 0.41, 0.11, 0.003]], { sides: 5, rim: [-1, 0.6] });
  addLeft('knight-horn');

  // Large shoulders with a point that turns up, and a second plate below
  shell('knight-pauldron', [[0.19, 0.02, 0.02], [0.14, 0.17, 0.17], [0.02, 0.25, 0.23], [-0.09, 0.26, 0.24]], 0, 2 * PI, { across: 12, down: 6, paint: (u, v) => (v > 0.84 ? TRIM : 1.4 - 0.5 * v) });
  shell('knight-lame', [[0.02, 0.19, 0.18], [-0.12, 0.2, 0.19]], 0, 2 * PI, { across: 12, down: 3 });
  plate('knight-spike', [[0.08, 0.1, 0, 0.06], [0.2, 0.2, 0.02, 0.04], [0.25, 0.37, 0.04, 0.003]], { sides: 5, rim: [-1, 0.55] });
  addLeft('knight-spike');

  plate('knight-upper', [[0, -0.07, 0, 0.085], [0, -0.22, 0, 0.1], [0, -0.34, 0, 0.078]]);
  plate('knight-elbow', [[0, 0.02, 0.0, 0.082], [0, -0.01, 0.07, 0.07], [0, -0.02, 0.18, 0.003]], { sides: 6, rim: [-1, 0.6] });
  plate('knight-vambrace', [[0, -0.06, 0, 0.075], [0, -0.2, 0, 0.09], [0, -0.33, 0, 0.11]]);
  plate('knight-gauntlet', [[0, 0.03, 0, 0.085, 0.085], [0, -0.07, -0.01, 0.09, 0.09], [0, -0.15, -0.03, 0.05, 0.06]], { sides: 6, rim: [0.12, 2] });
  plate('knight-thigh', [[0, -0.05, 0, 0.12], [0, -0.25, 0, 0.125], [0, -0.45, 0, 0.09]]);
  plate('knight-knee', [[0, 0.01, -0.06, 0.1, 0.11], [0, 0.03, -0.13, 0.075, 0.08], [0, 0.09, -0.21, 0.003]], { sides: 6, rim: [-1, 0.62] });
  plate('knight-greave', [[0, -0.05, 0, 0.09], [0, -0.17, 0.01, 0.12], [0, -0.45, 0, 0.085]]);
  plate('knight-boot', [[0, 0.09, 0.04, 0.09, 0.09], [0, -0.01, -0.02, 0.11, 0.09], [0, -0.035, -0.16, 0.085, 0.055], [0, -0.06, -0.33, 0.006, 0.006]], { sides: 6, rim: [0.1, 2] });

  // The cloak: three breadths from the shoulders, and their torn ends
  const breadth = (name, [top, low], wide, torn) => add(name, cloth((u, v) => {
    const fold = 0.035 * sin(u * PI * 4) * (0.3 + v);
    const long = torn ? low * (0.55 + 0.3 * abs(sin(u * PI * 3.3 + 1)) + 0.15 * u) : low;
    return [(u - 0.5) * wide * (1 + 0.25 * v), -top - long * v, fold + 0.05 * v * v];
  }, 8, 7, { inside: 0.6, paint: (u, v) => (torn && v > 0.8 ? [1.6, 1.2, 2] : lerp(1.25, 0.8, v)), isSeen: torn ? (u, v) => !(v > 0.45 && v < 0.65 && u > 0.3 && u < 0.45) : undefined }));
  breadth('knight-cloak', [0, 0.78], 0.25, false);
  breadth('knight-rags', [0, 0.72], 0.31, true);

  // The great sword, its point along -z, with a line of fire down the middle
  const metal = (t) => [lerp(1, 1.35, t), lerp(1, 1.3, t), lerp(1, 1.5, t)];
  add('knight-blade', tube([[0, 0, -0.14, 0.022, 0.075], [0, 0, -0.3, 0.02, 0.062], [0, 0, -1.3, 0.016, 0.078], [0, 0, -1.68, 0.002, 0.003]], { sides: 4, steps: 4, rough: 0, paint: (t, up) => metal(t).map((v) => v * (up > 0.5 || up < -0.5 ? 1.5 : 1)) }), { isFlat: true });
  plate('knight-guard', [[0, -0.2, -0.17, 0.003], [0, -0.13, -0.11, 0.035, 0.03], [0, 0, -0.11, 0.05, 0.05], [0, 0.13, -0.11, 0.035, 0.03], [0, 0.2, -0.17, 0.003]], { sides: 6, rim: [0.2, 0.8] });
  plate('knight-grip', [[0, 0, -0.12, 0.032], [0, 0, 0.17, 0.028], [0, 0, 0.21, 0.055], [0, 0, 0.26, 0.012]], { sides: 6, rim: [2, 0.6] });
  add('glow-knight-rune', mergeGeometries([-1, 1].map((s) => tube([[s * 0.022, 0, -0.24, 0.004, 0.012], [s * 0.022, 0, -0.7, 0.004, 0.017], [s * 0.02, 0, -1.25, 0.003, 0.004]], { sides: 4, steps: 3, rough: 0 }))));

  // Half of the shield: it curves round, and ends in a point. u from the middle outwards.
  const half = (name, side) => add(name, cloth((u, v) => {
    const across = side > 0 ? 1 - u : u; // so that its outer side is in front
    const x = side * across * 0.43 * (v < 0.4 ? 1 : 1 - ((v - 0.4) / 0.6) ** 1.6 * 0.97);
    return [x, 0.55 - 1.3 * v - 0.07 * across * (v < 0.1 ? -1 : 0), x * x * 0.75];
  }, 6, 14, { thick: 0.04, inside: 0.55, paint: (u, v) => {
    const across = side > 0 ? 1 - u : u;
    return across > 0.82 || v < 0.07 ? TRIM : across < 0.14 ? [1.7, 1.55, 2.1] : 1.3 - 0.45 * v;
  } }), { isFlat: true });
  half('knight-shield', 1);
  half('knight-shield-left', -1);
  // Its sign: half of an eye of fire
  add('glow-knight-sign', tube([[0.006, 0.19, 0, 0.012], [0.1, 0.07, 0.008, 0.02], [0.11, -0.04, 0.009, 0.02], [0.006, -0.2, 0, 0.008]], { sides: 4, steps: 3, rough: 0 }));
  addLeft('glow-knight-sign');
}

// ---- Its pieces and bones ----
export const KNIGHT_BONES = {
  pelvis: [null, 0, 1.2, 0], torso: ['pelvis', 0, 0.2, 0], helm: ['torso', 0, 0.66, -0.01], cloak: ['torso', 0, 0.46, 0.24],
  ...Object.fromEntries([1, -1].flatMap((s) => {
    const side = s > 0 ? 'R' : 'L';
    return [
      [`shoulder${side}`, ['torso', s * 0.43, 0.38, 0]], [`elbow${side}`, [`shoulder${side}`, s * 0.03, -0.39, 0]], [`hand${side}`, [`elbow${side}`, 0, -0.39, 0]],
      [`hip${side}`, ['pelvis', s * 0.15, -0.08, 0]], [`knee${side}`, [`hip${side}`, s * 0.02, -0.52, 0]], [`foot${side}`, [`knee${side}`, 0, -0.51, 0]],
      [`rags${side}`, ['cloak', s * 0.2, -0.76, 0.06]],
    ];
  })),
  ragsM: ['cloak', 0, -0.76, 0.08],
  sword: ['handR', 0, -0.08, -0.02], guard: ['handL', -0.04, -0.02, -0.16],
};

// part, sided and both come from creature-shapes.js; eye is the colour of its eyes.
export function knightParts(part, eye) {
  const O = [0, 0, 0];
  const iron = (n) => IRON[n % 4];
  const armour = (bone, shape, n, more = {}, at = O, size = 1) => part(bone, shape, at, O, size, iron(n), { matter: 'plain', limb: 'plate', ...more });
  const flame = (bone, at, size, more = {}) => part(bone, 'glow-flame', at, O, size, FIRE, { glow: 'flame', isMiddle: true, core: true, limb: 'fire', ...more });
  const worn = { matter: 'plain', burns: true, limb: 'cloak' };
  const steel = { matter: 'plain', core: true, limb: 'sword' };
  return [
    armour('torso', 'knight-breast', 0, { core: true, body: true }), armour('torso', 'knight-back', 1, { core: true, body: true }),
    armour('torso', 'knight-collar', 2),
    armour('pelvis', 'knight-belt', 3, { core: true, body: true }), armour('pelvis', 'knight-rear', 1),
    part('pelvis', 'knight-tabard', [0, -0.03, -0.24], O, 1, CLOTH[0], worn),
    // The fire inside: behind the opening, in the neck, and between the plates
    part('torso', 'glow-stone', [0, 0.2, -0.05], O, [0.2, 0.42, 0.14], FIRE, { glow: 'heart', isMiddle: true, core: true, limb: 'fire' }),
    flame('torso', [0, 0.73, 0.02], [1.3, 1.1, 1.3]), flame('pelvis', [0, 0.12, 0], [1.1, 0.7, 1.1]),
    armour('helm', 'knight-helm', 2, { core: true }), armour('helm', 'knight-face', 0, { core: true }), armour('helm', 'knight-crest', 1),
    ...[1, -1].flatMap((s) => {
      const side = s > 0 ? 'R' : 'L';
      const own = (name) => (s > 0 ? name : `${name}-left`);
      return [
        armour('helm', own('knight-horn'), 3),
        part('helm', 'glow-slit', [s * 0.068, 0.125, -0.19], [0, s * -0.35, s * 0.3], [0.1, 0.085, 0.07], eye, { glow: 'eye', core: true, limb: 'fire' }),
        armour(`shoulder${side}`, 'knight-pauldron', 0, {}, [s * 0.05, 0.02, 0]), armour(`shoulder${side}`, 'knight-lame', 1, {}, [s * 0.06, -0.09, 0]),
        armour(`shoulder${side}`, own('knight-spike'), 2, {}, [s * 0.1, 0.02, 0]),
        armour(`shoulder${side}`, 'knight-upper', 3), flame(`elbow${side}`, [0, 0, 0], 0.55),
        armour(`elbow${side}`, 'knight-elbow', 2), armour(`elbow${side}`, 'knight-vambrace', 0),
        armour(`hand${side}`, 'knight-gauntlet', 1),
        armour(`hip${side}`, 'knight-thigh', 3), part(`hip${side}`, own('knight-fauld'), [s * 0.02, 0.06, 0], O, 1, iron(1), { matter: 'plain', limb: 'plate' }),
        flame(`knee${side}`, [0, 0, 0], 0.65), armour(`knee${side}`, 'knight-knee', 2), armour(`knee${side}`, 'knight-greave', 0),
        armour(`foot${side}`, 'knight-boot', 1, { body: true }),
        part('cloak', 'knight-cloak', [s * 0.21, 0, 0], O, 1, CLOTH[1], worn), part(`rags${side}`, 'knight-rags', O, O, 1, CLOTH[1], worn),
      ];
    }),
    part('cloak', 'knight-cloak', [0, 0, 0.02], O, 1, CLOTH[0], worn), part('ragsM', 'knight-rags', [0, 0, 0.02], O, 1, CLOTH[0], worn),
    // and on his back, so that he is seen in the dark from there too
    ...[1, -1].map((s) => part('cloak', s > 0 ? 'glow-knight-sign' : 'glow-knight-sign-left', [0, -0.3, 0.075], O, [1.15, 1.15, 1], FIRE, { glow: 'sign', isMiddle: false, limb: 'cloak' })),
    part('sword', 'knight-blade', O, O, 1, BLADE, steel), part('sword', 'knight-guard', O, O, 1, iron(2), steel), part('sword', 'knight-grip', O, O, 1, iron(3), steel),
    part('sword', 'glow-knight-rune', O, O, 1, FIRE, { glow: 'sign', core: true, limb: 'sword' }),
    ...[1, -1].flatMap((s) => [
      armour('guard', s > 0 ? 'knight-shield' : 'knight-shield-left', s > 0 ? 0 : 2, { core: true, limb: 'shield' }),
      part('guard', s > 0 ? 'glow-knight-sign' : 'glow-knight-sign-left', [0, 0, -0.03], O, 1, FIRE, { glow: 'sign', core: true, limb: 'shield' }),
    ]),
  ];
}

// ---- How it moves. About x: forwards and up; about y: to its left ----
const REST = { // [x, y, z] of a bone, where nothing else is said. sword and guard: see below.
  torso: [-0.05, 0, 0], helm: [0, 0, 0], shoulderR: [0.3, 0, 0.14], elbowR: [0.45, 0, 0], shoulderL: [0.45, 0, -0.06], elbowL: [1.05, 0, 0.18],
  swordAt: [-0.6, 0.1], // where the sword points: up or down, and to the side
  down: 0, lean: 0, legR: [0.04, -0.06], legL: [-0.04, -0.06], spread: 0.07,
};
export function poseKnight(c, { set, time, gait, speed, lift }) {
  const { state, share: s, move } = c;
  const walks = clamp(speed / 2.2, 0, 1);
  const step = sin(gait * 2 * PI);
  const pose = { ...REST, helm: [0.03 * sin(time * 0.8), 0.14 * sin(time * 0.5), 0] };
  let pace; // how quickly the body follows
  if (state === 'announcing' && move === 'cut') { // the sword is drawn back, far out to the right
    const t = smoothstep(s, 0, 0.6);
    Object.assign(pose, { torso: [0.05, -0.85 * t, 0], helm: [0, 0.75 * t, 0], shoulderR: [-0.1 * t, -0.3 * t, 0.14 + 1.25 * t], elbowR: [0.45, 0, 0.15 * t],
      swordAt: [lerp(-0.6, 0.25, t), -2.1 * t], down: 0.1 * t, legR: [0.04 - 0.35 * t, -0.06 - 0.2 * t], legL: [-0.04 + 0.35 * t, -0.06 - 0.3 * t], pace: 9 });
    pose.shoulderR[2] += 0.02 * sin(time * 36) * s;
  } else if (state === 'attacking' && move === 'cut') { // across, from right to left
    const t = smoothstep(s, 0.22, 0.52);
    Object.assign(pose, { torso: [-0.2, lerp(-0.85, 0.95, t), 0], helm: [0, lerp(0.75, -0.6, t), 0], shoulderR: [lerp(0.5, 1.3, t), 0, lerp(1.3, -0.15, t)], elbowR: [0.2, 0, 0],
      swordAt: [lerp(0.1, -0.1, t) - 0.2, lerp(-2.1, 1.25, t)], down: 0.12, legR: [0.25, -0.4], legL: [-0.25, -0.2] });
    pace = 22;
  } else if (state === 'announcing') { // the sword is lowered, its point near the ground, and he crouches
    const t = smoothstep(s, 0, 0.6);
    Object.assign(pose, { torso: [-0.3 * t, -0.35 * t, 0], helm: [0.25 * t, 0.3 * t, 0], shoulderR: [lerp(0.3, -0.55, t), 0, 0.3], elbowR: [lerp(0.45, 0.9, t), 0, 0],
      swordAt: [lerp(-0.6, -0.55, t), 0.15 * t], down: 0.26 * t, legR: [0.04 - 0.3 * t, -0.06 - 0.5 * t], legL: [-0.04 + 0.7 * t, -0.06 - 0.7 * t], pace: 9 });
    pose.shoulderR[0] += 0.025 * sin(time * 36) * s;
  } else if (state === 'attacking') { // he lunges, and the arm goes out straight
    const t = smoothstep(s, 0.22, 0.45);
    Object.assign(pose, { torso: [lerp(-0.3, -0.35, t), lerp(-0.35, 0.5, t), 0], helm: [0.3, -0.35 * t, 0], shoulderR: [lerp(-0.55, 1.7, t), 0, lerp(0.3, -0.05, t)],
      elbowR: [lerp(0.9, 0.05, t), 0, 0], swordAt: [lerp(-0.55, -0.02, t), 0], down: 0.3, legR: [-0.55, -0.15], legL: [0.85, -0.9] });
    pace = 24;
  } else if (state === 'resting') { // the sword has run into the ground, and he pulls it out
    const t = 1 - smoothstep(s, 0.45, 0.85);
    Object.assign(pose, { torso: [-0.05 - 0.3 * t, 0.15 * t, 0], shoulderR: [0.3 + 0.4 * t, 0, 0.14], swordAt: [-0.6 - 0.25 * t, 0.1], down: 0.16 * t, legL: [0.3 * t, -0.06 - 0.35 * t] });
  } else if (state === 'stunned' || state === 'swept') {
    const w = state === 'swept' ? 1 : 1 - s;
    Object.assign(pose, { torso: [0.3 * w, 0.2 * sin(time * 8) * w, 0.08 * w], helm: [0.3 * w, 0.4 * sin(time * 11) * w, 0.2 * w], shoulderR: [0.3 - 0.4 * w, 0, 0.14 + 0.7 * w],
      shoulderL: [0.45 - 0.6 * w, 0, -0.06 - 0.7 * w], swordAt: [-0.6 - 0.4 * w, -0.5 * w], down: 0.1 * w });
  } else if (state === 'calm') { // he kneels, both hands on his sword
    const t = smoothstep(s, 0, 0.18) * (1 - smoothstep(s, 0.88, 1));
    Object.assign(pose, { torso: [-0.3 * t, 0, 0], helm: [-0.5 * t, 0, 0], shoulderR: [0.3 + 0.55 * t, 0, 0.14 - 0.3 * t], elbowR: [0.45 + 0.25 * t, 0, 0],
      swordAt: [lerp(-0.6, -1.5, t), 0.1], down: 0.52 * t, legR: [0.04 + 1.45 * t, -0.06 - 1.45 * t], legL: [-0.04 - 0.1 * t, -0.06 - 1.4 * t], pace: 4 });
  } else if (state === 'lifted' || state === 'thrown') {
    Object.assign(pose, { torso: [0.25, 0, 0.1 * sin(time * 5)], helm: [-0.3, 0.3 * sin(time * 4), 0], shoulderR: [0.4 * sin(time * 7), 0, 0.9], shoulderL: [0.4 * sin(time * 7 + 2), 0, -0.9],
      legR: [0.4 + 0.3 * sin(time * 6), -0.8], legL: [-0.1 + 0.3 * sin(time * 6 + 2), -0.5] });
  }
  pace ??= pose.pace;
  const stride = walks * (state === 'roaming' || state === 'resting' ? 1 : 0.3);
  lift(-pose.down + 0.05 * stride * abs(cos(gait * 2 * PI)), 0, 0.04 * step * stride, pace);
  set('pelvis', 0, 0.08 * step * stride, 0, pace);
  const [torso, shoulder, elbow] = [pose.torso, pose.shoulderR, pose.elbowR];
  set('torso', torso[0] + 0.015 * sin(time * 1.4), torso[1], torso[2], pace);
  set('helm', ...pose.helm, pace);
  set('shoulderR', ...shoulder, pace);
  set('elbowR', ...elbow, pace);
  set('handR', 0, 0, 0, pace);
  // The sword points where the pose says, however the arm is bent.
  set('sword', pose.swordAt[0] - torso[0] - shoulder[0] - elbow[0], pose.swordAt[1] - torso[1] - shoulder[1], -shoulder[2] - elbow[2], pace);
  const broken = c.shield <= 0;
  const [arm, fore] = broken && state !== 'calm' ? [[0.15 - 0.2 * step * stride, 0, -0.14], [0.35, 0, 0]] : [pose.shoulderL, pose.elbowL];
  set('shoulderL', ...arm, pace);
  set('elbowL', ...fore, pace);
  set('handL', 0, 0, 0, pace);
  // The shield stands upright and before him.
  set('guard', -torso[0] - arm[0] - fore[0], -torso[1] * 0.6, -arm[2] - fore[2], pace);
  for (const [side, w, leg] of [['R', 1, pose.legR], ['L', -1, pose.legL]]) {
    const swing = step * w * stride;
    const bend = -max(0, cos(gait * 2 * PI) * w) * 0.8 * stride;
    set(`hip${side}`, leg[0] + 0.42 * swing, 0, w * pose.spread, pace);
    set(`knee${side}`, leg[1] + bend, 0, 0, pace);
    set(`foot${side}`, -leg[0] - leg[1] - 0.42 * swing - bend, 0, -w * pose.spread, pace);
  }
  // The cloak hangs, and flies out behind him when he moves fast or strikes.
  const flies = 0.45 * walks + (state === 'attacking' ? 0.5 : 0);
  set('cloak', -0.06 - flies - 0.5 * torso[0] + 0.04 * sin(time * 1.7), 0.08 * sin(time * 1.1) - 0.3 * torso[1], 0, 4);
  for (const [i, name] of ['ragsR', 'ragsM', 'ragsL'].entries()) set(name, -0.4 * flies - 0.04 + 0.1 * sin(time * 2.3 + i * 1.7), 0, 0.05 * sin(time * 1.9 + i), 3);
}
