// The bosses in the world: brings together their rules (boss.js), their shapes, their warnings (boss-marks.js), the
// golden bar, the fight (combat.js) and lets her spells reach them. One for the whole game:
//   const bosses = createBosses({ scene, world, effects, combat, scenes, player, camera, forget, say, clock, ... });
//   bosses.add(BOSS);             // when its region is loaded
//   bosses.start('id', { onWon }) // false while it loads or another fight is on: call again
import * as THREE from 'three';
import { createBoss, createEntrance, createLastBlow } from './boss.js';
import { createBossBar } from './boss-bar.js';
import { createBossMarks, GOLD } from './boss-marks.js';
import { createPiece, freeze, keepWorn } from './debris.js';
import { groundHeight } from './ground.js';
import { sweepHall } from './raja-boss.js';
import { PURPLE_STOP } from './raja-scenes.js';
import { FIGHT } from './words.js';

const ENDS_ABOVE = 30; // metres, when the arena gives none
const SWEPT_EVERY = 1.5; // seconds
const THROWN_FOR = 2.5; // seconds in which a thing that she throws can hit
const FAST = 5; // metres a second, from there a thing hurts
const LINGERS = 6000; // ms until what is left of him is taken away
const SKIPS_AFTER = 0.5; // seconds
const SPARKS = '#ffcf8a';
const NO_RECORD = { lost: 0, beaten: false, form: 1 };

// A place of a shape that spells can aim at: it is not drawn. radius: how near one must aim.
export function hitPiece(position, radius) {
  const piece = createPiece({ shape: 'glow-ball', position, scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
  piece.radius = radius;
  piece.worn = true;
  return piece;
}

const way = new THREE.Vector3();
const chest = new THREE.Vector3();
const place = (at, y = at.y) => new THREE.Vector3(at.x, y ?? groundHeight(at.x, at.z), at.z);

// combat: see combat.js. clock(): the time of the game. kept(id): { lost, beaten, form } of the saved story, or undefined;
// keep(id, record) saves it. onReward(reward): the first win. onBeaten(id): every win, for the quest step { beat: id }.
export function createBosses({ scene, world, effects, combat, scenes, player, camera = null, forget = () => {}, say = () => {}, clock, kept = null, keep = () => {}, onReward = () => {}, onBeaten = () => {}, isCalm = () => false, document = globalThis.document, random = Math.random, speak = () => {} }) {
  const { fight } = combat;
  const registry = new Map(); // id → { boss, files, ready }
  const memory = {}; // used when nothing is saved
  const helpers = [];
  const bar = createBossBar(document);
  let now = null; // all of one fight
  let lingering = null; // the shape of one that was beaten

  // A line of the one who is fought: it stands, and it is heard, see voices.js
  const tells = (text, seconds) => {
    say(text, seconds);
    if (now) speak(now.boss.id, text, seconds);
  };

  const record = (id) => ({ ...NO_RECORD, ...(kept ? kept(id) : memory[id]) });
  function save(id, change) {
    memory[id] = { ...record(id), ...change };
    keep(id, memory[id]);
  }

  function add(boss) {
    for (const one of [...(boss.before ?? []), boss]) {
      if (registry.get(one.id)?.boss === one) continue;
      const entry = { boss: one, files: null, ready: false };
      if (one.load) entry.loading = one.load().then((files) => Object.assign(entry, { files, ready: true }));
      else entry.ready = true;
      registry.set(one.id, entry);
    }
    return registry.get(boss.id).loading ?? Promise.resolve();
  }

  // Resolves when the files of his shapes are there
  const ready = (id) => registry.get(id)?.loading ?? Promise.resolve();

  // The next fight of a boss that has several in a row
  const nextOf = (boss) => (boss.before ?? []).find((one) => !record(one.id).beaten) ?? boss;

  function takeAway(structure) {
    const at = world.structures.indexOf(structure);
    if (at >= 0) world.structures.splice(at, 1);
    forget(structure);
  }
  function addStructure(center, pieces, foe) {
    const structure = { kind: 'creature', center, pieces, site: {}, foe };
    world.structures.push(structure);
    return structure;
  }

  // What the fight needs of an arena, see combat.meet
  const placeOf = (arena, stood) => ({
    middle: arena.middle, radius: arena.radius, stones: arena.stones, endsAt: arena.endsAt ?? arena.radius + 12, endsAbove: arena.endsAbove ?? ENDS_ABOVE,
    endsBelow: arena.endsBelow, floorAt: arena.floorAt, ceiling: arena.ceiling, sky: arena.sky, noFly: arena.noFly, catches: arena.catches,
    standAt: arena.standAt, pull: arena.pull, tidy: () => arena.tidy?.(), stood,
  });

  // from: where she stands up after a fall, when the arena has no standAt. again: fought once more, with the short entrance.
  // exact: this fight, and none that goes before it. onWon({ shape, boss }). arena: replaces parts of BOSS.arena
  // start() is refused: the line says why
  const refuse = () => {
    say(fight.hasFallen ? FIGHT.fallen : FIGHT.busy, 3);
    return false;
  };
  function start(id, options = {}) {
    const asked = registry.get(id)?.boss;
    if (!asked) return false;
    if (now) return now.boss.id === id ? false : refuse();
    const entry = registry.get(options.exact ? id : nextOf(asked).id);
    if (!entry.ready) return false;
    if (combat.makeWay?.() === false) return refuse();
    const { boss } = entry;
    const middle = place(boss.arena.middle);
    const arena = { ...boss.arena, ...options.arena, middle, stones: [...(boss.arena.stones ?? [])] };
    const saved = record(boss.id);
    const self = {
      boss, options, shape: null, bodies: [], shots: new Map(), hazards: new Map(), helped: new Set(), thrown: null,
      sweepIn: SWEPT_EVERY, swept: new Set(), hurtFor: 0, burnsFor: 0, lastAt: clock(), end: null, entrance: null,
    };
    const rules = self.rules = createBoss(boss, {
      fight, arena, floorAt: groundHeight, random, losses: saved.lost, form: saved.form,
      minions: () => combat.pack.creatures.length, tell: (what, more) => tell(self, what, more),
    });
    const stood = boss.atOnce ? () => { combat.foes.clear(); start(id, options); } : undefined;
    const from = rules.arena.standAt ? place(rules.arena.standAt) : options.from ?? player.feet;
    if (!combat.meet({ place: placeOf(rules.arena, stood), foe: adapter, from, onWon: () => won(self) })) return false;
    clearLingering();
    now = self;
    rules.facing = Math.atan2(rules.at.x - player.feet.x, rules.at.z - player.feet.z);
    self.marks = createBossMarks(scene, (x, z) => rules.floorAt(x, z));
    self.shape = boss.shape(scene, entry.files);
    self.shape.setForm?.(rules.form);
    self.bodies = (self.shape.bodies ?? [{ name: 'body', pieces: self.shape.pieces, middle: (out) => self.shape.jointAt('middle', out) }]).map((body) => {
      const structure = addStructure(rules.at.clone(), body.pieces, createFoe(self, body));
      return { body, structure };
    });
    self.entrance = createEntrance(boss.entrance, {
      isShort: saved.lost > 0 || Boolean(options.again),
      say: tells,
      at: (age) => boss.entrance.at?.(age, context(self)),
      done() {
        rules.begin();
        bar.show(boss.name, rules.life / rules.full, boss.forms.slice(1).map((f) => f.from));
      },
    });
    for (const type of ['keydown', 'mousedown']) globalThis.addEventListener?.(type, skip);
    return true;
  }

  const context = (self) => ({ b: self.rules, shape: self.shape, effects, say: tells, player, scene, marks: self.marks });
  const skip = (event) => {
    if (!now || now.entrance.isDone || now.entrance.age < SKIPS_AFTER || event.repeat) return;
    now.entrance.skip();
    speak(now.boss.id, '');
  };

  // What spells ask, see foes.js
  function createFoe(self, body) {
    const { rules } = self;
    const foe = {
      get isAlive() { return rules.isAlive && !body.isGone; },
      get state() { return rules.state; },
      get announce() { return rules.announce; },
      get middle() { return body.middle(new THREE.Vector3()); },
      get reach() { return body.reach ?? self.boss.reach; },
      keeps: () => true,
      isWhole: true,
      hit(point, spell, strength = 1) {
        if (!rules.isAlive) return null;
        const form = rules.form;
        const answer = rules.hit(point, spell, strength, body.name);
        if (!rules.isAlive || rules.form !== form || !answer.taken) return answer;
        for (let i = 0; i < answer.tears; i++) tear(self, point);
        if (answer.burns) self.burnsFor = answer.burns;
        if (answer.each) return answer;
        self.hurtFor = 0.45;
        effects.burst(point, SPARKS, 14, 4, 0.3, 0.5, 1);
        if (spell === 'lightning') effects.sparks(point);
        if (spell === 'heal') effects.light(foe.middle, '#d8ffd0', 50, 2);
        return answer;
      },
      freeze(point) {
        const answer = foe.hit(point, 'ice');
        if (!answer?.taken) return [];
        const whole = body.pieces.filter((p) => p.state === 'solid');
        for (const piece of whole) freeze(piece, answer.freezes);
        return whole;
      },
      cut(plane) {
        const touched = body.pieces.filter((p) => p.state === 'solid' && plane.isCrossed(p.position, p.radius + 0.5));
        if (touched.length === 0 || !foe.isAlive) return [];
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
  function tear({ boss, shape, rules }, point) {
    let nearest = null;
    let least = Infinity;
    for (const part of shape.parts ?? []) {
      if (!part.isWorn || !boss.breaks?.includes(part.group)) continue;
      const far = part.piece.position.distanceTo(point);
      if (far < least) [nearest, least] = [part.group, far];
    }
    if (!nearest) return;
    way.subVectors(rules.at, point).setY(0).setLength(3).setY(3);
    shape.breakOff(nearest, way);
    rules.lose(nearest);
    effects.burst(point, SPARKS, 18, 5, 0.25, 0.6, 2);
  }

  // Something that flies, as her spells see it
  function shotFoe(self, shot, piece) {
    const { rules } = self;
    const end = () => rules.endShot(shot);
    return {
      get isAlive() { return rules.shots.includes(shot) && !shot.isSent; },
      state: 'light',
      announce: 0,
      get middle() { return shot.at; },
      keeps: () => true,
      hit(point, spell, strength = 1) { if (spell !== 'storm' || random() < strength * 3) end(); },
      freeze() { end(); return []; },
      cut(plane) {
        if (!plane.isCrossed(shot.at, 0.6)) return [];
        end();
        return [piece];
      },
      lift() { rules.takeShot(shot); return []; },
      get isHeldWhole() { return shot.isHeld && rules.shots.includes(shot); },
      carry(center) { shot.at.copy(center); },
      throw(velocity) {
        if (velocity.lengthSq() > 1) rules.sendBack(shot, velocity);
        else end();
      },
    };
  }
  // A thing that goes on after an attack and that her spells can change
  function hazardFoe(self, hazard) {
    const { rules } = self;
    const tellIt = (spell, point = hazard.at) => hazard.hit(spell, hazard, rules, point);
    return {
      get isAlive() { return rules.hazards.includes(hazard); },
      state: 'light',
      announce: 0,
      get middle() { return hazard.at; },
      keeps: () => true,
      hit(point, spell) { tellIt(spell, point); },
      freeze(point) { tellIt('ice', point); return []; },
      cut(plane) { if (plane.isCrossed(hazard.at, hazard.r ?? 1)) tellIt('slash'); return []; },
      lift() { tellIt('telekinesis'); return []; },
      get isHeldWhole() { return false; },
    };
  }

  // Keeps one structure for each of the things, and draws them
  function follow(self, map, things, make) {
    for (const thing of things) {
      let structure = map.get(thing);
      if (!structure) map.set(thing, structure = make(thing));
      structure.pieces[0].position.copy(thing.at);
    }
    for (const [thing, structure] of map) {
      if (things.includes(thing)) continue;
      map.delete(thing);
      takeAway(structure);
    }
  }
  function updateThings(self) {
    const { rules, marks } = self;
    follow(self, self.shots, rules.shots, (shot) => {
      const piece = hitPiece(shot.at, shot.radius ?? 0.6);
      return addStructure(shot.at, [piece], shotFoe(self, shot, piece));
    });
    follow(self, self.hazards, rules.hazards.filter((h) => h.hit && h.at), (hazard) => addStructure(hazard.at, [hitPiece(hazard.at, hazard.r ?? 1)], hazardFoe(self, hazard)));
    for (const shot of rules.shots) {
      if (!shot.isHidden) marks.orb(shot.at, shot.size ?? 0.45, shot.isSent || shot.isHeld ? '#9fd8ff' : shot.color ?? '#ff8a3c');
    }
  }

  // What she has thrown hits him.
  function updateThrown(self, dt) {
    const { thrown, rules } = self;
    if (!thrown) return;
    thrown.age += dt;
    if (thrown.age > THROWN_FOR) {
      self.thrown = null;
      return;
    }
    for (const piece of thrown.pieces) {
      if (piece.state === 'gone' || (piece.state === 'joined' ? piece.part.velocity : piece.velocity).length() <= FAST) continue;
      const hit = self.bodies.find(({ body }) => body.pieces.some((own) => own.position.distanceTo(piece.position) < own.radius + piece.radius + 0.3));
      if (!hit) continue;
      self.thrown = null;
      rules.struckBy(piece.position.clone(), undefined, hit.body.name);
      return;
    }
  }

  function updateHelpers(self) {
    const { rules } = self;
    for (const helper of helpers) {
      if (self.helped.has(helper) || !rules.isAlive || rules.state === 'waiting' || rules.state === 'changing') continue;
      if (fight.life >= 100 * helper.below || fight.hasFallen || helper.isReady?.() === false) continue;
      self.helped.add(helper);
      rules.struckBy(rules.at.clone(), helper.hits);
      fight.heal();
      helper.come?.(player.feet, rules);
    }
  }

  function tell(self, what, more) {
    if (now !== self) return;
    const { rules, shape, boss } = self;
    switch (what) {
      case 'say':
        tells(more.text, more.seconds);
        break;
      case 'form':
        shape.setForm?.(more.form);
        combat.moveArena(placeOf(more.arena, combat.arena.stood));
        if (more.her) {
          player.standAt?.(place(more.her));
          if (more.her.flying) player.takeOff?.();
        }
        save(boss.id, { form: Math.max(more.form, record(boss.id).form) });
        effects.explosion(chest.copy(rules.at).setY(rules.at.y + 2), 'fire');
        effects.light(chest, SPARKS, 160, 2);
        break;
      case 'summon': combat.wake(more.kinds); break;
      case 'loses': shape.breakOff(more.group, way.set(0, 3, 0)); break;
      case 'dead':
        self.end = createLastBlow(boss.ending, ending(self));
        break;
      case 'just in time': effects.light(player.feet, '#ffe08a', 60, 1.5); break;
      case 'struck':
        self.hurtFor = 0.45;
        effects.burst(more.point, SPARKS, 24, 5, 0.3, 0.6, 1);
        break;
      case 'shot ends': effects.burst(more.at, more.color ?? '#ff8a3c', 10, 3, 0.25, 0.4, 0); break;
      default:
    }
  }

  // His end, moment by moment
  function ending(self) {
    const { rules, shape, boss } = self;
    const middle = new THREE.Vector3();
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    return {
      stop() {
        scenes.play(PURPLE_STOP, self.bodies[0].body.middle(middle));
        bar.hide();
        combat.pack.leave();
      },
      // A golden line across him
      line(share) {
        if (share <= 0) return;
        self.bodies[0].body.middle(middle);
        way.subVectors(player.feet, middle).setY(0).normalize();
        way.set(-way.z, 0, way.x).multiplyScalar(boss.wide ?? 2.4).setY((boss.wide ?? 2.4) * 0.6);
        self.marks.path(from.copy(middle).sub(way), to.copy(middle).add(way), share, GOLD, 0.3);
      },
      end() {
        if (boss.ending.words) tells(boss.ending.words, 3);
        if (boss.ending.kind !== 'bursts') return;
        self.bodies[0].body.middle(middle);
        for (const group of new Set((shape.parts ?? []).map((p) => p.group))) shape.breakOff(group, way.set(0, 2, 0), 10);
        shape.isVisible = false;
        effects.explosion(middle, 'fire');
        effects.burst(middle, '#ffe9a6', 90, 14, 0.5, 1.2, 3);
        effects.light(middle, '#ffe08a', 140, 1.5);
      },
      ending(age, share) {
        rules.ending = { kind: boss.ending.kind, share, age };
        (boss.ending.at ?? boss.ending.during)?.(age, context(self));
      },
      done() {},
    };
  }

  function update(self, dt, her) {
    const { rules, shape, marks, boss } = self;
    const time = clock();
    const real = Math.min(0.05, Math.max(0, time - self.lastAt));
    self.lastAt = time;
    scenes.isCalm = isCalm();
    marks.begin();
    self.entrance.update(real);
    rules.update(dt, her);
    player.slow = rules.herPace;
    if (boss.arena.sweeps && (self.sweepIn -= real) <= 0) {
      self.sweepIn = SWEPT_EVERY;
      sweepHall(world.structures, self.swept);
    }
    self.hurtFor -= dt;
    keepWorn(shape.parts);
    shape.update(dt, rules, her);
    for (const { body, structure } of self.bodies) body.middle(structure.center);
    if (self.burnsFor > 0) {
      self.burnsFor -= dt;
      effects.flame(self.bodies[0].body.middle(chest), 0.8);
    }
    updateThings(self);
    updateThrown(self, dt);
    updateHelpers(self);
    rules.warn(marks);
    self.end?.update(real);
    marks.end();
    bar.update(real, rules.life / rules.full);
  }

  function remove(self, isShapeKept = false) {
    if (!isShapeKept) speak(self.boss.id, ''); // a lost fight: nothing more of him
    for (const type of ['keydown', 'mousedown']) globalThis.removeEventListener?.(type, skip);
    self.rules.stop();
    for (const structure of [...self.bodies.map((one) => one.structure), ...self.shots.values(), ...self.hazards.values()]) takeAway(structure);
    self.marks.remove();
    if (!isShapeKept) self.shape.dispose();
    bar.hide();
    player.slow = 1;
  }

  function clearLingering() {
    lingering?.dispose();
    lingering = null;
  }

  // The last blow is over: what is left of him stays a moment, or lives on.
  function won(self) {
    const { boss, shape, options } = self;
    const isFirst = !record(boss.id).beaten;
    save(boss.id, { lost: 0, beaten: true, form: 1 }); // the form that was reached is forgotten: again begins at the first
    if (!boss.ending.lives) {
      lingering = shape;
      setTimeout(() => { if (lingering === shape) clearLingering(); }, LINGERS);
    }
    if (isFirst && boss.reward) onReward(boss.reward);
    onBeaten(boss.id);
    options.onWon?.({ shape: boss.ending.lives ? shape : null, boss });
  }

  // The boss of combat.meet
  const adapter = {
    get isAlive() { return now !== null && (now.rules.isAlive || !now.end?.isDone); },
    get isInDanger() { return now?.rules.isInDanger ?? false; },
    get dangers() {
      if (!now) return [];
      const { rules } = now;
      const list = rules.shots.filter((s) => !s.isSent).map(({ at }) => ({ at, near: 0.7 }));
      if (rules.state === 'announcing') list.push({ at: rules.at, near: rules.announce });
      return list;
    },
    follow(pieces) {
      if (now && pieces.length > 0) now.thrown = { pieces, age: 0 };
    },
    update(dt, her) {
      const self = now;
      if (!self) return;
      update(self, dt, her);
      if (!self.end?.isDone) return;
      now = null;
      remove(self, true);
    },
    // She fell or went away.
    leave() {
      const self = now;
      if (!self) return;
      now = null;
      const { rules, boss } = self;
      if (!rules.isAlive) {
        remove(self, true);
        won(self);
        return;
      }
      if (fight.hasFallen) save(boss.id, { lost: record(boss.id).lost + 1, form: Math.max(rules.form, record(boss.id).form) });
      remove(self);
    },
  };

  return {
    add,
    start,
    ready,
    def: (id) => registry.get(id)?.boss ?? null,
    record,
    get isBusy() { return now !== null; },
    get current() { return now?.rules ?? null; },
    // What the music needs to know, see music.js. quiet: seconds of silence in the entrance, until the first line
    get heard() {
      if (!now) return null;
      const { boss, rules, entrance, end } = now;
      return {
        id: boss.id, form: rules.form, forms: boss.forms.length, life: rules.life / rules.full, isChanging: rules.state === 'changing',
        entrance: entrance.isDone ? null : { age: entrance.age, quiet: entrance.long > 3 ? entrance.long * 0.35 : 1 }, end: end?.age ?? null,
      };
    },
    get shape() { return now?.shape ?? null; },
    // Metres that the camera goes back, see view.js
    get pull() { return now?.rules.arena.pull ?? 0; },
    // Those that can be fought once more, for the book
    beaten: () => [...registry.values()].filter(({ boss }) => record(boss.id).beaten).map(({ boss }) => ({ id: boss.id, name: boss.name })),
    // A friend who comes once in each fight when her life is low: { below: share of her life, hits, isReady(), come(at, b) }
    addHelper(helper) { helpers.push(helper); },
  };
}
