import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPELLS } from '../src/gestures.js';
import { NORMAL } from '../src/settings.js';
import { QUEST_WORDS } from '../src/story.js';
import { BOOK, SPELL_WORDS } from '../src/words.js';
import { PAGES, pageHtml } from '../src/book-pages.js';
import { bend, STRIPS } from '../src/book.js';

const both = (name, now) => pageHtml(name, now).join('');

test('the book has five pages, each with a left and a right side', () => {
  assert.deepEqual(PAGES, ['play', 'quests', 'spells', 'controls', 'settings']);
  for (const name of PAGES) {
    assert.equal(pageHtml(name).length, 2);
    for (const side of pageHtml(name)) assert.ok(side.length > 200, name);
  }
});

test('the first page has both ways to play, and the camera sentence right after its button', () => {
  const html = both('play');
  assert.match(html, /<button id="with-camera"[^]*?<\/button>\s*<p class="private">The camera picture never leaves your computer\.<\/p>/);
  assert.match(html, /<button id="without-camera"/);
  assert.match(html, /<button id="go-on"/);
});

test('every spell is on its page with icon, name, text, key and a drawing of its sign', () => {
  const html = both('spells', { has: () => true });
  const entries = html.match(/<article[^]*?<\/article>/g);
  assert.equal(entries.length, Object.keys(SPELLS).length);
  const signs = new Set();
  Object.keys(SPELLS).forEach((id, i) => {
    const { name, about, sign } = SPELL_WORDS[id];
    for (const part of [name, about, sign, `<kbd>${SPELLS[id].key}</kbd>`]) assert.ok(entries[i].includes(part), `${id}: ${part}`);
    const [icon, drawing] = entries[i].match(/<svg [^]*?<\/svg>/g);
    assert.ok(icon && drawing, id);
    signs.add(drawing);
  });
  assert.equal(signs.size, entries.length, 'every sign has its own drawing');
});

test('every key of the game is explained', () => {
  const html = both('controls');
  for (const key of ['W', 'A', 'S', 'D', 'Shift', 'C', 'E', 'F', 'V', 'T', 'G', 'Tab', 'Esc', 'Space', 'Click', 'M', '1', '9', '0']) assert.ok(html.includes(`<kbd>${key}</kbd>`), key);
});

test('every setting can be changed, and all can be set back', () => {
  const html = both('settings');
  for (const name of Object.keys(NORMAL)) assert.match(html, new RegExp(`name="${name}"`), name);
  for (const level of ['low', 'medium', 'high']) assert.match(html, new RegExp(`name="graphics" value="${level}"`));
  assert.match(html, /id="reset"/);
  assert.ok(html.includes(BOOK.private), 'the sentence is next to this way to the camera too');
});

test('the book loads nothing from anywhere else', () => {
  const css = readFileSync(new URL('../src/book.css', import.meta.url), 'utf8');
  for (const text of [...PAGES.map((name) => both(name)), css]) assert.doesNotMatch(text, /https?:|@import/);
});

test('a page lies flat, bends while it turns, and lies flat again on the other side', () => {
  const angles = (time) => Array.from({ length: STRIPS }, (_, i) => bend(time, i));
  assert.ok(angles(0).every((angle) => angle === 0));
  assert.ok(angles(1).every((angle) => Math.abs(angle - 180) < 1e-9));
  for (const time of [0.3, 0.5, 0.7]) {
    const now = angles(time);
    assert.ok(now.at(-1) - now[0] > 25, `at ${time} the edge is ${now.at(-1) - now[0]} ahead of the spine`);
    for (let i = 1; i < STRIPS; i++) assert.ok(now[i] >= now[i - 1] && now[i] - now[i - 1] < 40, 'a soft curve, no fold');
  }
  for (let i = 0; i < STRIPS; i++) for (let t = 0.05; t < 1; t += 0.05) assert.ok(bend(t, i) >= bend(t - 0.05, i), 'never back');
});

test('the page of the quests shows what is running, what is done, and nothing of what is still hidden', () => {
  const now = {
    quests: [
      { id: 'hat', state: 'done' }, { id: 'bread', state: 'running', step: 2, isShown: true },
      { id: 'lights', state: 'open', step: 0 }, { id: 'ring', state: 'hidden' }, { id: 'mountains', state: 'hidden' },
    ],
  };
  const html = pageHtml('quests', now).join('');
  assert.ok(html.includes(QUEST_WORDS.hat.name) && html.includes(QUEST_WORDS.bread.steps[2].goal));
  assert.ok(html.includes(QUEST_WORDS.lights.steps[0].goal));
  assert.match(html, /data-follow="lights"/);
  assert.doesNotMatch(html, /data-follow="(hat|ring|bread)"/, 'only what can be chosen');
  for (const id of ['ring', 'mountains']) assert.ok(!html.includes(QUEST_WORDS[id].name), 'no surprise is spoiled');
  assert.match(html, /id="restart"/);
});

test('the settings page has a switch for the sound and three sliders', () => {
  const html = both('settings');
  assert.match(html, /Sound on/);
  for (const name of ['music', 'sounds', 'voices']) assert.match(html, new RegExp(`type="range" name="${name}" min="0" max="100"`), name);
});
