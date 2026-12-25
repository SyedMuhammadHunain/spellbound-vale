// What Aurelle, Goddess of the Morning, wants and does: her two forms, her six attacks and how each of the ten spells
// works on her. Only rules, in the form of a boss of SPEC-region-kit.md; nothing is drawn (goddess-magic.js does that)
// and nothing of the fight is run here: the kit announces, counts her life, learns and changes her form.
//
// b, what the kit hands in: at (her feet), up (metres over them), facing, velocity, form, age (seconds in this state),
//   share (of it that is over), own (her memory: an object), broken (a Set of the groups that have come off),
//   floorAt(x, z), arena, random(), tell(what, more), strike(blow, feet) → what came of it,
//   and, if it can: push(way) moves the witch, wake(places) wakes stone guardians, standing() how many of them stand.
// her: { feet, velocity }
import * as THREE from 'three';
import { KINDS } from './creatures.js';
import { CEILING, FLOOR, floorAt, MIDDLE, mirrorPlaces, pillarPlaces, PILLAR, placeAt, RING } from './sky-temple.js';

export const LIFE = KINDS.giant.life * 20;
export const FORMS = [{ from: 1, order: ['lance', 'wind', 'lance', 'statues', 'ring'], rests: 1.6, inARow: 1 },
  { from: 0.5, order: ['halos', 'lance', 'mornings', 'ring', 'wind', 'lance', 'statues'], rests: 1.5, inARow: 2 }];
export const LANCE = { bounces: 2, wide: 0.8, past: 6, high: 2.6 }; // high: where it leaves her staff, over her feet
export const WIND = { half: 0.75, long: 34, push: 8, after: 0.45, shade: 1.3 };
export const SHARDS = { radius: 4.2, to: 0.3, gap: 0.55, thick: 0.6, fixes: 0.7 };
export const HALOS = { pace: 11, far: 24, later: 0.7, reach: 0.7, low: 0.6, high: 0.5 };
export const MORNINGS = { out: 11, aside: 1.15, fixes: 0.75, hurtsTrue: 2.2, near: 2.6 };
export const DIMS = { seconds: 4, hurts: 1.3 };
export const FROZEN_MIRROR = 7; // seconds
const HOLE_HOLDS = 2.5; // seconds that a black hole bends the lance after it was last seen
const KEEPS = 9; // metres that she keeps from the witch
const PACE = [2.6, 4.5]; // metres a second
export const FLOATS = [0.35, 3]; // metres over the floor, at most 4

const { clamp } = THREE.MathUtils;
const way = new THREE.Vector3();
const near = new THREE.Vector3();
const segment = new THREE.Line3();
const UP = new THREE.Vector3(0, 1, 0);
const MIDDLE_OF_HER = 0.8;

// The six mirrors of the fight as the rules see them; the world says which are broken.
export const createMirrors = () => mirrorPlaces.map((m) => ({ n: m.n, at: m.glass.clone(), broken: false, frozen: 0 }));

export function createArena({ mirrors = createMirrors() } = {}) {
  return {
    middle: new THREE.Vector3(MIDDLE.x, FLOOR, MIDDLE.z), radius: RING,
    stones: pillarPlaces.map(({ x, z }) => ({ x, z, r: PILLAR.r })),
    endsAt: 34, endsAbove: CEILING - FLOOR, endsBelow: FLOOR - 40, ceiling: CEILING, floorAt,
    standAt: placeAt(0, 12),
    mirrors,
  };
}

// ---- The way of the sun lance ----
// From her staff to some mirrors, and from the last one to her. A frozen or broken mirror ends it there, a black hole too.
function lanceWay(b, her) {
  const { mirrors } = b.arena;
  const from = b.at.clone().setY(b.at.y + b.up + LANCE.high);
  const count = LANCE.bounces - (b.broken.has('staff') ? 1 : 0);
  const whole = mirrors.filter((m) => !m.broken && !m.frozen);
  const chosen = [];
  for (let i = 0; i < count && whole.length > 0; i++) chosen.push(whole.splice(Math.floor(b.random() * whole.length), 1)[0]);
  const end = her.feet.clone().setY(her.feet.y + MIDDLE_OF_HER);
  const last = chosen.at(-1)?.at ?? from;
  end.addScaledVector(way.subVectors(end, last).normalize(), LANCE.past);
  return { points: [from, ...chosen.map((m) => m.at.clone()), end], mirrors: chosen };
}

// What is left of the way now: it stops at the first mirror that has since been broken or frozen, or bends into a hole.
export function lanceNow({ points, mirrors }, hole = null) {
  const stop = mirrors.findIndex((m) => m.broken || m.frozen > 0);
  const left = stop < 0 ? points : points.slice(0, stop + 2);
  return hole ? [left[0], hole.clone()] : left;
}

// The point of a way that is nearest to a place
export function nearestOn(points, place, out = new THREE.Vector3()) {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    segment.set(points[i], points[i + 1]).closestPointToPoint(place, true, near);
    const far = near.distanceToSquared(place);
    if (far < best) {
      best = far;
      out.copy(near);
    }
  }
  return out;
}

function strikeAlong(b, points, her, life) {
  const body = way.copy(her.feet).setY(her.feet.y + MIDDLE_OF_HER);
  const at = nearestOn(points, body);
  at.y -= MIDDLE_OF_HER; // the fight measures at her feet
  return b.strike({ at, reach: LANCE.wide, life }, her.feet);
}

// Whether a column stands between her and the wind
export function isSheltered(place, ahead, stones) {
  return stones.some(({ x, z, r }) => {
    const [dx, dz] = [place.x - x, place.z - z];
    const along = dx * ahead.x + dz * ahead.z;
    return along > 0 && along < 5 && Math.abs(dx * ahead.z - dz * ahead.x) < r + WIND.shade - 0.6;
  });
}

export function isInWind(place, wind, stones) {
  const [dx, dz] = [place.x - wind.from.x, place.z - wind.from.z];
  const far = Math.hypot(dx, dz);
  const turned = Math.acos(clamp((dx * wind.ahead.x + dz * wind.ahead.z) / (far || 1), -1, 1));
  return far < WIND.long && turned < WIND.half && !isSheltered(place, wind.ahead, stones);
}

// Whether a place is in the bright gap of the ring of shards
export function isInGap(place, ring) {
  const angle = Math.atan2(place.x - ring.at.x, place.z - ring.at.z);
  return Math.abs(Math.atan2(Math.sin(angle - ring.gap), Math.cos(angle - ring.gap))) < SHARDS.gap;
}

const hole = (b) => (b.own.hole?.left > 0 ? b.own.hole.at : null);

// ---- The attacks ----
// announces, lasts: seconds; life: what it takes from the witch. begin at the announcement, warn(b, dt, her) during
// it, during(b, dt, her) while it lasts. What is to be drawn stands in b.own.
export const ATTACKS = {
  lance: {
    announces: 1.3, lasts: 0.4, life: 20,
    begin(b, her) {
      const lance = { ...lanceWay(b, her), isDone: false };
      b.own.lance = { ...lance, way: lanceNow(lance, hole(b)) };
    },
    warn(b) { b.own.lance.way = lanceNow(b.own.lance, hole(b)); },
    during(b, dt, her) {
      const { lance } = b.own;
      lance.way = lanceNow(lance, hole(b));
      if (lance.isDone) return;
      lance.isDone = strikeAlong(b, lance.way, her, ATTACKS.lance.life) !== 'missed';
    },
  },
  wind: {
    announces: 1.2, lasts: 1.8, life: 8,
    begin(b, her) {
      const ahead = way.subVectors(her.feet, b.at).setY(0).normalize().clone();
      b.own.wind = { from: b.at.clone(), ahead, blown: 0, isDone: false };
    },
    during(b, dt, her) {
      const { wind } = b.own;
      if (!isInWind(her.feet, wind, b.arena.stones)) return;
      b.push?.(way.copy(wind.ahead).multiplyScalar(WIND.push * dt));
      wind.blown += dt;
      if (wind.isDone || wind.blown < WIND.after) return;
      wind.isDone = b.strike({ at: her.feet.clone(), reach: 0.6, life: ATTACKS.wind.life }, her.feet) !== 'missed';
    },
  },
  statues: {
    announces: 1.5, lasts: 0.5, life: 0,
    can: (b) => (b.standing?.() ?? 0) === 0,
    begin(b) { b.own.statues = { places: [-1, 1].map((s) => placeAt(Math.PI + s * 0.75, 12.5)), isAwake: false }; },
    during(b) {
      if (b.own.statues.isAwake) return;
      b.own.statues.isAwake = true;
      b.wake?.(b.own.statues.places);
    },
  },
  ring: {
    announces: 1.3, lasts: 1.4, life: 18,
    begin(b, her) { b.own.ring = { at: her.feet.clone(), gap: b.random() * Math.PI * 2, r: SHARDS.radius, isDone: false }; },
    warn(b, dt, her) {
      if (b.share >= SHARDS.fixes) return; // from then on it stands still, and can be left
      b.own.ring.at.copy(her.feet);
    },
    during(b, dt, her) {
      const { ring } = b.own;
      ring.r = SHARDS.radius + (SHARDS.to - SHARDS.radius) * b.share;
      const far = Math.hypot(her.feet.x - ring.at.x, her.feet.z - ring.at.z);
      if (ring.isDone || Math.abs(far - ring.r) > SHARDS.thick || isInGap(her.feet, ring)) return;
      const at = ring.at.clone().addScaledVector(way.subVectors(her.feet, ring.at).setY(0).normalize(), ring.r).setY(her.feet.y);
      ring.isDone = b.strike({ at, reach: SHARDS.thick + 0.1, life: ATTACKS.ring.life }, her.feet) !== 'missed';
    },
  },
  halos: {
    announces: 1.6, lasts: HALOS.later + HALOS.far / HALOS.pace, life: 18, from: 2,
    begin(b) {
      b.own.halos = [{ isHigh: false, r: 1.6, isPast: false }, { isHigh: true, r: 1.1, isPast: false }];
      b.own.haloAt = b.at.clone().setY(b.floorAt(b.at.x, b.at.z));
    },
    during(b, dt, her) {
      const at = b.own.haloAt;
      for (const halo of b.own.halos) {
        const age = b.age - (halo.isHigh ? HALOS.later : 0);
        if (age <= 0) continue;
        halo.r = age * HALOS.pace;
        if (halo.isPast) continue;
        const gap = Math.hypot(her.feet.x - at.x, her.feet.z - at.z);
        if (Math.abs(gap - halo.r) > HALOS.reach) continue;
        const over = her.feet.y - b.floorAt(her.feet.x, her.feet.z);
        // Over the low one, under the high one
        if (halo.isHigh ? over < HALOS.high : over > HALOS.low) continue;
        halo.isPast = b.strike({ at: her.feet.clone(), reach: 0.5, life: ATTACKS.halos.life }, her.feet) !== 'missed';
      }
    },
  },
  mornings: {
    announces: 1.8, lasts: 0.45, life: 24, from: 2,
    begin(b, her) {
      const toHer = Math.atan2(her.feet.x - MIDDLE.x, her.feet.z - MIDDLE.z);
      const truth = Math.floor(b.random() * 3);
      const images = [-1, 0, 1].map((s) => ({ at: placeAt(toHer + Math.PI + s * MORNINGS.aside, MORNINGS.out, FLOOR + FLOATS[0]), isGone: false }));
      b.own.mornings = { images, truth, aim: her.feet.clone().setY(her.feet.y + MIDDLE_OF_HER), isDone: false };
      b.at.copy(images[truth].at).setY(FLOOR);
      b.up = FLOATS[0];
    },
    warn(b, dt, her) {
      if (b.share < MORNINGS.fixes) b.own.mornings.aim.copy(her.feet).setY(her.feet.y + MIDDLE_OF_HER);
    },
    during(b, dt, her) {
      const { mornings } = b.own;
      if (mornings.isDone) return;
      for (const image of mornings.images) {
        if (image.isGone) continue;
        if (strikeAlong(b, morningWay(image, mornings.aim), her, ATTACKS.mornings.life) === 'missed') continue;
        mornings.isDone = true;
        return;
      }
    },
  },
};
export function morningWay(image, aim) {
  const from = image.at.clone().setY(image.at.y + LANCE.high);
  return [from, aim.clone().addScaledVector(way.subVectors(aim, from).normalize(), LANCE.past)];
}

// ---- What her ten spells do ----
// life: taken at once, or in a second (each: true). stuns, freezes, calms: seconds. tears: pieces of armour.
export const ANSWERS = {
  fireball: { does: 'her mantle smoulders, and she stops to put it out', life: 45, stuns: 1.2, tears: 0.4, burns: 2 },
  lightning: { does: 'it jumps on through her mirrors and cracks them', life: 50, stuns: 0.4, tears: 0.6 },
  telekinesis: { does: 'she is too proud to be moved; it tears at her armour, or turns a mirror', life: 25, stuns: 0.2, tears: 1.2 },
  storm: { does: 'it scatters her wings, shards and halos', life: 10, each: true, slows: 0.5, tears: 0.2 },
  heal: { does: 'moved, she lowers her staff', life: 12, calms: 2, tears: 0 },
  slash: { does: 'it cuts off armour and wings', life: 62, stuns: 0.4, tears: 1.3 },
  ice: { does: 'she stiffens, and a frozen mirror sends no lance', life: 20, freezes: 1.5, tears: 0 },
  hole: { does: 'it bends her lance into itself', life: 14, each: true, tears: 0.2 },
  ball: { does: 'the heaviest blow, and the mirror behind her breaks', life: 105, stuns: 1, tears: 1.5 },
  flame: { does: 'black fire eats her light', life: 85, stuns: 0.6, tears: 1, burns: 3 },
};
export const BREAKS = ['shoulderL', 'bracers', 'shoulderR', 'collar', 'wingL', 'crown', 'wingR', 'breast', 'belt', 'staff'];

// The mirror that stands behind her, seen from a point
function mirrorBehind(b, from) {
  const ahead = way.subVectors(b.at, from).setY(0).normalize().clone();
  let best = null;
  let most = 0.9;
  for (const m of b.arena.mirrors) {
    const to = near.subVectors(m.at, b.at).setY(0);
    const along = to.lengthSq() > 0.01 ? to.normalize().dot(ahead) : 0;
    if (!m.broken && along > most) [best, most] = [m, along];
  }
  return best;
}

// Her own answer to a spell, before the kit counts its life. point: where it struck; from: where the witch stands.
// Returns how many times its life counts, and in whose place it struck.
export function onHit(b, point, spell, strength, from) {
  const { mirrors } = b.arena;
  const nearest = mirrors.filter((m) => !m.broken).sort((a, c) => a.at.distanceTo(point) - c.at.distanceTo(point))[0];
  const atMirror = nearest && nearest.at.distanceTo(point) < 4 ? nearest : null;
  if (spell === 'ice' && atMirror) atMirror.frozen = FROZEN_MIRROR;
  if (spell === 'hole') b.own.hole = { at: point.clone(), left: HOLE_HOLDS };
  if (spell === 'lightning') { // it runs on from her to the next mirror, or from a mirror to her
    const cracked = atMirror ?? mirrors.filter((m) => !m.broken).sort((a, c) => a.at.distanceTo(b.at) - c.at.distanceTo(b.at))[0];
    if (cracked) {
      cracked.broken = true;
      b.tell('mirror cracks', { mirror: cracked, from: point.clone() });
    }
  }
  if (spell === 'ball') {
    const behind = mirrorBehind(b, from ?? point);
    if (behind) {
      behind.broken = true;
      b.tell('mirror cracks', { mirror: behind, from: point.clone() });
    }
  }
  if (spell === 'storm' && (b.attack === 'ring' || b.attack === 'halos')) b.tell('scattered', { attack: b.attack });
  let factor = b.own.dim > 0 ? DIMS.hurts : 1;
  if (spell === 'flame') b.own.dim = DIMS.seconds;
  // Three mornings: only the true one can be hurt, and finding her staggers her.
  const { mornings } = b.own;
  if (b.attack === 'mornings' && mornings) {
    const i = mornings.images.findIndex((m) => !m.isGone && Math.hypot(point.x - m.at.x, point.z - m.at.z) < MORNINGS.near);
    if (i >= 0 && i !== mornings.truth) {
      mornings.images[i].isGone = true;
      b.tell('image bursts', { at: mornings.images[i].at });
      return { factor: 0, isImage: true };
    }
    if (i === mornings.truth) return { factor: factor * MORNINGS.hurtsTrue, isFound: true };
  }
  return { factor };
}

// ---- Moving ----
// She floats, keeps her distance, faces the witch, and stays in the ring.
export function move(b, dt, her) {
  for (const m of b.arena.mirrors) m.frozen = Math.max(0, m.frozen - dt);
  if (b.own.hole) b.own.hole.left -= dt;
  b.own.dim = Math.max(0, (b.own.dim ?? 0) - dt);
  const form = b.form - 1;
  const high = b.attack === 'mornings' ? FLOATS[0] : FLOATS[form];
  b.up += (high + Math.sin(b.age * 1.3) * 0.12 - b.up) * (1 - Math.exp(-dt * 1.5));
  const toHer = Math.atan2(b.at.x - her.feet.x, b.at.z - her.feet.z);
  b.facing += clamp(Math.atan2(Math.sin(toHer - b.facing), Math.cos(toHer - b.facing)), -2.5 * dt, 2.5 * dt);
  if (b.isStill) return b.velocity.set(0, 0, 0); // while she announces, attacks or is held
  way.subVectors(her.feet, b.at).setY(0);
  const gap = way.length() || 1;
  const share = clamp((gap - KEEPS) / 3, -1, 1);
  way.divideScalar(gap);
  const side = form ? Math.sin(b.age * 0.6) * 0.8 : 0; // in the night she circles
  way.set(way.x * share + way.z * side, 0, way.z * share - way.x * side).multiplyScalar(PACE[form]);
  b.velocity.lerp(way, 1 - Math.exp(-dt * 3));
  b.at.addScaledVector(b.velocity, dt);
  const { middle, radius } = b.arena;
  const out = Math.hypot(b.at.x - middle.x, b.at.z - middle.z);
  const most = radius - 4;
  if (out > most) b.at.set(middle.x + ((b.at.x - middle.x) / out) * most, b.at.y, middle.z + ((b.at.z - middle.z) / out) * most);
  b.at.y = b.floorAt(b.at.x, b.at.z);
  return b.velocity;
}

// ---- The entrance, the change and the end ----
const ramp = (age, from, to) => THREE.MathUtils.smoothstep(age, from, to);

// She steps out of the great mirror, says two lines and takes her staff.
export const entrance = {
  long: 9, again: 2.5,
  lines: ['You came up by your own light. Few do.', 'Show me that you can bear mine.'],
  at: (age) => ({ step: ramp(age, 1.2, 4.2), shows: age > 1.2, clip: age < 4.2 ? 'walk' : age < 7.6 ? 'talk' : 'cast', white: 1 - ramp(age, 1.2, 3.4), up: ramp(age, 7.8, 8.6) * (1 - ramp(age, 8.7, 9)) }),
};

// Half of her life is gone. She stops smiling, lifts her hand and takes the sun out of the sky.
export const change = {
  long: 6, takesAt: 2.2,
  words: 'Enough of morning.',
  at: (age) => ({
    up: ramp(age, 0.6, 2) * (1 - ramp(age, 4.8, 5.8)), // her hand to the sky
    night: ramp(age, 2.2, 3.4), // the sun is gone in a moment
    wings: ramp(age, 3.6, 4.8),
    lift: ramp(age, 2.2, 3) * (1 - ramp(age, 4.5, 6)), // her robes rise
    rise: ramp(age, 3.2, 5),
  }),
};

// All six mirrors turn to her, one long note of light, the wings fall as petals, and the sun comes back.
export const ending = {
  kind: 'own', long: 8, words: 'Ha! The morning is yours. Sit with me a while.',
  at: (age) => ({ beams: ramp(age, 0, 1) * (1 - ramp(age, 3.2, 4)), white: ramp(age, 1.2, 3.2) * (1 - ramp(age, 4, 5)), wingsFall: age > 3, armourFalls: age > 3.2, night: 1 - ramp(age, 4.5, 7), sits: age > 5 }),
};

export const reward = { id: 'wingsOfDawn', name: 'Wings of Dawn', about: 'Press Q again while you leap, and small wings of light carry you a second time.' };

// While a beam of sun is on the floor the rest of the world is dimmer, so that the beam is bright without any dazzle.
const DIM = new THREE.Color('#41508c');
export function dimLook(look, how) {
  if (how <= 0) return;
  for (const name of ['light', 'above', 'below', 'low', 'middle', 'high', 'cloud']) look[name].lerp(DIM, how * 0.6);
  look.glow.multiplyScalar(1 - how);
  look.power *= 1 - 0.6 * how;
  look.ambient *= 1 - 0.3 * how;
}

// Colours of the night into which she turns the day
const NIGHT = { light: '#8fa8ff', above: '#4a63c0', below: '#2a3566', low: '#22386e', middle: '#132456', high: '#070e2e', cloud: '#34447a', glow: '#000000' };
const tones = Object.fromEntries(Object.entries(NIGHT).map(([name, value]) => [name, new THREE.Color(value)]));
// Takes the sun out of a look of day.js; how from 0 to 1. See day.shade.
export function takeSun(look, how) {
  if (how <= 0) return;
  for (const [name, color] of Object.entries(tones)) look[name].lerp(color, how);
  look.power += (0.55 - look.power) * how;
  look.ambient += (0.85 - look.ambient) * how;
  look.stars = Math.max(look.stars, how);
  look.windows = Math.max(look.windows, how);
  look.sun.y += (-0.8 - look.sun.y) * how; // it leaves the sky, and no moon comes in its place
  look.sun.normalize();
  look.moon.y += (-0.8 - look.moon.y) * how;
  look.moon.normalize();
}

export const AURELLE = {
  id: 'goddess', name: 'Aurelle, Goddess of the Morning', life: LIFE,
  forms: FORMS, attacks: ATTACKS, answers: ANSWERS, breaks: BREAKS,
  move, onHit, arena: createArena, entrance, change, ending, reward,
  words: { lost: 'Again? Good.' },
};
