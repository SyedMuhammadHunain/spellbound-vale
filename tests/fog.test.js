import test from 'node:test';
import assert from 'node:assert/strict';
import { createDay } from '../src/day.js';

const STEP = 0.05;
const run = (day, seconds, seen = () => {}) => { for (let t = 0; t < seconds; t += STEP) { day.update(STEP); seen(); } };
const press = (day, name) => { do day.nextWeather(); while (day.weather !== name); };
const until = (day, time) => { while (day.time !== time) day.nextTime(), run(day, 4.1); };

test('fog comes in 25 s and is thickest in the morning, thinnest by day', () => {
  const thick = {};
  for (const time of ['morning', 'day', 'evening', 'night']) {
    const day = createDay();
    until(day, time);
    press(day, 'fog');
    run(day, 5);
    assert.ok(day.look.fog > 0 && day.look.fog < 0.3, `${time} ${day.look.fog}`);
    run(day, 20.1);
    thick[time] = day.look.fog;
    press(day, 'clear');
    run(day, 25.1);
    assert.equal(day.look.fog, 0, time);
  }
  assert.ok(thick.morning > 0.9 && thick.day < thick.evening && thick.day < thick.night && thick.day > 0.5, JSON.stringify(thick));
  assert.ok(thick.evening < thick.morning && thick.night < thick.morning);
});

test('after rain at night there is light mist in the morning, gone by day; without rain there is none', () => {
  for (const isWet of [true, false]) {
    const day = createDay();
    until(day, 'night');
    if (isWet) { press(day, 'rain'); run(day, 80); press(day, 'clear'); }
    let most = 0;
    while (day.time === 'night') { press(day, 'clear'); run(day, 1); }
    while (day.time === 'morning') { press(day, 'clear'); run(day, 1, () => { most = Math.max(most, day.look.fog); }); }
    if (isWet) assert.ok(most > 0.2 && most < 0.36, `${most}`);
    else assert.equal(most, 0);
    run(day, 40);
    assert.equal(day.look.fog, 0);
  }
});
