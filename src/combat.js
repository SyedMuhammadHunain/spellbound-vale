// The fights, in the old ring and at any other place: brings together the rules (fight.js), the creatures (creatures.js, foes.js), the place and what is seen.
import * as THREE from 'three';
import { createPack, ROUNDS } from './creatures.js';
import { createFight } from './fight.js';
import { createFoes } from './foes.js';
import { groundHeight } from './ground.js';
import { SPELLS } from './gestures.js';
import { createLifeBar } from './life-bar.js';
import { createSlamRings } from './slam-ring.js';
import { ARENA, ENDS_ABOVE, ENDS_AT, isAtStone, lightSigns, mendRing, PLACE, standing } from './stone-ring.js';
import { FIGHT } from './words.js';

const HER_FEET = 3; // metres: heal that near to her heals her
const FAR = 9; // metres from the middle, there they come out of the ground
const COME_FROM = 9; // metres from her at least
const LITTLE = 30; // life
const TOO_NEAR = 12; // metres to a giant
const SEEN = 0.62; // cosine: what she sees; beyond it a mark warns her
const HURT_SHAKES = 6; // metres a second, as a push would
const THIN = 0.3; // so much smoke and dust is left in a fight: whatever is about to strike must be seen
const NOTHING = new THREE.Vector3();

// player: see player.js. onHurt(push), onFall(), onStand(place): what she does. onGift: the next spell is ready at once.
// onLastBlow(spell, point) when a spell fells the last one, onWon(kinds) when all creatures of a round are gone. say(text, seconds)
export function createCombat({ scene, camera, world, effects, player, forget, say, elements, onHurt = () => {}, onFall = () => {}, onStand = () => {}, onGift = () => {}, onWon = () => {}, onLastBlow = () => {} }) {
  const ring = {
    middle: new THREE.Vector3(PLACE.x, groundHeight(PLACE.x, PLACE.z), PLACE.z), radius: ARENA, stones: standing, endsAt: ENDS_AT, endsAbove: ENDS_ABOVE,
    tidy() { for (const place of mendRing()) effects.leaves(place, 8); },
  };
  const arena = { ...ring }; // where the fight is, or was
  let boss = null; // see meet
  let whenWon = () => {};
  const bar = createLifeBar(elements.life, elements.dangers);
  const rings = createSlamRings(scene);
  const looks = new THREE.Vector3();
  const way = new THREE.Vector3();
  let round = 0;
  let isTidy = true; // the ring has mended itself since the last fight
  let glow = 0; // of the signs
  let time = 0;

  const fight = createFight({
    onHurt({ at, life }) {
      way.subVectors(player.feet, at).setY(0);
      onHurt(way.lengthSq() > 0.01 ? way.setLength(HURT_SHAKES * (0.5 + life / 26)) : way.copy(NOTHING));
      effects.burst(player.feet.clone().setY(player.feet.y + 1.1), '#ff8a6a', 10, 3, 0.3, 0.4);
      elements.hurt.animate([{ opacity: 0.9 }, { opacity: 0 }], 520);
    },
    onFall() {
      leave();
      say(FIGHT.fallen, 3);
      if (arena.sky) player.swoon(null); // high up nobody tumbles: she sinks softly
      else onFall();
    },
    onStand(where) {
      const isInAir = Boolean(arena.standAt?.flying); // then exactly there, with `flying`, so that no ground is looked for
      onStand(isInAir ? arena.standAt : where);
      if (isInAir) player.takeOff?.();
      arena.stood?.();
    },
  });

  const isOver = () => pack.creatures.length === 0 && !boss;
  function leave() {
    pack.leave();
    boss?.leave();
    boss = null;
  }

  const floorAt = (x, z) => (arena.floorAt ?? groundHeight)(x, z); // the land, or the platform of an arena
  const pack = createPack({ arena, fight, floorAt, tell });
  const foes = createFoes({ structures: world.structures, effects, pack, floorAt, arena, forget, onFelled });

  // The last one of a round falls with a full scene.
  function onFelled(spell, point) {
    if (fight.isOn && isOver() && spell in SPELLS) onLastBlow(spell, point);
  }

  function tell(what, creature, more) {
    foes.tell(what, creature);
    switch (what) {
      case 'just in time':
        onGift();
        effects.light(player.feet, '#ffe08a', 60, 1.5);
        effects.burst(player.feet.clone().setY(player.feet.y + 1), '#ffe9a6', 24, 4, 0.28, 0.6, 0);
        break;
      case 'slams':
        for (let i = 0; i < 10; i++) {
          const angle = (i / 10) * 6.28;
          effects.puff(way.set(more.at.x + Math.cos(angle) * 1.6, more.at.y + more.up + 0.2, more.at.z + Math.sin(angle) * 1.6), 1, 0.5, 1.4);
        }
        effects.strokes.add('ring', more.at, NOTHING, 3.4, 0.3);
        onHurt(way.set(0, 2.5, 0), true); // the ground shakes
        break;
      case 'throws': effects.burst(more.at, '#ffd27a', 12, 2, 0.25, 0.4, 0); break;
      case 'light bursts':
        effects.burst(more.at, more.isSent ? '#9fd8ff' : '#ffb347', 22, 4, 0.32, 0.55, 1);
        effects.light(more.at, more.isSent ? '#9fd8ff' : '#ffb347', 30, 0.5);
        break;
      default:
    }
  }

  // They come out of the ground around the middle, but not at her side. One given as { kind, x, z, facing } comes there.
  function wake(kinds) {
    const { middle, stones, radius } = arena;
    const from = Math.random() * 6.28;
    kinds.forEach((kind, i) => {
      if (typeof kind === 'object') {
        const creature = pack.add(kind.kind, way.set(kind.x, 0, kind.z));
        if (creature && kind.facing !== undefined) creature.facing = kind.facing;
        return;
      }
      const at = new THREE.Vector3();
      let far = Math.min(FAR, radius * 0.7);
      for (let tries = 0; tries < 24; tries++) {
        const angle = from + (i / kinds.length) * 6.28 + tries * 0.7;
        at.set(middle.x + Math.cos(angle) * far, 0, middle.z + Math.sin(angle) * far);
        const isFree = stones.every((s) => Math.hypot(at.x - s.x, at.z - s.z) > s.r + 2) && pack.creatures.every((c) => c.at.distanceTo(at) > 2.5);
        if (isFree && Math.hypot(at.x - player.feet.x, at.z - player.feet.z) > COME_FROM) break;
        far = Math.min(FAR + (tries % 5), radius * 0.9);
      }
      pack.add(kind, at);
    });
  }

  // What an arena asks of her: how high she may fly, whether she may at all, and whether a hit can knock her down
  let isHeld = false; // whether she is bound now
  function bind(isBound) {
    isHeld = isBound;
    player.ceiling = isBound ? arena.ceiling : undefined;
    player.flightBanned = isBound && Boolean(arena.noFly); // apart from player.noFly, which is a building's own
    player.isSteady = isBound && Boolean(arena.sky);
  }
  // Each of these may be left out of an arena.
  const PLAIN = { stones: [], tidy() {}, endsBelow: undefined, floorAt: undefined, ceiling: undefined, sky: false, noFly: false, catches: undefined, standAt: undefined, stood: undefined, pull: 0 };
  // The arena changes while the fight goes on (from the hall into the court), see boss-world.js
  function moveArena(place) {
    Object.assign(arena, PLAIN, place);
    bind(true);
  }
  // Whoever drops out of the arena is thrown back, and it takes some life, never the last of it.
  function catchHer() {
    const { below, life = 10, to } = arena.catches;
    if (arena.middle.y - player.feet.y <= below) return;
    const where = to(player.feet);
    player.standAt(where);
    if (where.flying) player.takeOff?.();
    fight.hurt(life);
  }

  // A fight at any place. Returns false while another one is on.
  // place: { middle, radius, stones, endsAt, endsAbove, tidy() }: how far the creatures go, what they go round, where the fight is over
  // for her, and what mends itself afterwards. It may also have: endsBelow, floorAt(x, z), ceiling, sky (a hit does not knock her off the broom),
  // noFly, catches: { below, life, to(feet) }, standAt: { x, y, z, flying } and stood(), which is called when she has got up again. kinds: creatures that come out of the ground there, by name or as { kind, x, z, facing }.
  // foe: a boss instead, or as well: { isAlive, isInDanger, dangers: [{ at, near }], update(dt, her), leave() }. It puts its own structure
  // with .foe (see foes.js) into the world, asks fight for its turns, and is won when isAlive is false. leave(): she fell or went away.
  // from: where she stands up when she has fallen.
  function meet({ place, kinds = [], foe = null, from = player.feet, onWon: then = () => {} }) {
    if (fight.isOn || !foes.isEmpty || fight.hasFallen) return false;
    Object.assign(arena, PLAIN, place);
    bind(true);
    boss = foe;
    whenWon = then;
    isTidy = false;
    effects.haze = THIN;
    fight.begin(from);
    wake(kinds);
    return true;
  }

  // A boss is to begin: what is still awake of the small creatures gives up and goes back to sleep, without a win.
  // A foe that is as small (the goblins of the town) says so with givesUp. Returns false while she lies fallen or a
  // great one fights.
  function makeWay() {
    if (fight.hasFallen || (boss?.isAlive && !boss.givesUp)) return false;
    if (fight.isOn) {
      fight.end();
      leave();
      whenWon = () => {};
    }
    foes.clear();
    if (!isTidy) arena.tidy();
    return true;
  }

  // The next round in the old ring
  function begin(kinds = ROUNDS[round]) {
    const hasBegun = meet({
      place: ring, kinds,
      onWon() {
        round = (round + 1) % ROUNDS.length;
        say(round === 0 ? FIGHT.wonAll : FIGHT.won, 4);
        onWon(kinds);
      },
    });
    if (!hasBegun) return false;
    say(FIGHT.wakes, 2.5);
    effects.strokes.add('bloom', ring.middle, NOTHING, 9, 0.6);
    effects.light(ring.middle, '#7dffc4', 160, 4);
    return true;
  }

  // Attackers that she does not see: which way to turn, 0 is ahead and to the right is more
  function dangers() {
    camera.getWorldDirection(looks).setY(0).normalize();
    const list = [];
    const look = (at, near) => {
      way.set(at.x - camera.position.x, 0, at.z - camera.position.z).normalize();
      if (way.dot(looks) > SEEN) return;
      list.push({ angle: Math.atan2(looks.x * way.z - looks.z * way.x, way.dot(looks)), near });
    };
    for (const { state, announce, at } of pack.creatures) if (state === 'announcing') look(at, announce);
    for (const { at, isSent, isPast } of pack.lights) if (!isSent && !isPast) look(at, 0.7);
    for (const { at, near } of boss?.dangers ?? []) look(at, near);
    return list.slice(0, 4);
  }

  const her = { feet: player.feet, velocity: player.velocity, looks };
  return {
    fight,
    pack,
    foes,
    begin,
    meet,
    makeWay,
    moveArena,
    wake, // creatures that a boss calls, as the kinds of meet
    get arena() { return arena; },
    get boss() { return boss; },
    // She has just thrown these: they can hit creatures, and a boss that wants to know.
    follow(pieces) {
      foes.follow(pieces);
      boss?.follow?.(pieces);
    },
    get round() { return round; },
    // A great danger: little life, or a giant beside her lifts his arms
    get isInDanger() {
      return fight.isOn && (fight.life < LITTLE || boss?.isInDanger || pack.creatures.some((c) => c.kind === 'giant' && c.state === 'announcing' && c.at.distanceTo(player.feet) < TOO_NEAR));
    },

    // The middle stone, for the key E
    stone: {
      isNear: (feet) => !fight.isOn && foes.isEmpty && !fight.hasFallen && isAtStone(feet),
      words: FIGHT.wake,
      use: () => begin(),
    },

    // Q. Returns whether she could.
    // isAgain: without waiting for the last one, for a gift, see rewards.js
    leap(isAgain = false) {
      const from = player.feet.clone();
      if (!player.leap(isAgain)) return false;
      fight.leap(from);
      effects.puff(from.setY(from.y + 0.1), 5, 0.4, 0.8);
      return true;
    },
    // The healing spell at her own feet is for herself. In a fight it never grows a tree there.
    heal(point) {
      if (point.distanceTo(player.feet) > HER_FEET || !fight.isShown) return false;
      if (fight.heal()) effects.heal(player.feet, 1.4);
      return true;
    },

    // dt: seconds of the world. own: hers, which is never slowed
    update(dt, own, { hasCamera = false, isCalm = false } = {}) {
      time += dt;
      fight.hasCamera = hasCamera;
      fight.update(own);
      if (fight.isOn) {
        const { x, y, z } = player.feet;
        const { middle, endsAt, endsAbove, endsBelow = Infinity } = arena;
        if (arena.catches) catchHer();
        if (Math.hypot(x - middle.x, z - middle.z) > endsAt || y - middle.y > endsAbove || middle.y - player.feet.y > endsBelow) {
          fight.end();
          leave();
          say(FIGHT.left, 3);
        } else {
          if (boss && !boss.isAlive) boss = null;
          if (isOver()) {
            fight.end();
            whenWon();
          }
        }
      }
      if (boss || pack.creatures.length > 0 || pack.lights.length > 0) camera.getWorldDirection(looks).setY(0).normalize();
      pack.update(dt, her);
      boss?.update(dt, her);
      foes.update(dt);
      rings.update(dt, pack.rings, foes.fadeOf);
      if (!fight.isOn && !fight.hasFallen && isHeld) bind(false);
      if (!isTidy && !fight.isOn && !fight.hasFallen && foes.isEmpty) {
        isTidy = true;
        effects.haze = 1;
        world.regrowPlants(arena.middle, arena.endsAt);
        effects.healMarks(arena.middle, arena.endsAt);
        arena.tidy();
      }
      const wanted = fight.isOn ? 1 : isAtStone(player.feet) ? 0.35 : 0;
      if (glow !== wanted || glow > 0) {
        glow += (wanted - glow) * (1 - Math.exp(-dt * 3));
        if (Math.abs(glow - wanted) < 0.005) glow = wanted;
        lightSigns(glow, time);
      }
      bar.update(own, { life: fight.life / 100, isShown: fight.isShown, dangers: fight.isOn ? dangers() : [], isCalm });
    },
  };
}
