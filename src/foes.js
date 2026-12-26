// Brings the wishes of the creatures (creatures.js) and their bodies (creature-shapes.js) together, and lets spells reach them.
//
// Whatever can be hit and can attack is a structure like a house, { kind, center, pieces, site }, with one thing more:
// structure.foe = {
//   isAlive, state, announce,        // announce: 0, or how far its announcement is, up to 1
//   middle,                          // where one aims at it
//   keeps(piece),                    // whether the purple ball has to leave this piece
//   isWhole,                         // may be left out: it is hit by the ball even where it keeps its pieces
//   hit(point, spell, strength),     // strength is 1 for a full hit, or seconds for what lasts
//   freeze(point),                   // ice: returns the pieces that are frozen now
//   cut(plane, push),                // slash: returns the pieces it went through
//   lift(point, piece),              // telekinesis: returns the pieces she holds, none if it is held whole
//   carry(center), throw(velocity),  // only for what is held whole
// }
// Spells ask nothing else, so a boss needs only this.
import * as THREE from 'three';
import { createBody } from './creature-shapes.js';
import { fadeOf, KINDS } from './creatures.js';
import { crack, createPiece, freeze, isGone, loosen, vanish } from './debris.js';

const LIES = 7; // seconds until what a creature was made of crumbles
const LOSES = 9; // the same for single pieces while it lives
const MOST_LOOSE = 240; // pieces of creatures that lie or fly about; the oldest crumble first
const LIMB = /^(arm|leg|head|chest)/; // all else, moss or a tail, is no loss
const FALLS = { wolf: 16, ghost: 5, knight: 17 }; // metres a second, each second, when it is thrown
const HALF = { wolf: 0.8, ghost: 1.2, giant: 2, knight: 1.25 }; // metres from its foot to its middle
const THING_HURTS = [8, 45]; // life, by a thing that she throws
const THROWN_FOR = 2.5; // seconds in which it can hit
const SENT = new THREE.Color('#9fd8ff').multiplyScalar(2.6);
const LOST = new THREE.Color('#ffb84a').multiplyScalar(2.2);
const FLOWERS = ['#ffd3e2', '#ffb6cf', '#fff0d6'];
const HOME_IN = 2.2; // seconds in which the light of a ghost rises
const EATS = 0.8; // seconds in which a ball that his shield has met takes nothing but the shield
const PURPLE = '#a65cff';

const { clamp } = THREE.MathUtils;
const way = new THREE.Vector3();
const glow = new THREE.Color();

// A spell works around a point: tells every foe there. seconds: for spells that last, how long since the last picture.
export function hitFoes(structures, point, radius, spell, seconds = null) {
  let count = 0;
  for (const { foe, pieces, center } of [...structures]) {
    if (!foe?.isAlive || foe.isOnlyCold || center.distanceTo(point) > radius + (foe.reach ?? 12)) continue;
    let nearest = Infinity;
    for (const { state, position, radius: half } of pieces) if (state === 'solid') nearest = Math.min(nearest, position.distanceTo(point) - half);
    if (nearest > radius) continue;
    foe.hit(point, spell, seconds ?? clamp(1.25 - nearest / radius, 0.3, 1));
    count += 1;
  }
  return count;
}

// pack: see creatures.js. effects: see effects.js. forget(structure) when it is gone for good. arena: see creatures.js
export function createFoes({ structures, effects, pack, floorAt, arena, forget = () => {}, onFelled = () => {} }) {
  const her = () => pack.herFeet ?? arena.middle;
  const bodies = new Map(); // creature → its body
  const views = new Map(); // light → its structure
  let dead = []; // { body, age }
  let homeward = []; // lights of ghosts that rise: { at, age }
  let thrown = null; // what she threw last: { pieces, age, struck }

  const add = (structure) => structures.push(structure);
  function takeAway(structure) {
    const at = structures.indexOf(structure);
    if (at >= 0) structures.splice(at, 1);
    forget(structure);
  }

  function addCreature(creature) {
    const body = createBody(creature);
    const { structure, pieces } = body;
    const { kind } = creature;
    const speed = new THREE.Vector3();
    const own = KINDS[kind];
    const isHeavy = kind === 'giant' || Boolean(own.heavy); // toppled, taken apart stone by stone, never lifted whole
    const half = own.half ?? HALF[kind];
    let last = { point: body.middleOf(), spell: 'thing', plane: null, push: null }; // what hit it
    body.onLight = (piece) => effects.burst(piece.position, `#${piece.base.getHexString()}`, 6, 2, 0.25, 0.5, 1);

    function die(breaksIce) {
      const { point, spell, plane, push } = last;
      if (breaksIce || pieces.some((p) => p.frozen > 0)) {
        crack(structure, point);
        for (const piece of pieces) if (piece.crackIn !== null) piece.isCounted = true;
      }
      if (isHeavy && !['hole', 'ball', 'storm'].includes(spell)) {
        body.fallApart({ direction: way.subVectors(creature.at, point).setY(0.001).normalize().clone() });
      } else if (plane) body.fallApart({ plane, push });
      else body.fallApart({ from: point.clone(), force: { fireball: 7, lightning: 6, ball: 2, hole: 1, flame: 3 }[spell] ?? (kind === 'knight' ? 2 : 4) });
      if (kind === 'knight') effects.burst(body.middleOf(), PURPLE, 40, 3, 0.4, 1.1, -0.5); // the fire goes out of the armour
      if (kind === 'ghost') homeward.push({ at: body.middleOf(), age: 0 });
      else effects.puff(creature.at, isHeavy ? 16 : 6, isHeavy ? 2 : 0.8, isHeavy ? 1.8 : 1);
      dead.push({ body, age: 0 });
      bodies.delete(creature);
      pack.remove(creature);
      onFelled(spell, point);
    }

    let owed = 0; // pieces that have to come off
    let asked = null; // the limb that the ball has reached
    let holed = null; // the one that it may take
    let shielded = 0; // seconds in which the ball still takes only the shield
    const foe = structure.foe = {
      get isAlive() { return creature.isAlive && creature.state !== 'leaving'; },
      get state() { return creature.state; },
      get announce() { return creature.announce; },
      get middle() { return body.middleOf(); },
      creature,
      body,
      die,

      hit(point, spell, strength = 1, how = {}) {
        if (!foe.isAlive) return null;
        if (spell === 'ball') holed = asked; // where it goes in
        last = { point: point.clone(), spell, plane: null, push: null, ...how };
        const answer = creature.hit(point, spell, strength);
        if (answer.isBlocked) {
          if (spell === 'ball') shielded = EATS;
          if (!answer.each) effects.burst(point, PURPLE, 14, 3, 0.25, 0.4, 0);
          return answer;
        }
        if (!creature.isAlive) return answer; // die() has done the rest
        if (answer.breaksIce) {
          crack(structure, point);
          for (const piece of pieces) if (piece.crackIn !== null) piece.isCounted = true;
        }
        owed = (owed % 1) + answer.breaks; // what lasts adds up from picture to picture
        body.breakNear(point, Math.floor(owed), spell === 'fireball' ? 8 : 5);
        if (answer.burns) body.burn(point, isHeavy ? 2.4 : 1.5);
        if (answer.each) return answer;
        if (spell === 'heal') bloom();
        if (spell === 'lightning') effects.sparks(point);
        return answer;
      },

      freeze(point) {
        const answer = foe.hit(point, 'ice');
        if (!answer || answer.isBlocked || !creature.isAlive) return [];
        const whole = pieces.filter((p) => p.state === 'solid');
        let icy = whole;
        if (isHeavy) { // the limb that was hit
          const { limb } = whole.filter((p) => LIMB.test(p.limb) && p.limb !== 'chest' && p.limb !== 'head').sort((a, b) => a.position.distanceToSquared(point) - b.position.distanceToSquared(point))[0] ?? {};
          icy = whole.filter((p) => p.limb === limb);
        }
        for (const piece of icy) freeze(piece, isHeavy ? 8 : answer.freezes);
        return icy;
      },

      cut(plane, push) {
        const isCrossed = (p, more) => p.state === 'solid' && plane.isCrossed(p.position, Math.max(p.scale.x, p.scale.y, p.scale.z) / 2 + more);
        const touched = pieces.filter((p) => isCrossed(p, 0.8));
        if (touched.length === 0 || !foe.isAlive) return [];
        const point = touched.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(touched.length);
        const offset = plane.height(foe.middle);
        const through = { height: (at) => plane.height(at) - offset }; // through its middle, wherever it has run to
        const limbs = isHeavy || own.cutLimbs ? pieces.filter((p) => isCrossed(p, 0) && /^(arm|leg)/.test(p.limb)).map((p) => p.limb) : [];
        foe.hit(point, 'slash', 1, { plane: kind === 'wolf' || own.cutInTwo ? through : null, push });
        if (limbs.length > 0 && creature.isAlive) lose(limbs[0], push);
        return touched;
      },

      lift(point, piece) {
        foe.hit(point, 'telekinesis');
        if (!creature.isAlive) return [];
        if (!isHeavy) {
          creature.lift();
          return [];
        }
        const stones = pieces.filter((p) => p.state === 'solid' && !p.core && !p.glow && p.limb !== 'moss' && p.limb !== 'sprout');
        const stone = stones.includes(piece) ? piece : stones.sort((a, b) => a.position.distanceToSquared(point) - b.position.distanceToSquared(point))[0];
        if (!stone) return [];
        stone.isCounted = true;
        stone.blend = null;
        return [stone];
      },
      // What has to stay of a giant while it lives, so that one hole does not fell it: more than half of all but one arm or leg
      get isWhole() { return Boolean(body.isOwn); },
      keeps(piece) {
        if (body.isOwn) return true; // a model is not taken apart
        if (kind === 'knight') return piece.limb !== 'shield' && (shielded > 0 || creature.guards(her()));
        if (!isHeavy || !/^(chest|head|pelvis|arm|leg)/.test(piece.limb)) return false;
        asked = piece.limb;
        if (asked === holed && /^(arm|leg)/.test(asked)) return false;
        const limb = pieces.filter((p) => p.limb === piece.limb);
        return limb.filter((p) => p.state === 'solid').length <= limb.length * 0.75;
      },
      get isHeldWhole() { return creature.state === 'lifted'; },
      carry(center) {
        if (creature.state === 'lifted') putAt(center);
      },
      throw(velocity) {
        if (creature.state !== 'lifted') return;
        speed.copy(velocity).multiplyScalar(0.75);
        creature.throw();
      },
    };

    // Its middle is there. It stays in its ring.
    function putAt({ x, y, z }) {
      const { middle, radius } = arena;
      way.set(x - middle.x, 0, z - middle.z).clampLength(0, radius);
      creature.at.set(middle.x + way.x, 0, middle.z + way.z);
      creature.at.y = floorAt(creature.at.x, creature.at.z);
      creature.up = Math.max(0, y - creature.at.y - half);
    }

    function fly(dt) {
      speed.y -= (own.falls ?? FALLS[kind] ?? 16) * dt;
      if (kind === 'ghost') speed.multiplyScalar(Math.exp(-dt * 0.9));
      const place = body.middleOf().setY(creature.at.y + creature.up + half);
      const before = place.clone();
      place.addScaledVector(speed, dt);
      putAt(place);
      const other = pack.creatures.find((one) => one !== creature && one.isAlive && one.at.distanceTo(creature.at) < 1.7 && Math.abs(one.up - creature.up) < 1.6);
      if (other) other.struck(foe.middle, 24);
      const isStone = arena.stones.some((s) => creature.up < s.high && Math.hypot(place.x - s.x, place.z - s.z) < s.r + 0.6);
      const isOnGround = creature.up <= 0 && speed.y < 0;
      if (!other && !isStone && !isOnGround) return;
      if (isStone) putAt(before);
      const fast = speed.length();
      last = { point: foe.middle, spell: 'thing', plane: null, push: null };
      effects.puff(creature.at, 5, 0.8, 1);
      body.breakNear(creature.at, fast / 7, 4);
      creature.land(fast);
    }

    function lose(limb, push = null) {
      way.subVectors(foe.middle, last.point).setY(0).setLength(2);
      body.dropLimb(limb, push?.clone().multiplyScalar(1.3) ?? way.clone());
      creature.loses(limb);
      effects.puff(foe.middle, 4, 0.8, 1);
    }

    function bloom() {
      for (const piece of pieces) {
        if (piece.state !== 'solid' || piece.thawed) continue;
        if (piece.shape.startsWith('thorn') || (isHeavy && piece.limb === 'moss' && Math.random() < 0.5)) {
          piece.color.set(FLOWERS[Math.floor(Math.random() * FLOWERS.length)]);
          if (Math.random() < 0.5) effects.leaves(piece.position, 1);
        }
      }
    }

    foe.struck = (point, life) => {
      last = { point, spell: 'thing', plane: null, push: null };
      creature.struck(point, life);
    };

    // His shield falls, in two halves.
    function dropShield() {
      const out = way.set(-Math.sin(creature.facing), 0.6, -Math.cos(creature.facing)).multiplyScalar(2.4).clone();
      for (const piece of pieces) {
        if (piece.limb !== 'shield' || piece.state !== 'solid') continue;
        const side = piece.shape.endsWith('-left') ? -1.6 : 1.6;
        piece.isCounted = true;
        if (piece.glow) { body.onLight(piece); vanish(piece); }
        else loosen(piece, out.clone().add(new THREE.Vector3(Math.cos(creature.facing) * side, 0, -Math.sin(creature.facing) * side)));
      }
      effects.burst(foe.middle, PURPLE, 30, 5, 0.3, 0.6, 1);
      effects.light(foe.middle, PURPLE, 50, 0.6);
    }
    foe.dropShield = dropShield;

    foe.update = (dt) => {
      shielded -= dt;
      if (creature.state === 'thrown') fly(dt);
      if (!creature.isAlive) return;
      body.update(dt);
      const { lost } = body.countLosses();
      if (lost.includes('shield')) creature.breakShield(); // the ball has taken it
      for (const limb of lost) if (LIMB.test(limb) && creature.isAlive) lose(limb);
      if (creature.burning <= 0) body.putOut();
      if (isHeavy && creature.state === 'roaming' && Math.random() < dt * 1.5) effects.puff(creature.at, 1, 0.8, 0.6);
    };
    bodies.set(creature, body);
    add(structure);
    return body;
  }

  // One of the slow lights
  function addLight(light) {
    const piece = createPiece({ shape: 'glow-ball', position: light.at, scale: new THREE.Vector3(0.36, 0.36, 0.36), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
    piece.color.copy(LOST);
    piece.radius = 0.6; // easy to aim at
    const structure = { kind: 'creature', center: light.at, pieces: [piece], site: {} };
    const end = () => { if (pack.lights.includes(light)) pack.endLight(light); };
    structure.foe = {
      get isAlive() { return pack.lights.includes(light) && !light.isSent; },
      state: 'light',
      announce: 0,
      get middle() { return light.at; },
      keeps: () => false,
      hit(point, spell, strength) { if (spell !== 'storm' || Math.random() < strength * 3) end(); },
      freeze() { end(); return []; },
      cut(plane) {
        if (!plane.isCrossed(piece.position, 0.6)) return [];
        end();
        return [piece];
      },
      lift() { light.isHeld = true; return []; },
      get isHeldWhole() { return light.isHeld && pack.lights.includes(light); },
      carry(center) { light.at.copy(center); },
      throw(velocity) {
        if (velocity.lengthSq() > 1) pack.sendBack(light, velocity);
        else end();
      },
    };
    views.set(light, structure);
    add(structure);
    return structure;
  }

  function updateLights(dt) {
    for (const light of pack.lights) {
      const [piece] = (views.get(light) ?? addLight(light)).pieces;
      piece.position.copy(light.at);
      piece.scale.setScalar(0.36 + 0.05 * Math.sin(light.age * 14 + light.n * 2));
      piece.color.copy(light.isSent || light.isHeld ? SENT : light.color ? glow.set(light.color).multiplyScalar(2.2) : LOST);
      piece.changed = true;
      if (Math.random() < dt * 40) effects.burst(light.at, light.isSent ? '#9fd8ff' : light.color ?? '#ffb347', 1, 0.35, 0.3, 0.55, -0.4);
    }
    for (const [light, structure] of [...views]) {
      if (pack.lights.includes(light)) continue;
      views.delete(light);
      takeAway(structure);
    }
  }

  // Lights that a ghost has set free fly up and out.
  function updateHomeward(dt) {
    for (const one of homeward) {
      one.age += dt;
      one.at.y += dt * (1 + one.age * 2.2);
      one.at.x += Math.sin(one.age * 4) * dt * 0.8;
      if (Math.random() < dt * 45) effects.burst(one.at, '#ffe2a0', 2, 0.25, 0.34, 0.9, -0.3);
    }
    homeward = homeward.filter(({ age }) => age < HOME_IN);
  }

  // What she has thrown hits creatures too.
  function updateThrown(dt) {
    if (!thrown) return;
    thrown.age += dt;
    const { pieces, struck } = thrown;
    const speed = Math.max(...pieces.map((p) => (p.state === 'joined' ? p.part.velocity : p.velocity).length()));
    if (thrown.age > THROWN_FOR || (thrown.age > 0.3 && speed < 5)) {
      thrown = null;
      return;
    }
    const mass = pieces.reduce((sum, p) => sum + p.scale.x * p.scale.y * p.scale.z * (p.burns ? 0.6 : 2.4), 0);
    for (const [creature, body] of [...bodies]) {
      if (struck.has(creature)) continue;
      const hit = pieces.find((p) => !isGone(p) && body.pieces.some((own) => own.state === 'solid' && own !== p && own.position.distanceTo(p.position) < own.radius + p.radius + 0.45));
      if (!hit) continue;
      struck.add(creature);
      const life = clamp(Math.cbrt(mass) * speed * 1.6, ...THING_HURTS);
      const point = hit.position.clone();
      effects.puff(point, 4, 0.5, 0.9);
      body.breakNear(point, 3, 6);
      body.structure.foe.struck(point, life);
    }
  }

  // Nothing lies about for ever.
  function tidy(dt) {
    for (const one of dead) {
      one.age += dt;
      one.body.dying?.(dt);
      if (one.age > LIES) one.isGone = one.body.crumble();
    }
    for (const { body, isGone: isOver } of dead) if (isOver) takeAway(body.structure);
    dead = dead.filter((one) => !one.isGone);
    const loose = [];
    for (const { pieces } of [...bodies.values(), ...dead.map(({ body }) => body)]) for (const piece of pieces) {
      if (piece.state !== 'loose' && piece.state !== 'resting') continue;
      piece.looseFor = (piece.looseFor ?? 0) + dt;
      if (piece.isBursting) continue;
      if (piece.looseFor > LOSES) piece.isBursting = true;
      else loose.push(piece);
    }
    if (loose.length <= MOST_LOOSE) return;
    loose.sort((a, b) => b.looseFor - a.looseFor);
    for (const piece of loose.slice(0, loose.length - MOST_LOOSE)) piece.isBursting = true;
  }

  return {
    fadeOf,
    get bodies() { return bodies; },
    get isEmpty() { return bodies.size === 0 && dead.length === 0; },

    // Something of creatures.js has happened to it.
    tell(what, creature) {
      const body = bodies.get(creature);
      switch (what) {
        case 'waking':
          if (creature.stepped) addCreature(creature); // it was standing there already
          else {
            addCreature(creature).gather({ fromGround: true, time: 1.1 });
            effects.puff(creature.at, 7, 0.9, 1.1);
          }
          break;
        case 'dead': body?.structure.foe.die(creature.diesInIce); break;
        case 'leaving': body?.sink(1.2); break;
        case 'shield breaks': body?.structure.foe.dropShield(); break;
        case 'attacking': if (creature.kind === 'wolf') effects.puff(creature.at, 4, 0.5, 0.7); break;
        default:
      }
    },
    // She has just thrown these.
    follow(pieces) { if (pieces.length > 0) thrown = { pieces, age: 0, struck: new Set() }; },

    update(dt) {
      for (const [creature, body] of [...bodies]) {
        body.structure.foe.update(dt);
        if (creature.isAlive && !pack.creatures.includes(creature)) { // back in the ground
          bodies.delete(creature);
          body.dispose?.();
          takeAway(body.structure);
        }
      }
      updateLights(dt);
      updateHomeward(dt);
      updateThrown(dt);
      tidy(dt);
    },

    // All away, at once
    clear() {
      for (const body of [...bodies.values(), ...dead.map((one) => one.body)]) {
        body.dispose?.();
        takeAway(body.structure);
      }
      for (const structure of views.values()) takeAway(structure);
      bodies.clear();
      views.clear();
      dead = [];
    },
  };
}
