import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDragonCreatures, DRAGON_GROUPS, MOST_AWAKE, registerDragonCreatures } from '../src/dragon-creatures.js';
import { groundHeight } from '../src/ground.js';
import { forms } from '../src/creature-forms.js';
import { checkAttacks, checkSides, checkGroups, checkSpells, setup } from './creature-arena.js';

registerDragonCreatures();

for (const kind of ['ember-lizard', 'rock-kite']) {
  test(`${kind}: every attack is announced and lands`, () => checkAttacks(kind));
  test(`${kind}: ten spells, ten answers, and it can be beaten`, () => checkSpells(kind));
}

test('the lizard spits a spark that is slow', () => {
  const game = setup('ember-lizard', { far: 9 });
  let speed = 0;
  game.play(15, () => { for (const light of game.pack.lights) speed = Math.max(speed, light.velocity.length()); });
  assert.ok(speed > 0 && speed <= 6.01, `${speed}`);
});

test('a kite flies, and comes down to her when it dives', () => {
  const game = setup('rock-kite');
  let high = 0;
  let low = Infinity;
  game.play(20, () => {
    if (game.creature.state === 'roaming') high = Math.max(high, game.creature.up);
    if (game.creature.state === 'attacking') low = Math.min(low, game.creature.up);
  });
  assert.ok(high > 2 && low < 1, `${high} and ${low}`);
});

test('the groups sleep on the path, at most 6 awake, and wake when she comes', () => {
  checkGroups(createDragonCreatures, DRAGON_GROUPS, { most: MOST_AWAKE, floorAt: groundHeight });
});

test('left pieces are as large as right ones', () => checkSides(forms));
