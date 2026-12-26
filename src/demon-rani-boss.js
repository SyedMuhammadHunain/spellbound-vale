// The Demon Rani, the last boss: her three forms, her six powers and what each of the ten spells does to her.
// Only rules in the form of region-kit's BOSS; what is seen is in rani-fight.js. She stands still, behind the north
// edge of her island (see isle.js), and never walks: her hand, her diamond and her island fight for her.
import * as THREE from 'three';
import { HINT } from './demon-rani-words.js';
import { createIsle, ISLE } from './isle.js';
import { createRaniFight } from './rani-fight.js';
import { loadRani } from './rani-shape.js';

const LIFE = 9000; // 30 times a giant's; 5 to 8 minutes, see tests/rani-bot.test.js
export const HIGH_ABOVE = 400; // metres: where her island floats
export const METEORS = { count: 5, reach: 3.2, high: 34, falls: 1.3, back: 150 };
export const RAY = { turns: (Math.PI * 2) / 3, half: 0.06, up: 55, out: 68, late: 1 }; // the diamond: so high, so far north
export const HAND = { reach: 6, strikes: 0.6, lies: 4, held: 3, farthest: 30 };
export const WALKERS = { pace: 3, reach: 2.6, last: 14, rest: 1.6, stopped: 2, frozen: 4 };
export const PULL = { ceiling: 16, seconds: 8 };
const ARMY = { most: 8, at: ['wolf', 'ghost', 'knight', 'wolf', 'ghost'], come: 4 };
const FALLING = 15; // life, by a fall from the island

// Her warnings are rings, not floors of colour: the rim of what will be struck, and a ring inside it that widens to
// the rim as the warning runs out.
function warnAt(marks, at, r, share) {
  marks.ring(at, r, 0.5);
  if (share < 1) marks.ring(at, Math.max(0.4, r * share), 0.25);
}
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleTo = (from, to) => Math.atan2(to.z - from.z, to.x - from.x);
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const onFloor = (b, x, z) => new THREE.Vector3(x, b.arena.middle.y, z);

// Where her diamond is, from where the red ray comes
export const eyeOf = (middle, out = new THREE.Vector3()) => out.set(middle.x, middle.y + RAY.up, middle.z - RAY.out);
export const handSide = (middle, at) => (at.x >= middle.x ? 'l' : 'r');

// ---- Her six powers ----
const meteors = {
  announces: 1.5, lasts: 0.3, life: 22,
  begin(b, her) {
    const { middle, isle } = b.arena;
    // one where she is heading, the others around her
    b.data.spots = Array.from({ length: METEORS.count }, (_, i) => {
      const angle = (i / (METEORS.count - 1)) * Math.PI * 2 + b.random() * 1.5;
      const far = i === 0 ? 0 : 6 + 5 * b.random();
      const at = isle.safeNear(her.feet.x + Math.cos(angle) * far, her.feet.z + Math.sin(angle) * far);
      return at.setY(middle.y);
    });
    b.data.isShot = false;
  },
  warn(b, marks) { for (const spot of b.data.spots) warnAt(marks, spot, METEORS.reach, b.state === 'announcing' ? b.announce : 1); },
  during(b) {
    if (b.data.isShot) return;
    b.data.isShot = true;
    for (const spot of b.data.spots) {
      const from = spot.clone().add(new THREE.Vector3((b.random() - 0.5) * 8, METEORS.high, -14));
      b.shoot({
        at: from, velocity: spot.clone().sub(from).divideScalar(METEORS.falls), lasts: METEORS.falls * 3, reach: 1.4, life: 22, back: METEORS.back, color: '#ff7a1e', radius: 1.4, meteor: true, isHidden: true, // drawn by rani-fight.js, as a burning rock
        land(shot) { b.strike({ at: shot.at.clone().setY(b.arena.middle.y), reach: METEORS.reach, life: 22 }); b.tell('meteor bursts', { at: shot.at.clone() }); },
      });
    }
  },
};

const army = {
  announces: 2, lasts: 0.3, life: 0, cooldown: 25,
  can: (b) => b.minions() <= ARMY.most - ARMY.come,
  warn(b, marks) { marks.ring(b.arena.middle, 6 + 3 * (b.state === 'announcing' ? b.announce : 1)); },
  end(b) {
    b.data.wave = (b.data.wave ?? 0) + 1;
    b.summon(Array.from({ length: Math.min(ARMY.come, ARMY.most - b.minions()) }, (_, i) => ARMY.at[(i + b.data.wave) % ARMY.at.length]));
  },
};

// A statue that walks: her spells reach it as a thing that goes on, see `add` of boss.js
function walker(statue, b) {
  let rest = 0;
  let stopped = 0;
  let age = 0;
  const hazard = {
    at: new THREE.Vector3(statue.x, b.arena.middle.y + 3, statue.z),
    r: 2.2,
    statue,
    facing: statue.facing,
    isDown: false,
    get isStopped() { return stopped > 0; },
    hit(spell) {
      if (['slash', 'ball', 'flame', 'telekinesis', 'hole'].includes(spell)) hazard.isDown = true;
      else if (spell === 'lightning') stopped = WALKERS.stopped;
      else if (spell === 'ice') stopped = WALKERS.frozen;
      else if (spell === 'storm' || spell === 'fireball') stopped = Math.max(stopped, 0.4);
    },
    update(dt, one, fight, her) {
      age += dt;
      rest -= dt;
      stopped -= dt;
      if (hazard.isDown || age > WALKERS.last) {
        statue.isGone = true;
        fight.tell('statue falls', { statue, at: hazard.at.clone() });
        return true;
      }
      if (stopped > 0) return false;
      const gap = flat(hazard.at, her.feet);
      hazard.facing = angleTo(hazard.at, her.feet);
      if (gap > WALKERS.reach - 0.6) {
        const step = Math.min(gap, WALKERS.pace * dt);
        hazard.at.x += ((her.feet.x - hazard.at.x) / gap) * step;
        hazard.at.z += ((her.feet.z - hazard.at.z) / gap) * step;
        statue.x = hazard.at.x;
        statue.z = hazard.at.z;
        statue.facing = hazard.facing;
      }
      // Its blow is shown by the arm it lifts, and by the square under it.
      if (gap > WALKERS.reach + 1) return false;
      if (rest <= -1) rest = WALKERS.rest;
      else if (rest > 0 && rest - dt <= 0) fight.strike({ at: onFloor(fight, hazard.at.x, hazard.at.z), reach: WALKERS.reach, life: 20 });
      return false;
    },
    warn(marks) { if (stopped <= 0) warnAt(marks, onFloor(b, hazard.at.x, hazard.at.z), WALKERS.reach, rest > 0 ? 1 - rest / WALKERS.rest : 0.2); },
  };
  return hazard;
}

const awake = (b) => b.hazards.filter((h) => h.statue).length;
const standing = (b) => b.arena.isle.statues.filter((s) => !s.isGone && !s.isBroken && b.arena.isle.isOn(s.x, s.z) && !b.hazards.some((h) => h.statue === s));
const statues = {
  announces: 1.5, lasts: 0.3, life: 20, cooldown: 12,
  can: (b) => awake(b) === 0 && standing(b).length > 0,
  begin(b, her) { b.data.walkers = standing(b).sort((a, c) => flat(a, her.feet) - flat(c, her.feet)).slice(0, b.form === 1 ? 2 : 3); },
  // dust falls from those that wake
  warn(b, marks) { for (const s of b.data.walkers) warnAt(marks, onFloor(b, s.x, s.z), 2.4, b.state === 'announcing' ? b.announce : 1); },
  end(b) {
    for (const s of b.data.walkers) b.add(walker(s, b));
  },
};

const hand = {
  announces: 2, lasts: 0.7, life: 30, cooldown: 5,
  begin(b, her) {
    const { middle } = b.arena;
    const at = her.feet.clone().setY(middle.y);
    const out = flat(at, middle);
    if (out > HAND.farthest) at.lerp(onFloor(b, middle.x, middle.z), 1 - HAND.farthest / out);
    b.data.blow = { at, side: handSide(middle, at), isStruck: false };
  },
  warn(b, marks) { warnAt(marks, b.data.blow.at, HAND.reach, b.state === 'announcing' ? b.announce : 1); },
  during(b) {
    const { blow } = b.data;
    if (blow.isStruck || b.share < HAND.strikes) return;
    blow.isStruck = true;
    b.strike({ at: blow.at.clone(), reach: HAND.reach, life: 30 });
    const bite = b.arena.isle.bite(angleTo(b.arena.middle, blow.at));
    b.tell('hand lands', { at: blow.at.clone(), bite });
    b.data.hand = { at: blow.at, side: blow.side, left: HAND.lies };
  },
};

const ray = {
  announces: 2, lasts: 2.5, life: 34,
  begin(b, her) {
    const eye = eyeOf(b.arena.middle);
    // it starts on one side of her and sweeps over her to the other
    b.data.ray = { from: angleTo(eye, her.feet), way: b.random() < 0.5 ? 1 : -1, late: b.data.stormed > 0 ? RAY.late : 0, angle: 0, isOn: false, hasHit: false };
    b.data.ray.angle = b.data.ray.from - (b.data.ray.way * RAY.turns) / 2;
  },
  warn(b, marks) {
    const eye = eyeOf(b.arena.middle);
    const { angle } = b.data.ray;
    const foot = onFloor(b, eye.x, eye.z);
    // as the fight's marks reckon a facing: ahead is (-sin, 0, -cos)
    marks.line(foot, Math.atan2(-Math.cos(angle), -Math.sin(angle)), 130, 1, b.state === 'announcing' ? b.announce : 1);
  },
  during(b, dt, her) {
    const { ray: one } = b.data;
    const share = Math.max(0, (b.age - one.late) / (ray.lasts - one.late));
    if (b.age < one.late) return;
    one.isOn = true;
    const before = one.angle;
    one.angle = one.from + one.way * RAY.turns * (Math.min(1, share) - 0.5);
    const eye = eyeOf(b.arena.middle);
    const her_ = angleTo(eye, her.feet);
    const swept = off(her_, one.angle) < RAY.half || off(before, her_) + off(one.angle, her_) <= off(before, one.angle) + 1e-6;
    if (one.hasHit || !swept || b.arena.isle.hides(eye, her.feet)) return;
    one.hasHit = b.strike({ at: her.feet.clone(), reach: 1, life: 34 }) !== 'missed';
  },
  end(b) { b.data.ray.isOn = false; },
};

const upside = {
  announces: 2, lasts: PULL.seconds, life: 0, cooldown: 20,
  can: (b) => Boolean(b.arena.setPull), // the switch of the pull, see arena below
  warn(b, marks) { if (b.state === 'announcing') marks.ring(b.arena.middle, 4 + 18 * b.announce); },
  during(b) {
    if (b.data.isUpside) return;
    b.data.isUpside = true;
    b.arena.setPull(true, PULL.ceiling);
  },
  end(b) {
    b.data.isUpside = false;
    b.arena.setPull(false);
  },
};

// What the diamond, her armour and her bare skin take of a hit
export function counts(b, part) {
  if (b.form === 3) return part === 'gem' ? 1 : 0;
  if (part === 'gem') return 0;
  return part === 'face' ? 0.5 : 1;
}

// What she wears that spells tear off, the outermost first
const BREAKS = ['chain_l', 'chain_r', 'shoulder_l', 'shoulder_r', 'tower_l', 'tower_r', 'collar_l', 'collar_r', 'arm_l', 'arm_r', 'horn_l', 'horn_r', 'crown'];

// The island she fights on, as an arena of the kit. catches: who falls off is thrown back and loses some life.
export function raniArena(isle = createIsle(new THREE.Vector3(0, HIGH_ABOVE, 0))) {
  const { middle } = isle;
  const arena = {
    isle, middle, radius: ISLE.radius, endsAt: 400, endsAbove: 80, ceiling: 40, sky: true, floorAt: isle.floorAt,
    stones: [],
    standAt: { x: middle.x, y: middle.y, z: middle.z + 30 },
    catches: { below: 12, life: FALLING, to: (feet) => isle.safeNear(feet.x, feet.z) },
    reached: {}, // form → the island and her armour as they were when it began
    setPull: null, // (on, ceiling): set by the region when physics and player can do it, see the plan, task 8
    tidy() { arena.setPull?.(false); },
    view: null, // what is seen of the island, made by rani-fight.js
    dropView() { // when she is back on the land
      arena.view?.dispose();
      arena.view = null;
    },
  };
  return arena;
}

// The island is whole, and so is she, when a fight begins in the first form.
const whole = { radius: ISLE.radius, bites: [] };

const HINT_EVERY = 15; // seconds; sooner again when a spell has slid off her
function hint(b, text) {
  b.say(text, 6);
  b.data.untilHint = HINT_EVERY;
}
// Who strikes her armour learns at once; who strikes a diamond knows, until only the golden blade is left.
function tellWeak(b, spell, part) {
  if (b.life <= 1 && spell !== 'slash' && !b.data.isCutTold) {
    b.data.isCutTold = true;
    hint(b, HINT.cut);
  } else if (part === 'gem') b.data.untilHint = HINT_EVERY;
  else if ((b.data.untilHint ?? 0) < HINT_EVERY - 5) hint(b, b.life <= 1 ? HINT.cut : HINT.diamonds);
}

export const BOSS = {
  id: 'demon-rani',
  name: 'The Demon Rani',
  life: LIFE,
  resume: true,
  atOnce: true, // after a fall the form begins again as soon as she stands
  forms: [
    { from: 1, order: ['meteors', 'army', 'statues', 'hand', 'ray', 'upside'], rests: 2 },
    { from: 2 / 3, order: [['meteors', 'statues'], ['army', 'ray'], ['hand', 'meteors'], ['upside', 'meteors']], rests: 2, words: 'You have broken nothing that I need.', changes: 4.2 },
    { from: 1 / 3, order: [['hand', 'meteors'], ['army', 'ray'], ['meteors', 'statues'], ['upside', 'meteors'], 'ray'], rests: 1.2, words: 'Then burn with my sky.', changes: 4.2 },
  ],
  attacks: { meteors, army, statues, hand, ray, upside },
  answers: {
    fireball: { does: 'her cloak and her hair burn, until she shakes it off', life: 60, burns: 3, tears: 0.25 },
    lightning: { does: 'it runs along her golden chains, and a link breaks', life: 75, stuns: 0.8, tears: 0.5 },
    telekinesis: { does: 'it tears at a plate of her armour', life: 60, tears: 0.7 },
    storm: { does: 'her own hair blows over her eyes, and the ray comes later', life: 12, each: true, tears: 0.05 },
    heal: { does: 'she draws her hand back and shields her eyes', life: 50, calms: 1.5 },
    slash: { does: 'it cuts armour, horns and fingers', life: 90, stuns: 0.4, tears: 0.7 },
    ice: { does: 'frost takes her, and her lying hand stays longer', life: 30, freezes: 1.6 },
    hole: { does: 'it pulls loose armour off her', life: 20, each: true, tears: 0.2 },
    ball: { does: 'it goes through her armour and takes it along', life: 130, stuns: 1, tears: 1 },
    flame: { does: 'the black flame clings and burns her armour', life: 150, stuns: 0.8, tears: 1, burns: 3 },
  },
  breaks: BREAKS,
  counts,
  onHit(b, spell, point, { part }) {
    if (b.form === 3) tellWeak(b, spell, part);
    if (spell === 'storm') b.data.stormed = 4;
    if (spell === 'heal' && b.data.hand) b.data.hand.left = 0;
    if (spell === 'ice' && part === 'hand' && b.data.hand) b.data.hand.left += HAND.held;
    (b.data.seen ??= []).push({ spell, point: point.clone() }); // for what is seen, see rani-fight.js
  },
  move() {}, // she is as a mountain
  always(b, dt) {
    const { arena, data } = b;
    if (!data.isBegun) { // a form begins with her and the island as they were then
      data.isBegun = true;
      const saved = arena.reached[b.form] ?? { island: whole, broken: [] };
      arena.isle.restore(saved.island);
      for (const group of saved.broken) b.lose(group);
      data.form = b.form;
    }
    if (b.form !== data.form && b.state !== 'changing') data.form = b.form;
    if (b.form === 3 && b.state !== 'changing') arena.isle.shrink();
    arena.reached[b.form] ??= { island: arena.isle.snapshot(), broken: [...b.broken] };
    b.at.set(arena.middle.x, arena.middle.y, arena.middle.z - ISLE.rani);
    data.stormed = Math.max(0, (data.stormed ?? 0) - dt);
    if (b.form === 3 && b.state !== 'changing' && b.state !== 'waiting') {
      data.untilHint = (data.untilHint ?? 0) - dt;
      if (data.untilHint <= 0) hint(b, b.life <= 1 ? HINT.cut : HINT.diamonds);
    }
    if (data.hand && (data.hand.left -= dt) <= 0) data.hand = null;
  },
  load: loadRani,
  shape: (scene, file) => createRaniFight(scene, file, BOSS.arena),
  reach: 16,
  high: 26, // where a meteor that she sends back strikes her: on the breastplate
  wide: 16,
  arena: raniArena(),
  entrance: {
    long: 9, again: 2,
    lines: ['So small.', 'You came all this way, little one. Look at me.'],
    at: (age, { shape, isShort }) => shape.reveal(age, isShort),
  },
  ending: {
    kind: 'own', by: ['slash'], long: 7, words: 'The sky... was never mine alone.',
    at: (age, { shape }) => shape.fallApart(age),
  },
  reward: { id: 'star-hat', name: 'The star hat and the star light', about: 'A hat the colour of stars, and a wand that shines like one. The sky over the land is clear.' },
};
