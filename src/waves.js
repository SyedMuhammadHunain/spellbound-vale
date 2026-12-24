// The waves on lakes and ponds. Physics and picture ask the same formula, so things float on the waves that are seen.
import { PONDS, shoreDistance, smooth, waterHeight } from './ground.js';

// Swells that run over each other. long: metres from crest to crest, angle: where they go, share: how high they are.
const SWELLS = [
  { long: 13, angle: 0.55, share: 0.34 }, { long: 8.3, angle: 0.05, share: 0.26 }, { long: 5.6, angle: 1.15, share: 0.19 },
  { long: 3.7, angle: -0.5, share: 0.13 }, { long: 2.4, angle: 0.85, share: 0.08 },
].map(({ long, angle, share }) => {
  const k = (Math.PI * 2) / long;
  return { x: Math.cos(angle) * k, z: Math.sin(angle) * k, speed: Math.sqrt(9.81 * k), share }; // long ones are quicker, as on real water
});
const HIGHEST = 0.27; // metres, in rain and wind
const CALM = 0.24; // of that, in clear air
const POND_SHARE = 0.12; // small water only ripples
const BUILD_UP = 0.12; // how quickly wind makes waves
const SHORE = 11; // metres from the shore to the full waves
const LAP = 0.03; // all of a lake goes up and down by this at its shore
const PEAK = 0.3; // crests are sharper than the hollows between them

// How it is now. The shaders share these.
export const waves = { time: { value: 0 }, height: { value: HIGHEST * CALM } };

// rain and snow: how much of it falls, from 0 to 1
export function updateWaves(dt, time, { rain = 0, snow = 0 } = {}) {
  waves.time.value = time;
  const gusts = 1 + 0.25 * Math.sin(time * 0.11) + 0.15 * Math.sin(time * 0.31);
  const wanted = HIGHEST * Math.min(1, CALM * gusts + 0.8 * rain + 0.15 * snow);
  waves.height.value += (wanted - waves.height.value) * (1 - Math.exp(-dt * BUILD_UP));
}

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
      wet = 1.0 - smoothstep(reach - 0.015, reach + 0.015, up);
    }`).join('')}
    return wet;
  }`;
export const swellUniforms = { waveTime: waves.time, waveSize: waves.height };
export const lapOf = lap;
