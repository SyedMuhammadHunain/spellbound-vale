// Joins the sound to her book and her keys: the sliders and the switch of the settings, and the key M.
import { HINTS } from './words.js';

const SHOWN = 2000; // milliseconds the line stays

export function createSoundMenu({ sound, settings, target = window, page = document }) {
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
}
