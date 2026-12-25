// Lets her spells reach the goblins, each in its own way. Only goblins near her are things that spells can
// find (see foes.js), each one unseen piece. Fire leaves them sooty, ice makes sliding blocks of them, wind
// takes whole knots of them round and up, and so on. Nobody is hurt badly, and nobody is taken away.
import * as THREE from 'three';
import { createPiece, isGone } from './debris.js';
import { FACES, HATS, PROPS } from './goblin-shapes.js';

export const REACH = 30; // metres from her
const HIGH = 0.55; // metres: its middle above its feet
const AGAIN = 1.2; // seconds before the same goblin can be counted as hit once more
const HOLDS = 0.25; // seconds that a whirl holds on after the last touch
const HAPPY = 6;
const FROZEN = 4.5;
const SLIDES = 8; // metres a second, a block of ice
const CHASED = 4; // seconds, by the dragon
const SOOT = new THREE.Color('#3a302e');
const ICY = new THREE.Color('#a8e8ff');
const FAST = 5; // metres a second: from there a thrown thing knocks over
const THROWN_FOR = 2.5;

const away = new THREE.Vector3();

export function createGoblinFoes({ crowd, structures, effects, floorAt, forget = () => {} }) {
  const things = new Map(); // goblin → its structure
  let thrown = null;

  // The way from a point to it, flat, one metre long
  function from(point, goblin) {
    away.set(goblin.at.x - point.x, 0, goblin.at.z - point.z);
    if (away.lengthSq() < 0.01) away.set(Math.sin(goblin.id), 0, Math.cos(goblin.id));
    return away.normalize();
  }
  const toss = (goblin, point, pace, up, bowls = false) => {
    from(point, goblin);
    crowd.launch(goblin, { x: away.x * pace, y: up, z: away.z * pace }, { bowls });
  };

  function count(goblin) {
    if (crowd.time - (goblin.hitAt ?? -AGAIN) < AGAIN) return;
    goblin.hitAt = crowd.time;
    goblin.hits += 1;
  }

  function soot(goblin) {
    goblin.isSooty = true;
    goblin.skin.copy(goblin.own.skin).lerp(SOOT, 0.75);
  }

  function whirl(goblin, point, tight) {
    if (goblin.state !== 'whirl') {
      crowd.go(goblin, 'whirl');
      const [x, z] = [goblin.at.x - point.x, goblin.at.z - point.z];
      goblin.whirl = { x: point.x, z: point.z, angle: Math.atan2(z, x), far: Math.hypot(x, z) };
      goblin.face = FACES.shout;
    }
    Object.assign(goblin.whirl, { x: point.x, z: point.z, tight, until: crowd.time + HOLDS });
  }

  const SPELL = {
    fireball(goblin, point) {
      toss(goblin, point, 5, 6, true);
      soot(goblin);
      effects.puff(goblin.at, 3, 0.4, 0.7, 'chimney');
    },
    lightning(goblin, point) {
      goblin.velocity.set(0, 0, 0);
      toss(goblin, point, 0.6, 5);
      goblin.spinsBy = 0; // he hops, hair on end
      goblin.hat = HATS.standing;
      effects.sparks(point);
    },
    telekinesis(goblin) {
      crowd.go(goblin, 'lifted');
      goblin.face = FACES.shout;
    },
    storm: (goblin, point) => whirl(goblin, point, false),
    hole: (goblin, point) => whirl(goblin, point, true),
    heal(goblin) {
      if (goblin.state === 'happy') return;
      crowd.go(goblin, 'happy', HAPPY);
      Object.assign(goblin, { face: FACES.grin, prop: PROPS.flower, up: 0, roll: 0, pitch: 0, isSooty: false, hat: goblin.own.hat });
      goblin.skin.copy(goblin.own.skin);
    },
    slash(goblin, point) {
      goblin.isDisarmed = true;
      goblin.prop = PROPS.none;
      toss(goblin, point, 3, 4);
      effects.burst(goblin.at.clone().setY(goblin.at.y + 0.6), '#c08a4a', 14, 5, 0.22, 0.7); // what he held, in two
    },
    ice(goblin, point) {
      if (goblin.state === 'frozen') return;
      from(point, goblin);
      crowd.go(goblin, 'frozen', FROZEN);
      goblin.velocity.set(away.x * SLIDES, 0, away.z * SLIDES);
      Object.assign(goblin, { face: FACES.shout, up: 0, roll: 0, pitch: 0, isSooty: false });
      goblin.skin.copy(goblin.own.skin).lerp(ICY, 0.7);
    },
    ball(goblin, point) {
      toss(goblin, point, 11, 6, true);
      effects.puff(goblin.at, 2, 0.3, 0.6);
    },
    flame(goblin, point) {
      if (goblin.state === 'chased') return;
      crowd.go(goblin, 'chased', CHASED);
      goblin.round = { x: point.x, z: point.z, angle: Math.atan2(goblin.at.z - point.z, goblin.at.x - point.x) };
      goblin.face = FACES.shout;
      soot(goblin);
    },
  };

  // A spell reaches one.
  function hit(goblin, spell, point) {
    if (goblin.state === 'lifted' || goblin.state === 'crown') return;
    if (spell !== 'heal') count(goblin);
    SPELL[spell]?.(goblin, point);
    if (spell === 'fireball' || spell === 'ball' || spell === 'flame' || spell === 'hole') crowd.scare(point, 5);
  }

  function add(goblin) {
    const piece = createPiece({ shape: 'glow-ball', position: goblin.at, scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
    piece.radius = 0.5;
    piece.worn = true; // drawn by goblin-view.js
    const structure = { kind: 'creature', center: piece.position, pieces: [piece], site: {} };
    const middle = piece.position;
    structure.foe = {
      goblin,
      get isAlive() { return true; },
      get state() { return goblin.state; },
      get announce() { return goblin.state === 'announcing' ? goblin.announce : 0; },
      middle,
      keeps: () => true,
      isWhole: true,
      hit(point, spell) { hit(goblin, spell, point); },
      freeze(point) {
        hit(goblin, 'ice', point);
        return [];
      },
      cut(plane, push) {
        if (!plane.isCrossed(middle, 0.6)) return [];
        hit(goblin, 'slash', middle.clone().sub(push ?? away.set(1, 0, 0)));
        return [piece];
      },
      lift() {
        hit(goblin, 'telekinesis', middle);
        return [];
      },
      get isHeldWhole() { return goblin.state === 'lifted'; },
      carry(center) {
        if (goblin.state !== 'lifted') return;
        goblin.at.set(center.x, floorAt(center.x, center.z), center.z);
        goblin.up = Math.max(0, center.y - goblin.at.y - HIGH);
      },
      throw(velocity) {
        if (goblin.state !== 'lifted') return;
        crowd.launch(goblin, { x: velocity.x * 0.7, y: velocity.y, z: velocity.z * 0.7 }, { bowls: true });
      },
    };
    things.set(goblin, structure);
    structures.push(structure);
  }

  function remove(goblin) {
    const structure = things.get(goblin);
    things.delete(goblin);
    const at = structures.indexOf(structure);
    if (at >= 0) structures.splice(at, 1);
    forget(structure);
  }

  // Where those go that her magic moves
  const MOVES = {
    lifted(goblin) {
      goblin.clip = 'fly';
      goblin.roll = Math.sin(crowd.time * 9 + goblin.id) * 0.35;
    },
    whirl(goblin, dt) {
      const w = goblin.whirl;
      goblin.clip = 'fly';
      const wide = w.tight ? 1 + (goblin.id % 3) * 0.4 : 2 + (goblin.id % 4) * 0.7;
      w.far += (wide - w.far) * (1 - Math.exp(-dt * 3));
      w.angle += dt * (w.tight ? 7 : 4.2);
      const [x, z] = [w.x + Math.cos(w.angle) * w.far, w.z + Math.sin(w.angle) * w.far];
      const k = 1 - Math.exp(-dt * 6);
      goblin.at.set(goblin.at.x + (x - goblin.at.x) * k, 0, goblin.at.z + (z - goblin.at.z) * k);
      goblin.at.y = floorAt(goblin.at.x, goblin.at.z);
      goblin.up += ((w.tight ? 1 : 1.4 + (goblin.id % 5) * 0.55) - goblin.up) * (1 - Math.exp(-dt * 2.5));
      goblin.roll += dt * 5;
      goblin.pitch += dt * 3;
      if (crowd.time < w.until) return;
      const pace = w.tight ? 9 : 6; // flung out, along the way it was going
      crowd.launch(goblin, { x: (-Math.sin(w.angle) + Math.cos(w.angle) * 0.6) * pace, y: 3, z: (Math.cos(w.angle) + Math.sin(w.angle) * 0.6) * pace }, { bowls: true });
    },
    frozen(goblin, dt) {
      const { velocity } = goblin;
      goblin.clip = 'fly';
      goblin.clipTime -= dt; // stiff
      if (!crowd.step(goblin, velocity.x * dt, velocity.z * dt)) velocity.multiplyScalar(-0.5);
      velocity.multiplyScalar(Math.exp(-dt * 0.9));
      if (velocity.length() > 3) {
        crowd.bowl(goblin);
        if (Math.random() < dt * 20) effects.burst(goblin.at, '#dff6ff', 1, 1, 0.14, 0.4, 0);
      }
      if (goblin.age < goblin.lasts) return;
      goblin.skin.copy(goblin.own.skin);
      effects.burst(goblin.at.clone().setY(goblin.at.y + 0.6), '#cdf2ff', 16, 4, 0.2, 0.6);
      velocity.set(0, 0, 0);
      crowd.go(goblin, 'dizzy', 2);
      goblin.face = FACES.dizzy;
    },
    happy(goblin) {
      goblin.clip = 'dizzy';
      if (goblin.age < goblin.lasts) return;
      goblin.prop = goblin.isDisarmed ? PROPS.none : PROPS.weapon;
      crowd.go(goblin, 'home');
    },
    // The black dragon chases them round in a ring.
    chased(goblin, dt) {
      const r = goblin.round;
      r.angle += dt * 1.3;
      goblin.clip = 'run';
      crowd.head(goblin, r.x + Math.cos(r.angle + 0.5) * 5, r.z + Math.sin(r.angle + 0.5) * 5, 5.5, dt);
      if (goblin.age > goblin.lasts) crowd.go(goblin, 'sooty');
    },
    // Off to the water barrel
    sooty(goblin, dt) {
      const far = crowd.head(goblin, crowd.water.x, crowd.water.z, 4.4, dt, 0.8);
      goblin.clip = 'run';
      goblin.face = FACES.shout;
      if (Math.random() < dt * 6) effects.puff(goblin.at.clone().setY(goblin.at.y + 1), 1, 0.2, 0.5, 'chimney');
      if (far > 1.3 && goblin.age < 6) return;
      effects.splash(goblin.at, 1.5);
      goblin.isSooty = false;
      crowd.getUp(goblin);
    },
  };

  // What she has thrown knocks them over.
  function updateThrown(dt) {
    if (!thrown) return;
    thrown.age += dt;
    const flying = thrown.pieces.filter((p) => !isGone(p) && (p.state === 'joined' ? p.part.velocity : p.velocity).length() > FAST);
    if (thrown.age > THROWN_FOR) thrown = null;
    if (flying.length === 0) return;
    for (const [goblin, structure] of things) {
      if (!crowd.isStanding(goblin)) continue;
      const piece = flying.find((p) => p.position.distanceTo(structure.center) < p.radius + 0.6);
      if (!piece) continue;
      count(goblin);
      toss(goblin, piece.position, 7, 5, true);
    }
  }

  return {
    hit,
    follow(pieces) { if (pieces.length > 0) thrown = { pieces, age: 0 }; },
    update(dt, her) {
      for (const goblin of crowd.goblins) {
        MOVES[goblin.state]?.(goblin, dt);
        // Who was sooty runs to the water when he is up again.
        if (goblin.isSooty && goblin.state === 'dizzy' && goblin.age > 0.8) crowd.go(goblin, 'sooty');
        const isNear = Math.hypot(goblin.at.x - her.feet.x, goblin.at.z - her.feet.z) < REACH;
        if (isNear && !things.has(goblin)) add(goblin);
        else if (!isNear && things.has(goblin) && goblin.state !== 'lifted') remove(goblin);
        const structure = things.get(goblin);
        structure?.center.copy(goblin.at).setY(goblin.at.y + goblin.up + HIGH);
      }
      updateThrown(dt);
    },
    clear() {
      for (const goblin of [...things.keys()]) remove(goblin);
    },
  };
}
