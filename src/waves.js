// The waves on lakes and ponds. Physics and picture ask the same formula, so things float on the waves that are seen.
import * as THREE from 'three';
import { PONDS, shoreDistance, smooth, waterAt, waterHeight } from './ground.js';

// Swells that run over each other. long: metres from crest to crest, angle: where they go, share: how high they are.
const SWELLS = [
  { long: 13, angle: 0.55, share: 0.34 }, { long: 8.3, angle: 0.05, share: 0.26 }, { long: 5.6, angle: 1.15, share: 0.19 },
  { long: 3.7, angle: -0.5, share: 0.13 }, { long: 2.4, angle: 0.85, share: 0.08 },
].map(({ long, angle, share }) => {
  const k = (Math.PI * 2) / long;
  return { x: Math.cos(angle) * k, z: Math.sin(angle) * k, speed: Math.sqrt(9.81 * k), share }; // long ones are quicker, as on real water
});
const HIGHEST = 0.27; // metres, in rain and wind
const STORMY = 0.5; // so much higher in a storm
const CALM = 0.24; // of that, in clear air
const POND_SHARE = 0.12; // small water only ripples
const BUILD_UP = 0.12; // how quickly wind makes waves
const SHORE = 11; // metres from the shore to the full waves
const LAP = 0.03; // all of a lake goes up and down by this at its shore
const PEAK = 0.3; // crests are sharper than the hollows between them

// How it is now. The shaders share these.
export const waves = {
  time: { value: 0 }, height: { value: HIGHEST * CALM },
  rounds: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, // round waves: from where, how old, how strong
  wake: { value: new THREE.Vector4() }, // where she is, and the way she goes; as long as it is strong, up to 1
  wakeWide: { value: 0 }, // how far its arms go apart for every metre behind her
};

// rain and snow: how much of it falls, and how strong the storm is, from 0 to 1
export function updateWaves(dt, time, { rain = 0, snow = 0, storm = 0 } = {}) {
  waves.time.value = time;
  const gusts = 1 + 0.25 * Math.sin(time * 0.11) + 0.15 * Math.sin(time * 0.31);
  const wanted = HIGHEST * Math.min(1, CALM * gusts + 0.8 * rain + 0.15 * snow) * (1 + STORMY * storm);
  waves.height.value += (wanted - waves.height.value) * (1 - Math.exp(-dt * BUILD_UP));
  for (const round of waves.rounds.value) if (round.w > 0 && (round.z += dt) > ROUND_TIME) round.w = 0;
}

// One round wave that runs outward from here. strength: metres that it is high at first. The oldest one makes room.
const ROUND_TIME = 5; // seconds
const ROUND_SPEED = 4.5; // metres per second
const ROUND_WIDE = 1.5; // metres from its crest to its end
export function addRound({ x, z }, strength) {
  const oldest = waves.rounds.value.reduce((best, round) => (best.w > 0 && (round.w === 0 || round.z > best.z) ? round : best));
  oldest.set(x, z, 0, strength);
}

// How high the round waves are here
export function roundHeight(x, z) {
  let height = 0;
  for (const { x: fromX, y: fromZ, z: age, w: strength } of waves.rounds.value) {
    if (strength === 0) continue;
    const front = 1 + ROUND_SPEED * age;
    const off = (Math.hypot(x - fromX, z - fromZ) - front) / ROUND_WIDE;
    if (Math.abs(off) > 2) continue;
    height += strength * Math.exp(-0.45 * age) * smooth((ROUND_TIME - age) * 2) / (1 + 0.1 * front) * Math.cos(off * 2.2) * Math.exp(-off * off * 1.5);
  }
  return height;
}
export const roundShare = (pond, x, z) => smooth(shoreDistance(pond, x, z) / 3); // they die at the shore

// How much of the waves reaches this place: nothing at the shore, everything in the middle. The river only flows.
export function swellShare(pond, x, z) {
  if (pond.isRiver) return 0;
  return smooth((shoreDistance(pond, x, z) - 1.5) / Math.min(SHORE, pond.r)) * (pond.wobble ? 1 : POND_SHARE);
}

const lap = (pond) => (pond.isRiver ? 0 : Math.sin(waves.time.value * 1.3 + pond.x) * LAP);

// How high the water stands here now
export function waveHeight(pond, x, z) {
  const reach = swellShare(pond, x, z) * waves.height.value;
  let height = waterHeight(pond) + lap(pond);
  if (!pond.isRiver) height += roundHeight(x, z) * roundShare(pond, x, z);
  if (reach === 0) return height;
  for (const swell of SWELLS) {
    const up = Math.sin(x * swell.x + z * swell.z - waves.time.value * swell.speed);
    height += reach * swell.share * (up + PEAK * (up * up - 0.5));
  }
  return height;
}

// The same for shaders. Gives slope x, height, slope z.
const f = (number) => number.toFixed(5);
export const SWELL = `
  uniform float waveTime;
  uniform float waveSize;
  vec3 swellAt(vec2 place) {
    vec3 sum = vec3(0.0);
    float angle;
    ${SWELLS.map(({ x, z, speed, share }) => `
    angle = dot(place, vec2(${f(x)}, ${f(z)})) - waveTime * ${f(speed)};
    sum += ${f(share)} * vec3(vec2(${f(x)}, ${f(z)}) * cos(angle) * (1.0 + ${f(2 * PEAK)} * sin(angle)), sin(angle) + ${f(PEAK)} * (sin(angle) * sin(angle) - 0.5)).xzy;`).join('')}
    return sum * waveSize;
  }`;
// Where waves have just run up the shore, the sand is dark for a moment. Gives 1 there.
const lakes = PONDS.filter((pond) => pond.wobble);
export const WET_SHORE = `
  float wetShoreAt(vec2 place, float up) {
    float wet = 0.0;
    ${lakes.map((pond) => `
    if (abs(place.x - ${f(pond.x)}) < ${f(pond.r * 1.4)} && abs(place.y - ${f(pond.z)}) < ${f(pond.r * 1.4)}) {
      float reach = ${f(waterHeight(pond) + 0.13)} + 0.04 * sin(time * 1.3 + ${f(pond.x)} - 0.9) + 0.03 * sin(place.x * 0.9 + 1.7 * sin(place.y * 0.6)); // a little after the wave
      if (up < reach + 0.015) {
        vec2 from = vec2(place.x - ${f(pond.x)}, place.y - ${f(pond.z)});
        float angle = atan(from.y, from.x); // the edge as in pondRadius
        float edge = ${f(pond.r)} * (1.0 + ${f(pond.wobble)} * (sin(angle * 2.0 + ${f(pond.x)}) * 0.5 + sin(angle * 3.0 + ${f(pond.z)}) * 0.35 + sin(angle * 7.0 + ${f(pond.x)}) * 0.15));
        wet = (1.0 - smoothstep(reach - 0.015, reach + 0.015, up)) * (1.0 - smoothstep(3.0, 5.5, length(from) - edge)); // other ground can be as low
      }
    }`).join('')}
    return wet;
  }`;
export const swellUniforms = { waveTime: waves.time, waveSize: waves.height };
export const lapOf = lap;

// What she leaves behind on the water: a V of waves when she wades, a narrow furrow when she flies low.
const WAKES = { wade: { wide: 0.34, full: 5 }, flight: { wide: 0.13, full: 14 } }; // full: metres per second for the strongest
const FLIES_LOW = 3; // metres
export function createWake() {
  const { value: wake } = waves.wake;
  const wish = new THREE.Vector2();
  const way = new THREE.Vector2();
  return {
    kind: null, // wade, flight or null
    power: 0,
    update(dt, feet, velocity) {
      const water = waterAt(feet.x, feet.z);
      const over = water ? feet.y - waveHeight(water, feet.x, feet.z) : Infinity;
      const speed = Math.hypot(velocity.x, velocity.z);
      this.kind = speed < 0.6 || over > FLIES_LOW ? null : over < -0.1 ? 'wade' : over > 0.1 ? 'flight' : this.kind;
      wish.set(velocity.x, velocity.z);
      const { wide, full } = WAKES[this.kind ?? 'wade'];
      wish.setLength(this.kind ? Math.min(1, speed / full) * (this.kind === 'flight' ? 1 - over / FLIES_LOW : 1) : 0);
      way.set(wake.z, wake.w).lerp(wish, 1 - Math.exp(-dt * 4));
      if (this.kind) waves.wakeWide.value += (wide - waves.wakeWide.value) * (1 - Math.exp(-dt * 6));
      this.power = way.length();
      wake.set(water ? feet.x : wake.x, water ? feet.z : wake.y, way.x, way.y);
    },
  };
}

// How the water answers, for shaders: the white lines of her wake, from 0 to 1.
export const ANSWERS = `
  uniform vec4 rounds[6];
  // The round waves here: slope x, height, slope z
  vec3 roundsAt(vec2 place) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      if (rounds[i].w == 0.0) continue;
      vec2 from = place - rounds[i].xy;
      float far = length(from);
      float front = 1.0 + ${f(ROUND_SPEED)} * rounds[i].z;
      float off = (far - front) / ${f(ROUND_WIDE)};
      if (abs(off) > 2.0) continue;
      float high = rounds[i].w * exp(-0.45 * rounds[i].z) * smoothstep(0.0, 1.0, (${f(ROUND_TIME)} - rounds[i].z) * 2.0) / (1.0 + 0.1 * front) * exp(-off * off * 1.5);
      float steep = -high * (2.2 * sin(off * 2.2) + 3.0 * off * cos(off * 2.2)) / ${f(ROUND_WIDE)};
      sum += vec3(from.x / (far + 0.01) * steep, high * cos(off * 2.2), from.y / (far + 0.01) * steep);
    }
    return sum;
  }
  uniform vec4 wake;
  uniform float wakeWide;
  float wakeAt(vec2 place) {
    float power = length(wake.zw);
    if (power < 0.03) return 0.0;
    vec2 ahead = wake.zw / power;
    vec2 from = place - wake.xy;
    float behind = -dot(from, ahead);
    float far = 3.0 + 9.0 * power;
    if (behind < -0.5 || behind > far) return 0.0;
    float aside = abs(dot(from, vec2(-ahead.y, ahead.x)));
    float torn = 0.09 * sin(behind * 2.7 - waveTime * 5.0) + 0.05 * sin(aside * 9.0 + behind * 5.0);
    float thin = 0.13 - 0.07 * behind / far; // the lines get thinner and break up
    float holes = smoothstep(-0.9, -0.5, sin(behind * 4.3 - waveTime * 3.0 + aside * 2.0) + 0.6 * sin(behind * 1.9 + aside * 7.0) - 1.1 * behind / far);
    float arm = aside - 0.3 - max(behind, 0.0) * wakeWide + torn;
    float inner = arm + 0.45 + 0.06 * behind;
    float lines = smoothstep(thin, thin * 0.6, abs(arm)) + 0.5 * smoothstep(thin * 0.7, thin * 0.4, abs(inner)) * smoothstep(0.9, 1.6, behind) * step(0.0, aside - 0.1);
    float furrow = smoothstep(0.2, 0.12, wakeWide) * smoothstep(0.24, 0.14, aside + torn) * smoothstep(0.0, 0.25, sin(behind * 2.3 + waveTime * 12.0) + torn * 4.0);
    return min(1.0, lines * holes + furrow) * smoothstep(0.0, 0.35, power) * smoothstep(far, far * 0.35, behind);
  }`;
export const answerUniforms = { waveTime: waves.time, rounds: waves.rounds, wake: waves.wake, wakeWide: waves.wakeWide };
