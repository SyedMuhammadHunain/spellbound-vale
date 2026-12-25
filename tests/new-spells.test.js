import test from 'node:test';
import assert from 'node:assert/strict';
import { createCaster, SPELLS } from '../src/gestures.js';
import { createHint } from '../src/hint.js';

function setup() {
  const log = [];
  const caster = createCaster({ cast: (spell) => log.push(spell), release: (thrown) => log.push(thrown ? 'throw' : 'drop') });
  let now = 10;
  const show = (gesture, seconds = 0.6, button = false) => {
    for (let t = 0; t < seconds; t += 0.02) caster.update(gesture, button, (now += 0.02));
  };
  return { log, caster, show, charge: () => caster.charge(now) };
}

test('the spells lie on the keys 1 to 9 and 0, and the old six kept their cooldowns', () => {
  assert.deepEqual(Object.values(SPELLS).map(({ key }) => key), [...'1234567890']);
  assert.deepEqual(Object.values(SPELLS).map(({ cooldown }) => cooldown), [0.8, 1.2, 0.5, 8, 2.5, 1.5, 1.5, 10, 10, 12]);
  assert.equal(new Set(Object.values(SPELLS).map(({ color }) => color)).size, 10);
});

test('ice and black hole have their own signs, which keep the selection', () => {
  const { log, caster, show } = setup();
  show('ILoveYou');
  show(null);
  show('Thumb_Down');
  assert.deepEqual(log, ['ice', 'hole']);
  assert.equal(caster.selected, 'fireball');
});

test('palm and button cast each of the three when it is chosen', () => {
  for (const spell of ['ice', 'hole', 'ball']) {
    const { log, caster, show } = setup();
    caster.select(spell);
    show('Open_Palm');
    show(null, 11);
    show(null, 0.1, true);
    assert.deepEqual(log, [spell, spell]);
  }
});

test('the new signs must be held longer than the old ones', () => {
  const { log, show, charge } = setup();
  show('ILoveYou', 0.3);
  assert.ok(charge() > 0.7 && charge() < 1);
  show('None');
  show('Thumb_Down', 0.3);
  show('None');
  assert.deepEqual(log, []);
  show('Victory', 0.25);
  assert.deepEqual(log, ['lightning']);
});

test('a hand that opens after a pinch by way of a new sign casts nothing', () => {
  for (const sign of ['ILoveYou', 'Thumb_Down']) {
    for (const long of [0.2, 0.5, 1.1]) {
      const { log, show } = setup();
      show('Pinch');
      show(sign, long);
      show('Open_Palm', 1.5);
      assert.deepEqual(log, [], `${sign} for ${long} s`);
      show('None');
      show('Open_Palm', 0.3);
      assert.deepEqual(log, ['fireball']);
    }
  }
});

test('a fist that opens by way of a new sign only throws', () => {
  for (const sign of ['ILoveYou', 'Thumb_Down']) {
    for (const long of [0.2, 0.5, 1.1]) {
      const { log, show } = setup();
      show('Closed_Fist', 1);
      show(sign, long);
      show('Open_Palm', 1.5);
      assert.deepEqual(log, ['telekinesis', 'throw'], `${sign} for ${long} s`);
    }
  }
});

test('while the purple ball grows, the line says to aim', () => {
  const hint = createHint();
  const now = { selected: 'ball', isHolding: false, isDrawing: false, isMouseFree: false, hasCamera: false, seesHand: false };
  assert.equal(hint.at({ ...now, now: 0 }), SPELLS.ball.hints.keys);
  assert.match(hint.at({ ...now, now: 9, isGrowing: true }), /Aim/);
  assert.equal(hint.at({ ...now, now: 10 }), '');
});
