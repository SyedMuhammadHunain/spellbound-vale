// "The last sky" and what comes after it, without drawing
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createIsle } from '../src/isle.js';
import { AFTER_CHATS, GARDEN_SIGN, GIFT, ISLAND, QUEST, SECRETS, SPARKS } from '../src/demon-rani-words.js';
import { checkRegion, REGIONS, STORY_ORDER } from '../src/region-list.js';
import { wallDistance } from '../src/walls.js';

const region = { id: 'demon-rani', x: GARDEN_SIGN.x, z: GARDEN_SIGN.z, r: 40, quest: QUEST, secrets: SECRETS, gifts: [GIFT] };
if (!REGIONS.some((one) => one.id === region.id)) REGIONS.push(region);
const { createSave } = await import('../src/save.js');
const { createQuests } = await import('../src/quests.js');
const { CHATS } = await import('../src/story.js');
const { createSparks } = await import('../src/demon-rani-sparks.js');

const memory = (start) => {
  let text = start ?? null;
  return { getItem: () => text, setItem: (_, value) => { text = value; } };
};
const beaten = (names) => JSON.stringify({ steps: {}, have: {}, secrets: [], colors: {}, bosses: Object.fromEntries(names.map((id) => [id, { beaten: true }])) });
const six = STORY_ORDER.slice(0, -1);

function world(names = six) {
  const quests = createQuests(createSave(memory(beaten(names))));
  const met = [];
  const rose = [];
  const kit = { quests, add: (thing) => thing, world: { farShape: { power: 0 } }, combat: { meet: (fight) => (met.push(fight), true) } };
  const sky = createSparks(kit, { onRise: () => rose.push(true), floor: () => 0 });
  const stand = (x, z) => sky.update(0.05, { feet: new THREE.Vector3(x, 0, z) });
  return { quests, kit, sky, met, rose, stand };
}

test('the region keeps the rules of the kit', () => {
  assert.deepEqual(checkRegion(region), []);
});

test('the quest is closed while any of the six bosses lives, and her diamond glows more with each', () => {
  for (const missing of six) {
    const { quests } = world(six.filter((id) => id !== missing));
    assert.equal(quests.stateOf('demon-rani'), 'hidden', missing);
  }
  assert.equal(world().quests.stateOf('demon-rani'), 'open');
  const few = world(six.slice(0, 2));
  few.stand(0, 0);
  assert.ok(Math.abs(few.kit.world.farShape.power - 0.4) < 1e-9);
});

test('three sparks, each guarded, light the sign; E on it carries her up', () => {
  const { quests, sky, met, rose, stand } = world();
  quests.heard('edwin', 'demon-rani');
  const [sign] = sky.things;
  for (const spark of sky.sparks) {
    assert.ok(!sign.isNear(new THREE.Vector3(GARDEN_SIGN.x, 0, GARDEN_SIGN.z)));
    stand(spark.x + 8, spark.z);
    stand(spark.x, spark.z);
    assert.equal(met.length, sky.sparks.indexOf(spark) + 1, 'its guards rise once');
    assert.ok(!quests.haveOf('demon-rani-spark').includes(spark.name), 'not while they stand');
    met.at(-1).onWon();
    stand(spark.x, spark.z);
    assert.ok(quests.haveOf('demon-rani-spark').includes(spark.name));
  }
  assert.ok(sign.isNear(new THREE.Vector3(GARDEN_SIGN.x + 1, 0, GARDEN_SIGN.z)));
  sign.use();
  assert.equal(rose.length, 1);
  assert.equal(quests.stepOf('demon-rani').beat, 'demon-rani');
  quests.keepBoss('demon-rani', { beaten: true });
  assert.equal(quests.stepOf('demon-rani').talk, 'edwin');
  assert.ok(sign.isNear(new THREE.Vector3(GARDEN_SIGN.x, 0, GARDEN_SIGN.z)), 'to meet her again');
});

test('the sign and the sparks stand clear of walls, and the secrets lie on her island out of reach of the land', () => {
  for (const { x, z } of [GARDEN_SIGN, ...Object.values(SPARKS)]) assert.ok(wallDistance(x, z) > 3, `${x} ${z}: ${wallDistance(x, z)}`);
  const isle = createIsle(new THREE.Vector3(ISLAND.x, ISLAND.y, ISLAND.z));
  const [child, high] = Object.values(SECRETS);
  assert.ok(isle.statues.some((s) => s.isBroken && Math.hypot(s.x - child.x, s.z - child.z) < 4), 'by a broken statue');
  assert.ok(high.y - ISLAND.y > 8 && high.y - ISLAND.y < 16 && isle.isOn(high.x, high.z), 'only in the turned world');
  assert.ok(isle.floating.some((rock) => Math.hypot(rock.x - high.x, rock.y - high.y, rock.z - high.z) < rock.size), 'on a floating stone');
});

test('when she is gone the people say new things', async () => {
  const { default: gift } = await import('../src/star-hat.js');
  const far = { root: { visible: true } };
  const scene = new THREE.Scene();
  const one = gift({ scene, world: { farShape: far }, girl: () => null, day: { time: 'evening' }, wand: () => new THREE.Vector3() });
  one.update(0.05, { feet: new THREE.Vector3() });
  assert.equal(far.root.visible, false);
  assert.ok(one.streaks.every((streak) => streak.visible));
  for (const [person, pages] of Object.entries(AFTER_CHATS)) if (CHATS[person]) assert.deepEqual(CHATS[person].any, pages, person);
});

test('her secrets are found on the island, and only there; the sky after her comes when she is beaten', async () => {
  const { createAfter } = await import('../src/demon-rani-after.js');
  const { quests } = world();
  let loads = 0;
  const kit = { quests, add: (thing) => thing, realm: { isAway: false } };
  const after = createAfter(kit, { gift: () => { loads++; return Promise.resolve({ default: () => ({}) }); } });
  const [child] = after.pages;
  const there = { feet: new THREE.Vector3(child.x, child.y - 1, child.z) };
  after.update(0.05, there);
  assert.equal(quests.story.secrets.length, 0);
  kit.realm.isAway = true;
  after.update(0.05, there);
  assert.deepEqual(quests.story.secrets, ['demon-rani-child']);
  assert.equal(loads, 0);
  quests.keepBoss('demon-rani', { beaten: true });
  kit.realm.isAway = false;
  after.update(0.05, there);
  assert.equal(loads, 1);
});
