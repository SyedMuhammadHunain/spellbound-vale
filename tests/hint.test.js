import test from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS } from '../src/gestures.js';
import { TIMES } from '../src/day.js';
import { createHint, SKY_NAMES } from '../src/hint.js';

const calm = { selected: 'fireball', isHolding: false, isDrawing: false, isMouseFree: false, hasCamera: false, seesHand: false };
function setup(start = {}) {
  const hint = createHint();
  let state = { ...calm, ...start };
  const at = (now, changes = {}) => hint.at({ ...(state = { ...state, ...changes }), now });
  return { hint, at };
}

test('every spell says how to cast it, with the camera and without', () => {
  for (const { hints } of Object.values(SPELLS)) assert.ok(hints.camera && hints.keys);
});

test('choosing a spell shows its hint for four seconds', () => {
  const { at } = setup();
  assert.equal(at(0), SPELLS.fireball.hints.keys);
  assert.equal(at(4.1), '');
  assert.equal(at(5, { selected: 'slash' }), SPELLS.slash.hints.keys);
  assert.equal(at(8.9), SPELLS.slash.hints.keys);
  assert.equal(at(9.1), '');
});

test('with the camera on, the hint is about the hand', () => {
  const { at } = setup({ hasCamera: true, seesHand: true });
  assert.equal(at(0), SPELLS.fireball.hints.camera);
});

test('turning the camera on shows the hint again, for the hand', () => {
  const { at } = setup();
  at(0);
  at(5);
  assert.equal(at(6, { hasCamera: true, seesHand: true }), SPELLS.fireball.hints.camera);
});

test('while a line is drawn or a thing is held, the next step is shown', () => {
  const { at } = setup();
  at(0);
  assert.match(at(10, { isDrawing: true }), /chhoro/);
  assert.match(at(60), /chhoro/);
  assert.equal(at(61, { isDrawing: false }), '');
  assert.match(at(62, { isHolding: true }), /chhoro/);
  assert.match(at(63, { hasCamera: true, seesHand: true }), /[Hh]aath/);
});

test('what the game has to say goes first, then gives way', () => {
  const { hint, at } = setup();
  hint.say('Camera shuru ho raha hai...', Infinity);
  assert.equal(at(0), 'Camera shuru ho raha hai...');
  assert.equal(at(100), 'Camera shuru ho raha hai...');
  hint.say('Tayyar!', 7);
  assert.equal(at(100), 'Tayyar!');
  assert.equal(at(107.1), '');
});

test('a free mouse is explained until it is locked', () => {
  const { at } = setup();
  assert.match(at(0, { isMouseFree: true }), /Mouse azad hai/);
  assert.match(at(50), /Mouse azad hai/);
  assert.equal(at(51, { isMouseFree: false }), '');
});

test('who plays with the hand is not bothered with the mouse when choosing a spell', () => {
  const { at } = setup({ hasCamera: true, seesHand: true, isMouseFree: true });
  assert.equal(at(0), SPELLS.fireball.hints.camera);
  assert.match(at(5), /Mouse azad hai/);
});

test('a missing hand is asked for once, and again only after it was there', () => {
  const { at } = setup({ hasCamera: true });
  at(0);
  assert.match(at(5.1), /camera ke saamne/);
  assert.equal(at(20), '');
  assert.equal(at(40), '');
  at(41, { seesHand: true });
  at(42, { seesHand: false });
  assert.equal(at(45), '');
  assert.match(at(46.2), /camera ke saamne/);
});

test('every time and every weather has a name to show', () => {
  for (const name of [...Object.keys(TIMES), 'clear', 'rain', 'storm', 'snow', 'fog']) assert.match(SKY_NAMES[name], /^[A-Z][a-z ]+$/);
  assert.deepEqual([SKY_NAMES.night, SKY_NAMES.snow], ['Raat', 'Barf']);
  assert.deepEqual([SKY_NAMES.storm, SKY_NAMES.fog], ['Toofani baarish', 'Dhund']);
});
