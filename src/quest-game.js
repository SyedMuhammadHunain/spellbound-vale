// Puts the story together for the game: quests, talk, the things in the world, the golden light, the page in the book.
import * as THREE from 'three';
import { createDarkStory } from './dark-story.js';
import { createGuideLight } from './guide-light.js';
import { groundHeight, waterAt } from './ground.js';
import { LOOKS, PIMS_HAT } from './people-looks.js';
import { createPurpleFlamesView } from './purple-flames-view.js';
import { RING } from './quest-places.js';
import { REGIONS } from './region-list.js';
import { askTwice } from './quest-pages.js';
import { createQuestThings } from './quest-things.js';
import { createQuestThingsView } from './quest-things-view.js';
import { createQuests, QUESTS } from './quests.js';
import { createRolf } from './rolf.js';
import { createSave } from './save.js';
import { createSecrets } from './secrets.js';
import { createSecretsView } from './secrets-view.js';
import { QUEST_WORDS, SECRET_WORDS, STORY } from './story.js';
import { createStoryView } from './story-view.js';
import { createTalk } from './talk.js';
import { waveHeight } from './waves.js';
import { createWhiteDeer, createWhiteDeerView } from './white-deer.js';

// meet, isFighting: see combat.js. isFrozenAt: see spells.js. lanterns: see sky-lanterns.js
// openGate(isAtOnce), closeGate(): of the castle. fightRaja(): starts the fight with him once more
export function createStory({ scene, store, world, people, player, day, camera, effects, settings, book, say, dress, clock, meet, isFighting, isFrozenAt, lanterns, openGate = () => {}, closeGate = () => {}, fightRaja = () => {}, play = () => {}, regionPlace = () => null, fightAgain = () => {}, gifts = () => [] }) {
  const quests = createQuests(createSave(store));
  const things = createQuestThings({
    sites: world.buildingSites, haveOf: quests.haveOf,
    needs: (event) => Object.keys(QUESTS).some((id) => quests.stateOf(id) === 'running' && quests.stepOf(id).event === event),
    onHappen(event, name) {
      quests.happened(event, name);
      if (event === 'hat') say(STORY.haveHat, 4);
    },
  });
  const thingsView = createQuestThingsView(scene, things, effects);
  const secrets = createSecrets(quests, (id) => {
    secretsView.take(id);
    view.tell(STORY.secret, SECRET_WORDS[id].text);
  });
  const secretsView = createSecretsView(scene, secrets, effects);
  const dark = createDarkStory({ quests, say, meet, isFighting, isFrozenAt, openGate, closeGate, lanterns });
  const flamesView = createPurpleFlamesView(scene, dark.flames, effects, dark.isOut);
  const rolf = createRolf({ quests, people, tree: world.buildingSites.find(({ kind }) => kind === 'hollowTree') });
  const deer = createWhiteDeer({ onArrive: () => quests.happened('glade') });
  const deerView = createWhiteDeerView(scene, deer, effects);
  const light = createGuideLight(scene);
  const view = createStoryView();
  const isNight = () => day.look.stars > 0.35;
  const talk = createTalk({
    people, quests,
    now: ({ isHomeBroken }) => ({ night: isNight(), rain: day.look.rain > 0.3, isHomeBroken, luck: Math.random() }),
  });
  const way = new THREE.Vector3();
  let wearsHat = false;

  // Pim wears his hat again when he has it back.
  function dressPim() {
    const has = quests.stateOf('hat') === 'done';
    if (has === wearsHat) return;
    if (!dress('pim', has ? { ...LOOKS.pim, hat: PIMS_HAT } : LOOKS.pim)) return; // he is not there yet
    wearsHat = has;
  }

  // Of the regions, see region-list.js: where their people are while the region is away,
  // and where an event or a boss is: what the loaded content says, else what the file says.
  const regionPerson = (id) => REGIONS.find((region) => region.people?.[id])?.people[id].at;
  function placeOfRegion(event) {
    const region = REGIONS.find(({ id }) => id === quests.goal().quest);
    return region && (regionPlace(event, player.feet) ?? region.quest.places?.[event] ?? region);
  }

  // Where the golden light stands
  const spot = new THREE.Vector3();
  function goalPlace(goal) {
    if (!goal || talk.shown) return null;
    const at = goal.person ? people.by[goal.person] ?? regionPerson(goal.person) : goal.event === 'ring' ? RING : goal.event ? placeOfRegion(goal.event) ?? dark.placeOf(goal.event, player.feet) ?? things.placeOf(goal.event, player.feet) : goal.boss ? placeOfRegion(goal.boss) : goal.at;
    return at && spot.set(at.x, at.y ?? groundHeight(at.x, at.z), at.z);
  }

  // The page in the book
  const ask = askTwice(() => {
    quests.restart();
    things.begin();
  });
  function write() {
    const shown = quests.goal();
    book.write('quests', {
      quests: Object.keys(QUESTS).map((id) => {
        const step = quests.stepOf(id);
        return { id, state: quests.stateOf(id), step: quests.doneOf(id), isShown: shown?.quest === id, again: id === 'dark' ? quests.haveOf('raja').length > 0 : quests.boss(id).beaten, count: step?.count && `${quests.haveOf(step.event).length} / ${step.count}` };
      }),
      secrets: quests.story.secrets,
      light: quests.story.colors.light ?? null,
      gifts: gifts(),
    });
  }
  document.querySelector('#start').addEventListener('click', ({ target }) => {
    const follow = target.closest('[data-follow]');
    if (follow) {
      quests.follow(follow.dataset.follow);
      write();
    }
    const color = target.closest('[data-light]');
    if (color) {
      quests.wear('light', color.dataset.light);
      write();
    }
    const again = target.closest('[data-again]');
    if (again) {
      play(); // the book closes and the game goes on
      if (again.dataset.again === 'dark') fightRaja();
      else fightAgain(again.dataset.again);
    }
    const restart = target.closest('#restart');
    if (!restart) return;
    const said = ask.press(clock());
    if (said === 'done') write();
    document.querySelector('#restart').textContent = said === 'sure' ? STORY.sure : STORY.restarted;
  });
  write();

  quests.listen(({ quest, isDone }) => {
    if (isDone) view.tell(QUEST_WORDS[quest].name, STORY.done);
  });

  return {
    quests, talk, things, write, light,
    flames: dark.flames,
    flame: dark.flame, // for the key E
    get quiet() { return dark.quiet; }, // where she stands up again in the forest
    deer,
    // A fireball or lightning bursts, and she casts: the flames answer, and the white deer is afraid.
    blast(point, radius) {
      dark.flames.blast(point, radius);
      deer.scare(point, radius);
    },
    cast(spell) {
      dark.flames.cast(spell, camera.position, camera.getWorldDirection(way));
      deer.scare(player.feet, 6);
    },
    // The colour she has chosen for the light of her wand, or nothing
    get wandLight() { return quests.story.colors.light || null; },
    // While she is away from the land (realm.js) only the hidden pages go on: two lie on the island of the Rani.
    aloft(dt) {
      secrets.update(player.feet);
      secretsView.update(dt, camera.position);
    },
    update(dt, isPlaying) {
      const { feet } = player;
      if (isPlaying) {
        quests.update(dt, feet, camera.getWorldDirection(way));
        talk.update(dt, feet);
        things.update(dt, { feet, storm: world.wind.storm, isNight: isNight() });
        secrets.update(feet);
        deer.update(dt, { feet, speed: Math.hypot(player.velocity.x, player.velocity.z) });
        dark.update(dt, { feet, storm: world.wind.storm, isNight: isNight() });
        const goal = quests.goal();
        view.update(dt, talk, goal);
        light.update(dt, settings.get('guide') ? goalPlace(goal) : null, camera.position, day.look.stars);
      }
      rolf.update(isPlaying ? dt : 0, { feet, isFighting: isFighting() });
      flamesView.update(dt, camera.position, { night: day.look.stars, isCalm: settings.get('calm') });
      secretsView.update(dt, camera.position);
      deerView.update(isPlaying ? dt : 0, camera.position, day.look.stars);
      dressPim();
      thingsView.update(dt, camera.position, day.look.stars, (x, z) => {
        const water = waterAt(x, z);
        return water ? waveHeight(water, x, z) : 0;
      });
    },
  };
}
