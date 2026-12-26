import test from 'node:test';
import assert from 'node:assert/strict';
import { checkBoss } from '../src/boss.js';
import { checkRegion, REGIONS, SPELL_IDS } from '../src/region-list.js';
import { SPELLS } from '../src/gestures.js';
import testRegion from './region-test.js';

test('the regions of the game keep the rules', () => assert.deepEqual(REGIONS.flatMap(checkRegion), []));
test('the test region keeps them too', () => assert.deepEqual(checkRegion(testRegion), []));
test('the ten spells are those of the game', () => assert.deepEqual(SPELL_IDS, Object.keys(SPELLS)));

test('a region with wrong data is refused', () => {
  const bad = [
    { id: 'Bad One' }, { r: 0 }, { content: 'x.js' }, { level: [{}] }, { ground: [{ r: 3, color: 'sand' }] },
    { grows: [{ r: 3, trees: 2 }] }, { floor: [{ r: 3 }] }, { dunes: { r: 30, high: 9, wide: 20 } }, { pond: { x: 1, z: 1, r: 4, wobble: 0.2 } },
    { quest: { steps: [{ talk: 'a', event: 'b' }], words: testRegion.quest.words } },
    { quest: { ...testRegion.quest, words: { ...testRegion.quest.words, steps: [] } } },
    { quest: { ...testRegion.quest, words: { ...testRegion.quest.words, places: {} } } },
    { people: { a: { name: 'A' } } }, { secrets: { a: { x: 1, z: 1 } } },
  ];
  for (const own of bad) assert.ok(checkRegion({ ...testRegion, ...own }).length > 0, JSON.stringify(own));
});

const nothing = () => {};
const BOSS = {
  id: 'test', name: 'Test', life: 100,
  forms: [{ from: 1, order: ['slam'], rests: 1 }, { from: 0.5, order: ['slam'], rests: 1 }],
  attacks: { slam: { announces: 1, lasts: 0.5, life: 10, begin: nothing, warn: nothing } },
  answers: Object.fromEntries(SPELL_IDS.map((id) => [id, { does: 'x' }])),
  move: nothing, shape: nothing, arena: { middle: { x: 0, z: 0 }, radius: 10 },
  entrance: { long: 8, again: 2, lines: [] }, ending: { kind: 'bursts' }, reward: { id: 'a', name: 'A', about: 'B' },
};

test('a boss that lacks a spell, a warning or a form is refused', () => {
  assert.deepEqual(checkBoss(BOSS), []);
  const { flame, ...nine } = BOSS.answers;
  const bad = [
    { answers: nine }, { attacks: { slam: { ...BOSS.attacks.slam, announces: 0 } } }, { attacks: { slam: { ...BOSS.attacks.slam, warn: undefined } } },
    { forms: BOSS.forms.slice(0, 1) }, { forms: [BOSS.forms[0], { ...BOSS.forms[1], order: ['none'] }] }, { ending: {} },
  ];
  for (const own of bad) assert.ok(checkBoss({ ...BOSS, ...own }).length > 0, JSON.stringify(own));
});

test('no page of a region is too long for the strip', () => {
  for (const { quest } of REGIONS) for (const { say = [] } of quest?.words.steps ?? []) for (const text of say) assert.ok(text.length <= 100, text);
});
