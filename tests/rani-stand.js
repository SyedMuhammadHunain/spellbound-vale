// A stand-in for what region-kit hands to the rules of a boss (b of boss.js), only as much as these tests need.
import * as THREE from 'three';
import { createIsle } from '../src/isle.js';
import { BOSS, raniArena } from '../src/demon-rani-boss.js';

export function stand({ form = 1, seed = 1, minions = 0, arena = raniArena(createIsle(new THREE.Vector3(0, 400, 0))) } = {}) {
  let n = seed;
  const b = {
    arena, form, age: 0, share: 0, announce: 0, state: 'roaming', data: {}, running: [], hazards: [], shots: [], broken: new Set(),
    at: arena.middle.clone(), struck: [], told: [], summoned: [],
    random: () => ((n = (n * 48271) % 2147483647) / 2147483647),
    minions: () => minions,
    lose: (group) => b.broken.add(group),
    strike(blow) { b.struck.push(blow); return 'hurt'; },
    add(hazard) { b.hazards.push(hazard); return hazard; },
    shoot(options) {
      const shot = { ...options, at: options.at.clone(), velocity: options.velocity.clone() };
      b.shots.push(shot);
      return shot;
    },
    summon: (kinds) => b.summoned.push(...kinds),
    tell: (what, more) => b.told.push([what, more]),
    say: () => {},
  };
  return b;
}

export const herAt = (b, x, z) => ({ feet: new THREE.Vector3(x, b.arena.middle.y, z), velocity: new THREE.Vector3() });

// One whole attack, as the kit does it. Returns what had struck before the warning was over.
export function doAttack(b, name, her, step = 0.05) {
  const attack = BOSS.attacks[name];
  Object.assign(b, { state: 'announcing', running: [name], age: 0, share: 0, announce: 0 });
  attack.begin?.(b, her);
  const marks = [];
  const look = () => attack.warn(b, new Proxy({}, { get: (_, kind) => (...args) => marks.push([kind, ...args]) }));
  for (b.age = 0; b.age < attack.announces; b.age += step) {
    b.share = b.announce = b.age / attack.announces;
    look();
  }
  const early = b.struck.length + b.shots.length;
  b.state = 'attacking';
  for (b.age = 0; b.age < attack.lasts; b.age += step) {
    b.share = Math.min(1, (b.age + step) / attack.lasts);
    look();
    attack.during?.(b, step, her);
  }
  b.share = 1;
  attack.end?.(b, her);
  b.state = 'roaming';
  return { early, marks };
}
