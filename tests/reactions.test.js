import test from 'node:test';
import assert from 'node:assert/strict';
import { AGAIN, REACTIONS, createReactions } from '../src/reactions.js';
import { CASTS } from '../src/casts.js';
import { LOOKS, MORE_LOOKS } from '../src/face.js';

const STEP = 1 / 60;
function setup() {
  const reactions = createReactions();
  const seen = [];
  const live = (seconds, state = {}) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      const { name, look, act } = reactions.update(STEP, state);
      if (name && seen.at(-1)?.name !== name) seen.push({ name, looks: [], acts: [] });
      if (name && seen.at(-1).looks.at(-1) !== look) seen.at(-1).looks.push(look);
      if (name && act && seen.at(-1).acts.at(-1) !== act) seen.at(-1).acts.push(act);
    }
    return reactions.now;
  };
  return { reactions, live, seen };
}

const EVENTS = Object.keys(REACTIONS).filter((name) => !REACTIONS[name].when);
const STATES = {
  rain: { rain: 1 },
  snow: { snow: 1 },
  star: { star: { x: 1, y: 1, z: 0 } },
  rainbow: { rainbow: { x: 1, y: 1, z: 0 } },
  friend: { friend: { x: 1, y: 0, z: 0 } },
  tired: {},
};

test('every line of the table has its reaction, with looks that her face knows', () => {
  for (const name of ['chosen', 'blast', 'miss', 'thrown', 'refused', ...Object.keys(STATES)]) assert.ok(REACTIONS[name], name);
  for (const [name, { steps }] of Object.entries(REACTIONS)) {
    assert.equal(steps[0][0], 0, name);
    for (const [, look] of steps) assert.ok(look in LOOKS || look in MORE_LOOKS, `${name}: ${look}`);
  }
});

test('each reaction comes with its cause, and ends by itself', () => {
  for (const name of EVENTS) {
    const { reactions, live, seen } = setup();
    live(1);
    assert.equal(reactions.now.name, null);
    reactions.react(name);
    assert.equal(live(STEP).name, name);
    live(REACTIONS[name].time + 0.1);
    assert.equal(reactions.now.name, null, name);
    assert.equal(reactions.now.look, 'calm');
    assert.deepEqual(seen.map((one) => one.name), [name]);
  }
  for (const [name, state] of Object.entries(STATES)) {
    const { live, seen } = setup();
    live(name === 'tired' ? 40 : 4, state);
    assert.equal(seen[0]?.name, name);
  }
});

test('a great blast: first the hat and shut eyes, then wow', () => {
  const { reactions, live, seen } = setup();
  reactions.react('blast');
  live(5);
  assert.deepEqual(seen[0], { name: 'blast', looks: ['shut', 'wow'], acts: ['hat'] });
});

test('a key or a spell ends every reaction at once', () => {
  for (const name of EVENTS) {
    const { reactions, live } = setup();
    reactions.react(name);
    live(0.3);
    reactions.stop();
    assert.deepEqual([reactions.now.name, reactions.now.look, reactions.now.act, reactions.now.share], [null, 'calm', null, 0], name);
  }
  for (const [name, state] of Object.entries(STATES)) {
    const { reactions, live } = setup();
    while (reactions.now.name !== name) live(STEP, state);
    reactions.stop();
    assert.equal(reactions.now.name, null);
    assert.equal(live(0.5, state).name, null, `${name} does not come back at once`);
  }
});

test('the same reaction does not come again within 20 seconds, also when it was cut short; only every hit of a fight shows', () => {
  assert.ok(AGAIN >= 20);
  for (const name of Object.keys(REACTIONS)) for (const isCut of [false, true]) {
    const { reactions, live } = setup();
    const starts = [];
    let was = null;
    for (let time = 0; time < 150; time += STEP) {
      if (EVENTS.includes(name)) reactions.react(name);
      const { name: now } = live(STEP, STATES[name]);
      if (now === name && was !== name) starts.push(time);
      was = now;
      if (isCut && now && starts.length === 1) reactions.stop();
    }
    assert.ok(starts.length >= 2, `${name} comes again later`);
    for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= (name === 'stagger' ? 1 : 20), `${name} after ${starts[i] - starts[i - 1]} s`);
  }
});

test('while she walks or casts, her hands and feet are the player\'s: only her face answers', () => {
  for (const state of [{ isStill: false }, { isBusy: true }]) {
    const { reactions, live, seen } = setup();
    live(60, { ...state, rain: 1, snow: 1, friend: { x: 1, y: 0, z: 0 } });
    assert.equal(seen.length, 0);
    reactions.react('blast');
    live(5, state);
    assert.deepEqual(seen, [{ name: 'blast', looks: ['shut', 'wow'], acts: [] }]);
  }
});

test('what began while she stood ends when she walks off', () => {
  const { live } = setup();
  assert.equal(live(2, STATES.friend).name, 'friend');
  assert.equal(live(STEP, { ...STATES.friend, isStill: false }).name, null);
});

test('the stronger cause wins, and the weaker one is not lost for 20 seconds', () => {
  const { reactions, live } = setup();
  reactions.react('refused');
  live(0.2);
  reactions.react('thrown');
  assert.equal(live(0.2).name, 'thrown');
  reactions.react('miss');
  assert.equal(live(0.2).name, 'thrown');
  live(REACTIONS.thrown.time);
  reactions.react('miss');
  assert.equal(live(0.2).name, 'miss');
});

test('she points to where the thing in the sky is, also when it moves', () => {
  const { live } = setup();
  const star = { x: 1, y: 1, z: 0 };
  live(2, { star });
  assert.deepEqual(live(STEP, { star }).to, star);
  const later = { x: 0, y: 1, z: 1 };
  assert.deepEqual(live(STEP, { star: later }).to, later);
  assert.deepEqual(live(STEP, {}).to, later, 'when it is gone she still points there');
});

test('long standing makes her tired, a key makes her awake', () => {
  const { reactions, live, seen } = setup();
  live(15);
  reactions.stop();
  live(15);
  assert.equal(seen.length, 0);
  live(20);
  assert.equal(seen[0].name, 'tired');
  assert.deepEqual(seen[0].looks, ['yawn', 'tired', 'glad']);
});

test('the share comes and goes softly', () => {
  const { reactions, live } = setup();
  reactions.react('refused');
  let last = 0;
  for (let i = 0; i < REACTIONS.refused.time * 60; i++) {
    const { share } = live(STEP);
    assert.ok(Math.abs(share - last) < 0.2);
    last = share;
  }
  assert.ok(last < 0.1);
});

test('a spell shows its pose at once, whatever she does, until it is over or she falls', () => {
  for (const spell of Object.keys(CASTS)) {
    const { reactions, live } = setup();
    live(1);
    reactions.react('thrown');
    reactions.cast(spell);
    assert.equal(live(0.2, { isStill: false, isBusy: true }).act, spell);
    reactions.stop(); // a key that is no spell
    reactions.react('blast'); // her own blast does not take the pose away
    assert.equal(live(STEP, { isStill: false, isBusy: true }).act, spell);
    reactions.react('stagger');
    assert.equal(live(STEP).name, 'stagger', 'a hit does');
    reactions.cast(spell);
    assert.equal(live(STEP, { isDown: true }).name, null);
    reactions.cast(spell);
    reactions.cast(spell); // it may come again at once
    live(CASTS[spell].time + 0.1);
    assert.equal(reactions.now.name, null);
  }
});

test('what happens during the pose of a spell comes after it: her dance when the last blow has won, or wow after her blast', () => {
  const { reactions, live, seen } = setup();
  live(1);
  reactions.cast('fireball');
  live(0.3);
  reactions.react('dance');
  reactions.react('refused'); // weaker, so it does not take the place of the dance
  assert.equal(live(0.1).name, 'fireball');
  assert.equal(live(CASTS.fireball.time).name, 'dance');
  assert.deepEqual(seen.map(({ name }) => name), ['fireball', 'dance']);
  reactions.cast('ice');
  reactions.react('blast');
  reactions.stop(); // a key: she goes on
  live(CASTS.ice.time + 0.1);
  assert.equal(reactions.now.name, null);
});
