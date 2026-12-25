// What the creatures of the old ring want and do: whom they go round, when they attack, and how each spell works on them.
// Only rules, nothing is drawn: their pieces are in creature-shapes.js, and foes.js brings both together.
import * as THREE from 'three';

export const MOST = 8; // awake at once

// life: how much she has to take away. pace: metres per second. near: how close it likes to be. wide: its half width.
// attack: seconds it announces, lasts and rests; waits: seconds from one to the next; life: what it takes from her
export const KINDS = {
  wolf: { life: 72, pace: 8, quick: 16, turn: 6, near: 7, wide: 0.8, from: 10.5, attack: { announces: 0.8, lasts: 0.55, rests: 1.1, waits: [1.2, 3], life: 18 }, limb: 14, vital: ['head', 'chest'], shatters: 999 },
  ghost: { life: 66, pace: 3.6, quick: 5, turn: 3, near: 9, wide: 0.6, from: 16, attack: { announces: 1, lasts: 1.7, rests: 0.9, waits: [2, 4], life: 14 }, limb: 0, vital: [], shatters: 999 },
  giant: { life: 300, pace: 2.1, quick: 4, turn: 1.3, near: 6, wide: 1.6, from: 12, attack: { announces: 1.3, lasts: 1.6, rests: 1.6, waits: [1.4, 2.6], life: 26 }, limb: 30, vital: ['chest', 'head'], shatters: 45 },
  // The shadow knight. attack is his wide cut, thrust the other one.
  knight: { life: 150, pace: 2.9, quick: 6, turn: 1.7, near: 2.8, wide: 0.8, from: 5.6, attack: { announces: 1.1, lasts: 0.8, rests: 1.7, waits: [0.8, 2], life: 22 }, thrust: { announces: 0.9, lasts: 0.7, rests: 1.5, waits: [0.8, 2], life: 18 }, limb: 0, vital: [], shatters: 40 },
};
// A kind that a region brings, see groups.js
const RULES = { pace: 3, quick: 6, turn: 2.5, near: 4, wide: 0.8, from: 8, half: 1, limb: 0, vital: [], shatters: 30, round: 0.5 };
const ATTACK = { announces: 1, lasts: 0.6, rests: 1.4, waits: [1, 2.5], life: 18, range: [0, Infinity], strikesAt: 0.5, ahead: 1.2, reach: 1.5 };
const SPELLS_ANSWERED = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
export function addKind(id, { answers, attacks, ...rules }) {
  if (!rules.life) throw new Error(`${id}: no life`);
  const missing = SPELLS_ANSWERED.filter((spell) => !answers?.[spell]?.does);
  if (missing.length) throw new Error(`${id}: no answer to ${missing.join(', ')}`);
  const own = Object.fromEntries(Object.entries(attacks ?? {}).map(([name, attack]) => [name, { ...ATTACK, ...attack }]));
  const list = Object.values(own);
  if (!list.length) throw new Error(`${id}: no attack`);
  if (list.some((attack) => attack.announces < 0.5)) throw new Error(`${id}: every attack is announced for 0.5 s or more`);
  KINDS[id] = { ...RULES, ...rules, attacks: own, attack: list[0] };
  ANSWERS[id] = answers;
}

export const SHIELD = 100; // what his shield stands before it breaks

// What wakes when she lays her hand on the middle stone, one round after the other
export const ROUNDS = [
  ['wolf', 'wolf', 'wolf'],
  ['ghost', 'ghost'],
  ['giant'],
  ['wolf', 'wolf', 'wolf', 'ghost', 'ghost'],
  ['wolf', 'wolf', 'wolf', 'wolf', 'ghost', 'ghost', 'ghost', 'giant'],
];

// How each spell works. does: in words, each its own. life: taken at once, or in a second (each: true).
// burns: seconds on fire. stuns, calms, freezes: seconds. breaks: pieces that come off. lifts: telekinesis takes all of it.
// drags: metres a second to the middle of a storm or black hole
export const ANSWERS = {
  wolf: {
    fireball: { does: 'dry roots burn like tinder', life: 34, burns: 4.5, stuns: 0.5, breaks: 5 },
    lightning: { does: 'its thorns stand on end and break', life: 24, stuns: 1, breaks: 4 },
    telekinesis: { does: 'the whole wolf is lifted and thrown', life: 0, lifts: true, breaks: 0 },
    storm: { does: 'it runs round in the whirlwind and cannot leap', life: 12, each: true, drags: 7, breaks: 3 },
    heal: { does: 'its thorns flower, and it sits down', life: 0, calms: 4.5, breaks: 0 },
    slash: { does: 'cut in two', life: 60, stuns: 0.8, breaks: 6 },
    ice: { does: 'frozen as it stands, and brittle', life: 4, freezes: 5, breaks: 0 },
    hole: { does: 'dragged over the ground and unravelled', life: 34, each: true, drags: 9, breaks: 9 },
    ball: { does: 'nothing is left where it went through', life: 90, stuns: 0.6, breaks: 8 },
    flame: { does: 'the black fire eats through its roots, and it falls to ash', life: 56, burns: 8, stuns: 0.6, breaks: 7 },
  },
  ghost: {
    fireball: { does: 'the hem catches fire, and it flutters', life: 12, burns: 2, stuns: 0.4, breaks: 2 },
    lightning: { does: 'its lantern cracks with light', life: 34, stuns: 1.3, breaks: 4 },
    telekinesis: { does: 'it is shaken like a sheet', life: 6, lifts: true, breaks: 0 },
    storm: { does: 'blown about, and torn', life: 9, each: true, drags: 9, breaks: 4 },
    heal: { does: 'its lost light remembers the way home', life: 26, calms: 2, breaks: 0 },
    slash: { does: 'strips are cut from its cloak', life: 22, stuns: 0.5, breaks: 6 },
    ice: { does: 'stiff as a board, its light grows small', life: 8, freezes: 6, breaks: 0 },
    hole: { does: 'drawn in at once, for it weighs nothing', life: 40, each: true, drags: 14, breaks: 8 },
    ball: { does: 'put out', life: 100, stuns: 0.5, breaks: 9 },
    flame: { does: 'its cold light burns black from the inside', life: 46, burns: 6, stuns: 1, breaks: 5 },
  },
  giant: {
    fireball: { does: 'its moss burns away', life: 14, burns: 3, breaks: 2 },
    lightning: { does: 'a stone splits off', life: 20, stuns: 0.8, breaks: 3 },
    telekinesis: { does: 'one stone is pulled out of it', life: 14, stuns: 0.3, breaks: 0 },
    storm: { does: 'it leans against the wind and loses moss and pebbles', life: 6, each: true, drags: 0.6, breaks: 1.2 },
    heal: { does: 'moss grows over its eyes, and it sleeps as a hill', life: 0, calms: 5, breaks: 0 },
    slash: { does: 'an arm or a leg is cut off', life: 30, stuns: 0.4, breaks: 3 },
    ice: { does: 'one limb is frozen, and the next hit breaks it', life: 6, freezes: 2.5, breaks: 0 },
    hole: { does: 'too heavy to be moved, so it goes stone by stone', life: 22, each: true, drags: 0, breaks: 4 },
    ball: { does: 'a round hole in it', life: 100, stuns: 1.2, breaks: 2 },
    flame: { does: 'the dragon coils round it, and its moss and stones glow black', life: 75, burns: 12, stuns: 1.4, breaks: 4 },
  },
  // shield: what a spell takes off his shield when that stops it; telekinesis goes past it
  knight: {
    fireball: { does: 'his old cloak burns, and the black plates glow', life: 22, burns: 2.5, stuns: 0.4, breaks: 2, shield: 34 },
    lightning: { does: 'light runs through the iron, and plates spring off', life: 30, stuns: 1.2, breaks: 4, shield: 40 },
    telekinesis: { does: 'he is lifted, shield and all, and his armour clatters', life: 4, lifts: true, breaks: 0 },
    storm: { does: 'the wind gets inside him and tugs at the plates', life: 9, each: true, drags: 2.5, breaks: 2.5, shield: 20 },
    heal: { does: 'the purple fire grows quiet, and he kneels', life: 0, calms: 4.5, breaks: 0, shield: 15 },
    slash: { does: 'a plate is cut clean off him', life: 36, stuns: 0.5, breaks: 4, shield: 100 },
    ice: { does: 'frost fills the empty armour, and he stands like a statue', life: 6, freezes: 4, breaks: 0, shield: 34 },
    hole: { does: 'the fire is drawn out of him, and the armour comes apart', life: 26, each: true, drags: 4, breaks: 5, shield: 40 },
    ball: { does: 'a clean hole through the black iron', life: 90, stuns: 1, breaks: 3, shield: 100 },
    flame: { does: 'the black fire drinks his purple one, and the iron runs like wax', life: 60, burns: 9, stuns: 1, breaks: 5, shield: 60 },
  },
};
// For a kind that says nothing about a spell, so that nothing fails
export const OTHERWISE = { does: 'it is hurt', life: 30, stuns: 0.4, breaks: 2 };

const WAKES = 1.5; // seconds
const KEEPS_ITS_FEET = 2.6; // seconds after it has staggered
const HALF_THERE = 0.35; // so much of a spell counts while it rises
const LEAVES = 1.4;
const GATHERS = 1.1;
const PAUSE = 0.7; // seconds between the beginnings of two attacks
const UNSEEN = 2.5; // seconds more that one behind her back waits
const FIRE = 5; // life a second
const BRITTLE = 8; // seconds a limb of a giant stays brittle
export const STRIKES_AT = 0.8; // of its leap; then a wolf is where she stood
const LEADS = 0.32; // seconds: it leaps where she will be
const LEAP_ARC = 1; // metres
const LEAP_UP = 6; // metres it can reach up
const LANDS_ON = 1.6; // metres further than where it struck
const MOUTH = 1.5; // metres
const LIGHT = { count: 3, apart: 0.24, pace: 7.5, turn: 0.55, lasts: 4, reach: 0.95, back: 20, hurts: 17, catches: 1.5 };
export const RING = { pace: 11, far: 17, reach: 0.85, inAir: 2.2 };
// cut: a wide sweep, ahead metres before him. thrust: he lunges, and the point of the sword is ahead of him.
const CUT = { strikes: 0.3, ahead: 1.8, reach: 2.4 }; // seconds after he begins
const THRUST = { strikes: 0.2, lunge: 3.2, takes: 0.3, ahead: 1.6, reach: 1.1 };
const THRUSTS_FROM = 3.4; // metres: further away he thrusts, nearer he mostly cuts
const GUARDS = 0.3; // cosine: so far to each side of where he faces the shield is
const SHIELD_STAGGERS = 1.4; // seconds
const HER_MIDDLE = 0.8; // metres above her feet

const { clamp, smoothstep } = THREE.MathUtils;
const turnTo = (from, to, most) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);
const way = new THREE.Vector3();
const wish = new THREE.Vector3();

// All that is awake at one place. arena: { middle, radius, stones }: they never leave it, and go round its stones { x, z, r, high }.
// The arena may change while nobody is awake. tell(what, who, more) for pictures.
export function createPack({ arena, fight, floorAt, random = Math.random, tell = () => {} }) {
  let creatures = [];
  let lights = []; // { at, velocity, from, age, isSent, isHeld, isPast }
  let rings = []; // { at, r, y, far, isPast }
  let untilNext = 0;
  let herFeet = null; // where she was in the last picture
  const between = ([least, most]) => least + random() * (most - least);

  function create(kind, at) {
    const own = KINDS[kind];
    const { attack } = own;
    const isHeavy = kind === 'giant' || Boolean(own.heavy);
    const lost = new Set(); // limbs
    const from = new THREE.Vector3();
    const target = new THREE.Vector3();
    let lasts = WAKES; // the state it is in, in seconds
    let waits = between(attack.waits) * 0.3 + creatures.length * 0.5; // the first one comes soon
    let side = random() < 0.5 ? -1 : 1;
    let untilTurn = 2 + random() * 3;
    let thrown = 0; // lights of this attack
    let hasStruck = false;
    let frost = 0;
    let far = 0; // to her
    let steady = 0; // seconds in which it does not stagger again

    const creature = {
      kind,
      at: at.clone().setY(floorAt(at.x, at.z)), // where its feet are, or what it floats over
      up: 0, // metres above the ground
      velocity: new THREE.Vector3(),
      facing: Math.atan2(at.x - arena.middle.x, at.z - arena.middle.z), // to the middle
      life: own.life,
      full: own.life,
      shield: own.shield ?? (kind === 'knight' ? SHIELD : 0),
      move: 'cut', // which of his attacks a knight makes
      state: 'waking',
      age: 0, // seconds in this state
      share: 0, // of it, from 0 to 1
      announce: 0,
      burning: 0,
      side: 1, // the arm a giant strikes with, if only one is left
      lost,
      get isAlive() { return creature.life > 0; },
      get isBrittle() { return frost > 0; },
      get isStill() { return creature.state === 'frozen'; },
      go,
      hit,
      stagger,
      loses,
      guards,
      breakShield,
      update,
      // Telekinesis has it, and lets it go.
      lift() { if (creature.isAlive) go('lifted', Infinity); },
      throw() { if (creature.isAlive) go('thrown', 6); },
      land(speed) {
        if (creature.state !== 'thrown') return;
        hurt(clamp(speed * 1.5, 8, 42));
        if (creature.isAlive) go('gathering', GATHERS);
      },
    };

    function go(state, seconds) {
      if (state !== 'attacking') fight.endTurn(creature);
      if (state === 'announcing') fight.takeTurn(creature);
      Object.assign(creature, { state, age: 0, share: 0, announce: 0 });
      lasts = seconds;
      tell(state, creature);
    }

    function hurt(life) {
      if (!creature.isAlive) return;
      creature.life = Math.max(0, creature.life - life);
      if (creature.life > 0) return;
      go('dead', Infinity);
    }

    // Whether his shield is between him and a blow from there: from her, and for what lasts from where that is
    function guards(source) {
      if (creature.shield <= 0 || creature.state === 'lifted' || creature.state === 'thrown') return false;
      const dx = source.x - creature.at.x;
      const dz = source.z - creature.at.z;
      return (-Math.sin(creature.facing) * dx - Math.cos(creature.facing) * dz) / (Math.hypot(dx, dz) || 1) > GUARDS;
    }

    function breakShield(by = SHIELD) {
      if (creature.shield <= 0 || (creature.shield -= by) > 0) return;
      creature.shield = 0;
      tell('shield breaks', creature);
      steady = 0;
      if (creature.isAlive) stagger(SHIELD_STAGGERS);
    }

    // A spell reaches it. strength is 1 for a full hit; what works for a while gives seconds. Returns how it answers.
    function hit(point, spell, strength = 1) {
      const answer = ANSWERS[kind]?.[spell] ?? OTHERWISE;
      if (!creature.isAlive || creature.state === 'leaving') return { ...answer, breaks: 0 };
      if (answer.shield && guards(answer.each || !herFeet ? point : herFeet)) {
        tell('blocked', creature, { point, spell });
        breakShield(answer.shield * strength);
        return { ...answer, breaks: 0, burns: 0, isBlocked: true };
      }
      const breaksIce = frost > 0 && !answer.freezes && !answer.calms;
      const life = answer.life * strength * (creature.state === 'waking' ? HALF_THERE : 1) + (breaksIce ? own.shatters : 0);
      if (breaksIce) frost = 0;
      const wasBusy = creature.state;
      if (answer.freezes) frost = isHeavy ? BRITTLE : answer.freezes;
      if (answer.burns) creature.burning = Math.max(creature.burning, answer.burns * Math.min(1, strength * 1.3));
      tell('hit', creature, { point, spell, strength, breaksIce });
      creature.diesInIce = breaksIce;
      hurt(life);
      if (creature.isAlive && wasBusy !== 'waking' && wasBusy !== 'lifted' && wasBusy !== 'thrown') {
        if (answer.freezes) go('frozen', answer.freezes);
        else if (answer.calms) go('calm', answer.calms);
        else if (answer.drags !== undefined && answer.each) { if (wasBusy !== 'swept' || lasts - creature.age < 0.2) sweep(point, answer.drags); }
        else if (strength > 0.3) stagger(answer.stuns);
      }
      if (answer.each && answer.drags) from.copy(point);
      return { ...answer, breaks: answer.breaks * strength, breaksIce };
    }

    function stagger(seconds) {
      if (!seconds || steady > 0) return;
      steady = seconds + KEEPS_ITS_FEET;
      go('stunned', seconds);
    }

    function sweep(point, drags) {
      if (isHeavy) { // it only leans against it
        creature.leansFrom = point.clone();
        if (creature.state !== 'announcing' && creature.state !== 'attacking') go('swept', 0.5);
        return;
      }
      if (creature.state === 'swept') lasts = creature.age + 0.5;
      else go('swept', 0.5);
      creature.drags = drags;
    }

    // Half of the pieces of a limb are gone, so all of it is.
    function loses(limb) {
      if (lost.has(limb) || !creature.isAlive) return;
      lost.add(limb);
      tell('loses', creature, { limb });
      hurt(own.vital.includes(limb) ? creature.life : own.limb);
      if (kind === 'giant' && lost.has('armL') && lost.has('armR')) hurt(creature.life);
      if (creature.isAlive && ['announcing', 'attacking'].includes(creature.state)) go('stunned', 0.9);
    }
    const legsLost = () => [...lost].filter((limb) => limb.startsWith('leg')).length;

    // Goes on, softly, to where `wish` points (metres per second).
    function walk(dt) {
      for (const other of creatures) { // not into each other
        if (other === creature) continue;
        const apart = way.subVectors(creature.at, other.at).setY(0).length();
        const room = own.wide + KINDS[other.kind].wide + 0.8;
        if (apart < room && apart > 0.01) wish.addScaledVector(way, ((room - apart) / apart) * 5);
      }
      for (const stone of arena.stones) {
        const apart = Math.hypot(creature.at.x - stone.x, creature.at.z - stone.z);
        const room = own.wide + stone.r + 0.7;
        if (apart < room && apart > 0.01) wish.add(way.set(creature.at.x - stone.x, 0, creature.at.z - stone.z).multiplyScalar(((room - apart) / apart) * 7));
      }
      const share = 1 - legsLost() * (isHeavy ? 1 : 0.3);
      wish.setY(0).clampLength(0, own.pace * Math.max(0, share));
      const { velocity } = creature;
      way.subVectors(wish, velocity).clampLength(0, own.quick * dt);
      velocity.add(way);
      move(velocity.x * dt, velocity.z * dt);
    }

    function move(dx, dz) {
      const { at: place } = creature;
      place.x += dx;
      place.z += dz;
      const { middle, radius } = arena;
      const out = Math.hypot(place.x - middle.x, place.z - middle.z);
      if (out > radius) {
        place.x = middle.x + ((place.x - middle.x) / out) * radius;
        place.z = middle.z + ((place.z - middle.z) / out) * radius;
      }
      for (const stone of arena.stones) { // never through one
        const apart = Math.hypot(place.x - stone.x, place.z - stone.z);
        const room = stone.r + own.wide * 0.4;
        if (apart >= room || apart < 0.01 || creature.up > stone.high) continue;
        place.x = stone.x + ((place.x - stone.x) / apart) * room;
        place.z = stone.z + ((place.z - stone.z) / apart) * room;
      }
      place.y = floorAt(place.x, place.z);
    }

    const look = (dt, x, z, share = 1) => { creature.facing = turnTo(creature.facing, Math.atan2(-x, -z), own.turn * share * dt); };
    const lookAtHer = (dt, her, share) => look(dt, her.feet.x - creature.at.x, her.feet.z - creature.at.z, share);

    // Round her, at the distance it likes
    function roam(dt, her) {
      if ((untilTurn -= dt) < 0) {
        untilTurn = 2.5 + random() * 4;
        side = -side;
      }
      way.subVectors(her.feet, creature.at).setY(0);
      const gap = Math.max(0.01, way.length());
      const inwards = clamp((gap - own.near) / 3, -1, 1);
      wish.copy(way).multiplyScalar(inwards / gap);
      const round = own.round ?? (kind === 'giant' ? 0.15 : kind === 'knight' ? 0.3 : 0.85 * (1 - Math.abs(inwards) * 0.6));
      wish.x += (-way.z / gap) * side * round;
      wish.z += (way.x / gap) * side * round;
      wish.multiplyScalar(own.pace);
      walk(dt);
      const { velocity } = creature;
      if (kind === 'wolf' && velocity.length() > 1.5) look(dt, velocity.x, velocity.z);
      else lookAtHer(dt, her);
    }

    function wantsToAttack(dt, her) {
      waits -= dt;
      if (waits > 0 || untilNext > 0 || !fight.isOn || far > own.from) return false;
      if (own.attacks && !movesInRange().length) return false;
      if (kind === 'wolf' && (far < 3.5 || her.feet.y - creature.at.y > LEAP_UP)) return false;
      way.subVectors(creature.at, her.feet).setY(0).normalize();
      if (way.dot(her.looks) < 0.15 && waits > -UNSEEN) return false; // behind her back it waits longer
      return fight.takeTurn(creature);
    }

    // The attacks. Each begins after its announcement, and strikes in its own way.
    const ATTACKS = {
      wolf: {
        begin(her) {
          from.copy(creature.at);
          target.copy(her.feet).addScaledVector(way.copy(her.velocity).setY(0).clampLength(0, 9), LEADS);
        },
        update(dt, her) {
          const t = creature.share / STRIKES_AT;
          const before = creature.up;
          way.subVectors(target, from).setY(0);
          const long = Math.max(0.01, way.length());
          const reach = t <= 1 ? long * t : long + (LANDS_ON * (t - 1)) / (1 / STRIKES_AT - 1);
          const [x, z] = [from.x + (way.x / long) * reach, from.z + (way.z / long) * reach];
          const high = Math.max(LEAP_ARC, (target.y - floorAt(target.x, target.z)) / (4 * STRIKES_AT * (1 - STRIKES_AT)));
          creature.up = 4 * high * creature.share * (1 - creature.share);
          creature.climbs = dt > 0 ? (creature.up - before) / dt : 0;
          creature.velocity.set(way.x / long, 0, way.z / long).multiplyScalar(long / (attack.lasts * STRIKES_AT));
          move(x - creature.at.x, z - creature.at.z);
          look(dt, way.x, way.z, 3);
          if (hasStruck || t < 1) return;
          hasStruck = true;
          strike({ at: creature.at.clone().setY(creature.at.y + creature.up), reach: MOUTH, life: attack.life, from: creature }, her);
        },
        end() { creature.up = 0; },
      },
      ghost: {
        begin() { thrown = 0; },
        update(dt, her) {
          wish.set(0, 0, 0);
          walk(dt);
          lookAtHer(dt, her);
          if (thrown >= LIGHT.count || creature.age < thrown * LIGHT.apart) return;
          throwLight(creature, thrown, her);
          thrown += 1;
        },
      },
      knight: {
        begin() { from.copy(creature.at); },
        update(dt, her) {
          wish.set(0, 0, 0);
          creature.velocity.set(0, 0, 0);
          const [sinF, cosF] = [Math.sin(creature.facing), Math.cos(creature.facing)];
          const isCut = creature.move === 'cut';
          const own = isCut ? CUT : THRUST;
          if (creature.age < own.strikes) return;
          if (!isCut) { // he lunges
            const gone = smoothstep(creature.age, own.strikes, own.strikes + THRUST.takes) * THRUST.lunge;
            move(from.x - sinF * gone - creature.at.x, from.z - cosF * gone - creature.at.z);
          }
          if (hasStruck || (!isCut && creature.age > own.strikes + THRUST.takes + 0.1)) return;
          const at = new THREE.Vector3(creature.at.x - sinF * own.ahead, 0, creature.at.z - cosF * own.ahead);
          at.y = floorAt(at.x, at.z);
          const result = strike({ at, reach: own.reach, life: moveOf().life, from: creature }, her);
          hasStruck = isCut || result !== 'missed';
        },
      },
      giant: {
        begin(her) {
          const hasBoth = !lost.has('armL') && !lost.has('armR');
          const height = her.feet.y - floorAt(her.feet.x, her.feet.z);
          way.set(-Math.sin(creature.facing), 0, -Math.cos(creature.facing));
          const place = creature.at.clone().addScaledVector(way, 1.8);
          place.y = floorAt(place.x, place.z);
          // In the air it claps its hands, and the ring runs as high as she is.
          const ring = { at: place, r: 0.8, up: height > RING.inAir ? height : 0, far: hasBoth ? RING.far : RING.far * 0.7, isPast: false, from: creature };
          rings.push(ring);
          tell('slams', creature, ring);
        },
        update(dt) {
          wish.set(0, 0, 0);
          walk(dt);
        },
      },
    };

    // The attacks of a region's kind: by itself it strikes once, ahead of itself.
    const tools = {
      strike: (blow) => strike({ from: creature, ...blow }, { feet: herFeet }),
      move,
      look,
      floorAt,
      ring(at, { up = 0, far = RING.far, life = attack.life } = {}) {
        const ring = { at: at.clone(), r: 0.8, up, far, life, isPast: false, from: creature };
        rings.push(ring);
        tell('slams', creature, ring);
      },
      // color: of the light, else as that of a ghost
      bolt(at, velocity, life = attack.life, color = null) {
        const light = { at: at.clone(), velocity: velocity.clone(), from: creature, life, color, age: 0, n: lights.length, isSent: false, isHeld: false, isPast: false, hasLost: false };
        lights.push(light);
        tell('throws', creature, light);
      },
    };
    const inRange = ([least, most]) => far >= least && far <= most;
    // needs: a limb without which this attack cannot be made
    const movesInRange = () => Object.keys(own.attacks).filter((name) => inRange(own.attacks[name].range) && !lost.has(own.attacks[name].needs));
    function customAttack() {
      const move = () => own.attacks[creature.move];
      return {
        begin(her) { move().begin?.(creature, her, tools); },
        update(dt, her) {
          wish.set(0, 0, 0);
          creature.velocity.set(0, 0, 0);
          const one = move();
          if (one.during) return one.during(creature, dt, her, tools);
          if (hasStruck || creature.share < one.strikesAt) return;
          hasStruck = true;
          const at = new THREE.Vector3(creature.at.x - Math.sin(creature.facing) * one.ahead, 0, creature.at.z - Math.cos(creature.facing) * one.ahead);
          at.y = floorAt(at.x, at.z);
          tools.strike({ at, reach: one.reach, life: one.life });
        },
      };
    }
    if (own.attacks) ATTACKS[kind] = customAttack();

    const moveOf = () => own.attacks?.[creature.move] ?? (kind === 'knight' && creature.move === 'thrust' ? own.thrust : attack);

    function update(dt, her) {
      creature.age += dt;
      creature.share = Math.min(1, creature.age / lasts);
      frost = Math.max(0, frost - dt);
      steady -= dt;
      far = creature.at.distanceTo(her.feet);
      if (creature.burning > 0 && creature.isAlive) {
        creature.burning -= dt;
        hurt(FIRE * dt);
      }
      const isOver = creature.age >= lasts;
      if (kind === 'ghost' && !['dead', 'frozen', 'lifted', 'thrown'].includes(creature.state)) {
        const wanted = creature.state === 'waking' ? 0 : clamp(her.feet.y - floorAt(her.feet.x, her.feet.z), 0, 9);
        creature.up += (wanted - creature.up) * (1 - Math.exp(-dt * 1.2));
      }
      // floats: metres above its floor where a flying one of a region's kind stays
      if (own.floats && ['roaming', 'announcing', 'resting', 'gathering', 'waking', 'swept'].includes(creature.state)) creature.up += (own.floats - creature.up) * (1 - Math.exp(-dt * 2));
      switch (creature.state) {
        case 'waking':
        case 'gathering':
          lookAtHer(dt, her, 0.5);
          if (isOver) go('roaming', Infinity);
          break;
        case 'roaming':
          roam(dt, her);
          if (wantsToAttack(dt, her)) {
            untilNext = PAUSE;
            if (kind === 'knight') creature.move = far > THRUSTS_FROM || random() < 0.25 ? 'thrust' : 'cut';
            if (own.attacks) {
              const moves = movesInRange();
              creature.move = moves[Math.floor(random() * moves.length)];
            }
            go('announcing', fight.announceTime(moveOf().announces));
          }
          break;
        case 'announcing':
          creature.announce = creature.share;
          wish.set(0, 0, 0);
          if (kind === 'wolf' && creature.share < 0.5) wish.subVectors(creature.at, her.feet).setY(0).setLength(1.2); // draws back
          walk(dt);
          // A knight fixes his aim in the middle of it.
          if (kind !== 'knight' || creature.share < 0.6) lookAtHer(dt, her, 1.4);
          if (!isOver) break;
          hasStruck = false;
          go('attacking', moveOf().lasts);
          ATTACKS[kind].begin(her);
          break;
        case 'attacking':
          ATTACKS[kind].update(dt, her);
          if (!isOver) break;
          ATTACKS[kind].end?.();
          waits = between(moveOf().waits);
          go('resting', moveOf().rests);
          break;
        case 'swept': {
          way.subVectors(from, creature.at).setY(0);
          const gap = way.length();
          if (!isHeavy && gap > 0.8) {
            way.divideScalar(gap);
            wish.set(way.x * 0.45 - way.z, 0, way.z * 0.45 + way.x).multiplyScalar(creature.drags);
            creature.velocity.lerp(wish, 1 - Math.exp(-dt * 5));
            move(creature.velocity.x * dt, creature.velocity.z * dt);
            creature.facing += dt * 5;
          }
          if (isOver) go('roaming', Infinity);
          break;
        }
        case 'resting':
        case 'stunned':
        case 'calm':
          wish.set(0, 0, 0);
          walk(dt);
          if (creature.state === 'resting' && creature.share > 0.4 && kind !== 'knight') lookAtHer(dt, her, 0.7);
          if (creature.up > 0 && kind !== 'ghost' && !(own.floats && creature.state === 'resting')) creature.up = Math.max(0, creature.up - dt * 6);
          if (isOver) go('roaming', Infinity);
          break;
        case 'frozen':
          creature.velocity.set(0, 0, 0);
          if (isOver) go('roaming', Infinity);
          break;
        default: // lifted and thrown: foes.js moves it. dead, leaving
          creature.velocity.set(0, 0, 0);
          if (creature.state === 'thrown' && isOver) creature.land(10);
      }
    }
    return creature;
  }

  function strike(blow, { feet }) {
    const result = fight.strike(blow, feet);
    if (result !== 'missed') tell(result, blow.from, blow);
    return result;
  }

  function throwLight(ghost, n, her) {
    const spread = (n - 1) * 0.55;
    way.set(-Math.sin(ghost.facing), 0, -Math.cos(ghost.facing));
    const at = ghost.at.clone().addScaledVector(way, 0.7).add(wish.set(-way.z * spread, 0, way.x * spread));
    at.y += ghost.up + 1.35;
    wish.copy(her.feet).setY(her.feet.y + HER_MIDDLE).sub(at).setLength(LIGHT.pace);
    const light = { at, velocity: wish.clone(), from: ghost, age: 0, n, isSent: false, isHeld: false, isPast: false, hasLost: false };
    lights.push(light);
    tell('throws', ghost, light);
  }

  function endLight(light) {
    lights.splice(lights.indexOf(light), 1);
    tell('light bursts', light.from, light);
  }

  function updateLight(light, dt, her) {
    if (light.isHeld) return;
    light.age += dt;
    const { at, velocity, from } = light;
    const speed = velocity.length();
    const targets = light.isSent ? creatures.filter((one) => one.isAlive && one.state !== 'leaving') : [];
    if (light.isSent) { // it finds its way back: to the ghost it is thrown at most nearly
      const aim = (one) => way.copy(one.at).setY(one.at.y + one.up + 1.2).sub(at);
      let best = null;
      let straight = 0.75;
      for (const one of targets) {
        const dot = aim(one).normalize().dot(velocity) / speed + (one.kind === 'ghost' ? 0.05 : 0);
        if (dot > straight) [best, straight] = [one, dot];
      }
      if (best) velocity.lerp(aim(best).setLength(speed), 1 - Math.exp(-dt * 7)).setLength(speed);
    } else {
      wish.copy(her.feet).setY(her.feet.y + HER_MIDDLE).sub(at);
      const angle = wish.angleTo(velocity);
      if (angle > 0.9) light.hasLost = true; // it has flown past her, and does not turn round
      if (angle > 0.001 && !light.hasLost) velocity.lerp(wish.setLength(speed), Math.min(1, (LIGHT.turn * dt) / angle)).setLength(speed);
    }
    at.addScaledVector(velocity, dt);
    for (const one of targets) {
      const middle = way.copy(one.at).setY(one.at.y + one.up + (KINDS[one.kind].half ?? (one.kind === 'wolf' ? 0.8 : 1.4)));
      if (middle.distanceTo(at) > LIGHT.catches + (one.kind === 'giant' ? 0.8 : 0)) continue;
      one.struck(at, LIGHT.hurts);
      endLight(light);
      return;
    }
    if (!light.isSent && !light.isPast) {
      const result = strike({ at: way.copy(at).setY(at.y - HER_MIDDLE).clone(), reach: LIGHT.reach, life: light.life ?? KINDS.ghost.attack.life, from }, her);
      if (result === 'hurt') {
        endLight(light);
        return;
      }
      if (result !== 'missed') light.isPast = true;
    }
    const isInStone = arena.stones.some((stone) => Math.hypot(at.x - stone.x, at.z - stone.z) < stone.r * 0.8 && at.y < floorAt(stone.x, stone.z) + stone.high);
    if (light.age > LIGHT.lasts || at.y < floorAt(at.x, at.z) + 0.15 || isInStone) endLight(light);
  }

  function updateRing(ring, dt, her) {
    ring.r += RING.pace * dt;
    if (ring.isPast) return;
    way.subVectors(her.feet, ring.at).setY(0);
    const gap = Math.max(0.01, way.length());
    const x = ring.at.x + (way.x / gap) * ring.r;
    const z = ring.at.z + (way.z / gap) * ring.r;
    const result = strike({ at: new THREE.Vector3(x, floorAt(x, z) + ring.up, z), reach: RING.reach, life: ring.life ?? KINDS.giant.attack.life, from: ring.from }, her);
    if (result !== 'missed') ring.isPast = true;
  }

  return {
    get creatures() { return creatures; },
    get lights() { return lights; },
    get rings() { return rings; },
    get herFeet() { return herFeet; },

    // more: fields it begins with, such as { state: 'roaming', stepped: true } for one that steps out of an army
    add(kind, at, more) {
      if (creatures.length >= MOST) return null;
      const creature = Object.assign(create(kind, at), more);
      // Something that is no spell of hers hits it: a light that came back, or a thing she has thrown.
      creature.struck = (point, life) => {
        if (!creature.isAlive) return;
        if (creature.guards(point)) { creature.breakShield(life); return; }
        tell('hit', creature, { point, spell: 'thing', strength: life / 25 });
        creature.life = Math.max(0, creature.life - life);
        if (creature.life === 0) creature.go('dead', Infinity);
        else if (['announcing', 'attacking', 'roaming', 'resting'].includes(creature.state)) creature.stagger(creature.kind === 'giant' || KINDS[creature.kind].heavy ? 0.6 : 1);
      };
      creatures.push(creature);
      tell('waking', creature);
      return creature;
    },
    // It is not needed any more: dead and fallen apart, or asleep again.
    remove(creature) {
      fight.endTurn(creature);
      creatures = creatures.filter((one) => one !== creature);
    },
    leave() {
      for (const light of [...lights]) endLight(light);
      for (const one of creatures) if (one.isAlive) one.go('leaving', LEAVES);
    },
    endLight,
    sendBack(light, velocity) {
      light.velocity.copy(velocity).setLength(LIGHT.back);
      Object.assign(light, { isSent: true, isHeld: false, age: 0 });
    },

    // Seconds until something strikes her where she is now, or null
    dangerFor({ feet }) {
      let soonest = Infinity;
      for (const { kind, state, age, at, move } of creatures) {
        const one = KINDS[kind].attacks?.[move];
        if (one && state === 'attacking' && at.distanceTo(feet) < one.reach + one.ahead + 3 && one.lasts * one.strikesAt > age) soonest = Math.min(soonest, one.lasts * one.strikesAt - age);
        const own = move === 'thrust' ? THRUST : CUT;
        if (kind === 'knight' && state === 'attacking' && at.distanceTo(feet) < 7 && own.strikes > age) soonest = Math.min(soonest, own.strikes - age);
        if (kind === 'wolf' && state === 'attacking' && at.distanceTo(feet) < 14) {
          const left = KINDS.wolf.attack.lasts * STRIKES_AT - age;
          if (left > 0) soonest = Math.min(soonest, left);
        }
      }
      for (const { at, velocity, isSent, isPast, isHeld } of lights) {
        way.copy(feet).setY(feet.y + HER_MIDDLE).sub(at);
        if (!isSent && !isPast && !isHeld && way.dot(velocity) > 0) soonest = Math.min(soonest, Math.max(0, way.length() - LIGHT.reach) / velocity.length());
      }
      for (const { at, r, far, isPast } of rings) {
        const left = Math.hypot(feet.x - at.x, feet.z - at.z) - RING.reach - r;
        if (!isPast && left > 0 && left < far - r) soonest = Math.min(soonest, left / RING.pace);
      }
      return soonest === Infinity ? null : soonest;
    },

    update(dt, her) {
      untilNext -= dt;
      herFeet = her.feet;
      for (const creature of [...creatures]) {
        creature.update(dt, her);
        if (creature.state === 'leaving' && creature.age >= LEAVES) this.remove(creature);
      }
      for (const light of [...lights]) updateLight(light, dt, her);
      for (const ring of rings) updateRing(ring, dt, her);
      rings = rings.filter(({ r, far }) => r < far);
    },
  };
}
export const fadeOf = ({ r, far }) => 1 - smoothstep(r, far * 0.6, far);
