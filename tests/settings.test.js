import test from 'node:test';
import assert from 'node:assert/strict';
import { createSettings, lookSpeed, NORMAL } from '../src/settings.js';

function store(start) {
  const kept = new Map(start === undefined ? [] : [['wizard-hands', start]]);
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
}

test('without anything kept, all is normal', () => {
  const settings = createSettings(store());
  for (const [name, value] of Object.entries(NORMAL)) assert.equal(settings.get(name), value);
  assert.equal(NORMAL.graphics, 'high');
  assert.equal(NORMAL.view, 'eyes');
});

test('what is chosen is there again the next time', () => {
  const place = store();
  const settings = createSettings(place);
  settings.set('graphics', 'low');
  settings.set('mouse', 80);
  settings.set('view', 'behind');
  settings.set('calm', true);
  const next = createSettings(place);
  assert.deepEqual(['graphics', 'mouse', 'view', 'calm', 'camera'].map(next.get), ['low', 80, 'behind', true, false]);
});

test('broken values fall back to the normal ones, and the good ones beside them stay', () => {
  for (const text of ['', '{', 'null', '7', '"low"', '[]', '{"graphics":"ultra","mouse":"fast","calm":1,"view":null}', '{"mouse":null}']) {
    const settings = createSettings(store(text));
    for (const [name, value] of Object.entries(NORMAL)) assert.equal(settings.get(name), value, `${text}: ${name}`);
  }
  const settings = createSettings(store('{"graphics":"__proto__","mouse":70,"other":3}'));
  assert.equal(settings.get('graphics'), 'high');
  assert.equal(settings.get('mouse'), 70);
});

test('numbers stay within their limits, and nonsense is not taken', () => {
  const settings = createSettings(store('{"mouse":9999}'));
  assert.equal(settings.get('mouse'), 100);
  settings.set('mouse', -5);
  assert.equal(settings.get('mouse'), 0);
  settings.set('mouse', NaN);
  assert.equal(settings.get('mouse'), 0);
  settings.set('graphics', 'best');
  assert.equal(settings.get('graphics'), 'high');
});

test('a browser that keeps nothing does not stop the game', () => {
  const closed = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } };
  const settings = createSettings(closed);
  settings.set('graphics', 'medium');
  assert.equal(settings.get('graphics'), 'medium');
  createSettings(null).set('calm', true);
});

test('who listens is told at once, only of what is new, and of everything that is set back', () => {
  const place = store('{"graphics":"low","mouse":20}');
  const settings = createSettings(place);
  const told = [];
  settings.listen((name, value) => told.push([name, value]));
  settings.set('graphics', 'low');
  settings.set('graphics', 'medium');
  assert.deepEqual(told.splice(0), [['graphics', 'medium']]);
  settings.reset();
  assert.deepEqual(told, [['graphics', 'high'], ['mouse', NORMAL.mouse]]);
  assert.equal(createSettings(place).get('mouse'), NORMAL.mouse);
});

test('what is only looked at for a moment is not kept', () => {
  const place = store();
  const settings = createSettings(place);
  settings.set('view', 'behind', false);
  assert.equal(settings.get('view'), 'behind');
  settings.set('mouse', 60);
  assert.equal(createSettings(place).get('view'), 'eyes');
  assert.equal(createSettings(place).get('mouse'), 60);
});

test('a computer that asks for less movement gets it, until something else is chosen', () => {
  const place = store();
  const settings = createSettings(place, { calm: true });
  assert.equal(settings.get('calm'), true);
  settings.set('calm', false);
  assert.equal(createSettings(place, { calm: true }).get('calm'), false);
});

test('the middle of the slider is the speed of today, and both ends are far from it', () => {
  assert.equal(lookSpeed(50), 1);
  assert.ok(lookSpeed(0) < 0.4 && lookSpeed(0) > 0.1);
  assert.ok(lookSpeed(100) > 2.5 && lookSpeed(100) < 5);
});

test('sound: on, with music 60, sounds 80 and voices 70, kept and within 0 to 100', () => {
  const place = store();
  const settings = createSettings(place);
  assert.deepEqual(['sound', 'music', 'sounds', 'voices'].map(settings.get), [true, 60, 80, 70]);
  settings.set('music', 250);
  settings.set('sounds', -1);
  settings.set('voices', 35);
  settings.set('sound', false);
  settings.set('sound', 'loud');
  assert.deepEqual(['sound', 'music', 'sounds', 'voices'].map(createSettings(place).get), [false, 100, 0, 35]);
});
