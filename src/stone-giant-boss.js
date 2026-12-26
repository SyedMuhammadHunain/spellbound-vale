// Orrud, the Sleeping Hill, as a boss of boss.js: his two forms, his six attacks, his plates and arms, his slow
// walk and the pose of every moment. Only rules, nothing is drawn: stone-giant-body.js draws him.
import * as THREE from 'three';
import { ANKLE, copyPose, kneelPose, mixPose, PLATE_NAMES, PLATES, POSES, solve, SPLINTER } from './stone-giant-pose.js';

export const PLACE = { x: -30, z: 395 };
export const LIFE = 4500; // about 3 to 4 minutes, see the bot's fight in the tests
const PLATE = 90; // what a plate takes; it cracks in three stages
const BEHIND_PLATE = 0.7; // share of the life of a spell that goes through a plate that holds
const WEAK = 2.2; // on the open splinter
const NEAR_PLATE = 6; // metres from its middle
const NEAR_ELBOW = 5.5;
const CUTS = 3; // until an arm comes off
export const KNEELS = 8;
const SHAKES_AFTER = 7; // seconds before he shakes again
const PACE = { 1: 2.6, 2: 3.8 }; // metres a second
const TURN = { 1: 0.45, 2: 0.7 }; // radians a second
const STEP = { 1: 2.5, 2: 1.8 }; // seconds from one step to the next
const SWING = 0.6; // share of a step in which the foot is in the air
const BOULDER_FLIES = 1.2; // seconds
const GRAVITY = 9.81;

// life: taken at once, or in a second (each: true). plate: what a plate takes. tears: stones that come off him
export const ANSWERS = {
  fireball: { does: 'his moss and trees burn, and a plate cracks a little', life: 40, plate: 26, burns: 4, tears: 2 },
  lightning: { does: 'it splits a cracked plate', life: 50, plate: 32, splits: 2, tears: 2 },
  telekinesis: { does: 'it pulls a stone out of him, or catches his boulder', life: 24, plate: 20, tears: 1 },
  storm: { does: 'moss and loose stones fly off, the cracks show, and he is slow', life: 8, plate: 3, each: true, slows: 0.45, tears: 3 },
  heal: { does: 'he stops and looks at her', life: 30, plate: 0, calms: 4 },
  slash: { does: 'it cuts plates, and the elbow behind a broken one', life: 55, plate: 46, cuts: 1, tears: 3 },
  ice: { does: 'he stands frozen, and the hit that breaks the ice counts more', life: 18, plate: 8, freezes: 5 },
  hole: { does: 'stones are sucked out of him', life: 16, plate: 12, each: true, tears: 8 },
  ball: { does: 'it bores a hole through him', life: 60, plate: 46, cuts: 1, tears: 10 },
  flame: { does: 'black fire clings to him, worst on the splinter', life: 75, plate: 24, burns: 6, tears: 2 },
};
export const REWARD = { id: 'wardensGrip', name: 'Warden\'s Grip', about: 'With 3 she lifts and throws great stones and boulders.' };

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const smooth = (t) => smoothstep(clamp(t, 0, 1), 0, 1);
const way = v();
const other = v();
const spot = v();
const sideOf = (s) => (s === 'L' ? -1 : 1);
const limbSide = (part) => (part.endsWith('L') ? 'L' : part.endsWith('R') ? 'R' : null);
const ARM = /^(upperArm|forearm|hand)/;

// ---- Where his parts are ----
function frame(b) {
  b.data.root.makeRotationY(b.facing).setPosition(b.at);
  b.data.inverse.copy(b.data.root).invert();
  b.data.solved = solve(b.data.pose, b.data.solved ?? undefined);
}
const toLocal = (b, place, out) => out.copy(place).applyMatrix4(b.data.inverse);
export const joint = (b, name, out = v()) => out.copy(b.data.solved.joints[name]).applyMatrix4(b.data.root);
export const pointOn = (b, part, place, out = v()) => out.copy(place).applyMatrix4(b.data.solved.parts[part].matrix).applyMatrix4(b.data.root);
export const splinter = (b, out = v()) => pointOn(b, SPLINTER.part, SPLINTER.at, out);
export const plateAt = (b, name, out = v()) => pointOn(b, PLATES[name].part, spot.set(...PLATES[name].at), out);

// What is new in b.data, at the first moment
export function ready(b) {
  if (b.data.pose) return b.data;
  Object.assign(b.data, {
    pose: copyPose(POSES.sleep), root: new THREE.Matrix4(), inverse: new THREE.Matrix4(), solved: null, time: 0, frame: 0, seen: {},
    plates: Object.fromEntries(PLATE_NAMES.map((name) => [name, { taken: 0, stage: 0 }])),
    lostArms: new Set(), cuts: { L: 0, R: 0 }, aim: null, kneel: 0, kneelAge: 0, onHim: 0, shaken: 0, part: null,
    step: null, stepIn: 0, planted: null, isMoving: false,
  });
  frame(b);
  return b.data;
}

const armFor = (b, want) => (b.data.lostArms.has(want) ? (want === 'L' ? 'R' : 'L') : want);
const gapTo = (b, her) => Math.hypot(her.feet.x - b.at.x, her.feet.z - b.at.z);

// How he holds himself while an attack is announced and struck
const HOLD = {
  stomp(b, pose) {
    const { side, at } = b.data.aim;
    const local = toLocal(b, at, way);
    local.setY(0).clampLength(0, 17);
    const foot = pose[`foot${side}`];
    const late = b.state === 'attacking';
    const lift = late ? 1 : smooth(b.share * 1.3);
    const down = late ? b.share ** 2 : 0;
    pose.hips[0] = lerp(pose.hips[0], -sideOf(side) * 3, lift * (1 - down));
    pose.hips[1] = lerp(pose.hips[1], 20, lift);
    foot[0] = lerp(foot[0], local.x, lift);
    foot[2] = lerp(foot[2], local.z, lift);
    foot[1] = lerp(ANKLE, 14, lift) * (1 - down) + ANKLE * down;
    pose[`knee${side}`][1] = 0.3 * lift * (1 - down);
    pose.pitch = lerp(pose.pitch, 0.32, lift);
  },
  sweep(b, pose) {
    const { side, far } = b.data.aim;
    const s = sideOf(side);
    const late = b.state === 'attacking';
    const draw = late ? 1 : smooth(b.share * 1.4);
    // From far out on its side, before him, to far over on the other
    const angle = late ? lerp(1.75, -1.15, smooth(b.share)) : 1.75;
    const hand = pose[`hand${side}`];
    hand[0] = lerp(hand[0], s * Math.sin(angle) * far, draw);
    hand[1] = lerp(hand[1], late ? 3 : 12, draw);
    hand[2] = lerp(hand[2], -Math.cos(angle) * far, draw);
    pose[`elbow${side}`] = [s, 0.6, 0.4];
    pose.hips[1] = lerp(pose.hips[1], 15.5, draw);
    pose.pitch = lerp(pose.pitch, 1.05, draw);
    pose.twist = draw * s * (late ? lerp(-0.45, 0.45, smooth(b.share)) : -0.45);
    pose.head = [0.45 * draw, 0];
  },
  boulder(b, pose) {
    const { side } = b.data.aim;
    const s = sideOf(side);
    const hand = pose[`hand${side}`];
    const late = b.state === 'attacking';
    const tear = smooth(b.share / 0.3);
    const hold = late ? 1 : smooth((b.share - 0.35) / 0.45);
    const throwIt = late ? smooth(b.share * 3) : 0;
    // Behind his shoulder, high over his head, and down to the front
    hand[0] = lerp(lerp(hand[0], s * 8, tear), s * 6, hold);
    hand[1] = lerp(lerp(hand[1], 36, tear), 52, hold) - throwIt * 32;
    hand[2] = lerp(lerp(hand[2], 9, tear), 0, hold) - throwIt * 16;
    pose[`elbow${side}`] = [s, 0, 0.5 - tear];
    pose.pitch += 0.18 * throwIt - 0.2 * hold * (1 - throwIt);
    pose.twist = s * 0.25 * hold * (1 - throwIt);
  },
  shake(b, pose) {
    const hard = b.state === 'attacking' ? 1 : 0.12 * b.share;
    pose.twist += Math.sin(b.data.time * 19) * 0.22 * hard;
    pose.roll += Math.sin(b.data.time * 23) * 0.12 * hard;
  },
  clap(b, pose) {
    const { high, far } = b.data.aim;
    const late = b.state === 'attacking';
    const spread = smooth(b.share * 1.5);
    const meet = late ? b.share ** 2 : 0;
    for (const [side, s] of [['L', -1], ['R', 1]]) {
      const hand = pose[`hand${side}`];
      hand[0] = lerp(hand[0], lerp(s * 27, s * 2.4, meet), late ? 1 : spread);
      hand[1] = lerp(hand[1], high, late ? 1 : spread);
      hand[2] = lerp(hand[2], lerp(-4, -far, meet), late ? 1 : spread);
      pose[`elbow${side}`] = [s, -0.2, 0.3];
    }
    const bent = smooth((30 - high) / 20) * (late ? 1 : spread);
    pose.hips[1] = lerp(pose.hips[1], 17, bent);
    pose.pitch = lerp(pose.pitch, 0.95, bent);
  },
  heart(b, pose) {
    const open = b.state === 'attacking' ? 1 : smooth(b.share * 2);
    for (const [side, s] of [['L', -1], ['R', 1]]) {
      const hand = pose[`hand${side}`];
      hand[0] = lerp(hand[0], s * 20, open);
      hand[1] = lerp(hand[1], 26, open);
      hand[2] = lerp(hand[2], 5, open);
    }
    pose.pitch = lerp(pose.pitch, -0.06, open);
    pose.head = [-0.25 * open, 0];
  },
};

// ---- The attacks ----
// stage: what is told what happens, for pictures (see stone-giant-body.js); null in tests of the rules.
function attacksFor(stage) {
  const tell = (what, more) => stage?.tell(what, more);
  return {
    stomp: {
      announces: 2, lasts: 0.35, life: 30,
      can: (b, her) => gapTo(b, her) < 19 && her.feet.y - b.floorAt(her.feet.x, her.feet.z) < 8,
      begin(b, her) {
        const d = ready(b);
        d.aim = { side: toLocal(b, her.feet, way).x < 0 ? 'L' : 'R', at: her.feet.clone(), isDone: false };
        d.aim.at.y = b.floorAt(her.feet.x, her.feet.z);
      },
      during(b) {
        const { aim } = b.data;
        if (b.share < 1 || aim.isDone) return;
        aim.isDone = true;
        b.data.planted?.[aim.side].copy(aim.at);
        tell('stomp', { at: aim.at });
        b.strike({ at: aim.at, reach: 6.5 });
        b.wave(aim.at.clone(), { r: 6, pace: 14, far: 24, reach: 1.1, life: 14 });
      },
      warn(b, marks) { marks.circle(b.data.aim.at, 6.5, b.state === 'attacking' ? 1 : b.share); },
    },

    sweep: {
      announces: 2, lasts: 1.2, life: 26,
      can: (b, her) => gapTo(b, her) >= 6 && gapTo(b, her) < 26 && b.data.lostArms?.size !== 2,
      begin(b, her) {
        const d = ready(b);
        const at = toLocal(b, her.feet, v());
        d.aim = { side: armFor(b, at.x < 0 ? 'L' : 'R'), far: clamp(Math.hypot(at.x, at.z), 12, 22), isDone: false };
      },
      during(b, dt, her) {
        const { aim } = b.data;
        if (aim.isDone) return;
        const elbow = joint(b, `elbow${aim.side}`, other);
        const wrist = joint(b, `wrist${aim.side}`, spot);
        for (const share of [1.2, 1, 0.6, 0.2]) {
          way.lerpVectors(elbow, wrist, share);
          if (Math.hypot(way.x - her.feet.x, way.z - her.feet.z) > 4.2 || her.feet.y > way.y + 3.4 || her.feet.y < way.y - 8) continue;
          aim.isDone = true;
          b.strike({ at: her.feet.clone(), reach: 1 });
          return;
        }
      },
      // The way of the hand over the ground
      warn(b, marks) {
        const { side, far } = b.data.aim;
        for (let i = 0; i < 5; i++) {
          const angle = lerp(1.75, -1.15, i / 4);
          way.set(sideOf(side) * Math.sin(angle) * far, 0, -Math.cos(angle) * far).applyMatrix4(b.data.root);
          way.y = b.floorAt(way.x, way.z);
          marks.circle(way.clone(), 4.2, b.share);
        }
      },
    },

    boulder: {
      announces: 2.2, lasts: BOULDER_FLIES, life: 24,
      can: (b) => b.data.lostArms?.size !== 2 && b.shots.length === 0,
      begin(b) {
        const d = ready(b);
        d.aim = { side: armFor(b, b.random() < 0.5 ? 'L' : 'R'), at: null, shot: null, from: v() };
      },
      during(b, dt, her) {
        const { aim } = b.data;
        if (aim.shot) return;
        const from = joint(b, `wrist${aim.side}`, v());
        from.y += 3;
        const to = aim.at ?? her.feet;
        const velocity = v((to.x - from.x) / BOULDER_FLIES, (to.y + 1 - from.y) / BOULDER_FLIES + GRAVITY * BOULDER_FLIES * 0.5, (to.z - from.z) / BOULDER_FLIES);
        const at = to.clone();
        aim.shot = b.shoot({
          at: from, velocity, gravity: GRAVITY, reach: 3.8, life: 24, back: 90, size: 2.6, radius: 2.6, lasts: 5, isHidden: true, isBoulder: true,
          land: () => tell('boulder lands', { at }),
        });
        tell('throws', { at: from });
      },
      // The circle is drawn while he still holds it, so that there is time to step off.
      warn(b, marks) {
        const { aim } = b.data;
        if (b.state === 'announcing' && b.share > 0.6) aim.at ??= (stage?.feet ?? b.at).clone();
        if (aim.at) marks.circle(aim.at, 3.8, 1);
      },
    },

    // Only while she is on him; then it goes before all others.
    shake: {
      announces: 1.6, lasts: 0.9, life: 22, first: true,
      can: (b) => b.data.onHim > 3 && b.data.shaken <= 0,
      begin(b) {
        ready(b).aim = { part: b.data.part, isDone: false };
        b.data.shaken = SHAKES_AFTER;
      },
      during(b) {
        const { aim } = b.data;
        if (aim.isDone || b.share < 0.4) return;
        aim.isDone = true;
        if (b.data.part !== aim.part) return; // she has got away
        const result = b.strike({ at: (stage?.feet ?? b.at).clone(), reach: 1 });
        if (result !== 'spared' && result !== 'missed') tell('thrown off', aim);
      },
      warn(b, marks) { marks.ball(pointOn(b, b.data.aim.part ?? 'chest', way.set(0, 0, 0), v()), 5, b.share); },
    },

    clap: {
      announces: 2, lasts: 0.45, life: 30,
      can: (b, her) => gapTo(b, her) < 24 && b.data.lostArms?.size === 0,
      begin(b, her) {
        const d = ready(b);
        const at = toLocal(b, her.feet, v());
        d.aim = { high: clamp(at.y + 1, 6, 40), far: clamp(Math.hypot(at.x, at.z), 12, 20), at: v(), isDone: false };
        d.aim.at.set(0, d.aim.high, -d.aim.far).applyMatrix4(d.root);
      },
      during(b, dt, her) {
        const { aim } = b.data;
        if (b.share < 0.9 || aim.isDone) return;
        aim.isDone = true;
        tell('clap', { at: aim.at });
        way.copy(her.feet).setY(her.feet.y + 0.9);
        if (way.distanceTo(aim.at) < 7.5) b.strike({ at: her.feet.clone(), reach: 1 });
      },
      warn(b, marks) { marks.ball(b.data.aim.at, 7.5, b.share); },
    },

    heart: {
      announces: 2.2, lasts: 0.6, life: 34,
      can: (b, her) => gapTo(b, her) < 42,
      begin(b) { ready(b).aim = { isDone: false }; },
      during(b, dt, her) {
        if (b.data.aim.isDone) return;
        b.data.aim.isDone = true;
        tell('heart', { at: splinter(b) });
        if (!isShielded(b, her.feet, stage?.covers ?? [])) b.strike({ at: her.feet.clone(), reach: 1 });
      },
      // three beats before it breaks out
      warn(b, marks) {
        const beat = Math.abs(Math.sin(b.share * Math.PI * 3));
        marks.ball(splinter(b), 4 + beat * 4, b.share);
        marks.cone(b.at, b.facing, 40, 2.4, b.share);
      },
    },
  };
}

// The light of his heart does not reach behind him, behind his legs, or behind what lies there.
export function isShielded(b, feet, covers) {
  const at = toLocal(b, feet, v());
  if (at.z > -2 || Math.abs(Math.atan2(at.x, -at.z)) > 1.2) return true;
  const from = splinter(b);
  const [dx, dz] = [feet.x - from.x, feet.z - from.z];
  const hides = (x, z, r) => {
    const share = ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz || 1);
    return share > 0 && share < 1 && Math.hypot(from.x + dx * share - x, from.z + dz * share - z) < r;
  };
  if (covers.some((c) => Math.hypot(feet.x - c.x, feet.z - c.z) < c.r + 3.5 && hides(c.x, c.z, c.r))) return true;
  return ['shinL', 'shinR', 'footL', 'footR'].some((part) => {
    const leg = pointOn(b, part, way.set(0, 0, 0), v());
    return hides(leg.x, leg.z, 2.6);
  });
}

// ---- The pose of this moment ----
const restOf = (b, side, out) => out.fromArray(POSES.stand[`foot${side}`]).setY(0).applyMatrix4(b.data.root);

// One foot at a time: it lifts, swings to where he is going, and comes down with all his weight.
function walk(b, dt, stage) {
  const d = b.data;
  d.planted ??= { L: restOf(b, 'L', v()).setY(b.at.y), R: restOf(b, 'R', v()).setY(b.at.y) };
  d.stepIn -= dt;
  if (!d.step && d.stepIn <= 0) {
    const far = ['L', 'R'].map((side) => ({ side, far: d.planted[side].distanceTo(restOf(b, side, other)) })).sort((x, y) => y.far - x.far)[0];
    if (far.far > 1.2) {
      const to = restOf(b, far.side, v()).addScaledVector(b.velocity, STEP[b.form] * 0.8);
      d.step = { side: far.side, from: d.planted[far.side].clone(), to, age: 0, long: STEP[b.form] * SWING };
      d.stepIn = STEP[b.form];
    }
  }
  if (!d.step) return;
  const { step } = d;
  step.age += dt;
  const t = Math.min(1, step.age / step.long);
  const at = d.planted[step.side].lerpVectors(step.from, step.to, smooth(t));
  at.y = b.floorAt(at.x, at.z) + Math.sin(Math.PI * t) * 4;
  if (t < 1) return;
  stage?.tell('step', { at: at.clone() });
  d.step = null;
}

function posed(b, dt) {
  const d = b.data;
  const wanted = copyPose(POSES.stand, d.wanted ?? (d.wanted = copyPose(POSES.stand)));
  wanted.twist = POSES.stand.twist ?? 0;
  if (d.planted) {
    for (const side of ['L', 'R']) {
      const at = toLocal(b, d.planted[side], way);
      wanted[`foot${side}`] = [at.x, ANKLE + at.y, at.z];
    }
  }
  const up = d.step ? Math.sin(Math.PI * Math.min(1, d.step.age / d.step.long)) : 0;
  wanted.hips[1] += Math.sin(d.time * 0.9) * 0.35 - up * 0.7;
  wanted.roll = d.step ? sideOf(d.step.side) * -0.04 * up : 0;
  if (b.state === 'calm') wanted.head = [0.55, 0];
  if (b.state === 'changing') {
    const t = Math.sin(Math.PI * b.share);
    wanted.pitch -= 0.35 * t;
    wanted.head = [-0.5 * t, 0];
    wanted.handL = [-24, 30, 2];
    wanted.handR = [24, 30, 2];
  }
  if ((b.state === 'announcing' || b.state === 'attacking') && d.aim && HOLD[b.attack]) HOLD[b.attack](b, wanted);
  if (d.kneel) {
    const t = smooth(d.kneelAge / 1.4) * (1 - smooth((d.kneelAge - (KNEELS - 1.6)) / 1.6));
    mixPose(copyPose(POSES.stand, wanted), kneelPose(d.kneel), t, wanted);
  }
  if (b.state === 'dead') return mixPose(d.pose, POSES.sleep, 1 - Math.exp(-dt * 0.8), d.pose);
  // Everything goes over softly into what comes next, slow and heavy.
  return mixPose(d.pose, wanted, 1 - Math.exp(-dt * (b.state === 'attacking' ? 30 : 5)), d.pose);
}

// ---- What spells do ----
const plateNear = (b, point) => PLATE_NAMES.find((name) => b.data.plates[name].stage < 3 && plateAt(b, name, other).distanceTo(point) < NEAR_PLATE) ?? null;

export function crack(b, name, much, stage) {
  const plate = b.data.plates[name];
  if (plate.stage === 3 || much <= 0) return;
  plate.taken = Math.min(PLATE, plate.taken + much);
  const now = Math.min(3, Math.floor(plate.taken / (PLATE / 3) + 1e-6));
  if (now === plate.stage) return;
  plate.stage = now;
  if (now < 3) return stage?.tell('plate cracks', { name, stage: now });
  stage?.tell('plate breaks', { name });
  if (name.startsWith('knee') && b.isAlive && !b.data.kneel) {
    b.data.kneel = name.endsWith('L') ? -1 : 1;
    b.data.kneelAge = 0;
    b.data.step = null;
  }
}

function cut(b, side, stage) {
  b.data.cuts[side] += 1;
  stage?.tell('elbow cut', { side, cuts: b.data.cuts[side] });
  if (b.data.cuts[side] < CUTS) return;
  b.data.lostArms.add(side);
  stage?.tell('arm falls', { side });
}

export function giantBoss(stage = null) {
  return {
    id: 'stone-giant',
    name: 'Orrud, the Sleeping Hill',
    life: LIFE,
    forms: [
      { from: 1, order: ['shake', 'stomp', 'sweep', 'boulder', 'stomp', 'boulder', 'sweep'], rests: 2.2 },
      { from: 0.5, order: ['shake', 'stomp', 'clap', 'heart', 'sweep', 'boulder', 'heart'], rests: 1.5, changes: 4, words: 'His back bursts. The red splinter in his chest is open!' },
    ],
    attacks: attacksFor(stage),
    answers: ANSWERS,
    reach: 9,
    high: 30,
    wide: 10,

    // One spell reaches several of his parts at once: only the first counts.
    counts(b, part, spell, point) {
      const d = ready(b);
      d.isTwin = d.seen[spell] === d.frame;
      if (d.isTwin) return 0;
      d.seen[spell] = d.frame;
      if (b.form === 2 && point.distanceTo(splinter(b, other)) < 5) return WEAK;
      return plateNear(b, point) ? BEHIND_PLATE : 1;
    },
    onHit(b, spell, point, { strength, part }) {
      const d = ready(b);
      if (d.isTwin || !part) return;
      const answer = ANSWERS[spell];
      const name = plateNear(b, point);
      stage?.tell('hit', { part, point, spell, strength, answer });
      if (name) crack(b, name, answer.plate * strength * (d.plates[name].stage > 0 ? answer.splits ?? 1 : 1), stage);
      const side = limbSide(part);
      if (answer.cuts && side && ARM.test(part) && !(name && PLATES[name].part === part) && !d.lostArms.has(side) && d.plates[`forearm${side}`].stage === 3 && point.distanceTo(joint(b, `elbow${side}`, other)) < NEAR_ELBOW) cut(b, side, stage);
    },

    // He is slow and patient: he turns to her, and walks until she is within reach of him.
    move(b, dt, her) {
      ready(b);
      if (b.data.kneel || b.state === 'announcing') return;
      const far = gapTo(b, her);
      if (!b.data.part) b.face(dt, her.feet, TURN[b.form]);
      if (b.state !== 'open' && far > 15) b.walk(dt, her.feet, 14, PACE[b.form]);
      else b.velocity.set(0, 0, 0);
    },

    always(b, dt) {
      const d = ready(b);
      d.frame += 1;
      d.time += dt;
      d.shaken -= dt;
      d.onHim = d.part ? d.onHim + dt : 0;
      frame(b);
      if (d.kneel) {
        // He goes down as soon as nothing else holds him.
        if (d.kneelAge === 0 && b.state !== 'stunned') b.stun(KNEELS);
        if (b.state === 'stunned' || d.kneelAge > 0) {
          if (d.kneelAge === 0) b.openFor(KNEELS);
          d.kneelAge += dt;
        }
        if (d.kneelAge > KNEELS) d.kneel = 0;
      } else if (b.state !== 'dead') walk(b, dt, stage);
      posed(b, dt);
      frame(b);
    },

    shape: (scene, files) => stage.shape(scene, files),
    arena: {
      middle: { x: PLACE.x, z: PLACE.z }, radius: 45, stones: [], endsAt: 75, endsAbove: 100, pull: 6.8,
      standAt: { x: PLACE.x + 21, z: PLACE.z + 26 },
    },
    entrance: {
      long: 7, again: 2.5, lines: ['The hill is breathing... it stands up!'],
      at: (age, { b }) => stage?.rise(age, b),
    },
    ending: { kind: 'sinks', words: 'The splinter breaks. The old warden can sleep now.', long: 6 },
    reward: REWARD,
  };
}

export const BOSS = giantBoss();
