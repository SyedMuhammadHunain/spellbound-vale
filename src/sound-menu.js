// Joins the sound to her book, her keys and her story: the sliders and the switch of the settings, the key M, and a
// sound for every button and every piece of good news. The sounds are in sounds/book.js.
import { SECRETS } from './secrets.js';
import { HINTS } from './words.js';

const SHOWN = 2000; // milliseconds the line of M stays
const TICK = 0.07; // seconds between two ticks of a slider
const ONE_CHOICE = 0.15; // seconds: a click on a spell and the row that sees it are one

// Every button of the game, and its sound. A new button needs its line here, or a test fails.
export const BUTTONS = {
  '#with-camera': 'ui-start', '#without-camera': 'ui-start', '#go-on': 'ui-start',
  '#reset': 'ui-button', '#restart': 'ui-button',
  '.ribbon': 'ui-ribbon', '.spell': 'ui-spell',
  '[data-follow]': 'ui-follow', '[data-again]': 'ui-again', '[data-light]': 'ui-light',
};
export const soundOfButton = (button) => Object.entries(BUTTONS).find(([selector]) => button.matches(selector))?.[1] ?? null;

// What the story tells (see quests.listen), as [name, seconds to wait]
export function newsSounds({ quest, step, isDone, secret }) {
  if (quest) return [[isDone ? 'story-done' : step === 1 ? 'story-quest' : 'story-step', 0]];
  if (secret) return [['story-secret', 0], ...(SECRETS[secret]?.light ? [['story-colour', 0.9]] : [])];
  return [];
}

export function createSoundMenu({ sound, settings, quests, target = window, page = document }) {
  const apply = { sound: (value) => sound.setOn(value) };
  for (const group of ['music', 'sounds', 'voices']) apply[group] = (value) => sound.setVolume(group, value);
  for (const name of ['music', 'sounds', 'voices', 'sound']) apply[name](settings.get(name));
  settings.listen((name, value) => apply[name]?.(value));

  // Its own line, because it is also read over the book
  const line = page.createElement('div');
  line.id = 'sound-hint';
  line.setAttribute('role', 'status');
  page.body.append(line);
  let timer = null;
  target.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyM' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    settings.set('sound', !settings.get('sound'));
    line.textContent = settings.get('sound') ? HINTS.soundOn : HINTS.soundOff;
    line.classList.add('shown');
    clearTimeout(timer);
    timer = setTimeout(() => line.classList.remove('shown'), SHOWN);
  });

  let chosenAt = -Infinity;
  function spell() {
    if (sound.now - chosenAt < ONE_CHOICE) return;
    chosenAt = sound.now;
    sound.play('ui-spell');
  }
  let tickedAt = -Infinity;
  // Caught on the way down, so that a button that the click takes away is still heard
  page.addEventListener('click', ({ target }) => {
    const button = target.closest?.('button');
    const name = button && soundOfButton(button);
    if (name === 'ui-spell') spell();
    else if (name) sound.play(name);
  }, true);
  page.addEventListener('change', ({ target }) => { if (target.type === 'radio') sound.play('ui-switch'); }, true);
  page.addEventListener('input', ({ target }) => {
    if (target.type !== 'range' || sound.now - tickedAt < TICK) return;
    tickedAt = sound.now;
    sound.play('ui-slider', { pitch: 0.8 + Number(target.value) / 250 });
  });
  quests?.listen((news) => {
    for (const [name, delay] of newsSounds(news)) sound.play(name, { delay });
  });

  // spell: the chosen spell is another one now, see menu.js
  return { spell };
}
