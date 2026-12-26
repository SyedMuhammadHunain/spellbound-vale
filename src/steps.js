// How the young witch is heard when she moves: a step at the moment her foot is down, by what is under her; leaps,
// landings and cloth; and in the air the wind, the whistle of a dive and her wings. The sounds are in sounds/steps.js.
// groundKind() is the one place that says what is under her.
import * as THREE from 'three';
import { bigAt } from './mountains.js';
import { castleAt, dryAt, floorAt, groundHeight, pondAt, PONDS, regionAt, riverAt, shoreDistance, waterAt, waterHeight } from './ground.js';
import { pathAt } from './paths.js';
import { PYRAMID, roomAt } from './pyramid-plan.js';
import { LEGS } from './proportions.js';
import { REGIONS } from './region-list.js';

export const GROUNDS = ['grass', 'path', 'stone', 'wood', 'sand', 'snow', 'mud', 'water', 'deep', 'leaves'];
// What the pieces of buildings are made of, see surface.js. null: cloth, plants and the like; the land under counts.
export const MATTER_GROUND = { plain: null, wood: 'wood', stone: 'stone', plaster: 'stone', tiles: 'stone', bark: 'wood', rock: 'stone', round: 'wood', mossy: 'stone' };
// The colours that the regions give their land, see ground in region-list.js
export const GROUND_PAINT = {
  '#b98f62': 'path', '#c2a074': 'path', '#c9c0b0': 'stone', '#e0c08c': 'stone', '#a9ad78': 'grass', // goblin town, beast floors, giant's hills
  '#bdb95c': 'grass', '#d9bd6c': 'sand', '#e9b87a': 'sand', '#f2cb90': 'sand', '#d99d63': 'sand', // the desert
};
const PAINTED = REGIONS.flatMap((region) => (region.ground ?? []).map((disc) => ({ x: region.x, z: region.z, ...disc })));

const DEEP = 0.6; // metres of water: she wades, she does not splash
const SNOW_LIES = 0.35; // of look.white
const MUDDY = 0.5; // of look.wet
const HIGH_SNOW = 104; // metres of the big mountain, as land.js paints it
const HIGH_ROCK = 58;

function landKind(x, z) {
  if (castleAt(x, z) > 0.5) return 'stone';
  if (pathAt(x, z) > 0.5) return 'path';
  const river = riverAt(x, z);
  if (river && river.off < river.half + 0.8) return 'path'; // its gravel
  for (const pond of PONDS) {
    const shore = shoreDistance(pond, x, z);
    if (shore > -(pond.beach ?? (pond.wobble ? 5 : 1.2))) return pond.beach ? 'path' : 'sand';
  }
  for (let i = PAINTED.length - 1; i >= 0; i--) {
    const disc = PAINTED[i];
    if (Math.hypot(x - disc.x, z - disc.z) < disc.r) return GROUND_PAINT[disc.color] ?? 'grass';
  }
  const high = bigAt(x, z).height;
  if (high > HIGH_SNOW) return 'snow';
  const region = regionAt(x, z);
  if (high > HIGH_ROCK || region.peak > 0.5) return 'stone';
  return region.forest > 0.5 || region.wood > 0.5 ? 'leaves' : 'grass';
}

// What is under somebody whose feet are at place. matter: of the piece she stands on, or null on the land.
// white, wet: snow and water on the land. sheltered: under a roof. away: on the isle of the Demon Rani.
export function groundKind({ x, y, z }, { matter = null, white = 0, wet = 0, sheltered = false, away = false } = {}) {
  if (away) return 'stone';
  const water = waterAt(x, z);
  const depth = water ? waterHeight(water) - y : 0;
  if (depth > 0.05) return depth > DEEP ? 'deep' : 'water';
  const ground = groundHeight(x, z);
  const room = Math.abs(x - PYRAMID.x) < PYRAMID.half && y < ground + 1.5 && roomAt(x, z);
  if (room) return room.id === 'sand' ? 'sand' : 'stone';
  const built = MATTER_GROUND[matter] ?? (floorAt(x, z, y) > ground + 0.3 ? 'stone' : null); // a floor in the air
  const kind = built ?? landKind(x, z);
  if (sheltered || dryAt(x, z) > 0.5) return kind;
  if (white > SNOW_LIES) return 'snow';
  return wet > MUDDY && !built && kind === 'path' ? 'mud' : kind;
}

// Her two steps in a second, as her legs go in the picture, see walk() in girl.js.
// [metres per second at which its feet do not slip, metres of two steps]: stroll, jog, run
const GAITS = [[0, 0], [1, 1.333], [5.8, 5.413], [11, 4.267]];
const { clamp, lerp, smoothstep } = THREE.MathUtils;
export function stepRate(speed) {
  const pace = speed / lerp(LEGS, 1, 0.45 * smoothstep(speed, 6.5, 13));
  const next = GAITS.findIndex(([natural]) => natural >= pace);
  const i = next === -1 ? GAITS.length - 1 : Math.max(1, next);
  const share = clamp((pace - GAITS[i - 1][0]) / (GAITS[i][0] - GAITS[i - 1][0]), 0, 1);
  return pace / (i === 1 ? GAITS[1][1] : lerp(GAITS[i - 1][1], GAITS[i][1], share));
}

// Where in girl.stride her feet come down, and how each sounds (measured on the model)
const FEET = [[0.47, 1.04], [0.93, 0.96]]; // right, left
const MOVES = 0.5; // metres per second
const ON_GROUND = 0.35; // metres under her feet, at most
const IN_AIR = 0.6;
const NEW_PLACE = 10; // metres at once: she was put somewhere else
const BEAT = 0.7; // seconds between two beats of her wings, see wings-of-dawn.js

// girl(): her body while it is seen, else null. under(feet): { height, matter }, see physics.js. look(): see day.js.
export function createSteps({ sound, player, girl = () => null, under, look, isAway = () => false, isSheltered = () => false, isTalking = () => false, hasWings = () => false }) {
  const loops = new Map();
  const last = new THREE.Vector3();
  let time = null;
  let phase = 0;
  let mode = 'walk';
  let wasAway = false;
  let wasInAir = false;
  let wasLeaping = false;
  let falling = 0; // metres per second, how fast she came down
  let untilBeat = 0;

  const end = (name, fade = 0.3) => {
    loops.get(name)?.stop(fade);
    loops.delete(name);
  };
  const endAll = (fade) => { for (const name of [...loops.keys()]) end(name, fade); };
  function hold(name, change) {
    if (loops.has(name)) loops.get(name).set(change, 0.15);
    else loops.set(name, sound.loop(name, { ...change, fadeIn: 0.4 }));
  }

  function step(matter, loud, pitch) {
    const { white, wet } = look();
    const away = isAway();
    const sheltered = isSheltered();
    const kind = groundKind(player.feet, { matter, white, wet, sheltered, away });
    sound.play(`step-${kind}`, { loud, pitch });
    const isDry = away || sheltered || dryAt(player.feet.x, player.feet.z) > 0.5;
    if (wet > 0.4 && !isDry && !['water', 'deep', 'snow', 'mud', 'sand'].includes(kind)) sound.play('step-wet', { loud: loud * wet, pitch });
  }

  // Which foot has come down since the last picture, or null
  function footDown(dt, speed) {
    const before = phase;
    phase = girl()?.stride ?? (phase + stepRate(speed) * dt) % 1;
    const moved = ((phase - before + 1.5) % 1) - 0.5;
    if (Math.abs(moved) > 0.3) return null; // her body has just come into view
    return FEET.find(([mark]) => {
      const past = ((moved > 0 ? mark - before : before - mark) + 1) % 1;
      return past > 0 && past <= Math.abs(moved);
    }) ?? null;
  }

  function fly(dt, speed) {
    hold('flight-wind', { loud: 0.08 + 0.92 * smoothstep(speed, 2, 38), pitch: 0.75 + 0.6 * Math.min(1, speed / 40) });
    const dive = smoothstep(-player.velocity.y, 10, 28) * smoothstep(speed, 15, 30);
    if (dive > 0) hold('flight-whistle', { loud: dive, pitch: 0.85 + 0.3 * dive });
    else end('flight-whistle');
    if (hasWings() && (untilBeat -= dt) <= 0) {
      untilBeat = BEAT;
      sound.play('wing-beat');
    }
  }

  return {
    // Once for each picture, also in the pause. now: seconds of the game
    update(now, isPaused = false) {
      const dt = time === null ? 0 : Math.min(0.05, now - time);
      time = now;
      if (isPaused) return endAll(0.15);
      if (dt <= 0) return;
      const { feet, velocity, flightMode, leapShare, isUp } = player;
      const away = isAway();
      const isMoved = feet.distanceTo(last) > NEW_PLACE || away !== wasAway;
      const sank = (last.y - feet.y) / dt;
      last.copy(feet);
      wasAway = away;
      const isFlying = flightMode !== 'walk';
      const isLeaping = leapShare !== null;
      const { height, matter } = player.rider?.isOn ? { height: 0, matter: 'stone' } : under(feet);
      const isOnGround = !isFlying && height <= ON_GROUND;
      if (isMoved) { // no landing, no leap: she was put there
        endAll(0.15);
        mode = flightMode;
        wasInAir = !isOnGround;
        wasLeaping = isLeaping;
        falling = 0;
        return;
      }
      const speed = velocity.length();

      if (flightMode !== mode && (mode === 'walk' || !isFlying)) sound.play(isFlying ? 'flight-start' : 'flight-end');
      mode = flightMode;

      if (isLeaping && !wasLeaping) {
        sound.play('leap');
        sound.play('cloth');
        if (hasWings()) sound.play('wing-beat');
      }
      if (!isOnGround && (isFlying || height > IN_AIR)) wasInAir = true;
      falling = isOnGround ? falling : Math.max(sank, falling * 0.9);
      if (isOnGround && (wasInAir || (wasLeaping && !isLeaping))) {
        const loud = clamp(0.25 + falling / 20, wasInAir ? 0.25 : 0.4, 1);
        sound.play('land', { loud });
        sound.play('cloth', { loud: loud * 0.7 });
        step(matter, 1, 1);
        wasInAir = false;
        falling = 0;
      }
      wasLeaping = isLeaping;

      const flat = Math.hypot(velocity.x, velocity.z);
      const foot = footDown(dt, flat);
      if (foot && flat > MOVES && isOnGround && isUp && !isLeaping) step(matter, 0.7 + 0.3 * Math.min(1, flat / 11), foot[1]);

      if (isFlying && !isTalking()) fly(dt, speed);
      else {
        endAll(0.3);
        untilBeat = 0;
      }
    },
  };
}
