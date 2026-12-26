// The trial of the fox: Sorrel, never near, with lanterns and tricks. Only the true one throws a shadow and moves his
// tail; a hit on a false image bursts it into leaves.
import * as THREE from 'three';
import { arenaOf, hits, once, onFloor, stillOn } from './beast-rules.js';
import { createFighter } from './beast-fights.js';
import { loadBeast } from './beast-shape.js';
import { KINDS } from './creatures.js';

export const IMAGES = 3;
const STANDS = 8; // metres from the middle where he and his images stand
const KEEPS = 9; // metres from her
const SHOWN = 3; // seconds that fire lights up which one is real
const FIRE = { parts: 8, safe: 1 };
const { PI, sin, cos, atan2 } = Math;

// Four places round the floor, turned by chance
function places(b) {
  const turn = b.random() * PI * 2;
  return Array.from({ length: IMAGES + 1 }, (_, i) => {
    const a = turn + (i / (IMAGES + 1)) * PI * 2;
    const x = b.arena.middle.x + sin(a) * STANDS;
    const z = b.arena.middle.z + cos(a) * STANDS;
    return new THREE.Vector3(x, b.floorAt(x, z), z);
  });
}
export const imagesOf = (b) => b.hazards.filter((hazard) => hazard.isImage);
function image(at) {
  return {
    isImage: true, at, r: 1.3, isGone: false,
    hit(spell, hazard, b) {
      if (hazard.isGone) return;
      hazard.isGone = true;
      b.tell('leaves', { at: hazard.at });
    },
    update: () => false,
  };
}
const sweepGone = (b) => { b.hazards = b.hazards.filter((hazard) => !hazard.isGone); };
const throwFrom = (b, at, her) => {
  const from = at.clone().setY(at.y + 1.5);
  const way = her.feet.clone().setY(her.feet.y + 0.8).sub(from).setLength(9);
  b.shoot({ at: from, velocity: way, life: 14, color: '#ffb85a', size: 0.3 });
};

export const SORREL = {
  id: 'sorrel', name: 'Sorrel of the Foxes',
  life: KINDS.wolf.life * 5,
  forms: [{ from: 1, order: ['images', 'change', 'false-fire', 'change'], rests: 1.6 }],
  attacks: {
    // three false images; the lanterns swell, and all four throw lights
    images: {
      announces: 1.2, lasts: 0.5, life: 14,
      begin(b) {
        sweepGone(b);
        b.hazards = b.hazards.filter((hazard) => !hazard.isImage);
        const spots = places(b);
        b.at.copy(spots[0]);
        for (const at of spots.slice(1)) b.add(image(at));
        stillOn(b);
      },
      warn(b, marks) {
        for (const at of [b.at, ...imagesOf(b).map((one) => one.at)]) marks.ball({ x: at.x, y: at.y + 1.6, z: at.z }, 0.3 + 0.4 * b.announce, b.announce);
      },
      during(b, dt, her) {
        sweepGone(b);
        if (!once(b, 0.3)) return;
        for (const at of [b.at, ...imagesOf(b).map((one) => one.at)]) throwFrom(b, at, her);
      },
    },
    // a puff of leaves, and he stands somewhere else: with an image, they change places
    change: {
      announces: 0.8, lasts: 0.3, life: 0,
      begin: stillOn,
      warn(b, marks) { marks.circle(b.at, 1.2, b.announce); },
      during(b) {
        sweepGone(b);
        if (!once(b, 0.2)) return;
        b.tell('leaves', { at: b.at.clone() });
        const images = imagesOf(b);
        if (images.length > 0) {
          const other = images[Math.floor(b.random() * images.length)];
          const was = b.at.clone();
          b.at.copy(other.at);
          other.at.copy(was);
        } else b.at.copy(places(b)[0]);
        b.tell('leaves', { at: b.at.clone() });
      },
    },
    // the screens turn, and the floor burns with false fire, all but one gap
    'false-fire': {
      announces: 1.5, lasts: 0.6, life: 34,
      begin(b) {
        b.data.gap = b.random() * PI * 2;
        stillOn(b);
      },
      warn(b, marks) {
        const half = PI / FIRE.parts;
        for (let i = FIRE.safe; i < FIRE.parts; i++) {
          const facing = b.data.gap + i * half * 2;
          marks.cone(b.arena.middle, facing, b.arena.radius, half, b.announce);
        }
      },
      during(b, dt, her) {
        if (!once(b, 0.4) || !onFloor(b, her.feet)) return;
        const { middle, radius } = b.arena;
        if (b.flat(middle, her.feet) > radius) return;
        const turn = atan2(middle.x - her.feet.x, middle.z - her.feet.z) - b.data.gap; // as facing is counted
        if (Math.abs(atan2(sin(turn), cos(turn))) > (PI / FIRE.parts) * FIRE.safe) hits(b, her.feet);
      },
    },
  },
  answers: {
    fireball: { does: 'the light shows which one is real', life: 34, stuns: 0.3 },
    lightning: { does: 'his lanterns burst, and he reels', life: 40, stuns: 0.9 },
    telekinesis: { does: 'he is pulled off his feet by his sleeve', life: 30, stuns: 0.6 },
    storm: { does: 'his images are blown away like leaves', life: 9, each: true, slows: 0.5 },
    heal: { does: 'he bows to it and waits a moment', life: 0, calms: 2 },
    slash: { does: 'a long sleeve is cut', life: 40, stuns: 0.4 },
    ice: { does: 'his feet are held, and the next hit is worse', life: 12, freezes: 1.8 },
    hole: { does: 'his robe is drawn in, and he with it', life: 12, each: true, drags: 2 },
    ball: { does: 'he tumbles back', life: 56, stuns: 1, drags: 2 },
    flame: { does: 'black fire sits on his lantern light', life: 54, stuns: 0.6, burns: 2 },
  },
  onHit(b, spell) {
    if (spell === 'fireball') b.data.shown = SHOWN;
    if (spell === 'storm') {
      for (const one of imagesOf(b)) one.hit('storm', one, b);
      sweepGone(b);
    }
  },
  always(b, dt) {
    b.data.shown = Math.max(0, (b.data.shown ?? 0) - dt);
    if (b.hazards.some((hazard) => hazard.isGone)) sweepGone(b);
  },
  // away from her
  move(b, dt, her) {
    if (b.flat(b.at, her.feet) < KEEPS) {
      const to = b.at.clone().sub(her.feet).setY(0).setLength(KEEPS).add(her.feet);
      b.walk(dt, b.keepIn(to), 0, 6);
    } else b.walk(dt, b.at.clone(), 0, 0);
    b.face(dt, her.feet, 4);
  },
  load: loadBeast,
  shape: (scene, file) => createFighter(scene, file, 'sorrel'),
  arena: arenaOf('grove'),
  high: 1.3, wide: 1.6,
  entrance: { long: 4, again: 1.6, lines: ['Now find me, little witch.'] },
  ending: { kind: 'kneels', words: 'You stood.', lives: true },
};
