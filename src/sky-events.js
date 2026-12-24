// What happens in the sky, and which beauty each time and weather has. Only rules and numbers, no drawing.
// Directions are one long and point from her eyes into the sky; yaw 0 looks to -z.
import { smooth } from './noise.js';

const STAR_WAIT = [10, 25]; // seconds between two shooting stars
const STAR_LASTS = [0.5, 0.85];
const PAIRS = 0.35;
const PAIR_WAIT = [0.5, 1.4];
const AHEAD = 0.8; // of them come where she looks
const METEOR_WAIT = [120, 240];
const METEOR_LASTS = [6.2, 8.8];
const METEOR_APART = [1.3, 2.3];
const FIRST = { star: [0.8, 2], meteor: [20, 32] }; // seconds after nightfall
export const RAINBOW_TIME = 90;
const RAIN_COUNTS = 240; // seconds after the rain in which a rainbow can still come
const FADES = 3.5; // seconds; nothing in the sky comes or goes more quickly
const TEAR = { wait: [9, 20], lasts: 9 }; // the gap in the clouds of a storm
const AFTER_FLASH = 2;

const turned = (azimuth, up) => ({ x: Math.sin(azimuth) * Math.cos(up), y: Math.sin(up), z: -Math.cos(azimuth) * Math.cos(up) });
const approach = (value, goal, step) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));
const during = (clock, [comes, full, fades, gone]) => smooth((clock - comes) / (full - comes)) * (1 - smooth((clock - fades) / (gone - fades)));

// Parts of the day in seconds since sunrise: begins, is full, fades, is over. See TIMES in day.js.
const PARTS = { morning: [2, 24, 82, 114], day: [96, 126, 386, 424], evening: [392, 426, 492, 520] };

// What only this time and weather have, each from 0 to 1. All 20 mixes are different.
export function beautiesOf(clock, { rain, snow, storm, fog, cover, stars }) {
  const [morning, day, evening] = ['morning', 'day', 'evening'].map((part) => during(clock, PARTS[part]));
  const night = 1 - Math.max(morning, day, evening);
  const dry = 1 - Math.max(rain, snow);
  const thick = smooth(fog * 1.6);
  return {
    rays: morning * dry * (1 - 0.35 * thick), // of the sun
    dew: morning * dry,
    shadows: day * (1 - smooth(cover * 1.5)) * (1 - thick), // of the clouds
    lanterns: evening * dry,
    ember: evening, // the sky burns at the horizon, also below the clouds
    rose: morning * Math.max(rain, snow), // a pale strip of light below the clouds
    stars,
    fireflies: night * dry,
    glow: night, // flowers and mushrooms
    drops: rain, // that sparkle against the light
    tear: storm, // in the clouds
    glitter: snow,
    halo: thick * (1 - night), // a pale ring around the sun
  };
}

// How a star or meteor moves. Its share goes from 0 to 1.
const flights = {
  star: ({ from, turn, sinks }, share) => turned(from.azimuth + turn * share, from.up - sinks * share),
  meteor: ({ from, turn }, share) => turned(from.azimuth + turn * share, from.up * (1 - share ** 2.2)),
};

export function createSkyEvents(random = Math.random) {
  const between = ([least, most]) => least + random() * (most - least);
  const side = () => (random() < 0.5 ? -1 : 1);
  let clock = 0;
  let isClear = false; // a clear night
  let nextStar = Infinity;
  let second = Infinity; // the second one of a pair
  let nextMeteors = Infinity;
  let queue = []; // when the meteors of this group come
  let turn = 1;
  let rainedAt = -Infinity;
  let rainbowFor = 0; // seconds it still stays
  let nextTear = Infinity;
  let tearAge = Infinity;
  let flashedAt = -Infinity;
  let isFirst = true;

  function addStar(yaw) {
    const azimuth = -yaw + (random() < AHEAD ? (random() - 0.5) * 1.3 : random() * 6.28);
    const own = { from: { azimuth, up: 0.42 + random() * 0.3 }, turn: side() * (0.28 + random() * 0.3), sinks: 0.02 + random() * 0.16 };
    events.shooting.push({ ...own, kind: 'star', age: 0, lasts: between(STAR_LASTS), at: turned(own.from.azimuth, own.from.up) });
  }
  function addMeteor(yaw) {
    const own = { from: { azimuth: -yaw - turn * (0.75 + random() * 0.2), up: 0.55 + random() * 0.12 }, turn: turn * (1.15 + random() * 0.3) };
    events.meteors.push({ ...own, kind: 'meteor', age: 0, lasts: between(METEOR_LASTS), size: 0.75 + random() * 0.5, luck: random(), at: turned(own.from.azimuth, own.from.up) });
  }
  function fly(list, dt) {
    for (const one of list) {
      one.age += dt;
      one.at = flights[one.kind](one, Math.min(1, one.age / one.lasts));
    }
    return list.filter((one) => one.age < one.lasts);
  }
  const lightOf = ({ age, lasts }) => smooth(age / 1.8) * (1 - smooth((age - lasts + 2.2) / 2.2));

  const events = {
    shooting: [], // { at: where now, from, age, lasts }
    meteors: [], // the same, and size
    light: 0, // of the meteors on the land, from 0 to 1
    lightAt: { x: 0, y: 1, z: 0 },
    rainbow: 0, // how bright, from 0 to 1
    rainbowAt: { x: 0, y: -0.25, z: 0.968 }, // its middle, opposite the sun
    lights: 0, // the lights over the snow
    ripple: { x: 0, z: -1, age: 100, power: 0 }, // a spell sends a wave through them
    tear: { x: 0, y: 0.4, z: -1, power: 0 },
    own: null, // see beautiesOf(); these fade softly
    // For everyone who wants to look or point at it: { kind, direction, power }, or null. kind is 'meteor',
    // 'shootingStar', 'rainbow' or 'lights'; the rarest comes first.
    now: null,

    // She has cast a spell. way: where to
    answer: ({ x, z }) => {
      const far = Math.hypot(x, z) || 1;
      Object.assign(events.ripple, { x: x / far, z: z / far, age: 0 });
    },
    flashed() { flashedAt = clock; },

    // look: see day.js. yaw: where she looks. time: seconds since sunrise
    update(dt, look, yaw = 0, time = look.clock) {
      clock += dt;
      const wasClear = isClear;
      isClear = look.stars > 0.5 && look.cover < 0.4;
      if (isClear && !wasClear) {
        nextStar = clock + between(FIRST.star);
        nextMeteors = clock + between(FIRST.meteor);
      }
      if (!isClear) nextStar = second = nextMeteors = Infinity;
      if (clock >= nextStar || clock >= second) {
        addStar(yaw);
        const isPair = second === Infinity && random() < PAIRS;
        second = isPair ? clock + between(PAIR_WAIT) : Infinity;
        nextStar = clock + between(STAR_WAIT);
      }
      if (clock >= nextMeteors) {
        nextMeteors = clock + between(METEOR_WAIT);
        turn = side();
        const count = random() < 0.5 ? 2 : 3;
        queue = Array.from({ length: count }, (_, i) => clock + i * between(METEOR_APART));
      }
      while (queue.length && clock >= queue[0]) {
        queue.shift();
        addMeteor(yaw);
      }
      events.shooting = fly(events.shooting, dt);
      events.meteors = fly(events.meteors, dt);
      events.light = Math.max(0, ...events.meteors.map(lightOf));
      const brightest = events.meteors.find((one) => lightOf(one) === events.light);
      if (brightest) events.lightAt = brightest.at;

      const isDay = look.sun.y > 0.05 && look.stars < 0.3;
      if (look.rain > 0.5) [rainedAt, rainbowFor] = [clock, 0];
      const isOpen = look.cover < 0.35 && look.fog < 0.3;
      if (isDay && isOpen && clock - rainedAt < RAIN_COUNTS) [rainbowFor, rainedAt] = [RAINBOW_TIME, -Infinity];
      rainbowFor = isDay && isOpen ? Math.max(0, rainbowFor - dt) : 0;
      events.rainbow = approach(events.rainbow, rainbowFor > 0 ? 1 : 0, dt / FADES);
      const flat = Math.hypot(look.sun.x, look.sun.z) || 1;
      if (look.sun.y > 0) events.rainbowAt = { x: (-look.sun.x / flat) * 0.968, y: -0.25, z: (-look.sun.z / flat) * 0.968 };

      const lights = isClear ? smooth(look.white / 0.2) * (1 - smooth(look.fog * 2)) * (1 - look.snow) : 0;
      events.lights = approach(events.lights, lights, dt / FADES);
      events.ripple.age += dt;
      events.ripple.power = events.ripple.age < 12 ? Math.exp(-events.ripple.age * 0.55) : 0;

      if (look.storm < 0.5) nextTear = Infinity;
      else if (nextTear === Infinity) nextTear = clock + between(TEAR.wait) * 0.4;
      if (clock >= nextTear && clock - flashedAt > AFTER_FLASH) {
        const { x, y, z } = turned(-yaw + (random() - 0.5) * 0.9, 0.42);
        Object.assign(events.tear, { x, y, z });
        tearAge = 0;
        nextTear = clock + TEAR.lasts + between(TEAR.wait);
      }
      tearAge += dt;
      events.tear.power = smooth(tearAge / 3.2) * (1 - smooth((tearAge - TEAR.lasts + 3.2) / 3.2)) * smooth(look.storm * 2);

      const own = beautiesOf(time, look);
      if (isFirst) events.own = own;
      else for (const [name, value] of Object.entries(own)) events.own[name] = approach(events.own[name], value, dt / FADES);
      isFirst = false;

      const [meteor, star] = [brightest ?? events.meteors[0], events.shooting[0]];
      const seen = (kind, direction, power) => ({ kind, direction, power });
      events.now = meteor ? seen('meteor', meteor.at, 1)
        : star ? seen('shootingStar', star.at, 1)
          : events.rainbow > 0.3 ? seen('rainbow', RAINBOW_TOP(events.rainbowAt), events.rainbow)
            : events.lights > 0.3 ? seen('lights', LIGHTS_AT, events.lights) : null;
    },
  };
  return events;
}

// The highest place of the rainbow, where she can look
const RAINBOW_TOP = ({ x, z }) => ({ x: x * 0.91, y: Math.sqrt(1 - (x * 0.91) ** 2 - (z * 0.91) ** 2), z: z * 0.91 });
export const LIGHTS_AT = turned(0.35, 0.5); // the middle of the lights over the snow
