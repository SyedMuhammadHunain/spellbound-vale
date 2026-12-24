import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDay, DAY_LENGTH, lightDirection, TIMES } from '../src/day.js';
import { GROUND_LIGHT, SKY_LIGHT } from '../src/paint.js';

const STEP = 1 / 60;
const run = (day, seconds, seen = () => {}) => { for (let t = 0; t < seconds; t += STEP) { day.update(STEP); seen(); } };

// Presses the key until this weather is there. Time stands still meanwhile.
const press = (day, name) => { do day.nextWeather(); while (day.weather !== name); };

// Every number of a look, one after the other
const numbersOf = (look) => Object.values(look).flatMap((value) => (typeof value === 'number' ? value : value.toArray()));

test('the four times follow each other and take 12 minutes', () => {
  assert.equal(DAY_LENGTH, 720);
  assert.deepEqual(Object.keys(TIMES), ['morning', 'day', 'evening', 'night']);
  const day = createDay();
  const spent = {};
  const order = [];
  for (let t = 0; t < DAY_LENGTH; t++) {
    day.update(1);
    spent[day.time] = (spent[day.time] ?? 0) + 1;
    if (order.at(-1) !== day.time) order.push(day.time);
  }
  assert.deepEqual(order, ['day', 'evening', 'night', 'morning', 'day']);
  for (const [name, seconds] of Object.entries({ morning: 90, day: 300, evening: 120, night: 210 })) {
    assert.ok(Math.abs(spent[name] - seconds) <= 2, `${name} ${spent[name]}`);
  }
});

test('the game starts by day, and looks as it always did', () => {
  const day = createDay();
  const { look } = day;
  assert.equal(day.time, 'day');
  assert.ok(lightDirection.distanceTo(new THREE.Vector3(-0.35, 0.55, -0.75).normalize()) < 0.01);
  assert.equal(look.light.getHexString(), 'fff1d0');
  assert.deepEqual([look.power, look.ambient, look.haze, look.windows], [2.4, 1.9, 1, 0]);
  assert.equal(look.above.getHexString(), SKY_LIGHT.slice(1));
  assert.equal(look.below.getHexString(), GROUND_LIGHT.slice(1));
  assert.equal(look.low.getHexString(), 'c4e8f4');
  assert.equal(look.cloud.getHexString(), 'ffffff');
});

test('nothing jumps, neither by itself nor after the key', () => {
  for (const isHurried of [false, true]) {
    const day = createDay();
    let before = numbersOf(day.look);
    let lightBefore = lightDirection.clone();
    const seen = () => {
      const now = numbersOf(day.look);
      now.forEach((value, i) => {
        assert.ok(Number.isFinite(value) && Math.abs(value - before[i]) < 0.09, `${day.time}: ${before[i]} to ${value}`);
      });
      // The one light turns from the sun into the moon while it is out
      if (lightBefore.distanceTo(lightDirection) > 0.08) assert.ok(day.look.power < 0.05, `light jumps with power ${day.look.power}`);
      before = now;
      lightBefore = lightDirection.clone();
    };
    if (!isHurried) run(day, DAY_LENGTH, seen);
    else for (let i = 0; i < 8; i++) { day.nextTime(); run(day, 5, seen); }
  }
});

test('the key leads to the next time within 4 seconds, also when it is pressed twice', () => {
  const day = createDay();
  for (const name of ['evening', 'night', 'morning', 'day']) {
    day.nextTime();
    run(day, 4.1);
    assert.equal(day.time, name);
  }
  day.nextTime();
  run(day, 1);
  day.nextTime();
  run(day, 4.1);
  assert.equal(day.time, 'night');
});

test('the light never comes from below, and goes on in small steps, so that shadows do not tremble', () => {
  const day = createDay();
  let changes = 0;
  let before = lightDirection.clone();
  run(day, 60, () => {
    if (!before.equals(lightDirection)) changes++;
    before = lightDirection.clone();
  });
  assert.ok(changes > 30 && changes < 180, `${changes} steps in a minute`);
  run(day, DAY_LENGTH, () => assert.ok(lightDirection.y > 0.2 && Math.abs(lightDirection.length() - 1) < 1e-6));
});

test('the sun is up by day and low in the evening, the moon is up at night', () => {
  const day = createDay();
  day.nextTime();
  run(day, 4.1);
  assert.ok(day.look.sun.y > 0.05 && day.look.sun.y < 0.4);
  day.nextTime();
  run(day, 4.1);
  assert.ok(day.look.sun.y < 0 && day.look.moon.y > 0.3);
});

test('stars come out in the dark only, and white things turn blue at night', () => {
  const day = createDay();
  const at = {};
  for (const name of ['evening', 'night', 'morning', 'day']) {
    day.nextTime();
    run(day, 4.1);
    at[name] = { stars: day.look.stars, white: day.look.cloud.clone() };
  }
  assert.deepEqual([at.evening.stars < 0.1, at.night.stars, at.morning.stars, at.day.stars], [true, 1, 0, 0]);
  const { r, b } = at.night.white;
  assert.ok(b > r * 2 && b > 0.2 && r < 0.2, 'dim and blue, not black');
});

test('the key changes the weather softly: clear, rain, storm, snow, fog, clear', () => {
  const day = createDay();
  assert.equal(day.weather, 'clear');
  let before = numbersOf(day.look);
  for (const [name, falls] of [['rain', [1, 0]], ['storm', [1, 0]], ['snow', [0, 1]], ['fog', [0, 0]], ['clear', [0, 0]]]) {
    day.nextWeather();
    assert.equal(day.weather, name);
    run(day, 15.1, () => {
      const now = numbersOf(day.look);
      now.forEach((value, i) => assert.ok(Math.abs(value - before[i]) < 0.09, `${name}: ${before[i]} to ${value}`));
      before = now;
    });
    assert.deepEqual([day.look.rain, day.look.snow], falls);
  }
});

test('land gets wet in 90 s and dries in 2 minutes, turns white in 2.5 and melts in 3', () => {
  const day = createDay();
  const { look } = day;
  const isAbout = (value, goal, what) => assert.ok(Math.abs(value - goal) < 0.02, `${what}: ${value}`);
  press(day, 'rain');
  run(day, 45);
  isAbout(look.wet, 0.5, 'half wet');
  run(day, 46);
  assert.equal(look.wet, 1);
  press(day, 'snow'); // the wet land dries, or freezes
  run(day, 75);
  isAbout(look.white, 0.5, 'half white');
  run(day, 76);
  assert.deepEqual([look.white, look.wet], [1, 0]);
  press(day, 'clear');
  run(day, 90);
  isAbout(look.white, 0.5, 'half melted');
  run(day, 91);
  assert.equal(look.white, 0);
});

test('puddles come last and dry last', () => {
  const day = createDay();
  const { look } = day;
  day.nextWeather();
  run(day, 44);
  assert.equal(look.pools, 0);
  run(day, 25);
  assert.ok(look.pools > 0.3 && look.pools < look.wet, `${look.pools}`);
  run(day, 23);
  assert.equal(look.pools, 1);
  press(day, 'clear');
  run(day, 100, () => assert.ok(look.pools >= look.wet));
  run(day, 21);
  assert.equal(look.pools, 0);
});

test('when the weather changes halfway, the land goes on from where it is', () => {
  const day = createDay();
  press(day, 'snow');
  run(day, 60);
  const { white } = day.look;
  assert.ok(white > 0.35 && white < 0.45);
  press(day, 'clear');
  run(day, STEP);
  assert.ok(Math.abs(day.look.white - white) < 0.001);
  run(day, 30);
  assert.ok(day.look.white > 0.2 && day.look.white < white);
});

test('rain and snow begin with a few drops and take 15 s to fall fully', () => {
  for (const name of ['rain', 'snow']) {
    const day = createDay();
    press(day, name);
    run(day, 3);
    assert.ok(day.look[name] > 0.02 && day.look[name] < 0.2, `${name} ${day.look[name]}`);
    run(day, 12.1);
    assert.equal(day.look[name], 1);
  }
});

test('in every mix one can still see: neither too dark nor too misty', () => {
  const day = createDay();
  for (let time = 0; time < 4; time++) {
    for (let weather = 0; weather < 5; weather++) {
      const { look } = day;
      const { r, g, b } = look.above;
      const name = `${day.time}, ${day.weather}`;
      assert.ok(look.ambient * (r * 0.3 + g * 0.55 + b * 0.15) > 0.28, name);
      assert.ok(Math.exp(-((0.00135 * 1.9 * look.haze * 60) ** 2)) > 0.6, `60 m away in the forest: ${name}`);
      for (const value of numbersOf(look)) assert.ok(value > -1.01 && value < 6, name);
      day.nextWeather();
      run(day, 15.1);
    }
    day.nextTime();
    run(day, 4.1);
  }
});

test('by itself, clear weather lasts 3 to 6 minutes, rain or snow 3 to 5', () => {
  const day = createDay();
  const lasted = [];
  let [since, before] = [0, day.weather];
  for (let t = 0; t < 40 * DAY_LENGTH; t++) {
    day.update(1);
    since++;
    if (day.weather === before) continue;
    lasted.push([before, since]);
    if (before !== 'clear') assert.equal(day.weather, 'clear', 'the sky clears between two of them');
    [since, before] = [0, day.weather];
  }
  for (const [name, seconds] of lasted) {
    const [least, most] = name === 'clear' ? [180, 360] : [180, 300];
    assert.ok(seconds >= least - 1 && seconds <= most + 1, `${name} ${seconds}`);
  }
  for (const name of ['rain', 'snow']) assert.ok(lasted.filter(([own]) => own === name).length > 10, name);
});

test('every mix of time and weather comes by itself and with the keys', () => {
  const day = createDay();
  const seen = new Set();
  for (let t = 0; t < 60 * DAY_LENGTH; t++) { day.update(1); seen.add(`${day.time} ${day.weather}`); }
  assert.equal(seen.size, 16, 'a storm that comes by itself is a part of rain');
  seen.clear();
  for (let time = 0; time < 4; time++) {
    for (let weather = 0; weather < 5; weather++) { day.nextWeather(); run(day, 4.1); seen.add(`${day.time} ${day.weather}`); }
    day.nextTime();
    run(day, 4.1);
  }
  assert.equal(seen.size, 20);
});

test('weather chosen with the key stays for at least 3 minutes', () => {
  for (let i = 0; i < 20; i++) {
    const day = createDay();
    for (let t = 0; t < i * 17; t++) day.update(1);
    const name = day.nextWeather();
    assert.equal(name, day.weather);
    for (let t = 0; t < 179; t++) { day.update(1); assert.equal(day.weather, name); }
  }
});

test('the keys say where they lead', () => {
  const day = createDay();
  assert.deepEqual([day.nextTime(), day.nextTime(), day.nextTime()], ['evening', 'night', 'morning']);
});
