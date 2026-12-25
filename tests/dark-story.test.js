import test from 'node:test';
import assert from 'node:assert/strict';
import { liftedShare } from '../src/dark-forest.js';
import { FLAMES, HALL, QUIET } from '../src/dark-places.js';
import { createDarkStory } from '../src/dark-story.js';
import { groundHeight } from '../src/ground.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { questPages } from '../src/quest-pages.js';
import { createSave } from '../src/save.js';
import { createSkyLanterns } from '../src/sky-lanterns.js';
import { STORY } from '../src/story.js';
import { TOWN } from '../src/town.js';

const memory = () => {
  let text = null;
  return { getItem: () => text, setItem: (_, value) => { text = value; } };
};
const FIRST = ['hat', 'bread', 'lights', 'ring', 'mountains'];

function make(place = memory(), { step = 2 } = {}) {
  const quests = createQuests(createSave(place));
  if (quests.stateOf('dark') === 'hidden' && step !== null) {
    for (const id of FIRST) quests.story.steps[id] = QUESTS[id].steps.length;
    if (step > 0) quests.story.steps.dark = step;
  }
  const told = [];
  const fights = [];
  const lanterns = {};
  const state = { isFighting: false, isNight: false };
  const dark = createDarkStory({
    quests, lanterns, say: (words) => told.push(words), isFighting: () => state.isFighting, isFrozenAt: () => false,
    meet: (fight) => (fights.push(fight), true), openGate: (isAtOnce) => told.push(isAtOnce ? 'gate at once' : 'gate opens'), closeGate: () => told.push('gate shut'),
  });
  const feet = { x: 0, y: 0, z: 0 };
  const stand = ({ x, z }) => Object.assign(feet, { x, y: groundHeight(x, z), z });
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.1) dark.update(0.1, { feet, storm: { x: 0, y: 0, w: 0 }, isNight: state.isNight }); };
  return { quests, dark, told, fights, lanterns, state, feet, stand, run, place };
}
const out = (m, ...ids) => ids.forEach((id) => m.quests.happened('flame', id));

test('the gate opens when the third flame is out, once, and is open at once after a reload', () => {
  const m = make();
  out(m, 'ice', 'wind');
  assert.ok(!m.told.includes('gate opens'));
  out(m, 'fight');
  assert.ok(m.told.includes('gate opens') && m.told.includes(STORY.gate));
  m.quests.happened('raja');
  assert.equal(m.told.filter((t) => t === 'gate opens').length, 1);
  assert.ok(make(m.place).told.includes('gate at once'));
  m.quests.restart();
  assert.ok(m.told.includes('gate shut'));
});

test('the third flame is won by a fight that she starts with E, from the last quiet place she reached', () => {
  const m = make();
  const flame = FLAMES.fight;
  m.stand(QUIET[1]);
  m.run(0.5);
  assert.ok(!m.dark.flame.isNear(m.feet));
  m.stand({ x: flame.x + 2.5, z: flame.z });
  assert.ok(m.dark.flame.isNear(m.feet));
  assert.equal(m.dark.flame.words, STORY.touch);
  m.dark.flame.use();
  const [fight] = m.fights;
  assert.deepEqual(fight.kinds, ['wolf', 'ghost', 'knight']);
  assert.deepEqual([fight.place.middle.x, fight.place.middle.z], [flame.x, flame.z]);
  assert.ok(fight.place.endsAt > fight.place.radius);
  assert.deepEqual([fight.from.x, fight.from.z], [QUIET[1].x, QUIET[1].z]);
  m.state.isFighting = true;
  assert.ok(!m.dark.flame.isNear(m.feet));
  fight.onWon();
  assert.deepEqual(m.quests.haveOf('flame'), ['fight']);
  m.state.isFighting = false;
  assert.ok(!m.dark.flame.isNear(m.feet), 'it is out');
});

test('before Edwin may send her, the fire cannot be reached into', () => {
  const m = make(memory(), { step: null });
  m.stand(FLAMES.fight);
  assert.ok(!m.dark.flame.isNear(m.feet));
  m.dark.flames.blast({ ...m.dark.flames.list[0], y: m.dark.flames.list[0].y + 0.6 }, 2);
  assert.deepEqual(m.told, [STORY.flame.early]);
});

test('the golden light goes to the nearest flame that burns, and then to the hall', () => {
  const m = make();
  m.stand(FLAMES.ice);
  assert.deepEqual([m.dark.placeOf('flame', m.feet).x, m.dark.placeOf('flame', m.feet).z], [FLAMES.ice.x, FLAMES.ice.z]);
  assert.equal(m.dark.placeOf('raja', m.feet), HALL.doors);
  assert.equal(m.dark.placeOf('hat', m.feet), null);
});

test('in the town they light lanterns for her, the first night after it all, and no other', () => {
  const m = make();
  m.run(1);
  m.quests.story.steps.dark = QUESTS.dark.steps.length;
  m.run(1);
  assert.equal(m.lanterns.feast, null, 'not by day');
  m.state.isNight = true;
  m.run(1);
  assert.equal(m.lanterns.feast, TOWN);
  m.state.isNight = false;
  m.run(1);
  m.state.isNight = true;
  m.run(1);
  assert.equal(m.lanterns.feast, null);
});

test('the lanterns of a feast rise from the town, also when she is far from it', () => {
  const lanterns = createSkyLanterns();
  lanterns.feast = TOWN;
  for (let i = 0; i < 200; i++) lanterns.update(0.1, { feet: { x: -300, y: 0, z: 100 }, share: 0, storm: { x: 0, y: 0, z: 0, w: 0 } });
  const up = lanterns.list.filter((l) => l.age > 0);
  assert.ok(up.length > 12, `${up.length}`);
  for (const { position } of up) assert.ok(Math.hypot(position.x - TOWN.x, position.z - TOWN.z) < TOWN.r + 25);
});

test('once the Raja is beaten the page of the quests offers to fight him again', () => {
  const quests = [{ id: 'dark', state: 'done', step: 6, isShown: false, again: true }];
  assert.match(questPages({ quests })[0], /data-again[^>]*>Fight him again</);
  assert.doesNotMatch(questPages({ quests: [{ ...quests[0], again: false }] })[0], /data-again/);
});

test('once the Raja is beaten the forest slowly gets light; after a reload it is light at once, and a new story is dark', () => {
  const m = make();
  m.run(1);
  assert.equal(liftedShare(), 0);
  m.quests.happened('raja');
  m.run(3);
  assert.ok(liftedShare() > 0.2 && liftedShare() < 0.6, `${liftedShare()}`);
  m.run(8);
  assert.equal(liftedShare(), 1);
  make(m.place);
  assert.equal(liftedShare(), 1);
  m.quests.restart();
  m.run(0.2);
  assert.equal(liftedShare(), 0);
});
