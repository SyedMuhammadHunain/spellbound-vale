// Gifts that are won once and work everywhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { questPages } from '../src/quest-pages.js';
import { addGift, createGifts } from '../src/rewards.js';
import { createRewards } from '../src/save.js';

function store() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)) };
}
const settle = () => new Promise((done) => setTimeout(done, 20));
addGift({ id: 'test-gift', name: 'Test gift', about: 'It counts.', always: () => import('./test-gift.js') });

test('a won gift runs at once, is kept, and runs again at the next start', async () => {
  const place = store();
  const given = [];
  const first = createGifts({ store: createRewards(place), kit: { given } });
  await first.start();
  assert.equal(given.length, 0);
  assert.deepEqual(first.won(), []);
  assert.equal(first.win('no-such-gift'), false);
  assert.equal(first.win('test-gift'), true);
  first.win('test-gift');
  await settle();
  assert.equal(given.length, 1);
  first.update(0.016, {});
  assert.equal(given[0].pictures, 1);
  assert.deepEqual(first.won().map((gift) => gift.name), ['Test gift']);

  const next = createGifts({ store: createRewards(place), kit: { given } });
  await next.start();
  assert.equal(given.length, 2);
});

test('the book has a page part for gifts, only when there is one', () => {
  assert.doesNotMatch(questPages({ quests: [] }).join(''), /Gifts/);
  assert.match(questPages({ quests: [], gifts: [{ name: 'Test gift', about: 'It counts.' }] }).join(''), /Gifts.*Test gift.*It counts/s);
});


test('a gift that is won is heard, once', async () => {
  const played = [];
  const gifts = createGifts({ store: createRewards(store()), kit: { given: [], sound: { play: (name) => played.push(name) } } });
  gifts.win('no-such-gift');
  gifts.win('test-gift');
  gifts.win('test-gift');
  await settle();
  assert.deepEqual(played, ['story-gift']);
});
