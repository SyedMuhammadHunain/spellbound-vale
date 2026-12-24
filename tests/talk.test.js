import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave } from '../src/save.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { BEHIND, FOREST } from '../src/quest-places.js';
import { QUEST_WORDS } from '../src/story.js';
import { createTalk } from '../src/talk.js';

const store = () => { let text = null; return { getItem: () => text, setItem: (_, value) => { text = value; } }; };
// A village of people who stand still, 20 metres apart
function begin(steps = {}) {
  const quests = createQuests(createSave(store()));
  Object.assign(quests.story.steps, steps);
  const ids = ['pim', 'berta', 'tomlin', 'osk', 'sanna', 'bram', 'edwin', 'hilda'];
  const by = Object.fromEntries(ids.map((id, i) => [id, { id, x: i * 20, y: 0, z: 0, mode: 'work' }]));
  let listener = null;
  const people = {
    by,
    near: ({ x, z }) => ids.map((id) => by[id]).find((person) => person.mode !== 'flee' && Math.hypot(person.x - x, person.z - z) < 3) ?? null,
    listen(id) {
      if (listener && listener.mode === 'talk') listener.mode = 'work';
      listener = id ? by[id] : null;
      if (listener) listener.mode = 'talk';
    },
  };
  const talk = createTalk({ people, quests, now: () => ({}) });
  const press = (feet) => { if (talk.isNear(feet)) talk.use(); };
  const at = (id) => ({ x: by[id].x + 1, y: 0, z: 0 });
  return { quests, by, talk, at, press };
}

test('E near somebody begins a talk, E goes on, and after the last page it is over', () => {
  const { talk, at, quests, press } = begin();
  talk.update(0.1, at('pim'));
  assert.match(talk.words, /^E: .*Pim$/);
  assert.equal(talk.shown, null);
  const { say } = QUEST_WORDS.hat.steps[0];
  for (const text of say) {
    press(at('pim'));
    assert.equal(talk.shown.text, text);
    assert.ok(talk.shown.name.includes('Pim'));
  }
  assert.equal(quests.doneOf('hat'), 0, 'not before the last page is read');
  press(at('pim'));
  assert.equal(talk.shown, null);
  assert.equal(quests.doneOf('hat'), 1);
});

test('nobody near: E is left for something else', () => {
  const { talk, press } = begin();
  assert.equal(talk.isNear({ x: 500, y: 0, z: 0 }), false);
});

test('walking away, or danger, ends it, and the step is not done', () => {
  for (const end of ['walk', 'danger']) {
    const { talk, at, by, quests, press } = begin();
    press(at('pim'));
    if (end === 'danger') by.pim.mode = 'flee';
    talk.update(0.1, end === 'walk' ? { x: 8, y: 0, z: 6 } : at('pim'));
    assert.equal(talk.shown, null, end);
    assert.equal(quests.doneOf('hat'), 0);
    assert.equal(by.pim.mode, end === 'walk' ? 'work' : 'flee');
  }
});

test('Edwin points, waits until she has really looked, and then goes on by himself', () => {
  const done = Object.fromEntries(['hat', 'bread', 'lights', 'ring'].map((id) => [id, QUESTS[id].steps.length]));
  const { talk, at, by, quests, press } = begin(done);
  const { steps } = QUEST_WORDS.mountains;
  for (let i = 0; i < steps[0].say.length; i++) press(at('edwin'));
  assert.equal(talk.shown.text, steps[0].say.at(-1));
  assert.equal(by.edwin.point, BEHIND);
  assert.equal(quests.goal().look, BEHIND, 'the look counts from this moment on');
  press(at('edwin'));
  assert.equal(talk.shown.text, steps[0].say.at(-1), 'he does not stop pointing');
  assert.equal(talk.shown.waits, true);
  for (let t = 0; t < 1; t += 0.1) { quests.update(0.1, at('edwin'), { x: 1, y: 0, z: 0 }); talk.update(0.1, at('edwin')); }
  assert.equal(talk.shown.text, steps[0].say.at(-1));
  for (let t = 0; t < 2; t += 0.1) { quests.update(0.1, at('edwin'), BEHIND); talk.update(0.1, at('edwin')); }
  assert.equal(talk.shown.text, steps[2].say[0]);
  assert.ok(!by.edwin.point);
});

test('what no person says stands there too, and goes on by E or by itself', () => {
  const done = Object.fromEntries(['hat', 'bread', 'lights', 'ring'].map((id) => [id, QUESTS[id].steps.length]));
  const { talk, quests, press } = begin({ ...done, mountains: 3 });
  const { say } = QUEST_WORDS.mountains.steps[3];
  quests.update(0.1, FOREST, { x: 0, y: 0, z: 1 });
  assert.equal(quests.stateOf('mountains'), 'done');
  assert.equal(talk.shown.text, say[0]);
  assert.equal(talk.shown.name, '');
  press(FOREST);
  assert.equal(talk.shown.text, say[1]);
  for (let t = 0; t < 12; t += 0.1) talk.update(0.1, FOREST);
  assert.equal(talk.shown, null);
});

test('two short lines at a time: no page is too long for the strip', () => {
  for (const { steps } of Object.values(QUEST_WORDS)) for (const { say = [] } of steps) for (const text of say) assert.ok(text.length <= 100, text);
});
