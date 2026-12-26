// What stands on the pages of the book. Only texts of HTML, the book itself is in book.js.
import { SPELLS } from './gestures.js';
import { almanac, broomDrawing, flourish, frontispiece, handDrawing, handMark, mouseMark, potions, wandDrawing } from './book-art.js';
import { questPages } from './quest-pages.js';
import { slashSteps, spellIcon } from './icons.js';
import { BOOK, SPELL_WORDS } from './words.js';

export const PAGES = Object.keys(BOOK.pages);

const heading = (text) => `<h2>${text}</h2>${flourish()}`;
const kbd = (keys) => keys.split(' ').map((key) => (key === '–' ? '–' : `<kbd>${key}</kbd>`)).join(' ');

const play = () => [
  frontispiece(),
  `<h1><span class="initial">${BOOK.title[0]}</span>${BOOK.title.slice(1).replace(' ', '<br>')}</h1>
   <p class="lead">${BOOK.lead}</p>
   ${flourish()}
   <div class="choices">
     <button id="with-camera" class="plaque red">${handMark()}<span>${BOOK.withCamera}</span></button>
     <p class="private">${BOOK.private}</p>
     <button id="without-camera" class="plaque blue">${mouseMark()}<span>${BOOK.withoutCamera}</span></button>
   </div>
   <div class="waiting">
     <button id="go-on" class="plaque red"><span>${BOOK.goOn}</span></button>
     <p class="private">${BOOK.waits}</p>
   </div>
   ${wandDrawing()}`,
];

const entry = (id) => `<article data-spell="${id}">
    <div class="seal">${spellIcon(id)}</div>
    <div class="text"><h3>${SPELL_WORDS[id].name} <kbd>${SPELLS[id].key}</kbd></h3><p>${SPELL_WORDS[id].about}</p></div>
    <figure>${handDrawing(id)}<figcaption>${SPELL_WORDS[id].sign}</figcaption></figure>
  </article>`;
// A reward that she has not won yet is not in the book. now: { has(spell) }
const spells = (now) => {
  const entries = Object.keys(SPELLS).filter((id) => !SPELLS[id].isReward || now?.has(id)).map(entry);
  return [
    heading(BOOK.pages.spells) + entries.slice(0, 5).join(''),
    `${entries.slice(5).join('')}<aside><div class="steps">${slashSteps.map((step, i) => `<div>${step}${BOOK.slashSteps[i]}</div>`).join('')}</div><p>${BOOK.handOrKeys}</p></aside>`,
  ];
};

const table = ([title, rows]) => `<section><h3>${title}</h3><dl>${rows.map(([keys, text]) => `<dt>${kbd(keys)}</dt><dd>${text}</dd>`).join('')}</dl></section>`;
const controls = () => {
  const { ground, air, magic, world } = BOOK.controls;
  return [
    `${heading(BOOK.pages.controls)}${table(ground)}${table(air)}${broomDrawing()}`,
    `${table(magic)}${table(world)}${almanac()}`,
  ];
};

const choice = (name, { name: title, choices, about }, more = '') => `<fieldset><legend>${title}</legend>
    <div class="ways">${Object.entries(choices).map(([value, text]) => `<label><input type="radio" name="${name}" value="${value}"><span>${text}</span></label>`).join('')}</div>
    <p>${about}</p>${more}</fieldset>`;
const volume = (name, title) => `<label class="slider volume"><i>${title}</i><input type="range" name="${name}" min="0" max="100" step="5" aria-label="${title}"></label>`;
const settings = () => {
  const { graphics, mouse, camera, view, calm, guide, sound, reset } = BOOK.settings;
  return [
    `${heading(BOOK.pages.settings)}
     ${choice('graphics', graphics)}
     <fieldset><legend>${mouse.name}</legend><label class="slider"><i>${mouse.least}</i><input type="range" name="mouse" min="0" max="100" step="5" aria-label="${mouse.name}"><i>${mouse.most}</i></label></fieldset>
     ${choice('camera', camera, `<p class="private">${BOOK.private}</p><p class="news" role="status"></p>`)}
     ${potions()}`,
    `${choice('view', view)}
     <div class="pair">${choice('calm', calm)}${choice('guide', guide)}</div>
     ${choice('sound', sound, ['music', 'sounds', 'voices'].map((name) => volume(name, sound[name])).join(''))}
     <button id="reset" class="written">${reset}</button>`,
  ];
};

const WRITE = { play, quests: questPages, spells, controls, settings };

// Returns the left and the right side. now: what a page shows that changes, see quest-pages.js
export const pageHtml = (name, now) => WRITE[name](now);
