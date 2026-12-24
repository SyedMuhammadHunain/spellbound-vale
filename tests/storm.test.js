import test from 'node:test';
import assert from 'node:assert/strict';
import { createDay } from '../src/day.js';
import { FADES_IN, GROWS_IN, stormCurve, stormIn } from '../src/storm.js';

const STEP = 0.05;
const run = (day, seconds, seen = () => {}) => { for (let t = 0; t < seconds; t += STEP) { day.update(STEP); seen(); } };
const press = (day, name) => { do day.nextWeather(); while (day.weather !== name); };

test('a storm grows in 4 soft steps, from nothing to full', () => {
  assert.deepEqual([stormCurve(0), stormCurve(1)], [0, 1]);
  let rests = 0;
  let isResting = true;
  for (let t = 0.002; t <= 1; t += 0.002) {
    const step = stormCurve(t) - stormCurve(t - 0.002);
    assert.ok(step >= 0 && step < 0.01, `${t}: ${step}`);
    if (step < 1e-6 && !isResting) rests++;
    isResting = step < 1e-6;
  }
  assert.equal(rests, 4);
});

test('about every second rain has a storm, which ends before the rain', () => {
  assert.equal(stormIn(200), null);
  let storms = 0;
  for (let lasts = 180; lasts <= 300; lasts++) {
    const storm = stormIn(lasts);
    if (!storm) continue;
    storms++;
    const full = storm.until - storm.from - GROWS_IN;
    assert.ok(storm.from >= 30 && full >= 59 && full <= 121, `${lasts}: full for ${full}`);
    assert.ok(storm.until + FADES_IN < lasts);
  }
  assert.ok(storms > 50 && storms < 70);
});

test('after the key a storm takes a minute to grow, stays 3 minutes, and dies down to rain before it clears', () => {
  const day = createDay();
  const { look } = day;
  press(day, 'storm');
  run(day, 8);
  assert.ok(look.storm > 0.03, 'it begins at once');
  run(day, 22);
  assert.ok(look.storm > 0.3 && look.storm < 0.7, `${look.storm}`);
  run(day, 31);
  assert.equal(look.storm, 1);
  run(day, 118);
  assert.equal(day.weather, 'storm');
  let fromFull = 0;
  while (day.weather === 'storm') run(day, 1);
  assert.equal(day.weather, 'rain');
  while (look.storm > 0) { run(day, 1); fromFull++; }
  assert.ok(fromFull > 40 && fromFull < 60, `${fromFull}`);
  assert.equal(look.rain, 1, 'it still rains');
  run(day, 40);
  assert.equal(day.weather, 'clear');
});

test('the storm is never stronger than the rain, and there is none in other weather', () => {
  const day = createDay();
  for (let i = 0; i < 12; i++) {
    day.nextWeather();
    run(day, 13 + i * 9, () => assert.ok(day.look.storm <= day.look.rain && day.look.storm >= 0));
    if (!['rain', 'storm'].includes(day.weather)) { run(day, 16); assert.equal(day.look.storm, 0, day.weather); }
  }
});

test('storms come by themselves, inside of rain', () => {
  const day = createDay();
  let [rains, storms, before, most] = [0, 0, 'clear', 0];
  for (let t = 0; t < 60 * 720; t++) {
    day.update(1);
    assert.notEqual(day.weather, 'storm');
    if (day.weather === 'rain' && before !== 'rain') { rains++; most = 0; }
    if (day.weather === 'rain') most = Math.max(most, day.look.storm);
    if (day.weather !== 'rain' && before === 'rain' && most > 0) { storms++; assert.equal(most, 1); }
    before = day.weather;
  }
  assert.ok(storms / rains > 0.3 && storms / rains < 0.7, `${storms} of ${rains}`);
});

test('the key goes on to snow when a storm has come by itself', () => {
  for (let i = 0; i < 400; i++) {
    const day = createDay();
    day.nextWeather();
    for (let t = 0; t < 120; t++) day.update(1);
    if (day.look.storm < 1) continue;
    assert.equal(day.nextWeather(), 'snow');
    return;
  }
  assert.fail('no storm came');
});

test('puddles get wider in a storm and shrink slowly; snow brings a light wind', () => {
  const day = createDay();
  const { look } = day;
  press(day, 'storm');
  run(day, 140);
  assert.ok(look.flood > 0.9 && look.wind === 1, `${look.flood}`);
  press(day, 'snow');
  run(day, 60);
  assert.ok(look.flood > 0.3 && look.flood < 0.7);
  assert.ok(look.wind > 0.2 && look.wind < 0.4);
});
