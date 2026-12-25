import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { SPELLS } from '../src/gestures.js';
import * as words from '../src/words.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// Every text in a list or an object, however deep
const texts = (value) => (typeof value === 'string' ? [value] : Object.values(value ?? {}).flatMap(texts));

const ROMAN_URDU = /\b(aap|ka|ki|ke|ko|se|ya|aur|hai|hain|karo|kholo|chhoro|kheencho|dikhao|dabao|dabaye|rakho|phir|haath|hatheli|ungli\w*|angootha|mutthi|chutki|nishana|jadoo|khel\w*|chalna|urna|bijli|toofan\w*|baraf|barf|jamni|gola|jorna|ugana|uthao|phenko|subah|din|shaam|raat|saaf|mausam|baarish|dhund|azad|liye|nahi|mili|tayyar|aahista|halki|daur|wapas|lao|saamne|tote|pathar|sabziyan)\b/i;
const MAKERS = /vinish|elijah|cobden|quaternius|pixiv|vroid|opengameart|itch\.io|CC0|CC BY|licen[sc]e/i;

test('every word that is shown is English, and none names a maker', () => {
  const all = texts(words);
  assert.ok(all.length > 60, `${all.length} texts`);
  for (const text of [...all, read('index.html')]) {
    assert.doesNotMatch(text, ROMAN_URDU);
    assert.doesNotMatch(text, MAKERS);
  }
});

test('no file of the game has words of the old language in its texts', () => {
  for (const file of readdirSync(new URL('../src', import.meta.url)).filter((name) => name.endsWith('.js'))) {
    // Texts with a space in them; code words like 'ki' cannot be told from others
    for (const [, , text] of read(`src/${file}`).matchAll(/(['"`])([^'"`\n]* [^'"`\n]*)\1/g)) {
      if (/[<{;=]/.test(text)) continue;
      assert.doesNotMatch(text, ROMAN_URDU, `${file}: ${text}`);
    }
  }
});

test('the page says that it is English', () => assert.match(read('index.html'), /<html lang="en">/));

test('every spell has a name, a text, a hint for hand and keys, and the name of its sign', () => {
  for (const [id, spell] of Object.entries(SPELLS)) {
    const { name, about, hints, sign } = words.SPELL_WORDS[id];
    for (const text of [name, about, hints.camera, hints.keys, sign]) assert.ok(text.length > 2, id);
    assert.equal(spell.name, name);
    assert.equal(spell.hints, hints);
  }
  const names = Object.values(SPELLS).map(({ name }) => name);
  assert.deepEqual(names, ['Fireball', 'Lightning', 'Telekinesis', 'Storm', 'Heal', 'Slash', 'Ice', 'Black Hole', 'Purple Ball', 'Black Flame']);
});

test('the makers are named in the file that is delivered with the models', () => {
  const file = read('public/models/LICENSE.txt');
  for (const name of ['Parrots and Tropical Birds', 'vinish.dev/free-3d-models', 'Stylized Rock Pack', 'elijahcobden.itch.io/stylized-rock-pack', 'ElijahCobden',
    'LowPoly Crops Pack', 'Quaternius', 'opengameart.org/content/lowpoly-crops-pack', 'Modular Character Outfits', 'quaternius.itch.io/modular-character-outfits-fantasy', 'CC BY 4.0', 'CC0', 'Changed for this game', 'https://creativecommons.org/licenses/by/4.0/']) {
    assert.ok(file.includes(name), name);
  }
});
