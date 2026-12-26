// The sound in her book and on her keys.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSettings } from '../src/settings.js';
import { createSoundMenu } from '../src/sound-menu.js';
import { HINTS } from '../src/words.js';

// A thing with events, like window and document; enough of an element for a line of words
function fakeElement() {
  const all = {};
  const classes = new Set();
  return {
    children: [], textContent: '',
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) },
    setAttribute() {},
    append(child) { this.children.push(child); },
    addEventListener: (name, run) => (all[name] ??= []).push(run),
    tell: (name, event = {}) => (all[name] ?? []).forEach((run) => run(event)),
  };
}

function make(kept) {
  const items = new Map(kept ? [['wizard-hands', JSON.stringify(kept)]] : []);
  const settings = createSettings({ getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) });
  const log = [];
  const sound = {
    now: 0,
    play: (name, options) => log.push(['play', name, options]),
    setVolume: (group, value) => log.push([group, value]),
    setOn: (value) => log.push(['on', value]),
  };
  const page = Object.assign(fakeElement(), { body: fakeElement(), createElement: fakeElement });
  const target = fakeElement();
  const menu = createSoundMenu({ sound, settings, page, target });
  const key = (more) => target.tell('keydown', { code: 'KeyM', ...more });
  return { menu, settings, sound, log, page, target, key };
}

test('what is kept is set at once, and every change too', () => {
  const { settings, log } = make({ music: 20, sound: false });
  assert.deepEqual(log.splice(0), [['music', 20], ['sounds', 80], ['voices', 70], ['on', false]]);
  settings.set('voices', 5);
  settings.set('sound', true);
  settings.set('mouse', 9);
  assert.deepEqual(log, [['voices', 5], ['on', true]]);
});

test('M turns all sound off and on, with a short line on the screen', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { settings, page, key } = make();
  const [line] = page.body.children;
  key();
  assert.equal(settings.get('sound'), false);
  assert.equal(line.textContent, HINTS.soundOff);
  assert.ok(line.classList.contains('shown'));
  key({ repeat: true });
  key({ ctrlKey: true });
  assert.equal(settings.get('sound'), false, 'held down, or with Ctrl, it does nothing');
  t.mock.timers.tick(5000);
  assert.ok(!line.classList.contains('shown'));
  key();
  assert.equal(settings.get('sound'), true);
  assert.equal(line.textContent, HINTS.soundOn);
});
