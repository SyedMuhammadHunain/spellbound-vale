// The spells. The last four have files of their own.
import * as THREE from 'three';
import { fieldAt } from './fields.js';
import { fallingWaterAt } from './falling-water.js';
import { groundHeight, isUnderwater, waterAt, waterHeight, WALK_RADIUS } from './ground.js';
import { belongs } from './house-gardens.js';
import { explode, collapse, findBroken, isDamaged, join, loosen, putOut, rebuild } from './debris.js';
import { hitFoes } from './foes.js';
import { createCutPlane, createSlashMoment, crossesWater, cut, CUT_AT, findTarget } from './slash.js';
import { createTree } from './trees.js';
import { SPELLS } from './gestures.js';
import { cloudHeight } from './scenes.js';
import { addRound } from './waves.js';
import { createBlackHole } from './black-hole.js';
import { createIce } from './ice.js';
import { createPurpleBall } from './purple-ball.js';
import { createBlackFlame } from './black-flame.js';

const AIM_RANGE = 80;
const FIREBALL_SPEED = 38;
const FIREBALL_RADIUS = 4.2;
const LIGHTNING_RADIUS = 3.2;
const JUMPS = 4; // small bolts to things nearby
const JUMP_RANGE = 9;
const JUMP_HURTS = 0.35; // of a full bolt, on a creature
const HOLD_DISTANCE = 9;
const THROW_SPEED = 32;
const STORM_TIME = 7;
const STORM_RADIUS = 13;
const BIG_FIRE = 12; // burning pieces
const MAX_TREES = 28; // that heal can grow
const GROWS_FOR = 0.7; // seconds until the whirl of a storm stands
const SMALL_STONE = 2; // metres; bigger ones are not lifted whole

const random = (size) => (Math.random() - 0.5) * 2 * size;

// aimStart(point) gives the place on the line of sight where a target can begin, see view.js.
// onBlast(point, radius, force) is called for every explosion, because it can throw the player.
// onMagic(point, radius) is called where a new spell works without one: birds are afraid of it.
// onReach(point, radius, spell) is called where slash and telekinesis act, which make no noise: a region hears it too.
// onBallFlies() is called when the purple ball leaves the wand.
// onHeal(point) returns whether it has healed her. onThrow(pieces) is called when she throws what she held.
// onPull(point, reach, dt) is called for every picture while a black hole is open.
// scenes: see scenes.js; without them every spell just comes.
// onSound(what, spell, at, size): 'cast' or 'hit', once; what goes on is in heardNow, see spell-sounds.js.
const NO_SCENES = { cast: () => 0, hit() {} };
// Strokes that jump off the fingertip
const GREAT_BOLT = { thick: [1, 2.6], thicker: 1 / 11, branches: 13 }; // thicker: for every metre from her
const GREAT_LIGHT = 60; // softer than the usual one, because the land is dark
const SPARKS = { lightning: 'boltRay', telekinesis: 'grip', heal: 'leaf' };

export function createSpells({ camera, aimStart, world, effects, hand, onBlast = () => {}, onMagic = () => {}, onBallFlies = () => {}, onPull = () => {}, onHeal = () => false, onThrow = () => {}, onReach = () => {}, onSound = () => {}, scenes = NO_SCENES }) {
  const { structures, sleepers } = world;
  const fireballs = [];
  let storm = null;
  let assist = null; // (origin, direction) => { point, piece, structure } or null
  let held = null;
  let grip = SMALL_STONE; // metres: stones smaller than this are lifted whole
  let waiting = []; // { left, spell, begin }: spells whose scene has begun
  const moment = createSlashMoment();
  const direction = new THREE.Vector3();
  const step = new THREE.Vector3();

  // Sleeping things are found too, see sleepers.js.
  function pieceNear(point, reach, isAllowed = () => true) {
    for (const structure of [...structures, ...sleepers.asleepNear(point, reach)]) {
      if (structure.center.distanceTo(point) > 45) continue;
      const piece = structure.pieces.find((p) => isAllowed(p) && p.position.distanceTo(point) < reach + p.radius);
      if (piece) return { structure, piece };
    }
    return null;
  }

  // Walks along the view until it meets a piece, water or the ground.
  function aim() {
    camera.getWorldDirection(direction);
    const point = aimStart(new THREE.Vector3());
    const helped = assist?.(point, direction); // in the air a spell takes what is near the mark, see sky-fight.js
    if (helped) return helped;
    for (let distance = 0; distance < AIM_RANGE; distance += 0.4) {
      point.addScaledVector(direction, 0.4);
      const hit = pieceNear(point, 0.45, (p) => p.scale.x > 0.01);
      if (hit) {
        sleepers.wake(hit.structure);
        return { point, ...hit };
      }
      if (point.y < groundHeight(point.x, point.z) || isUnderwater(point.x, point.y, point.z)) return { point };
    }
    point.y = groundHeight(point.x, point.z);
    return { point };
  }

  function blast(point, radius, force, kind) {
    const pond = waterAt(point.x, point.z);
    const isInFall = fallingWaterAt(point, 1.5) !== null;
    const isWater = isInFall || (pond && point.y < waterHeight(pond) + 0.5);
    if (isInFall) {
      // nothing burns there, see waterfall.js
    } else if (isWater) {
      world.addRings(point, 8);
      if (pond) addRound(point, kind === 'fire' ? 0.5 : 0.35);
    } else if (point.y < groundHeight(point.x, point.z) + 2.5 && !ice.isFrozenAt(point)) {
      world.burnPlants(point, kind === 'fire' ? radius * 0.7 : 1.2); // lightning burns along its mark, see below
    }
    sleepers.wakeNear(point, radius);
    explode(structures, point, radius, force, true);
    hitFoes(structures, point, radius, kind === 'fire' ? 'fireball' : 'lightning');
    ice.hit(point, radius);
    onBlast(point, radius, force);
    onSound('hit', kind === 'fire' ? 'fireball' : 'lightning', point);
    effects.explosion(point, kind, Boolean(isWater));
    if (kind === 'fire') effects.light(point, '#ff7a1f', 130, 4); // lightning brings its own
  }

  const ice = createIce({ world, effects, onMagic, onHit(point) { scenes.hit('ice', point); onSound('hit', 'ice', point); }, meets: (point) => pieceNear(point, 0.4, (p) => p.state !== 'held' && p.scale.x > 0.01) !== null });

  const purpleBall = createPurpleBall({
    camera, aimStart, hand, world, effects, onFly: onBallFlies,
    onEat: (point) => onSound('hit', 'ball', point),
    tell(point, radius) {
      ice.hit(point, radius);
      onMagic(point, radius * 2);
    },
  });

  const blackFlame = createBlackFlame({
    camera, aimStart, world, effects,
    onCatch: (point) => onSound('hit', 'flame', point),
    tell(point, radius) {
      ice.hit(point, radius);
      onMagic(point, radius * 2);
    },
  });

  const blackHole = createBlackHole({ camera, world, effects, fliers: [fireballs, ice.splinters], onMagic, onPull });

  const tipOfWand = () => hand.fingertip.getWorldPosition(new THREE.Vector3());

  function after(spell, wait, begin) {
    if (wait > 0) waiting.push({ spell, left: wait, wait, begin });
    else begin();
  }
  function updateWaiting(dt) {
    if (waiting.length === 0) return;
    const ready = [];
    for (const one of waiting) {
      one.left -= dt;
      if (one.left <= 1e-6) ready.push(one);
      else if (one.spell === 'fireball') effects.smallSun(tipOfWand(), 1 - one.left / one.wait);
    }
    waiting = waiting.filter((one) => !ready.includes(one));
    for (const { begin } of ready) begin();
  }

  function castFireball() {
    const tip = tipOfWand();
    after('fireball', scenes.cast('fireball', { from: tip, at: tip }), throwFireball);
  }

  function throwFireball() {
    const target = aim().point;
    const position = hand.fingertip.getWorldPosition(new THREE.Vector3());
    const velocity = target.sub(position).normalize().multiplyScalar(FIREBALL_SPEED);
    fireballs.push({ position, velocity, life: 3, look: effects.fireball(position, velocity) });
  }

  // The nearest place on each of the nearest things, but not on what is hit itself
  function thingsNear(point) {
    const places = [];
    for (const structure of [...structures, ...sleepers.asleepNear(point, JUMP_RANGE)]) {
      if (structure.center.distanceTo(point) > 45) continue;
      let nearest = null;
      let distance = JUMP_RANGE;
      for (const { position } of structure.pieces) {
        const away = position.distanceTo(point);
        if (away < distance) [nearest, distance] = [position, away];
      }
      if (nearest && distance > 1.5) places.push({ position: nearest, distance });
    }
    return places.sort((a, b) => a.distance - b.distance).slice(0, JUMPS).map((place) => place.position);
  }

  // Where small bolts can run to over the water; none when the point is on land
  function placesOnWater(point) {
    const pond = waterAt(point.x, point.z);
    if (!pond || point.y > waterHeight(pond) + 0.5) return [];
    const isSame = ({ x, z }) => Math.abs((waterAt(x, z)?.height ?? Infinity) - pond.height) < 0.4;
    return Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * 6.28 + random(0.3);
      let reach = 4 + Math.random() * 4;
      const place = new THREE.Vector3();
      do {
        place.set(point.x + Math.cos(angle) * reach, waterHeight(pond) + 0.12, point.z + Math.sin(angle) * reach);
        reach *= 0.7;
      } while (!isSame(place) && reach > 0.2);
      return place;
    }).filter(isSame);
  }

  // Where the spell goes when its scene is over. Aimed at the moment it was cast.
  function castLightning() {
    const { point } = aim();
    const sky = point.clone().add(step.set(random(8), 55, random(8)));
    const wait = scenes.cast('lightning', { from: tipOfWand(), at: point });
    if (wait > 0) {
      sky.set(point.x, point.y + cloudHeight(camera.position, point), point.z);
      effects.leader(sky, point, wait);
    }
    after('lightning', wait, () => strike(sky, point, wait > 0));
  }

  function strike(sky, point, isGreat) {
    const { thick, thicker, branches } = GREAT_BOLT;
    const look = { thick: THREE.MathUtils.clamp(point.distanceTo(camera.position) * thicker, ...thick), branches };
    const things = thingsNear(point);
    effects.lightning(sky, point, things, placesOnWater(point), ...(isGreat ? [GREAT_LIGHT, look] : []));
    blast(point, LIGHTNING_RADIUS, 8, 'lightning');
    for (const place of things) if (place.distanceTo(point) > LIGHTNING_RADIUS) hitFoes(structures, place, 0.3, 'lightning', JUMP_HURTS);
    const isGround = point.y < groundHeight(point.x, point.z) + 0.6 && !waterAt(point.x, point.z);
    if (isGround) for (const place of effects.mark(point)) if (!ice.isFrozenAt(place)) world.burnPlants(place, 0.6);
  }

  function castTelekinesis() {
    const { point, piece, structure } = aim();
    onReach(point.clone(), 1, 'telekinesis');
    if (!piece || piece.isFixed) return;
    const { foe } = structure;
    const taken = foe?.isAlive ? foe.lift(point, piece) : null;
    if (foe?.isHeldWhole) { // it struggles, and is moved as one
      held = { center: foe.middle.clone(), pieces: [], foe, radius: 1.1, bottom: 0.8 };
      return;
    }
    if (taken?.length === 0) return;
    const isWhole = structure.kind === 'tree' || (structure.kind === 'stone' && structure.site.size < grip) || structure.site?.isLight;
    const pieces = taken ?? structure.pieces.filter((p) => isWhole || p === piece || p.position.distanceTo(point) < 1.5);
    const center = pieces.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(pieces.length);
    held = { center, pieces: pieces.map((p) => ({ piece: p, offset: p.position.clone().sub(center) })) };
    held.radius = Math.max(...held.pieces.map(({ piece, offset }) => offset.length() + piece.radius * 0.5));
    held.bottom = Math.max(...pieces.map((p) => center.y - p.position.y + p.scale.y / 2));
    for (const p of pieces) {
      p.state = 'held';
      if (!isWhole) putOut(p);
    }
    if (!isWhole) collapse(structure);
    scenes.cast('telekinesis', { from: camera.position, at: center.clone() });
  }

  function release(isThrown) {
    if (!held) return;
    camera.getWorldDirection(direction);
    const velocity = direction.multiplyScalar(isThrown ? THROW_SPEED : 0);
    if (isThrown) velocity.y += 3;
    if (isThrown) onSound('hit', 'telekinesis', held.center);
    if (held.foe) held.foe.throw(velocity);
    else {
      const pieces = held.pieces.map((h) => h.piece);
      join(pieces, { velocity });
      onThrow(pieces);
    }
    held = null;
  }

  function castStorm() {
    const { point } = aim();
    camera.getWorldDirection(direction).setY(0).normalize();
    // aimed at something high in the air, the whirlwind stands up there
    const high = point.y > groundHeight(point.x, point.z) + 8 ? point.y : null;
    storm = { position: point, velocity: direction.clone().multiplyScalar(2.2), life: STORM_TIME, untilWave: 0, high };
    scenes.cast('storm', { from: tipOfWand(), at: point.clone() });
  }

  function castHeal() {
    const { point, structure } = aim();
    const hasHelped = hitFoes(structures, point, 2.5, 'heal') > 0 || onHeal(point);
    onReach(point.clone(), 4, 'heal'); // a region hears it: a young dragon is calmed, see dragon-story.js
    world.regrowPlants(point, 9);
    ice.heal(point, 9);
    effects.healMarks(point, 9);
    onSound('hit', 'heal', point);
    const broken = hasHelped ? null : structure && isDamaged(structure) ? structure : findBroken(structures, aimStart(new THREE.Vector3()), point);
    if (broken) {
      rebuild(broken);
      for (const other of structures) if (belongs(broken, other) && isDamaged(other)) rebuild(other);
      world.regrowPlants(broken.center, 11);
      ice.heal(broken.center, 11);
      effects.healMarks(broken.center, 11);
      for (const p of broken.pieces) if (Math.random() < 0.3) effects.leaves(p.position, 1);
    } else if (!hasHelped && !(fieldAt(point.x, point.z)?.inside > -2)) { // no trees in the fields
      growTree(point);
    }
    effects.heal(point, 2.5);
    effects.light(point, '#7dff9a', Math.min(250, 15 + 5 * point.distanceTo(camera.position)), 3.5); // close by it must not blind her
    scenes.cast('heal', { from: tipOfWand(), at: broken?.center.clone() ?? point, pieces: broken?.pieces });
  }

  function growTree(point) {
    const grown = structures.filter((s) => s.kind === 'tree' && !s.site?.isAwake);
    const isTooClose = sleepers.asleepNear(point, 0).length > 0 || structures.some((s) => Math.hypot(s.center.x - point.x, s.center.z - point.z) < (s.kind === 'house' || s.kind === 'tower' ? 5 : 2));
    if (grown.length >= MAX_TREES || isTooClose || waterAt(point.x, point.z) || Math.hypot(point.x, point.z) > WALK_RADIUS) return;
    const tree = createTree(point.x, point.z);
    for (const p of tree.pieces) {
      p.position.copy(tree.center);
      p.scale.setScalar(0.01);
    }
    rebuild(tree);
    structures.push(tree);
  }

  function updateFireballs(dt) {
    for (const ball of [...fireballs]) {
      ball.life -= dt;
      const { position } = ball;
      let isDone = ball.life <= 0;
      // Small steps, so a fast ball cannot jump through a wall.
      for (let i = 0; i < 3 && !isDone; i++) {
        position.addScaledVector(ball.velocity, dt / 3);
        const hitPiece = pieceNear(position, 0.55, (p) => p.state === 'solid');
        const hitGround = position.y < groundHeight(position.x, position.z) + 0.2 || isUnderwater(position.x, position.y, position.z) || fallingWaterAt(position);
        if (hitPiece || hitGround) {
          blast(position.clone(), FIREBALL_RADIUS, 11, 'fire');
          scenes.hit('fireball', position.clone());
          isDone = true;
        }
      }
      if (isDone) {
        ball.look.end();
        fireballs.splice(fireballs.indexOf(ball), 1);
      } else {
        ball.look.fly(position);
      }
    }
  }

  function updateHeld(dt, time) {
    if (held?.foe && !held.foe.isHeldWhole) held = null; // gone out in her hand
    if (!held) return;
    camera.getWorldDirection(direction);
    const target = aimStart(new THREE.Vector3()).addScaledVector(direction, HOLD_DISTANCE);
    target.y = Math.max(target.y, groundHeight(target.x, target.z) + held.bottom + 0.5) + Math.sin(time * 3) * 0.15;
    held.center.lerp(target, 1 - Math.exp(-dt * 5));
    for (const { piece, offset } of held.pieces) {
      piece.position.copy(held.center).add(offset);
      piece.changed = true;
    }
    held.foe?.carry(held.center);
    effects.grip(held.center, held.radius, dt);
  }

  function updateStorm(dt, time) {
    if (!storm) {
      world.setStorm(camera.position, 0);
      return;
    }
    storm.life -= dt;
    const { position } = storm;
    position.addScaledVector(storm.velocity, dt);
    const water = waterAt(position.x, position.z);
    position.y = storm.high ?? (water ? waterHeight(water) : groundHeight(position.x, position.z));
    if (water && storm.high === null && (storm.untilWave -= dt) <= 0) {
      storm.untilWave = 0.7;
      addRound(position, 0.2);
    }
    if (water) effects.waterspout(position, dt);
    world.setStorm(position, Math.min(1, storm.life));
    sleepers.wakeNear(position, 4.5);

    effects.whirl(position, time, dt, Math.min(1, 0.15 + (STORM_TIME - storm.life) / GROWS_FOR));
    hitFoes(structures, position, STORM_RADIUS * 0.6, 'storm', dt);

    for (const structure of structures) {
      let ripped = false;
      for (const piece of structure.pieces) {
        const dx = piece.position.x - position.x;
        const dz = piece.position.z - position.z;
        const distance = Math.hypot(dx, dz);
        if (distance > STORM_RADIUS || piece.state === 'held' || piece.state === 'returning') continue;
        if (structure.foe && piece.state === 'solid') continue;
        if (piece.state === 'solid' || piece.state === 'joined') {
          if (distance > 4.5 || Math.random() > dt * 1.2) continue;
          loosen(piece, step.set(0, 4, 0));
          ripped = true;
        }
        if (piece.state === 'resting') loosen(piece, step.set(0, 3, 0));
        const pull = 1 - distance / STORM_RADIUS;
        const high = piece.position.y - position.y;
        piece.velocity.x += ((-dz / (distance + 0.5)) * 42 - dx * 3.2) * pull * dt;
        piece.velocity.z += ((dx / (distance + 0.5)) * 42 - dz * 3.2) * pull * dt;
        piece.velocity.y += (high < 13 ? 42 : 5) * pull * dt;
        piece.velocity.multiplyScalar(Math.exp(-dt * 0.9));
      }
      if (ripped) collapse(structure);
    }
    if (storm.life <= 0) storm = null;
  }

  // from and to are points in the world, on the two ends of the drawn line.
  // Returns how many seconds it takes until the cut. Only grass is cut at once.
  function slash(from, to) {
    onSound('cast', 'slash', tipOfWand());
    const eyes = camera.position.clone(); // the player may walk on before the cut
    const nearest = aimStart(new THREE.Vector3()).distanceTo(eyes);
    const plane = createCutPlane(eyes, from, to, nearest);
    sleepers.wakeWhere(plane.comesNear.bind(plane));
    const target = findTarget(structures, eyes, from, to, nearest);
    if (target) moment.start(() => cutNow(eyes, from, to, nearest), { eyes, from, to, target });
    else cutNow(eyes, from, to, nearest);
    return target ? CUT_AT : 0;
  }

  function cutNow(eyes, from, to, nearest) {
    world.cutPlants(createCutPlane(eyes, from, to, nearest));
    for (const point of crossesWater(eyes, from, to, nearest)) effects.waterCut(point);
    const touched = cut(structures, eyes, from, to, nearest);
    ice.cut(touched);
    for (const piece of touched) {
      effects.burst(piece.position, SPELLS.slash.color, 3, 5, 0.3, 0.6);
      if (Math.random() < 0.3) effects.puff(piece.position, 1, 0.5, 1.2);
    }
    if (touched.length > 0) {
      effects.light(touched[0].position, SPELLS.slash.color, 250);
      onSound('hit', 'slash', touched[0].position);
    }
    reachSlash(eyes, from, to, nearest, touched);
  }

  // The middle of the line, as far away as what she cuts or looks at; half of the line is its radius.
  function reachSlash(eyes, from, to, nearest, touched) {
    const middle = from.clone().add(to).multiplyScalar(0.5);
    const way = middle.clone().sub(eyes);
    const near = way.length();
    way.divideScalar(near);
    let far = touched[0]?.position.distanceTo(eyes) ?? nearest;
    const point = eyes.clone().addScaledVector(way, far);
    while (touched.length === 0 && far < AIM_RANGE && point.y > groundHeight(point.x, point.z)) point.addScaledVector(way, 0.4), far += 0.4;
    onReach(point, Math.max(1, (from.distanceTo(to) / 2) * (far / near)), 'slash');
  }

  const casts = {
    fireball: castFireball,
    lightning: castLightning,
    telekinesis: castTelekinesis,
    storm: castStorm,
    heal: castHeal,
    ice() {
      const [from, at] = [tipOfWand(), aim().point];
      ice.cast(from, at);
      scenes.cast('ice', { from, at });
    },
    hole() {
      if (blackHole.hole) return;
      blackHole.cast(aim());
      scenes.cast('hole', { from: tipOfWand(), at: blackHole.hole.position.clone() });
    },
    ball() {
      if (purpleBall.ball) return;
      purpleBall.cast();
      scenes.cast('ball', { from: tipOfWand(), at: purpleBall.ball.position.clone() });
    },
    flame() {
      const from = tipOfWand();
      blackFlame.cast(from);
      scenes.cast('flame', { from, at: from });
    },
  };

  return {
    set assist(help) { assist = help; },
    set grip(size) { grip = Math.max(SMALL_STONE, size); }, // for a gift, see rewards.js
    cast(spell) {
      // They all leave the tip of the wand.
      const tip = tipOfWand();
      if (SPARKS[spell]) effects.sparks(tip, SPARKS[spell]);
      else if (spell !== 'fireball') effects.burst(tip, SPELLS[spell].color, 14, 0.9, 0.05, 0.4, 0);
      onSound('cast', spell, tip);
      casts[spell]();
    },
    release,
    slash,
    moment,
    // How purple the world is, for the slash or the ball
    get purple() { return Math.max(moment.purple, purpleBall.purple); },
    get isGrowing() { return purpleBall.isGrowing; },
    // Something she has cast still flies, so the time of the world must not slow down, see scenes.js.
    get isOnWay() { return fireballs.length > 0 || ice.splinters.length > 0; },
    get ball() { return purpleBall.ball; },
    get hole() { return blackHole.hole; },
    get dragons() { return blackFlame.dragons; },
    // What flies or lasts now, for its loop
    get heardNow() {
      const flies = (spell) => (one) => ({ key: one, spell, kind: 'fly', at: one.position });
      const list = [...fireballs.map(flies('fireball')), ...ice.splinters.map(flies('ice')), ...blackFlame.heardNow];
      const { ball } = purpleBall;
      const { hole } = blackHole;
      if (ball && !ball.isGrowing) list.push({ ...flies('ball')(ball), size: ball.radius });
      if (storm) list.push({ key: storm, spell: 'storm', kind: 'loop', at: storm.position, loud: Math.min(1, storm.life) });
      if (hole) list.push({ key: hole, spell: 'hole', kind: 'loop', at: hole.position, loud: hole.open });
      if (held) list.push({ key: held, spell: 'telekinesis', kind: 'loop', at: held.center, size: held.radius });
      return list;
    },
    isFrozenAt: (point) => ice.isFrozenAt(point),
    letGo: purpleBall.letGo, // the ball flies off at once
    // A piece of ice bursts, see updateStructures in debris.js.
    shatter: (piece) => effects.shatter(piece.position, piece.radius),

    // dt: real seconds. world and magic: seconds of the world and of drawn magic, which a scene can slow down
    update(dt, time, { world: worldDt = dt, magic = dt } = {}) {
      moment.update(dt);
      updateWaiting(dt);
      updateFireballs(dt);
      ice.update(dt);
      purpleBall.update(dt);
      updateHeld(dt, time);
      updateStorm(worldDt, time);
      blackHole.update(magic);
      blackFlame.update(magic, worldDt);
      let nearest = null; // of the big fires
      for (const structure of structures) {
        let burning = 0;
        let one = null; // of them, by chance
        for (const piece of structure.pieces) {
          if (!(piece.burning > 0) || piece.black) continue; // black fire is drawn by black-flame.js
          if (Math.random() * ++burning < 1) one = piece;
          if (Math.random() < worldDt * 3) effects.flame(piece.position, piece.radius);
        }
        if (burning >= BIG_FIRE && Math.random() < worldDt * Math.min(24, burning * 0.3)) effects.blaze(one.position, burning);
        if (burning > 0 && Math.random() < worldDt * 5) world.meltSnow(one.position, 2.5);
        if (burning < BIG_FIRE) continue;
        const far = structure.center.distanceTo(camera.position);
        if (!(far >= nearest?.far)) nearest = { structure, burning, far };
      }
      if (nearest) effects.fireLight(nearest.structure.center, nearest.burning);
    },
  };
}
