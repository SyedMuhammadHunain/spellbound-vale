// Talking with E: whose words stand on the strip, and what comes next. No graphics; story-view.js shows it.
import { PEOPLE_NAMES, QUEST_WORDS, STORY } from './story.js';

const LEAVES = 4.6; // metres; so far away she has gone
const READ_TIME = 5.5; // seconds a page stays that nobody says

// people: see people.js. quests: see quests.js. now(person): { night, rain, isHomeBroken, luck }
export function createTalk({ people, quests, now }) {
  let talk = null; // { person: null when nobody says it, pages, page, quest, points, age }
  let here = null; // her feet

  function end() {
    if (talk?.person) {
      talk.person.point = null;
      people.listen(null);
    }
    talk = null;
  }
  function begin(person) {
    const { pages, quest = null, points = null, feels } = quests.speechOf(person.id, now(person));
    people.listen(person.id);
    Object.assign(person, { point: null, feels });
    talk = { person, pages, page: 0, quest, points, age: 0 };
    reach();
  }
  // On the last page somebody may point at something; then her looking counts at once.
  function reach() {
    const { person, page, pages, points, quest } = talk;
    if (!points || page < pages.length - 1) return;
    person.point = points;
    talk.isPointing = true;
    quests.heard(person.id, quest);
  }

  quests.listen(({ quest, step, isDone, isNew }) => {
    if (isNew) end();
    const words = isDone && QUEST_WORDS[quest].steps[step - 1];
    if (words?.say && !talk) talk = { person: null, pages: words.say, page: 0, age: 0 }; // she has come to a place
  });

  return {
    // For useNear() in main.js. words: for the line at the bottom, which is empty while somebody speaks
    isNear(feet) {
      here = feet;
      return talk !== null || people.near(feet) !== null;
    },
    get words() { return talk ? '' : STORY.talk(PEOPLE_NAMES[people.near(here)?.id]?.split(',')[0] ?? ''); },
    // waits: E does not go on now, she must do something else
    get shown() {
      if (!talk) return null;
      const { person, pages, page, isPointing = false } = talk;
      return { id: person?.id ?? null, name: person ? PEOPLE_NAMES[person.id] : '', text: pages[page], waits: isPointing };
    },

    use() {
      if (!talk) {
        const person = people.near(here);
        if (person) begin(person);
        return;
      }
      if (talk.isPointing) return;
      talk.age = 0;
      if (talk.page < talk.pages.length - 1) {
        talk.page++;
        reach();
        return;
      }
      const { person, quest } = talk;
      end();
      if (quest) quests.heard(person.id, quest);
    },

    update(dt, feet) {
      here = feet;
      if (!talk) return;
      const { person } = talk;
      if (!person) {
        if ((talk.age += dt) > READ_TIME) this.use();
        return;
      }
      if (person.mode !== 'talk' || Math.hypot(person.x - feet.x, person.z - feet.z) > LEAVES) end();
      else if (talk.isPointing && quests.needs(person.id)) begin(person); // she has looked
    },
    end,
  };
}
