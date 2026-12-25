import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sceneAt } from '../src/scenes.js';
import { createEntrance, createLastBlow, END, ENTRANCE, PURPLE_STOP } from '../src/raja-scenes.js';

const run = (scene, seconds) => { for (let t = 0; t < seconds; t += 0.05) scene.update(0.05); };
function entrance(isShort) {
  const said = [];
  const torches = [];
  let done = 0;
  return { said, torches, done: () => done, scene: createEntrance({ isShort, say: (text) => said.push(text), on: { torches: (s) => torches.push(s), done: () => { done += 1; } } }) };
}

test('the entrance takes about nine seconds, with two proud lines, and ends once', () => {
  const e = entrance(false);
  run(e.scene, ENTRANCE.long - 0.5);
  assert.equal(e.done(), 0);
  run(e.scene, 2);
  assert.equal(e.done(), 1);
  assert.equal(e.said.length, 2);
  assert.ok(e.torches.every((s, i) => s >= (e.torches[i - 1] ?? 0)), 'torches only get brighter');
});

test('it can be skipped, and is short after a lost fight', () => {
  const e = entrance(false);
  run(e.scene, 1);
  e.scene.skip();
  e.scene.skip();
  assert.equal(e.done(), 1);
  assert.equal(e.torches.at(-1), 1);
  const short = entrance(true);
  run(short.scene, 3);
  assert.equal(short.done(), 1);
  assert.equal(short.said.length, 1);
});

test('the last blow: line, silence, burst, fire, red light, in this order', () => {
  const seen = [];
  const note = (name) => () => { if (!seen.includes(name)) seen.push(name); };
  const on = Object.fromEntries(['stop', 'line', 'bursts', 'fire', 'knees', 'laughs', 'red', 'done'].map((name) => [name, note(name)]));
  const scene = createLastBlow({ say() {}, on });
  run(scene, END.long + 0.2);
  assert.deepEqual(seen, ['stop', 'line', 'bursts', 'fire', 'knees', 'laughs', 'red', 'done']);
  assert.ok(END.bursts - END.silence >= 1, 'a second of silence');
  assert.ok(sceneAt(PURPLE_STOP.cast, 1).world < 0.05, 'time stands');
});
