import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRegion, REGIONS, STORY_ORDER } from '../src/region-list.js';

const { createSave } = await import('../src/save.js');
const { createQuests, QUESTS } = await import('../src/quests.js');

const built = STORY_ORDER.filter((id) => REGIONS.some((region) => region.id === id && region.quest));
const memory = (start) => {
  let text = JSON.stringify(start);
  return createSave({ getItem: () => text, setItem: (_, value) => { text = value; } });
};

test('every region keeps the rules, and no name of one is used by another', () => {
  for (const region of REGIONS) assert.deepEqual(checkRegion(region), [], region.id);
  for (const pick of [(r) => [r.id], (r) => Object.keys(r.people ?? {}), (r) => Object.keys(r.secrets ?? {})]) {
    const names = REGIONS.flatMap(pick);
    assert.equal(new Set(names).size, names.length, `${names}`);
  }
});

test('the quests of all regions open one after the other, in the order of the story', () => {
  const ids = Object.keys(QUESTS);
  assert.deepEqual(ids.slice(ids.indexOf(built[0])), built);
  const base = ids.slice(0, ids.indexOf(built[0]));
  const story = { steps: Object.fromEntries(base.map((id) => [id, QUESTS[id].steps.length])), have: {}, secrets: [], colors: {}, bosses: {} };
  const openAt = (done) => {
    const steps = { ...story.steps, ...Object.fromEntries(built.slice(0, done).map((id) => [id, QUESTS[id].steps.length])) };
    const bosses = Object.fromEntries(built.slice(0, done).map((id) => [id, { beaten: true }]));
    const quests = createQuests(memory({ ...story, steps, bosses }));
    return built.filter((id) => quests.stateOf(id) === 'open');
  };
  for (let done = 0; done < built.length - 1; done++) assert.deepEqual(openAt(done), [built[done]], `${done} done`);
});

test('the last one waits for all six bosses', () => {
  const six = STORY_ORDER.slice(0, -1);
  const last = STORY_ORDER.at(-1);
  const stateWith = (beaten) => createQuests(memory({ steps: {}, have: {}, secrets: [], colors: {}, bosses: Object.fromEntries(beaten.map((id) => [id, { beaten: true }])) })).stateOf(last);
  assert.equal(stateWith(six), 'open');
  for (const one of six) assert.equal(stateWith(six.filter((id) => id !== one)), 'hidden', one);
});
