// Odran, the old lion king: the boss, after the trials of the wolf and the fox. Two forms: the King with shield and
// sun staff, and at half his life the Lion, who fights with his paws while his mane shines.
import * as THREE from 'three';
import { ahead, arenaOf, hidden, hits, inFan, leap, once, onFloor, shove, stillOn } from './beast-rules.js';
import { HESK } from './beast-wolf.js';
import { SORREL } from './beast-fox.js';
import { createFighter } from './beast-fights.js';
import { entrance, lastRoar, ROAR_LASTS } from './beast-scenes.js';
import { loadBeast } from './beast-shape.js';

const SWEEP = { far: 4.6, half: 1.75 };
const WAVE_FAR = 15;
const ROAR = { far: 14, half: 0.55, push: 6 };
const PAWS = { far: 3.4, half: 0.9, step: 3.2 };
const LEAP = { reach: 4, high: 4.5 };
export const CIRCLES = { count: 5, out: 5, r: 2.2 };
const { PI, sin, cos } = Math;

export const ODRAN = {
  id: 'beast-people', name: 'Odran, the Lion King',
  life: 3400, // so that the fight takes two to four minutes, see tests/lion.test.js
  forms: [
    { from: 1, order: ['sweep', 'ring', 'roar', 'sweep', 'ring'], rests: 1.5 },
    { from: 0.5, order: ['paws', 'leap', 'circles', 'paws', 'roar'], rests: 1.3, words: 'Good. Now meet the lion.' },
  ],
  attacks: {
    sweep: {
      announces: 1.1, lasts: 0.55, life: 22,
      begin(b, her) { b.face(1, her.feet, 9); stillOn(b); },
      warn(b, marks) { marks.cone(b.at, b.facing, SWEEP.far, SWEEP.half, b.announce); },
      during(b, dt, her) { if (once(b, 0.45) && inFan(b, her.feet, SWEEP.far, SWEEP.half)) hits(b, her.feet); },
    },
    ring: {
      announces: 1.4, lasts: 0.4, life: 18,
      begin: stillOn,
      warn(b, marks) { marks.circle(b.at, 2.4, b.announce); },
      during(b) { if (once(b, 0.5)) b.wave(b.at, { far: WAVE_FAR, life: this.life }); },
    },
    roar: {
      announces: 1.5, lasts: 0.9, life: 16,
      begin(b, her) { b.face(1, her.feet, 9); stillOn(b); },
      warn(b, marks) { marks.cone(b.at, b.facing, ROAR.far, ROAR.half, b.announce); },
      during(b, dt, her) {
        if (!once(b, 0.25)) return;
        b.tell('roar', { at: b.at, facing: b.facing, far: ROAR.far });
        if (!inFan(b, her.feet, ROAR.far, ROAR.half) || hidden(b, b.at, her.feet)) return;
        if (hits(b, her.feet) !== 'missed') shove.begin(b.data, b.at, her.feet, ROAR.push, b.arena);
      },
    },
    // three blows of his paws, each nearer
    paws: {
      announces: 1, lasts: 0.45, life: 15, times: 3, open: 2,
      begin(b, her) { b.face(1, her.feet, 9); stillOn(b); },
      warn(b, marks) { marks.cone(b.at, b.facing, PAWS.far, PAWS.half, b.announce); },
      during(b, dt, her) {
        if (b.flat(b.at, her.feet) > 1.8) b.at.addScaledVector(ahead(b.facing), (PAWS.step / this.lasts) * dt);
        b.keepIn();
        if (once(b, 0.6) && inFan(b, her.feet, PAWS.far, PAWS.half)) hits(b, her.feet);
      },
    },
    // a shadow grows on the floor where he will come down
    leap: {
      announces: 1.8, lasts: 0.95, life: 28,
      begin(b, her) {
        b.data.from = b.at.clone();
        b.data.target = b.keepIn(her.feet.clone());
        stillOn(b);
      },
      warn(b, marks) { marks.circle(b.data.target, LEAP.reach, b.announce); },
      during(b, dt, her) {
        leap(b, LEAP.high);
        if (!once(b, 0.85)) return;
        b.tell('lands', { at: b.data.target });
        if (onFloor(b, her.feet) && b.flat(b.data.target, her.feet) < LEAP.reach) hits(b, her.feet);
      },
      end(b) { b.data.up = 0; },
    },
    // five circles of sunlight draw themselves; between them is room
    circles: {
      announces: 1.6, lasts: 0.55, life: 26,
      begin(b, her) {
        const turn = b.random() * PI * 2;
        b.data.circles = Array.from({ length: CIRCLES.count }, (_, i) => {
          const a = turn + (i / (CIRCLES.count - 1)) * PI * 2;
          const far = i === CIRCLES.count - 1 ? 0 : CIRCLES.out;
          const x = her.feet.x + sin(a) * far;
          const z = her.feet.z + cos(a) * far;
          return new THREE.Vector3(x, b.floorAt(x, z), z);
        });
        stillOn(b);
      },
      warn(b, marks) { for (const at of b.data.circles) marks.circle(at, CIRCLES.r, b.announce); },
      during(b, dt, her) {
        if (!once(b, 0.3)) return;
        for (const at of b.data.circles) b.tell('sunlight', { at, r: CIRCLES.r });
        if (onFloor(b, her.feet) && b.data.circles.some((at) => b.flat(at, her.feet) < CIRCLES.r)) hits(b, her.feet);
      },
    },
  },
  answers: {
    fireball: { does: 'his sash is singed, and he beats it out', life: 45, stuns: 0.3, burns: 2 },
    lightning: { does: 'it runs through the bronze, and he stands stiff', life: 55, stuns: 0.9, tears: 0.25 },
    telekinesis: { does: 'shield and plates are torn at', life: 30, stuns: 0.3, tears: 0.55 },
    storm: { does: 'he leans into it and walks slowly', life: 9, each: true, slows: 0.4 },
    heal: { does: 'the old king closes his eyes a moment', life: 0, calms: 2 },
    slash: { does: 'it cuts into the bronze', life: 65, stuns: 0.3, tears: 0.6 },
    ice: { does: 'his feet are held, and the next hit is worse', life: 20, freezes: 1.8 },
    hole: { does: 'it pulls at plates and mane and drags him a step', life: 16, each: true, drags: 1.5, tears: 0.12 },
    ball: { does: 'he slides back on his heels', life: 90, stuns: 1.2, drags: 2.5, tears: 0.5 },
    flame: { does: 'dark fire clings to the bronze', life: 100, stuns: 0.8, burns: 3, tears: 0.7 },
  },
  breaks: ['shield', 'bronze'],
  move(b, dt, her) {
    const pace = b.form === 1 ? 2.4 : 6;
    b.walk(dt, her.feet, b.form === 1 ? 3.6 : 3, pace);
    b.face(dt, her.feet, b.form === 1 ? 1.6 : 4);
  },
  load: loadBeast,
  shape: (scene, file) => createFighter(scene, file, 'odran'),
  arena: arenaOf('court'),
  high: 1.9, wide: 2.2, reach: 12,
  entrance: { long: 8, again: 2.2, lines: ['Sit, child. First you drink: you are our guest.', 'Now. Stand before me.'], at: entrance },
  ending: { kind: 'own', long: ROAR_LASTS, words: 'You stood.', lives: true, at: lastRoar },
  before: [HESK, SORREL],
  reward: { id: 'prides-call', name: "The Pride's Call", about: 'When she is nearly beaten, a friend springs in to help. Once in each great fight.' },
};
