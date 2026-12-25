import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDesertCreatures, DESERT_GROUPS, MOST_AWAKE, registerDesertCreatures } from '../src/desert-creatures.js';
import { groundHeight } from '../src/ground.js';
import { forms } from '../src/creature-forms.js';
import { checkAttacks, checkSides, checkGroups, checkSpells, setup } from './creature-arena.js';

registerDesertCreatures();

for (const kind of ['sand-eel', 'scarab-swarm', 'wrapped-guard']) {
  test(`${kind}: every attack is announced and lands`, () => checkAttacks(kind));
  test(`${kind}: ten spells, ten answers, and it can be beaten`, () => checkSpells(kind));
}

test('of an eel under the sand only the fin is seen', () => {
  const game = setup('sand-eel', { far: 14 });
  game.fight.end();
  game.play(3);
  const { pieces } = game.foes.bodies.get(game.creature);
  const seen = pieces.filter((p) => p.position.y > 30.05);
  assert.ok(seen.length > 0 && seen.every((p) => p.limb === 'fin' || p.limb === 'tail'), seen.map((p) => p.shape).join());
});

test('the groups sleep in the desert, at most 6 awake, and wake when she comes', () => {
  checkGroups(createDesertCreatures, DESERT_GROUPS, { most: MOST_AWAKE, floorAt: groundHeight });
});

test('left pieces are as large as right ones', () => checkSides(forms));
