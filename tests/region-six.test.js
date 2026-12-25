import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, STORY_ORDER } from '../src/region-list.js';

REGIONS.push(...['goblin-king', 'demon-rani'].map((id) => ({
  id, x: 0, z: 0, r: 10,
  quest: { steps: [{ talk: 'edwin' }, { beat: id }], words: { name: id, about: 'a', waits: 'w', steps: [{ goal: 'g', say: ['s'] }, { goal: 'h' }] } },
})));
const { createSave } = await import('../src/save.js');
const { createQuests } = await import('../src/quests.js');

test('the last quest opens only when all six before it are beaten', () => {
  let text = JSON.stringify({ steps: { dark: 6, 'goblin-king': 2 }, bosses: { 'goblin-king': { beaten: true } } });
  const quests = createQuests(createSave({ getItem: () => text, setItem: (_, value) => { text = value; } }));
  const before = STORY_ORDER.slice(0, -1);
  for (const id of before.slice(0, -1)) quests.keepBoss(id, { beaten: true });
  assert.equal(quests.stateOf('demon-rani'), 'hidden');
  quests.keepBoss(before.at(-1), { beaten: true });
  assert.equal(quests.stateOf('demon-rani'), 'open');
});
