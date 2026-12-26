import './own-story-only.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, STORY_ORDER } from '../src/region-list.js';
import testRegion from './region-test.js';

// Two made-up regions of the story, and the test land
const made = (id) => ({
  id, x: 0, z: 0, r: 10,
  quest: { steps: [{ talk: 'edwin' }, { beat: id }], words: { name: id, about: 'a', waits: 'w', steps: [{ goal: 'g', say: ['s'] }, { goal: 'h' }] }, places: {} },
});
REGIONS.length = 0; // only the made-up ones here
REGIONS.push(made('mummy-king'), made('goblin-king'), testRegion);
const { createSave } = await import('../src/save.js');
const { createQuests, QUESTS } = await import('../src/quests.js');
const { CHATS, PEOPLE_NAMES, QUEST_WORDS, SECRET_WORDS } = await import('../src/story.js');
const { SECRETS } = await import('../src/secrets.js');
const { questPages } = await import('../src/quest-pages.js');

const memory = (start) => {
  let text = start ?? null;
  return { getItem: () => text, setItem: (_, value) => { text = value; } };
};
// A save of today: all six quests done, the Raja beaten
const TODAY = JSON.stringify({ steps: { hat: 3, bread: 6, lights: 3, ring: 4, mountains: 4, dark: 6 }, have: { raja: ['raja'], flame: ['ice', 'wind', 'fight'] }, followed: null, secrets: ['pond', 'tower'], colors: { light: '#ffd75e' }, raja: { lost: 2, beaten: true } });

test('the quests of the regions come in the order of the story, after the sixth', () => {
  assert.deepEqual(Object.keys(QUESTS).slice(6), ['goblin-king', 'mummy-king', 'test-land']);
  assert.ok(STORY_ORDER.indexOf('goblin-king') < STORY_ORDER.indexOf('mummy-king'));
  assert.equal(createQuests(createSave(memory())).stateOf('goblin-king'), 'hidden');
});

test('a save of today loads with everything it had, and the next quest is open', () => {
  const place = memory(TODAY);
  assert.deepEqual(createSave(place).read(), JSON.parse(TODAY));
  const quests = createQuests(createSave(place));
  assert.equal(quests.stateOf('dark'), 'done');
  assert.equal(quests.stateOf('goblin-king'), 'open');
  assert.equal(quests.stateOf('mummy-king'), 'hidden', 'it waits for the one before it');
  assert.equal(quests.goal().quest, 'goblin-king');
});

test('a beat step goes on when the boss is beaten, and the boss is kept', () => {
  const place = memory(TODAY);
  const quests = createQuests(createSave(place));
  quests.heard('edwin', 'goblin-king');
  assert.equal(quests.goal().boss, 'goblin-king');
  assert.deepEqual(quests.boss('goblin-king'), { lost: 0, beaten: false, form: 1 });
  quests.keepBoss('goblin-king', { lost: 1, form: 2 });
  assert.equal(quests.stateOf('goblin-king'), 'running');
  assert.deepEqual(createQuests(createSave(place)).boss('goblin-king'), { lost: 1, beaten: false, form: 2 });
  quests.keepBoss('goblin-king', { beaten: true });
  assert.equal(quests.stateOf('goblin-king'), 'done');
  assert.equal(quests.stateOf('mummy-king'), 'open');
  assert.deepEqual(createQuests(createSave(place)).boss('goblin-king'), { lost: 1, beaten: true, form: 2 });
});

test('a boss beaten before its quest was asked for counts', () => {
  const quests = createQuests(createSave(memory(TODAY)));
  quests.keepBoss('goblin-king', { beaten: true });
  quests.heard('edwin', 'goblin-king');
  assert.equal(quests.stateOf('goblin-king'), 'done');
});

test('a quest can be opened by name, to try it', () => {
  const quests = createQuests(createSave(memory()));
  quests.open('mummy-king');
  assert.equal(quests.stateOf('mummy-king'), 'open');
});

test('starting the story again forgets the bosses too', () => {
  const place = memory(TODAY);
  const quests = createQuests(createSave(place));
  quests.keepBoss('goblin-king', { beaten: true });
  quests.restart();
  assert.equal(quests.boss('goblin-king').beaten, false);
  assert.equal(createSave(place).read().bosses, undefined);
  assert.equal(createSave(place).read().raja, undefined);
});

test('a broken boss record does no harm', () => {
  const read = createSave(memory('{"bosses":{"a":7,"b":{"lost":-1,"beaten":1,"form":"x"},"__proto__":{}}}')).read();
  assert.deepEqual(read.bosses, { b: { lost: 0, beaten: false, form: 1 } });
});

test('the words, people and secrets of a region are in the story', () => {
  assert.equal(QUEST_WORDS['test-land'].name, 'The test land');
  assert.equal(PEOPLE_NAMES.testwen, 'Wen, who tests');
  assert.equal(CHATS.testwen.any.length, 2);
  assert.ok(SECRET_WORDS['test-page'] && Number.isFinite(SECRETS['test-page'].y));
});

test('the book shows the region quests she knows, and only one of those to come', () => {
  const state = (id, i) => ({ id, state: i < 6 ? 'done' : 'hidden', step: QUESTS[id].steps.length });
  const [page] = questPages({ quests: Object.keys(QUESTS).map(state) });
  assert.equal(page.match(/<li class="hidden"/g).length, 1);
});
