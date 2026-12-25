// What King Ossaren wants and does: his two forms (the King's Hall, then the court in his sand storm), his six attacks
// and how each spell works on him. Data and rules in the form of the region kit (see boss.js there); nothing is drawn
// here. b.data is what he keeps of his own; mummy-king-magic.js reads it and shows it.
import * as THREE from 'three';
import { COURT } from './region-mummy-king.js';
import { createKing } from './mummy-king-magic.js';
import { PYRAMID, roomOf } from './pyramid-plan.js';
import { loadRaja } from './raja-shape.js';

const hall = roomOf('king');
const HALL = { x: PYRAMID.x + (hall.x0 + hall.x1) / 2, z: PYRAMID.z + (hall.z0 + hall.z1) / 2 };
export const THRONE = { x: PYRAMID.x + hall.x0 + 3, z: HALL.z };
const DOOR = { x: PYRAMID.x + hall.x1 - 2.5, z: PYRAMID.z + 4.5 };

export const SINK = { r: 3, lasts: 4, pace: 0.45 };
export const BANDAGE = { long: 17, half: 0.7, held: 1.5, hurts: 22, high: 2.2 };
export const BALL = { speed: 19, reach: 1.3, high: 2.4 };
export const PILLAR = { r: 2.4 }; // of a blow of a waking statue
export const SHADOW = { r: 3.4, away: 5 };
export const PATCH = { r: 2.6, count: 3 };
export const CLEAR = 6; // seconds in which wind or the black sun leave him nothing to hide in
const vec = () => new THREE.Vector3();
const on = (b, x, z) => new THREE.Vector3(x, b.floorAt(x, z), z);
const flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const above = (b, p) => p.y - b.floorAt(p.x, p.z);
const facingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);

// A place near p that is still inside the arena
function near(b, p, angle, far) {
  const at = on(b, p.x + Math.cos(angle) * far, p.z + Math.sin(angle) * far);
  b.keepIn(at);
  return at;
}

const attacks = {
  // Rings of sand that sink: she is slowed, and struck if she stays
  sink: {
    announces: 1.4, lasts: 0.4, life: 16,
    begin(b, her) {
      const turn = b.random() * 6.28;
      b.data.sinks = [on(b, her.feet.x, her.feet.z), near(b, her.feet, turn, 6), near(b, her.feet, turn + 2.6, 6.5)];
    },
    warn(b, marks) { for (const at of b.data.sinks ?? []) marks.circle(at, SINK.r, b.announce); },
    during() {},
    end(b) {
      for (const at of b.data.sinks ?? []) {
        let age = 0;
        let hasStruck = false;
        const sink = b.add({
          kind: 'sink', at, r: SINK.r,
          update(dt, hazard, b_, her) {
            age += dt;
            if (flat(her.feet, at) < SINK.r && above(b_, her.feet) < 0.5) {
              if (!hasStruck) hasStruck = b_.strike({ at: her.feet.clone(), life: attacks.sink.life }) !== 'missed';
              b_.slow(SINK.pace);
            }
            return age >= SINK.lasts || hazard.isFirm;
          },
          hit(spell) { if (spell === 'ice') sink.isFirm = true; }, // ice makes the sand firm
        });
      }
      b.data.sinks = null;
    },
  },

  // A long bandage along a golden line. Caught, she is held, and struck if she does not cut or burn it
  bandage: {
    announces: 1, lasts: 0.6, life: 22,
    begin(b, her) { b.data.line = { from: b.at.clone(), facing: facingTo(b.at, her.feet), tip: 0, isDone: false }; },
    warn(b, marks) {
      const line = b.data.line;
      if (!line) return;
      marks.line(line.from, line.facing, BANDAGE.long, BANDAGE.half, b.state === 'announcing' ? b.announce : 1);
    },
    during(b, dt, her) {
      const line = b.data.line;
      line.tip = Math.min(1, b.share * 1.4) * BANDAGE.long;
      if (line.isDone) return;
      const [dx, dz] = [her.feet.x - line.from.x, her.feet.z - line.from.z];
      const [ax, az] = [-Math.sin(line.facing), -Math.cos(line.facing)];
      const along = dx * ax + dz * az;
      if (along < 0 || along > line.tip || Math.abs(dx * az - dz * ax) > BANDAGE.half || above(b, her.feet) > BANDAGE.high) return;
      line.isDone = true;
      let age = 0;
      const held = b.add({
        kind: 'held', at: her.feet.clone(), r: 1.2, from: line.from,
        update(dt_, hazard, b_, her_) {
          age += dt_;
          hazard.at.copy(her_.feet);
          if (hazard.isCut) return true;
          if (age < BANDAGE.held) {
            b_.slow(0);
            return false;
          }
          b_.strike({ at: her_.feet.clone(), life: BANDAGE.hurts });
          return true;
        },
        hit(spell) { if (['slash', 'fireball', 'flame'].includes(spell)) held.isCut = true; },
      });
    },
    end(b) { b.data.line = null; },
  },

  // His scarabs gather to a ball, and it rushes at her
  scarabs: {
    announces: 1.2, lasts: 1.2, life: 18,
    begin(b, her) {
      const ball = { at: b.at.clone(), to: her.feet.clone(), way: vec(), isScattered: false, hasHit: false };
      ball.at.y += 3.2;
      b.data.ball = ball;
      b.add({
        kind: 'ball', at: ball.at, r: 1.6,
        update: () => b.data.ball !== ball || ball.isScattered,
        hit(spell) { if (['storm', 'fireball', 'flame', 'ball', 'hole'].includes(spell)) ball.isScattered = true; },
      });
    },
    warn(b, marks) {
      const ball = b.data.ball;
      if (!ball || ball.isScattered) return;
      marks.line(b.at, facingTo(b.at, ball.to), flat(b.at, ball.to) + 5, BALL.reach, b.state === 'announcing' ? b.announce : 1);
    },
    during(b, dt, her) {
      const ball = b.data.ball;
      if (!ball || ball.isScattered) return;
      if (ball.way.lengthSq() === 0) ball.way.copy(ball.to).setY(ball.to.y + 0.9).sub(ball.at).setLength(BALL.speed * (b.broken.has('staff') ? 0.7 : 1));
      ball.at.addScaledVector(ball.way, dt);
      if (ball.at.y < b.floorAt(ball.at.x, ball.at.z) + 0.7) ball.way.y = Math.max(0, ball.way.y);
      if (!ball.hasHit && flat(ball.at, her.feet) < BALL.reach && above(b, her.feet) < BALL.high) {
        ball.hasHit = true;
        b.strike({ at: her.feet.clone() });
      }
    },
    end(b) { b.data.ball = null; },
  },

  // Two statues wake: their eyes light, their staffs rise, and where they point the floor is struck
  statues: {
    announces: 1.5, lasts: 0.5, life: 22,
    begin(b, her) {
      const all = b.arena.statues ?? [];
      const near_ = [...all].sort((p, q) => flat(p, her.feet) - flat(q, her.feet));
      const two = [near_[0] ?? b.at.clone(), near_[1] ?? b.at.clone()];
      const blows = [on(b, her.feet.x, her.feet.z), near(b, her.feet, b.random() * 6.28, 4.5)];
      b.data.statues = two.map((from, i) => ({ from, at: blows[i], isStopped: false, hasStruck: false }));
      for (const own of b.data.statues) {
        b.add({
          kind: 'staff', at: own.from.clone().setY(own.from.y + 3), r: 2,
          update: () => !b.data.statues?.includes(own) || own.isStopped,
          hit() { own.isStopped = true; }, // broken before it can strike
        });
      }
    },
    warn(b, marks) { for (const own of b.data.statues ?? []) if (!own.isStopped) marks.circle(own.at, PILLAR.r, b.state === 'announcing' ? b.announce : 1); },
    during(b) {
      if (b.share < 0.5) return;
      for (const own of b.data.statues) {
        if (own.isStopped || own.hasStruck) continue;
        own.hasStruck = true;
        b.strike({ at: own.at.clone(), reach: PILLAR.r });
        b.tell('staff falls', own);
      }
    },
    end(b) { b.data.statues = null; },
  },

  // He is gone into the dust. His long shadow shows where he will strike from
  hidden: {
    announces: 1.6, lasts: 0.6, life: 26, cooldown: 4,
    begin(b, her) {
      const spot = near(b, her.feet, b.random() * 6.28, 1.8);
      const from = near(b, spot, Math.atan2(spot.z - her.feet.z, spot.x - her.feet.x), SHADOW.away);
      b.data.shadow = { at: spot, from, hasStruck: false };
    },
    warn(b, marks) { if (b.data.shadow) marks.circle(b.data.shadow.at, SHADOW.r, b.state === 'announcing' ? b.announce : 1); },
    during(b) {
      const shadow = b.data.shadow;
      if (shadow.hasStruck || b.share < 0.35) return;
      shadow.hasStruck = true;
      b.at.copy(shadow.from);
      b.facing = facingTo(b.at, shadow.at);
      b.strike({ at: shadow.at.clone(), reach: SHADOW.r });
      b.tell('strikes from the dust', shadow);
    },
    end(b) { b.data.shadow = null; },
  },

  // The court goes dark; only patches of light are safe. Two mirrors turned on him leave him open
  eclipse: {
    announces: 2, lasts: 0.6, life: 30, cooldown: 9,
    begin(b, her) {
      const turn = b.random() * 6.28;
      b.data.lights = Array.from({ length: PATCH.count }, (_, i) => near(b, her.feet, turn + (i * 6.28) / PATCH.count, 6 + i * 1.5));
      const mirrors = [0, 1].map((i) => ({ at: near(b, b.arena.middle, turn + 1 + i * Math.PI, 11), isTurned: false }));
      b.data.mirrors = mirrors;
      for (const mirror of mirrors) {
        b.add({
          kind: 'mirror', at: mirror.at.clone().setY(mirror.at.y + 1.4), r: 1.6,
          update: () => b.data.mirrors !== mirrors,
          hit(spell) {
            if (!['telekinesis', 'storm', 'fireball', 'slash'].includes(spell) || mirror.isTurned) return;
            mirror.isTurned = true;
            if (mirrors.every((m) => m.isTurned)) b.openFor(4, 1.6);
          },
        });
      }
    },
    warn(b, marks) { marks.ring(b.arena.middle, b.arena.radius * (b.state === 'announcing' ? 1 - 0.5 * b.announce : 0.5)); },
    during(b, dt, her) {
      if (b.share < 0.5 || b.data.hasDarkened) return;
      b.data.hasDarkened = true;
      if (!b.data.lights.some((light) => flat(light, her.feet) < PATCH.r)) b.strike({ at: her.feet.clone() });
    },
    end(b) {
      b.data.lights = null;
      b.data.hasDarkened = false;
      // The mirrors stand a little longer, to be turned.
      const mirrors = b.data.mirrors;
      let age = 0;
      b.add({ update: (dt) => (age += dt) > 5 && (b.data.mirrors === mirrors ? !(b.data.mirrors = null) : true) });
    },
  },
};

export const BOSS = {
  id: 'mummy-king',
  name: 'Ossaren, the King under the Sand',
  life: 4600,
  forms: [
    { from: 1, order: ['sink', 'bandage', 'statues', 'scarabs', 'bandage', 'statues'], rests: 1.5 },
    {
      from: 0.5, order: ['hidden', 'sink', 'bandage', 'eclipse', 'scarabs', 'hidden'], rests: 1.2, inARow: 2,
      changes: 5.5, words: 'Come up with me. Let the sand see you.',
      arena: { middle: { x: COURT.x, z: COURT.z }, radius: COURT.r, box: undefined, noFly: false, endsAt: COURT.r + 14, endsAbove: 30, statues: [] },
      place: { x: COURT.x, z: COURT.z - 6 }, her: { x: COURT.x, z: COURT.z + 9 },
    },
  ],
  attacks,
  answers: {
    fireball: { does: 'his linen burns, and he beats at the flames', life: 45, stuns: 1, burns: 3, tears: 0.5 },
    lightning: { does: 'his sand turns to glass', life: 40, freezes: 1.6, tears: 0.6 },
    telekinesis: { does: 'a loose end is pulled, and he spins and unwinds', life: 35, stuns: 1.2, tears: 1 },
    storm: { does: 'it blows away the storm, the sand and the scarabs', life: 10, each: true, slows: 0.5, tears: 0.15 },
    heal: { does: 'he remembers water and lets the staff sink', life: 30, calms: 2.2, tears: 0 },
    slash: { does: 'it cuts linen and staff', life: 60, stuns: 0.4, tears: 1.2 },
    ice: { does: 'he is frozen, and the sinking sand is firm', life: 20, freezes: 1.8, tears: 0 },
    hole: { does: 'it drinks his sand: he cannot hide', life: 16, each: true, drags: 1.8, tears: 0.2 },
    ball: { does: 'it goes through him, tears his gold and throws him', life: 95, stuns: 1.4, drags: -2.5, tears: 1.5 },
    flame: { does: 'the black fire burns on, and no sand puts it out', life: 120, stuns: 0.8, burns: 5, tears: 1.5 },
  },
  breaks: ['linen', 'plateL', 'plateR', 'crown', 'mask', 'staff'],
  onHit(b, spell) {
    if (spell === 'storm' || spell === 'hole') b.data.clear = CLEAR;
    if (spell === 'telekinesis') b.data.spins = 1.2;
  },
  always(b, dt) {
    b.data.clear = Math.max(0, (b.data.clear ?? 0) - dt);
    b.data.spins = Math.max(0, (b.data.spins ?? 0) - dt);
  },
  move(b, dt, her) {
    b.face(dt, her.feet, b.form === 1 ? 2 : 3);
    b.walk(dt, her.feet, b.form === 1 ? 2.2 : 3.4, b.form === 1 ? 7 : 8);
  },
  load: loadRaja,
  shape: (scene, files) => createKing(scene, files),
  reach: 12,
  high: 2.4,
  wide: 1.8,
  arena: {
    middle: HALL, radius: 14, endsAt: 24, endsAbove: 14, noFly: true, stones: [],
    box: { x0: PYRAMID.x + hall.x0 + 0.5, x1: PYRAMID.x + hall.x1 - 0.5, z0: PYRAMID.z + hall.z0 + 0.5, z1: PYRAMID.z + hall.z1 - 0.5 },
    standAt: DOOR,
    // Where the colossi of the hall stand
    statues: [-7, 1].flatMap((x) => [-1.1, 17.1].map((z) => new THREE.Vector3(PYRAMID.x + x, 0, PYRAMID.z + z))),
  },
  entrance: {
    long: 10, again: 2.6,
    lines: ['Who brings water into my house?', 'I swore to wait. I am still waiting.'],
    at(age, { shape }) { shape.entrance = age; },
  },
  ending: { kind: 'sinks', words: 'Is that... rain?', long: 5 },
  reward: { id: 'gold-scarab', name: 'The Golden Scarab', about: 'It flies with you and glows near lost pages and hidden walls.' },
};
