import { bushesAt, fernsAt } from '../src/meadow.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAMES, HOLLOW, WAY } from '../src/dark-places.js';
import { forestSites } from '../src/forest.js';
import { groundHeight, VILLAGES } from '../src/ground.js';
import { hollowSites, SEAT } from '../src/hollow-tree.js';
import { createPeople } from '../src/people.js';
import { createWays } from '../src/people-ways.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { createRolf, ROLF_HOME } from '../src/rolf.js';
import { createSave } from '../src/save.js';
import { createTalk } from '../src/talk.js';
import { villageSites } from '../src/villages.js';

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = ({ x, z }) => ({ x, y: groundHeight(x, z), z });

function arrive(quests = createQuests(createSave(null))) {
  for (const id of ['hat', 'bread', 'lights', 'ring', 'mountains']) quests.story.steps[id] = QUESTS[id].steps.length;
  const people = createPeople({ sites: villageSites() });
  const rolf = createRolf({ quests, people });
  const feet = at(WAY[0]);
  let isFighting = false;
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 0.1) {
      people.update(0.1, { feet, night: false, rain: false, isEverywhere: true });
      rolf.update(0.1, { feet, isFighting });
      each();
    }
  };
  const go = (place) => Object.assign(feet, at(place));
  return { quests, people, rolf, feet, run, go, fight: (is) => { isFighting = is; } };
}
const find = ({ quests }) => { quests.heard('edwin', 'dark'); quests.heard('rolf', 'dark'); };

test('the hollow tree stands at its place, with pieces that can break, and room to sit in it', () => {
  const [site] = hollowSites();
  assert.deepEqual([site.x, site.z], [HOLLOW.x, HOLLOW.z]);
  const { pieces } = site.create();
  assert.ok(pieces.length > 40 && pieces.some((p) => p.leaf) && pieces.every((p) => p.burns || !p.leaf));
  // Nothing but the log where he sits
  const inHim = pieces.filter((p) => Math.hypot(p.position.x - SEAT.x, p.position.z - SEAT.z) < 0.4 && p.position.y - site.y > 0.5 && p.position.y - site.y < 1.7);
  assert.equal(inHim.length, 0);
});

test('it is one mighty old tree: 14 metres high, its trunk 5 metres wide, with a lantern inside', () => {
  const [site] = hollowSites();
  const { pieces } = site.create();
  const high = Math.max(...pieces.map((p) => p.position.y + p.scale.y / 2)) - site.y;
  assert.ok(high > 12.5 && high < 15.5, `high ${high}`);
  const trunk = pieces.filter((p) => p.shape === 'trunk' || p.shape === 'log').filter((p) => Math.abs(p.position.y - site.y - 1.8) < 0.8);
  const wide = 2 * Math.max(...trunk.map((p) => Math.hypot(p.position.x - site.x, p.position.z - site.z)).filter((far) => far < 3));
  assert.ok(wide > 4 && wide < 5.5, `wide ${wide}`);
  assert.ok(pieces.some((p) => p.isWindow && Math.hypot(p.position.x - site.x, p.position.z - site.z) < 2 && p.position.y - site.y > 1.7));
});

test('under him lies a log, as high as a bench', () => {
  const [site] = hollowSites();
  const him = groundHeight(SEAT.x, SEAT.z);
  const tops = site.create().pieces.filter((p) => Math.hypot(p.position.x - SEAT.x, p.position.z - SEAT.z) < 0.15 && p.position.y - him < 0.5)
    .map((p) => p.position.y + p.scale.x / 2 - him);
  assert.ok(tops.some((top) => Math.abs(top - 0.5) < 0.04), `tops ${tops}`);
});

test('he sits in the hollow tree, and she can talk to him there', () => {
  const m = arrive();
  m.go({ x: SEAT.x + 1.6, z: SEAT.z + 0.9 });
  m.run(1);
  const him = m.people.by.rolf;
  assert.ok(away(him, HOLLOW) < HOLLOW.r);
  assert.equal(him.clip, 'sit');
  assert.equal(m.people.near(m.feet), him);
  m.quests.heard('edwin', 'dark');
  const talk = createTalk({ people: m.people, quests: m.quests, now: () => ({}) });
  assert.ok(talk.isNear(m.feet));
  talk.use();
  assert.equal(talk.shown.id, 'rolf');
  for (let i = 0; i < 9 && talk.shown; i++) talk.use();
  assert.equal(m.quests.goal().event, 'flame');
});

test('once found he walks behind her on the way, never past her and never in front of the gate without her', () => {
  const m = arrive();
  find(m);
  const him = m.people.by.rolf;
  for (const place of WAY.slice(1)) {
    m.go(place);
    m.run(8);
    assert.ok(away(him, place) > 3 && away(him, place) < 14, `${away(him, place)} from ${JSON.stringify(place)}`);
  }
  // She goes off to a flame: he waits on the way
  const kept = { x: him.x, z: him.z };
  m.go({ x: 178, z: -306 });
  m.run(8);
  assert.deepEqual([him.x, him.z], [kept.x, kept.z]);
});

test('where there is a fight he keeps still and cowers, and magic does not make him run', () => {
  const m = arrive();
  find(m);
  m.go(WAY[3]);
  m.run(1);
  const him = m.people.by.rolf;
  const here = [him.x, him.z];
  m.fight(true);
  m.run(5);
  m.people.scare({ x: him.x, y: him.y, z: him.z }, 5);
  m.people.wonder({ x: him.x, y: him.y, z: him.z });
  m.run(1);
  assert.deepEqual([him.x, him.z], here);
  assert.equal(him.clip, 'crouch');
  m.fight(false);
  m.run(8);
  assert.ok(away(him, { x: here[0], z: here[1] }) > 5);
});

test('when the three flames are out he goes to the last quiet place and stays, also after a reload', () => {
  const m = arrive();
  find(m);
  for (const flame of ['ice', 'wind', 'fight']) m.quests.happened('flame', flame);
  m.run(30);
  const end = WAY.at(-1);
  assert.ok(away(m.people.by.rolf, end) < 1);
  m.go({ x: 255, z: -360 });
  m.run(5);
  assert.ok(away(m.people.by.rolf, end) < 1);
  const again = arrive(m.quests);
  again.run(0.2);
  assert.ok(away(again.people.by.rolf, end) < 1);
});

test('after it all he goes home to the forest village, when she does not look', () => {
  const m = arrive();
  find(m);
  for (const flame of ['ice', 'wind', 'fight']) m.quests.happened('flame', flame);
  m.quests.story.steps.dark = QUESTS.dark.steps.length;
  m.go(VILLAGES.town ?? { x: 160, z: -20 });
  m.run(1);
  const him = m.people.by.rolf;
  assert.ok(away(him, VILLAGES.forest) < VILLAGES.forest.r);
  const trees = [];
  assert.ok(createWays(VILLAGES.forest, villageSites(), trees).isFree(ROLF_HOME.x, ROLF_HOME.z));
  m.go({ x: ROLF_HOME.x + 1.5, z: ROLF_HOME.z });
  m.run(1);
  assert.equal(m.people.near(m.feet), him);
  assert.equal(m.quests.speechOf('rolf').pages.length, 1);
  assert.match(m.quests.speechOf('rolf').pages[0], /bed|charcoal/);
});

test('he gets back into his tree when the story starts again', () => {
  const m = arrive();
  find(m);
  m.go(WAY[3]);
  m.run(10);
  m.quests.restart();
  m.run(1);
  assert.ok(away(m.people.by.rolf, HOLLOW) < HOLLOW.r);
});

test('no tree or stone stands on his way, round his tree, or at the three flames', () => {
  const near = forestSites().filter(({ x, z }) => [HOLLOW, ...Object.values(FLAMES), ...WAY].some((p) => Math.hypot(p.x - x, p.z - z) < 2.5));
  assert.deepEqual(near.map(({ look }) => look), []);
});

test('there is nobody in the tree before the quest can begin, and nobody sits on air when it is broken', () => {
  const early = createQuests(createSave(null));
  const people = createPeople({ sites: villageSites() });
  const [tree] = hollowSites();
  const rolf = createRolf({ quests: early, people, tree });
  rolf.update(0.1, { feet: at(SEAT) });
  assert.equal(people.near(at(SEAT)), null);
  for (const id of ['hat', 'bread', 'lights', 'ring', 'mountains']) early.story.steps[id] = QUESTS[id].steps.length;
  rolf.update(0.1, { feet: at(SEAT) });
  assert.equal(people.near(at(SEAT)), people.by.rolf);
  Object.assign(tree, { isAwake: true, structure: { pieces: [{ state: 'gone' }] } });
  rolf.update(0.1, { feet: at(SEAT) });
  assert.equal(people.by.rolf.clip, 'crouch');
});

test('no fern or bush grows in the hollow tree', () => {
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    if (Math.hypot(x, z) > 3) continue;
    assert.equal(fernsAt(HOLLOW.x + x, HOLLOW.z + z) + bushesAt(HOLLOW.x + x, HOLLOW.z + z), 0);
  }
});
