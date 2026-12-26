// The parrots: small flocks that sit on trees and roofs, fly up when somebody comes near, and settle elsewhere.
// Only the rules; parrot-habits.js says what each does while it sits, and parrot-view.js draws them. Nothing here can hurt a bird, and birds stop nobody.
import * as THREE from 'three';
import { swayOf } from './debris.js';
import { groundHeight, pondAt } from './ground.js';
import { followHabit, groundPerch, rest, setClip, turnBy } from './parrot-habits.js';
import { DARK_KINDS } from './dark-trees.js';
import { looks } from './trees.js';

const FLOCKS = [['macaw', 5], ['lorikeet', 6], ['cockatoo', 6], ['hyacinth', 4], ['lovebird', 7], ['macaw', 4], ['cockatoo', 3]];
export const COUNT = FLOCKS.reduce((sum, [, size]) => sum + size, 0);
const SIZES = { macaw: 1.45, hyacinth: 1.35, cockatoo: 1.7, lovebird: 2.7, lorikeet: 2.1 }; // larger than life, the small ones most
const NO_PERCH = ['small', 'pine', ...Object.keys(DARK_KINDS)]; // too low, a tip where only one can sit, or too dark

const WALK_NEAR = 6; // metres; closer than this they do not let her come
const RUN_NEAR = 12;
const RUN_SPEED = 7;
export const MAGIC_NEAR = 40;
const AWAY = [40, 80]; // how far a frightened flock flies
const FURTHER = [25, 130]; // if there is no room
const STROLL = [18, 60]; // and one that only wants to sit elsewhere
const STAY = [25, 70]; // seconds in one place
const LOST = 170; // metres from her; such a flock comes flying back
const COME_FROM = 130;
const COME_TO = [22, 80];
const FROM_HER = 24; // no flock settles closer to her
const FROM_FLOCK = 12; // or closer to another flock

const STILL_FOR = 8; // seconds she stands still until a flock dares to land near her
const CLOSE = [3.2, 6]; // metres from her
const CLOSE_STAY = [14, 24]; // seconds
const DARES_AGAIN = 40; // seconds until a flock comes to her again, on the ground or in the air
const BESIDE_FOR = [6, 10]; // seconds they fly beside her
const BESIDE_SPEED = [4, 17]; // of her flight
const COMES_FROM = 60; // metres
const FRUIT_NEAR = 26;
const FRUIT_CHANCE = 0.12; // per second and flock
const EATS_FOR = [6, 11];
const HUDDLE = 0.3; // metres between two that sit close together, for size 1
const SPEED = 9; // metres per second
const HIGH = 15; // metres over the ground
const CIRCLE = 13; // metres, the radius of their circle in the air
const STARTLE = 0.4; // seconds until the last one is up
const APART = 0.7; // metres between two that sit
const PERCHES = 5; // on one tree
const TREES_NEAR = 11; // a flock shares the trees within this distance

const UP = new THREE.Vector3(0, 1, 0);
const between = ([least, most]) => least + Math.random() * (most - least);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// The places on top of a tree or building where a bird can sit: [{ site, part, position }]
export function perchesOf(site) {
  const isTree = Boolean(looks[site.look]);
  const parts = isTree ? treeTops(site) : roofTops(site);
  const chosen = [];
  for (const perch of parts.sort((a, b) => b.position.y - a.position.y)) {
    if (chosen.every(({ position }) => position.distanceTo(perch.position) > APART)) chosen.push(perch);
    if (chosen.length === PERCHES) break;
  }
  return chosen;
}

function treeTops(site) {
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, site.angle);
  const topOf = ({ shape, position, scale }) => position.y + scale.y * (shape === 'leaves' ? 0.6 : 0.3);
  const { parts, height } = looks[site.look];
  // A bunch that others rise over would hide a bird.
  const isCovered = (part) => parts.some((other) => other.leaf && topOf(other) > topOf(part) + 0.5 && flat(other.position, part.position) < other.scale.x * 0.4);
  return parts.flatMap((part, i) => {
    if (!part.leaf || part.position.y < height * 0.5 || isCovered(part)) return [];
    const position = part.position.clone().setY(topOf(part)).multiplyScalar(site.size).applyQuaternion(turn).add(site);
    return [{ site, part: i, position }];
  });
}

function roofTops(site) {
  const { pieces } = site.structure ?? site.create();
  const axis = new THREE.Vector3();
  const tops = pieces.flatMap((piece, i) => {
    const { position, rotation, scale } = piece.home;
    if (piece.moves || piece.waves || piece.isWindow || piece.isChimneyTop) return [];
    const half = ['x', 'y', 'z'].reduce((sum, key) => sum + Math.abs(axis.set(0, 0, 0).setComponent('xyz'.indexOf(key), 1).applyQuaternion(rotation).y) * scale[key] / 2, 0);
    return [{ site, part: i, position: position.clone().setY(position.y + half) }];
  });
  const highest = Math.max(...tops.map(({ position }) => position.y));
  return tops.filter(({ position }) => position.y > highest - 0.5);
}

// Is the place still there, and does nothing burn?
export function isSafe({ site, part }) {
  if (!site) return true; // on the ground
  if (!site.isAwake) return true;
  const { pieces } = site.structure;
  return pieces[part].state === 'solid' && !pieces.some((p) => p.burning > 0);
}

// sites: all trees and buildings. foods: lists of what lies on the ground, see lying.js.
export function createParrots(sites, ...foods) {
  const places = sites.filter((site) => (site.look ? !looks[site.look].isStone && !NO_PERCH.includes(site.look) : site.isBuilding && !site.isOnWater && !site.isDark));
  const flocks = FLOCKS.map(([kind, size]) => ({
    kind, isFlying: false, isNew: true, time: 0, circleFor: 0, turnsLeft: false, middle: new THREE.Vector3(), circle: new THREE.Vector3(), stayFor: 0,
    besideFor: 0, side: 1, daresIn: Math.random() * 10, isHuddled: false,
    birds: Array.from({ length: size }, () => ({
      kind, size: SIZES[kind] * (0.92 + Math.random() * 0.16), position: new THREE.Vector3(), velocity: new THREE.Vector3(),
      yaw: Math.random() * 6.28, wishYaw: Math.random() * 6.28, pitch: 0, roll: 0, turn: new THREE.Quaternion(), clip: 'Idle', clipTime: Math.random() * 3,
      isFlying: false, wait: 0, perch: null, offset: new THREE.Vector3(), landing: 1, from: new THREE.Vector3(),
      habit: null, home: null, isEating: null, eatsFor: 0,
    })),
  }));
  const birds = flocks.flatMap((flock) => flock.birds);
  let stillFor = 0; // how long she has not moved
  const goal = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const wish = new THREE.Vector3();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const asPiece = { state: 'solid', position: null };
  const asTree = { kind: 'tree', center: null };

  // Trees or a roof with room for a whole flock, so far from a point, and not close to her or to other flocks.
  function choosePerches(flock, point, [least, most], feet) {
    const near = places.filter((site) => {
      const far = flat(site, point);
      return far > least && far < most && flat(site, feet) > FROM_HER;
    });
    for (let tries = 0; tries < 40 && near.length > 0; tries++) {
      const [site] = near.splice(Math.floor(Math.random() * near.length), 1);
      if (flocks.some((other) => other !== flock && other.birds[0].perch?.site && flat(other.birds[0].perch.position, site) < FROM_FLOCK)) continue;
      const together = site.look ? places.filter((other) => other.look && flat(other, site) < TREES_NEAR && flat(other, feet) > FROM_HER)
        .sort((a, b) => flat(a, site) - flat(b, site)) : [site];
      const perches = [];
      for (const own of together) {
        for (const perch of perchesOf(own)) {
          const isFree = (position) => position.distanceTo(perch.position) > APART;
          if (isSafe(perch) && perches.every((other) => isFree(other.position)) && birds.every((bird) => flock.birds.includes(bird) || !bird.perch || isFree(bird.perch.position))) perches.push(perch);
        }
        if (flock.isHuddled && site.look && perches.length > 0) return closeTogether(flock, perches[0]);
        if (perches.length >= flock.birds.length) return perches;
      }
    }
    return null;
  }

  // At night, in rain and in snow they sit side by side on one crown.
  function closeTogether({ birds: own }, perch) {
    const angle = perch.site.angle;
    return own.map((bird, i) => {
      const out = (i - (own.length - 1) / 2) * HUDDLE * bird.size;
      return { ...perch, position: new THREE.Vector3(Math.cos(angle) * out, -0.05 - 0.22 * out * out, Math.sin(angle) * out).add(perch.position) };
    });
  }

  function flyTo(flock, perches, circleFor) {
    flock.isFlying = true;
    flock.time = 0;
    flock.circleFor = circleFor;
    flock.turnsLeft = Math.random() < 0.5;
    for (const [i, bird] of flock.birds.entries()) {
      bird.perch = perches[i];
      bird.home = bird.isEating = null;
      bird.wait = Math.random() * STARTLE;
      bird.offset.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).multiplyScalar(5);
    }
  }

  const findMiddle = (flock) => flock.birds.reduce((sum, bird) => sum.add(bird.position), flock.middle.set(0, 0, 0)).divideScalar(flock.birds.length);

  // Off they go, away from what frightened them.
  function flyUp(flock, danger, feet) {
    const middle = findMiddle(flock);
    const perches = choosePerches(flock, middle, AWAY, feet) ?? choosePerches(flock, middle, FURTHER, feet);
    if (!perches) return;
    flock.besideFor = 0;
    goal.copy(middle).sub(danger).setY(0);
    if (goal.lengthSq() < 0.01) goal.set(1, 0, 0);
    flock.isVisiting = false;
    flock.circle.copy(middle).add(goal.setLength(CIRCLE + 6));
    flyTo(flock, perches, 4 + Math.random() * 4);
  }

  // A flock that is far from her, or new, comes flying from the distance.
  function comeBack(flock, feet) {
    const perches = choosePerches(flock, feet, COME_TO, feet) ?? choosePerches(flock, feet, FURTHER, feet);
    if (!perches) return;
    if (flock.isNew) { // when the game begins, they sit there already
      flock.isNew = false;
      flock.birds.forEach((bird, i) => { bird.perch = perches[i]; bird.position.copy(perches[i].position); bird.isFlying = false; bird.landing = 1; });
      flock.stayFor = between(STAY);
      return;
    }
    const angle = Math.random() * 6.28;
    const [x, z] = [feet.x + Math.cos(angle) * COME_FROM, feet.z + Math.sin(angle) * COME_FROM];
    flyTo(flock, perches, 0);
    for (const bird of flock.birds) {
      bird.position.set(x, groundHeight(x, z) + HIGH + 6, z).add(bird.offset);
      bird.velocity.set(0, 0, 0);
      bird.isFlying = true;
      bird.wait = 0;
    }
  }

  // Where a perch is now; crowns sway in the wind.
  function perchNow({ site, position }, wind, out) {
    out.copy(position);
    if (!site?.look) return out;
    asPiece.position = position;
    asTree.center = site;
    return out.add(swayOf(asPiece, asTree, wind.time, wind.storm));
  }

  function moveInAir(bird, flock, dt, { wind, feet, velocity }) {
    const isCircling = flock.time < flock.circleFor;
    const isBeside = flock.besideFor > 0;
    perchNow(bird.perch, wind, goal);
    const far = bird.position.distanceTo(goal);
    let speed = SPEED;
    if (isBeside) {
      wish.copy(velocity).setY(0).normalize();
      goal.set(feet.x + wish.x * 5 - wish.z * 5.5 * flock.side, feet.y + 1.4, feet.z + wish.z * 5 + wish.x * 5.5 * flock.side).addScaledVector(bird.offset, 0.7);
      goal.addScaledVector(velocity, 0.4); // she is there by the time they are
      speed = Math.min(20, velocity.length() + bird.position.distanceTo(goal) * 1.2);
    } else if (isCircling) {
      const angle = Math.atan2(bird.position.z - flock.circle.z, bird.position.x - flock.circle.x) + (flock.turnsLeft ? 0.7 : -0.7);
      goal.set(flock.circle.x + Math.cos(angle) * CIRCLE, 0, flock.circle.z + Math.sin(angle) * CIRCLE).add(bird.offset);
      goal.y += groundHeight(goal.x, goal.z) + HIGH;
    } else {
      const level = flat(bird.position, goal);
      goal.y += Math.min(9, level * 0.4);
      speed = Math.min(SPEED * 1.15, 1 + far * 1.3);
      if (level > 15) goal.add(bird.offset);
    }
    wish.copy(goal).sub(bird.position).setLength(speed);
    bird.velocity.lerp(wish, 1 - Math.exp(-dt * (far < 8 && !isCircling && !isBeside ? 6 : 2.6)));
    bird.position.addScaledVector(bird.velocity, dt);
    bird.position.y = Math.max(bird.position.y, groundHeight(bird.position.x, bird.position.z) + (far < 6 ? 0.02 : 1));

    const level = Math.hypot(bird.velocity.x, bird.velocity.z);
    const turned = turnBy(bird.yaw, Math.atan2(bird.velocity.x, bird.velocity.z));
    const follows = 1 - Math.exp(-dt * 7);
    bird.yaw += turned * follows;
    bird.roll += (THREE.MathUtils.clamp(-turned * 1.6, -0.9, 0.9) - bird.roll) * follows;
    bird.pitch += (THREE.MathUtils.clamp(-Math.atan2(bird.velocity.y, level + 2), -0.7, 0.7) - bird.pitch) * follows;
    // Level and fast they glide now and then.
    const mayGlide = Math.abs(bird.velocity.y) < 2.2 && (far > 14 || isBeside) && Math.sin(flock.time * 1.1 + bird.offset.x * 2) > 0.45;
    setClip(bird, mayGlide ? 'Glide' : 'Fly');
    if (!isCircling && !isBeside && far < 0.35) {
      bird.isFlying = false;
      bird.landing = 0;
      bird.from.copy(bird.position);
      bird.wishYaw = bird.yaw;
      rest(bird);
    }
  }

  // Places nearby on the same tree or roof where nobody sits, of whatever flock, and where nobody who eats on the ground comes back to
  const isTaken = (position) => birds.some(({ perch, home }) => [perch, home].some((own) => own && own.position.distanceTo(position) <= APART));
  const free = (bird, reach) => perchesOf(bird.perch.site).filter(({ position }) => position.distanceTo(bird.perch.position) < reach && !isTaken(position));

  function sit(bird, flock, dt, wind) {
    followHabit(bird, dt, perchNow(bird.perch, wind, seat), { isHuddled: flock.isHuddled, free });
    if (bird.landing < 1) {
      bird.landing = Math.min(1, bird.landing + dt / 0.25);
      bird.position.lerp(bird.from, 1 - bird.landing);
    }
    bird.velocity.set(0, 0, 0);
    bird.roll *= Math.exp(-dt * 8);
    bird.pitch *= Math.exp(-dt * 8);
  }

  function isTooNear(flock, feet, speed) {
    const reach = speed > RUN_SPEED ? RUN_NEAR : speed > 0.5 ? WALK_NEAR : 0;
    return flock.birds.some((bird) => !bird.isFlying && bird.position.distanceTo(feet) < reach);
  }

  // Some of them fly down to fruit on the ground, and back after a while.
  function lookForFruit(flock, feet, dt) {
    for (const bird of flock.birds) {
      if (!bird.isEating || bird.isFlying) continue;
      bird.eatsFor -= dt;
      if (bird.eatsFor > 0 && foods.some((list) => list.includes(bird.isEating)) && flat(bird.isEating.center, bird.position) < 1.5) continue;
      Object.assign(bird, { perch: bird.home, home: null, isEating: null, isFlying: true });
      bird.velocity.set(0, 3, 0);
    }
    if (foods.every((list) => list.length === 0) || flock.isHuddled || Math.random() > dt * FRUIT_CHANCE) return;
    const lying = foods.flat().filter(({ center, pieces }) => pieces[0].state === 'resting' && !(pieces[0].burning > 0) && !pondAt(center.x, center.z)
      && flat(center, flock.middle) < FRUIT_NEAR && flat(center, feet) > WALK_NEAR + 1 && !birds.some((bird) => bird.isEating && flat(bird.isEating.center, center) < 0.8));
    const guests = flock.birds.filter((bird) => !bird.isEating && bird.perch.site);
    for (const piece of lying.slice(0, 3)) {
      if (guests.length < 2) return; // one stays and keeps watch
      const bird = guests.pop();
      const angle = Math.random() * 6.28;
      const perch = groundPerch(piece.center.x + Math.cos(angle) * 0.4, piece.center.z + Math.sin(angle) * 0.4);
      Object.assign(bird, { home: bird.perch, perch, isEating: piece, eatsFor: between(EATS_FOR), isFlying: true });
      bird.velocity.set(0, 3, 0);
    }
  }

  // Calm flocks come to her: to the ground when she stands still, to her side when she flies slowly.
  function visit(flock, { feet, velocity, isInAir }) {
    if (flock.daresIn > 0 || flock.isHuddled || flat(flock.middle, feet) > COMES_FROM || flocks.some((other) => other !== flock && other.isVisiting)) return;
    const speed = velocity.length();
    if (isInAir && speed > BESIDE_SPEED[0] && speed < BESIDE_SPEED[1]) {
      const perches = choosePerches(flock, feet, COME_TO, feet);
      if (!perches) return;
      flyTo(flock, perches, 0);
      flock.besideFor = between(BESIDE_FOR);
      flock.side = Math.random() < 0.5 ? 1 : -1;
    } else if (!isInAir && stillFor > STILL_FOR) {
      const perches = flock.birds.map((_, i) => {
        const angle = flock.birds.length * 0.7 + i * (6.28 / flock.birds.length) + Math.random() * 0.5;
        const far = between(CLOSE);
        return groundPerch(feet.x + Math.cos(angle) * far, feet.z + Math.sin(angle) * far);
      });
      if (perches.some(({ position: { x, z } }) => pondAt(x, z) || !isOpen(x, z))) return;
      flyTo(flock, perches, 0);
    } else return;
    flock.isVisiting = true;
    flock.daresIn = DARES_AGAIN + Math.random() * 30;
  }

  // Nothing to stand in the way of a bird: no trunk, no house
  const isOpen = (x, z) => sites.every((site) => Math.abs(site.x - x) > 8 || flat(site, { x, z }) > (site.isBuilding ? site.reach + 0.5 : 0.8 * (site.size ?? 1)));

  // Night, rain and snow: close together. Afterwards they spread again.
  function mindWeather(flock, isRough, feet) {
    if (flock.isHuddled === isRough) return;
    flock.isHuddled = isRough;
    const perches = choosePerches(flock, flock.middle, [0, 30], feet) ?? choosePerches(flock, flock.middle, FURTHER, feet);
    if (perches) flyTo(flock, perches, 0);
    else flock.isHuddled = !isRough; // later
  }

  function updateFlock(flock, dt, now) {
    const { feet, speed, isRough = false } = now;
    flock.time += dt;
    flock.daresIn -= dt;
    flock.besideFor -= dt;
    if (flock.isNew) flock.isHuddled = isRough;
    if (flock.isNew || flat(findMiddle(flock), feet) > LOST) comeBack(flock, feet);
    if (flock.isNew) return;
    if (!flock.isFlying) {
      const isGone = flock.birds.some((bird) => !isSafe(bird.perch));
      if (isGone || isTooNear(flock, feet, speed)) flyUp(flock, isGone ? flock.middle : feet, feet);
      else if (flock.time > (flock.isVisiting ? flock.visitFor : flock.stayFor) && !flock.isHuddled) {
        const perches = choosePerches(flock, flock.middle, STROLL, feet);
        if (perches) flyTo(flock, perches, 0);
        else flock.time = 0;
        flock.isVisiting = false;
      } else {
        mindWeather(flock, isRough, feet);
        if (!flock.isFlying) lookForFruit(flock, feet, dt);
        if (!flock.isFlying) visit(flock, now);
      }
    } else if (flock.besideFor <= 0 && flock.time > flock.circleFor && flock.birds.some((bird) => !isSafe(bird.perch) || (speed > 0.5 && flat(bird.perch.position, feet) < WALK_NEAR))) {
      flyUp(flock, feet, feet);
    }
    for (const bird of flock.birds) {
      bird.clipTime += dt;
      if (flock.isFlying && bird.wait > 0) {
        bird.wait -= dt;
        if (bird.wait <= 0) {
          bird.isFlying = true;
          bird.velocity.set(0, 4, 0);
        }
      }
      if (bird.isFlying) moveInAir(bird, flock, dt, now);
      else if (!flock.isFlying || bird.wait <= 0) sit(bird, flock, dt, now.wind);
      bird.turn.setFromEuler(angles.set(bird.pitch, bird.yaw, bird.roll));
    }
    if (flock.isFlying && flock.birds.every((bird) => !bird.isFlying && bird.wait <= 0)) {
      flock.isFlying = false;
      flock.time = 0;
      flock.circleFor = 0;
      flock.stayFor = between(STAY);
      flock.visitFor = between(CLOSE_STAY);
    }
  }

  return {
    flocks,
    birds,

    // Magic strikes here. Flocks that are in the air already fly on for a while.
    frighten(point, feet) {
      for (const flock of flocks) {
        if (flock.isNew || findMiddle(flock).distanceTo(point) > MAGIC_NEAR) continue;
        if (flock.isFlying && flock.time < flock.circleFor) flock.circleFor = Math.max(flock.circleFor, flock.time + 3);
        else flyUp(flock, point, feet);
      }
    },

    // now: { feet, velocity, speed, wind, isInAir, isRough: whether it is night, or rain or snow falls }
    update(dt, now) {
      stillFor = now.speed < 0.3 ? stillFor + dt : 0;
      // When the game begins the big flocks choose first: after the others there is often no tree left near her for seven.
      for (const flock of flocks.some((one) => one.isNew) ? flocks.toSorted((a, b) => b.birds.length - a.birds.length) : flocks) updateFlock(flock, dt, now);
    },
  };
}
