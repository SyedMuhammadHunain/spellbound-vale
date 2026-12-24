import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave } from '../src/save.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { strengthAt, widthAt } from '../src/guide-light.js';
import { askTwice } from '../src/quest-pages.js';
import { goalLine } from '../src/story-view.js';
import { QUEST_WORDS } from '../src/story.js';

test('the line at the edge tells what to do, and how much of it is done', () => {
  const quests = createQuests(createSave(null));
  assert.deepEqual(goalLine(quests.goal()), { title: QUEST_WORDS.hat.name, text: QUEST_WORDS.hat.steps[0].goal });
  quests.heard('sanna', 'lights');
  quests.happened('lantern', '1');
  assert.match(goalLine(quests.goal()).text, /1 \/ 5/);
  for (const id of Object.keys(QUESTS)) quests.story.steps[id] = QUESTS[id].steps.length;
  assert.deepEqual(goalLine(quests.goal()), { title: '', text: '' });
});

test('the golden light is gone where it leads to, and grows wider with the way', () => {
  assert.equal(strengthAt(5), 0);
  assert.equal(strengthAt(60), 1);
  assert.ok(widthAt(500) > widthAt(50) * 2);
});

test('the story starts again only when it is asked for twice', () => {
  let count = 0;
  const ask = askTwice(() => count++);
  assert.equal(ask.press(0), 'sure');
  assert.equal(count, 0);
  assert.equal(ask.press(9), 'sure', 'much later it asks again');
  assert.equal(count, 0);
  assert.equal(ask.press(11), 'done');
  assert.equal(count, 1);
  ask.press(12);
  assert.equal(count, 1);
});
