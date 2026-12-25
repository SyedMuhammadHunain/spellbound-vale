import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSkyCreatures, MOST_AWAKE, registerSkyCreatures, SKY_GROUPS, TEMPLE_FLOOR } from '../src/sky-temple-creatures.js';
import { forms } from '../src/creature-forms.js';
import { checkAttacks, checkSides, checkGroups, checkSpells, setup } from './creature-arena.js';

registerSkyCreatures();

for (const kind of ['stone-guardian', 'mirror-moths', 'cloud-ram']) {
  test(`${kind}: every attack is announced and lands`, () => checkAttacks(kind));
  test(`${kind}: ten spells, ten answers, and it can be beaten`, () => checkSpells(kind));
}

test('a guardian without its right arm only stamps', () => {
  const game = setup('stone-guardian', { far: 2 });
  game.play(2);
  game.creature.loses('armR');
  const used = new Set();
  game.play(30, () => { if (game.creature.state === 'announcing') used.add(game.creature.move); });
  assert.deepEqual([...used], ['stamp']);
});

test('they stand on the floor in the air, all on the terrace, at most 6 awake', () => {
  checkGroups(createSkyCreatures, SKY_GROUPS, { most: MOST_AWAKE, floorAt: () => TEMPLE_FLOOR });
  for (const { x, z, r } of SKY_GROUPS) assert.ok(Math.hypot(x + 95, z + 335) + r <= 18);
});

test('left pieces are as large as right ones', () => checkSides(forms));
