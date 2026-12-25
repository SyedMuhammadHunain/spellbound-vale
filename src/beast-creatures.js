// The two wild things of the southern hills, each one plain object for registerKind of groups.js (region kit):
// the stone ram, which paws the ground and charges, and the dust whirler, a spin of dry grass and pebbles.
const { PI, sin, cos, max, min } = Math;

// As part() of creature-shapes.js: the bone it hangs on, its shape, where, how turned, how large, its colour
const part = (bone, shape, at, turn, size, color, more = {}) => ({ bone, shape, at, turn, size: Array.isArray(size) ? size : [size, size, size], color, limb: bone, ...more });
const SIDES = [1, -1];
const STONE = ['#a79b8c', '#948979', '#b5a999', '#877d70'];
const HORN = '#e8d3a0';
const MOSS = '#8fa565';
const stone = { matter: 'stone' };
const straw = { burns: true, dry: true, leaf: true };

const CHARGE = { pace: 13, reach: 1.3, ahead: 0.8, stuck: 2.4, life: 18 };

// A horn that curls back and round, block by block
const horn = (s) => Array.from({ length: 7 }, (_, i) => {
  const a = -0.5 + i * 0.72;
  const r = 0.3 - i * 0.012;
  const size = 0.2 - i * 0.019;
  return part('head', 'box', [s * (0.24 + i * 0.022), 0.08 + cos(a) * r, 0.06 + sin(a) * r], [a, 0, 0], [size, size, 0.23 - i * 0.012], HORN, { ...stone, core: i < 2 });
});

export const RAM = {
  id: 'stone-ram',
  life: 110, pace: 3.4, near: 7, wide: 0.9, from: 14, half: 0.8, turn: 2.2, round: 0.5,
  attacks: {
    // it paws the ground for a second, then runs straight ahead; into a post or a rock, and it sticks
    charge: {
      announces: 1, lasts: 0.9, rests: 1.6, waits: [1.2, 3], life: CHARGE.life, range: [3, 14],
      begin(creature) { creature.hasRammed = false; },
      during(creature, dt, her, { strike, move }) {
        const [dx, dz] = [-sin(creature.facing), -cos(creature.facing)];
        const { x, z } = creature.at;
        const step = CHARGE.pace * dt;
        move(dx * step, dz * step);
        // it has not come as far as it wanted: something stands there
        if (creature.age > 0.1 && (creature.at.x - x) * dx + (creature.at.z - z) * dz < step * 0.45) {
          creature.go('stunned', CHARGE.stuck);
          return;
        }
        if (creature.hasRammed) return;
        const at = creature.at.clone();
        at.x += dx * CHARGE.ahead;
        at.z += dz * CHARGE.ahead;
        if (strike({ at, reach: CHARGE.reach, life: CHARGE.life }) !== 'missed') creature.hasRammed = true;
      },
    },
  },
  answers: {
    fireball: { does: 'the moss on its back burns', life: 16, burns: 2, breaks: 1 },
    lightning: { does: 'a stone splits off its shoulder', life: 30, stuns: 0.9, breaks: 3 },
    telekinesis: { does: 'it is lifted, kicking, and dropped', life: 4, lifts: true, breaks: 0 },
    storm: { does: 'it leans into the wind and cannot run', life: 7, each: true, drags: 2, breaks: 1 },
    heal: { does: 'it lies down among flowers and chews', life: 0, calms: 4, breaks: 0 },
    slash: { does: 'a horn or a leg is cut off', life: 36, stuns: 0.5, breaks: 4 },
    ice: { does: 'frozen in its stride, and brittle', life: 6, freezes: 4, breaks: 0 },
    hole: { does: 'it goes stone by stone', life: 22, each: true, drags: 5, breaks: 5 },
    ball: { does: 'a round hole right through it', life: 80, stuns: 1, breaks: 5 },
    flame: { does: 'black fire eats into its cracks', life: 52, burns: 6, stuns: 0.8, breaks: 5 },
  },
  shape: {
    bones: {
      body: [null, 0, 0.82, 0.1], chest: ['body', 0, 0.06, -0.36], head: ['chest', 0, 0.24, -0.4],
      legFR: ['chest', 0.27, -0.14, -0.08], legFL: ['chest', -0.27, -0.14, -0.08], legHR: ['body', 0.24, -0.1, 0.26], legHL: ['body', -0.24, -0.1, 0.26],
    },
    parts: [
      part('body', 'box', [0, 0, 0.12], [0.06, 0, 0], [0.62, 0.55, 0.62], STONE[0], { ...stone, core: true, body: true }),
      part('body', 'box', [0, 0.14, 0.34], [-0.25, 0, 0], [0.48, 0.38, 0.4], STONE[1], stone),
      part('body', 'box', [0, 0.14, 0.56], [-0.7, 0, 0], [0.14, 0.26, 0.14], STONE[2], stone),
      part('chest', 'box', [0, 0.06, 0], [-0.12, 0, 0], [0.78, 0.7, 0.62], STONE[2], { ...stone, core: true, body: true }),
      part('chest', 'box', [0, 0.45, 0.02], [0.1, 0.3, 0], [0.5, 0.16, 0.46], MOSS, { ...straw, limb: 'moss' }),
      ...[0, 1, 2, 3].map((i) => part('chest', 'box', [(i % 2 ? -1 : 1) * 0.3, 0.24 - i * 0.05, -0.2 + i * 0.13], [i, i * 0.7, 0.4], 0.24, STONE[(i + 1) % 4], stone)),
      part('head', 'box', [0, 0, -0.08], [-0.25, 0, 0], [0.42, 0.4, 0.4], STONE[0], { ...stone, core: true }),
      part('head', 'box', [0, -0.1, -0.33], [-0.3, 0, 0], [0.27, 0.25, 0.28], STONE[3], { ...stone, core: true }),
      part('head', 'box', [0, 0.17, -0.2], [-0.2, 0, 0], [0.48, 0.13, 0.22], STONE[1], stone),
      ...SIDES.flatMap((s) => [...horn(s), part('head', 'box', [s * 0.14, 0.06, -0.3], [-0.25, 0, 0], [0.09, 0.055, 0.04], '#ffd04a', { glow: 'eye', core: true })]),
      ...['legFR', 'legFL', 'legHR', 'legHL'].flatMap((bone, i) => [
        part(bone, 'box', [0, -0.18, 0], [0, 0, 0], [0.22, 0.4, 0.25], STONE[i], stone),
        part(bone, 'box', [0, -0.49, -0.02], [0, 0, 0], [0.16, 0.28, 0.18], STONE[(i + 2) % 4], stone),
        part(bone, 'box', [0, -0.68, -0.05], [0, 0, 0], [0.2, 0.12, 0.24], '#4f4942', stone),
      ]),
    ],
    pose(creature, { set, time, speed }) {
      const { state, share } = creature;
      let head = sin(time * 1.4) * 0.05;
      let paw = 0;
      if (state === 'announcing') {
        head = -0.6 * min(1, share * 2);
        paw = max(0, sin(share * PI * 6)) * 0.9;
      } else if (state === 'attacking') head = -0.7;
      else if (state === 'stunned') head = -0.25 + 0.2 * sin(time * 12);
      else if (state === 'calm') head = -0.35;
      const run = state === 'attacking' ? sin(time * 22) * 0.9 : sin(time * 9) * min(1, speed / 3) * 0.6;
      set('head', head, 0, 0);
      set('legFR', paw || run, 0, 0);
      set('legFL', paw ? 0 : -run, 0, 0);
      set('legHR', -run, 0, 0);
      set('legHL', run, 0, 0);
    },
    eyes: ['#ffd04a', '#ff6a2a'],
  },
};

const DART = { pace: 10, reach: 1.1, life: 14 };
const GRASS = ['#d9b96a', '#c8a657', '#e8cf8a', '#b58f4a'];
// bone, how high on it, how wide, how many, how long
const LAYERS = [['low', 0, 0.3, 7, 0.45], ['middle', 0, 0.55, 10, 0.55], ['high', 0, 0.78, 12, 0.6]];

export const WHIRLER = {
  id: 'dust-whirler',
  life: 70, pace: 4.2, near: 6, wide: 0.7, from: 11, half: 0.9, turn: 4, round: 0.9,
  attacks: {
    // it swells, then darts to where she stood
    dart: {
      announces: 0.9, lasts: 0.55, rests: 1.3, waits: [1, 2.6], life: DART.life, range: [0, 11],
      begin(creature, her) {
        creature.dartTo = her.feet.clone();
        creature.hasStruck = false;
      },
      during(creature, dt, her, { strike, move, look }) {
        const dx = creature.dartTo.x - creature.at.x;
        const dz = creature.dartTo.z - creature.at.z;
        const far = Math.hypot(dx, dz);
        if (far > 0.1) {
          const step = min(far, DART.pace * dt);
          move((dx / far) * step, (dz / far) * step);
          look(dt, dx, dz);
        }
        if (!creature.hasStruck && strike({ at: creature.at.clone(), reach: DART.reach, life: DART.life }) !== 'missed') creature.hasStruck = true;
      },
    },
  },
  answers: {
    fireball: { does: 'the dry grass flares up', life: 24, burns: 2.5, stuns: 0.3, breaks: 5 },
    lightning: { does: 'the spin is broken for a moment', life: 30, stuns: 1.2, breaks: 5 },
    telekinesis: { does: 'it is held and shaken apart', life: 12, lifts: true, breaks: 0 },
    storm: { does: 'the greater wind unwinds it', life: 30, each: true, drags: 10, breaks: 8 },
    heal: { does: 'the dust settles, and it is grass again', life: 34, calms: 3, breaks: 2 },
    slash: { does: 'the spin is cut through', life: 26, stuns: 0.4, breaks: 6 },
    ice: { does: 'it stops dead, a bush of frost', life: 34, freezes: 4, breaks: 0 },
    hole: { does: 'swallowed wisp by wisp', life: 36, each: true, drags: 12, breaks: 9 },
    ball: { does: 'its heart is put out', life: 80, stuns: 0.5, breaks: 10 },
    flame: { does: 'it burns black as it turns', life: 46, burns: 5, stuns: 0.6, breaks: 7 },
  },
  shape: {
    bones: { core: [null, 0, 0.9, 0], low: ['core', 0, -0.55, 0], middle: ['core', 0, 0, 0], high: ['core', 0, 0.55, 0] },
    parts: [
      part('core', 'box', [0, 0, 0], [0.7, 0.7, 0], 0.28, '#ffcf6a', { glow: 'heart', core: true }),
      ...SIDES.map((s) => part('core', 'box', [s * 0.13, 0.2, -0.3], [0, 0, s * 0.35], [0.14, 0.055, 0.05], '#fff0b0', { glow: 'eye', core: true })),
      ...LAYERS.flatMap(([bone, y, radius, count, long], n) => Array.from({ length: count }, (_, i) => {
        const a = (i / count) * PI * 2 + n;
        const at = [sin(a) * radius, y + 0.14 * sin(i * 2.1), cos(a) * radius];
        // wisps of straw that lie along the spin, and now and then a pebble
        return i % 4 === 3 ? part(bone, 'box', at, [a, i, 0.5], 0.13, STONE[n], { ...stone, limb: 'dust' })
          : part(bone, 'box', at, [0.25 * sin(i), a + PI / 2, 0.35 * cos(i * 1.7)], [0.07, 0.035, long], GRASS[(i + n) % 4], { ...straw, limb: 'dust' });
      })),
    ],
    pose(creature, { set, time }) {
      const { state, share } = creature;
      const swells = state === 'announcing' ? share : state === 'attacking' ? 1 : 0;
      const spin = state === 'frozen' || state === 'calm' ? 0 : time * (6 + swells * 8);
      set('low', 0.1 * sin(spin * 0.5), spin * 1.3, 0.1);
      set('middle', -0.12 - swells * 0.25 * sin(time * 9), spin, 0.12 * cos(spin * 0.4));
      set('high', 0.16 + swells * 0.35, spin * 0.8, -0.14 - swells * 0.2);
    },
    eyes: ['#fff0b0', '#ff8a3a'],
  },
};

export const BEAST_KINDS = [RAM, WHIRLER];
