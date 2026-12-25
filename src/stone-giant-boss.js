// Orrud in the world: brings together his rules (stone-giant.js), his body (stone-giant-shape.js) and the walking on
// him (stone-giant-walk.js), draws what warns her, and lets her spells reach his 16 parts.
import * as THREE from 'three';
import { createBossBar } from './boss-bar.js';
import { createPiece, freeze } from './debris.js';
import { groundHeight } from './ground.js';
import { ORRUD } from './stone-giant-words.js';
import { createStoneGiantShape } from './stone-giant-shape.js';
import { PARTS } from './stone-giant-pose.js';
import { createRider, decksOf, freeWay, pushOut, shapesOf } from './stone-giant-walk.js';
import { ANSWERS, ATTACKS, createOrrud, FORMS, LIFE, REWARD } from './stone-giant.js';

export const PLACE = { x: -30, z: 395, radius: 45, endsAt: 75, endsAbove: 100 };
const SHOWN = { time: 5, calm: 2, far: 66, high: 17 }; // the view of him when he stands up
const HIT_STOP = { time: 0.45, pace: 0.2 }; // a blink of slow time when a great thing falls
const DIP = { most: 0.55, reach: 80 }; // metres
const MOST_TORN = 90; // stones that spells tear out of him in one fight
const WARNING = '#ff7a3c';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// The data of a boss in the form of the region kit, see SPEC-region-kit.md
export const BOSS = {
  id: 'orrud', name: ORRUD.name, life: LIFE, forms: FORMS, attacks: ATTACKS, answers: ANSWERS,
  move(b, dt, her) { b.update(dt, her); },
  shape: (scene, files) => createStoneGiantShape(scene, files.materials),
  arena: { middle: { x: PLACE.x, z: PLACE.z }, radius: PLACE.radius, stones: [], endsAt: PLACE.endsAt, endsAbove: PLACE.endsAbove, pull: 6.8, standAt: { x: PLACE.x + 21, z: PLACE.z + 26 } },
  entrance: { long: 7, again: 2.5, lines: [ORRUD.rises], at: () => null },
  ending: { kind: 'sinks', words: [ORRUD.falls] },
  reward: REWARD,
};

// combat: see combat.js; fight is combat.fight. view and player: theirs get the moving body to stop at and to stand on.
export function createStoneGiantBoss({ scene, world, effects, combat, player, view, say = () => {}, forget = () => {}, isCalm = () => view.isCalm, kept = null, keep = () => {}, onWon = () => {} }) {
  let now = null; // the body that is there
  let memory = { lost: 0, beaten: false };
  const saved = () => (kept ? kept() ?? { lost: 0, beaten: false } : memory);
  const record = (change) => keep((memory = { ...saved(), ...change }));
  const bar = createBossBar(document);
  const [way, spot] = [v(), v()];
  const decks = { byId: new Map(), list: [] };
  const shapes = [];
  const hut = { a: v(), b: v(), r: 2.4 }; // her view does not go into the hut
  const rider = createRider(() => decks.list);

  // Where he lies: the sleeping hill
  const home = v(PLACE.x, groundHeight(PLACE.x, PLACE.z), PLACE.z);

  function ghost(position, radius) {
    const piece = createPiece({ shape: 'glow-ball', position, scale: v(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
    piece.radius = radius;
    piece.worn = true; // nothing draws it
    return piece;
  }
  function takeAway(structure) {
    const at = world.structures.indexOf(structure);
    if (at >= 0) world.structures.splice(at, 1);
    forget(structure);
  }

  // His body lies there as a hill, asleep, and can be walked on.
  function lie() {
    if (now) return now;
    const shape = createStoneGiantShape(scene, world.pieceMaterials);
    const self = { shape, structures: [], isFighting: false, torn: 0, time: 0, stop: 0, shown: null, shiver: 0, eyes: 0, warn: null, marks: [], falls: new Set(), thrown: null, deadFor: 0, pebbleFor: 0 };
    self.rules = newRules(self);
    for (const part of PARTS) {
      const structure = { kind: 'creature', part, center: v(), pieces: shape.pieces[part], site: {} };
      structure.foe = foeOf(self, part, structure);
      self.structures.push(structure);
      world.structures.push(structure);
    }
    self.boulder = { kind: 'creature', center: v(), pieces: [ghost(v(0, -100, 0), 2.6)], site: {} };
    self.boulder.foe = boulderFoe(self);
    self.marks = createMarks();
    player.rider = rider;
    view.blocker = (from, direction, distance) => freeWay(shapes, from, direction, distance);
    now = self;
    place(self, 0);
    return self;
  }

  const newRules = (self) => createOrrud({ arena: { middle: home, radius: PLACE.radius }, fight: combat.fight, floorAt: groundHeight, losses: saved().lost, tell: (what, more) => tell(self, what, more) });

  // Away for good, when she is far off
  function remove() {
    if (!now) return;
    for (const structure of [...now.structures, now.boulder]) takeAway(structure);
    now.marks.dispose();
    now.shape.dispose();
    rider.drop();
    player.rider = null;
    view.blocker = null;
    now = null;
  }

  // He wakes and stands up. Returns false while another fight is on.
  function rise({ from = player.feet } = {}) {
    const self = lie();
    if (self.isFighting) return false;
    const where = { middle: home, radius: PLACE.radius, stones: [], endsAt: PLACE.endsAt, endsAbove: PLACE.endsAbove, tidy() {} };
    const stand = v(BOSS.arena.standAt.x, 0, BOSS.arena.standAt.z);
    stand.y = groundHeight(stand.x, stand.z);
    if (!combat.meet({ place: where, foe: boss, from: stand, onWon() { onWon(REWARD); } })) return false;
    self.isFighting = true;
    self.rules.begin();
    const isShort = saved().lost > 0;
    say(isShort ? ORRUD.again : ORRUD.rises, 4);
    self.shown = { age: 0, long: isShort || isCalm() ? SHOWN.calm : SHOWN.time, wasInEyes: view.isInEyes, side: Math.atan2(player.feet.x - home.x, player.feet.z - home.z) };
    if (self.shown.wasInEyes) view.toggle();
    for (const type of ['keydown', 'mousedown']) addEventListener(type, skip);
    return true;
  }

  function skip(event) {
    if (!now?.shown || now.shown.age < 0.5 || event.repeat) return;
    now.shown.age = now.shown.long;
  }
  function endView(self) {
    if (self.shown.wasInEyes && !view.isInEyes) view.toggle();
    self.shown = null;
    for (const type of ['keydown', 'mousedown']) removeEventListener(type, skip);
  }

  // ---- Weight ----
  function thud(self, at, size) {
    const far = Math.hypot(at.x - player.feet.x, at.z - player.feet.z);
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      spot.set(at.x + Math.cos(angle) * 4.5 * size, 0, at.z + Math.sin(angle) * 4.5 * size);
      spot.y = groundHeight(spot.x, spot.z) + 0.4;
      effects.puff(spot, 1, 1.2, 2.6 * size);
    }
    self.shape.hop(at, size);
    self.shiver = 1;
    if (isCalm() || far > DIP.reach) return;
    player.eyes.y -= DIP.most * size * (1 - far / DIP.reach); // the picture dips once, and comes back by itself
  }
  const blink = (self, kind) => {
    if (self.falls.has(kind) || isCalm()) return;
    self.falls.add(kind);
    self.stop = HIT_STOP.time;
  };

  function burst(self, stones, from, speed) {
    for (const piece of stones) {
      way.subVectors(piece.position, from).setY(0).setLength(speed * (0.6 + Math.random() * 0.8)).setY(Math.random() * speed * 0.6);
      self.shape.breakOff(piece, way);
    }
  }

  function tell(self, what, more) {
    const { shape, rules } = self;
    switch (what) {
      case 'step': thud(self, more.at, 1); break;
      case 'stomp': thud(self, more.at, 1.5); break;
      case 'clap':
        effects.puff(more.at, 26, 3, 2.4);
        self.shiver = 1;
        break;
      case 'heart':
        effects.burst(more.at, '#ff3a2a', 90, 26, 1.3, 0.8, 0);
        effects.light(more.at, '#ff3a2a', 900, 1);
        break;
      case 'hit': spellOn(self, more); break;
      case 'plate cracks': {
        const at = rules.plateAt(more.name, v());
        effects.burst(at, '#ffb23c', 22, 7, 0.5, 0.6, 5);
        effects.puff(at, 6, 1, 1.4);
        break;
      }
      case 'plate breaks': {
        const at = rules.plateAt(more.name, v());
        const middle = rules.pointOn(shape.stones.find((o) => o.data.plate === more.name).data.part, v(), v());
        burst(self, shape.platePieces(more.name), middle, 9);
        shape.losePlate(more.name);
        effects.burst(at, '#ffd27a', 40, 11, 0.6, 0.9, 7);
        effects.puff(at, 18, 2.4, 2.2);
        blink(self, 'plate');
        if (more.name.startsWith('knee')) say(ORRUD.knee, 4);
        break;
      }
      case 'kneeling': thud(self, rules.joint(rules.kneel < 0 ? 'kneeL' : 'kneeR', v()).setY(home.y), 1.6); break;
      case 'elbow cut': effects.burst(rules.elbow(more.side, v()), '#ffd27a', 30, 9, 0.5, 0.7, 6); break;
      case 'arm falls': {
        effects.puff(rules.elbow(more.side, v()), 24, 2.4, 2.4);
        const cover = shape.dropArm(more.side, home.y);
        rules.covers.push({ x: cover.x, z: cover.z, r: 4.5 });
        say(ORRUD.arm, 4);
        break;
      }
      case 'heart opens':
        say(ORRUD.heart, 4);
        effects.burst(more.at, '#ff3a2a', 80, 16, 0.9, 1.1, 2);
        effects.light(more.at, '#ff3a2a', 600, 2);
        blink(self, 'heart');
        break;
      case 'boulder lands': thud(self, more.at, 0.9); effects.puff(more.at, 20, 2.5, 2); break;
      case 'boulder breaks':
      case 'boulder strikes him': effects.puff(more.at, 30, 3, 2.4); effects.burst(more.at, '#c8c2b0', 40, 12, 0.6, 0.9, 12); break;
      case 'thrown off':
        rider.drop();
        self.flung = { age: 0, way: v().subVectors(player.feet, rules.at).setY(0).setLength(14) };
        break;
      case 'last blow':
        effects.burst(more.at, '#ff5a3a', 160, 24, 1.2, 1.4, 3);
        effects.light(more.at, '#ffd9a0', 700, 3);
        say(ORRUD.falls, 6);
        self.stop = isCalm() ? 0 : 1.2;
        break;
      default:
    }
  }

  // What each spell leaves on his body
  function spellOn(self, { part, point, spell, answer, strength }) {
    const { shape, rules } = self;
    const tears = (answer.tears ?? 0) * (answer.each ? strength : 1) + (self.owed ?? 0);
    const count = Math.min(Math.floor(tears), MOST_TORN - self.torn);
    self.owed = tears % 1;
    if (count > 0) {
      self.torn += count;
      burst(self, shape.stonesNear(part, point, count), rules.pointOn(part, v(), v()), spell === 'hole' || spell === 'storm' ? 4 : 8);
    }
    if (spell === 'fireball' || spell === 'flame') {
      shape.burnLeaves(point, 6);
      self.fire = { at: point.clone(), left: answer.burns };
    }
    if (spell === 'storm') shape.burnLeaves(point, 9, true);
    if (!answer.each) effects.puff(point, 5, 0.8, 1.4);
    if (spell === 'lightning') effects.sparks(point);
    if (spell === 'heal') effects.light(point, '#c8ffc0', 200, 2);
  }

  // ---- What spells ask, see foes.js ----
  function foeOf(self, part, structure) {
    const lost = () => self.rules.lostArms.has(part.slice(-1)) && /^(forearm|hand)/.test(part);
    const hit = (point, spell, strength = 1) => (lost() ? null : self.rules.hit(part, point, spell, strength));
    return {
      get isAlive() { return self.rules.isAlive; },
      get state() { return self.rules.state; },
      get announce() { return self.rules.announce; },
      get middle() { return structure.center.clone(); },
      keeps: () => true,
      isWhole: true,
      hit,
      freeze(point) {
        if (!hit(point, 'ice')) return [];
        const icy = structure.pieces.filter((p) => p.state === 'solid' && p.position.distanceTo(point) < 6);
        for (const piece of icy) freeze(piece, ANSWERS.ice.freezes);
        return icy;
      },
      cut(plane) {
        const touched = structure.pieces.filter((p) => p.state === 'solid' && plane.isCrossed(p.position, p.radius + 0.5));
        if (touched.length === 0) return [];
        const middle = touched.reduce((sum, p) => sum.add(p.position), v()).divideScalar(touched.length);
        return hit(middle, 'slash') ? touched.slice(0, 8) : [];
      },
      lift(point) {
        if (!hit(point, 'telekinesis')) return [];
        const [stone] = self.shape.stonesNear(part, point, 1);
        if (stone) stone.isCounted = true;
        return stone ? [stone] : [];
      },
      get isHeldWhole() { return false; },
      carry() {},
      throw() {},
    };
  }

  function boulderFoe(self) {
    const { rules } = self; // replaced by a fresh one after a lost fight
    const flying = () => self.rules.boulder;
    return {
      get isAlive() { return Boolean(flying()?.isFlying); },
      state: 'thing',
      announce: 0,
      get middle() { return flying()?.at ?? rules.at; },
      keeps: () => true,
      isWhole: true,
      hit(point, spell) { if (spell !== 'heal' && spell !== 'telekinesis' && spell !== 'ice') self.rules.breakBoulder(); },
      freeze: () => [],
      cut(plane) {
        const boulder = flying();
        if (!boulder || !plane.isCrossed(boulder.at, 3)) return [];
        self.rules.breakBoulder();
        return self.boulder.pieces;
      },
      lift() {
        self.rules.catchBoulder();
        return [];
      },
      get isHeldWhole() { return Boolean(flying()?.isHeld); },
      carry(center) { flying()?.at.copy(center); },
      throw(velocity) {
        if (velocity.lengthSq() > 1) self.rules.sendBack(velocity);
        else self.rules.breakBoulder();
      },
    };
  }

  // ---- What warns her: a growing shadow, circles of light and the rings in the dust ----
  function createMarks() {
    const flat = (geometry) => geometry.rotateX(-Math.PI / 2);
    const material = (color, opacity, blending) => new THREE.MeshBasicMaterial({ color, opacity, blending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const shadow = new THREE.InstancedMesh(flat(new THREE.CircleGeometry(1, 40)), material('#1a0d12', 0.45, THREE.NormalBlending), 2);
    const rings = new THREE.InstancedMesh(flat(new THREE.RingGeometry(0.88, 1, 64)), material('#ffffff', 0.9, THREE.AdditiveBlending), 8);
    for (const mesh of [shadow, rings]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const put = (mesh, at, r, tint) => {
      matrix.makeScale(r, 1, r).setPosition(at.x, groundHeight(at.x, at.z) + 0.25, at.z);
      mesh.setMatrixAt(mesh.count, matrix);
      if (tint !== undefined) mesh.setColorAt(mesh.count, color.set(WARNING).multiplyScalar(tint));
      mesh.count += 1;
    };
    return {
      draw(warnings, waves, time) {
        shadow.count = rings.count = 0;
        const beat = 1.4 + 0.6 * Math.sin(time * 14);
        for (const { kind, at, r, share, far, beat: pulse } of warnings) {
          if (kind === 'shadow') { put(shadow, at, r * (0.3 + 0.7 * share)); put(rings, at, r, beat * share); }
          if (kind === 'circle') { put(shadow, at, r); put(rings, at, r, beat); }
          if (kind === 'hand') put(shadow, at, 5);
          if (kind === 'clap') put(rings, at, r, beat * share);
          if (kind === 'heart') put(rings, at, 4 + pulse * 9, 2 * pulse);
          if (kind === 'hand') put(rings, at, 4.5, beat * share);
        }
        for (const wave of waves) if (rings.count < 8) put(rings, wave.at, wave.r, 0.8);
        for (const mesh of [shadow, rings]) {
          mesh.visible = mesh.count > 0;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      },
      dispose() {
        for (const mesh of [shadow, rings]) {
          scene.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
          mesh.dispose();
        }
      },
    };
  }

  // ---- Every picture ----
  const warnings = [];
  const herNow = { feet: player.feet, part: null };
  const partOf = (deck) => {
    if (!deck || deck.startsWith('path')) return null;
    if (deck.startsWith('plateau') || deck.startsWith('shoulder') || deck === 'back') return 'chest';
    return deck;
  };

  // Puts his body where the rules want it, with what can be walked on.
  function place(self, dt) {
    const { shape, rules } = self;
    shape.setPose(rules.pose, rules.at, rules.facing);
    const root = self.root ?? (self.root = new THREE.Matrix4());
    root.makeRotationY(rules.facing).setPosition(rules.at);
    const gone = new Set([...rules.lostArms].flatMap((s) => [`forearm${s}`, `hand${s}`]));
    const body = { pose: shape.pose, root, facing: rules.facing, gone, isAsleep: rules.state === 'waiting' };
    decksOf(body, decks);
    shapesOf(body, shapes);
    shape.hutAt(hut.a);
    hut.b.copy(hut.a);
    shapes.push(hut);
    for (const structure of self.structures) shape.worlds[structure.part] && structure.center.setFromMatrixPosition(shape.worlds[structure.part]);
    if (!player.isUp || rider.isOn || dt <= 0) return;
    const push = pushOut(shapes, player.feet);
    if (push) player.drift(push.x, push.z, dt); // his sides are solid, also while they move
  }

  // dt: seconds of the world
  function draw(self, dt) {
    const { shape, rules } = self;
    self.time += dt;
    const isAwake = !['waiting', 'dead'].includes(rules.state);
    const rising = rules.state === 'rising' ? rules.age : 0;
    // The turf and the path break off the hill as he stands up.
    if (rising > 1 && rising < 6) {
      const turf = shape.loosePieces();
      for (let i = 0; i < turf.length && i < 2; i++) {
        if (Math.random() > dt * 20) continue;
        const piece = turf[Math.floor(Math.random() * turf.length)];
        way.subVectors(piece.position, rules.at).setY(0).setLength(3 + Math.random() * 4).setY(Math.random() * 2);
        shape.breakOff(piece, way);
        effects.puff(piece.position, 2, 1.5, 2.4);
      }
      if (Math.random() < dt * 25) {
        const angle = Math.random() * 6.28;
        spot.set(rules.at.x + Math.cos(angle) * 17, rules.at.y + 1, rules.at.z + Math.sin(angle) * 17);
        effects.puff(spot, 3, 2, 3.4);
      }
    }
    if (rising > 2.5) shape.shedTufts();
    self.shiver = Math.max(0, self.shiver - dt * 1.2);
    const eyes = rules.state === 'waiting' ? 0 : rules.state === 'rising' ? THREE.MathUtils.smoothstep(rules.age, 0.5, 2) : rules.state === 'dead' ? 1 - rules.share : 1;
    self.eyes += (eyes - self.eyes) * Math.min(1, dt * 4);
    rules.warnings(warnings);
    const shaking = warnings.find((w) => w.kind === 'part');
    const heart = warnings.find((w) => w.kind === 'heart');
    shape.draw(dt, {
      eyes: self.eyes,
      wake: isAwake ? 1 : rules.state === 'waiting' ? 0.12 : 0,
      anger: rules.state === 'calm' ? 0 : rules.isOpen ? 1 : 0.35,
      heart: rules.state === 'calm' ? 0 : heart ? heart.beat : rules.isOpen ? 0.6 : 0.15,
      plates: Object.fromEntries(Object.entries(rules.plates).map(([name, p]) => [name, p.stage])),
      shiver: self.shiver,
      birds: rules.state !== 'waiting',
      warn: shaking,
    });
    for (const struck of shape.fallArms(dt)) {
      thud(self, struck, 2);
      blink(self, 'arm');
    }
    shape.drawPebbles(dt);
    self.marks.draw(warnings, rules.rings, self.time);

    const boulder = rules.boulder;
    shape.drawBoulder(boulder?.at ?? null, boulder?.isFlying ? self.time * 5 : 0);
    const [ghostPiece] = self.boulder.pieces;
    const at = world.structures.indexOf(self.boulder);
    if (boulder?.isFlying) {
      self.boulder.center.copy(boulder.at);
      ghostPiece.position.copy(boulder.at);
      if (at < 0) world.structures.push(self.boulder);
    } else if (at >= 0) takeAway(self.boulder);
  }

  // The view of the whole of him, with her on top
  function show(self, real) {
    const { camera } = boss;
    const { shown, rules } = self;
    shown.age += real;
    if (shown.age >= shown.long) return endView(self);
    if (!camera) return;
    const angle = shown.side + shown.age * 0.05;
    camera.position.set(rules.at.x + Math.sin(angle) * SHOWN.far, rules.at.y + SHOWN.high, rules.at.z + Math.cos(angle) * SHOWN.far);
    camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 3);
    camera.lookAt(rules.at.x, rules.at.y + 14 + Math.min(10, shown.age * 3), rules.at.z);
    camera.updateMatrixWorld();
  }

  // Asleep: for every picture while the hill is there. dt: seconds
  function idle(dt) {
    const self = now;
    if (!self || self.isFighting) return;
    self.rules.update(dt, herNow);
    // The hill breathes.
    self.rules.pose.hips[1] += Math.sin(self.time * 0.9) * (saved().beaten ? 0.1 : 0.3);
    place(self, dt);
    draw(self, dt);
  }

  const boss = {
    camera: null, // set by whoever wants the view of him when he rises
    get isAlive() { return Boolean(now?.isFighting) && (now.rules.isAlive || now.deadFor < 8); },
    get isInDanger() { return now?.rules.state === 'announcing'; },
    get dangers() {
      if (!now || now.rules.state !== 'announcing') return [];
      return [{ at: now.rules.at, near: now.rules.announce }];
    },
    follow(pieces) {
      if (now && pieces.length > 0) now.thrown = { pieces, age: 0 };
    },
    // dt: seconds of the world. her: not needed, it knows the player
    update(dt) {
      const self = now;
      if (!self?.isFighting) return;
      self.stop -= dt;
      const slow = self.stop > 0 ? HIT_STOP.pace : 1;
      const { rules } = self;
      herNow.part = partOf(rider.deck);
      rules.update(dt * slow, herNow);
      place(self, dt);
      if (self.flung) {
        self.flung.age += dt;
        player.drift(self.flung.way.x * dt, self.flung.way.z * dt, dt);
        if (self.flung.age > 0.6) self.flung = null;
      }
      if (self.thrown) {
        self.thrown.age += dt;
        const hit = self.thrown.pieces.find((p) => p.state !== 'gone' && p.velocity.lengthSq() > 40 && self.structures.some((s) => s.center.distanceTo(p.position) < 5));
        if (hit) {
          const struck = self.structures.find((s) => s.center.distanceTo(hit.position) < 5);
          rules.hit(struck.part, hit.position, 'telekinesis', 1);
        }
        if (hit || self.thrown.age > 2.5) self.thrown = null;
      }
      if (self.fire?.left > 0) {
        self.fire.left -= dt;
        if (Math.random() < dt * 20) effects.flame(spot.copy(self.fire.at).add(way.set(Math.random() * 4 - 2, Math.random() * 3 - 1, Math.random() * 4 - 2)), 1.4);
      }
      draw(self, dt * slow);
      if (self.shown) show(self, dt);
      if (!bar.isShown && rules.state !== 'rising') bar.show(ORRUD.name, rules.life / rules.full);
      bar.update(dt, rules.life / rules.full);
      if (!rules.isAlive) {
        self.deadFor += dt;
        if (self.deadFor >= 8) finish(self);
      }
    },
    // She fell or went away, or he was beaten and the fight is over.
    leave() {
      const self = now;
      if (!self?.isFighting) return;
      const isDead = !self.rules.isAlive;
      if (!isDead && combat.fight.hasFallen) record({ lost: saved().lost + 1 });
      finish(self);
      if (isDead) onWon(REWARD);
    },
  };

  // The fight is over: he lies down again, whole and asleep.
  function finish(self) {
    if (self.shown) endView(self);
    bar.hide();
    if (!self.rules.isAlive) record({ lost: 0, beaten: true });
    self.isFighting = false;
    self.deadFor = 0;
    self.torn = 0;
    self.flung = self.fire = self.thrown = null;
    self.falls.clear();
    rider.drop();
    takeAway(self.boulder);
    self.shape.mend();
    self.shape.drawBoulder(null);
    self.rules = newRules(self);
    self.marks.draw([], [], 0);
  }

  // defineProperties, not assign: the getters have to stay getters.
  return Object.defineProperties(boss, Object.getOwnPropertyDescriptors({
    lie,
    rise,
    remove,
    idle,
    decks: () => decks.list,
    rider,
    get rules() { return now?.rules ?? null; },
    get shape() { return now?.shape ?? null; },
    get structures() { return now?.structures ?? []; },
    bar,
  }));
}

