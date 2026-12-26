// Vorrak, the Storm Wyrm: his rules and data, in the form of the kit's BOSS (see boss.js). How he looks is in
// dragon-shape.js. In the first form he flies round the mountain top; at half his life a wing breaks, he spins past
// her and crashes onto the top, and the fight goes on there.
import * as THREE from 'three';
import { BIG } from './mountains.js';
import { createVorrak } from './dragon-shape.js';

export const AIR = { round: 17, high: 17, pace: 0.16 }; // metres round the middle of the top, over it, and radians a second
export const CHANGE = { long: 8.5, breaks: 0.5, passes: 3, crashes: 4.4, rises: 6.4 }; // seconds of the fall
const BREATH = { lead: 1.8, reach: 36, wide: 2.8, sweep: 1.1 }; // metres, metres, radians
const DIVE_LEAD = 0.9; // seconds she flies on while he dives
const SHARDS = { count: 8, pace: 21, spread: 0.11 };
const SWEEP = { reach: 13, high: 2.4 };
const RINGS = { count: 6, r: 2.8 };
const LUNGE = { far: 11, reach: 3.4 };
export const PLATES = 12;
const PLATE_GROUPS = Array.from({ length: PLATES }, (_, i) => `plate${i}`);

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const aheadOf = (facing) => V(-Math.sin(facing), 0, -Math.cos(facing));
const facingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
const isAirborne = (b) => b.form === 1 && b.state !== 'changing';
const floor = (b, x = b.at.x, z = b.at.z) => b.floorAt(x, z);

// Where his mouth is, well before and above his middle
export function mouthOf(b, out = V()) {
  return out.copy(b.at).addScaledVector(aheadOf(b.facing), 7.5).setY(b.at.y + (b.form === 1 ? 3 : 4));
}

// The line of his breath at this share of the sweep: from the mouth, turning sideways
export function breathWay(b, share, out = V()) {
  const { yaw, pitch, side } = b.data.breath;
  const turned = yaw + side * BREATH.sweep * (share - 0.5);
  return out.set(-Math.sin(turned) * Math.cos(pitch), Math.sin(pitch), -Math.cos(turned) * Math.cos(pitch));
}

// Where she will be in t seconds if she flies on as she does now, round him or past him: his attacks go there, so
// that circling alone does not save her and she has to dart.
export function willBe(b, her, t, out = new THREE.Vector3()) {
  const [x, z] = [her.feet.x - b.at.x, her.feet.z - b.at.z];
  const far = Math.hypot(x, z);
  const { x: vx, y: vy, z: vz } = her.velocity;
  if (far < 1) return out.set(her.feet.x + vx * t, her.feet.y + vy * t, her.feet.z + vz * t);
  const turned = Math.atan2(z, x) + ((x * vz - z * vx) / (far * far)) * t;
  const now = Math.max(0, far + ((x * vx + z * vz) / far) * t);
  return out.set(b.at.x + Math.cos(turned) * now, her.feet.y + vy * t * 0.5, b.at.z + Math.sin(turned) * now);
}

// the breath is aimed at where she will be when the sweep passes the middle
function aimBreath(b, her) {
  const mouth = mouthOf(b);
  const to = willBe(b, her, BREATH.lead);
  b.data.breath.yaw = facingTo(mouth, to);
  b.data.breath.pitch = Math.atan2(to.y + 1 - mouth.y, Math.max(6, Math.hypot(to.x - mouth.x, to.z - mouth.z)));
}

const running = (b, name) => (b.state === 'announcing' || b.state === 'attacking') && b.attack === name;

const attacks = {
  breath: {
    announces: 1.4, lasts: 1.6, life: 18, cooldown: 4,
    begin(b, her) {
      b.data.breath = { yaw: 0, pitch: 0, side: b.random() < 0.5 ? -1 : 1, her };
      aimBreath(b, her);
      b.data.hit = false;
    },
    warn(b, marks) {
      if (b.state === 'announcing' && b.announce < 0.75) aimBreath(b, b.data.breath.her); // the warning follows her, then holds
      const mouth = mouthOf(b);
      for (const share of [0, 0.5, 1]) marks.path(mouth, mouth.clone().addScaledVector(breathWay(b, share), BREATH.reach), b.state === 'attacking' ? 1 : b.announce);
    },
    during(b) {
      if (b.data.hit) return;
      const mouth = mouthOf(b);
      const way = breathWay(b, b.share);
      for (let far = 3; far <= BREATH.reach; far += 2.5) {
        const at = mouth.clone().addScaledVector(way, far);
        at.y -= 1; // her middle is over her feet
        if (b.strike({ at, reach: BREATH.wide }) === 'missed') continue;
        b.data.hit = true;
        break;
      }
    },
  },
  shards: {
    announces: 1.2, lasts: 1.1, life: 8, cooldown: 4,
    begin(b) { b.data.shot = 0; },
    warn(b, marks) { if (b.state === 'announcing') marks.ball(b.at.clone().setY(b.at.y + 2.5), 3.5, b.announce); },
    during(b, dt, her) {
      while (b.data.shot < Math.min(SHARDS.count, Math.floor(b.share * (SHARDS.count + 0.99)))) {
        const i = b.data.shot++;
        const at = b.at.clone().setY(b.at.y + 3.4).addScaledVector(aheadOf(b.facing), 2 - i * 0.6);
        const to = willBe(b, her, at.distanceTo(her.feet) / SHARDS.pace);
        const velocity = to.setY(to.y + 1).sub(at).normalize();
        velocity.x += (b.random() - 0.5) * SHARDS.spread * 2;
        velocity.y += (b.random() - 0.5) * SHARDS.spread;
        velocity.z += (b.random() - 0.5) * SHARDS.spread * 2;
        b.shoot({ at, velocity: velocity.setLength(SHARDS.pace), reach: 1.3, life: 8, back: 60, lasts: 4, color: '#9fe4ff', size: 0.45 });
      }
    },
  },
  dive: {
    announces: 1.6, lasts: 1.3, life: 24, open: 2, cooldown: 9,
    begin(b, her) { b.data.dive = { her, from: V(), to: V() }; aimDive(b); },
    warn(b, marks) {
      if (b.state === 'announcing') aimDive(b); // the red line follows her until he comes
      marks.path(b.data.dive.from, b.data.dive.to, b.state === 'attacking' ? 1 : b.announce);
    },
    during(b, dt) {
      const { from, to } = b.data.dive;
      const share = b.share ** 1.6;
      // in the first half he still turns after her
      if (b.share < 0.8) {
        const { feet, velocity } = b.data.dive.her;
        spot.copy(feet).addScaledVector(velocity, (1 - b.share) * this.lasts * 0.8).setY(feet.y + 1);
        to.lerp(spot, Math.min(1, dt * 5));
      }
      const before = b.at.clone();
      b.at.lerpVectors(from, to, share);
      if (b.data.hit) return;
      for (const k of [0.33, 0.66, 1]) {
        const at = before.clone().lerp(b.at, k);
        at.y -= 1;
        if (b.strike({ at, reach: 4.2 }) === 'missed') continue;
        b.data.hit = true;
        break;
      }
    },
  },
  sweep: {
    announces: 1.1, lasts: 0.8, life: 18, cooldown: 3,
    begin(b) { b.data.hit = false; },
    warn(b, marks) { marks.circle(b.at, SWEEP.reach, b.state === 'attacking' ? 1 : b.announce); },
    during(b, dt, her) {
      // the tail comes round in the second half of the swing; she is safe high above it
      if (b.data.hit || b.share < 0.45 || her.feet.y - floor(b, her.feet.x, her.feet.z) > SWEEP.high) return;
      if (b.flat(her.feet, b.at) > SWEEP.reach) return;
      b.data.hit = true;
      b.strike({ at: her.feet.clone(), reach: 1 });
    },
  },
  rings: {
    announces: 1.5, lasts: 0.9, life: 16, cooldown: 5,
    begin(b, her) {
      const { middle, radius } = b.arena;
      b.data.rings = Array.from({ length: RINGS.count }, (_, i) => {
        const angle = b.random() * Math.PI * 2;
        const far = Math.sqrt(b.random()) * radius * 0.85;
        const spot = i === 0 ? willBe(b, her, 1.7) : V(middle.x + Math.cos(angle) * far, 0, middle.z + Math.sin(angle) * far);
        spot.y = floor(b, spot.x, spot.z);
        return spot;
      });
      b.data.hit = false;
    },
    warn(b, marks) { for (const spot of b.data.rings) marks.circle(spot, RINGS.r, b.state === 'attacking' ? 1 : b.announce); },
    during(b) {
      if (b.data.hit || b.share < 0.25) return;
      b.data.hit = true;
      for (const spot of b.data.rings) if (b.strike({ at: spot, reach: RINGS.r }) !== 'missed') break;
    },
  },
  lunge: {
    announces: 1, lasts: 0.55, life: 22, open: 2, cooldown: 4,
    begin(b) { b.data.hit = false; },
    warn(b, marks) { marks.line(b.at, b.facing, LUNGE.far + 8, 2.6, b.state === 'attacking' ? 1 : b.announce); },
    during(b, dt) {
      b.keepIn(b.at.addScaledVector(aheadOf(b.facing), (LUNGE.far / this.lasts) * dt));
      b.at.y = floor(b);
      if (b.data.hit) return;
      const at = b.at.clone().addScaledVector(aheadOf(b.facing), 7);
      at.y = floor(b, at.x, at.z);
      if (b.strike({ at, reach: LUNGE.reach }) !== 'missed') b.data.hit = true;
    },
  },
};

// The dive starts where he is and goes a little past her
function aimDive(b) {
  const { her, from, to } = b.data.dive;
  from.copy(b.at);
  willBe(b, her, DIVE_LEAD, to);
  to.y += 1;
  to.addScaledVector(to.clone().sub(from).normalize(), 6);
  to.y = Math.max(to.y, floor(b, to.x, to.z) + 3);
  b.data.hit = false;
}

// ---- How he goes about ----
const spot = V();

function fly(b, dt, her) {
  const { middle } = b.arena;
  const data = b.data;
  if (running(b, 'dive')) {
    if (b.state === 'announcing') { // he climbs before he comes
      b.at.y += (middle.y + AIR.high + 11 - b.at.y) * (1 - Math.exp(-dt * 1.8));
      b.face(dt, her.feet, 2.5);
    }
    return;
  }
  if (b.state === 'open') return; // he hangs there after the dive
  if (!b.attack || b.state !== 'attacking') data.angle += AIR.pace * dt * (b.isSlowed ? 0.4 : 1);
  spot.set(middle.x + Math.cos(data.angle) * AIR.round, middle.y + AIR.high + Math.sin(data.clock * 0.8) * 1.4 - data.drop, middle.z + Math.sin(data.angle) * AIR.round);
  spot.addScaledVector(data.blown, 1);
  const before = b.at.clone();
  b.at.lerp(spot, 1 - Math.exp(-dt * 1.4));
  b.velocity.subVectors(b.at, before).divideScalar(Math.max(dt, 1e-4));
  if (!(running(b, 'breath') && b.state === 'attacking')) b.face(dt, her.feet, 1.8);
}

function walk(b, dt, her) {
  if (b.state === 'open') return; // the head stays low
  const isAiming = running(b, 'lunge') && b.share > 0.65;
  // before a lunge he looks to where she is going
  if (!isAiming) b.face(dt, running(b, 'lunge') ? willBe(b, her, 0.7, spot) : her.feet, b.isSlowed ? 0.7 : running(b, 'lunge') ? 4 : 1.9);
  if (b.state === 'announcing') b.velocity.set(0, 0, 0);
  else b.walk(dt, her.feet, 10, 3.4);
}

// The moment: a wing breaks, he spins past her and crashes onto the top.
function fall(b, dt, her) {
  const data = b.data;
  if (!data.fall) {
    const { middle } = b.arena;
    const side = (data.wings.L >= data.wings.R ? 'L' : 'R');
    // past her: a few metres beside her, on the side of the top
    const toMiddle = V(middle.x - her.feet.x, 0, middle.z - her.feet.z);
    const aside = V(-toMiddle.z, 0, toMiddle.x).normalize().multiplyScalar(side === 'L' ? 7 : -7);
    const past = her.feet.clone().add(aside);
    past.y = Math.max(her.feet.y - 1.5, middle.y + 5);
    const land = V(middle.x, floor(b, middle.x, middle.z), middle.z);
    data.fall = { side, from: b.at.clone(), past, land, age: 0, crashed: false };
  }
  const f = data.fall;
  f.age = b.age;
  if (f.age >= CHANGE.breaks) b.lose(`wing${f.side}`);
  if (f.age < CHANGE.breaks) return;
  const near = CHANGE.passes - 1.1; // from here on he drifts past her, slowly, so that she sees him large
  if (f.age < near) { // tumbling towards her
    const k = smoothstep(f.age, CHANGE.breaks, near);
    b.at.lerpVectors(f.from, f.past, k);
    b.at.y += Math.sin(k * Math.PI) * 4;
  } else if (f.age < CHANGE.passes) {
    const k = (f.age - near) / (CHANGE.passes - near);
    const on = V(f.past.x - f.from.x, 0, f.past.z - f.from.z).normalize();
    b.at.copy(f.past).addScaledVector(on, 5 * k);
    b.at.y -= 1.5 * k;
    f.gone ??= V();
    f.gone.copy(b.at);
  } else if (f.age < CHANGE.crashes) {
    const k = (f.age - CHANGE.passes) / (CHANGE.crashes - CHANGE.passes);
    const from = f.gone ?? f.past;
    b.at.lerpVectors(from, f.land, k);
    b.at.y = lerp(from.y, f.land.y, k * k);
  } else {
    b.at.copy(f.land);
    if (!f.crashed) {
      f.crashed = true;
      b.tell('crash', { at: f.land });
    }
    b.face(dt, her.feet, smoothstep(f.age, CHANGE.rises, CHANGE.long) * 4);
  }
}

function always(b, dt, her) {
  const data = b.data;
  if (data.clock === undefined) {
    Object.assign(data, { clock: 0, angle: Math.atan2(b.at.z - b.arena.middle.z, b.at.x - b.arena.middle.x), drop: 0, blown: V(), roll: 0, shut: 0, holes: 0, wings: { L: 0, R: 0 }, rings: [] });
    if (b.form === 1) b.at.y = b.arena.middle.y + AIR.high;
  }
  data.clock += dt;
  data.drop *= Math.exp(-dt * 0.7);
  data.blown.multiplyScalar(Math.exp(-dt * 0.8));
  data.roll = Math.max(0, data.roll - dt);
  data.shut = Math.max(0, data.shut - dt);
  if (b.state === 'changing') fall(b, dt, her);
  else if (b.state !== 'attacking' && b.form === 2) b.at.y = floor(b);
}

// ---- What her spells do to him ----
const answers = {
  fireball: { does: 'a plate glows and bursts off', life: 90, tears: 0.34 },
  lightning: { does: 'it runs down a wing and he drops', life: 85, stuns: 0.3 },
  telekinesis: { does: 'he is too heavy; throw his ice back at him', life: 0 },
  storm: { does: 'it throws him off his circle', life: 30, each: true, slows: 0.5 },
  heal: { does: 'the light hurts his eyes and stops him', life: 70, calms: 1.2 },
  slash: { does: 'it cuts wing skin, horn and tail', life: 80, tears: 0.5 },
  ice: { does: 'a wing freezes and he sinks', life: 55, freezes: 1.8 },
  hole: { does: 'it drags him and tears at his plates', life: 45, each: true, drags: 3, tears: 0.2 },
  ball: { does: 'it goes through him', life: 200, tears: 1, stuns: 0.8 },
  flame: { does: 'he burns black and rolls', life: 120, burns: 4 },
};

// Which side of him a place is on: 'L' or 'R' as his wings are named (R: his +x, see dragon-body.js)
export function sideOf(b, point) {
  const ahead = aheadOf(b.facing);
  return (point.x - b.at.x) * ahead.z - (point.z - b.at.z) * ahead.x > 0 ? 'R' : 'L';
}

function onHit(b, spell, point, { strength, part }) {
  const data = b.data;
  const side = part === 'wingL' ? 'L' : part === 'wingR' ? 'R' : sideOf(b, point);
  data.wings[side] += (part?.startsWith('wing') ? 2 : 1) * strength;
  if (spell === 'ball') data.holes += 1;
  if (spell === 'flame') data.roll = 1.8;
  if (spell === 'heal') data.shut = 1.4;
  if (!isAirborne(b)) return;
  if (spell === 'lightning') data.drop = 5;
  if (spell === 'ice') data.drop = 4;
  if (spell === 'storm') data.blown.set(b.at.x - point.x, 0, b.at.z - point.z).setLength(7);
}

// The head, and places where plates are gone, are soft
// What catches all of him at once (storm, hole) meets four parts of him, so each counts for a part only.
const counts = (b, part, spell) => (answers[spell]?.each ? 0.3 : 1) * (part === 'head' ? 1.4 : 1) * (1 + 0.04 * PLATE_GROUPS.filter((g) => b.broken.has(g)).length);

// ---- How it begins: a shadow passes, he lands, roars the clouds apart and takes off ----
export const ENTRANCE = { long: 9, lands: 3, roars: 5, leaves: 7.4 };
const from = V();
function entrance(age, { b, player }) {
  const { middle } = b.arena;
  const top = floor(b, middle.x, middle.z);
  if (age < ENTRANCE.lands) {
    const k = age / ENTRANCE.lands;
    from.set(middle.x - 60, top + 40, middle.z - 30);
    b.at.set(lerp(from.x, middle.x, k), top + 40 * (1 - smoothstep(k, 0.3, 1)), lerp(from.z, middle.z, k));
    b.facing = facingTo(b.at, V(middle.x, 0, middle.z));
  } else if (age < ENTRANCE.leaves) {
    b.at.set(middle.x, top, middle.z);
    b.face(0.016, player.feet, 2);
  } else {
    const k = smoothstep(age, ENTRANCE.leaves, ENTRANCE.long);
    b.at.set(middle.x, top + AIR.high * k, middle.z);
    while (player.flightMode === 'walk' || player.flightMode === 'fly') { // she takes her broom by herself
      const before = player.flightMode;
      player.changeFlight();
      if (player.flightMode === before) break;
    }
  }
  b.data.entrance = age;
}

export const BOSS = {
  id: 'dragons',
  name: 'Vorrak, the Storm Wyrm',
  life: 6600,
  forms: [
    { from: 1, order: ['breath', 'shards', 'dive'], rests: 0.9 },
    { from: 0.5, order: ['sweep', 'rings', 'lunge'], rests: 1.3, changes: CHANGE.long, words: 'My wing...! Then the mountain will fight you with me!' },
  ],
  attacks,
  answers,
  breaks: [...PLATE_GROUPS, 'hornL', 'hornR', 'tailTip', 'skinL', 'skinR'],
  counts,
  onHit,
  move(b, dt, her) { if (b.data.clock !== undefined) (b.form === 1 ? fly : walk)(b, dt, her); },
  always,
  shape: (scene) => createVorrak(scene),
  reach: 12,
  high: 2.5,
  wide: 4,
  arena: { middle: { x: BIG.x, z: BIG.z }, radius: 21, endsAt: 75, endsAbove: 70, sky: true },
  entrance: { long: ENTRANCE.long, again: 2.4, lines: ['So the little ones sent for help.', 'This sky is mine.'], at: entrance },
  ending: { kind: 'bursts', words: 'The sky... is yours again.' },
  reward: { id: 'dragon-friend', name: 'Dragon friend', about: 'Two good dragons fly beside your broom, and your wand may glow dragon gold.' },
};
