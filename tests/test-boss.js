// A boss for the tests: three forms, one attack of each sort, and a shape that is only a few unseen balls.
import * as THREE from 'three';
import { SPELL_NAMES } from '../src/boss.js';
import { createPiece } from '../src/debris.js';

export const answers = (more = {}) => Object.fromEntries(SPELL_NAMES.map((spell) => [spell, { does: 'it hurts him', life: 40, each: spell === 'storm' || spell === 'hole', ...more[spell] }]));

function shape() {
  const piece = (y) => Object.assign(createPiece({ shape: 'glow-ball', position: new THREE.Vector3(0, y, 0), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } }), { radius: 1.2, worn: true });
  const pieces = [piece(1), piece(2.5), piece(3.5)];
  const parts = [{ group: 'crown', piece: pieces[2], isWorn: true }];
  const made = {
    pieces, parts, isVisible: true, isDisposed: false, ending: null,
    breakOff(group) { for (const part of parts) if (part.group === group) part.isWorn = false; },
    jointAt(name, out) { return out.copy(pieces[1].position); },
    update(dt, b) {
      pieces.forEach((p, i) => p.position.set(b.at.x, b.at.y + 1 + i * 1.5, b.at.z));
      parts[0].piece.position.set(b.at.x, b.at.y + 3.5, b.at.z);
      made.ending = b.ending;
    },
    dispose() { made.isDisposed = true; },
  };
  return made;
}

export function testBoss(more = {}) {
  return {
    id: 'test', name: 'The Test Boss', life: 1500,
    forms: [
      { from: 1, order: ['slam', 'throw'], rests: 1 },
      { from: 0.66, order: ['ring', 'slam'], rests: 1 },
      { from: 0.33, order: [['slam', 'throw'], 'ring'], rests: 0.8 },
    ],
    attacks: {
      slam: {
        announces: 1.2, lasts: 0.4, life: 20,
        begin(b, her) { b.data.spot = her.feet.clone(); b.data.hit = false; },
        warn(b, marks) { marks.circle(b.data.spot, 3, b.announce); },
        during(b) {
          if (b.data.hit || b.share < 0.5) return;
          b.data.hit = true;
          b.strike({ at: b.data.spot, reach: 3 });
        },
      },
      throw: {
        announces: 1, lasts: 0.2, life: 9,
        warn(b, marks) { marks.circle(b.at, 1, b.announce); },
        end(b, her) {
          const at = b.at.clone().setY(b.at.y + 2);
          b.shoot({ at, velocity: her.feet.clone().setY(her.feet.y + 0.8).sub(at).setLength(14), life: 9 });
        },
      },
      ring: {
        announces: 1.4, lasts: 0.5, life: 16,
        warn(b, marks) { marks.ring(b.at, 3); },
        end(b) { b.wave(b.at, { far: 18, life: 16 }); },
      },
    },
    answers: answers(),
    breaks: ['crown'],
    move(b, dt, her) { b.face(dt, her.feet, 2); b.walk(dt, her.feet, 8, 3); },
    shape,
    arena: { middle: { x: 0, y: 0, z: 0 }, radius: 18, endsAt: 30, endsAbove: 20 },
    entrance: { long: 6, again: 2, lines: ['Who is there?', 'Come.'] },
    ending: { kind: 'bursts', words: 'So it ends.' },
    reward: { id: 'gift', name: 'A gift', about: 'For the test.' },
    ...more,
  };
}
