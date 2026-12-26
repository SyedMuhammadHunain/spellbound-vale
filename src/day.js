// What time it is and what the weather does, and what the world looks like then. Only numbers and colours, no drawing.
import * as THREE from 'three';
import { COMES_IN, mistAfterRain } from './fog.js';
import { GROUND_LIGHT, SKY_LIGHT } from './paint.js';
import { FADES_IN, GROWS_IN, stormCurve, stormIn } from './storm.js';

export const TIMES = { morning: 90, day: 300, evening: 120, night: 210 }; // seconds
export const DAY_LENGTH = 720;
export const NIGHT_FROM = DAY_LENGTH - TIMES.night;
const NOON = NIGHT_FROM / 2;
const CHANGE_TIME = 4; // seconds after the key for the time
const CLOUD_TIME = 15; // until rain or snow falls fully, or the sky is clear again
export const WEATHERS = ['clear', 'rain', 'storm', 'snow', 'fog']; // in the order of the key
const LASTS = { clear: [180, 360], rain: [180, 300], storm: [180, 300], snow: [180, 300], fog: [180, 300] }; // seconds, by itself
const CHOSEN_LASTS = 180; // at least, after the key
const RAIN_AFTER_STORM = 80;
const SNOW_WIND = 0.33; // compared with a storm
const FLOOD_TIME = 60; // until the puddles of a storm are at their widest
const DEW_TIME = 600; // until a rain is forgotten
const SOAK_TIME = 90; // seconds until everything is wet
const DRY_TIME = 120;
const SNOW_TIME = 150; // until everything is white
const MELT_TIME = 180;
const FULLEST = 0.4; // the key leads to this part of a time, where it looks most like itself
const THICKEST_HAZE = 4.5; // more would hide what is 60 m away
const LOWEST_LIGHT = 0.26; // lower light would not reach the land any more
const LIGHT_STEP = 0.0035; // radians; a light that turns in every picture makes shadows tremble

const HIGHEST = new THREE.Vector3(-0.35, 0.55, -0.75).normalize(); // the sun at noon
const RISING = new THREE.Vector3(0.75, 0, -0.35).normalize(); // where sun and moon come up

// Where the light comes from now, the sun or the moon. Everything that is lit shares this one.
export const lightDirection = HIGHEST.clone();

const raw = (r, g, b) => new THREE.Color(r, g, b);
const color = (name) => new THREE.Color(name);
const brightnessOf = ({ r, g, b }) => 0.3 * r + 0.55 * g + 0.15 * b;

// light and power: sun or moon. above, below and ambient: light from the sky and from the ground.
// low, middle, high: the sky from the horizon up; low is also the haze. glow: round the sun.
// cloud: the colour of everything white in this light. glint: sun or moon on the water, path: its long
// way of light over a lake. mist: how much of it lies in the valleys of the mountains. thick: how thick fog gets.
const LOOKS = {
  dawn: {
    light: color('#ffb27a'), power: 0, above: color('#a3a0d6'), below: color('#716e92'), ambient: 1.4,
    low: color('#f7bfa6'), middle: color('#a994ca'), high: color('#4562ae'), glow: raw(1, 0.45, 0.25),
    cloud: color('#cfa6be'), haze: 1.35, windows: 1,
    glint: raw(0.7, 0.5, 0.45), path: 0.3, mist: 0.9, stars: 0.3, thick: 1,
  },
  morning: {
    light: color('#ffdca6'), power: 2.2, above: color('#d8d2f2'), below: color('#a39cae'), ambient: 1.75,
    low: color('#ffe0c4'), middle: color('#eec3d2'), high: color('#6ba3e0'), glow: raw(1, 0.6, 0.35),
    cloud: color('#ffe2d8'), haze: 1.35, windows: 0.4,
    glint: raw(1.7, 1.4, 1.1), path: 0.5, mist: 1, stars: 0, thick: 1,
  },
  day: {
    light: color('#fff1d0'), power: 2.4, above: color(SKY_LIGHT), below: color(GROUND_LIGHT), ambient: 1.9,
    low: color('#c4e8f4'), middle: raw(0.27, 0.65, 0.93), high: raw(0.075, 0.33, 0.8), glow: raw(1, 0.72, 0.36),
    cloud: color('#ffffff'), haze: 1, windows: 0,
    glint: raw(1.6, 1.5, 1.2), path: 0, mist: 0, stars: 0, thick: 0.7,
  },
  evening: {
    light: color('#ffa25c'), power: 2.4, above: color('#c6b4ea'), below: color('#8f82a2'), ambient: 1.6,
    low: color('#ffb67a'), middle: color('#ea8f9c'), high: color('#5b66bd'), glow: raw(1, 0.42, 0.14),
    cloud: color('#ffb6ac'), haze: 1.15, windows: 0.8,
    glint: raw(2, 1.25, 0.7), path: 0.8, mist: 0.15, stars: 0, thick: 0.85,
  },
  dusk: {
    light: color('#ff7a50'), power: 0, above: color('#9696da'), below: color('#5e6092'), ambient: 1.3,
    low: color('#dc9096'), middle: color('#7c69b0'), high: color('#2e4391'), glow: raw(0.8, 0.25, 0.16),
    cloud: color('#9c86b8'), haze: 1.15, windows: 1,
    glint: raw(0.7, 0.45, 0.6), path: 0.4, mist: 0.35, stars: 0.4, thick: 0.85,
  },
  night: {
    light: color('#a9c4ff'), power: 1.1, above: color('#86a2ee'), below: color('#4a5e94'), ambient: 1,
    low: color('#35548f'), middle: color('#1e3874'), high: color('#0e1e50'), glow: raw(0, 0, 0),
    cloud: color('#4d639c'), haze: 1, windows: 1,
    glint: raw(0.9, 1.1, 1.6), path: 0.9, mist: 0.45, stars: 1, thick: 0.85,
  },
};
const MOMENTS = [
  [0, 'dawn'], [36, 'morning'], [115, 'day'], [385, 'day'], [435, 'evening'], [505, 'dusk'],
  [515, 'dusk'], [555, 'night'], [690, 'night'], [715, 'dawn'], [DAY_LENGTH, 'dawn'],
].map(([at, name]) => ({ at, look: LOOKS[name] }));

const starts = {};
Object.entries(TIMES).reduce((at, [name, seconds]) => { starts[name] = at; return at + seconds; }, 0);
const names = Object.keys(TIMES);
const timeAt = (clock) => names.findLast((name) => clock % DAY_LENGTH >= starts[name]);

function mixLooks(target, from, to, share) {
  for (const [name, value] of Object.entries(from)) {
    if (typeof value === 'number') target[name] = value + (to[name] - value) * share;
    else target[name].lerpColors(value, to[name], share);
  }
}

// Clouds take the colours out of the sky and dim sun and moon. How bright they are depends on the time.
// tint: colour of the clouds. low, middle, high, cloud: how bright the sky is, compared with its horizon in clear weather.
// hides: how much of sun, moon and stars. A storm comes on top of its rain.
const OVERCAST = {
  rain: { tint: raw(0.95, 1.02, 1.05), low: 0.55, middle: 0.4, high: 0.3, cloud: 0.68, power: 0.3, ambient: 0.92, haze: 3 },
  snow: { tint: raw(1.02, 1, 0.98), low: 1, middle: 0.86, high: 0.7, cloud: 0.95, power: 0.5, ambient: 1.02, haze: 3.4 },
  fog: { tint: raw(1.2, 1.09, 0.82), low: 1.02, middle: 0.95, high: 0.78, cloud: 1, power: 0.8, ambient: 1.05, haze: 2.4, hides: 0.55 },
  storm: { tint: raw(0.86, 0.98, 1.12), low: 0.76, middle: 0.42, high: 0.3, cloud: 0.5, power: 0.45, ambient: 0.86, haze: 1.1 },
};
const grey = new THREE.Color();
function coverSky(look, { tint, power, ambient, haze, hides = 1, ...sky }, share) {
  if (share === 0) return;
  const light = brightnessOf(look.low) + 0.03; // at night never black
  const air = 1 / brightnessOf(look.above); // clouds have a little of the colour of their time
  look.ambient += 0.25 * look.stars * share;
  for (const name of ['low', 'middle', 'high']) look[name].lerp(grey.copy(tint).multiply(look.above).multiplyScalar(air).multiplyScalar(light * sky[name]), share);
  look.cloud.lerp(grey.copy(tint).multiply(look.above).multiplyScalar(air * brightnessOf(look.cloud) * sky.cloud), share);
  look.light.lerp(grey.setScalar(brightnessOf(look.light)), share * 0.7);
  look.power *= 1 + (power - 1) * share;
  look.ambient *= 1 + (ambient - 1) * share;
  look.haze *= 1 + (haze - 1) * share;
  for (const name of ['glow', 'glint']) look[name].multiplyScalar(1 - share * hides);
  for (const name of ['path', 'stars']) look[name] *= 1 - share * hides;
}

// Goes towards a goal at a steady pace.
const approach = (value, goal, step) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));

// The sun goes over the land by day and under it at night, and the moon is always opposite.
function sunAngle(clock) {
  return clock < NIGHT_FROM ? (Math.PI * clock) / NIGHT_FROM : Math.PI * (1 + (clock - NIGHT_FROM) / TIMES.night);
}
const placeOnSky = (target, angle) => target.copy(RISING).multiplyScalar(Math.cos(angle)).addScaledVector(HIGHEST, Math.sin(angle));

export function createDay() {
  let clock = NOON; // seconds since sunrise
  let change = null; // after the key: { from, to, age }
  const look = Object.fromEntries(Object.entries(LOOKS.day).map(([name, value]) => [name, value.clone?.() ?? value]));
  look.sun = new THREE.Vector3();
  look.moon = new THREE.Vector3();
  // rain, snow: how much of it falls. wet, white: how much of it lies on the land. pools: puddles. cover: clouds.
  // storm: how strong it is, never more than the rain. wind: how hard it blows. flood: how much wider the puddles are. fog. All from 0 to 1.
  Object.assign(look, { rain: 0, snow: 0, wet: 0, pools: 0, white: 0, cover: 0, storm: 0, wind: 0, flood: 0, fog: 0 });
  let shade = null; // a place can change the colours, see dark-forest.js
  let weather = 'clear';
  let weatherLeft = 0; // seconds until it changes by itself
  let weatherFor = 0; // seconds since it changed
  let storm = null; // when one comes in this rain, see storm.js
  function setWeather(name, atLeast = 0) {
    const [least, most] = LASTS[name];
    const isAfterStorm = weather === 'storm' && name === 'rain';
    weather = name;
    weatherFor = 0;
    weatherLeft = isAfterStorm ? RAIN_AFTER_STORM : Math.max(atLeast, least + Math.random() * (most - least));
    storm = name === 'rain' ? stormIn(weatherLeft) : null;
    return name;
  }
  setWeather('clear');
  const falls = { rain: 0, snow: 0, fog: 0 }; // at a steady pace; look has the soft curve of it
  let grown = 0; // the storm, at a steady pace
  let dew = 0; // what is left of the last rain
  const isStormy = () => weather === 'storm' || Boolean(storm && weatherFor > storm.from && weatherFor < storm.until);

  function show() {
    const next = MOMENTS.findIndex(({ at }) => at > clock);
    const [from, to] = [MOMENTS[next - 1], MOMENTS[next]];
    mixLooks(look, from.look, to.look, THREE.MathUtils.smoothstep(clock, from.at, to.at));
    look.fog = Math.max(THREE.MathUtils.smoothstep(falls.fog, 0, 1) * look.thick, mistAfterRain(dew, look.mist) * (1 - look.rain));
    for (const name of ['fog', 'snow', 'rain', 'storm']) coverSky(look, OVERCAST[name], look[name]);
    look.haze = Math.min(look.haze, THICKEST_HAZE);
    look.cover = Math.max(look.rain, look.snow, look.fog * 0.25);
    const angle = sunAngle(clock);
    placeOnSky(look.sun, angle);
    look.moon.copy(look.sun).negate();

    placeOnSky(lightDirection, (Math.round(angle / LIGHT_STEP) * LIGHT_STEP) % Math.PI);
    if (lightDirection.y < LOWEST_LIGHT) {
      lightDirection.setY(0).setLength(Math.sqrt(1 - LOWEST_LIGHT ** 2)).setY(LOWEST_LIGHT);
    }
    shade?.(look);
  }
  function comesNext() {
    const luck = Math.random();
    return luck < 0.4 ? 'rain' : luck < 0.7 ? 'snow' : 'fog';
  }
  function updateWeather(dt) {
    weatherLeft -= dt;
    weatherFor += dt;
    if (weatherLeft <= 0) setWeather(weather === 'storm' ? 'rain' : weather !== 'clear' ? 'clear' : comesNext());
    const isWet = weather === 'rain' || weather === 'storm';
    for (const name of ['rain', 'snow']) {
      falls[name] = approach(falls[name], (name === 'rain' ? isWet : weather === name) ? 1 : 0, dt / CLOUD_TIME);
      look[name] = THREE.MathUtils.smoothstep(falls[name], 0, 1);
    }
    falls.fog = approach(falls.fog, weather === 'fog' ? 1 : 0, dt / COMES_IN);
    grown = approach(grown, isStormy() ? 1 : 0, dt / (isStormy() ? GROWS_IN : FADES_IN));
    look.storm = Math.min(stormCurve(grown), look.rain);
    look.wind = Math.max(look.storm, SNOW_WIND * look.snow);
    look.flood = approach(look.flood, look.storm > 0.5 ? 1 : 0, dt / (look.storm > 0.5 ? FLOOD_TIME : DRY_TIME));
    dew = approach(dew, isWet ? 1 : 0, dt / (isWet ? SOAK_TIME : DEW_TIME));
    look.wet = approach(look.wet, isWet ? 1 : 0, dt / (isWet ? SOAK_TIME : DRY_TIME));
    if (!isWet) look.pools = approach(look.pools, 0, dt / DRY_TIME);
    else if (look.wet >= 0.5) look.pools = approach(look.pools, 1, dt / (SOAK_TIME * 0.5)); // once the ground is full
    look.white = approach(look.white, weather === 'snow' ? 1 : 0, dt / (weather === 'snow' ? SNOW_TIME : MELT_TIME));
  }
  show();

  return {
    look,
    set shade(change) { shade = change; },
    get time() { return timeAt(clock); },
    get clock() { return clock; }, // seconds since sunrise
    get weather() { return weather; },

    // Both return the name of what comes now.
    nextWeather() {
      const now = isStormy() && look.storm > 0.5 ? 'storm' : weather; // one that came by itself counts too
      return setWeather(WEATHERS[(WEATHERS.indexOf(now) + 1) % WEATHERS.length], CHOSEN_LASTS);
    },

    // Hurries on to the next time of day.
    nextTime() {
      const last = change?.to ?? clock;
      const today = Math.floor(last / DAY_LENGTH) * DAY_LENGTH;
      const at = names.indexOf(timeAt(last)) + 1;
      const name = names[at % names.length];
      const to = today + (at === names.length ? DAY_LENGTH : 0) + starts[name] + TIMES[name] * FULLEST;
      change = { from: clock, to, age: 0 };
      return name;
    },

    update(dt) {
      if (change) {
        change.age += dt;
        const now = THREE.MathUtils.lerp(change.from, change.to, THREE.MathUtils.smoothstep(change.age, 0, CHANGE_TIME));
        const isNextDay = now >= DAY_LENGTH;
        clock = now % DAY_LENGTH;
        if (isNextDay) for (const end of ['from', 'to']) change[end] -= DAY_LENGTH;
        if (change.age >= CHANGE_TIME) change = null;
      } else {
        clock = (clock + dt) % DAY_LENGTH;
      }
      updateWeather(dt);
      show();
    },
  };
}
