// Orrud's body in the world: the hill that he is while he sleeps, what she can walk on, the weight of his steps,
// what comes off him, and the view of him as he stands up. What he wants and does is in stone-giant-boss.js.
import * as THREE from 'three';
import { groundHeight } from './ground.js';
import { createStoneGiantShape } from './stone-giant-shape.js';
import { PARTS, PLATES, POSES, risePose, solve } from './stone-giant-pose.js';
import { createRider, decksOf, freeWay, placeOn, pushOut, shapesOf } from './stone-giant-walk.js';
import { KNEELS, joint, PLACE, plateAt, pointOn, ready, splinter } from './stone-giant-boss.js';

const RISES = { long: 7, again: 2.5 }; // as BOSS.entrance
const SHOWN = { far: 66, high: 17 }; // the view of him when he stands up
const DIP = { most: 0.55, reach: 80 }; // metres
const MOST_TORN = 90; // stones that spells tear out of him in one fight

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// A blink of slow time when a great thing breaks off him, see scenes.js
const STOP = [[0, 0.12], [0.28, 0.12], [0.5, 1]];
export const HIT_STOP = { dark: '#000000', light: '#ffffff', cast: { world: STOP, magic: STOP } };
const LIFT = 4.5; // metres that her view goes up while she is on him

// kit: what the content of a region gets, see region-loader.js
export function createStoneGiantBody(kit) {
  const { effects, player, camera, world } = kit;
  // The kit hands no view to a region yet: without it she is not turned to be seen, and nothing stops her view at him.
  const view = kit.view ?? { isInEyes: false, isCalm: false, blocker: null, toggle() {} };
  const isCalm = () => kit.isCalm?.() ?? view.isCalm;
  const shape = createStoneGiantShape({ add: kit.add, remove() {} }, world.pieceMaterials);
  const home = v(PLACE.x, groundHeight(PLACE.x, PLACE.z), PLACE.z);
  const [way, spot] = [v(), v()];
  const decks = { byId: new Map(), list: [] };
  const shapes = [];
  const hut = { a: v(), b: v(), r: 2.4 }; // her view does not go into the hut
  const root = new THREE.Matrix4();
  const rider = createRider(() => decks.list);
  const asleep = { pose: solveSleep(), time: 0 };
  let fight = null; // { b, rises, torn, owed, flung, flash, wasInEyes, rising }
  let shiver = 0;
  let night = 0;
  let onBack = false;
  const see = { from: v(), to: v(), floor: 0 }; // what may not stand between her and the view
  let eyes = 0;
  player.rider = rider;
  view.blocker = (from, direction, distance) => freeWay(shapes, from, direction, distance);

  function solveSleep() {
    return JSON.parse(JSON.stringify(POSES.sleep));
  }

  // Puts his body where the pose says, with what can be walked on.
  function place(dt, pose, at, facing, { isAsleep = false, gone } = {}) {
    shape.setPose(pose, at, facing);
    root.makeRotationY(facing).setPosition(at);
    const body = { pose: shape.pose, root, facing, gone: gone ?? new Set(), isAsleep };
    decksOf(body, decks);
    shapesOf(body, shapes);
    lookDown();
    shape.hutAt(hut.a);
    hut.b.copy(hut.a);
    shapes.push(hut);
    if (!player.isUp || rider.isOn || dt <= 0) return;
    const push = pushOut(shapes, player.feet);
    if (push) player.drift(push.x, push.z, dt); // his sides are solid, also while they move
  }

  // ---- Weight ----
  function thud(at, size) {
    const far = Math.hypot(at.x - player.feet.x, at.z - player.feet.z);
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      spot.set(at.x + Math.cos(angle) * 4.5 * size, 0, at.z + Math.sin(angle) * 4.5 * size);
      spot.y = groundHeight(spot.x, spot.z) + 0.4;
      effects.puff(spot, 1, 1.2, 2.6 * size);
    }
    shape.hop(at, size);
    shiver = 1;
    if (isCalm() || far > DIP.reach) return;
    player.eyes.y -= DIP.most * size * (1 - far / DIP.reach); // the picture dips once, and comes back by itself
  }
  function burst(stones, from, speed) {
    for (const piece of stones) {
      way.subVectors(piece.position, from).setY(0).setLength(speed * (0.6 + Math.random() * 0.8)).setY(Math.random() * speed * 0.6);
      shape.breakOff(piece, way);
    }
  }

  // Behind her on his back the view is higher, and no stone or bush of his stands between.
  function lookDown() {
    onBack = rider.isOn && !view.isInEyes && Boolean(camera);
    if (!onBack) return;
    see.floor = player.feet.y;
    see.to.copy(player.feet).y += 1.3;
    camera.position.y += LIFT;
    camera.lookAt(see.to.x, see.to.y + 0.6, see.to.z);
    camera.updateMatrixWorld();
    see.from.copy(camera.position);
  }

  const stop = () => { if (!isCalm()) kit.scenes?.play(HIT_STOP, player.feet); };

  // What each spell leaves on him
  function spellOn({ part, point, spell, answer, strength }) {
    const tears = (answer.tears ?? 0) * (answer.each ? strength : 1) + fight.owed;
    const count = Math.min(Math.floor(tears), MOST_TORN - fight.torn);
    fight.owed = tears % 1;
    if (count > 0) {
      fight.torn += count;
      burst(shape.stonesNear(part, point, count), pointOn(fight.b, part, v(), v()), spell === 'hole' || spell === 'storm' ? 4 : 8);
    }
    if (spell === 'fireball' || spell === 'flame') shape.burnLeaves(point, 6);
    if (spell === 'storm') shape.burnLeaves(point, 9, true);
  }

  function tell(what, more) {
    if (!fight) return;
    const { b } = fight;
    switch (what) {
      case 'step': thud(more.at, 1); break;
      case 'stomp': thud(more.at, 1.5); break;
      case 'clap':
        effects.puff(more.at, 26, 3, 2.4);
        shiver = 1;
        break;
      case 'heart':
        effects.burst(more.at, '#ff3a2a', 90, 26, 1.3, 0.8, 0);
        effects.light(more.at, '#ff3a2a', 900, 1);
        break;
      case 'hit': spellOn(more); break;
      case 'plate cracks': {
        const at = plateAt(b, more.name);
        effects.burst(at, '#ffb23c', 22, 7, 0.5, 0.6, 5);
        effects.puff(at, 6, 1, 1.4);
        break;
      }
      case 'plate breaks': {
        const at = plateAt(b, more.name);
        burst(shape.platePieces(more.name), pointOn(b, PLATES[more.name].part, v(), v()), 9);
        shape.losePlate(more.name);
        stop();
        effects.burst(at, '#ffd27a', 40, 11, 0.6, 0.9, 7);
        effects.puff(at, 18, 2.4, 2.2);
        if (more.name.startsWith('knee')) {
          thud(joint(b, more.name === 'kneeL' ? 'kneeL' : 'kneeR').setY(home.y), 1.6);
          kit.say('He drops to one knee. His arm lies like a ramp: climb!', 4);
        }
        break;
      }
      case 'elbow cut': effects.burst(joint(b, `elbow${more.side}`), '#ffd27a', 30, 9, 0.5, 0.7, 6); break;
      case 'arm falls': {
        effects.puff(joint(b, `elbow${more.side}`), 24, 2.4, 2.4);
        const cover = shape.dropArm(more.side, home.y);
        stop();
        stage.covers.push({ x: cover.x, z: cover.z, r: 4.5 });
        kit.say('His arm comes off. Hide behind it from his heart.', 4);
        break;
      }
      case 'boulder lands': thud(more.at, 0.9); effects.puff(more.at, 20, 2.5, 2); break;
      case 'thrown off':
        rider.drop();
        fight.flung = { age: 0, way: v().subVectors(player.feet, b.at).setY(0).setLength(14) };
        break;
      default:
    }
  }

  const partOf = (deck) => {
    if (!deck || deck.startsWith('path')) return null;
    return /^(plateau|shoulder|back$)/.test(deck) ? 'chest' : deck;
  };

  // ---- The view of the whole of him, with her on top, while he stands up ----
  function show(b, share) {
    if (!camera || !kit.view) return;
    const angle = fight.side + share * 0.35;
    camera.position.set(b.at.x + Math.sin(angle) * SHOWN.far, b.at.y + SHOWN.high, b.at.z + Math.cos(angle) * SHOWN.far);
    camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 3);
    camera.lookAt(b.at.x, b.at.y + 14 + Math.min(10, share * 18), b.at.z);
    camera.updateMatrixWorld();
  }
  function endView() {
    if (!fight?.isShown) return;
    fight.isShown = false;
    if (fight.wasInEyes && !view.isInEyes) view.toggle();
  }

  // The turf and the path break off the hill as he stands up.
  function shed(dt, b, rising) {
    if (rising > 1 && rising < 6) {
      const turf = shape.loosePieces();
      for (let i = 0; i < 2 && turf.length > 0; i++) {
        if (Math.random() > dt * 20) continue;
        const piece = turf[Math.floor(Math.random() * turf.length)];
        way.subVectors(piece.position, b.at).setY(0).setLength(3 + Math.random() * 4).setY(Math.random() * 2);
        shape.breakOff(piece, way);
        effects.puff(piece.position, 2, 1.5, 2.4);
      }
      if (Math.random() < dt * 25) {
        const angle = Math.random() * 6.28;
        effects.puff(spot.set(b.at.x + Math.cos(angle) * 17, b.at.y + 1, b.at.z + Math.sin(angle) * 17), 3, 2, 3.4);
      }
    }
    if (rising > 2.5) shape.shedTufts();
  }

  const warnOf = (b) => (b.attack === 'shake' && b.state === 'announcing' ? { part: b.data.aim.part, share: b.share } : null);
  const stagesOf = (b) => Object.fromEntries(Object.entries(b.data.plates).map(([name, p]) => [name, p.stage]));

  // Every picture of a fight. b: the rules, see boss.js
  function update(dt, b) {
    const d = ready(b);
    const waiting = b.state === 'waiting';
    d.part = partOf(rider.deck);
    if (waiting) fight.rising += dt;
    else endView();
    place(dt, d.pose, b.at, b.facing, { gone: new Set([...d.lostArms].flatMap((s) => [`forearm${s}`, `hand${s}`])) });
    if (fight.flung) {
      fight.flung.age += dt;
      player.drift(fight.flung.way.x * dt, fight.flung.way.z * dt, dt);
      if (fight.flung.age > 0.6) fight.flung = null;
    }
    shed(dt, b, waiting ? fight.rising : 0);
    shiver = Math.max(0, shiver - dt * 1.2);
    const wantEyes = waiting ? THREE.MathUtils.smoothstep(fight.rising, 0.5, 2) : b.state === 'dead' ? 0 : 1;
    eyes += (wantEyes - eyes) * Math.min(1, dt * (b.state === 'dead' ? 0.4 : 4));
    shape.draw(dt, {
      eyes,
      wake: 1,
      anger: b.state === 'calm' ? 0 : b.form === 2 ? 1 : 0.35,
      heart: b.state === 'calm' ? 0 : b.attack === 'heart' && b.state === 'announcing' ? Math.abs(Math.sin(b.share * Math.PI * 3)) : b.form === 2 ? 0.6 : 0.15,
      plates: stagesOf(b),
      shiver,
      birds: true,
      warn: warnOf(b),
      night,
      see: onBack ? see : null,
    });
    for (const struck of shape.fallArms(dt)) thud(struck, 2);
    shape.drawPebbles(dt);
    const boulder = b.shots.find((s) => s.isBoulder);
    const held = !boulder && b.attack === 'boulder' && b.state === 'announcing' && b.share > 0.3 ? joint(b, `wrist${d.aim.side}`, spot).setY(spot.y + 3) : null;
    shape.drawBoulder(boulder?.at ?? held, boulder ? b.data.time * 5 : 0);
    if (waiting) show(b, Math.min(1, fight.rising / fight.long));
  }

  // The hill, while nobody fights him. sunk: metres that he lies deeper, after he was beaten.
  function sleep(dt, sunk = 0) {
    asleep.time += dt;
    asleep.pose.hips[1] = POSES.sleep.hips[1] + Math.sin(asleep.time * 0.9) * (sunk ? 0.08 : 0.3);
    place(dt, asleep.pose, spot.copy(home).setY(home.y - sunk), 0, { isAsleep: true });
    eyes = 0;
    shape.draw(dt, { eyes: 0, wake: sunk ? 0 : 0.12, anger: 0, heart: 0, plates: {}, shiver: 0, birds: false, path: !sunk, see: onBack ? see : null });
    shape.drawPebbles(dt);
  }

  const stage = {
    covers: [],
    get feet() { return player.feet; },
    tell,
    rise(age, b) {
      if (!fight) return;
      b.facing = 0;
      risePose(Math.min(1, age / fight.long), ready(b).pose);
    },
    // What boss-world.js asks of the shape of a boss
    shape() {
      const isShort = (stage.record?.().lost ?? 0) > 0 || isCalm();
      fight = { b: null, long: isShort ? RISES.again : RISES.long, rising: 0, torn: 0, owed: 0, flung: null, isShown: true, wasInEyes: view.isInEyes, side: Math.atan2(player.feet.x - home.x, player.feet.z - home.z) };
      if (fight.wasInEyes) view.toggle();
      return {
        pieces: Object.values(shape.pieces).flat(),
        parts: [],
        isVisible: true,
        bodies: PARTS.map((name) => ({
          name,
          pieces: shape.pieces[name],
          reach: 9,
          get isGone() { return Boolean(fight?.b?.data.lostArms.has(name.slice(-1)) && /^(forearm|hand)/.test(name)); },
          middle: (out) => (shape.worlds[name] ? out.setFromMatrixPosition(shape.worlds[name]) : out.copy(home)),
        })),
        jointAt: (name, out) => out.copy(home).setY(home.y + 26),
        breakOff() {},
        update(dt, b) {
          if (!fight) return; // the fight ended a moment ago, in the rules' own update
          fight.b = b;
          update(dt, b);
        },
        dispose: endFight,
      };
    },
  };

  function endFight() {
    if (!fight) return;
    endView();
    fight = null;
    shiver = 0;
    stage.covers.length = 0;
    rider.drop();
    shape.mend();
    shape.drawBoulder(null);
  }

  return {
    stage,
    shape,
    rider,
    home,
    sleep,
    set night(value) { night = value; },
    decks: () => decks.list,
    // The middle of the garden with the hut, where she is to go. null before it was ever placed.
    get garden() {
      const plateau = decks.list.find((deck) => deck.id === 'plateau');
      return plateau ? placeOn(plateau, 0.5, 0) : null;
    },
    get isFighting() { return fight !== null; },
    dispose() {
      endFight();
      rider.drop();
      player.rider = null;
      view.blocker = null;
      shape.dispose();
    },
  };
}
