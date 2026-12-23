import test from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS } from '../src/gestures.js';
import { spellIcon } from '../src/icons.js';

test('every spell has its own drawn icon', () => {
  const icons = Object.keys(SPELLS).map(spellIcon);
  for (const icon of icons) assert.match(icon, /^<svg [^]*<(path|ellipse|circle)[^]*<\/svg>$/);
  assert.equal(new Set(icons).size, icons.length);
});

test('icons load nothing from anywhere', () => {
  for (const id of Object.keys(SPELLS)) assert.doesNotMatch(spellIcon(id), /href|url\(|<image/);
});
