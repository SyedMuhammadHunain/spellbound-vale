import './own-story-only.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave } from '../src/save.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { createPeople } from '../src/people.js';
import { createRolf } from '../src/rolf.js';
import { createQuestThings } from '../src/quest-things.js';
import { createTalk } from '../src/talk.js';
import { villageSites } from '../src/villages.js';
import { townSites } from '../src/town.js';
import { canalSites } from '../src/canal.js';

// Plays the whole story as a player would: goes where the goal is, presses E, throws magic. Everything can lie in ruins.
for (const [name, state] of [['whole', null], ['destroyed', 'gone']]) {
  test(`all six quests can be finished while the villages are ${name}, by day and by night, in rain too`, () => {
    const sites = [...villageSites(), ...townSites(), ...canalSites()].map((site) => Object.assign(site, state ? { isAwake: true, structure: { pieces: [{ state }] } } : { isAwake: false, structure: null }));
    const quests = createQuests(createSave(null));
    const things = createQuestThings({
      sites, haveOf: quests.haveOf, onHappen: (event, which) => quests.happened(event, which),
      needs: (event) => Object.keys(QUESTS).some((id) => quests.stateOf(id) === 'running' && quests.stepOf(id).event === event),
    });
    const people = createPeople({ sites, needs: (id) => quests.needs(id) });
    const rolf = createRolf({ quests, people });
    const talk = createTalk({ people, quests, now: ({ isHomeBroken }) => ({ isHomeBroken }) });
    const feet = { x: 0, y: 0, z: 0 };
    const way = { x: 0, y: 0, z: 1 };
    const sky = { night: false, rain: false };
    const live = (seconds) => {
      for (let t = 0; t < seconds; t += 0.05) {
        people.update(0.05, { feet, ...sky, dangers: [], isEverywhere: true });
        quests.update(0.05, feet, way);
        rolf.update(0.05, { feet });
        talk.update(0.05, feet);
        things.update(0.05, { feet, storm: { x: 0, y: 0, z: 0, w: 0 }, isNight: sky.night });
      }
    };
    live(2);
    const passed = [];
    for (let i = 0; quests.goal(); i++) {
      assert.ok(i < 60, `stuck at ${JSON.stringify(quests.goal())}`);
      const { quest, step, person, event, at, look } = quests.goal();
      passed.push(`${quest} ${step}`);
      Object.assign(sky, { night: event === 'lantern' || i % 3 === 1, rain: i % 4 === 2 });
      live(1);
      if (person) {
        const them = people.by[person];
        assert.equal(them.isInside, false, `${person} waits outside`);
        for (let presses = 0; presses < 10 && quests.goal()?.quest === quest && quests.goal().step === step; presses++) {
          Object.assign(feet, { x: them.x + 1.2, y: them.y, z: them.z });
          live(0.2);
          if (talk.isNear(feet)) talk.use();
        }
      } else if (look) {
        Object.assign(way, look);
        live(3);
      } else if (at) Object.assign(feet, { x: at.x, z: at.z }) && live(0.2);
      else if (event === 'ring' || event === 'raja') quests.happened(event); // see combat
      else if (event === 'flame') for (const flame of ['ice', 'wind', 'fight']) quests.happened('flame', flame); // see purple-flames.test.js
      else {
        const place = things.placeOf(event, feet);
        if (place) things.magic({ ...place, y: place.y, distanceTo: undefined }, 4);
        live(1);
        if (event === 'hat' && things.hat.state !== 'taken') {
          live(30);
          Object.assign(feet, things.hat.place);
          live(0.2);
        }
      }
      live(0.5);
    }
    for (const id of Object.keys(QUESTS)) assert.equal(quests.stateOf(id), 'done', id);
    assert.ok(passed.length >= 19);
  });
}
