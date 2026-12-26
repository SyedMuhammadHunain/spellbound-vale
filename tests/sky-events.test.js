import test from 'node:test';
import assert from 'node:assert/strict';
import { beautiesOf, createSkyEvents, RAINBOW_TIME } from '../src/sky-events.js';

const NIGHT = { stars: 1, cover: 0, rain: 0, snow: 0, storm: 0, fog: 0, white: 0, sun: { x: 0.35, y: -0.55, z: 0.75 }, clock: 610 };
const DAY = { ...NIGHT, stars: 0, sun: { x: -0.35, y: 0.55, z: -0.75 }, clock: 255 };
const RAIN = { rain: 1, cover: 1 };
const under = (look) => ({ ...look, stars: 0, cover: 1, rain: 1 });

// Runs for some seconds and calls look() after each step.
function run(events, seconds, look, watch = () => {}, step = 0.05) {
  for (let t = 0; t < seconds; t += step) {
    events.update(step, typeof look === 'function' ? look(t) : look, 0);
    watch(t);
  }
}
const angle = (a, b) => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));

test('shooting stars come every 10 to 25 s in a clear night, fast and mostly where she looks', () => {
  const events = createSkyEvents();
  const [starts, seen] = [[], new Set()];
  let ahead = 0;
  run(events, 1800, NIGHT, (t) => {
    for (const star of events.shooting) {
      if (seen.has(star)) continue;
      seen.add(star);
      starts.push(t);
      assert.ok(star.lasts < 1 && star.lasts > 0.3);
      assert.ok(star.at.y > 0.2, 'above the mountains');
      if (-star.at.z > 0.35) ahead++; // yaw 0 looks to -z
    }
  });
  const gaps = starts.slice(1).map((t, i) => t - starts[i]).filter((gap) => gap > 3); // a second one may follow at once
  assert.ok(gaps.every((gap) => gap > 9 && gap < 26), `${Math.min(...gaps)} ${Math.max(...gaps)}`);
  assert.ok(gaps.length < starts.length - 5, 'some come in pairs');
  assert.ok(ahead > starts.length * 0.75);
});

test('meteors are two or three, slow, one behind the other, and go down only behind the mountains', () => {
  const events = createSkyEvents();
  const flights = new Map();
  let clock = 0;
  run(events, 1500, NIGHT, (t) => {
    clock = t;
    for (const meteor of events.meteors) {
      if (!flights.has(meteor)) flights.set(meteor, { from: t, way: [], last: null });
      const flight = flights.get(meteor);
      if (flight.last) assert.ok(angle(flight.last, meteor.at) < 0.03, 'never jumps');
      flight.last = { ...meteor.at };
      flight.way.push(meteor.at.y);
      flight.lasts = meteor.lasts;
    }
  });
  const all = [];
  for (const flight of flights.values()) {
    if (all.length && flight.from - all.at(-1).at(-1).from < 6) all.at(-1).push(flight);
    else all.push([flight]);
  }
  // A group that the end of the run cuts in two tells nothing: whole are those that began early enough for the last of
  // three (at most 4.6 s after the first) to have gone down (at most 9 s)
  const groups = all.filter(([first]) => first.from < clock - 14);
  const list = groups.flat();
  for (const flight of list) {
    assert.ok(flight.lasts >= 6 && flight.lasts <= 9, `${flight.lasts}`);
    const high = flight.way.slice(0, Math.floor(flight.way.length * 0.6));
    assert.ok(Math.min(...high) > 0.21, 'above the mountains for most of its way');
    assert.ok(flight.way.at(-1) < 0.03, 'then behind them');
  }
  assert.ok(groups.length >= 5);
  for (const group of groups) assert.ok(group.length === 2 || group.length === 3, `${group.length}`);
  for (let i = 1; i < groups.length; i++) {
    const wait = groups[i][0].from - groups[i - 1][0].from;
    assert.ok(wait > 118 && wait < 252, `${wait}`);
  }
});

test('nothing falls by day or under clouds', () => {
  for (const look of [DAY, under(NIGHT)]) {
    const events = createSkyEvents();
    run(events, 400, look, () => assert.equal(events.shooting.length + events.meteors.length, 0));
  }
});

test('after nightfall the first shooting star comes at once and the first meteors soon', () => {
  for (let n = 0; n < 20; n++) {
    const events = createSkyEvents();
    let [star, meteor] = [null, null];
    run(events, 60, (t) => ({ ...NIGHT, stars: Math.min(1, t / 4) }), (t) => {
      if (events.shooting.length) star ??= t;
      if (events.meteors.length) meteor ??= t;
    });
    assert.ok(star < 5, `${star}`);
    assert.ok(meteor < 40, `${meteor}`);
  }
});

test('the light of the meteors rises and sinks softly, and is there only with them', () => {
  const events = createSkyEvents();
  let [last, most] = [0, 0];
  run(events, 300, NIGHT, () => {
    assert.ok(Math.abs(events.light - last) < 0.06, `${events.light} after ${last}`);
    if (!events.meteors.length) assert.ok(events.light < 0.05);
    [last, most] = [events.light, Math.max(most, events.light)];
  });
  assert.ok(most > 0.6 && most <= 1);
});

test('others can learn what is in the sky and where', () => {
  const events = createSkyEvents();
  const kinds = new Set();
  run(events, 260, NIGHT, () => {
    if (!events.now) return;
    kinds.add(events.now.kind);
    const { x, y, z } = events.now.direction;
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-3);
  });
  assert.deepEqual([...kinds].sort(), ['meteor', 'shootingStar']);
});

test('a rainbow stands opposite the sun after rain by day, and stays about 90 s', () => {
  const events = createSkyEvents();
  run(events, 60, { ...DAY, ...RAIN });
  assert.equal(events.rainbow, 0);
  let [there, last] = [0, 0];
  run(events, 200, DAY, () => {
    assert.ok(Math.abs(events.rainbow - last) <= 0.05 / 3 * 1.6, 'fades in and out in 3 s or more');
    last = events.rainbow;
    if (last > 0.5) there += 0.05;
  });
  assert.ok(Math.abs(there - RAINBOW_TIME) < 12, `${there}`);
  const { x, z } = events.rainbowAt;
  assert.ok((x * DAY.sun.x + z * DAY.sun.z) / Math.hypot(x, z) / Math.hypot(DAY.sun.x, DAY.sun.z) < -0.99);
  assert.equal(events.rainbow, 0);
});

test('there is no rainbow at night, without rain, or long after it', () => {
  for (const [first, then] of [[RAIN, NIGHT], [{}, DAY], [{ snow: 1, cover: 1 }, DAY]]) {
    const events = createSkyEvents();
    run(events, 60, { ...DAY, ...first });
    run(events, 100, then, () => assert.equal(events.rainbow, 0));
  }
  const events = createSkyEvents(); // it rains, the night comes and goes
  run(events, 60, { ...NIGHT, ...RAIN, stars: 0 });
  run(events, 300, NIGHT);
  run(events, 60, DAY, () => assert.equal(events.rainbow, 0));
});

test('the rainbow also comes when the key has led through other weathers', () => {
  const events = createSkyEvents();
  run(events, 10, { ...DAY, ...RAIN });
  run(events, 20, { ...DAY, snow: 1, cover: 1 });
  run(events, 20, DAY);
  assert.ok(events.rainbow > 0.9);
});

test('the lights come in a clear night while snow lies, always, and only then', () => {
  const lightsIn = (look) => {
    const events = createSkyEvents();
    let last = 0;
    run(events, 30, look, () => { assert.ok(Math.abs(events.lights - last) < 0.03); last = events.lights; });
    return events.lights;
  };
  assert.ok(lightsIn({ ...NIGHT, white: 0.6 }) > 0.9);
  assert.ok(lightsIn({ ...NIGHT, white: 0.12 }) > 0.4, 'after a short snow too');
  for (const look of [NIGHT, { ...DAY, white: 1 }, { ...NIGHT, white: 1, snow: 1, cover: 1, stars: 0 }, { ...NIGHT, white: 1, fog: 1 }]) assert.equal(lightsIn(look), 0, JSON.stringify(look));
});

test('a spell sends a wave through the lights, which runs out', () => {
  const events = createSkyEvents();
  run(events, 10, { ...NIGHT, white: 1 });
  assert.equal(events.ripple.power, 0);
  events.answer({ x: 1, y: 0, z: 0 });
  events.update(0.05, { ...NIGHT, white: 1 }, 0);
  assert.ok(events.ripple.power > 0.8 && events.ripple.x === 1);
  run(events, 8, { ...NIGHT, white: 1 });
  assert.ok(events.ripple.power < 0.02);
});

const TIMES = { morning: 36, day: 255, evening: 438, night: 594 };
const WEATHERS = { clear: {}, rain: RAIN, storm: { ...RAIN, storm: 1 }, snow: { snow: 1, cover: 1, white: 1 }, fog: { fog: 0.85, cover: 0.2 } };
test('each of the 20 mixes of time and weather has its own beauty, and no two are the same', () => {
  const all = new Map();
  for (const [time, clock] of Object.entries(TIMES)) {
    for (const [weather, sky] of Object.entries(WEATHERS)) {
      const own = beautiesOf(clock, { ...NIGHT, stars: time === 'night' && !sky.cover ? 1 : 0, ...sky });
      const seen = Object.keys(own).filter((name) => own[name] > 0.3).sort();
      assert.ok(seen.length > 0, `${time} ${weather} has nothing of its own`);
      const key = seen.join(' ');
      assert.ok(!all.has(key), `${time} ${weather} is like ${all.get(key)}: ${key}`);
      all.set(key, `${time} ${weather}`);
    }
  }
  assert.equal(all.size, 20);
});
