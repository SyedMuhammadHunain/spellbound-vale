// The stone crawler: a flat boulder on six short legs. It rattles, then rolls at her; a leap aside and it goes past.
import { part, registerKind } from './groups.js';

const ROLLS = 12; // metres a second
const STONE = '#8d8c82';
const DARK = '#66675f';
const LEGS = [-1, 1].flatMap((side) => [-0.55, 0, 0.55].map((z, i) => ({ name: `leg${side < 0 ? 'L' : 'R'}${i}`, side, z, i })));

const answer = (does, life, more = {}) => ({ does, life, breaks: 1, ...more });

export const CRAWLER = {
  id: 'stone-giant-crawler',
  life: 80, pace: 3.4, near: 4, wide: 1, from: 9, half: 0.6,
  attacks: {
    roll: {
      announces: 0.9, lasts: 0.8, rests: 1.6, waits: [0.8, 2], life: 14, range: [0, 9],
      begin(creature, her) {
        const dx = her.feet.x - creature.position.x;
        const dz = her.feet.z - creature.position.z;
        const far = Math.hypot(dx, dz) || 1;
        creature.way = { x: dx / far, z: dz / far }; // fixed now, so that she can leap aside
        creature.hasStruck = false;
      },
      during(creature, dt, her, tools) {
        tools.move(creature.way.x * ROLLS * dt, creature.way.z * ROLLS * dt);
        if (!creature.hasStruck && tools.strike({ at: creature.position, reach: 1.4, life: 14 }) !== 'missed') creature.hasStruck = true;
      },
    },
  },
  answers: {
    fireball: answer('the moss on it burns', 26, { burns: 3, stuns: 0.4 }),
    lightning: answer('it splits', 34, { stuns: 0.8, breaks: 2 }),
    telekinesis: answer('it is lifted and thrown', 0, { lifts: true, breaks: 0 }),
    storm: answer('it is blown on its back', 14, { each: true, drags: 6 }),
    heal: answer('it grows moss, and goes to sleep', 0, { calms: 6, breaks: 0 }),
    slash: answer('it is cut in two', 70, { stuns: 0.6, breaks: 3 }),
    ice: answer('frozen as it stands, and brittle', 4, { freezes: 5, breaks: 0 }),
    hole: answer('dragged over the ground stone by stone', 34, { each: true, drags: 8, breaks: 3 }),
    ball: answer('nothing is left where it went through', 90, { stuns: 0.6, breaks: 4 }),
    flame: answer('the black fire cracks it apart', 56, { burns: 6, stuns: 0.5, breaks: 3 }),
  },
  shape: {
    bones: Object.fromEntries([['body', [null, 0, 0.6, 0]], ...LEGS.map(({ name, side, z }) => [name, ['body', side * 0.75, -0.15, z]])]),
    parts: [
      part('body', 'box', [0, 0.05, 0], [0, 0, 0], [1.5, 0.55, 1.7], STONE, { core: true }),
      part('body', 'box', [0.1, 0.38, 0.15], [0, 0.5, 0.1], [1, 0.3, 1.1], DARK),
      part('body', 'box', [-0.2, 0.34, -0.45], [0.15, -0.4, 0], [0.6, 0.26, 0.6], STONE),
      part('body', 'glow-slit', [-0.28, 0.02, -0.87], [0, 0, 0], [0.16, 0.08, 0.05], '#ffb23c', { glow: 'eye' }),
      part('body', 'glow-slit', [0.28, 0.02, -0.87], [0, 0, 0], [0.16, 0.08, 0.05], '#ffb23c', { glow: 'eye' }),
      ...LEGS.map(({ name, side }) => part(name, 'box', [side * 0.12, -0.2, 0], [0, 0, side * 0.5], [0.24, 0.5, 0.24], DARK)),
    ],
    pose(creature, { set, time, speed }) {
      const rattle = creature.announce > 0 ? Math.sin(time * 42) * 0.13 * creature.announce : 0;
      set('body', 0, rattle, rattle * 0.6);
      for (const { name, side, i } of LEGS) set(name, Math.sin(time * 11 + i * 2.1 + side) * 0.6 * Math.min(1, speed), 0, rattle * side * 3);
    },
    eyes: ['#ffb23c', '#ff5a3a'],
  },
};

let isKnown = false;
export function knowCrawlers() {
  if (!isKnown) registerKind(CRAWLER);
  isKnown = true;
}
