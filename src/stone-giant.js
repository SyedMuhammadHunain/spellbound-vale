// What Orrud, the Sleeping Hill, wants and does: his two forms, his six attacks, his plates and arms, and how each
// spell works on him. Only rules, nothing is drawn: stone-giant-boss.js brings them together with his body.
import * as THREE from 'three';
import { ANKLE, copyPose, kneelPose, mixPose, PLATE_NAMES, PLATES, POSES, risePose, solve, SPLINTER } from './stone-giant-pose.js';

export const LIFE = 1800;
const PLATE = 90; // what a plate takes; it cracks in three stages
const BEHIND_PLATE = 0.7; // share of the life of a spell that goes through a plate that holds
const WEAK = 1.6; // on the open splinter
const NEAR_PLATE = 6; // metres from its middle
const NEAR_ELBOW = 5.5;
const CUTS = 3; // until an arm comes off
const LEARNS_AT = 0.3; // a spell that has taken so much of his life
const LEARNED = 0.15; // takes only this of its strength
const SOFT = 0.85; // after three lost fights
const OPEN_AT = 0.5;
const RISES = 7; // seconds from the hill to standing
const CHANGES = 4;
export const KNEELS = 8;
const DIES = 7;
const CALM_REST = 10; // seconds before healing stops him again
const PACE = { 1: 2.6, 2: 3.8 }; // metres a second
const TURN = { 1: 0.45, 2: 0.7 }; // radians a second
const STEP = { 1: 2.5, 2: 1.8 }; // seconds from one step to the next
const SWING = 0.6; // share of a step in which the foot is in the air
const SHAKES_AFTER = 7; // seconds she may stay on him before he shakes again
const BOULDER_FLIES = 1.2; // seconds
const RING = { pace: 14, far: 24, reach: 1.1, high: 1.2, life: 14 };

// How each spell works. life: taken at once, or in a second (each: true). plate: what a plate takes.
// stuns, freezes, calms: seconds. slows: of his pace. drags: he is too heavy. burns: seconds. tears: stones that come off him
export const ANSWERS = {
  fireball: { does: 'his moss and trees burn, and a plate cracks a little', life: 40, plate: 26, burns: 4, tears: 2 },
  lightning: { does: 'it splits a cracked plate', life: 50, plate: 32, splits: 2, tears: 2 },
  telekinesis: { does: 'it pulls a stone out of him, or catches his boulder', life: 24, plate: 20, tears: 1 },
  storm: { does: 'moss and loose stones fly off, the cracks show, and he is slow', life: 8, plate: 3, each: true, slows: 0.45, tears: 3 },
  heal: { does: 'he stops and looks at her, and the splinter grows dim', life: 30, plate: 0, calms: 4, tears: 0 },
  slash: { does: 'it cuts plates, and the elbow behind a broken one', life: 55, plate: 46, cuts: 1, tears: 3 },
  ice: { does: 'a joint freezes, and the next hit there counts double', life: 18, plate: 8, freezes: 5, tears: 0 },
  hole: { does: 'stones are sucked out of him', life: 16, plate: 12, each: true, drags: 0, tears: 8 },
  ball: { does: 'it bores a hole through him', life: 60, plate: 46, cuts: 1, tears: 10 },
  flame: { does: 'black fire clings to him, worst on the splinter', life: 75, plate: 24, burns: 6, tears: 2 },
};

export const REWARD = { id: 'wardensGrip', name: 'Warden\'s Grip', about: 'With 3 she lifts and throws great stones and boulders.' };

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const smooth = (t) => smoothstep(clamp(t, 0, 1), 0, 1);
const UP = v(0, 1, 0);
const way = v();
const other = v();
export const sideOf = (s) => (s === 'L' ? -1 : 1);
const limbSide = (part) => (part.endsWith('L') ? 'L' : part.endsWith('R') ? 'R' : null);
const ARM = /^(upperArm|forearm|hand)/;

// ---- The attacks ----
// begin(b, her) when the warning starts; pose(b, pose) while it is shown and while he strikes, b.share going from 0 to 1;
// during(b, dt, her) while he strikes; warn(b, marks) where she must not be.
export const ATTACKS = {
  stomp: {
    announces: 2, lasts: 0.35, life: 30,
    begin(b, her) {
      const local = b.toLocal(her.feet, v());
      b.aim = { side: local.x < 0 ? 'L' : 'R', at: her.feet.clone() };
    },
    pose(b, pose) {
      const { side, at } = b.aim;
      const local = b.toLocal(at, way);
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
    during(b, dt, her) {
      if (b.share < 1) return;
      const at = b.aim.at.clone().setY(b.floorAt(b.aim.at.x, b.aim.at.z));
      b.plant(b.aim.side, at);
      b.tell('stomp', { at });
      b.strike({ at, reach: 6.5, life: this.life }, her.feet);
      b.rings.push({ at: at.clone(), r: 6, isPast: false });
    },
    warn(b, marks) { marks.push({ kind: 'shadow', at: b.aim.at, r: 6.5, share: b.state === 'attacking' ? 1 : b.share }); },
  },

  sweep: {
    announces: 2, lasts: 1.2, life: 26,
    begin(b, her) {
      const local = b.toLocal(her.feet, v());
      let side = local.x < 0 ? 'L' : 'R';
      if (b.lostArms.has(side)) side = side === 'L' ? 'R' : 'L';
      b.aim = { side, far: clamp(Math.hypot(local.x, local.z), 12, 22), hand: v(), isDone: false };
    },
    pose(b, pose) {
      const { side, far } = b.aim;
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
    during(b, dt, her) {
      const { side } = b.aim;
      if (b.aim.isDone || b.isCovered(her.feet)) return;
      const [elbow, wrist] = [b.joint(`elbow${side}`, other), b.joint(`wrist${side}`, b.aim.hand)];
      for (const share of [1.2, 1, 0.6, 0.2]) {
        way.lerpVectors(elbow, wrist, share);
        if (Math.hypot(way.x - her.feet.x, way.z - her.feet.z) > 4.2 || her.feet.y > way.y + 3.4 || her.feet.y < way.y - 8) continue;
        b.aim.isDone = true;
        b.strike({ at: her.feet.clone(), reach: 1, life: this.life }, her.feet);
        return;
      }
    },
    warn(b, marks) { marks.push({ kind: 'hand', side: b.aim.side, at: b.joint(`wrist${b.aim.side}`, b.aim.hand), far: b.aim.far, share: b.share }); },
  },

  boulder: {
    announces: 2.2, lasts: BOULDER_FLIES, life: 24,
    begin(b) {
      let side = b.random() < 0.5 ? 'L' : 'R';
      if (b.lostArms.has(side)) side = side === 'L' ? 'R' : 'L';
      b.aim = { side, at: null };
      b.boulder = { at: v(), from: v(), velocity: v(), age: 0, isFlying: false, isSent: false, isHeld: false, isOnHisBack: true };
    },
    pose(b, pose) {
      const { side } = b.aim;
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
    during() {}, // it flies by itself, see updateBoulder
    warn(b, marks) {
      const { boulder } = b;
      if (boulder && b.aim.at) marks.push({ kind: 'circle', at: b.aim.at, r: 3.8, share: 1 });
    },
  },

  shake: {
    announces: 1.6, lasts: 0.9, life: 22,
    begin(b, her) { b.aim = { part: her.part, isDone: false }; },
    pose(b, pose) {
      const hard = b.state === 'attacking' ? 1 : 0.12 * b.share;
      pose.twist += Math.sin(b.time * 19) * 0.22 * hard;
      pose.roll += Math.sin(b.time * 23) * 0.12 * hard;
    },
    during(b, dt, her) {
      if (b.aim.isDone || b.share < 0.4) return;
      b.aim.isDone = true;
      if (her.part !== b.aim.part) return; // she has got away
      if (b.strike({ at: her.feet.clone(), reach: 1, life: this.life }, her.feet) !== 'spared') b.tell('thrown off', b.aim);
    },
    warn(b, marks) { marks.push({ kind: 'part', part: b.aim.part, share: b.share }); },
  },

  clap: {
    announces: 2, lasts: 0.45, life: 30,
    begin(b, her) {
      const local = b.toLocal(her.feet, v());
      b.aim = { high: clamp(local.y + 1, 6, 40), far: clamp(Math.hypot(local.x, local.z), 12, 20), at: v(), isDone: false };
      b.fromLocal(b.aim.at.set(0, b.aim.high, -b.aim.far), b.aim.at);
    },
    pose(b, pose) {
      const { high, far } = b.aim;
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
    during(b, dt, her) {
      if (b.share < 0.9 || b.aim.isDone) return;
      b.aim.isDone = true;
      b.tell('clap', { at: b.aim.at });
      way.copy(her.feet).setY(her.feet.y + 0.9);
      if (way.distanceTo(b.aim.at) < 7.5) b.strike({ at: her.feet.clone(), reach: 1, life: this.life }, her.feet);
    },
    warn(b, marks) { marks.push({ kind: 'clap', at: b.aim.at, r: 7.5, share: b.share }); },
  },

  heart: {
    announces: 2.2, lasts: 0.6, life: 34,
    begin(b) { b.aim = { isDone: false }; },
    pose(b, pose) {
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
    during(b, dt, her) {
      if (b.aim.isDone) return;
      b.aim.isDone = true;
      b.tell('heart', { at: b.splinter(v()) });
      if (b.isShielded(her.feet)) return;
      b.strike({ at: her.feet.clone(), reach: 1, life: this.life }, her.feet);
    },
    // beat: three times before it breaks out
    warn(b, marks) { marks.push({ kind: 'heart', at: b.splinter(v()), beat: Math.abs(Math.sin(b.share * Math.PI * 3)), share: b.share }); },
  },
};

export const FORMS = [
  { from: 1, order: ['stomp', 'sweep', 'boulder', 'stomp', 'boulder', 'sweep'], rests: 2.2 },
  { from: OPEN_AT, order: ['stomp', 'clap', 'heart', 'sweep', 'boulder', 'heart'], rests: 1.5 },
];
// How near she has to be for it, in metres over the ground
const REACHES = { stomp: [0, 19], sweep: [6, 26], boulder: [0, Infinity], clap: [0, 24], heart: [0, 42] };
const ARMS_FOR = { sweep: 1, boulder: 1, clap: 2 };

// arena: { middle, radius }. fight: see fight.js. floorAt: the height of the land. random: from 0 to 1.
// tell(what, more): for pictures and sounds. losses: fights that she has lost to him.
// her, in update: { feet, part: on which of his parts she stands, or null }
export function createOrrud({ arena, fight, floorAt, random = Math.random, tell = () => {}, losses = 0 }) {
  const soft = losses >= 3 ? SOFT : 1;
  const dealt = {}; // life that each spell has taken
  const queued = new Map(); // spell → the best place that it has reached in this picture
  const root = new THREE.Matrix4();
  const inverse = new THREE.Matrix4();
  let solved = null;
  let lasts = Infinity;
  let waits = 2;
  let next = 0;
  let walks = 0; // seconds in which he has tried to get near enough
  let shaken = 0; // seconds until he may shake again
  let onHim = 0; // seconds that she has been on him
  let calmRest = 0;
  let slowed = 0;
  let stepIn = 0;
  let step = null; // { side, from, to, age, long }
  const planted = { L: v(), R: v() };
  const before = {};

  const b = {
    at: arena.middle.clone().setY(floorAt(arena.middle.x, arena.middle.z)),
    facing: 0,
    life: LIFE,
    full: LIFE,
    form: 1,
    state: 'waiting', // waiting, rising, roaming, announcing, attacking, resting, kneeling, calm, changing, dead
    attack: null,
    aim: null,
    age: 0,
    share: 0,
    time: 0,
    announce: 0,
    pose: copyPose(POSES.sleep),
    plates: Object.fromEntries(PLATE_NAMES.map((name) => [name, { taken: 0, stage: 0 }])),
    lostArms: new Set(), // 'L', 'R'
    cuts: { L: 0, R: 0 },
    frozen: new Map(), // part → seconds left
    rings: [], // { at, r, isPast }
    covers: [], // things to stand behind: { x, z, r }
    boulder: null,
    kneel: 0, // -1 left, 1 right, while he is down
    soft,
    random,
    floorAt,
    tell,
    get isAlive() { return b.life > 0; },
    get isOpen() { return b.form === 2; },

    // He lies there as a hill until this is called.
    begin() {
      if (b.state !== 'waiting') return;
      go('rising', RISES);
      tell('rising');
    },
    // The warning skipped, he stands at once.
    stand() {
      if (b.state === 'rising') b.age = RISES;
    },
    toLocal(place, out) { return out.copy(place).applyMatrix4(inverse); },
    fromLocal(place, out) { return out.copy(place).applyMatrix4(root); },
    joint(name, out) { return out.copy(solved.joints[name]).applyMatrix4(root); },
    pointOn(part, local, out = v()) { return out.copy(local).applyMatrix4(solved.parts[part].matrix).applyMatrix4(root); },
    splinter(out = v()) { return b.pointOn(SPLINTER.part, SPLINTER.at, out); },
    plateAt(name, out = v()) { return b.pointOn(PLATES[name].part, way.set(...PLATES[name].at), out); },
    elbow(side, out = v()) { return b.joint(`elbow${side}`, out); },
    strike(blow, feet) {
      const result = fight.strike({ ...blow, life: blow.life * soft, from: b }, feet);
      if (result !== 'missed') tell(result, blow);
      return result;
    },
    // A foot is set down somewhere else.
    plant(side, place) { planted[side].copy(place).setY(floorAt(place.x, place.z)); },
    // Behind a great stone or a fallen arm, seen from his chest
    isCovered(feet) {
      const chest = b.pointOn('chest', way.set(0, 0, 0), v());
      return b.covers.some((c) => {
        const [dx, dz] = [feet.x - chest.x, feet.z - chest.z];
        const share = clamp(((c.x - chest.x) * dx + (c.z - chest.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        return Math.hypot(feet.x - c.x, feet.z - c.z) < c.r + 3.5 && Math.hypot(chest.x + dx * share - c.x, chest.z + dz * share - c.z) < c.r;
      });
    },
    // The light of his heart does not reach behind him, behind his legs, or behind what lies there.
    isShielded(feet) {
      const local = b.toLocal(feet, v());
      if (local.z > -2 || Math.abs(Math.atan2(local.x, -local.z)) > 1.2) return true;
      if (b.isCovered(feet)) return true;
      const from = b.splinter(v());
      return ['shinL', 'shinR', 'footL', 'footR'].some((part) => {
        const leg = b.pointOn(part, way.set(0, 0, 0), v());
        const [dx, dz] = [feet.x - from.x, feet.z - from.z];
        const share = ((leg.x - from.x) * dx + (leg.z - from.z) * dz) / (dx * dx + dz * dz || 1);
        return share > 0 && share < 1 && Math.hypot(from.x + dx * share - leg.x, from.z + dz * share - leg.z) < 2.6;
      });
    },
    // Where she must not be
    warnings(into = []) {
      into.length = 0;
      if (b.state === 'announcing' || b.state === 'attacking') ATTACKS[b.attack].warn(b, into);
      return into;
    },
    hit,
    flush,
    struckByBoulder,
    catchBoulder() {
      if (!b.boulder?.isFlying || b.boulder.isSent) return false;
      b.boulder.isHeld = true;
      return true;
    },
    sendBack(velocity) {
      const { boulder } = b;
      if (!boulder?.isHeld) return;
      Object.assign(boulder, { isHeld: false, isSent: true, age: 0 });
      boulder.velocity.copy(velocity).setLength(34);
    },
    breakBoulder() {
      if (!b.boulder) return;
      tell('boulder breaks', { at: b.boulder.at.clone() });
      b.boulder = null;
    },
    update,
  };

  function go(state, seconds) {
    if (state === 'announcing') fight.takeTurn(b);
    else if (state !== 'attacking') fight.endTurn(b);
    Object.assign(b, { state, age: 0, share: 0, announce: 0 });
    lasts = seconds;
    tell(state);
  }

  // ---- What spells do ----
  // Which plate of a part is there to be hit, near a point
  function plateNear(part, point) {
    return PLATE_NAMES.find((name) => PLATES[name].part === part && b.plates[name].stage < 3 && b.plateAt(name, other).distanceTo(point) < NEAR_PLATE) ?? null;
  }
  const worth = (part, point) => {
    if (b.isOpen && point.distanceTo(b.splinter(other)) < 5) return 3;
    if (plateNear(part, point)) return 2;
    const side = limbSide(part);
    return side && ARM.test(part) && point.distanceTo(b.elbow(side, other)) < NEAR_ELBOW ? 2.5 : 1;
  };

  // A spell reaches a part of him. One spell reaches several parts at once: flush() takes the best of them, once.
  function hit(part, point, spell, strength = 1) {
    const answer = ANSWERS[spell];
    if (!answer || !b.isAlive || ['waiting', 'rising', 'changing', 'dead'].includes(b.state)) return null;
    const value = worth(part, point);
    const found = queued.get(spell);
    if (!found || value > found.value) queued.set(spell, { part, point: point.clone(), value, strength: Math.max(strength, found?.strength ?? 0) });
    return answer;
  }

  function flush() {
    for (const [spell, { part, point, strength }] of queued) apply(part, point, spell, strength);
    queued.clear();
  }

  function apply(part, point, spell, strength) {
    if (!b.isAlive || b.state === 'changing') return;
    const answer = ANSWERS[spell];
    const learned = (dealt[spell] ?? 0) >= b.full * LEARNS_AT ? LEARNED : 1;
    const isFrozen = b.frozen.has(part) && !answer.freezes;
    const much = strength * learned * (isFrozen ? 2 : 1);
    if (isFrozen && !answer.each) b.frozen.delete(part);
    const name = plateNear(part, point);
    let life = answer.life * much;
    if (name) {
      life *= BEHIND_PLATE;
      const plate = b.plates[name];
      crack(name, answer.plate * much * (plate.stage > 0 ? answer.splits ?? 1 : 1));
    }
    if (b.isOpen && point.distanceTo(b.splinter(other)) < 5) life *= WEAK;
    const side = limbSide(part);
    if (answer.cuts && side && ARM.test(part) && !name && !b.lostArms.has(side) && b.plates[`forearm${side}`].stage === 3 && point.distanceTo(b.elbow(side, other)) < NEAR_ELBOW) cut(side);
    if (answer.freezes && !['chest', 'back', 'hips', 'head'].includes(part)) b.frozen.set(part, answer.freezes);
    if (answer.slows) slowed = 0.6;
    if (answer.calms && calmRest <= 0 && ['roaming', 'announcing', 'resting'].includes(b.state)) {
      calmRest = answer.calms + CALM_REST;
      b.boulder = null;
      go('calm', answer.calms);
    }
    tell('hit', { part, point, spell, strength: much, answer });
    dealt[spell] = (dealt[spell] ?? 0) + hurt(life);
  }

  function crack(name, much) {
    const plate = b.plates[name];
    if (plate.stage === 3 || much <= 0) return;
    plate.taken = Math.min(PLATE, plate.taken + much);
    const stage = Math.min(3, Math.floor(plate.taken / (PLATE / 3) + 1e-6));
    if (stage === plate.stage) return;
    plate.stage = stage;
    if (stage < 3) return tell('plate cracks', { name, stage });
    tell('plate breaks', { name });
    if (name.startsWith('knee') && b.isAlive && b.state !== 'changing') {
      b.kneel = name.endsWith('L') ? -1 : 1;
      b.boulder = null;
      copyPose(b.pose, before);
      go('kneeling', KNEELS);
    }
  }

  function cut(side) {
    b.cuts[side] += 1;
    tell('elbow cut', { side, cuts: b.cuts[side] });
    if (b.cuts[side] < CUTS) return;
    b.lostArms.add(side);
    tell('arm falls', { side });
    if (b.aim?.side === side && (b.state === 'announcing' || b.state === 'attacking')) {
      b.boulder = null;
      go('resting', 2);
    }
  }

  // Whatever takes life ends here. A form cannot be skipped.
  function hurt(life) {
    if (!b.isAlive || ['changing', 'waiting', 'rising'].includes(b.state)) return 0;
    const floor = b.form === 1 ? b.full * OPEN_AT : 0;
    const taken = Math.min(life, b.life - floor);
    b.life -= taken;
    if (b.life > floor) return taken;
    b.rings = [];
    b.boulder = null;
    copyPose(b.pose, before);
    if (floor > 0) {
      b.form = 2;
      next = 0;
      go('changing', CHANGES);
      for (const name of ['chest', 'back']) crack(name, PLATE);
      tell('heart opens', { at: b.splinter(v()) });
    } else {
      b.life = 0;
      go('dead', Infinity);
      tell('last blow', { at: b.splinter(v()) });
    }
    return taken;
  }

  function struckByBoulder() {
    const at = b.splinter(v());
    tell('boulder strikes him', { at });
    hurt(90);
    if (b.plates.chest.stage < 3) crack('chest', 45);
    b.boulder = null;
  }

  // ---- Walking ----
  const restOf = (side, out) => b.fromLocal(out.fromArray(POSES.stand[`foot${side}`]).setY(0), out);
  function place() {
    root.makeRotationY(b.facing).setPosition(b.at);
    inverse.copy(root).invert();
  }

  function walk(dt, her, mayMove) {
    way.subVectors(her.feet, b.at).setY(0);
    const gap = way.length();
    const want = Math.atan2(-way.x, -way.z);
    const off = Math.atan2(Math.sin(want - b.facing), Math.cos(want - b.facing));
    const frozenLeg = [...b.frozen.keys()].some((part) => /^(thigh|shin|foot)/.test(part));
    const isGoing = mayMove && !frozenLeg && (gap > 15 && Math.abs(off) < 1);
    const turns = mayMove && !frozenLeg && Math.abs(off) > 0.25 && !her.part;
    const slow = slowed > 0 ? ANSWERS.storm.slows : 1;
    if (turns) b.facing += clamp(off, -1, 1) * TURN[b.form] * slow * dt;
    if (isGoing) {
      other.set(-Math.sin(b.facing), 0, -Math.cos(b.facing)).multiplyScalar(PACE[b.form] * slow * dt);
      b.at.add(other);
      const { middle, radius } = arena;
      way.subVectors(b.at, middle).setY(0).clampLength(0, radius);
      b.at.set(middle.x + way.x, 0, middle.z + way.z);
    }
    b.at.y = floorAt(b.at.x, b.at.z);
    place();

    // One foot at a time: it lifts, swings to where he is going, and comes down with all his weight.
    stepIn -= dt;
    if (!step && stepIn <= 0) {
      const far = ['L', 'R'].map((side) => ({ side, far: planted[side].distanceTo(restOf(side, other)) })).sort((x, y) => y.far - x.far)[0];
      if (far.far > 1.2) {
        const to = restOf(far.side, v());
        if (isGoing) to.add(other.set(-Math.sin(b.facing), 0, -Math.cos(b.facing)).multiplyScalar(PACE[b.form] * STEP[b.form] * 0.8));
        step = { side: far.side, from: planted[far.side].clone(), to, age: 0, long: STEP[b.form] * SWING };
        stepIn = STEP[b.form] / slow;
      }
    }
    if (step) {
      step.age += dt;
      const t = Math.min(1, step.age / step.long);
      planted[step.side].lerpVectors(step.from, step.to, smooth(t));
      planted[step.side].y = floorAt(planted[step.side].x, planted[step.side].z) + Math.sin(Math.PI * t) * 4;
      if (t === 1) {
        tell('step', { at: planted[step.side].clone() });
        step = null;
      }
    }
  }

  // ---- Attacking ----
  const mayDo = (name, gap, high) => gap >= REACHES[name][0] && gap <= REACHES[name][1] && 2 - b.lostArms.size >= (ARMS_FOR[name] ?? 0) &&
    !(name === 'stomp' && high > 8) && !(name === 'boulder' && b.boulder) && !(b.aim?.side && [...b.frozen.keys()].some((part) => ARM.test(part) && part.endsWith(b.aim.side)));

  function announce(her, name) {
    b.attack = name;
    b.aim = null;
    ATTACKS[name].begin(b, her);
    go('announcing', fight.announceTime(ATTACKS[name].announces));
  }

  function choose(dt, her) {
    const gap = Math.hypot(her.feet.x - b.at.x, her.feet.z - b.at.z);
    const high = her.feet.y - floorAt(her.feet.x, her.feet.z);
    if (her.part) {
      if (onHim > 3 && shaken <= 0) {
        shaken = SHAKES_AFTER;
        announce(her, 'shake');
      }
      return;
    }
    const { order } = FORMS[b.form - 1];
    for (let i = 0; i < order.length; i++) {
      const name = order[(next + i) % order.length];
      if (!mayDo(name, gap, high)) {
        // He would rather walk up to her than take the next one.
        if (i === 0 && walks < 4 && 2 - b.lostArms.size >= (ARMS_FOR[name] ?? 0)) {
          walks += dt;
          return;
        }
        continue;
      }
      next = (next + i + 1) % order.length;
      walks = 0;
      announce(her, name);
      return;
    }
  }

  function updateBoulder(dt, her) {
    const { boulder } = b;
    if (!boulder) return;
    if (boulder.isOnHisBack) {
      if (b.state === 'attacking') {
        boulder.isOnHisBack = false;
        boulder.isFlying = true;
        boulder.from.copy(boulder.at);
        b.aim.at ??= her.feet.clone();
        const to = b.aim.at;
        boulder.velocity.set((to.x - boulder.at.x) / BOULDER_FLIES, (to.y + 1 - boulder.at.y) / BOULDER_FLIES + 9.81 * BOULDER_FLIES * 0.5, (to.z - boulder.at.z) / BOULDER_FLIES);
        tell('throws', { at: boulder.at });
        return;
      }
      // The circle is drawn while he still holds it, so that there is time to step off.
      if (b.share > 0.6) b.aim.at ??= her.feet.clone();
      if (b.share < 0.3) b.pointOn('back', way.set(sideOf(b.aim.side) * 3, 3, 3), boulder.at);
      else b.joint(`wrist${b.aim.side}`, boulder.at).y += 3;
      return;
    }
    if (boulder.isHeld) return;
    boulder.age += dt;
    if (boulder.isSent) {
      b.splinter(way).sub(boulder.at);
      if (way.length() < 6) return struckByBoulder();
      if (way.angleTo(boulder.velocity) < 1) boulder.velocity.lerp(way.setLength(34), 1 - Math.exp(-dt * 6));
      boulder.at.addScaledVector(boulder.velocity, dt);
      if (boulder.age > 3) b.breakBoulder();
      return;
    }
    boulder.velocity.y -= 9.81 * dt;
    boulder.at.addScaledVector(boulder.velocity, dt);
    if (boulder.age >= BOULDER_FLIES || boulder.at.y < floorAt(boulder.at.x, boulder.at.z) + 1) {
      const at = b.aim.at;
      b.strike({ at: at.clone(), reach: 3.8, life: ATTACKS.boulder.life }, her.feet);
      tell('boulder lands', { at: at.clone() });
      b.boulder = null;
    }
  }

  function updateRings(dt, her) {
    for (const ring of b.rings) {
      ring.r += RING.pace * dt;
      if (ring.isPast || Math.hypot(her.feet.x - ring.at.x, her.feet.z - ring.at.z) > ring.r + RING.reach) continue;
      ring.isPast = true;
      if (her.part || her.feet.y - floorAt(her.feet.x, her.feet.z) > RING.high) continue;
      b.strike({ at: her.feet.clone(), reach: 0.5, life: RING.life }, her.feet);
    }
    b.rings = b.rings.filter((ring) => ring.r < RING.far);
  }

  // ---- The pose of this moment ----
  const wanted = {};
  function posed(dt) {
    if (b.state === 'waiting') return copyPose(POSES.sleep, b.pose);
    if (b.state === 'rising') return risePose(b.age / RISES, b.pose);
    if (b.state === 'dead') return mixPose(before, POSES.sleep, smooth(b.age / DIES), b.pose);
    if (b.state === 'kneeling') {
      const t = smooth(b.age / 1.4) * (1 - smooth((b.age - (KNEELS - 1.6)) / 1.6));
      return mixPose(copyPose(POSES.stand, wanted), kneelPose(b.kneel), t, b.pose);
    }
    copyPose(POSES.stand, wanted);
    for (const side of ['L', 'R']) {
      const local = b.toLocal(planted[side], way);
      wanted[`foot${side}`] = [local.x, ANKLE + local.y, local.z];
    }
    wanted.hips[1] += Math.sin(b.time * 0.9) * 0.35 - (step ? Math.sin(Math.PI * Math.min(1, step.age / step.long)) * 0.7 : 0);
    wanted.roll = step ? sideOf(step.side) * -0.04 * Math.sin(Math.PI * Math.min(1, step.age / step.long)) : 0;
    if (b.state === 'calm') wanted.head = [0.55, 0];
    if (b.state === 'changing') {
      const t = Math.sin(Math.PI * b.share);
      wanted.pitch -= 0.35 * t;
      wanted.head = [-0.5 * t, 0];
      wanted.handL = [-24, 30, 2];
      wanted.handR = [24, 30, 2];
    }
    if (b.state === 'announcing' || b.state === 'attacking') ATTACKS[b.attack].pose(b, wanted);
    // Everything goes over softly into what comes next, slow and heavy.
    return mixPose(b.pose, wanted, 1 - Math.exp(-dt * (b.state === 'attacking' ? 30 : 5)), b.pose);
  }

  function update(dt, her) {
    b.time += dt;
    b.age += dt;
    shaken -= dt;
    calmRest -= dt;
    slowed -= dt;
    onHim = her.part ? onHim + dt : 0;
    for (const [part, left] of b.frozen) {
      if (left - dt > 0) b.frozen.set(part, left - dt);
      else b.frozen.delete(part);
    }
    flush();
    b.share = lasts === Infinity ? 0 : Math.min(1, b.age / lasts);
    b.announce = b.state === 'announcing' ? b.share : 0;
    place();
    switch (b.state) {
      case 'rising':
        if (b.share === 1) {
          for (const side of ['L', 'R']) b.plant(side, restOf(side, v()));
          go('roaming', Infinity);
        }
        break;
      case 'roaming':
        walk(dt, her, true);
        if ((waits -= dt) <= 0) choose(dt, her);
        break;
      case 'announcing':
        if (b.share === 1) go('attacking', ATTACKS[b.attack].lasts);
        break;
      case 'attacking':
        ATTACKS[b.attack].during(b, dt, her);
        if (b.state === 'attacking' && b.share === 1) go('resting', FORMS[b.form - 1].rests);
        break;
      case 'resting':
      case 'calm':
      case 'kneeling':
      case 'changing':
        if (b.share === 1) {
          b.kneel = 0;
          waits = 0.4;
          go('roaming', Infinity);
        }
        break;
      default:
    }
    updateBoulder(dt, her);
    updateRings(dt, her);
    solved = solve(posed(dt), solved);
  }

  for (const side of ['L', 'R']) planted[side].copy(b.at);
  place();
  solved = solve(b.pose);
  return b;
}
