import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPELLS } from '../src/gestures.js';
import { slashSteps, spellIcon } from '../src/icons.js';

test('every spell has its own drawn icon', () => {
  const icons = Object.keys(SPELLS).map(spellIcon);
  for (const icon of icons) assert.match(icon, /^<svg [^]*<(path|ellipse|circle)[^]*<\/svg>$/);
  assert.equal(new Set(icons).size, icons.length);
});

test('icons load nothing from anywhere', () => {
  for (const id of Object.keys(SPELLS)) assert.doesNotMatch(spellIcon(id), /href|url\((?!#)|<image/);
});

test('every icon has light and shadow, and something in it that moves', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  for (const id of Object.keys(SPELLS)) {
    const icon = spellIcon(id);
    const colors = new Set(icon.match(/#[0-9a-f]{3,6}(?=")/g));
    assert.ok(colors.size >= 6, `${id}: ${colors.size} colours`);
    const moving = [...icon.matchAll(/class="(\w+)/g)].map(([, name]) => name);
    assert.ok(moving.length > 0, `${id} stands still`);
    for (const name of moving) assert.match(css, new RegExp(`\\.selected \\.${name} \\{[^}]*animation`), name);
  }
});

test('no two icons share the name of a colour change', () => {
  const names = Object.keys(SPELLS).flatMap((id) => [...spellIcon(id).matchAll(/ id="([^"]+)"/g)].map(([, name]) => name));
  assert.equal(new Set(names).size, names.length);
  for (const id of Object.keys(SPELLS)) for (const [, used] of spellIcon(id).matchAll(/url\(#([^)]+)\)/g)) assert.ok(names.includes(used), used);
});

test('the slash is explained in three different pictures', () => {
  assert.equal(new Set(slashSteps).size, 3);
  for (const step of slashSteps) assert.match(step, /^<svg [^]*<\/svg>$/);
});
