// The page of the quests in her book: what is running, what is done, the secrets, and her colours. Only texts of HTML.
import { flourish } from './book-art.js';
import { secretDrawing } from './secret-art.js';
import { REGIONS } from './region-list.js';
import { SECRETS } from './secrets.js';
import { QUEST_WORDS, SECRET_WORDS, STORY } from './story.js';

const SURE_TIME = 6; // seconds in which the second press counts

// For something that cannot be taken back: the first press asks, the second does it.
export function askTwice(act) {
  let askedAt = null;
  return {
    // Returns what stands on the button now: 'sure' or 'done'
    press(now) {
      if (askedAt === null || now - askedAt > SURE_TIME) {
        askedAt = now;
        return 'sure';
      }
      askedAt = null;
      act();
      return 'done';
    },
    forget() { askedAt = null; },
  };
}

function entry({ id, state, step, count, isShown, again }) {
  if (state === 'hidden') return `<li class="hidden"><i>?</i><div><h3>${STORY.hidden}</h3></div></li>`;
  const { name, about, steps } = QUEST_WORDS[id];
  const goal = `${steps[step]?.goal}${count ? ` (${count})` : ''}`;
  const text = state === 'done' ? about : `<b>${goal}</b>`;
  const button = isShown ? `<span class="shown">${STORY.shown}</span>`
    : again ? `<button data-again="${id}" class="follow">${QUEST_WORDS[id].again ?? STORY.again}</button>`
      : state === 'done' ? '' : `<button data-follow="${id}" class="follow">${STORY.follow}</button>`;
  return `<li class="${state}"><i>${state === 'done' ? '✓' : '✦'}</i><div><h3>${name}</h3><p>${text}</p></div>${button}</li>`;
}

const page = (id, isFound) => {
  const { name, clue, text } = SECRET_WORDS[id];
  return `<figure class="${isFound ? 'found' : ''}" title="${isFound ? text : clue}">${isFound ? secretDrawing(id, SECRETS[id].drawing) : '<i>?</i>'}<figcaption>${isFound ? name : clue}</figcaption></figure>`;
};
// The colours for the light of her wand that she has won. light: the chosen one; null is the light of each spell
function lights(secrets, light) {
  const won = secrets.map((id) => SECRETS[id]?.light).filter(Boolean);
  if (won.length === 0) return `<p class="light">${STORY.noLight}</p>`;
  const button = (color) => `<button data-light="${color ?? ''}" class="${color === light ? 'chosen' : ''}" style="--color:${color ?? 'conic-gradient(#ff8a3c, #ffe27a, #7dff9a, #6fc8ff, #b06cff, #ff8a3c)'}" aria-label="${color ?? STORY.ownLight}"></button>`;
  return `<p class="light">${STORY.light} ${[null, ...won].map(button).join('')}</p>`;
}

// Of the quests of the regions that are to come, only the first is shown.
const isFromRegion = (id) => REGIONS.some((region) => region.id === id);
function known(quests) {
  const next = quests.find((quest) => quest.state === 'hidden' && isFromRegion(quest.id));
  return quests.filter((quest) => quest === next || quest.state !== 'hidden' || !isFromRegion(quest.id));
}

// now: { quests: [{ id, state, step, count, isShown }], secrets: ids that are found, light }
const unknown = Object.keys(QUEST_WORDS).map((id) => ({ id, state: 'hidden' }));
const gift = ({ name, about }) => `<li><i>✦</i><div><h3>${name}</h3><p>${about}</p></div></li>`;
const giftList = (gifts) => (gifts.length ? `<h3>${STORY.gifts}</h3><ul class="quests">${gifts.map(gift).join('')}</ul>` : '');

export function questPages({ quests = unknown, secrets = [], light = null, gifts = [] } = {}) {
  return [
    `<h2>${STORY.page}</h2>${flourish()}<ul class="quests">${known(quests).map(entry).join('')}</ul>`,
    `<h3>${STORY.secrets} <small>${secrets.length} / ${Object.keys(SECRETS).length}</small></h3><div class="secrets">${Object.keys(SECRETS).map((id) => page(id, secrets.includes(id))).join('')}</div>${lights(secrets, light)}${giftList(gifts)}<p class="kept">${STORY.kept}</p><button id="restart" class="written">${STORY.restart}</button>`,
  ];
}
