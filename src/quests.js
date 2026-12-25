// The quests: their steps, and what is done of them. Only rules; the words are in story.js.
import { HALL } from './dark-places.js';
import { BEHIND, FOREST, RING } from './quest-places.js';
import { REGIONS, STORY_ORDER } from './region-list.js';
import { CHATS, QUEST_WORDS } from './story.js';

// A step is one of these:
// talk: to this person, who feels happy or sad about it. near: come to this place. look: this way, for a moment.
// event: this has happened, count times, each time with another name. beat: this boss has been beaten.
// after: so many other quests must be done before. needs: that quest must be done before (the quests of the regions).
export const QUESTS = {
  hat: { after: 0, steps: [{ talk: 'pim', feels: 'sad' }, { event: 'hat' }, { talk: 'pim', feels: 'happy' }] },
  bread: { after: 0, steps: [{ talk: 'berta', feels: 'sad' }, { talk: 'tomlin', feels: 'sad' }, { event: 'wheel' }, { talk: 'tomlin', feels: 'happy' }, { talk: 'berta', feels: 'happy' }, { talk: 'osk', feels: 'happy' }] },
  lights: { after: 0, steps: [{ talk: 'sanna', feels: 'sad' }, { event: 'lantern', count: 5 }, { talk: 'sanna', feels: 'happy' }] },
  ring: { after: 2, steps: [{ talk: 'bram' }, { near: RING }, { event: 'ring' }, { talk: 'bram', feels: 'happy' }] },
  mountains: { after: 3, steps: [{ talk: 'edwin' }, { look: BEHIND }, { talk: 'edwin' }, { near: FOREST }] },
  dark: { after: 5, steps: [{ talk: 'edwin' }, { talk: 'rolf', feels: 'sad' }, { event: 'flame', count: 3 }, { near: { ...HALL.doors, r: 5 } }, { event: 'raja' }, { talk: 'edwin' }] },
};

// The quests of the regions, in the order of the story; each needs the one before it that is built. See region-list.js
const inOrder = (id) => (STORY_ORDER.includes(id) ? STORY_ORDER.indexOf(id) : STORY_ORDER.length);
let before = 'dark';
for (const { id, quest } of REGIONS.filter((region) => region.quest).sort((a, b) => inOrder(a.id) - inOrder(b.id))) {
  QUESTS[id] = { needs: before, steps: quest.steps };
  before = id;
}
const LAST = STORY_ORDER.at(-1); // it opens only when all bosses before it are beaten

const LOOK_TIME = 1.4; // seconds
const LOOK_SHARP = 0.94; // the cosine of how far beside it she may look

export function createQuests(save) {
  let story = save.read();
  let looked = 0;
  const listeners = [];
  const forced = new Set(); // opened by name, to try them
  const ids = Object.keys(QUESTS);
  const giverOf = (id) => QUESTS[id].steps[0].talk;
  const doneOf = (id) => Math.min(QUESTS[id].steps.length, story.steps[id] ?? 0);
  const isDone = (id) => doneOf(id) === QUESTS[id].steps.length;
  const stepOf = (id) => QUESTS[id].steps[doneOf(id)];

  function stateOf(id) {
    if (isDone(id)) return 'done';
    if (doneOf(id) > 0) return 'running';
    return forced.has(id) || mayOpen(id) ? 'open' : 'hidden';
  }
  const bossOf = (id) => ({ lost: 0, beaten: false, form: 1, ...story.bosses?.[id] });
  function mayOpen(id) {
    const { after, needs } = QUESTS[id];
    if (!needs) return ids.filter(isDone).length >= after;
    if (id === LAST) return STORY_ORDER.slice(0, -1).every((boss) => bossOf(boss).beaten);
    return isDone(needs);
  }
  const isActive = (id) => ['open', 'running'].includes(stateOf(id));

  const haveOf = (event) => story.have[event] ?? [];
  const isFull = (step) => (step?.beat ? bossOf(step.beat).beaten : step?.event && haveOf(step.event).length >= (step.count ?? 1));

  function changed(news) {
    save.write(story);
    for (const listener of listeners) listener(news);
  }
  function goOn(id) {
    story.steps[id] = doneOf(id) + 1;
    // Not sent where she has been already: she did it before she was asked
    while (isFull(stepOf(id)) || (stepOf(id)?.near && isFull(QUESTS[id].steps[doneOf(id) + 1]))) story.steps[id]++;
    looked = 0;
    story.followed = isDone(id) ? null : id;
    changed({ quest: id, step: doneOf(id), isDone: isDone(id) });
  }

  // The quest whose way is shown: the chosen one, else one that is running, else the next new one
  function shown() {
    if (ids.includes(story.followed) && isActive(story.followed)) return story.followed;
    return ids.find((id) => stateOf(id) === 'running') ?? ids.find((id) => stateOf(id) === 'open');
  }
  // The quest this person has something to say about now
  const questOf = (person) => [shown(), ...ids].find((id) => id && isActive(id) && stepOf(id).talk === person);

  return {
    stateOf, stepOf, doneOf, haveOf,
    get story() { return story; },
    needs: (person) => questOf(person) !== undefined,

    // What the player should do now, or null when all is done
    goal() {
      const id = shown();
      if (!id) return null;
      const step = stepOf(id);
      const goal = { quest: id, step: doneOf(id), person: step.talk ?? null, event: step.event ?? null, boss: step.beat ?? null, at: step.near ?? null, look: step.look ?? null };
      if (step.count) goal.count = `${haveOf(step.event).length} / ${step.count}`;
      return goal;
    },
    follow(id) {
      if (!ids.includes(id) || !isActive(id)) return;
      story.followed = id;
      changed({});
    },

    // What a person says: { pages, quest, feels, points: the way to look afterwards }. now: { night, rain, isHomeBroken, luck: from 0 to 1 }
    speechOf(person, { night, rain, isHomeBroken, luck = 0 } = {}) {
      const quest = questOf(person);
      if (quest) return { quest, pages: QUEST_WORDS[quest].steps[doneOf(quest)].say, feels: stepOf(quest).feels, points: QUESTS[quest].steps[doneOf(quest) + 1]?.look };
      const waiting = ids.find((id) => stateOf(id) === 'running' && giverOf(id) === person);
      if (waiting) return { feels: 'sad', pages: [QUEST_WORDS[waiting].waits] };
      const chat = CHATS[person];
      const isGrateful = ids.some((id) => isDone(id) && QUESTS[id].steps.some(({ talk }) => talk === person));
      const pages = (isHomeBroken && chat.broken) || (rain && chat.rain) || (night && chat.night) || (isGrateful && chat.thanks) || chat.any;
      return { pages: [pages[Math.min(pages.length - 1, Math.floor(luck * pages.length))]] };
    },
    // She has listened to the last page.
    heard(person, quest) { if (isActive(quest) && stepOf(quest).talk === person) goOn(quest); },

    // Something else that has to be kept, see save.js
    keep(name, value) {
      story[name] = value;
      changed({});
    },
    // What is kept of a boss: { lost: fights, beaten, form: that was reached }
    boss: bossOf,
    keepBoss(id, record) {
      story.bosses = { ...story.bosses, [id]: { ...bossOf(id), ...record } };
      const waiting = ids.find((quest) => stateOf(quest) === 'running' && stepOf(quest).beat === id && isFull(stepOf(quest)));
      if (waiting) goOn(waiting);
      else changed({ boss: id });
    },
    // Opens a quest by its name, to try it; only until the page is closed.
    open(id) {
      if (!ids.includes(id)) return;
      forced.add(id);
      story.followed = id;
      changed({});
    },
    // Something of the story has happened. name: which one, when there are several
    happened(event, name = event) {
      if (haveOf(event).includes(name)) return;
      story.have[event] = [...haveOf(event), name];
      const id = ids.find((id) => stateOf(id) === 'running' && stepOf(id).event === event && isFull(stepOf(id)));
      if (id) goOn(id);
      else changed({ event });
    },

    // feet: where she is. way: where she looks, 1 long
    update(dt, feet, way) {
      for (const id of ids) {
        if (stateOf(id) !== 'running') continue;
        const { near, look } = stepOf(id);
        if (near && Math.hypot(near.x - feet.x, near.z - feet.z) < near.r) goOn(id);
        if (!look) continue;
        const sharp = (look.x * way.x + look.y * way.y + look.z * way.z) / Math.hypot(look.x, look.y, look.z) / Math.hypot(way.x, way.y, way.z);
        looked = sharp > LOOK_SHARP ? looked + dt : 0;
        if (looked >= LOOK_TIME) goOn(id);
      }
    },

    // Secrets and colours, see secrets.js. Returns whether it is new.
    find(secret) {
      if (story.secrets.includes(secret)) return false;
      story.secrets.push(secret);
      changed({ secret });
      return true;
    },
    wear(thing, color) {
      story.colors[thing] = color;
      changed({ thing });
    },

    restart() {
      story = { steps: {}, have: {}, followed: null, secrets: [], colors: {} };
      looked = 0;
      changed({ isNew: true });
    },
    // listener({ quest, step, isDone } or { event } or { secret } or { thing } or { isNew })
    listen(listener) { listeners.push(listener); },
  };
}
