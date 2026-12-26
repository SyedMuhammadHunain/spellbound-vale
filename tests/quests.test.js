import './own-story-only.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave } from '../src/save.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { CHATS, PEOPLE_NAMES, QUEST_WORDS } from '../src/story.js';
import { HALL } from '../src/dark-places.js';

const memory = (start) => {
  let text = start ?? null;
  return { getItem: () => text, setItem: (_, value) => { text = value; } };
};
const begin = (place = memory()) => createQuests(createSave(place));

// Plays one step the way a player would
function pass(quests, id) {
  const step = quests.stepOf(id);
  if (step.talk) quests.heard(step.talk, id);
  else if (step.near) quests.update(1, { x: step.near.x, z: step.near.z }, { x: 0, y: 0, z: 1 });
  else if (step.look) for (let i = 0; i < 40; i++) quests.update(0.1, { x: 0, z: 0 }, step.look);
  else for (let i = 0; i < (step.count ?? 1); i++) quests.happened(step.event, String(i));
}
function play(quests, id) {
  for (let i = 0; i < 20 && quests.stateOf(id) !== 'done'; i++) pass(quests, id);
}

// The quests of the town; those of the regions come after them, and are tested with their regions.
const OWN = Object.keys(QUESTS).slice(0, 6);

test('all six quests can be played to their end, one after the other', () => {
  const quests = begin();
  assert.deepEqual(OWN, ['hat', 'bread', 'lights', 'ring', 'mountains', 'dark']);
  for (const id of OWN) {
    assert.equal(quests.stateOf(id), 'open', id);
    play(quests, id);
    assert.equal(quests.stateOf(id), 'done', id);
  }
  assert.ok(!OWN.includes(quests.goal()?.quest));
});

test('the ring waits for two good deeds, and the mountains for the ring', () => {
  const quests = begin();
  const states = () => OWN.map(quests.stateOf);
  assert.deepEqual(states(), ['open', 'open', 'open', 'hidden', 'hidden', 'hidden']);
  play(quests, 'lights');
  play(quests, 'hat');
  assert.deepEqual(states(), ['done', 'open', 'done', 'open', 'hidden', 'hidden']);
  play(quests, 'ring');
  assert.equal(quests.stateOf('mountains'), 'open');
});

test('a hidden quest cannot be started by talking', () => {
  const quests = begin();
  quests.heard('edwin', 'mountains');
  assert.equal(quests.stateOf('mountains'), 'hidden');
  assert.equal(quests.speechOf('edwin').quest, undefined);
});

test('after a reload the story goes on where it was, in the middle of a quest too', () => {
  const place = memory();
  const before = begin(place);
  pass(before, 'lights');
  before.happened('lantern', '1');
  before.happened('lantern', '4');
  const after = begin(place);
  assert.equal(after.stateOf('lights'), 'running');
  assert.deepEqual(after.haveOf('lantern'), ['1', '4']);
  assert.deepEqual(after.goal(), before.goal());
});

test('the same lantern does not count twice', () => {
  const quests = begin();
  pass(quests, 'lights');
  for (let i = 0; i < 9; i++) quests.happened('lantern', '2');
  assert.equal(quests.goal().count, '1 / 5');
  assert.equal(quests.stepOf('lights').event, 'lantern');
});

test('what is done too early is not lost: the hat taken first, the wheel freed first, the ring won first', () => {
  const quests = begin();
  quests.happened('hat');
  quests.happened('wheel');
  quests.happened('ring');
  pass(quests, 'hat');
  assert.equal(quests.stepOf('hat').talk, 'pim', 'straight on to his thanks');
  pass(quests, 'hat');
  assert.equal(quests.stateOf('hat'), 'done');
  play(quests, 'bread');
  pass(quests, 'ring');
  assert.equal(quests.stepOf('ring').talk, 'bram', 'not sent to the ring again');
});

test('at first the light shows the way to the first quest, later to the one she has chosen', () => {
  const quests = begin();
  assert.equal(quests.goal().person, 'pim');
  pass(quests, 'bread');
  assert.equal(quests.goal().quest, 'bread');
  pass(quests, 'hat');
  assert.equal(quests.goal().quest, 'hat', 'the newest');
  quests.follow('bread');
  assert.equal(quests.goal().person, 'tomlin');
  play(quests, 'bread');
  assert.equal(quests.goal().quest, 'hat', 'one that is running comes before a new one');
});

test('whoever is needed says so, and waits outside', () => {
  const quests = begin();
  assert.ok(quests.needs('pim') && quests.needs('berta') && quests.needs('sanna'));
  assert.ok(!quests.needs('tomlin') && !quests.needs('edwin') && !quests.needs('hilda'));
  pass(quests, 'bread');
  assert.ok(quests.needs('tomlin'));
  assert.equal(quests.speechOf('tomlin').quest, 'bread');
});

test('looking away, or only for a moment, is not looking', () => {
  const quests = begin();
  for (const id of ['hat', 'bread', 'ring']) play(quests, id);
  pass(quests, 'mountains');
  const { look } = quests.stepOf('mountains');
  for (let i = 0; i < 30; i++) quests.update(0.1, { x: 0, z: 0 }, { x: -look.x, y: 0, z: -look.z });
  quests.update(0.3, { x: 0, z: 0 }, look);
  assert.ok(quests.stepOf('mountains').look);
});

test('starting again forgets the quests, but says so to all who listen', () => {
  const place = memory();
  const quests = begin(place);
  play(quests, 'hat');
  let told = 0;
  quests.listen(() => told++);
  quests.restart();
  assert.equal(quests.stateOf('hat'), 'open');
  assert.equal(begin(place).stateOf('hat'), 'open');
  assert.ok(told > 0);
});

test('a save from another version, with more steps than there are, does no harm', () => {
  const quests = begin(memory('{"steps":{"hat":99,"dragon":4},"followed":"dragon"}'));
  assert.equal(quests.stateOf('hat'), 'done');
  assert.ok(quests.goal());
});

const short = (text, most) => assert.ok(text.length > 1 && text.length <= most, `${text.length}: ${text}`);

test('every step has its words: a goal at the edge, and short strips of parchment to read', () => {
  for (const [id, { steps }] of Object.entries(QUESTS)) {
    const words = QUEST_WORDS[id];
    short(words.name, 34);
    short(words.about, 90);
    assert.equal(words.steps.length, steps.length, id);
    steps.forEach((step, i) => {
      short(words.steps[i].goal, 52);
      if (step.talk) assert.ok(words.steps[i].say.length > 0, `${id} ${i}`);
      for (const page of words.steps[i].say ?? []) short(page, 96);
    });
  }
});

test('everybody has a name, and something to say when there is no quest', () => {
  assert.ok(Object.keys(PEOPLE_NAMES).length >= 18);
  for (const id of Object.keys(PEOPLE_NAMES)) {
    const quests = begin();
    assert.ok(quests.speechOf(id).pages.length > 0, id);
    for (const page of Object.values(CHATS[id]).flat()) short(page, 96);
    assert.ok(CHATS[id].any.length >= 2, id);
  }
  for (const { steps } of Object.values(QUESTS)) for (const { talk } of steps) if (talk) assert.ok(PEOPLE_NAMES[talk], talk);
});

const FIRST = ['hat', 'bread', 'lights', 'ring', 'mountains'];
const upTo5 = (place) => {
  const quests = begin(place);
  for (const id of FIRST) play(quests, id);
  return quests;
};

test('the dark between the trees begins after the fifth quest: Edwin, Rolf, three flames, the hall, the Raja, Edwin', () => {
  const quests = begin();
  for (const id of FIRST.slice(0, 4)) play(quests, id);
  assert.equal(quests.stateOf('dark'), 'hidden');
  play(quests, 'mountains');
  assert.equal(quests.stateOf('dark'), 'open');
  assert.deepEqual(QUESTS.dark.steps.map((s) => s.talk ?? s.event ?? 'near'), ['edwin', 'rolf', 'flame', 'near', 'raja', 'edwin']);
  assert.equal(quests.goal().person, 'edwin');
  assert.equal(quests.speechOf('edwin').quest, 'dark');
  quests.heard('edwin', 'dark');
  assert.equal(quests.goal().person, 'rolf');
  quests.heard('rolf', 'dark');
  assert.equal(quests.goal().count, '0 / 3');
  for (const flame of ['wind', 'wind', 'ice', 'fight']) quests.happened('flame', flame);
  assert.deepEqual(quests.goal().at, { ...HALL.doors, r: 5 });
  quests.update(0.1, { x: HALL.doors.x, z: HALL.doors.z }, { x: 0, y: 0, z: 1 });
  assert.equal(quests.goal().event, 'raja');
  quests.happened('raja');
  assert.equal(quests.goal().person, 'edwin');
  quests.heard('edwin', 'dark');
  assert.equal(quests.stateOf('dark'), 'done');
  assert.ok(!OWN.includes(quests.goal()?.quest));
});

test('an old save at the end of the fifth quest gets the sixth', () => {
  const old = memory('{"steps":{"hat":3,"bread":6,"lights":3,"ring":4,"mountains":4},"have":{},"followed":null,"secrets":[],"colors":{}}');
  const quests = begin(old);
  assert.equal(quests.stateOf('dark'), 'open');
  assert.equal(quests.goal().quest, 'dark');
});

test('a reload in the middle of the dark forest goes on where she was, and what was done early counts', () => {
  const place = memory();
  const before = upTo5(place);
  before.heard('edwin', 'dark');
  before.happened('flame', 'ice'); // before she has found him
  before.heard('rolf', 'dark');
  const after = begin(place);
  assert.equal(after.goal().count, '1 / 3');
  after.happened('raja'); // beaten before the hall was marked
  for (const flame of ['wind', 'fight']) after.happened('flame', flame);
  assert.equal(after.goal().person, 'edwin', 'not sent to the hall again');
});
