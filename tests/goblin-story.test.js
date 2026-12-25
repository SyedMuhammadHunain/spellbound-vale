import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createQuests } from '../src/quests.js';
import { checkRegion, REGIONS } from '../src/region-list.js';
import { createSave } from '../src/save.js';
import { createGoblinStory, DRUM_AT, FINDS, ID, LIGHTS, SHOP } from '../src/goblin-story.js';
import region from '../src/region-goblin-king.js';

function setup() {
  const memory = new Map();
  const quests = createQuests(createSave({ getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) }));
  quests.open(ID);
  const said = [];
  const danced = [];
  const town = { isHostile: true, isKingBusy: false, fightAgain() {}, crowd: { scare() {}, cheer: (...all) => danced.push(all) } };
  const kit = { quests, add: (o) => o, say: (t) => said.push(t), person: (fields) => fields };
  return { quests, said, danced, town, story: createGoblinStory({ kit, town, floorAt: () => 0 }) };
}
const use = (story, at) => story.things.find((t) => t.isNear(at))?.use();

test('the region is in the list and keeps the rules', () => {
  assert.ok(REGIONS.includes(region));
  assert.deepEqual(checkRegion(region), []);
});

test('the whole quest: Nell, three things, Snib, three drums, the market, the King, Nell', () => {
  const { quests, story } = setup();
  quests.heard('goblin-king-nell', ID);
  for (const find of FINDS) use(story, find);
  assert.equal(quests.stepOf(ID).talk, 'goblin-king-snib');
  quests.heard('goblin-king-snib', ID);
  for (const drum of DRUM_AT) story.hear(new THREE.Vector3(drum.x, 1, drum.z), 2, false);
  assert.ok(quests.stepOf(ID).near);
  const { x, z } = quests.stepOf(ID).near; // coming there is enough
  quests.update(0.1, new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 0, -1));
  assert.equal(quests.stepOf(ID).beat, ID);
  quests.keepBoss(ID, { beaten: true });
  quests.heard('goblin-king-nell', ID);
  assert.equal(quests.stateOf(ID), 'done');
});

test('after the win Snib gives the wand new lights, and before it he does not', () => {
  const { quests, story } = setup();
  assert.ok(!story.things.some((t) => t.isNear(SHOP)));
  quests.keepBoss(ID, { beaten: true });
  use(story, SHOP);
  assert.equal(quests.story.colors.light, LIGHTS[0][1]);
  use(story, SHOP);
  assert.equal(quests.story.colors.light, LIGHTS[1][1]);
});
