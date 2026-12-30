// The living air: weather, hour, place and region around her. The sounds are in sounds/nature.js.
//   airAt(happens)     a pure function: which loops and calls belong here and now, how dull, how much echo
//   createNature(...)  plays it through `sound`: slow changes, at most MOST_LOOPS loops, calls, thunder
//   createSurroundings(game)  what happens, told from the game's own objects
// happens: { feet, head, time, rain, snow, storm, wind, fog, flash, isAway, underRoof, trees, isBehindFall, isFighting, eyes }
//   head: where she hears from. trees: 0..1, how much she stands among them. flash: of the lightning, 0..1.

import { DARK, HALL } from './dark-places.js';
import { FALL_TIME, fallAt } from './falling-water.js';
import { courses, dryAt, groundHeight, isUnderwater, pondRadius, PONDS, shoreDistance } from './ground.js';
import { PYRAMID, roomAt } from './pyramid-plan.js';
import { TEMPLE } from './region-goddess.js';
import { REGIONS } from './region-list.js';
import PART, { keepBed } from './sounds/nature.js';
import { MARKET } from './town.js';

export const MOST_LOOPS = 8;
export const ICE_CAVE = { x: -42, z: -356, r: 3.2, high: 3.6 }; // see ice-cave.js
const SOUND_SPEED = 343; // metres per second
const NEAR_THUNDER = 160; // metres; closer than this the crack is heard
const CALM_FLASH = 2; // seconds: a second flash and a bolt's own light are not another thunder
const LOOK_EVERY = 0.1; // seconds between two looks around
const FADES = { underwater: 0.8, rain: 4, place: 2 }; // seconds from silent to full
const slowness = (name) => (name === 'underwater' || name === 'drips' || name === 'air-pyramid' ? FADES.underwater
  : ['river', 'lake', 'fountain', 'fall-big', 'fall-small', 'frogs', 'rain-water', 'rain-roof'].includes(name) ? FADES.place : FADES.rain);
const GUSTY = new Set(['wind-soft', 'wind-strong', 'leaves']);
const EDGE = 40; // metres beyond a region in which its air fades away

const clamp = (v) => Math.min(1, Math.max(0, v));
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x, z, y) => ({ x, y: y ?? groundHeight(x, z) + 0.5, z });

// ---- the places of water -------------------------------------------------------------------------------------

function steepest(course, count, room) {
  const found = [];
  for (const place of [...course].sort((a, b) => b.slope - a.slope)) {
    if (found.every((other) => apart(other, place) > room)) found.push(place);
    if (found.length === count) break;
  }
  return found.map((p) => at(p.x, p.z, p.level));
}
const foot = fallAt(FALL_TIME, 0);
export const WATERS = {
  fountain: at(MARKET.x, MARKET.z, groundHeight(MARKET.x, MARKET.z) + 1.5),
  bigFall: { x: foot.x, y: foot.y, z: foot.z },
  smallFalls: steepest(courses[1], 2, 30), // where the river steps down
};
const HOW_LOUD = [0.6, 1, 0.45]; // the stream on the mountain, the river, the canal
const nearest = (places, from) => places.reduce((best, p) => (!best || apart(p, from) < apart(best, from) ? p : best), null);
const RIVER = courses.flatMap((course, n) => course.map((p) => ({ x: p.x, y: p.level, z: p.z, loud: HOW_LOUD[n] })));

// The nearest point of the shore of the nearest of these waters; in the water, her own place
function shoreOf(ponds, { x, z }) {
  let best = null;
  for (const pond of ponds) {
    const far = -shoreDistance(pond, x, z);
    if (best && far >= best.far) continue;
    const angle = Math.atan2(z - pond.z, x - pond.x);
    const out = pondRadius(pond, angle);
    best = { far, x: far > 0 ? pond.x + Math.cos(angle) * out : x, y: pond.height, z: far > 0 ? pond.z + Math.sin(angle) * out : z };
  }
  return best;
}
const LAKES = () => PONDS.filter((pond) => pond.wobble || pond.isOfRegion);

// ---- echo and regions ---------------------------------------------------------------------------------------

const inRect = (feet, middle, wide, long) => Math.abs(feet.x - middle.x) < wide / 2 && Math.abs(feet.z - middle.z) < long / 2;

// Closed places: nothing of the weather is heard well there
function closedAt({ feet, isBehindFall }) {
  const room = roomAt(feet.x, feet.z);
  if (room && feet.y < groundHeight(PYRAMID.x, PYRAMID.z) + room.high) return { echo: 0.5, kind: 'pyramid' };
  if (inRect(feet, HALL, HALL.wide, HALL.long) && feet.y < groundHeight(HALL.x, HALL.z) + 10) return { echo: 0.4, kind: 'hall' };
  if (apart(feet, ICE_CAVE) < ICE_CAVE.r && feet.y < groundHeight(ICE_CAVE.x, ICE_CAVE.z) + ICE_CAVE.high) return { echo: 0.4, kind: 'cave' };
  if (isBehindFall) return { echo: 0.45, kind: 'cave' };
  return null;
}
const onTemple = ({ x, y, z }) => Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 19.5 && y > TEMPLE.floor - 2 && y < TEMPLE.floor + 10;

// How much echo is where she is, 0..1
export function echoAt(happens) {
  if (happens.isAway) return 0;
  return closedAt(happens)?.echo ?? (onTemple(happens.feet) ? 0.2 : 0);
}

const regionOf = Object.fromEntries(REGIONS.map((region) => [region.id, region]));
const shareOf = (id, feet) => clamp((regionOf[id].r + EDGE - apart(feet, regionOf[id])) / EDGE);
// Each region: its loops, and its call with the mean seconds between two
const AIRS = {
  dragons: { loop: 'air-dragons', call: 'call-eagle', every: 25 },
  goddess: { loop: 'air-temple', call: 'call-chime', every: 14 },
  'goblin-king': { loop: 'air-market', call: 'call-clink', every: 7 },
  'beast-people': { loop: 'air-jungle', call: 'call-whoop', every: 14 },
  'stone-giant': { loop: 'air-hills', call: 'call-pebbles', every: 16 },
  'mummy-king': { loop: 'air-desert' },
  'demon-rani': { loop: 'air-rani', call: 'call-toll', every: 20 },
  dark: { loop: 'air-dark', call: 'call-creak', every: 13 },
};

// ---- what belongs here and now --------------------------------------------------------------------------------

export function airAt(happens) {
  const { feet, head, time, rain, snow, storm, wind, fog, isAway, underRoof, trees, isBehindFall, isFighting, eyes = head } = happens;
  const loops = {};
  const calls = [];
  const want = (name, loud, place) => { if (loud > 0.02) loops[name] = { name, loud: Math.min(1, loud), at: place }; };
  const calm = isFighting ? 0 : 1; // before a boss the birds fall silent
  const call = (name, mean, loud, radius = 25) => { if (loud * calm > 0.05) calls.push({ name, mean, least: Math.min(4, mean / 2), loud, radius }); };

  const under = !isAway && [head, eyes].some((ear) => isUnderwater(ear.x, ear.y, ear.z));
  const closed = isAway ? null : closedAt({ feet, isBehindFall });
  const echo = echoAt(happens);
  const dull = under ? 0.85 : Math.max(0.35 * fog, 0.15 * snow);

  // The island in the air is far from all the land: only its own air
  if (isAway) {
    want(AIRS['demon-rani'].loop, 1);
    want('wind-soft', 0.6);
    call(AIRS['demon-rani'].call, AIRS['demon-rani'].every, 1, 50);
    return { loops, calls, echo, dull };
  }

  const open = (closed ? 0.2 : 1) * (under ? 0.25 : 1); // how much of the world outside comes in
  const hush = (1 - 0.65 * snow) * (1 - 0.45 * fog);
  const dry = dryAt(feet.x, feet.z);
  const wet = rain * (1 - dry);
  const desert = shareOf('mummy-king', feet);
  const dark = clamp((DARK.r - apart(feet, DARK) + 10) / 35);
  const alive = (1 - desert) * (1 - dark);
  const high = clamp((feet.y - 20) / 40);
  const green = trees * (1 - desert);

  // Wind and leaves
  want('wind-soft', (0.45 + 0.4 * high + 0.15 * (1 - green)) * (1 - 0.6 * wind) * (1 - 0.3 * fog) * open);
  want('wind-strong', Math.max(storm, wind) * open);
  want('leaves', green * (0.45 + 0.55 * wind) * hush * open * (1 - 0.5 * wet));

  // Rain, by what it falls on
  const roof = underRoof || closed ? 1 : 0;
  const falling = wet * (1 - 0.75 * roof) * open;
  want('rain-light', falling * (1 - 0.8 * storm));
  want('rain-heavy', falling * storm);
  want('rain-roof', wet * roof * (closed ? 0.4 : 1) * (under ? 0.25 : 1));
  want('rain-leaves', falling * green);
  want('snow-hush', snow * (1 - dry) * open);

  // Birds and night voices
  const birdsong = { morning: 1, day: 0.55, evening: 0.2, night: 0 }[time] * alive * hush * (1 - 0.95 * wet) * open * calm;
  want('birds', birdsong);
  if (time === 'morning') call('chirp', 6, birdsong * (0.4 + 0.6 * trees), 18);
  if (time === 'day') call('chirp', 16, birdsong * trees, 18);
  want('crickets', { morning: 0, day: 0, evening: 1, night: 0.55 }[time] * (1 - desert * 0.6) * (1 - dark * 0.7) * (1 - 0.9 * wet) * (1 - snow) * open * calm);
  const night = time === 'night' ? 1 : 0;
  call('owl', dark > 0.5 ? 9 : 18, night * (1 - desert) * (1 - 0.7 * wet) * (closed ? 0 : 1) * (0.6 + 0.4 * Math.max(trees, dark)), 35);

  // Water, each at its own place
  const lake = shoreOf(LAKES(), feet);
  const pond = shoreOf(PONDS, feet);
  const running = nearest(RIVER, feet);
  const through = under ? 0.3 : closed ? 0.6 : 1;
  const water = (name, loud, place) => { if (place && apart(place, feet) < PART[name].reach) want(name, loud * through * (1 - 0.3 * snow) * (1 - 0.3 * fog), place); };
  water('lake', 1, lake);
  water('river', running.loud, running);
  water('fountain', 1, WATERS.fountain);
  water('fall-big', 1, WATERS.bigFall);
  water('fall-small', 1, nearest(WATERS.smallFalls, feet));
  water('frogs', { morning: 0, day: 0, evening: 0.5, night: 1 }[time] * (1 - snow) * (1 - 0.5 * storm) * calm, pond);
  const surface = [lake, pond, running].filter((w) => w && (w.far ?? apart(w, feet)) < 14);
  if (surface.length) want('rain-water', falling, at(surface[0].x, surface[0].z, surface[0].y));
  if (under) want('underwater', 1);

  // Caves and halls
  if (closed?.kind === 'cave') want('drips', 0.9);

  // The air of the region she is in
  for (const [id, air] of Object.entries(AIRS)) {
    let share = id === 'dark' ? dark : shareOf(id, feet);
    if (id === 'demon-rani') share = apart(feet, regionOf[id]) < regionOf[id].r ? 1 : 0; // only at her sign
    if (id === 'goddess') share *= clamp((feet.y - TEMPLE.floor * 0.5) / 20); // up in the clouds, not at the lake
    if (share === 0) continue;
    const inPyramid = closed?.kind === 'pyramid';
    want(inPyramid && id === 'mummy-king' ? 'air-pyramid' : air.loop, share * (inPyramid ? 1 : open) * (1 - 0.4 * wet));
    if (air.call && !closed) call(air.call, air.every, share * open);
  }
  return { loops, calls, echo, dull };
}

// ---- playing it ------------------------------------------------------------------------------------------------

// How loud a loop comes to her ears, by the same rule as sound.js
function heard({ name, loud, at: place }, ears) {
  const { reach = 40, near = reach / 10, loud: own = 1 } = PART[name];
  if (!place) return loud * own;
  const far = Math.hypot(place.x - ears.x, place.y - ears.y, place.z - ears.z);
  return loud * own * (far <= near ? 1 : far >= reach ? 0 : ((reach - far) / (reach - near)) ** 2);
}

// Has the loops that are made in code written by a worker. Without it each is made when it is first heard.
function prepareBeds() {
  if (!globalThis.Worker) return;
  const worker = new Worker(new URL('./nature-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => (data.isDone ? worker.terminate() : keepBed(data.seed, data.samples));
}

// prepare(): asked for once, after the first click
export function createNature({ sound, listen, random = Math.random, prepare = prepareBeds }) {
  const live = new Map(); // name -> { voice, loud, goal, at, to }
  const waits = new Map(); // call -> seconds until the next
  let air = null;
  let untilLook = 0;
  let happens = null;
  let lastNow = sound.now;
  let clock = 0;
  let flashedAt = -Infinity;
  let wasFlash = false;
  let isPrepared = false;
  const gust = { now: 0.8, to: 0.8, left: 0 };

  const wait = (mean, least) => least - Math.log(1 - random() * 0.999) * (mean - least);

  function look() {
    happens = listen();
    air = airAt(happens);
    const ranked = Object.values(air.loops)
      .map((one) => ({ ...one, rank: heard(one, happens.head) * (live.has(one.name) ? 1.2 : 1) }))
      .filter((one) => one.rank > 0.005)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, MOST_LOOPS);
    for (const one of live.values()) one.goal = 0;
    for (const { name, loud, at: place } of ranked) {
      if (!live.has(name)) live.set(name, { voice: null, loud: 0, at: place && { ...place }, to: place });
      const one = live.get(name);
      one.goal = loud;
      one.to = place;
    }
  }

  function playLoops(dt) {
    for (const [name, one] of live) {
      const step = dt / slowness(name);
      one.loud += Math.min(step, Math.max(-step, one.goal - one.loud));
      if (one.to && one.at) { // the nearest point of a river moves: follow it softly
        const share = Math.min(1, dt * 4);
        for (const axis of ['x', 'y', 'z']) one.at[axis] += (one.to[axis] - one.at[axis]) * share;
      }
      if (one.loud <= 0 && one.goal === 0) { // stopped, not only silent
        one.voice?.stop(0.1);
        live.delete(name);
        continue;
      }
      if (one.loud <= 0) continue;
      const loud = one.loud * (GUSTY.has(name) ? gust.now : 1);
      if (!one.voice) one.voice = sound.loop(name, { loud, at: one.at, fadeIn: 2 });
      else one.voice.set({ loud, at: one.at }, 0.2);
    }
  }

  function playCalls(dt) {
    for (const { name, mean, least, loud, radius } of air.calls) {
      let left = waits.get(name) ?? wait(mean, least) * random();
      left -= dt;
      if (left <= 0) {
        const [angle, far] = [random() * Math.PI * 2, radius * (0.3 + 0.7 * random())];
        const { head } = happens;
        sound.play(name, { loud, at: { x: head.x + Math.cos(angle) * far, y: head.y + 2 + 6 * random(), z: head.z + Math.sin(angle) * far } });
        left = wait(mean, least);
      }
      waits.set(name, left);
    }
  }

  // Thunder of a flash that far away, from that side
  function roll(far, way, loud) {
    const { head } = happens;
    sound.play(far < NEAR_THUNDER ? 'thunder-near' : 'thunder-far', {
      delay: far / SOUND_SPEED, loud,
      at: { x: head.x + way.x * 6, y: head.y + 2, z: head.z + way.z * 6 },
    });
  }

  return {
    get playing() { return [...live].filter(([, one]) => one.voice).map(([name]) => name); },
    // A bolt has struck at this point
    thunder(point) {
      if (!happens) return;
      const [x, z] = [point.x - happens.head.x, point.z - happens.head.z];
      const far = Math.hypot(x, z);
      flashedAt = clock;
      roll(far, { x: x / (far || 1), z: z / (far || 1) }, Math.max(0.45, 1 - far / 500));
    },

    // Once for each picture. dt: seconds; without it, what the sound's own clock says.
    update(dt = Math.min(0.1, Math.max(0, sound.now - lastNow))) {
      lastNow = sound.now;
      if (!isPrepared && sound.now) {
        isPrepared = true;
        prepare();
      }
      clock += dt;
      if ((untilLook -= dt) <= 0) {
        untilLook = LOOK_EVERY;
        look();
      }
      if ((gust.left -= dt) <= 0) {
        gust.left = 2 + 5 * random();
        gust.to = 0.5 + 0.6 * random();
      }
      const step = dt * 0.25;
      gust.now += Math.min(step, Math.max(-step, gust.to - gust.now));

      sound.setEcho(air.echo);
      sound.setDull(air.dull); // her ears only: the music stays clear
      playLoops(dt);
      playCalls(dt);

      const isFlash = happens.flash > 0.05; // a flash in the clouds, somewhere far
      if (isFlash && !wasFlash && clock - flashedAt > CALM_FLASH) {
        const angle = random() * Math.PI * 2;
        roll(500 + 900 * random(), { x: Math.cos(angle), z: Math.sin(angle) }, 0.4 + 0.3 * random());
      }
      if (isFlash) flashedAt = clock;
      wasFlash = isFlash;
    },
  };
}

// ---- what the game tells ------------------------------------------------------------------------------------

const CELL = 16; // metres
const AMONG = 8; // trees close by are "among trees"

export function createSurroundings({ player, camera, day, thunder, realm, waterfall, isUnderRoof, combat, trees }) {
  const grid = new Map();
  const key = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  for (const { x, z, height } of trees) if (height > 3) grid.set(key(x, z), (grid.get(key(x, z)) ?? 0) + 1);
  function among({ x, z }) {
    let count = 0;
    for (const dx of [-CELL, 0, CELL]) for (const dz of [-CELL, 0, CELL]) count += (grid.get(key(x + dx, z + dz)) ?? 0) * (dx || dz ? 0.4 : 1);
    return clamp(count / AMONG);
  }
  let looks = 0;
  let underRoof = false;
  return () => {
    const { feet } = player;
    const head = camera.position;
    if (looks++ % 3 === 0) underRoof = isUnderRoof(head);
    const { rain, snow, storm, wind, fog } = day.look;
    return {
      feet, head, eyes: player.eyes, time: day.time, rain, snow, storm, wind, fog, flash: thunder.power,
      isAway: realm.isAway, underRoof, trees: among(feet), isBehindFall: waterfall.isBehind(feet), isFighting: combat.fight.isOn,
    };
  };
}
