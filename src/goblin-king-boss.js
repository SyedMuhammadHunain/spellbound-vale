// King Gobbo the Magnificent in the kit's form of a boss (see boss.js): his two forms, what each spell does to him,
// his yard, his entrance and his end. Attacks: goblin-king.js, body and machines: goblin-king-shape.js,
// scenes: goblin-king-scenes.js. The town gives the scenes what they need (goblin-content.js).
import { ATTACKS, wheelsGone } from './goblin-king.js';
import { createFinale, END, entrancePose, stage, WORDS } from './goblin-king-scenes.js';
import { createKingShape, TORN } from './goblin-king-shape.js';
import { MIDDLE, YARD } from './goblin-places.js';

const PACE = [2.4, 3.8]; // metres a second, on wheels and on stilts
const KEEPS = [7.5, 5]; // metres from her
const MOURNS = 3; // seconds, for his mirror
const STUCK_WHEEL = 0.8; // of the pace, for each wheel that is gone

export const BOSS = {
  id: 'goblin-king',
  name: 'King Gobbo the Magnificent',
  life: 4680,
  forms: [
    { from: 1, order: ['cabbages', 'charge', 'porridge', 'brave'], rests: 1.6 },
    { from: 0.5, order: ['stomp', 'junk', 'brave', 'stomp', 'junk'], rests: 1.3, changes: 4.2, words: 'My Contraption! Nail me higher, my brave ones!' },
  ],
  attacks: ATTACKS,
  answers: {
    fireball: { does: 'his curtain cloak catches fire, and he beats it out', life: 70, stuns: 0.6, burns: 3, tears: 0.5 },
    lightning: { does: 'it jumps through all the metal, and the wheels lock', life: 80, stuns: 1.5, tears: 0.5 },
    telekinesis: { does: 'he cannot be lifted, but a piece is pulled off', life: 55, stuns: 0.4, tears: 1 },
    storm: { does: 'rag and tin fly off, and the machine rocks', life: 14, each: true, slows: 0.4, tears: 0.2 },
    heal: { does: 'his bald head grows one curl, and he has to admire it', life: 40, calms: 2, tears: 0 },
    slash: { does: 'it cuts a wheel, the catapult or a stilt', life: 90, stuns: 0.5, tears: 1 },
    ice: { does: 'wheels and stilts freeze, and the next hit breaks them', life: 30, freezes: 2, tears: 0 },
    hole: { does: 'it strips the scrap piece by piece', life: 22, each: true, drags: 1.5, tears: 0.3 },
    ball: { does: 'a round hole right through the machine', life: 130, stuns: 1, tears: 2 },
    flame: { does: 'the black fire eats through his scrap', life: 170, stuns: 0.8, burns: 4, tears: 2 },
  },
  breaks: TORN,
  lose(b, group) {
    if (group === 'mirror') {
      b.stun(MOURNS);
      b.say('My mirror! Who will look at me now?', 2.8);
    } else if (group === 'kettle') b.say('My porridge!', 2);
    else if (group === 'catapult') b.say('That was my best spoon!', 2);
  },
  onHit(b, spell) {
    if (spell === 'heal') b.data.curls = (b.data.curls ?? 0) + 1;
    if (spell === 'storm') b.data.rocking = 0.4;
  },
  always(b, dt) {
    for (const name of ['rocking', 'stuckFor']) if (b.data[name] > 0) b.data[name] -= dt;
  },
  move(b, dt, her) {
    if (b.data.stuckFor > 0) return; // against the wall, or in his own porridge
    const two = b.form > 1 ? 1 : 0;
    b.face(dt, her.feet, two ? 3 : 2);
    b.walk(dt, her.feet, KEEPS[two], PACE[two] * (two ? 1 : STUCK_WHEEL ** wheelsGone(b)));
  },
  shape(scene) {
    const shape = createKingShape(scene);
    shape.camera = stage.camera;
    return shape;
  },
  high: 3,
  wide: 2.6,
  arena: {
    middle: { x: MIDDLE.x + YARD.x, z: MIDDLE.z + YARD.z },
    radius: YARD.r,
    endsAt: 34,
    endsAbove: 30,
    // South of him, so that she looks at him and the camera is free; just outside the part of the yard where he
    // begins, so that after a fall he waits until she walks in
    standAt: { x: MIDDLE.x + YARD.x, y: -4, z: MIDDLE.z + YARD.z + 11.8 },
    pull: 3,
  },
  entrance: {
    long: 11,
    again: 2.4,
    lines: WORDS.titles,
    at(age, { shape, effects, isShort, b }) {
      shape.state.pose = entrancePose(age, shape, { isShort });
      if (age < 2.8 && Math.floor(age * 3) !== Math.floor((age - 0.02) * 3)) effects.puff(b.at, 2, 3, 1); // drums shake the dust
    },
  },
  ending: {
    kind: 'falls',
    words: null,
    long: END.long,
    lives: true,
    at(age, { b, shape }) {
      b.data.finale ??= createFinale(shape, b);
      const dt = Math.min(0.05, age - (b.data.finaleAt ?? age));
      b.data.finaleAt = age;
      b.data.finale.update(age, dt);
    },
  },
  reward: { id: 'goblin-market', name: 'The Goblin Market', about: 'Clatterburg opens its market to you, and Snib sells new colours.' },
};

