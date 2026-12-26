// The trial of the wolf: Hesk, close and fast, with a staff that has no point. Nobody dies: who is beaten kneels.
import { ahead, arenaOf, hits, inFan, leap, once, onFloor, shove, stillOn } from './beast-rules.js';
import { createFighter } from './beast-fights.js';
import { loadBeast } from './beast-shape.js';
import { KINDS } from './creatures.js';

const SWING = { far: 2.9, half: 0.95, step: 1.1 };
const SPRING = { reach: 2.1, high: 2.4 };
const HOWL = { far: 6.5, push: 5 };
const CIRCLES = { keep: 3.2, pace: 5.5, turn: 0.7 };

export const HESK = {
  id: 'hesk', name: 'Hesk of the Wolves',
  life: KINDS.wolf.life * 6,
  forms: [{ from: 1, order: ['swings', 'spring', 'swings', 'howl'], rests: 1.4 }],
  attacks: {
    // two swings, the staff drawn back before each
    swings: {
      announces: 0.9, lasts: 0.45, life: 14, times: 2,
      begin(b, her) { b.face(1, her.feet, 9); stillOn(b); },
      warn(b, marks) { marks.cone(b.at, b.facing, SWING.far, SWING.half, b.announce); },
      during(b, dt) {
        b.at.addScaledVector(ahead(b.facing), (SWING.step / this.lasts) * dt);
        b.keepIn();
      },
      end(b, her) { if (inFan(b, her.feet, SWING.far, SWING.half)) hits(b, her.feet); stillOn(b); },
    },
    // she crouches, ears flat, and springs where the girl stands; after it she is open
    spring: {
      announces: 1, lasts: 0.7, life: 18, open: 2,
      begin(b, her) {
        b.data.from = b.at.clone();
        b.data.target = b.keepIn(her.feet.clone());
        stillOn(b);
      },
      warn(b, marks) { marks.circle(b.data.target, SPRING.reach, b.announce); },
      during(b, dt, her) {
        leap(b, SPRING.high);
        if (once(b, 0.85) && onFloor(b, her.feet) && b.flat(b.data.target, her.feet) < SPRING.reach) hits(b, her.feet);
      },
      end(b) { b.data.up = 0; },
    },
    // head up, and a howl that throws her back
    howl: {
      announces: 1.2, lasts: 0.6, life: 10,
      begin: stillOn,
      warn(b, marks) { marks.circle(b.at, HOWL.far, b.announce); },
      during(b, dt, her) {
        if (!once(b, 0.3) || !onFloor(b, her.feet) || b.flat(b.at, her.feet) > HOWL.far) return;
        if (hits(b, her.feet) !== 'missed') shove.begin(b.data, b.at, her.feet, HOWL.push, b.arena);
      },
    },
  },
  answers: {
    fireball: { does: 'her coat smokes, and she beats it out', life: 40, stuns: 0.4, burns: 1.5 },
    lightning: { does: 'it runs down her staff, and she stands stiff', life: 46, stuns: 0.9 },
    telekinesis: { does: 'the staff is tugged out of line', life: 30, stuns: 0.6 },
    storm: { does: 'she plants her feet and comes on slowly', life: 9, each: true, slows: 0.4 },
    heal: { does: 'she sits and gets her breath', life: 0, calms: 2.5 },
    slash: { does: 'her guard is beaten aside', life: 44, stuns: 0.4 },
    ice: { does: 'her feet are held fast, and the next hit is worse', life: 14, freezes: 2 },
    hole: { does: 'it drags her off her line', life: 14, each: true, drags: 2 },
    ball: { does: 'she slides back on her heels', life: 62, stuns: 1, drags: 2.5 },
    flame: { does: 'the black fire clings to her staff', life: 60, stuns: 0.6, burns: 2 },
  },
  // round her, close
  move(b, dt, her) {
    b.data.round = (b.data.round ?? 0) + dt * CIRCLES.turn;
    const to = her.feet.clone();
    to.x += Math.sin(b.data.round) * CIRCLES.keep;
    to.z += Math.cos(b.data.round) * CIRCLES.keep;
    b.walk(dt, to, 0, CIRCLES.pace);
    b.face(dt, her.feet, 6);
  },
  load: loadBeast,
  shape: (scene, file) => createFighter(scene, file, 'hesk'),
  arena: arenaOf('camp'),
  high: 1.3, wide: 1.6,
  entrance: { long: 4, again: 1.6, lines: ['By our law, stand before me.'] },
  ending: { kind: 'kneels', words: 'You stood.', lives: true },
};
