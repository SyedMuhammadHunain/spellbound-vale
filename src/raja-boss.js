// The Demon Raja in the world: brings together his rules (raja.js), his body (raja-shape.js), what is seen of his
// magic (raja-magic.js) and his two scenes (raja-scenes.js), and lets her spells reach him. Where he is fought
// comes in from outside:
//   place: see combat.meet: { middle, radius, stones, endsAt, endsAbove, tidy() }
//   hall (may be left out): { pillars: [{ x, z, r, high }], torches: [{ position, light(share) }], openRoof(point), mend() }
// In the game he sits on the throne of the castle: watch(feet) starts the fight when she comes through its doors.
import * as THREE from 'three';
import { createBossBar } from './boss-bar.js';
import { HALL } from './dark-places.js';
import { collapse, createPiece, freeze, keepWorn, loosen, vanish } from './debris.js';
import { CASTLE, groundHeight } from './ground.js';
import { BLACK_FIRE, COLD, createRajaMagic, createSeat, GOLD, WARNING } from './raja-magic.js';
import { DOOR_HALF } from './castle.js';
import { EAVES } from './castle-shapes.js';
import { createEntrance, createLastBlow, END, ENTRANCE, PURPLE_STOP } from './raja-scenes.js';
import { createRajaShape, loadRaja } from './raja-shape.js';
import { aheadOf, ARROWS, BURSTS_AT, createRaja as createRules, LINES, STAR, SUN } from './raja.js';
import { RAJA } from './words.js';

const BREAKS = ['plateL', 'plateR', 'hornL', 'hornR', 'crown', 'sword']; // by what hits him
const STAYS = ['hornL', 'hornR', 'crown', 'sword']; // when his armour bursts
const LINE_PARTS = 10; // places along a line of fire where ice can reach it
const THROWN_FOR = 2.5; // seconds in which a thing that she throws can hit
const FAST = 5; // metres a second, from there a thing hurts
const HIS_HIGH = 3.3;
const SEATED = 1; // metres from his place to the front of his seat
const PURPLE = '#c04bff';
const KNEEL = 0.6; // metres

const UP = new THREE.Vector3(0, 1, 0);

const LEVEL = groundHeight(CASTLE.x, CASTLE.z);
const THRONE = new THREE.Vector3(HALL.x, LEVEL + 1.02, HALL.throne.z - 1.1); // where he is while he sits, his feet on its step
const BEFORE_THRONE = new THREE.Vector3(HALL.x, LEVEL, HALL.throne.z + 4.5); // where he begins to fight
const DOORS = new THREE.Vector3(HALL.x, LEVEL + 0.1, HALL.doors.z + 1); // where she stands up again
const BOX = { x0: HALL.x - HALL.wide / 2, x1: HALL.x + HALL.wide / 2, z0: HALL.z - HALL.long / 2, z1: HALL.z + HALL.long / 2 };
const PILLAR_BREAKS = 5; // metres of a pillar that his blow knocks out
const SWEPT_EVERY = 1.5; // seconds: what is broken off the hall is gone after one to two of these
const BROKEN_OFF = ['loose', 'resting', 'joined']; // so high that the red light is seen above the walls

// Thousands of loose stones would stop the game, so what she and he break in the fight does not stay.
// seen: the pieces that already lay loose at the sweep before.
export function sweepHall(structures, seen) {
  for (const { foe, pieces } of structures) {
    if (foe) continue;
    for (const piece of pieces) {
      if (!BROKEN_OFF.includes(piece.state)) seen.delete(piece);
      else if (seen.has(piece)) {
        vanish(piece);
        seen.delete(piece);
      } else seen.add(piece);
    }
  }
}

// How high the red light has to be to be seen over the walls, as a share of how far it is. way: where it lies, flat.
// top: how high the walls reach.
export function flareHeight(eyes, way, top) {
  const toSide = (at, along, from, to) => (along > 0 ? (to - at) / along : along < 0 ? (from - at) / along : Infinity);
  const wall = Math.max(0.5, Math.min(toSide(eyes.x, way.x, BOX.x0, BOX.x1), toSide(eyes.z, way.z, BOX.z0, BOX.z1)));
  return Math.min(2, (top - eyes.y) / wall + 0.45);
}

// Whether the way from a to b, on the floor, goes through a circle
export function crosses(a, b, { x, z, r }) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = dx * dx + dz * dz;
  const share = long > 0 ? THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / long, 0, 1) : 0;
  return Math.hypot(a.x + dx * share - x, a.z + dz * share - z) < r;
}

// combat.fight comes in as `fight`. clock(): the time of the game. wand(): the tip of her wand. girl(): her body, or null.
// kept(): { lost, beaten } of the saved story as it is now, so that a new story begins with him; keep(record) saves it.
export function createRaja({ scene, world, effects, fight, scenes, combat = null, place = null, hall = null, player, camera = null, forget = () => {}, say = () => {}, clock, wand = null, girl = () => null, isCalm = () => false, losses = 0, random = Math.random, kept = null, keep = () => {} }) {
  let file = null;
  const ready = loadRaja().then((loaded) => { file = loaded; });
  let now = null; // all of one fight
  let memory = { lost: losses, beaten: false }; // used when nothing is saved
  const saved = () => (kept ? kept() ?? { lost: 0, beaten: false } : memory);
  let sink = 0; // metres that her eyes are lower, while she kneels
  function record(change) {
    memory = { ...saved(), ...change };
    keep(memory);
  }
  const bar = createBossBar(document);
  const way = new THREE.Vector3();
  const to = new THREE.Vector3();
  const chest = new THREE.Vector3();

  const pieceAt = (position, radius) => {
    const piece = createPiece({ shape: 'glow-ball', position, scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
    piece.radius = radius;
    piece.worn = true; // nothing draws it
    return piece;
  };
  function takeAway(structure) {
    const at = world.structures.indexOf(structure);
    if (at >= 0) world.structures.splice(at, 1);
    forget(structure);
  }

  // Returns false while he is not loaded yet, or another fight is on.
  function start(combat, { from = player.feet, onWon = () => {}, place: where = place, hall: inHall = hall } = {}) {
    if (!file || now) return false;
    const here = { stones: [], ...where };
    if (!combat.meet({ place: here, foe: boss, from, onWon })) return false;
    now = build(here, onWon, inHall);
    return true;
  }

  // The fight in his hall
  function enter({ onWon = () => {} } = {}) {
    const inHall = world.castle.hall;
    const here = {
      middle: new THREE.Vector3(HALL.x, LEVEL, HALL.z), radius: 20, endsAt: 26, endsAbove: 14, stones: [], box: BOX, door: { x: HALL.x, half: DOOR_HALF },
      blocked: (a, b) => here.stones.some((s) => crosses(a, b, s)),
      tidy() { inHall.mend(); },
    };
    standing(inHall, here.stones);
    if (!start(combat, { from: DOORS, place: here, hall: inHall, onWon })) return false;
    inHall.mend();
    inHall.torches.forEach((torch) => torch.light(0));
    return true;
  }

  const sameSpot = (site, { x, z }) => site?.part === 'pillar' && Math.abs(site.x - x) < 0.5 && Math.abs(site.z - z) < 0.5;
  function stands(pillar) {
    const structure = world.structures.find((s) => sameSpot(s.site, pillar));
    if (!structure) return true; // asleep, so nothing has touched it
    const low = structure.pieces.filter((p) => p.home.position.y < LEVEL + 4);
    return low.filter((p) => p.state === 'solid' || p.state === 'returning').length > low.length / 2;
  }
  // The pillars that still stand, into `into`
  function standing(inHall, into) {
    into.length = 0;
    for (const pillar of inHall.pillars) if (stands(pillar)) into.push(pillar);
    return into;
  }
  // His cuts and his falling star break them.
  function breakPillars(at, reach) {
    if (!now?.hall) return;
    for (const pillar of now.hall.pillars) {
      if (Math.hypot(pillar.x - at.x, pillar.z - at.z) > reach + pillar.r || !stands(pillar)) continue;
      const site = world.sleepers.sites.find((own) => sameSpot(own, pillar));
      if (!site) continue;
      world.sleepers.wake({ site });
      const { structure } = site;
      for (const piece of structure.pieces) {
        if (piece.state !== 'solid' || piece.position.y > LEVEL + PILLAR_BREAKS) continue;
        way.set(piece.position.x - at.x, 0, piece.position.z - at.z).setLength(3 + random() * 4).setY(random() * 3);
        loosen(piece, way);
      }
      collapse(structure);
      effects.puff(chest.set(pillar.x, LEVEL + 1.5, pillar.z), 14, 1.6, 1.8);
    }
  }

  function build(here, onWon, inHall) {
    const hall = inHall;
    const arena = hall ? { ...here, middle: BEFORE_THRONE } : here;
    const rules = createRules({ arena, fight, floorAt: groundHeight, random, tell: (what, more) => tell(what, more), losses: saved().lost });
    rules.facing = Math.atan2(rules.at.x - player.feet.x, rules.at.z - player.feet.z);
    const shape = createRajaShape(scene, file);
    const structure = { kind: 'creature', center: rules.at.clone(), pieces: shape.pieces, site: {} };
    const magic = createRajaMagic(scene);
    magic.fire.walls = here.box ?? null;
    const seat = hall ? null : createSeat(scene);
    if (seat) {
      seat.visible = true;
      seat.position.copy(rules.at);
      seat.rotation.y = rules.facing;
    }
    const self = {
      here, hall, onWon, rules, shape, structure, magic, seat, sweepIn: 0, swept: new Set(),
      arrows: new Map(), lines: new Map(), sun: null, thrown: null,
      time: 0, clipTime: 0, clip: 'idle', hurtFor: 0, burnsFor: 0, lastAt: clock(), end: null, entrance: null,
    };
    structure.foe = createFoe(self);
    world.structures.push(structure);
    self.entrance = createEntrance({
      say,
      isShort: saved().lost > 0,
      on: {
        torches(share) {
          if (hall) hall.torches.forEach((torch, i) => torch.light(THREE.MathUtils.clamp(share * hall.torches.length - i, 0, 1)));
          else effects.light(way.copy(rules.at).setY(rules.at.y + 3), PURPLE, 40 * share, 2);
        },
        done() {
          if (self.seat) {
            self.seat.visible = false;
            effects.puff(rules.at, 16, 1.6, 1.8);
          }
          rules.begin();
          bar.show(RAJA.name, rules.life / rules.full);
        },
      },
    });
    for (const type of ['keydown', 'mousedown']) addEventListener(type, skip);
    return self;
  }
  const skip = (event) => {
    if (!now || now.entrance.isDone || now.entrance.age < 0.5 || event.repeat) return;
    now.entrance.skip();
  };

  // What spells ask, see foes.js
  function createFoe(self) {
    const { rules, shape } = self;
    const foe = {
      get isAlive() { return rules.isAlive; },
      get state() { return rules.state; },
      get announce() { return rules.announce; },
      get middle() { return shape.jointAt('spine_02', new THREE.Vector3()); },
      keeps: () => true,
      isWhole: true,
      hit(point, spell, strength = 1) {
        if (!rules.isAlive) return null;
        const form = rules.form;
        const answer = rules.hit(point, spell, strength);
        if (!rules.isAlive || rules.form !== form || !answer.taken) return answer;
        for (let i = 0; i < answer.tears; i++) tear(point);
        if (answer.burns) self.burnsFor = answer.burns;
        if (answer.each) return answer;
        self.hurtFor = 0.45;
        effects.burst(point, PURPLE, 14, 4, 0.3, 0.5, 1);
        if (spell === 'lightning') effects.sparks(point);
        if (spell === 'heal') effects.light(foe.middle, '#d8ffd0', 50, 2);
        return answer;
      },
      freeze(point) {
        const answer = foe.hit(point, 'ice');
        if (!answer || !answer.taken) return [];
        const whole = shape.pieces.filter((p) => p.state === 'solid');
        for (const piece of whole) freeze(piece, answer.freezes);
        return whole;
      },
      cut(plane) {
        const touched = shape.pieces.filter((p) => p.state === 'solid' && plane.isCrossed(p.position, p.radius + 0.5));
        if (touched.length === 0 || !rules.isAlive) return [];
        foe.hit(touched.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(touched.length), 'slash');
        return touched;
      },
      lift(point) {
        foe.hit(point, 'telekinesis');
        return []; // too heavy
      },
      get isHeldWhole() { return false; },
      carry() {},
      throw() {},
    };
    return foe;
  }

  // The nearest thing that can break off him comes off.
  function tear(point) {
    const { shape, rules } = now;
    let nearest = null;
    let least = Infinity;
    for (const part of shape.parts) {
      if (!part.isWorn || !BREAKS.includes(part.group)) continue;
      const far = part.piece.position.distanceTo(point);
      if (far < least) [nearest, least] = [part.group, far];
    }
    if (!nearest) return;
    way.subVectors(rules.at, point).setY(0).setLength(3).setY(3);
    shape.breakOff(nearest, way);
    if (nearest === 'sword') shape.swordShare = 0;
    if (nearest.startsWith('horn') || nearest === 'sword') rules.lose(nearest);
    effects.burst(point, '#ffcf6a', 18, 5, 0.25, 0.6, 2);
  }

  function burstArmour() {
    const { shape, rules } = now;
    const groups = new Set(shape.parts.filter((p) => !p.isInner && !STAYS.includes(p.group)).map((p) => p.group));
    for (const group of groups) shape.breakOff(group, way.set(0, 3, 0), 11);
    shape.setForm(2);
    chest.copy(rules.at).setY(rules.at.y + 2);
    effects.explosion(chest, 'fire');
    effects.light(chest, PURPLE, 160, 2);
    now.hall?.openRoof(chest);
  }

  function tell(what, more) {
    if (!now) return;
    const { rules } = now;
    switch (what) {
      case 'changing':
        say(RAJA.laughs, 3);
        break;
      case 'bursts':
        burstArmour();
        break;
      case 'dead':
        now.end = createLastBlow({ say, on: ending(now) });
        break;
      case 'cuts':
        effects.strokes.add('violetRing', more.at, way.set(0, 0, 0), more.reach * 1.2, 0.3);
        breakPillars(more.at, more.reach - 0.5);
        break;
      case 'star lands':
        effects.puff(more.at, 26, 3, 2.2);
        effects.light(more.at, PURPLE, 130, 3);
        effects.mark?.(more.at, STAR.reach * 0.7);
        breakPillars(more.at, STAR.reach - 1);
        break;
      case 'sun bursts':
        effects.burst(more.at, '#e9a0ff', 60, 12, 0.45, 0.9, 2);
        effects.light(more.at, PURPLE, 120, 2);
        break;
      case 'just in time':
        effects.light(player.feet, '#ffe08a', 60, 1.5);
        break;
      case 'struck':
        now.hurtFor = 0.45;
        effects.burst(more.point, '#ffd27a', 24, 5, 0.3, 0.6, 1);
        break;
      case 'arrow ends':
        effects.burst(more.at, PURPLE, 10, 3, 0.25, 0.4, 0);
        break;
      default:
    }
  }

  // His end, moment by moment, see raja-scenes.js
  function ending(self) {
    const { rules, shape, magic } = self;
    const middle = new THREE.Vector3();
    return {
      stop() {
        scenes.play(PURPLE_STOP, shape.jointAt('spine_02', middle));
        bar.hide();
      },
      line(share) {
        if (share <= 0) return;
        shape.jointAt('spine_02', middle);
        to.subVectors(player.feet, middle).setY(0).normalize();
        way.crossVectors(UP, to);
        middle.addScaledVector(to, 1.1);
        const PARTS = 14;
        const point = (t) => [middle.x + way.x * (t - 0.5) * 4.4, middle.y + (t - 0.5) * 2.6, middle.z + way.z * (t - 0.5) * 4.4];
        for (let i = 0; i < PARTS; i++) {
          const [a, b] = [(i / PARTS) * share, ((i + 1) / PARTS) * share];
          const high = (t) => 0.01 + 0.055 * Math.sin(Math.PI * t);
          magic.fire.wall(...point(a), ...point(b), high(a), high(b), GOLD, 1, a, b);
        }
      },
      bursts() {
        shape.jointAt('spine_02', middle);
        const groups = new Set(shape.parts.map((p) => p.group));
        for (const group of groups) shape.breakOff(group, way.set(0, 2, 0), 10);
        shape.isVisible = false;
        magic.splinters.burst(middle);
        effects.light(middle, PURPLE, 140, 1.5);
      },
      // His fire flies into her wand.
      fire(share) {
        const target = wand?.() ?? way.copy(player.feet).setY(player.feet.y + 1.2);
        shape.jointAt('spine_02', middle);
        for (let i = 0; i < 4 && share < 0.75; i++) {
          chest.copy(middle).add(to.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2));
          const life = 0.45 + random() * 0.2;
          effects.strokes.add('violet', chest, to.subVectors(target, chest).divideScalar(life), 0.24, life);
        }
      },
      knees() { girl()?.reactions.react('kneel'); },
      laughs() {}, // part of the same movement
      red() {
        const up = self.hall && flareHeight(player.eyes, world.farShape.flareWay(chest), LEVEL + EAVES);
        world.farShape.flare(up || undefined, up ? 3 : 1);
      },
      done() {},
    };
  }

  // Turns her view softly to a place, so that she does not miss what happens there.
  function lookTo(point, dt) {
    if (!camera) return;
    const eye = camera.position;
    const yaw = Math.atan2(eye.x - point.x, eye.z - point.z) - camera.rotation.y;
    const pitch = Math.atan2(point.y - eye.y, Math.hypot(point.x - eye.x, point.z - eye.z)) - camera.rotation.x;
    const share = 1 - Math.exp(-dt * 3);
    player.look((-Math.atan2(Math.sin(yaw), Math.cos(yaw)) * share) / 0.0022, (-pitch * share) / 0.0022);
  }
  function watchEnd(self, dt) {
    const { age } = self.end;
    if (age < END.knees) lookTo(self.shape.jointAt('spine_02', chest), dt);
    else if (age > END.red - 0.8 && !isCalm()) lookTo(world.farShape.flareWay(chest).multiplyScalar(100).add(camera.position), dt);
    else if (camera) { // down again, to her, while she is on her knees
      camera.getWorldDirection(chest).setY(0).setLength(10).add(camera.position).y -= 2.5;
      lookTo(chest, dt);
    }
    const wanted = age > END.knees && age < END.long - 0.8 ? 1 : 0;
    sink += (wanted * KNEEL - sink) * (1 - Math.exp(-dt * 4));
  }

  // ---- What moves of its own ----
  function updateArrows(self) {
    const { rules, arrows } = self;
    for (const arrow of rules.arrows) {
      let structure = arrows.get(arrow);
      if (!structure) {
        const piece = pieceAt(arrow.at, 0.6);
        const end = () => rules.endArrow(arrow);
        structure = { kind: 'creature', center: arrow.at, pieces: [piece], site: {} };
        structure.foe = {
          get isAlive() { return rules.arrows.includes(arrow) && !arrow.isSent; },
          state: 'light',
          announce: 0,
          get middle() { return arrow.at; },
          keeps: () => true,
          hit(point, spell, strength) { if (spell !== 'storm' || random() < strength * 3) end(); },
          freeze() { end(); return []; },
          cut(plane) {
            if (!plane.isCrossed(arrow.at, 0.6)) return [];
            end();
            return [piece];
          },
          lift() { rules.takeArrow(arrow); return []; },
          get isHeldWhole() { return arrow.isHeld && rules.arrows.includes(arrow); },
          carry(center) { arrow.at.copy(center); },
          throw(velocity) {
            if (velocity.lengthSq() > 1) rules.sendBack(arrow, velocity);
            else end();
          },
        };
        arrows.set(arrow, structure);
        world.structures.push(structure);
      }
      structure.pieces[0].position.copy(arrow.at);
      // Stones keep it from her.
      if (arrow.isFlying && !arrow.isSent && self.here.stones.some((s) => arrow.at.y < groundHeight(s.x, s.z) + (s.high ?? 3) && Math.hypot(arrow.at.x - s.x, arrow.at.z - s.z) < s.r)) rules.endArrow(arrow);
    }
    for (const [arrow, structure] of arrows) {
      if (rules.arrows.includes(arrow)) continue;
      arrows.delete(arrow);
      takeAway(structure);
    }
  }

  // Unseen places along each line of fire, so that ice finds it
  function updateLines(self) {
    const { rules, lines } = self;
    for (const line of rules.lines) {
      if (lines.has(line)) continue;
      const pieces = Array.from({ length: LINE_PARTS }, (_, i) => {
        const at = line.from.clone().addScaledVector(line.ahead, ((i + 0.5) / LINE_PARTS) * line.long);
        at.y = groundHeight(at.x, at.z) + 0.3;
        return pieceAt(at, 0.3);
      });
      const structure = { kind: 'creature', center: pieces[LINE_PARTS / 2].position, pieces, site: {} };
      structure.foe = {
        get isAlive() { return rules.lines.includes(line) && !line.isFrozen; },
        isOnlyCold: true, // other spells pass it
        state: 'light',
        announce: 0,
        middle: structure.center,
        keeps: () => true,
        hit() {},
        freeze(point) { rules.freezeLines(point); return []; },
        cut: () => [],
        lift: () => [],
        get isHeldWhole() { return false; },
      };
      lines.set(line, structure);
      world.structures.push(structure);
    }
    for (const [line, structure] of lines) {
      if (rules.lines.includes(line)) continue;
      lines.delete(line);
      takeAway(structure);
    }
  }

  function updateSun(self, dt) {
    const { rules } = self;
    const { sun } = rules;
    if (self.sun && self.sun.of !== sun) {
      takeAway(self.sun);
      self.sun = null;
    }
    if (!sun) return;
    if (!self.sun) {
      self.sun = { kind: 'creature', of: sun, center: sun.at, pieces: [pieceAt(sun.at, 1.2)], site: {} };
      self.sun.foe = {
        get isAlive() { return rules.sun === sun; },
        state: 'light',
        announce: 0,
        middle: sun.at,
        keeps: () => true,
        hit(point, spell, strength = 1) { rules.feed(spell === 'ball' ? 3 : spell === 'storm' || spell === 'hole' ? strength * 0.5 : 1.5 * strength); },
        freeze() { rules.feed(1); return []; },
        cut() { rules.feed(1.5); return []; },
        lift: () => [],
        get isHeldWhole() { return false; },
      };
      world.structures.push(self.sun);
    }
    way.subVectors(sun.at, player.feet).setY(0);
    if (way.length() > 1) {
      way.setLength(rules.pull * dt);
      player.drift(way.x, way.z, dt);
    }
    if (random() < dt * 30) {
      chest.set(random() - 0.5, random() - 0.5, random() - 0.5).setLength(4.5).add(sun.at);
      effects.strokes.add('violet', chest, to.subVectors(sun.at, chest).multiplyScalar(2), 0.09, 0.45);
    }
  }

  // What she has thrown hits him, or fills the black sun.
  function updateThrown(self, dt) {
    const { thrown, rules } = self;
    if (!thrown) return;
    thrown.age += dt;
    if (thrown.age > THROWN_FOR) {
      self.thrown = null;
      return;
    }
    const flying = thrown.pieces.filter((p) => p.state !== 'gone' && (p.state === 'joined' ? p.part.velocity : p.velocity).length() > FAST);
    const { sun } = rules;
    if (sun && !thrown.hasFed) {
      const into = flying.filter((p) => p.position.distanceTo(sun.at) < 2.2).length;
      if (into > 0) {
        thrown.hasFed = true;
        rules.feed(Math.min(SUN.takes, 1 + into / 4));
      }
    }
    if (thrown.hasHit) return;
    const hit = flying.find((p) => {
      const high = p.position.y - rules.at.y - rules.up;
      return high > -0.3 && high < HIS_HIGH && Math.hypot(p.position.x - rules.at.x, p.position.z - rules.at.z) < 1.1 + p.radius;
    });
    if (!hit) return;
    thrown.hasHit = true;
    rules.struckBy(hit.position.clone());
  }

  // ---- What is seen ----
  // Which movement, and how far in it, from 0 to 1; or null: it goes round.
  function poseOf(self, her) {
    const { rules, entrance } = self;
    if (!entrance.isDone) return entrance.pose;
    if (self.end) return { clip: 'hitChest', share: 0.4 };
    const { state, share, attack } = rules;
    if (self.hurtFor > 0 && (state === 'roaming' || state === 'resting')) return { clip: 'hitChest', share: 1 - self.hurtFor / 0.45 };
    switch (state) {
      case 'announcing':
      case 'attacking': {
        const late = state === 'attacking';
        if (attack === 'cuts') return { clip: 'attack', share: late ? 0.35 + 0.65 * share : 0.35 * share };
        if (attack === 'arrows' || attack === 'lines') return { clip: 'cast', share: late ? 0.5 + 0.5 * share : 0.5 * share };
        return { clip: 'raise', share: late ? 0.6 + 0.4 * share : 0.6 * share };
      }
      case 'open': return { clip: 'idle', lean: 0.3 };
      case 'stunned':
      case 'frozen': return { clip: 'hitChest', share: 0.45 };
      case 'calm': return { clip: 'hitHead', share: 0.45 };
      case 'changing': return rules.age < BURSTS_AT ? { clip: 'talk', lean: -0.18 } : { clip: 'raise', share: Math.min(1, (rules.age - BURSTS_AT) / 1.5) };
      default: {
        const speed = Math.hypot(rules.velocity.x, rules.velocity.z);
        return speed > 0.7 && rules.form === 1 ? { clip: 'walk', pace: speed / 2.4 } : { clip: 'idle' };
      }
    }
  }

  function updateBody(self, dt, her) {
    const { rules, shape } = self;
    const pose = poseOf(self, her);
    if (pose.clip !== self.clip) [self.clip, self.clipTime] = [pose.clip, 0];
    const isStill = rules.state === 'frozen' || self.end;
    self.clipTime += isStill ? 0 : dt * (pose.pace ?? 1);
    const { long } = file.clips[pose.clip];
    const at = way.copy(rules.at);
    at.y += rules.up;
    if (pose.isSeated && self.hall) at.lerpVectors(THRONE, rules.at, pose.clip === 'rise' ? THREE.MathUtils.smoothstep(pose.share, 0.2, 1) : 0);
    else if (pose.isSeated && pose.clip === 'sit') at.addScaledVector(aheadOf(rules.facing, to), SEATED - 0.8);
    const storm = world.wind.storm.w > 0.1 && rules.state === 'roaming' ? 0.2 : 0;
    keepWorn(shape.parts);
    shape.update(dt, {
      at, facing: rules.facing, floor: rules.at.y, clip: pose.clip,
      time: pose.share === undefined ? self.clipTime : pose.share * long * 0.999,
      loops: pose.share === undefined,
      lean: pose.lean ?? storm,
      wind: rules.form === 2 ? 2.2 : 0.6,
      lift: rules.up > 0.3 ? 0.6 : 0,
    });
    shape.jointAt('spine_02', self.structure.center);
    if (self.burnsFor > 0) {
      self.burnsFor -= dt;
      effects.flame(shape.jointAt('spine_03', chest).addScaledVector(aheadOf(rules.facing, to), -0.5), 0.8);
    }
  }

  function drawFire(self, dt) {
    const { rules, magic } = self;
    const { fire } = magic;
    const floor = groundHeight;

    for (const line of rules.lines) {
      const front = rules.state === 'attacking' ? rules.age * LINES.pace : 0;
      const PART = 2;
      for (let d = 0; d < line.long; d += PART) {
        const end = Math.min(line.long, d + PART);
        const [ax, az] = [line.from.x + line.ahead.x * d, line.from.z + line.ahead.z * d];
        const [bx, bz] = [line.from.x + line.ahead.x * end, line.from.z + line.ahead.z * end];
        const [ay, by] = [floor(ax, az) + 0.06, floor(bx, bz) + 0.06];
        const sort = line.isFrozen ? COLD : d < front ? BLACK_FIRE : WARNING;
        const much = sort === WARNING ? Math.min(1, 0.35 + rules.announce) : 1;
        fire.band(ax, ay, az, bx, by, bz, LINES.half, sort, much, d, end);
        if (sort === WARNING) continue;
        const high = (s) => (line.isFrozen ? 0.5 : LINES.high) * (0.65 + 0.35 * Math.sin(s * 2.3 + (line.isFrozen ? 0 : self.time * 17)));
        fire.wall(ax, ay, az, bx, by, bz, high(d), high(end), sort, 1, d, end);
      }
    }
    for (const ring of rules.rings) {
      const PARTS = 56;
      for (let i = 0; i < PARTS; i++) {
        const [a, b] = [(i / PARTS) * Math.PI * 2, ((i + 1) / PARTS) * Math.PI * 2];
        const [ax, az, bx, bz] = [ring.at.x + Math.cos(a) * ring.r, ring.at.z + Math.sin(a) * ring.r, ring.at.x + Math.cos(b) * ring.r, ring.at.z + Math.sin(b) * ring.r];
        const [ay, by] = [floor(ax, az) + 0.08, floor(bx, bz) + 0.08];
        fire.band(ax, ay, az, bx, by, bz, 0.8, BLACK_FIRE, 1, i * 1.3, (i + 1) * 1.3);
        fire.wall(ax, ay, az, bx, by, bz, 0.8, 0.8, BLACK_FIRE, 1, i * 1.3, (i + 1) * 1.3);
      }
    }
    if (rules.star) {
      fire.patch(rules.star.at, rules.star.r, BLACK_FIRE, 0.55, floor);
      fire.patch(rules.star.at, STAR.reach, WARNING, 1, floor);
    }
    if (rules.sun) fire.patch(rules.sun.at, SUN.reach, WARNING, rules.announce || 1, floor);
    if (rules.state === 'announcing' && rules.attack === 'cuts') {
      const long = rules.broken.has('sword') ? 0.6 : 1;
      to.copy(rules.at).addScaledVector(aheadOf(rules.facing, way), 2.3 * long);
      fire.patch(to, 2.5 * long, WARNING, 0.4 + 0.6 * rules.announce, floor, Math.atan2(way.z, way.x), Math.PI * 1.3);
    }
    // The pillar of black fire in which he changes
    if (rules.state === 'changing') {
      const share = Math.sin(Math.PI * Math.min(1, rules.share * 1.15));
      const PARTS = 14;
      const r = 1.9 * (0.4 + 0.6 * share);
      for (let i = 0; i < PARTS; i++) {
        const [a, b] = [(i / PARTS) * Math.PI * 2 + self.time * 2, ((i + 1) / PARTS) * Math.PI * 2 + self.time * 2];
        const high = (n) => 11 * share * (0.6 + 0.4 * Math.sin(n * 2.4 + self.time * 11));
        fire.wall(rules.at.x + Math.cos(a) * r, rules.at.y, rules.at.z + Math.sin(a) * r,
          rules.at.x + Math.cos(b) * r, rules.at.y, rules.at.z + Math.sin(b) * r, high(i), high(i + 1), BLACK_FIRE, 0.7, i * 1.7, (i + 1) * 1.7);
      }
    }
  }

  function remove() {
    const self = now;
    const { hall } = self;
    now = null;
    for (const type of ['keydown', 'mousedown']) removeEventListener(type, skip);
    self.rules.stop();
    for (const structure of [self.structure, ...self.arrows.values(), ...self.lines.values(), ...(self.sun ? [self.sun] : [])]) takeAway(structure);
    self.magic.remove();
    self.shape.dispose();
    if (self.seat) scene.remove(self.seat);
    bar.hide();
    hall?.torches.forEach((torch) => torch.light(1));
    hall?.mend();
  }

  // The boss of combat.meet
  const boss = {
    get isAlive() { return now !== null && (now.rules.isAlive || !now.end?.isDone); },
    get isInDanger() { return now?.rules.state === 'announcing' && (now.rules.attack === 'star' || now.rules.attack === 'sun'); },
    get dangers() {
      if (!now) return [];
      const { rules } = now;
      const list = rules.arrows.filter((a) => a.isFlying && !a.isSent).map(({ at }) => ({ at, near: 0.7 }));
      if (rules.state === 'announcing') list.push({ at: rules.at, near: rules.announce });
      return list;
    },
    follow(pieces) {
      if (now && pieces.length > 0) now.thrown = { pieces, age: 0, hasHit: false, hasFed: false };
    },
    // dt: seconds of the world, which the scenes slow down
    update(dt, her) {
      const self = now;
      if (!self) return;
      const time = clock();
      const real = Math.min(0.05, Math.max(0, time - self.lastAt));
      self.lastAt = time;
      self.time += dt;
      self.hurtFor -= dt;
      const { rules, magic } = self;
      scenes.isCalm = isCalm();
      self.entrance.update(real);
      if (self.hall) {
        standing(self.hall, self.here.stones);
        if ((self.sweepIn -= real) <= 0) {
          self.sweepIn = SWEPT_EVERY;
          sweepHall(world.structures, self.swept);
        }
      }
      if (self.entrance.isDone) rules.update(dt, her);
      updateArrows(self);
      updateLines(self);
      updateSun(self, dt);
      updateThrown(self, dt);
      updateBody(self, dt, her);
      magic.fire.begin(dt);
      drawFire(self, dt);
      self.end?.update(real);
      if (self.end) watchEnd(self, real);
      magic.fire.end();
      magic.arrows.draw(rules.arrows, to.copy(player.feet).setY(player.feet.y + 1));
      magic.sun.draw(dt, rules.sun);
      magic.splinters.update(dt, groundHeight);
      bar.update(real, rules.life / rules.full);
      // His end is over: the fight is won. What is left of him stays a moment.
      if (self.end?.isDone) {
        now = null;
        for (const type of ['keydown', 'mousedown']) removeEventListener(type, skip);
        sink = 0;
        record({ lost: 0, beaten: true });
        leftOver = self;
        setTimeout(clearLeftOver, 6000);
      }
    },
    // She fell or went away.
    leave() {
      if (!now) return;
      const { rules, onWon } = now;
      const isDead = !rules.isAlive;
      const change = isDead ? { beaten: true } : fight.hasFallen ? { lost: saved().lost + 1 } : {};
      sink = 0;
      record(change);
      remove();
      if (isDead) onWon([]);
    },
  };

  let leftOver = null;
  function clearLeftOver() {
    if (!leftOver) return;
    const self = leftOver;
    leftOver = null;
    takeAway(self.structure);
    self.magic.remove();
    self.shape.dispose();
    if (self.seat) scene.remove(self.seat);
    hall?.mend();
  }

  // defineProperties, not assign: the getters have to stay getters.
  return Object.defineProperties(boss, Object.getOwnPropertyDescriptors({
    ready,
    start(combat, options) {
      clearLeftOver();
      return start(combat, options);
    },
    enter(options) {
      clearLeftOver();
      return enter(options);
    },
    // For every picture: the fight in the hall begins when she comes in through its doors, once the gate is open.
    watch(feet, options) {
      if (now || saved().beaten || !world.castle.gate.isOpen) return false;
      const isInside = Math.abs(feet.x - HALL.x) < HALL.wide / 2 - 1 && feet.z < HALL.doors.z - 1.5 && feet.z > BOX.z0 && Math.abs(feet.y - LEVEL) < 3;
      return isInside && boss.enter(options);
    },
    get sink() { return sink; },
    get isBeaten() { return saved().beaten; },
    get fight() { return now; }, // for scripts: rules, shape
    // What the music needs to know, see music.js. quiet: seconds of silence in the entrance, until his first line
    get heard() {
      if (!now) return null;
      const { rules, entrance, end } = now;
      return {
        id: 'raja', form: rules.form, forms: 2, life: rules.life / rules.full, isChanging: rules.state === 'changing',
        entrance: entrance.isDone ? null : { age: entrance.age, quiet: saved().lost > 0 ? 1 : ENTRANCE.lines[0] }, end: end?.age ?? null,
      };
    },
    get losses() { return saved().lost; },
    bar,
  }));
}
