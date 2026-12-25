// What the Demon Raja wants and does: his two forms, his five attacks and how each spell works on him.
// Only rules, nothing is drawn: raja-boss.js brings them together with his body and his magic.
import * as THREE from 'three';
import { KINDS } from './creatures.js';

export const LIFE = KINDS.giant.life * 18; // so that the fight takes two to four minutes, see tests/raja-bot.test.js

// announces: seconds of warning (longer with the camera); lasts: of the attack itself; life: what it takes from her
export const ATTACKS = {
  cuts: { announces: 1, lasts: 0.45, life: 20, forms: [1, 2] },
  lines: { announces: 1.3, lasts: 1.1, life: 18, forms: [1, 2] },
  arrows: { announces: 1.2, lasts: 1.7, life: 9, forms: [1, 2] },
  star: { announces: 1.8, lasts: 0.45, life: 28, forms: [2] },
  sun: { announces: 2, lasts: 0.5, life: 34, forms: [2] },
};
const ORDER = { 1: ['cuts', 'lines', 'arrows'], 2: ['star', 'arrows', 'cuts', 'sun', 'lines'] };

// How each spell works. life: taken at once, or in a second (each: true). stuns, freezes, calms: seconds. tears: pieces of armour
export const ANSWERS = {
  fireball: { does: 'his cloak catches fire', life: 45, stuns: 0.35, tears: 0.5, burns: 3 },
  lightning: { does: 'it runs through his iron, and he stands rigid', life: 55, stuns: 0.8, tears: 0.7 },
  telekinesis: { does: 'he is too heavy, but a piece of his armour is torn at', life: 30, stuns: 0.3, tears: 1 },
  storm: { does: 'he leans against the wind and walks slowly', life: 9, each: true, slows: 0.4, tears: 0.15 },
  heal: { does: 'the light hurts him, and he shields his eyes', life: 40, calms: 1.6, tears: 0 },
  slash: { does: 'it cuts what he wears', life: 65, stuns: 0.4, tears: 1.2 },
  ice: { does: 'he is frozen, and the next hit is worse', life: 20, freezes: 1.8, tears: 0 },
  hole: { does: 'it drags him and pulls at his armour', life: 16, each: true, drags: 2.2, tears: 0.25 },
  ball: { does: 'it goes through him, and he falls back', life: 100, stuns: 1.4, tears: 1.5 },
  flame: { does: 'black fire of his own kind clings to him', life: 120, stuns: 0.8, tears: 1.5, burns: 3 }, // hers only when she fights him once more
};
const SHATTERS = 60; // more by the hit that breaks his ice
const THING = 35; // life, by what she throws, or an arrow that comes back
// He learns: when one spell has taken this share of his life, it takes little more. So none is enough alone.
export const LEARNS_AT = 0.3;
const LEARNED = 0.15;
const OPEN_HURTS = 1.4; // times, while his guard is open
const OPEN = 2; // seconds after the third cut
const KEEPS_ITS_FEET = 5; // seconds after he has staggered
export const CHANGES = 4.2; // seconds in which he bursts and rises; nothing hurts him
export const BURSTS_AT = 1.5;
const SOFT = 0.85; // after three lost fights, and nobody says so
const RESTS = { 1: 1.5, 2: 1.3 }; // seconds after an attack; in the second form after two
const PACE = { 1: 3.2, 2: 6 }; // metres a second
export const FLOATS = 0.9; // metres in the second form
const NEAR = 4; // metres: from there he cuts
export const ALOOF = 5.5; // metres beside her that he keeps while he floats: nobody has to look up between his legs
const BESIDE = 2.6; // the star comes down this far from her, on his side
const CUT = { out: 2.3, reach: 2.5, lunge: 3.2, short: 0.6, high: 3, strikes: 0.55 };
export const LINES = { count: 5, apart: 3.4, half: 0.75, long: 34, pace: 34, high: 2.2 };
export const ARROWS = { count: 8, ring: 2.3, up: 2.6, apart: 0.17, pace: 17, reach: 0.75, lasts: 3, back: 26, hurts: 30 };
export const STAR = { rises: 8, reach: 4.2, fixes: 0.7 };
export const RING = { pace: 12, far: 19, reach: 0.85, life: 16 };
export const SUN = { out: 6, up: 2, reach: 6.5, pull: 3.2, takes: 3, stuns: 3, hurts: 90 };
const HER_MIDDLE = 0.8;

const { clamp } = THREE.MathUtils;
const turnTo = (from, to, most) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);
const way = new THREE.Vector3();
export const aheadOf = (facing, out = new THREE.Vector3()) => out.set(-Math.sin(facing), 0, -Math.cos(facing));

// arena: { middle, radius, stones, box, blocked }. box: walls that he and his magic stay inside: { x0, x1, z0, z1 }.
// door: { x, half }, the open doors in the wall z1. blocked(a, b): whether something stands between two places. Both may be left out. fight: see fight.js. random: from 0 to 1. tell(what, more) for pictures.
// losses: fights that she has lost to him.
export function createRaja({ arena, fight, floorAt, random = Math.random, tell = () => {}, losses = 0 }) {
  const soft = losses >= 3 ? SOFT : 1;
  const broken = new Set(); // 'hornL', 'hornR', 'sword'
  const dealt = {}; // life that each spell has taken
  let lasts = Infinity;
  let waits = 1.5;
  let next = 0; // in ORDER
  let inARow = 0;
  let steady = 0;
  let slowed = 0;
  let frost = 0;
  let struck = false;
  let shot = 0;
  let tears = 0;
  const target = new THREE.Vector3();
  const from = new THREE.Vector3();

  const raja = {
    at: arena.middle.clone().setY(floorAt(arena.middle.x, arena.middle.z)),
    up: 0,
    facing: 0,
    velocity: new THREE.Vector3(),
    life: LIFE,
    full: LIFE,
    form: 1,
    state: 'waiting', // waiting, roaming, announcing, attacking, open, resting, stunned, frozen, calm, changing, dead
    attack: null,
    cut: 0, // of the three
    age: 0,
    share: 0,
    announce: 0,
    lines: [], // { from, ahead, long, isFrozen, isDone }
    arrows: [], // { at, velocity, age, n, isFlying, isSent, isHeld }
    rings: [], // { at, r }
    star: null, // { at, r }
    sun: null, // { at, fed, r }
    broken,
    soft,
    get isAlive() { return raja.life > 0; },
    get pull() { return raja.sun && !raja.sun.isHidden ? SUN.pull * Math.min(1, raja.sun.r) : 0; },

    begin() {
      if (raja.state !== 'waiting') return;
      go('roaming', Infinity);
    },
    hit,
    struckBy,
    feed,
    freezeLines,
    lose,
    stop, // all his magic ends
    update,
    takeArrow(arrow) { if (arrow.isFlying && !arrow.isSent) arrow.isHeld = true; },
    sendBack(arrow, velocity) {
      arrow.velocity.copy(velocity).setLength(ARROWS.back);
      Object.assign(arrow, { isHeld: false, isSent: true, isFlying: true, age: 0 });
    },
    endArrow(arrow) {
      const i = raja.arrows.indexOf(arrow);
      if (i < 0) return;
      raja.arrows.splice(i, 1);
      tell('arrow ends', arrow);
    },
  };

  function go(state, seconds) {
    if (state === 'announcing') fight.takeTurn(raja);
    else if (state !== 'attacking') fight.endTurn(raja);
    Object.assign(raja, { state, age: 0, share: 0, announce: 0 });
    lasts = seconds;
    tell(state);
  }

  function stop() {
    raja.lines = [];
    for (const arrow of [...raja.arrows]) raja.endArrow(arrow);
    raja.rings = [];
    raja.star = raja.sun = null;
    fight.endTurn(raja);
  }

  // Whatever takes life ends here. A form cannot be skipped.
  function hurt(life) {
    if (!raja.isAlive || raja.state === 'changing' || raja.state === 'waiting') return 0;
    const floor = raja.form === 1 ? raja.full / 2 : 0;
    const taken = Math.min(life * (raja.state === 'open' ? OPEN_HURTS : 1), raja.life - floor);
    raja.life -= taken;
    if (raja.life > floor) return taken;
    stop();
    if (floor > 0) {
      raja.form = 2;
      next = inARow = 0;
      go('changing', CHANGES);
    } else {
      raja.life = 0;
      go('dead', Infinity);
    }
    return taken;
  }

  // A spell reaches him. strength is 1 for a full hit; what lasts gives seconds.
  function hit(point, spell, strength = 1) {
    const answer = ANSWERS[spell];
    if (!raja.isAlive || raja.state === 'waiting' || raja.state === 'changing') return { ...answer, tears: 0 };
    const breaksIce = frost > 0 && !answer.freezes && !answer.each;
    const learned = (dealt[spell] ?? 0) >= raja.full * LEARNS_AT ? LEARNED : 1;
    let life = answer.life * strength * learned;
    if (breaksIce) {
      frost = 0;
      life += SHATTERS;
    }
    if (answer.freezes) frost = answer.freezes;
    if (answer.slows) slowed = 0.5;
    const form = raja.form;
    dealt[spell] = (dealt[spell] ?? 0) + hurt(life);
    tears += (answer.tears ?? 0) * strength * (answer.each ? 1 : learned);
    const torn = Math.floor(tears);
    tears -= torn;
    if (raja.isAlive && raja.form === form) {
      if (answer.drags) drag(point, answer.drags * strength);
      if (strength > 0.3 && !answer.each) stagger(answer);
    }
    return { ...answer, tears: torn, breaksIce, taken: life };
  }

  // He flinches, unless he has only just done so.
  function stagger({ stuns, freezes, calms }) {
    if (breaks() && steady <= 0) {
      const seconds = freezes ?? calms ?? (stuns > 0.5 ? stuns : 0);
      if (!seconds) return;
      steady = seconds + KEEPS_ITS_FEET;
      stop();
      go(freezes ? 'frozen' : calms ? 'calm' : 'stunned', seconds);
    }
  }
  const breaks = () => ['roaming', 'announcing', 'resting', 'open'].includes(raja.state);

  // Something that is no spell: a thing she has thrown, or an arrow that comes back
  function struckBy(point, life = THING) {
    if (!raja.isAlive || raja.state === 'waiting' || raja.state === 'changing') return;
    tell('struck', { point });
    hurt(life);
    if (raja.isAlive) stagger({ stuns: 0.7 });
  }

  // Something falls into the black sun.
  function feed(much = 1) {
    const { sun } = raja;
    if (!sun) return;
    sun.fed += much;
    if (sun.fed < SUN.takes) return;
    tell('sun bursts', sun);
    raja.sun = null;
    go('stunned', SUN.stuns);
    steady = SUN.stuns + 1;
    hurt(SUN.hurts);
  }

  // Ice near a line of fire holds it.
  function freezeLines(point, reach = 4) {
    let count = 0;
    for (const line of raja.lines) {
      if (line.isFrozen || distanceTo(line, point).aside > reach) continue;
      line.isFrozen = true;
      count += 1;
      tell('line frozen', line);
    }
    return count;
  }

  // What breaks off him weakens him.
  function lose(what) {
    if (broken.has(what)) return;
    broken.add(what);
    tell('loses', { what });
  }
  const horns = () => ['hornL', 'hornR'].filter((h) => broken.has(h)).length;

  function distanceTo(line, { x, z }) {
    const [dx, dz] = [x - line.from.x, z - line.from.z];
    const along = dx * line.ahead.x + dz * line.ahead.z;
    return { along, aside: Math.abs(dx * line.ahead.z - dz * line.ahead.x) };
  }

  function strike(blow, feet) {
    const result = fight.strike({ ...blow, life: blow.life * soft, from: raja }, feet);
    if (result !== 'missed') tell(result, blow);
    return result;
  }

  // ---- Moving ----
  const inBox = (place, margin = 1.6) => {
    const { box } = arena;
    if (!box) return place;
    place.x = clamp(place.x, box.x0 + margin, box.x1 - margin);
    place.z = clamp(place.z, box.z0 + margin, box.z1 - margin);
    return place;
  };
  const isOutside = ({ x, z }) => Boolean(arena.box) && (x < arena.box.x0 || x > arena.box.x1 || z < arena.box.z0 || z > arena.box.z1);
  // His arrows fly out through the open doors.
  const isInDoors = ({ x, z }) => Boolean(arena.door) && z > arena.box.z1 && (z > arena.box.z1 + 2 || Math.abs(x - arena.door.x) < arena.door.half);
  const isBlocked = (a, b) => Boolean(arena.blocked?.(a, b));
  // How far a line runs before a wall or a pillar ends it
  function freeLength(start, ahead, long) {
    if (!arena.box && !arena.blocked) return long;
    const at = new THREE.Vector3();
    const before = start.clone();
    for (let d = 0.5; d <= long; d += 0.5) {
      at.copy(start).addScaledVector(ahead, d);
      if (isOutside(at) || isBlocked(before, at)) return d - 0.5;
      before.copy(at);
    }
    return long;
  }
  function keepIn() {
    const { middle, radius, stones } = arena;
    const { at } = raja;
    const out = Math.hypot(at.x - middle.x, at.z - middle.z);
    if (out > radius) {
      at.x = middle.x + ((at.x - middle.x) / out) * radius;
      at.z = middle.z + ((at.z - middle.z) / out) * radius;
    }
    inBox(at);
    if (raja.form === 1 || arena.box) for (const stone of stones) { // in the open he floats over them
      const apart = Math.hypot(at.x - stone.x, at.z - stone.z);
      const room = stone.r + 0.9;
      if (apart >= room || apart < 0.01) continue;
      at.x = stone.x + ((at.x - stone.x) / apart) * room;
      at.z = stone.z + ((at.z - stone.z) / apart) * room;
    }
    at.y = floorAt(at.x, at.z);
  }
  function drag(point, much) {
    way.subVectors(point, raja.at).setY(0).clampLength(0, much);
    raja.at.add(way);
    keepIn();
  }
  const look = (dt, her, pace) => { raja.facing = turnTo(raja.facing, Math.atan2(raja.at.x - her.feet.x, raja.at.z - her.feet.z), pace * dt); };

  function walk(dt, her, near) {
    way.subVectors(her.feet, raja.at).setY(0);
    const gap = way.length();
    const pace = PACE[raja.form] * (slowed > 0 ? ANSWERS.storm.slows : 1);
    const share = clamp((gap - near) / 2, -0.6, 1);
    way.setLength(pace * share);
    raja.velocity.lerp(way, 1 - Math.exp(-dt * 4));
    raja.at.addScaledVector(raja.velocity, dt);
    keepIn();
  }

  // ---- The attacks ----
  const attackNow = () => ORDER[raja.form][next % ORDER[raja.form].length];

  function announce(her, name) {
    raja.attack = name;
    const seconds = fight.announceTime(ATTACKS[name].announces);
    go('announcing', seconds);
    BEGIN[name]?.(her);
  }

  function beside(her, out) {
    way.subVectors(raja.at, her.feet).setY(0);
    if (way.lengthSq() < 0.01) way.set(0, 0, -1);
    out.copy(her.feet).addScaledVector(way.normalize(), BESIDE);
    inBox(out);
    return out.setY(floorAt(out.x, out.z));
  }

  const BEGIN = {
    lines(her) {
      aheadOf(Math.atan2(raja.at.x - her.feet.x, raja.at.z - her.feet.z), way);
      const ahead = way.clone();
      const [sx, sz] = [ahead.z, -ahead.x];
      // One of them runs right under her.
      const under = (her.feet.x - raja.at.x) * sx + (her.feet.z - raja.at.z) * sz;
      raja.lines = Array.from({ length: LINES.count }, (_, i) => {
        const aside = under + (i - (LINES.count - 1) / 2) * LINES.apart;
        const start = new THREE.Vector3(raja.at.x + sx * aside, raja.at.y, raja.at.z + sz * aside);
        return { from: start, ahead, long: freeLength(start, ahead, LINES.long), isFrozen: false, isDone: false };
      }).filter((line) => line.long > 1);
    },
    arrows() {
      const count = ARROWS.count - horns() * 2;
      raja.arrows = Array.from({ length: count }, (_, n) => ({ at: new THREE.Vector3(), velocity: new THREE.Vector3(), age: 0, n, count, isFlying: false, isSent: false, isHeld: false }));
      shot = 0;
      placeArrows();
    },
    star(her) { raja.star = { at: beside(her, new THREE.Vector3()), r: 0 }; },
    sun(her) {
      way.subVectors(her.feet, raja.at).setY(0).normalize();
      const at = inBox(raja.at.clone().addScaledVector(way, SUN.out), 1.6);
      at.y = floorAt(at.x, at.z) + SUN.up;
      raja.sun = { at, fed: 0, r: 0 };
    },
  };

  // Those that have not flown yet stand in a circle round him.
  function placeArrows() {
    for (const arrow of raja.arrows) {
      if (arrow.isFlying || arrow.isHeld || arrow.isSent) continue;
      const angle = (arrow.n / arrow.count) * Math.PI * 2;
      const side = Math.sin(angle) * ARROWS.ring;
      arrow.at.set(raja.at.x + Math.cos(raja.facing) * side, raja.at.y + raja.up + ARROWS.up + Math.cos(angle) * ARROWS.ring * 0.7, raja.at.z - Math.sin(raja.facing) * side);
    }
  }

  const DURING = {
    cuts(dt, her) {
      const long = broken.has('sword') ? CUT.short : 1;
      const t = Math.min(1, raja.share / CUT.strikes);
      way.copy(from).lerp(target, t);
      raja.at.copy(way);
      keepIn();
      if (struck || raja.share < CUT.strikes) return;
      struck = true;
      aheadOf(raja.facing, way);
      const at = raja.at.clone().addScaledVector(way, CUT.out * long);
      at.y += Math.max(0, raja.up - FLOATS);
      tell('cuts', { at, reach: CUT.reach * long });
      // A blade reaches as far up as it is high.
      const high = her.feet.y - at.y;
      if (high < CUT.high) at.y += Math.max(0, high);
      strike({ at, reach: CUT.reach * long, life: ATTACKS.cuts.life }, her.feet);
    },
    lines(dt, her) {
      for (const line of raja.lines) {
        if (line.isFrozen || line.isDone) continue;
        const { along, aside } = distanceTo(line, her.feet);
        const front = raja.age * LINES.pace;
        if (along < 0 || along > line.long || along > front || aside > LINES.half) continue;
        line.isDone = true;
        if (her.feet.y - floorAt(her.feet.x, her.feet.z) > LINES.high) continue;
        strike({ at: her.feet.clone(), reach: 0.5, life: ATTACKS.lines.life }, her.feet);
      }
    },
    arrows() {
      while (shot < raja.arrows.length + 0 && raja.age >= shot * ARROWS.apart) shot += 1;
    },
    star(dt, her) {
      const { star } = raja;
      if (!star) return;
      raja.up = (1 - raja.share ** 2) * STAR.rises;
      raja.at.lerpVectors(from, star.at, raja.share);
      raja.at.y = floorAt(raja.at.x, raja.at.z);
      if (raja.share < 1) return;
      raja.up = 0;
      tell('star lands', star);
      strike({ at: star.at.clone(), reach: STAR.reach, life: ATTACKS.star.life }, her.feet);
      raja.rings.push({ at: star.at.clone(), r: STAR.reach, far: RING.far, isPast: false });
      raja.star = null;
    },
    sun(dt, her) {
      const { sun } = raja;
      if (!sun || raja.share < 1) return;
      tell('sun breaks', sun);
      if (!isBlocked(sun.at, her.feet)) strike({ at: sun.at.clone().setY(sun.at.y - SUN.up), reach: SUN.reach, life: ATTACKS.sun.life }, her.feet);
      raja.sun = null;
    },
  };

  function updateArrows(dt, her) {
    placeArrows();
    let launched = 0;
    for (const arrow of [...raja.arrows]) {
      if (!arrow.isFlying && !arrow.isHeld && !arrow.isSent) {
        if (raja.state !== 'attacking' || arrow.n > raja.age / ARROWS.apart || launched > 0) continue;
        launched += 1;
        arrow.isFlying = true;
        arrow.velocity.copy(her.feet).setY(her.feet.y + HER_MIDDLE).sub(arrow.at).setLength(ARROWS.pace * (1 - horns() * 0.15));
        tell('arrow flies', arrow);
      }
      if (arrow.isHeld || !arrow.isFlying) continue;
      arrow.age += dt;
      if (arrow.isSent) {
        way.copy(raja.at).setY(raja.at.y + raja.up + 1.8).sub(arrow.at);
        if (way.lengthSq() < 4) {
          struckBy(arrow.at, ARROWS.hurts);
          raja.endArrow(arrow);
          continue;
        }
        // It finds its way back when she throws it about his way.
        if (way.angleTo(arrow.velocity) < 0.9) arrow.velocity.lerp(way.setLength(ARROWS.back), 1 - Math.exp(-dt * 8)).setLength(ARROWS.back);
      }
      way.copy(arrow.at);
      arrow.at.addScaledVector(arrow.velocity, dt);
      if ((isOutside(arrow.at) && !isInDoors(arrow.at)) || (!arrow.isSent && isBlocked(way, arrow.at))) {
        raja.endArrow(arrow);
        continue;
      }
      if (!arrow.isSent) {
        const result = strike({ at: way.copy(arrow.at).setY(arrow.at.y - HER_MIDDLE).clone(), reach: ARROWS.reach, life: ATTACKS.arrows.life * (1 - horns() * 0.25) }, her.feet);
        if (result === 'hurt') {
          raja.endArrow(arrow);
          continue;
        }
        if (result !== 'missed') arrow.isSent = null; // it has passed her
      }
      if (arrow.age > ARROWS.lasts || arrow.at.y < floorAt(arrow.at.x, arrow.at.z)) raja.endArrow(arrow);
    }
  }

  function updateRings(dt, her) {
    for (const ring of raja.rings) {
      ring.r += RING.pace * dt;
      if (ring.isPast) continue;
      way.subVectors(her.feet, ring.at).setY(0);
      const gap = Math.max(0.01, way.length());
      const x = ring.at.x + (way.x / gap) * ring.r;
      const z = ring.at.z + (way.z / gap) * ring.r;
      const result = strike({ at: new THREE.Vector3(x, floorAt(x, z), z), reach: RING.reach, life: RING.life }, her.feet);
      if (result !== 'missed') ring.isPast = true;
    }
    raja.rings = raja.rings.filter(({ r, far }) => r < far);
  }

  function attack(her) {
    go('attacking', ATTACKS[raja.attack].lasts);
    struck = false;
    from.copy(raja.at);
    if (raja.attack === 'cuts') {
      aheadOf(raja.facing, way);
      const gap = Math.hypot(her.feet.x - raja.at.x, her.feet.z - raja.at.z);
      const lunge = clamp(gap - CUT.out, 0, CUT.lunge * (broken.has('sword') ? CUT.short : 1));
      target.copy(raja.at).addScaledVector(way, lunge);
    }
  }

  function done(her) {
    if (raja.attack === 'cuts' && raja.cut < 2) {
      raja.cut += 1;
      announce(her, 'cuts');
      return;
    }
    const third = raja.attack === 'cuts';
    raja.cut = 0;
    next += 1;
    inARow += 1;
    if (third) return go('open', OPEN);
    if (raja.form === 2 && inARow < 2) return announce(her, attackNow());
    go('resting', RESTS[raja.form]);
  }

  function update(dt, her) {
    if (raja.state === 'waiting') return look(dt, her, 2);
    raja.age += dt;
    raja.share = Math.min(1, raja.age / lasts);
    steady -= dt;
    slowed -= dt;
    frost = Math.max(0, frost - dt);
    const isOver = raja.age >= lasts;
    // He floats only well away from her; to cut, or when she runs under him, he comes down.
    if (raja.form === 2 && !raja.star && raja.isAlive && raja.state !== 'changing') {
      const gap = Math.hypot(her.feet.x - raja.at.x, her.feet.z - raja.at.z);
      const isDown = raja.attack === 'cuts' && ['announcing', 'attacking', 'open'].includes(raja.state) || gap < ALOOF;
      raja.up += ((isDown ? 0 : FLOATS) - raja.up) * (1 - Math.exp(-dt * (isDown ? 12 : 1.5)));
    } else if (raja.state === 'changing') raja.up += (FLOATS - raja.up) * (1 - Math.exp(-dt * 1.5));
    updateArrows(dt, her);
    updateRings(dt, her);
    if (raja.sun) {
      raja.sun.r = Math.min(1.5, raja.sun.r + dt * 0.8);
      raja.sun.isHidden = isBlocked(raja.sun.at, her.feet);
    }
    if (raja.star) raja.star.r = STAR.reach * Math.min(1, raja.state === 'announcing' ? raja.share / STAR.fixes : 1);
    switch (raja.state) {
      case 'roaming': {
        const name = attackNow();
        const gap = Math.hypot(her.feet.x - raja.at.x, her.feet.z - raja.at.z);
        walk(dt, her, name === 'cuts' ? NEAR : raja.form === 2 ? 8.5 : 8);
        look(dt, her, 3);
        waits -= dt;
        if (name === 'cuts' && gap > NEAR + 2.5 && raja.age > 3.5) next += 1; // she keeps away from his sword, or stands outside the doors
        else if (waits <= 0 && (name !== 'cuts' || gap < NEAR + 2.5) && fight.isOn) {
          inARow = 0;
          announce(her, name);
        }
        break;
      }
      case 'announcing': {
        raja.announce = raja.share;
        raja.velocity.set(0, 0, 0);
        const name = raja.attack;
        // At the end of it he does not turn any more: a leap to the side gets her away.
        if (raja.share < (name === 'cuts' ? 0.65 : 0.8)) look(dt, her, name === 'cuts' ? 4 : 2);
        if (name === 'star') {
          const { star } = raja;
          raja.up = STAR.rises * Math.sin(Math.min(1, raja.share * 1.4) * Math.PI / 2);
          if (raja.share < STAR.fixes) beside(her, star.at);
        }
        if (name === 'cuts') { // he comes near while he draws back
          const gap = Math.hypot(her.feet.x - raja.at.x, her.feet.z - raja.at.z);
          if (gap > NEAR && raja.share < 0.65) walk(dt * 0.6, her, NEAR);
        }
        if (isOver) attack(her);
        break;
      }
      case 'attacking':
        DURING[raja.attack](dt, her);
        if (!isOver) break;
        if (raja.attack === 'lines') raja.lines = [];
        done(her);
        break;
      case 'changing':
        raja.velocity.set(0, 0, 0);
        look(dt, her, 2);
        if (raja.age - dt < BURSTS_AT && raja.age >= BURSTS_AT) tell('bursts');
        if (isOver) {
          waits = 0.6;
          go('roaming', Infinity);
        }
        break;
      case 'open':
      case 'resting':
      case 'stunned':
      case 'calm':
      case 'frozen':
        raja.velocity.set(0, 0, 0);
        if (raja.state === 'resting') look(dt, her, 1.5);
        if (isOver) {
          waits = 0;
          go('roaming', Infinity);
        }
        break;
      default: // dead
    }
  }

  raja.facing = 0;
  return raja;
}
