// The words of the story on the screen: the parchment, and the one line that tells what to do.
import { QUEST_WORDS } from './story.js';

const NEWS_TIME = 6; // seconds a finished quest or a found secret stands there

// What stands in the line at the edge: { title, text }. goal: see quests.js
export function goalLine(goal) {
  if (!goal) return { title: '', text: '' };
  const { name, steps } = QUEST_WORDS[goal.quest];
  return { title: name, text: goal.count ? `${steps[goal.step].goal} (${goal.count})` : steps[goal.step].goal };
}

const add = (id) => {
  const made = document.createElement('div');
  made.id = id;
  document.body.append(made);
  return made;
};

export function createStoryView() {
  const [strip, line] = ['talk', 'goal'].map(add);
  strip.setAttribute('role', 'status');
  strip.innerHTML = '<h4></h4><p></p><span class="next"><kbd>E</kbd></span>';
  const [name, text] = [strip.querySelector('h4'), strip.querySelector('p')];
  let written = '';
  let news = null; // { title, text, left }

  function write(title, words, isDone) {
    const all = `${title}|${words}|${isDone}`;
    if (all === written) return;
    written = all;
    line.classList.toggle('shown', Boolean(title));
    if (!title) return; // the old words stay while it fades
    line.innerHTML = '<b></b><span></span>';
    line.firstChild.textContent = title;
    line.lastChild.textContent = words;
    line.classList.toggle('done', isDone);
    line.classList.remove('fresh');
    void line.offsetWidth; // so that it moves again
    line.classList.add('fresh');
  }

  return {
    // Something good has happened.
    tell(title, words) { news = { title, text: words, left: NEWS_TIME }; },

    // talk: see talk.js. goal: see quests.js
    update(dt, talk, goal) {
      const { shown } = talk;
      strip.classList.toggle('shown', Boolean(shown));
      if (shown) {
        strip.classList.toggle('nobody', !shown.name);
        strip.classList.toggle('waits', shown.waits);
        if (text.textContent !== shown.text) [name.textContent, text.textContent] = [shown.name, shown.text];
      }
      if (news && !shown && (news.left -= dt) < 0) news = null;
      if (news) write(news.title, news.text, true);
      else {
        const { title, text: words } = goalLine(goal);
        write(title, words, false);
      }
    },
  };
}
