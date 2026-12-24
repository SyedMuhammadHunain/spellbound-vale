import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave } from '../src/save.js';

export function store(start) {
  const kept = new Map(start === undefined ? [] : [['wizard-hands-story', start]]);
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
}
const EMPTY = { steps: {}, have: {}, followed: null, secrets: [], colors: {} };

test('without anything kept, the story is at its beginning', () => assert.deepEqual(createSave(store()).read(), EMPTY));

test('what was written is there again after a reload', () => {
  const place = store();
  const story = { steps: { hat: 2 }, have: { lights: ['0', '3'] }, followed: 'hat', secrets: ['fall'], colors: { light: 'rose' } };
  createSave(place).write(story);
  assert.deepEqual(createSave(place).read(), story);
});

test('a broken save starts a new story, and the good parts of a half broken one stay', () => {
  for (const text of ['', '{', 'null', '7', '"hat"', '[]', '{"steps":7,"have":null,"secrets":"fall","colors":[],"followed":{}}', '{"steps":{"hat":-1,"bread":"done","ring":1.5,"lights":1e99}}']) {
    assert.deepEqual(createSave(store(text)).read(), EMPTY, text);
  }
  const { steps, secrets, have } = createSave(store('{"steps":{"hat":3,"bread":null},"secrets":["top",5,"top"],"have":{"lights":["1",2]}}')).read();
  assert.deepEqual([steps, secrets, have], [{ hat: 3 }, ['top'], { lights: ['1'] }]);
});

test('names that are no names of the story do no harm', () => {
  const story = createSave(store('{"steps":{"__proto__":4,"constructor":2},"have":{"__proto__":["x"]}}')).read();
  assert.equal({}.x, undefined);
  assert.equal(Object.getPrototypeOf(story.steps), Object.prototype);
});

test('a browser that keeps nothing does not stop the game', () => {
  const closed = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } };
  for (const save of [createSave(closed), createSave(null)]) {
    save.write(EMPTY);
    assert.deepEqual(save.read(), EMPTY);
  }
});
