// The sounds of her book, her buttons and her story: made in code, one family of paper, wood and small bells.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createSound } from '../src/sound.js';
import { checkSound, SOUNDS } from '../src/sound-list.js';
import book from '../src/sounds/book.js';
import { BUTTONS, createSoundMenu, newsSounds, soundOfButton } from '../src/sound-menu.js';
import { createSettings } from '../src/settings.js';
import { SECRETS } from '../src/secrets.js';
import { fakeAudio } from './web-audio.js';

const STORY = ['story-spell', 'story-quest', 'story-step', 'story-done', 'story-secret', 'story-colour', 'story-gift'];
const BOOK_SOUNDS = [...new Set(Object.values(BUTTONS)), 'ui-switch', 'ui-slider', 'ui-page', 'ui-open', 'ui-close', ...STORY];

test('each has a sound of its own, soft, made in code, and heard in the pause', () => {
  for (const name of BOOK_SOUNDS) {
    const entry = book[name];
    assert.ok(entry && SOUNDS[name] === entry, name);
    assert.deepEqual(checkSound(name, entry), []);
    assert.equal(entry.group, 'sounds', name);
    assert.ok(entry.ui && entry.recipe, name);
    for (const layer of entry.recipe) {
      assert.ok(['sine', 'triangle', 'noise'].includes(layer.wave), `${name}: no harsh wave`);
      assert.ok(layer.attack >= 0.002 && layer.release >= 0.01 && layer.attack + layer.release <= layer.dur + 1e-9, `${name}: soft ends`);
    }
  }
  assert.equal(new Set(BOOK_SOUNDS.map((name) => JSON.stringify(book[name].recipe))).size, BOOK_SOUNDS.length);
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  for (const name of BOOK_SOUNDS) assert.ok(sound.play(name), name);
});

// Every button that is written or made anywhere in the game, as { id, classes, data }
function buttonsOfTheGame() {
  const src = new URL('../src/', import.meta.url);
  const files = readdirSync(src, { recursive: true }).filter((name) => name.endsWith('.js')).map((name) => new URL(name, src));
  const found = [];
  for (const file of [...files, new URL('../index.html', import.meta.url)]) {
    const text = readFileSync(file, 'utf8');
    for (const [tag, attributes] of text.matchAll(/<button\b([^>]*)>/g)) {
      found.push({
        where: `${file.pathname}: ${tag}`,
        id: attributes.match(/\sid="([^"$]+)"/)?.[1],
        classes: attributes.match(/\sclass="([^"$]+)"/)?.[1].split(' ') ?? [],
        data: [...attributes.matchAll(/\s(data-[\w-]+)=/g)].map((match) => match[1]),
      });
    }
    for (const match of text.matchAll(/createElement\(['"`]button['"`]\)/g)) {
      const name = text.slice(match.index, match.index + 200).match(/className = ['"`]([\w-]+)/)?.[1];
      found.push({ where: `${file.pathname}: createElement ${name}`, classes: name ? [name] : [], data: [] });
    }
  }
  return found;
}
const asElement = ({ id, classes, data }) => ({
  matches: (selector) => (selector[0] === '#' ? selector.slice(1) === id
    : selector[0] === '.' ? classes.includes(selector.slice(1)) : data.includes(selector.slice(1, -1))),
});

test('every button of the game has a sound: a new one without makes this fail', () => {
  const buttons = buttonsOfTheGame();
  assert.ok(buttons.length >= 10, 'the buttons were found');
  for (const button of buttons) assert.ok(soundOfButton(asElement(button)), `no sound for ${button.where}`);
  assert.equal(soundOfButton(asElement({ id: 'new', classes: ['new'], data: [] })), null);
});

test('the only inputs are choices and sliders, which have their sounds', () => {
  const pages = readFileSync(new URL('../src/book-pages.js', import.meta.url), 'utf8');
  for (const [, type] of pages.matchAll(/<input type="([^"]+)"/g)) assert.ok(['radio', 'range'].includes(type), type);
});

test('what the story tells has its sound', () => {
  const names = (news) => newsSounds(news).map(([name]) => name);
  assert.deepEqual(names({ quest: 'hat', step: 1, isDone: false }), ['story-quest']);
  assert.deepEqual(names({ quest: 'hat', step: 2, isDone: false }), ['story-step']);
  assert.deepEqual(names({ quest: 'hat', step: 3, isDone: true }), ['story-done']);
  const coloured = Object.keys(SECRETS).find((id) => SECRETS[id].light);
  const plain = Object.keys(SECRETS).find((id) => !SECRETS[id].light);
  assert.deepEqual(names({ secret: plain }), ['story-secret']);
  assert.deepEqual(names({ secret: coloured }), ['story-secret', 'story-colour']);
  assert.ok(newsSounds({ secret: coloured })[1][1] > 0.3, 'the colour comes after the page');
  for (const news of [{}, { event: 'wheel' }, { boss: 'x' }, { isNew: true }, { thing: 'light' }]) assert.deepEqual(names(news), []);
});

function make() {
  const listeners = {};
  const page = {
    body: { append() {} },
    createElement: () => ({ setAttribute() {}, classList: { add() {}, remove() {} } }),
    addEventListener: (name, run) => { listeners[name] = run; },
  };
  const played = [];
  const sound = { now: 10, play: (name, options) => played.push([name, options]), setVolume() {}, setOn() {} };
  let tell;
  const menu = createSoundMenu({
    sound, page, target: { addEventListener() {} }, settings: createSettings(null), quests: { listen: (run) => { tell = run; } },
  });
  const click = (button) => listeners.click({ target: { closest: () => button } });
  return { menu, sound, played, listeners, click, tell: (news) => tell(news), names: () => played.splice(0).map(([name]) => name) };
}

test('one place for all buttons, choices, sliders and news', () => {
  const { sound, listeners, click, tell, names, played } = make();
  click(asElement({ id: 'reset', classes: [], data: [] }));
  click(null); // a click beside all buttons
  listeners.change({ target: { type: 'radio' } });
  listeners.change({ target: { type: 'range' } });
  assert.deepEqual(names(), ['ui-button', 'ui-switch']);
  listeners.input({ target: { type: 'range', value: '0' } });
  listeners.input({ target: { type: 'range', value: '5' } }); // in the same moment
  sound.now += 0.2;
  listeners.input({ target: { type: 'range', value: '100' } });
  listeners.input({ target: { type: 'radio', value: 'on' } });
  assert.deepEqual(played.map(([name]) => name), ['ui-slider', 'ui-slider']);
  assert.ok(played[1][1].pitch > played[0][1].pitch, 'higher to the right');
  names();
  tell({ quest: 'hat', step: 1 });
  assert.deepEqual(names(), ['story-quest']);
});

test('a spell that is chosen sounds once, by click or by key', () => {
  const { menu, sound, click, names } = make();
  click(asElement({ classes: ['spell'], data: [] }));
  menu.spell(); // the row has seen the same choice
  assert.deepEqual(names(), ['ui-spell']);
  sound.now += 1;
  menu.spell();
  assert.deepEqual(names(), ['ui-spell']);
});
