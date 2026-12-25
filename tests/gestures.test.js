import test from 'node:test';
import assert from 'node:assert/strict';
import { createCaster, SPELLS } from '../src/gestures.js';

function setup() {
  const log = [];
  const caster = createCaster({
    cast: (spell) => log.push(spell),
    release: (thrown) => log.push(thrown ? 'throw' : 'drop'),
    refuse: (spell) => log.push(`not yet: ${spell}`),
  });
  let now = 10;
  // Shows one gesture for a while, at 50 steps per second.
  const show = (gesture, seconds = 0.4, button = false) => {
    for (let t = 0; t < seconds; t += 0.02) caster.update(gesture, button, (now += 0.02));
  };
  return { log, caster, show };
}

test('open palm casts the selected spell', () => {
  const { log, caster, show } = setup();
  show('Open_Palm');
  show('None');
  caster.select('lightning');
  show('Open_Palm');
  assert.deepEqual(log, ['fireball', 'lightning']);
});

test('a very short gesture is ignored', () => {
  const { log, show } = setup();
  show('Open_Palm', 0.1);
  show('None');
  assert.deepEqual(log, []);
});

test('a shortcut casts its own spell and keeps the selection', () => {
  const { log, caster, show } = setup();
  show('Victory');
  show('Pointing_Up');
  show('Thumb_Up');
  assert.deepEqual(log, ['lightning', 'storm', 'heal']);
  assert.equal(caster.selected, 'fireball');
});

test('opening a fist throws and does not also cast', () => {
  const { log, show } = setup();
  show('Closed_Fist', 1);
  show('Open_Palm', 1.5);
  assert.deepEqual(log, ['telekinesis', 'throw']);
});

test('losing the hand drops gently', () => {
  const { log, show } = setup();
  show('Closed_Fist');
  show(null);
  assert.deepEqual(log, ['telekinesis', 'drop']);
});

test('the button casts, holds and throws without a camera', () => {
  const { log, caster, show } = setup();
  show(null, 0.1, true);
  caster.select('telekinesis');
  show(null, 1, false);
  show(null, 1, true);
  show(null, 0.1, false);
  assert.deepEqual(log, ['fireball', 'telekinesis', 'throw']);
});

test('cooldown limits how often a held palm casts', () => {
  const { log, show } = setup();
  show('Open_Palm', 0.2 + SPELLS.fireball.cooldown * 2.5);
  assert.equal(log.length, 3);
});

test('the wheel goes around in both directions', () => {
  const { caster } = setup();
  caster.selectNext(-1);
  assert.equal(caster.selected, 'flame');
  caster.selectNext(1);
  assert.equal(caster.selected, 'fireball');
});

test('nothing more is cast once the gesture is gone', () => {
  const { log, show } = setup();
  show('Victory', 0.2 + SPELLS.lightning.cooldown - 0.04);
  show(null, 1);
  assert.deepEqual(log, ['lightning']);
});

test('with slash selected, palm and button cast nothing by themselves', () => {
  const { log, caster, show } = setup();
  caster.select('slash');
  show('Open_Palm', 1);
  show('None', 1, true);
  assert.deepEqual(log, []);
});

test('opening the fingers after a pinch does not cast a fireball', () => {
  const { log, show } = setup();
  show('Pinch');
  show('None', 0.3);
  show('Open_Palm', 1.5);
  assert.deepEqual(log, []);
  show('None', 0.3);
  show('Open_Palm');
  assert.deepEqual(log, ['fireball']);
});

test('slash has a cooldown like the other spells', () => {
  const { caster } = setup();
  assert.equal(caster.spend('slash', 10), true);
  assert.equal(caster.spend('slash', 10.1), false);
  assert.equal(caster.spend('slash', 10 + SPELLS.slash.cooldown), true);
});

test('a fist right after a flicker of pinch still picks things up', () => {
  const { log, show } = setup();
  show('Pinch', 0.05);
  show('Closed_Fist');
  assert.deepEqual(log, ['telekinesis']);
});

test('nothing is cast while a slash is on its way', () => {
  const { log, caster, show } = setup();
  caster.pauseUntil(10.6);
  show('Victory', 0.5);
  show(null, 0.02, true);
  assert.deepEqual(log, []);
  show('Victory', 0.4);
  assert.deepEqual(log, ['lightning']);
});

test('a press that is over before the next picture still casts, once', () => {
  const { log, caster, show } = setup();
  caster.press();
  show(null, 1.5);
  assert.deepEqual(log, ['fireball']);
});

test('a very short press takes a thing and lets it go', () => {
  const { log, caster, show } = setup();
  caster.select('telekinesis');
  caster.press();
  show(null, 0.1);
  assert.deepEqual(log, ['telekinesis', 'throw']);
});

test('a press while the spell is not ready is refused and does nothing later', () => {
  const { log, caster, show } = setup();
  caster.press();
  show(null, 0.1);
  caster.press();
  show(null, 2);
  assert.deepEqual(log, ['fireball', 'not yet: fireball']);
});

test('holding the button is refused at most once for each press', () => {
  const { log, caster, show } = setup();
  caster.press();
  show(null, SPELLS.fireball.cooldown * 1.5, true);
  assert.deepEqual(log, ['fireball', 'fireball']);
});

test('a press while she lies on the ground is forgotten', () => {
  const { log, caster, show } = setup();
  caster.press();
  caster.stop(10);
  show(null, 1);
  assert.deepEqual(log, []);
});

test('a gift makes the next spell ready at once, but only that one', () => {
  const { log, caster, show } = setup();
  show('None', 0.1, true);
  show('None', 0.1);
  caster.gift();
  assert.equal(caster.cooldownLeft('fireball', 10.3), 0);
  show('None', 0.1, true);
  show('None', 0.1);
  show('None', 0.1, true);
  assert.deepEqual(log.filter((entry) => entry === 'fireball').length, 2);
  assert.ok(caster.cooldownLeft('fireball', 10.6) > 0);
});
