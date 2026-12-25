// "The sky is afraid" from Ysolde to Ysolde, with the kit's own quest rules, and the two secrets.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDragonStory } from '../src/dragon-story.js';
import { createQuests } from '../src/quests.js';
import { createSave } from '../src/save.js';
import region, { PLACES } from '../src/region-dragons.js';
import { checkRegion } from '../src/region-list.js';
import { groundHeight } from '../src/ground.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const on = ({ x, z }) => V(x, groundHeight(x, z), z);

function world() {
  let text = null;
  const save = createSave({ getItem: () => text, setItem: (_, value) => { text = value; } });
  const make = () => {
    const quests = createQuests(save);
    const people = [];
    const kit = { quests, player: { flightMode: 'walk', yaw: 0 }, add: (o) => o, person: (p) => people.push(p) };
    return { quests, kit, people, story: createDragonStory(kit) };
  };
  return make;
}

test('the region keeps the rules', () => assert.deepEqual(checkRegion(region), []));

test('the whole quest, and after a reload it goes on where she was', () => {
  const make = world();
  let { quests, story, people } = make();
  assert.equal(people[0].id, 'dragons-ysolde');
  quests.open('dragons');
  quests.heard('dragons-ysolde', 'dragons');
  for (const place of Object.values(PLACES.scales)) story.update(0.1, on(place), false);
  assert.equal(quests.doneOf('dragons'), 2);
  quests.update(0.1, on(PLACES.path), V(0, 0, -1));
  assert.equal(quests.doneOf('dragons'), 3);
  ({ quests, story } = make()); // the page was closed
  quests.open('dragons');
  assert.equal(quests.doneOf('dragons'), 3);
  story.heal(V(0, 0, 0));
  assert.equal(quests.doneOf('dragons'), 3);
  story.heal(on(PLACES.nim));
  assert.equal(quests.doneOf('dragons'), 4);
  quests.keepBoss('dragons', { beaten: true });
  quests.heard('dragons-ysolde', 'dragons');
  assert.equal(quests.stateOf('dragons'), 'done');
});

test('the old ridge opens an eye at the third Heal, and the page is there from then on', () => {
  const { quests, story } = world()();
  for (let i = 0; i < 2; i++) story.heal(on(PLACES.moss));
  assert.equal(quests.haveOf('dragons-moss-woke').length, 0);
  story.heal(on(PLACES.moss));
  assert.equal(quests.haveOf('dragons-moss-woke').length, 1);
});

test('once Vorrak is beaten two dragons fly beside her on the broom, and Nim sleeps in the garden', () => {
  const { quests, story, kit } = world()();
  const feet = V(0, 30, 0);
  kit.player.flightMode = 'broom';
  story.update(0.1, feet, false);
  const before = story.dragons.length;
  quests.keepBoss('dragons', { beaten: true });
  for (let i = 0; i < 100; i++) story.update(0.05, feet, false);
  assert.equal(story.dragons.length, before + 2);
  assert.ok(story.dragons.some((d) => d.pose.blink === 1 && Math.hypot(d.x - PLACES.garden.x, d.z - PLACES.garden.z) < 1));
  assert.equal(story.dragons.filter((d) => Math.abs(Math.hypot(d.x, d.z) - 8.5) < 3 && d.y > 25).length, 2);
});
